import { addDays, addMonths, currentMonth, daysBetween, daysInMonth, monthKey, today } from './dates'
import { balanceAt } from './stats'
import { isIncome, signed, upcoming, type Upcoming } from './subscriptions'
import type { Subscription, Transaction } from '../types'

export type Tone = 'good' | 'warn' | 'bad'

export interface Forecast {
  balance: number
  upcomingSubs: Upcoming[] // dépenses récurrentes à venir
  upcomingTotal: number
  upcomingIncomes: Upcoming[] // revenus automatiques à venir
  upcomingIncomeTotal: number
  dailyRate: number // dépenses variables moyennes par jour (centimes)
  daysLeft: number // jours restants, aujourd'hui inclus
  projectedSpend: number
  endBalance: number
  perDay: number
  tone: Tone
  curve: { day: number; value: number; projected: boolean }[]
}

const isVariable = (t: Transaction) => t.type === 'expense' && !t.subscriptionId

/** Rythme moyen des dépenses variables (hors abonnements) par jour. */
export function dailyRate(txs: Transaction[], t = today()) {
  const variable = txs.filter((x) => isVariable(x) && x.date <= t)
  if (!variable.length) return 0
  const monthStart = `${currentMonth()}-01`
  const dayOfMonth = Number(t.slice(8))
  const cur = variable.filter((x) => x.date >= monthStart).reduce((s, x) => s + x.amount, 0)
  const curRate = cur / dayOfMonth

  const histStart = addDays(monthStart, -90)
  const first = variable.reduce((a, x) => (x.date < a ? x.date : a), t)
  const from = first > histStart ? first : histStart
  const span = daysBetween(from, monthStart)
  if (span < 14) return curRate
  const hist = variable.filter((x) => x.date >= from && x.date < monthStart).reduce((s, x) => s + x.amount, 0)
  const histRate = hist / span
  if (dayOfMonth < 7) return histRate
  return (curRate + histRate) / 2
}

export function forecast(txs: Transaction[], subs: Subscription[], offset: number): Forecast {
  const t = today()
  const key = currentMonth()
  const dim = daysInMonth(key)
  const day = Number(t.slice(8))
  const balance = balanceAt(txs, offset, t)
  const upcomingAll = upcoming(subs, addDays(t, 1), `${key}-${String(dim).padStart(2, '0')}`)
  const upcomingSubs = upcomingAll.filter((u) => !isIncome(u.sub))
  const upcomingIncomes = upcomingAll.filter((u) => isIncome(u.sub))
  const upcomingTotal = upcomingSubs.reduce((s, u) => s + u.sub.amount, 0)
  const upcomingIncomeTotal = upcomingIncomes.reduce((s, u) => s + u.sub.amount, 0)
  const rate = dailyRate(txs, t)
  const daysAfter = dim - day
  const projectedSpend = Math.round(rate * daysAfter)
  const endBalance = balance - upcomingTotal + upcomingIncomeTotal - projectedSpend
  const daysLeft = daysAfter + 1
  const perDay = (balance - upcomingTotal + upcomingIncomeTotal) / daysLeft
  const tone: Tone = perDay <= 0 ? 'bad' : rate === 0 || perDay >= rate ? 'good' : perDay >= rate * 0.5 ? 'warn' : 'bad'

  const curve: Forecast['curve'] = []
  const start = balanceAt(txs, offset, addDays(`${key}-01`, -1))
  const byDay = new Map<number, number>()
  for (const x of txs) if (x.date.startsWith(key) && x.date <= t) byDay.set(Number(x.date.slice(8)), (byDay.get(Number(x.date.slice(8))) ?? 0) + (x.type === 'income' ? x.amount : -x.amount))
  let run = start
  for (let d = 1; d <= day; d++) {
    run += byDay.get(d) ?? 0
    curve.push({ day: d, value: run, projected: false })
  }
  for (let d = day + 1; d <= dim; d++) {
    const recurring = upcomingAll.filter((u) => Number(u.date.slice(8)) <= d).reduce((s, u) => s + signed(u.sub), 0)
    curve.push({ day: d, value: Math.round(balance - rate * (d - day) + recurring), projected: true })
  }
  return { balance, upcomingSubs, upcomingTotal, upcomingIncomes, upcomingIncomeTotal, dailyRate: rate, daysLeft, projectedSpend, endBalance, perDay, tone, curve }
}

export interface MonthProjection {
  key: string
  income: number // revenus récurrents prévus
  recurring: number // dépenses récurrentes prévues
  variable: number // dépenses courantes estimées (rythme moyen)
  endBalance: number
}

export interface LongForecast {
  balance: number
  endDate: string
  endBalance: number
  dailyRate: number
  points: { date: string; value: number; projected: boolean }[]
  months: MonthProjection[]
  low: { date: string; value: number }
  monthlySaving: number // évolution moyenne par mois
}

/**
 * Projection sur plusieurs mois : solde actuel, + revenus récurrents, − dépenses récurrentes,
 * − dépenses courantes au rythme moyen (ajustable avec `rateFactor`, ex. 0.9 = −10 %).
 */
export function forecastLong(txs: Transaction[], subs: Subscription[], offset: number, months: number, rateFactor = 1): LongForecast {
  const t = today()
  const curKey = currentMonth()
  const endKey = addMonths(curKey, months)
  const endDate = `${endKey}-${String(daysInMonth(endKey)).padStart(2, '0')}`
  const balance = balanceAt(txs, offset, t)
  const rate = dailyRate(txs, t) * rateFactor
  const byDate = new Map<string, Upcoming[]>()
  for (const u of upcoming(subs, addDays(t, 1), endDate)) byDate.set(u.date, [...(byDate.get(u.date) ?? []), u])

  // Début : le réel depuis le 1er du mois en cours
  const points: LongForecast['points'] = []
  let run = balanceAt(txs, offset, addDays(`${curKey}-01`, -1))
  const real = new Map<string, number>()
  for (const x of txs) if (x.date.startsWith(curKey) && x.date <= t) real.set(x.date, (real.get(x.date) ?? 0) + (x.type === 'income' ? x.amount : -x.amount))
  for (let d = `${curKey}-01`; d <= t; d = addDays(d, 1)) {
    run += real.get(d) ?? 0
    points.push({ date: d, value: run, projected: false })
  }

  const monthsOut: MonthProjection[] = []
  let cur: MonthProjection = { key: curKey, income: 0, recurring: 0, variable: 0, endBalance: balance }
  let bal = balance
  let low = { date: t, value: balance }
  for (let d = addDays(t, 1); d <= endDate; d = addDays(d, 1)) {
    if (monthKey(d) !== cur.key) {
      monthsOut.push(cur)
      cur = { key: monthKey(d), income: 0, recurring: 0, variable: 0, endBalance: bal }
    }
    bal -= rate
    cur.variable += rate
    for (const u of byDate.get(d) ?? []) {
      bal += signed(u.sub)
      if (isIncome(u.sub)) cur.income += u.sub.amount
      else cur.recurring += u.sub.amount
    }
    cur.endBalance = bal
    if (bal < low.value) low = { date: d, value: bal }
    points.push({ date: d, value: Math.round(bal), projected: true })
  }
  monthsOut.push(cur)
  const full = monthsOut.slice(1)
  const monthlySaving = full.length ? (full[full.length - 1].endBalance - monthsOut[0].endBalance) / full.length : 0
  return {
    balance,
    endDate,
    endBalance: Math.round(bal),
    dailyRate: rate,
    points,
    months: monthsOut.map((m) => ({ ...m, variable: Math.round(m.variable), endBalance: Math.round(m.endBalance) })),
    low: { date: low.date, value: Math.round(low.value) },
    monthlySaving: Math.round(monthlySaving),
  }
}
