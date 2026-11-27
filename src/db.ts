import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Rule, Settings, Subscription, Transaction } from './types'

interface MoneyDB extends DBSchema {
  transactions: { key: string; value: Transaction; indexes: { date: string } }
  subscriptions: { key: string; value: Subscription }
  rules: { key: string; value: Rule }
  settings: { key: string; value: { key: string; value: Settings } }
}

let dbp: Promise<IDBPDatabase<MoneyDB>> | null = null
export const db = () =>
  (dbp ??= openDB<MoneyDB>('mon-argent', 1, {
    upgrade(d) {
      const tx = d.createObjectStore('transactions', { keyPath: 'id' })
      tx.createIndex('date', 'date')
      d.createObjectStore('subscriptions', { keyPath: 'id' })
      d.createObjectStore('rules', { keyPath: 'key' })
      d.createObjectStore('settings', { keyPath: 'key' })
    },
  }))

export async function loadAll() {
  const d = await db()
  const [transactions, subscriptions, rules, s] = await Promise.all([
    d.getAll('transactions'),
    d.getAll('subscriptions'),
    d.getAll('rules'),
    d.get('settings', 'main'),
  ])
  return { transactions, subscriptions, rules, settings: s?.value }
}

type StoreName = 'transactions' | 'subscriptions' | 'rules'

export async function putMany<S extends StoreName>(store: S, items: MoneyDB[S]['value'][]) {
  if (!items.length) return
  const t = (await db()).transaction(store, 'readwrite')
  await Promise.all([...items.map((i) => t.store.put(i as never)), t.done])
}
export async function deleteMany(store: StoreName, keys: string[]) {
  if (!keys.length) return
  const t = (await db()).transaction(store, 'readwrite')
  await Promise.all([...keys.map((k) => t.store.delete(k)), t.done])
}
export async function saveSettings(value: Settings) {
  await (await db()).put('settings', { key: 'main', value })
}
export async function clearAll() {
  const d = await db()
  await Promise.all((['transactions', 'subscriptions', 'rules', 'settings'] as const).map((s) => d.clear(s)))
}
