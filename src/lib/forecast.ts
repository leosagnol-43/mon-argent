import { addDays, currentMonth, daysBetween, daysInMonth, today } from './dates'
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
