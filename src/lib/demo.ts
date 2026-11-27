import { addDays, addMonths, currentMonth, today, weekday } from './dates'
import { uid } from './format'
import type { Subscription, Transaction } from '../types'

/** Générateur pseudo-aléatoire déterministe. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

export function makeDemo(): { transactions: Transaction[]; subscriptions: Subscription[]; offset: number } {
  const r = rng(42)
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const between = (a: number, b: number) => Math.round((a + r() * (b - a)) * 100)
  const t = today()
  const startKey = addMonths(currentMonth(), -3)
  const start = `${startKey}-01`
  const tx: Transaction[] = []
  const add = (date: string, amount: number, label: string, categoryId: string, type: Transaction['type'] = 'expense') =>
    tx.push({ id: uid(), amount, label, categoryId, date, type, createdAt: Date.now(), demo: true })

  for (let d = start; d <= t; d = addDays(d, 1)) {
    const wd = weekday(d)
    const weekend = wd >= 5
    const dom = Number(d.slice(8))
    const isCur = d.startsWith(currentMonth())
    if (r() < (weekend ? 0.45 : 0.18)) add(d, between(30, 95), pick(['Carrefour', 'Leclerc', 'Lidl', 'Monoprix']), 'courses')
    if (r() < (weekend ? 0.75 : 0.22) * (isCur ? 1.35 : 1)) add(d, between(8, weekend ? 38 : 16), pick(['Kebab', 'Mcdo', 'Sushi', 'Pizza', 'Resto', 'Burger']), 'restos')
    if (!weekend && r() < 0.35) add(d, 250, 'Café', 'restos')
    if (r() < 0.07) add(d, between(50, 72), 'Essence', 'transport')
    if (r() < 0.03) add(d, between(25, 90), 'SNCF', 'transport')
    if (weekend && r() < 0.3) add(d, between(10, 45), pick(['Cinéma', 'Bowling', 'Concert', 'Steam', 'Fnac']), 'loisirs')
    if (r() < 0.05) add(d, between(20, 80), pick(['Zara', 'Decathlon', 'Amazon', 'Vinted']), 'shopping')
    if (r() < 0.03) add(d, between(8, 30), 'Pharmacie', 'sante')
    if (dom === 14) add(d, 899, 'Disney+', 'abonnements') // sera détecté comme abonnement
  }
  add(addDays(t, -20), 4000, 'Remboursement mutuelle', 'revenus', 'income')

  const old = start
  const sub = (name: string, amount: number, day: number, categoryId: string, lastUsedDaysAgo?: number, extra: Partial<Subscription> = {}): Subscription => ({
    id: uid(),
    name,
    amount,
    day,
    categoryId,
    frequency: 'monthly',
    startDate: old,
    active: true,
    demo: true,
    lastUsed: lastUsedDaysAgo === undefined ? undefined : addDays(t, -lastUsedDaysAgo),
    ...extra,
  })
  const subscriptions = [
    sub('Salaire', 195000, 1, 'revenus', 0, { type: 'income' }),
    sub('CAF', 11800, 28, 'revenus', 0, { type: 'income' }),
    sub('Loyer', 65000, 3, 'logement', 0),
    sub('Netflix', 1349, 5, 'abonnements', 2),
    sub('Spotify', 1199, 12, 'abonnements', 0),
    sub('Forfait Free', 1599, 20, 'abonnements', 0),
    sub('Basic Fit', 2999, 8, 'abonnements', 95),
    sub('Canal+', 2499, 29, 'abonnements', 120),
    sub('EDF', 6200, 30, 'logement', 0),
    sub('Amazon Prime', 6990, 15, 'abonnements', 10, { frequency: 'yearly', month: 3 }),
  ]
  return { transactions: tx, subscriptions, offset: 30000 }
}
