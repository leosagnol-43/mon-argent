import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as DB from './db'
import { normalize, uid } from './lib/format'
import { generateDue, type SubSuggestion } from './lib/subscriptions'
import { makeDemo } from './lib/demo'
import { today } from './lib/dates'
import type { Backup } from './lib/backup'
import { DEFAULT_SETTINGS, type Rule, type Settings, type Subscription, type Transaction } from './types'
import type { Rules } from './lib/categorize'

interface State {
  ready: boolean
  transactions: Transaction[]
  subscriptions: Subscription[]
  rules: Rules
  settings: Settings
}

export interface Store extends State {
  hasDemo: boolean
  addTransaction: (t: Omit<Transaction, 'id' | 'createdAt'>) => Transaction
  updateTransaction: (t: Transaction, learn?: boolean) => void
  deleteTransaction: (id: string) => Transaction | undefined
  restoreTransaction: (t: Transaction) => void
  learn: (label: string, categoryId: string) => void
  forgetRule: (key: string) => void
  saveSubscription: (s: Subscription) => void
  addRecurring: (s: Subscription) => Transaction | null
  importTransactions: (list: Omit<Transaction, 'id' | 'createdAt'>[]) => string[]
  removeTransactions: (ids: string[]) => void
  deleteSubscription: (id: string) => void
  acceptSuggestion: (s: SubSuggestion) => void
  dismissSuggestion: (key: string) => void
  updateSettings: (patch: Partial<Settings>) => void
  setBalance: (target: number, current: number) => void
  clearDemo: () => void
  loadDemo: () => void
  resetAll: () => void
  importBackup: (b: Backup) => Promise<void>
}

const Ctx = createContext<Store | null>(null)
export const useStore = () => useContext(Ctx)!

const rulesFromList = (list: Rule[]) => new Map(list.map((r) => [r.key, r.categoryId]))

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ ready: false, transactions: [], subscriptions: [], rules: new Map(), settings: DEFAULT_SETTINGS })
  const ref = useRef(state)
  ref.current = state

  const set = useCallback((patch: Partial<State>) => setState((s) => (ref.current = { ...s, ...patch })), [])

  /** Comptabilise les prélèvements échus (au lancement et au retour dans l'appli). */
  const runDue = useCallback(() => {
    const { subscriptions, transactions } = ref.current
    const { newTx, updatedSubs } = generateDue(subscriptions)
    if (!updatedSubs.length) return
    const subMap = new Map(updatedSubs.map((s) => [s.id, s]))
    set({ transactions: [...transactions, ...newTx], subscriptions: subscriptions.map((s) => subMap.get(s.id) ?? s) })
    DB.putMany('transactions', newTx)
    DB.putMany('subscriptions', updatedSubs)
  }, [set])

  const started = useRef(false)
  useEffect(() => {
    if (!started.current) {
      started.current = true
      load()
    }
    async function load() {
      const data = await DB.loadAll()
      let settings = { ...DEFAULT_SETTINGS, ...data.settings }
      let { transactions, subscriptions } = data
      if (!data.settings && !transactions.length) {
        const demo = makeDemo()
        transactions = demo.transactions
        subscriptions = demo.subscriptions
        settings = { ...settings, demoSeeded: true, balanceOffset: demo.offset }
        await Promise.all([DB.putMany('transactions', transactions), DB.putMany('subscriptions', subscriptions), DB.saveSettings(settings)])
      }
      set({ ready: true, transactions, subscriptions, rules: rulesFromList(data.rules), settings })
      runDue()
      navigator.storage?.persist?.().catch(() => {})
    }
    const onVis = () => document.visibilityState === 'visible' && runDue()
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [set, runDue])

  // Thème
  useEffect(() => {
    const apply = () => {
      const t = state.settings.theme
      const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0b0f17' : '#f6f7fb')
      try {
        localStorage.setItem('ma-theme', JSON.stringify(t))
      } catch {}
    }
    apply()
    const mq = matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [state.settings.theme])

  const actions = useMemo(() => {
    const updateSettings = (patch: Partial<Settings>) => {
      const settings = { ...ref.current.settings, ...patch }
      set({ settings })
      DB.saveSettings(settings)
    }
    const learn = (label: string, categoryId: string) => {
      const key = normalize(label)
      if (!key) return
      const rules = new Map(ref.current.rules)
      rules.set(key, categoryId)
      set({ rules })
      DB.putMany('rules', [{ key, categoryId }])
    }
    return {
      updateSettings,
      learn,
      forgetRule: (key: string) => {
        const rules = new Map(ref.current.rules)
        rules.delete(key)
        set({ rules })
        DB.deleteMany('rules', [key])
      },
      addTransaction: (t: Omit<Transaction, 'id' | 'createdAt'>) => {
        const tx: Transaction = { ...t, id: uid(), createdAt: Date.now() }
        set({ transactions: [...ref.current.transactions, tx] })
        DB.putMany('transactions', [tx])
        return tx
      },
      updateTransaction: (t: Transaction, doLearn = false) => {
        set({ transactions: ref.current.transactions.map((x) => (x.id === t.id ? t : x)) })
        DB.putMany('transactions', [t])
        if (doLearn) learn(t.label, t.categoryId)
      },
      deleteTransaction: (id: string) => {
        const t = ref.current.transactions.find((x) => x.id === id)
        set({ transactions: ref.current.transactions.filter((x) => x.id !== id) })
        DB.deleteMany('transactions', [id])
        return t
      },
      restoreTransaction: (t: Transaction) => {
        set({ transactions: [...ref.current.transactions, t] })
        DB.putMany('transactions', [t])
      },
      saveSubscription: (s: Subscription) => {
        const exists = ref.current.subscriptions.some((x) => x.id === s.id)
        set({ subscriptions: exists ? ref.current.subscriptions.map((x) => (x.id === s.id ? s : x)) : [...ref.current.subscriptions, s] })
        DB.putMany('subscriptions', [s])
        runDue()
      },
      /** Crée la récurrence et, si sa 1ère date est passée, l'opération correspondante. */
      addRecurring: (s: Subscription) => {
        let tx: Transaction | null = null
        let sub = s
        if (s.startDate <= today()) {
          tx = { id: uid(), amount: s.amount, type: s.type ?? 'expense', label: s.name, categoryId: s.categoryId, date: s.startDate, createdAt: Date.now(), subscriptionId: s.id }
          sub = { ...s, lastGenerated: s.startDate }
          set({ transactions: [...ref.current.transactions, tx] })
          DB.putMany('transactions', [tx])
        }
        set({ subscriptions: [...ref.current.subscriptions, sub] })
        DB.putMany('subscriptions', [sub])
        runDue()
        return tx
      },
      /**
       * Importe un relevé. Si l'utilisateur avait réglé son solde, les opérations antérieures
       * à ce réglage y sont déjà incluses : on compense pour que le solde affiché ne bouge pas.
       */
      importTransactions: (list: Omit<Transaction, 'id' | 'createdAt'>[]) => {
        const now = Date.now()
        const txs: Transaction[] = list.map((t, i) => ({ ...t, id: uid(), createdAt: now + i }))
        set({ transactions: [...ref.current.transactions, ...txs] })
        DB.putMany('transactions', txs)
        const s = ref.current.settings
        const cutoff = s.balanceSet ? (s.balanceSetAt ?? today()) : null
        if (cutoff) {
          const net = txs.filter((t) => t.date <= cutoff).reduce((a, t) => a + (t.type === 'income' ? t.amount : -t.amount), 0)
          if (net) updateSettings({ balanceOffset: s.balanceOffset - net })
        }
        return txs.map((t) => t.id)
      },
      removeTransactions: (ids: string[]) => {
        const set_ = new Set(ids)
        const s = ref.current.settings
        const cutoff = s.balanceSet ? (s.balanceSetAt ?? today()) : null
        const removed = ref.current.transactions.filter((t) => set_.has(t.id))
        set({ transactions: ref.current.transactions.filter((t) => !set_.has(t.id)) })
        DB.deleteMany('transactions', ids)
        if (cutoff) {
          const net = removed.filter((t) => t.date <= cutoff).reduce((a, t) => a + (t.type === 'income' ? t.amount : -t.amount), 0)
          if (net) updateSettings({ balanceOffset: ref.current.settings.balanceOffset + net })
        }
      },
      deleteSubscription: (id: string) => {
        set({ subscriptions: ref.current.subscriptions.filter((x) => x.id !== id) })
        DB.deleteMany('subscriptions', [id])
      },
      acceptSuggestion: (s: SubSuggestion) => {
        const t = today()
        const sub: Subscription = { id: uid(), name: s.label, amount: s.amount, type: s.type, frequency: 'monthly', day: s.day, categoryId: s.type === 'income' ? 'revenus' : s.categoryId === 'autres' ? 'abonnements' : s.categoryId, startDate: t, lastGenerated: t, lastUsed: t, active: true }
        // rattache les anciennes saisies à l'abonnement
        const key = s.key
        const linked = ref.current.transactions.filter((x) => !x.subscriptionId && `${normalize(x.label)}|${x.amount}${x.type === 'income' ? '|+' : ''}` === key).map((x) => ({ ...x, subscriptionId: sub.id }))
        const map = new Map(linked.map((x) => [x.id, x]))
        set({ subscriptions: [...ref.current.subscriptions, sub], transactions: ref.current.transactions.map((x) => map.get(x.id) ?? x) })
        DB.putMany('subscriptions', [sub])
        DB.putMany('transactions', linked)
      },
      dismissSuggestion: (key: string) => updateSettings({ dismissedSuggestions: [...ref.current.settings.dismissedSuggestions, key] }),
      setBalance: (target: number, current: number) => updateSettings({ balanceOffset: ref.current.settings.balanceOffset + (target - current), balanceSet: true, balanceSetAt: today() }),
      clearDemo: () => {
        const { transactions, subscriptions, settings } = ref.current
        const demoTx = transactions.filter((t) => t.demo).map((t) => t.id)
        const demoSubs = subscriptions.filter((s) => s.demo).map((s) => s.id)
        set({ transactions: transactions.filter((t) => !t.demo), subscriptions: subscriptions.filter((s) => !s.demo) })
        DB.deleteMany('transactions', demoTx)
        DB.deleteMany('subscriptions', demoSubs)
        // Si le solde a été réglé à la main, on le garde tel quel ; sinon on repart de 0.
        const t = today()
        const demoNet = transactions.filter((x) => x.demo && x.date <= t).reduce((s, x) => s + (x.type === 'income' ? x.amount : -x.amount), 0)
        const balanceOffset = settings.balanceSet ? settings.balanceOffset + demoNet : settings.demoSeeded ? 0 : settings.balanceOffset
        updateSettings({ balanceOffset, demoSeeded: false, dismissedSuggestions: [], dismissedReports: [] })
      },
      loadDemo: () => {
        const demo = makeDemo()
        set({ transactions: [...ref.current.transactions, ...demo.transactions], subscriptions: [...ref.current.subscriptions, ...demo.subscriptions] })
        DB.putMany('transactions', demo.transactions)
        DB.putMany('subscriptions', demo.subscriptions)
        updateSettings({ demoSeeded: true, balanceOffset: ref.current.settings.balanceOffset + demo.offset })
        runDue()
      },
      resetAll: () => {
        DB.clearAll()
        const settings = { ...DEFAULT_SETTINGS, theme: ref.current.settings.theme }
        set({ transactions: [], subscriptions: [], rules: new Map(), settings })
        DB.saveSettings(settings)
      },
      importBackup: async (b: Backup) => {
        await DB.clearAll()
        const settings = { ...DEFAULT_SETTINGS, ...b.settings }
        await Promise.all([DB.putMany('transactions', b.transactions), DB.putMany('subscriptions', b.subscriptions), DB.putMany('rules', b.rules), DB.saveSettings(settings)])
        set({ transactions: b.transactions, subscriptions: b.subscriptions, rules: rulesFromList(b.rules), settings })
        runDue()
      },
    }
  }, [set, runDue])

  const hasDemo = useMemo(() => state.transactions.some((t) => t.demo) || state.subscriptions.some((s) => s.demo), [state.transactions, state.subscriptions])
  const value = useMemo<Store>(() => ({ ...state, ...actions, hasDemo }), [state, actions, hasDemo])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
