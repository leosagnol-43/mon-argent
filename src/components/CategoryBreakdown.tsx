import { getCategory } from '../lib/categories'
import { money } from '../lib/format'
import { useDark } from './useDark'

interface Row {
  categoryId: string
  amount: number
  pct?: number | null
}

/** Légende détaillée : chaque catégorie avec barre, montant et évolution vs mois précédent. */
export function CategoryBreakdown({ rows, onPick }: { rows: Row[]; onPick?: (id: string) => void }) {
  const dark = useDark()
  const max = Math.max(...rows.map((r) => r.amount), 1)
  return (
    <ul className="space-y-1">
      {rows.map((r) => {
        const c = getCategory(r.categoryId)
        const col = dark ? c.dark : c.color
        return (
          <li key={r.categoryId}>
            <button onClick={() => onPick?.(r.categoryId)} className="w-full rounded-xl px-1 py-1.5 text-left transition hover:bg-slate-50 dark:hover:bg-white/5">
              <div className="flex items-center gap-2 text-sm">
                <span>{c.icon}</span>
                <span className="flex-1 font-medium">{c.name}</span>
                {r.pct != null && Math.abs(r.pct) >= 1 && (
                  <span className={`num text-xs font-semibold ${r.pct > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {r.pct > 0 ? '▲ +' : '▼ '}
                    {Math.round(r.pct)} %
                  </span>
                )}
                <span className="num w-20 text-right font-semibold">{money(r.amount, { round: true })}</span>
              </div>
              <div className="mt-1 ml-6 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/5">
                <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${(r.amount / max) * 100}%`, backgroundColor: col }} />
              </div>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
