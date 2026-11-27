import { getCategory } from './categories'
import { addDays, addMonths, currentMonth, daysBetween, monthLabel, today, weekday } from './dates'
import { capitalize, money, normalize } from './format'
import type { Forecast } from './forecast'
import { byCategory, compareMonths, inMonth, totals } from './stats'
import { monthlyCost } from './subscriptions'
import type { Subscription, Transaction } from '../types'

export interface Insight {
  id: string
  icon: string
  title: string
  text?: string
  tone: 'good' | 'warn' | 'bad' | 'info'
}

const round10 = (cents: number) => Math.round(cents / 1000) * 1000

export function computeInsights(txs: Transaction[], subs: Subscription[], fc: Forecast): Insight[] {
  const out: Insight[] = []
  const t = today()
  const key = currentMonth()
  const month = monthLabel(key, false).toLowerCase()

  // 1. Projection fin de mois
  if (fc.dailyRate > 0) {
    out.push(
      fc.endBalance >= 0
        ? { id: 'fc', icon: '🔮', tone: fc.tone === 'good' ? 'good' : 'warn', title: `Si tu gardes ce rythme, il te restera ~${money(round10(fc.endBalance), { round: true })} fin ${month}.` }
        : { id: 'fc', icon: '🚨', tone: 'bad', title: `À ce rythme, tu finis ${month} à ${money(round10(fc.endBalance), { round: true })}.`, text: `Essaie de ne pas dépasser ${money(Math.max(0, fc.perDay), { round: true })} par jour.` },
    )
  }

  // 2. Hausse / baisse marquée d'une catégorie
  const cmp = compareMonths(txs, key)
  if (cmp.hasPrevious) {
    const prevName = monthLabel(cmp.prevKey, false).toLowerCase()
    const up = cmp.categories.filter((c) => c.pct !== null && c.pct >= 25 && c.diff >= 2000).sort((a, b) => b.diff - a.diff)[0]
    if (up) out.push({ id: 'up', icon: '📈', tone: 'warn', title: `${getCategory(up.categoryId).name} : ${Math.round(up.pct!) > 0 ? '+' : ''}${Math.round(up.pct!)} % par rapport à ${prevName}`, text: `Soit ${money(up.diff, { round: true })} de plus à la même date.` })
    const down = cmp.categories.filter((c) => c.pct !== null && c.pct <= -25 && -c.diff >= 2000).sort((a, b) => a.diff - b.diff)[0]
    if (down) out.push({ id: 'down', icon: '👏', tone: 'good', title: `Bravo ! ${getCategory(down.categoryId).name} : ${Math.round(down.pct!)} % vs ${prevName}`, text: `${money(-down.diff, { round: true })} économisés à la même date.` })
  }

  // 3. Dépenses du week-end
  const since = addDays(t, -60)
  const variable = txs.filter((x) => x.type === 'expense' && !x.subscriptionId && x.date >= since && x.date <= t)
  if (variable.length >= 10) {
    const total = variable.reduce((s, x) => s + x.amount, 0)
    const we = variable.filter((x) => weekday(x.date) >= 5).reduce((s, x) => s + x.amount, 0)
    const share = total ? we / total : 0
    if (share >= 0.42) out.push({ id: 'we', icon: '🗓️', tone: 'info', title: 'Tu dépenses surtout le week-end', text: `${Math.round(share * 100)} % de tes dépenses en 2 jours sur 7.` })
  }

  // 4. Abonnements oubliés
  const unused = subs.filter((s) => s.active && s.type !== 'income' && daysBetween(s.lastUsed ?? s.startDate, t) > 60)
  if (unused.length)
    out.push({
      id: 'unused',
      icon: '🧐',
      tone: 'warn',
      title: unused.length === 1 ? `${unused[0].name} pas utilisé depuis longtemps ?` : `${unused.length} abonnements pas utilisés depuis longtemps ?`,
      text: `${unused.slice(0, 3).map((s) => s.name).join(', ')} : ${money(unused.reduce((a, s) => a + monthlyCost(s), 0) * 12, { round: true })}/an.`,
    })

  // 5. Petites dépenses répétées
  const cur = inMonth(txs, key).filter((x) => x.type === 'expense' && !x.subscriptionId)
  const groups = new Map<string, Transaction[]>()
  for (const x of cur) {
    const k = normalize(x.label)
    if (k) groups.set(k, [...(groups.get(k) ?? []), x])
  }
  const small = [...groups.values()].filter((g) => g.length >= 5 && g.reduce((s, x) => s + x.amount, 0) / g.length <= 1200).sort((a, b) => b.length - a.length)[0]
  if (small) {
    const sum = small.reduce((s, x) => s + x.amount, 0)
    out.push({ id: 'small', icon: '☕', tone: 'info', title: `${small.length} × ${capitalize(small[0].label)} ce mois-ci = ${money(sum, { round: true })}`, text: `Sur un an, ça fait ~${money(round10((sum / Number(t.slice(8))) * 365), { round: true })}.` })
  }

  // 6. Coût annuel des abonnements
  const active = subs.filter((s) => s.active && s.type !== 'income' && s.categoryId !== 'logement')
  if (active.length) {
    const year = active.reduce((s, x) => s + monthlyCost(x), 0) * 12
    out.push({ id: 'subs', icon: '🔁', tone: 'info', title: `Tes abonnements te coûtent ${money(year, { round: true })}/an`, text: `${active.length} abonnement${active.length > 1 ? 's' : ''}, soit ${money(year / 12, { round: true })} par mois.` })
  }

  // 7. Catégorie dominante
  const cats = byCategory(cur)
  const totalCur = cats.reduce((s, c) => s + c.amount, 0)
  if (cats.length >= 2 && totalCur > 0) {
    const top = cats[0]
    out.push({ id: 'top', icon: getCategory(top.categoryId).icon, tone: 'info', title: `${getCategory(top.categoryId).name} = ${Math.round((top.amount / totalCur) * 100)} % de tes dépenses du mois (hors abonnements)` })
  }
  return out
}

export interface MonthReport {
  key: string
  income: number
  expense: number
  net: number
  count: number
  top: { categoryId: string; amount: number }[]
  vsPrev: number | null // % d'évolution des dépenses
}

export function monthReport(txs: Transaction[], key = addMonths(currentMonth(), -1)): MonthReport | null {
  const list = inMonth(txs, key)
  if (list.length < 3) return null
  const tt = totals(list)
  const prev = totals(inMonth(txs, addMonths(key, -1)))
  return {
    key,
    ...tt,
    count: list.length,
    top: byCategory(list).slice(0, 3),
    vsPrev: prev.expense > 0 ? ((tt.expense - prev.expense) / prev.expense) * 100 : null,
  }
}
