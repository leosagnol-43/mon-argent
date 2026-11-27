import { useMemo, useState } from 'react'
import { Icon } from '../components/icons'
import { ImportSheet } from '../components/ImportSheet'
import { PageHeader } from '../components/PageHeader'
import { TxRow } from '../components/TxRow'
import { Empty } from '../components/ui'
import { CATEGORIES, getCategory } from '../lib/categories'
import { addMonths, currentMonth, dayLabel, monthKey, monthLabel } from '../lib/dates'
import { money, normalize } from '../lib/format'
import { compareMonths, totals } from '../lib/stats'
import { useStore } from '../store'
import type { Transaction } from '../types'

export function History({ onEdit, category, setCategory }: { onEdit: (t: Transaction) => void; category: string | null; setCategory: (c: string | null) => void }) {
  const { transactions } = useStore()
  const [month, setMonth] = useState(currentMonth())
  const [query, setQuery] = useState('')
  const [importing, setImporting] = useState(false)
  const q = normalize(query)

  const list = useMemo(() => {
    return transactions
      .filter((t) => (q ? true : monthKey(t.date) === month))
      .filter((t) => !category || t.categoryId === category)
      .filter((t) => !q || normalize(`${t.label} ${getCategory(t.categoryId).name}`).includes(q) || String(t.amount / 100).replace('.', ',').startsWith(query.trim()))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
  }, [transactions, month, category, q, query])

  const groups = useMemo(() => {
    const m = new Map<string, Transaction[]>()
    for (const t of list) m.set(t.date, [...(m.get(t.date) ?? []), t])
    return [...m.entries()]
  }, [list])

  const tot = totals(list)
  const cmp = useMemo(() => compareMonths(transactions, month), [transactions, month])
  const cmpRows = cmp.categories.filter((c) => c.categoryId !== 'revenus' && (c.current > 0 || c.previous > 0) && (!category || c.categoryId === category)).sort((a, b) => b.current - a.current)
  const firstMonth = transactions.reduce((m, t) => (monthKey(t.date) < m ? monthKey(t.date) : m), currentMonth())

  return (
    <div className="space-y-3">
      <PageHeader
        title="Historique"
        right={
          <button onClick={() => setImporting(true)} className="btn-soft mb-1 !rounded-full !py-2 text-sm">
            <Icon name="upload" size={16} /> Importer
          </button>
        }
      />
      <ImportSheet open={importing} onClose={() => setImporting(false)} />

      <div className="relative">
        <Icon name="search" size={18} className="absolute top-1/2 left-4 -translate-y-1/2 muted" />
        <input className="input pl-11" placeholder="Rechercher (kebab, 12,50…)" value={query} onChange={(e) => setQuery(e.target.value)} type="search" />
      </div>

      {!q && (
        <div className="flex items-center justify-between rounded-2xl bg-white p-1.5 dark:bg-white/5">
          <button className="rounded-xl p-2.5 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-white/10" disabled={month <= firstMonth} onClick={() => setMonth(addMonths(month, -1))} aria-label="Mois précédent">
            <Icon name="left" />
          </button>
          <span className="font-bold">{monthLabel(month)}</span>
          <button className="rounded-xl p-2.5 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-white/10" disabled={month >= currentMonth()} onClick={() => setMonth(addMonths(month, 1))} aria-label="Mois suivant">
            <Icon name="right" />
          </button>
        </div>
      )}

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        <button onClick={() => setCategory(null)} className={`chip ${!category ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-white dark:bg-white/10'}`}>
          Toutes
        </button>
        {CATEGORIES.map((c) => (
          <button key={c.id} onClick={() => setCategory(category === c.id ? null : c.id)} className={`chip ${category === c.id ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-white dark:bg-white/10'}`}>
            {c.icon} {c.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="card !p-3">
          <div className="text-xs muted">Dépenses</div>
          <div className="num text-xl font-bold">{money(tot.expense)}</div>
        </div>
        <div className="card !p-3">
          <div className="text-xs muted">Revenus</div>
          <div className="num text-xl font-bold text-emerald-600 dark:text-emerald-400">{money(tot.income)}</div>
        </div>
      </div>
      {q && <p className="px-1 text-sm muted">{list.length} résultat{list.length > 1 ? 's' : ''} sur tous les mois</p>}

      {!q && cmp.hasPrevious && cmpRows.length > 0 && (
        <details className="card group !py-3">
          <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
            <span>Comparaison avec {monthLabel(cmp.prevKey, false).toLowerCase()}</span>
            <span className="text-xs muted">{cmp.ongoing ? 'à date' : 'mois complet'} ▾</span>
          </summary>
          <ul className="mt-3 space-y-2 text-sm">
            {cmpRows.map((c) => (
              <li key={c.categoryId} className="flex items-center gap-2">
                <span>{getCategory(c.categoryId).icon}</span>
                <span className="flex-1">{getCategory(c.categoryId).name}</span>
                <span className="num muted">{money(c.previous, { round: true })} →</span>
                <span className="num w-16 text-right font-semibold">{money(c.current, { round: true })}</span>
                <span className={`num w-14 text-right text-xs font-bold ${c.diff > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>{c.pct === null ? 'nouveau' : `${c.pct > 0 ? '+' : ''}${Math.round(c.pct)} %`}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {groups.length ? (
        groups.map(([date, txs]) => {
          const net = txs.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0)
          return (
            <section key={date} className="card !px-2 !py-2">
              <div className="flex justify-between px-2 pt-1 pb-1 text-xs font-semibold muted">
                <span>{dayLabel(date)}</span>
                <span className="num">{money(net, { sign: true })}</span>
              </div>
              {txs.map((t) => (
                <TxRow key={t.id} tx={t} onClick={() => onEdit(t)} showDate={!!q} />
              ))}
            </section>
          )
        })
      ) : (
        <Empty icon="🔍" title="Aucune opération" text={q ? 'Essaie un autre mot.' : 'Rien sur cette période.'} />
      )}
    </div>
  )
}
