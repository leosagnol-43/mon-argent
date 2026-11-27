import { addMonths, currentMonth, daysInMonth, monthKey, today } from './dates'
import type { Transaction } from '../types'

export const inMonth = (txs: Transaction[], key: string, maxDay?: number) =>
  txs.filter((t) => monthKey(t.date) === key && (maxDay === undefined || Number(t.date.slice(8)) <= maxDay))

export function totals(txs: Transaction[]) {
  let income = 0
  let expense = 0
  for (const t of txs) t.type === 'income' ? (income += t.amount) : (expense += t.amount)
  return { income, expense, net: income - expense }
}

export function byCategory(txs: Transaction[]) {
  const m = new Map<string, number>()
  for (const t of txs) if (t.type === 'expense') m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + t.amount)
  return [...m.entries()].map(([categoryId, amount]) => ({ categoryId, amount })).sort((a, b) => b.amount - a.amount)
}

/** Solde du compte à une date (incluse). */
export function balanceAt(txs: Transaction[], offset: number, upTo = today()) {
  let b = offset
  for (const t of txs) if (t.date <= upTo) b += t.type === 'income' ? t.amount : -t.amount
  return b
}

/**
 * Compare un mois au précédent. Pour le mois en cours, on compare à date égale
 * (ex. du 1er au 27 des deux mois) pour que ce soit juste.
 */
export function compareMonths(txs: Transaction[], key: string) {
  const prevKey = addMonths(key, -1)
  const ongoing = key === currentMonth()
  const day = ongoing ? Number(today().slice(8)) : undefined
  const prevDay = day !== undefined ? Math.min(day, daysInMonth(prevKey)) : undefined
  const cur = inMonth(txs, key, day)
  const prev = inMonth(txs, prevKey, prevDay)
  const curCat = new Map(byCategory(cur).map((c) => [c.categoryId, c.amount]))
  const prevCat = new Map(byCategory(prev).map((c) => [c.categoryId, c.amount]))
  const cats = new Set([...curCat.keys(), ...prevCat.keys()])
  const categories = [...cats].map((categoryId) => {
    const a = curCat.get(categoryId) ?? 0
    const b = prevCat.get(categoryId) ?? 0
    return { categoryId, current: a, previous: b, diff: a - b, pct: b > 0 ? ((a - b) / b) * 100 : null }
  })
  return { prevKey, ongoing, current: totals(cur), previous: totals(prev), categories, hasPrevious: prev.length > 0 }
}
