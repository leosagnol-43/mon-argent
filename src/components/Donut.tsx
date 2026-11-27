import { useState } from 'react'
import { getCategory } from '../lib/categories'
import { money } from '../lib/format'
import { useDark } from './useDark'

interface Slice {
  categoryId: string
  amount: number
}

/** Anneau des dépenses par catégorie, avec total au centre (ou la part survolée). */
export function Donut({ data, size = 168 }: { data: Slice[]; size?: number }) {
  const dark = useDark()
  const [active, setActive] = useState<string | null>(null)
  const total = data.reduce((s, d) => s + d.amount, 0)
  const r = size / 2 - 12
  const c = 2 * Math.PI * r
  const gap = data.length > 1 ? 3 : 0
  let acc = 0
  const sel = data.find((d) => d.categoryId === active)

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label="Dépenses par catégorie">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={18} className="stroke-slate-100 dark:stroke-white/5" />
        {total > 0 &&
          data.map((d) => {
            const len = (d.amount / total) * c
            const cat = getCategory(d.categoryId)
            const el = (
              <circle
                key={d.categoryId}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={dark ? cat.dark : cat.color}
                strokeWidth={active === d.categoryId ? 24 : 18}
                strokeDasharray={`${Math.max(0, len - gap)} ${c}`}
                strokeDashoffset={-acc}
                className="cursor-pointer transition-[stroke-width] duration-200"
                onPointerEnter={() => setActive(d.categoryId)}
                onPointerLeave={() => setActive(null)}
                onClick={() => setActive(active === d.categoryId ? null : d.categoryId)}
              >
                <title>{`${cat.name} : ${money(d.amount)}`}</title>
              </circle>
            )
            acc += len
            return el
          })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        {sel ? (
          <>
            <span className="text-xs muted">
              {getCategory(sel.categoryId).icon} {getCategory(sel.categoryId).name}
            </span>
            <span className="num text-lg font-bold">{money(sel.amount, { round: true })}</span>
            <span className="text-xs muted">{Math.round((sel.amount / total) * 100)} %</span>
          </>
        ) : (
          <>
            <span className="text-xs muted">Dépensé</span>
            <span className="num text-xl font-bold">{money(total, { round: true })}</span>
          </>
        )}
      </div>
    </div>
  )
}
