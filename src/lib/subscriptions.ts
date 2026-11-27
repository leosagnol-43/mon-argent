import { addDays, addMonths, daysInMonth, fromISO, monthKey, today, weekday } from './dates'
import { normalize, uid } from './format'
import type { Subscription, Transaction } from '../types'

const clampDay = (key: string, day: number) => `${key}-${String(Math.min(day, daysInMonth(key))).padStart(2, '0')}`

/** Échéances d'un abonnement entre deux dates incluses. */
export function occurrences(sub: Subscription, from: string, to: string): string[] {
  const start = from < sub.startDate ? sub.startDate : from
  if (start > to) return []
  const out: string[] = []
  if (sub.frequency === 'weekly') {
    let d = start
    const target = (sub.day - 1 + 7) % 7
    while (weekday(d) !== target) d = addDays(d, 1)
    for (; d <= to; d = addDays(d, 7)) out.push(d)
    return out
  }
  for (let k = monthKey(start); k <= monthKey(to); k = addMonths(k, 1)) {
    if (sub.frequency === 'yearly' && Number(k.slice(5)) !== (sub.month ?? 1)) continue
    const d = clampDay(k, sub.day)
    if (d >= start && d <= to) out.push(d)
  }
  return out
}

/** Prochaine échéance pas encore comptée. */
export const nextOccurrence = (sub: Subscription, from = today()) => {
  const start = sub.lastGenerated && sub.lastGenerated >= from ? addDays(sub.lastGenerated, 1) : from
  return occurrences(sub, start, addDays(start, 400))[0]
}

export const monthlyCost = (s: Subscription) =>
  s.frequency === 'weekly' ? (s.amount * 52) / 12 : s.frequency === 'yearly' ? s.amount / 12 : s.amount

export const FREQ_LABEL: Record<Subscription['frequency'], string> = {
  weekly: 'par semaine',
  monthly: 'par mois',
  yearly: 'par an',
}

/** Crée les transactions des échéances passées non encore comptées. */
export function generateDue(subs: Subscription[], t = today()) {
  const newTx: Transaction[] = []
  const updatedSubs: Subscription[] = []
  for (const s of subs) {
    if (!s.active) continue
    const from = s.lastGenerated ? addDays(s.lastGenerated, 1) : s.startDate
    if (from > t) continue
    for (const date of occurrences(s, from, t)) {
      newTx.push({
        id: uid(),
        amount: s.amount,
        type: s.type ?? 'expense',
        label: s.name,
        categoryId: s.categoryId,
        date,
        createdAt: Date.now(),
        subscriptionId: s.id,
        demo: s.demo,
      })
    }
    updatedSubs.push({ ...s, lastGenerated: t })
  }
  return { newTx, updatedSubs }
}

export const isIncome = (s: Subscription) => s.type === 'income'
/** Montant signé : + pour un revenu, − pour une dépense. */
export const signed = (s: Subscription) => (isIncome(s) ? s.amount : -s.amount)

export interface Upcoming {
  sub: Subscription
  date: string
}
export function upcoming(subs: Subscription[], from: string, to: string): Upcoming[] {
  return subs
    .filter((s) => s.active)
    .flatMap((sub) => occurrences(sub, from, to).map((date) => ({ sub, date })))
    .sort((a, b) => a.date.localeCompare(b.date))
}

export interface SubSuggestion {
  key: string
  label: string
  amount: number
  categoryId: string
  type: 'expense' | 'income'
  day: number
}

/** Même libellé + même montant sur deux mois consécutifs (récents) → suggestion d'abonnement. */
export function detectSubscriptions(txs: Transaction[], subs: Subscription[], dismissed: string[]): SubSuggestion[] {
  const known = new Set(subs.map((s) => normalize(s.name)))
  const groups = new Map<string, Transaction[]>()
  for (const t of txs) {
    if (t.subscriptionId || !t.label) continue
    const key = `${normalize(t.label)}|${t.amount}${t.type === 'income' ? '|+' : ''}`
    const g = groups.get(key)
    if (g) g.push(t)
    else groups.set(key, [t])
  }
  const recent = addMonths(monthKey(today()), -1)
  const out: SubSuggestion[] = []
  for (const [key, list] of groups) {
    if (list.length < 2 || dismissed.includes(key) || known.has(key.split('|')[0])) continue
    const perMonth = new Map<string, number>()
    for (const t of list) perMonth.set(monthKey(t.date), (perMonth.get(monthKey(t.date)) ?? 0) + 1)
    if ([...perMonth.values()].some((n) => n > 1)) continue
    const months = [...perMonth.keys()].sort()
    const last = months[months.length - 1]
    if (last < recent) continue
    if (!months.some((m, i) => i > 0 && addMonths(months[i - 1], 1) === m)) continue
    const latest = list.reduce((a, b) => (a.date > b.date ? a : b))
    out.push({ key, label: latest.label, amount: latest.amount, categoryId: latest.categoryId, type: latest.type, day: fromISO(latest.date).getDate() })
  }
  return out
}
