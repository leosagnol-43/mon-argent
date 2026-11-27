import { useRef, useState } from 'react'
import { money } from '../lib/format'

interface Point {
  value: number
  projected: boolean
}

/**
 * Courbe du solde : réel en trait plein, prévision en pointillés, avec curseur au doigt.
 * `ticks` : repères de l'axe (index du point + libellé) ; `tip(i)` : libellé de la bulle.
 */
export function BalanceChart({ points, ticks, tip, label, low }: { points: Point[]; ticks: { i: number; label: string }[]; tip: (i: number) => string; label: string; low?: number }) {
  const ref = useRef<SVGSVGElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  if (points.length < 2) return null
  const W = 340
  const H = 170
  const padL = 8
  const padR = 8
  const padT = 14
  const padB = 22
  const vals = points.map((p) => p.value)
  let min = Math.min(0, ...vals)
  let max = Math.max(...vals, 1)
  const span = max - min || 1
  min -= span * 0.08
  max += span * 0.08
  const x = (i: number) => padL + (i / (points.length - 1)) * (W - padL - padR)
  const y = (v: number) => padT + (1 - (v - min) / (max - min)) * (H - padT - padB)
  const idx = points.map((p, i) => ({ ...p, i }))
  const real = idx.filter((p) => !p.projected)
  const proj = idx.filter((p) => p.projected)
  const path = (ps: typeof idx) => ps.map((p, n) => `${n ? 'L' : 'M'}${x(p.i).toFixed(1)},${y(p.value).toFixed(1)}`).join('')
  const lastReal = real[real.length - 1]
  const projPath = lastReal && proj.length ? path([lastReal, ...proj]) : proj.length ? path(proj) : ''
  const area = real.length ? `${path(real)}L${x(lastReal.i)},${y(min)}L${x(real[0].i)},${y(min)}Z` : ''
  const end = idx[idx.length - 1]
  const lowP = low !== undefined ? idx[low] : undefined
  const h = hover !== null ? points[hover] : null

  const onMove = (e: React.PointerEvent) => {
    const rect = ref.current!.getBoundingClientRect()
    const rel = ((e.clientX - rect.left) / rect.width) * W
    const i = Math.round(((rel - padL) / (W - padL - padR)) * (points.length - 1))
    setHover(Math.max(0, Math.min(points.length - 1, i)))
  }

  return (
    <div className="relative">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y select-none"
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label={label}
      >
        <defs>
          <linearGradient id="bal-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#10b981" stopOpacity="0.22" />
            <stop offset="1" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>
        {min < 0 && <line x1={padL} x2={W - padR} y1={y(0)} y2={y(0)} className="stroke-rose-400/60" strokeDasharray="2 3" />}
        {min < 0 && (
          <text x={W - padR} y={y(0) - 4} textAnchor="end" className="fill-rose-500 text-[9px]">
            0 €
          </text>
        )}
        <path d={area} fill="url(#bal-area)" />
        <path d={path(real)} fill="none" stroke="#10b981" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {projPath && <path d={projPath} fill="none" className={end.value < 0 ? 'stroke-rose-500' : 'stroke-sky-500'} strokeWidth={2} strokeDasharray="4 4" strokeLinecap="round" />}
        {lastReal && <circle cx={x(lastReal.i)} cy={y(lastReal.value)} r={4.5} fill="#10b981" className="stroke-white dark:stroke-slate-900" strokeWidth={2} />}
        <circle cx={x(end.i)} cy={y(end.value)} r={4} className={`${end.value < 0 ? 'fill-rose-500' : 'fill-sky-500'} stroke-white dark:stroke-slate-900`} strokeWidth={2} />
        {lowP && lowP.i !== end.i && (
          <g>
            <circle cx={x(lowP.i)} cy={y(lowP.value)} r={3.5} className={lowP.value < 0 ? 'fill-rose-500' : 'fill-amber-500'} />
            <text x={x(lowP.i)} y={y(lowP.value) + 14} textAnchor={lowP.i > points.length * 0.8 ? 'end' : lowP.i < points.length * 0.2 ? 'start' : 'middle'} className={`text-[9px] font-semibold ${lowP.value < 0 ? 'fill-rose-500' : 'fill-amber-500'}`} style={{ paintOrder: 'stroke' }} stroke="var(--chart-bg, transparent)">
              point bas
            </text>
          </g>
        )}
        {ticks.map((t, n) => (
          <text key={t.i} x={x(t.i)} y={H - 6} textAnchor={n === 0 && t.i === 0 ? 'start' : t.i === points.length - 1 ? 'end' : 'middle'} className="fill-slate-400 text-[10px]">
            {t.label}
          </text>
        ))}
        {h && (
          <g>
            <line x1={x(hover!)} x2={x(hover!)} y1={padT - 6} y2={H - padB} className="stroke-slate-400/60" strokeWidth={1} />
            <circle cx={x(hover!)} cy={y(h.value)} r={4} className="fill-white stroke-slate-700 dark:fill-slate-900 dark:stroke-slate-200" strokeWidth={2} />
          </g>
        )}
      </svg>
      {h && (
        <div
          className="pointer-events-none absolute top-0 rounded-xl bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg dark:bg-slate-700"
          style={{ left: `${(x(hover!) / W) * 100}%`, transform: `translateX(${hover! > points.length / 2 ? '-105%' : '5%'})` }}
        >
          <div className="opacity-70">
            {tip(hover!)} {h.projected ? '· prévu' : ''}
          </div>
          <div className="num font-semibold">{money(h.value, { round: true })}</div>
        </div>
      )}
      <div className="mt-1 flex gap-4 text-xs muted">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-emerald-500" /> Réel
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0 w-4 border-t-2 border-dashed border-sky-500" /> Prévu
        </span>
      </div>
    </div>
  )
}
