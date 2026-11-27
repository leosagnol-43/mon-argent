import { getCategory } from '../lib/categories'
import { shortDate } from '../lib/dates'
import { money } from '../lib/format'
import type { Transaction } from '../types'
import { CategoryBadge } from './CategoryGrid'

export function TxRow({ tx, onClick, showDate }: { tx: Transaction; onClick?: () => void; showDate?: boolean }) {
  const cat = getCategory(tx.categoryId)
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition hover:bg-slate-50 active:scale-[0.99] dark:hover:bg-white/5">
      <CategoryBadge id={tx.categoryId} />
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{tx.label || cat.name}</div>
        <div className="truncate text-xs muted">
          {cat.name}
          {showDate && ` · ${shortDate(tx.date)}`}
          {tx.subscriptionId && ' · 🔁 récurrent'}
        </div>
      </div>
      <div className={`num shrink-0 font-semibold ${tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
        {tx.type === 'income' ? '+' : '−'}
        {money(tx.amount).replace('-', '')}
      </div>
    </button>
  )
}
