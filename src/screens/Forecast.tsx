import { useMemo, useState } from 'react'
import { Segmented } from '../components/ui'
import { BalanceChart } from '../components/LineChart'
import { PageHeader } from '../components/PageHeader'
import { getCategory } from '../lib/categories'
import { currentMonth, fromISO, monthKey, monthLabel, shortDate } from '../lib/dates'
import { forecast, forecastLong } from '../lib/forecast'
import { money } from '../lib/format'
import { useStore } from '../store'
import type { Tab } from '../components/BottomNav'

const TONES = {
  good: { bg: 'from-emerald-500 to-teal-600', label: 'Tranquille 😌', hint: 'Tu peux continuer comme ça.' },
  warn: { bg: 'from-amber-500 to-orange-600', label: 'Attention 👀', hint: 'Un peu plus serré que ton rythme habituel.' },
  bad: { bg: 'from-rose-500 to-red-600', label: 'Serré 🚨', hint: 'Il va falloir lever le pied.' },
}

type Horizon = '0' | '3' | '6' | '12'
const readHorizon = (): Horizon => {
  try {
    const v = localStorage.getItem('ma-horizon')
    return v === '3' || v === '6' || v === '12' ? v : '0'
  } catch {
    return '0'
  }
}

export function Forecast({ onTab }: { onTab: (t: Tab) => void }) {
  const [horizon, setHorizonState] = useState<Horizon>(readHorizon)
  const setHorizon = (h: Horizon) => {
    setHorizonState(h)
    try {
      localStorage.setItem('ma-horizon', h)
    } catch {}
  }
  const picker = (
    <Segmented<Horizon>
      value={horizon}
      onChange={setHorizon}
      options={[
        { value: '0', label: 'Ce mois' },
        { value: '3', label: '3 mois' },
        { value: '6', label: '6 mois' },
        { value: '12', label: '1 an' },
      ]}
    />
  )
  return horizon === '0' ? <MonthForecast onTab={onTab} picker={picker} /> : <LongForecastView months={Number(horizon)} onTab={onTab} picker={picker} />
}

function MonthForecast({ onTab, picker }: { onTab: (t: Tab) => void; picker: React.ReactNode }) {
  const { transactions, subscriptions, settings } = useStore()
  const fc = useMemo(() => forecast(transactions, subscriptions, settings.balanceOffset), [transactions, subscriptions, settings.balanceOffset])
  const key = currentMonth()
  const monthName = monthLabel(key, false).toLowerCase()
  const monthShort = new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(fromISO(`${key}-01`))
  const tone = TONES[fc.tone]

  return (
    <div className="space-y-4">
      <PageHeader title="Prévisions" subtitle={`Fin ${monthName}`} />
      {picker}

      <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${tone.bg} p-5 text-white shadow-xl transition-colors`}>
        <div className="absolute -top-12 -right-6 h-40 w-40 rounded-full bg-white/10" />
        <div className="text-sm text-white/85">Reste à vivre par jour</div>
        <div className="num mt-1 text-5xl font-extrabold">{money(Math.max(0, fc.perDay), { round: true })}</div>
        <div className="mt-1 text-sm font-semibold">
          {tone.label} <span className="font-normal text-white/85">· {tone.hint}</span>
        </div>
        <div className="mt-1 text-xs text-white/75">
          sur {fc.daysLeft} jour{fc.daysLeft > 1 ? 's' : ''} · ton rythme habituel : {money(fc.dailyRate, { round: true })}/jour
        </div>
      </div>

      <div className="card">
        <div className="flex items-baseline justify-between">
          <h2 className="font-bold">Solde estimé fin {monthName}</h2>
          <span className={`num text-2xl font-extrabold ${fc.endBalance < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>{money(fc.endBalance, { round: true })}</span>
        </div>
        <div className="mt-3">
          <BalanceChart
            points={fc.curve}
            label={`Solde prévu jusqu'à la fin de ${monthName}`}
            ticks={[0, Math.floor(fc.curve.length / 2), fc.curve.length - 1].map((i) => ({ i, label: `${fc.curve[i].day} ${monthShort}` }))}
            tip={(i) => `${fc.curve[i].day} ${monthName}`}
          />
        </div>
      </div>

      <div className="card space-y-2.5 text-sm">
        <h2 className="mb-1 font-bold">Le calcul</h2>
        <Line label="Solde actuel du compte" value={money(fc.balance)} />
        {fc.upcomingIncomes.length > 0 && <Line label={`Revenus automatiques à venir (${fc.upcomingIncomes.length})`} value={<span className="text-emerald-600 dark:text-emerald-400">+ {money(fc.upcomingIncomeTotal)}</span>} />}
        <Line label={`Abonnements à venir (${fc.upcomingSubs.length})`} value={`− ${money(fc.upcomingTotal)}`} />
        <Line label={`Dépenses au rythme moyen (${money(fc.dailyRate, { round: true })} × ${fc.daysLeft - 1} j)`} value={`− ${money(fc.projectedSpend)}`} />
        <div className="border-t border-slate-100 pt-2.5 dark:border-white/10">
          <Line label={<b>Solde estimé</b>} value={<b className="num">{money(fc.endBalance)}</b>} />
        </div>
        <button onClick={() => onTab('reglages')} className="pt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
          Le solde du compte n'est pas bon ? Ajuste-le dans les réglages →
        </button>
      </div>

      {fc.upcomingSubs.length + fc.upcomingIncomes.length > 0 && (
        <div className="card">
          <h2 className="mb-2 font-bold">D'ici la fin du mois</h2>
          {[...fc.upcomingIncomes, ...fc.upcomingSubs].sort((a, b) => a.date.localeCompare(b.date)).map((u) => (
            <div key={u.sub.id + u.date} className="flex items-center gap-2 py-1.5 text-sm">
              <span>{getCategory(u.sub.categoryId).icon}</span>
              <span className="flex-1">{u.sub.name}</span>
              <span className="muted">{shortDate(u.date)}</span>
              <span className={`num w-20 text-right font-semibold ${u.sub.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                {u.sub.type === 'income' ? '+' : ''}
                {money(u.sub.amount)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Line({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="muted">{label}</span>
      <span className="num shrink-0 font-semibold">{value}</span>
    </div>
  )
}

const shortMonth = (key: string) => new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(fromISO(`${key}-01`)).replace('.', '')

function LongForecastView({ months, onTab, picker }: { months: number; onTab: (t: Tab) => void; picker: React.ReactNode }) {
  const { transactions, subscriptions, settings } = useStore()
  const [adjust, setAdjust] = useState(0) // % de variation des dépenses courantes
  const fc = useMemo(() => forecastLong(transactions, subscriptions, settings.balanceOffset, months, 1 + adjust / 100), [transactions, subscriptions, settings.balanceOffset, months, adjust])
  const base = useMemo(() => (adjust ? forecastLong(transactions, subscriptions, settings.balanceOffset, months) : fc), [transactions, subscriptions, settings.balanceOffset, months, adjust, fc])
  const endKey = monthKey(fc.endDate)
  const endName = `fin ${monthLabel(endKey).toLowerCase()}`
  const tone = fc.low.value < 0 ? 'bad' : fc.endBalance < fc.balance ? 'warn' : 'good'
  const bg = { good: 'from-emerald-500 to-teal-600', warn: 'from-amber-500 to-orange-600', bad: 'from-rose-500 to-red-600' }[tone]
  const lowIndex = fc.points.findIndex((p) => p.date === fc.low.date)
  const ticks = fc.points.flatMap((p, i) => (p.date.endsWith('-01') ? [{ i, label: shortMonth(monthKey(p.date)) }] : []))
  const step = Math.ceil(ticks.length / 6)
  const hasIncome = subscriptions.some((s) => s.active && s.type === 'income')

  return (
    <div className="space-y-4">
      <PageHeader title="Prévisions" subtitle={`Jusqu'à ${endName}`} />
      {picker}

      <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${bg} p-5 text-white shadow-xl transition-colors`}>
        <div className="absolute -top-12 -right-6 h-40 w-40 rounded-full bg-white/10" />
        <div className="text-sm text-white/85">Solde estimé {endName}</div>
        <div className="num mt-1 text-5xl font-extrabold">{money(fc.endBalance, { round: true })}</div>
        <div className="mt-1 text-sm">
          {fc.monthlySaving >= 0 ? (
            <>
              Tu mets environ <b className="num">{money(fc.monthlySaving, { round: true })}</b> de côté par mois 💪
            </>
          ) : (
            <>
              Ton solde baisse d'environ <b className="num">{money(-fc.monthlySaving, { round: true })}</b> par mois
            </>
          )}
        </div>
        <div className="mt-1 text-xs text-white/75">Aujourd'hui : {money(fc.balance, { round: true })}</div>
      </div>

      {fc.low.value < fc.balance && (
        <div className={`flex items-center gap-3 rounded-2xl p-3 text-sm ring-1 ${fc.low.value < 0 ? 'bg-rose-500/10 ring-rose-500/25' : 'bg-amber-400/15 ring-amber-500/25'}`}>
          <span className="text-xl">{fc.low.value < 0 ? '🚨' : '📉'}</span>
          <span>
            {fc.low.value < 0 ? 'Découvert prévu' : 'Point bas'} le <b>{shortDate(fc.low.date)}</b> : <b className="num">{money(fc.low.value, { round: true })}</b>
            {fc.low.value < 0 && <span className="muted"> · il manquera {money(-fc.low.value, { round: true })}</span>}
          </span>
        </div>
      )}

      <div className="card">
        <h2 className="mb-3 font-bold">Évolution du solde</h2>
        <BalanceChart
          points={fc.points}
          label={`Solde prévu jusqu'à ${endName}`}
          ticks={ticks.filter((_, n) => n % step === 0)}
          tip={(i) => shortDate(fc.points[i].date)}
          low={lowIndex >= 0 ? lowIndex : undefined}
        />
      </div>

      <div className="card">
        <div className="flex items-baseline justify-between">
          <h2 className="font-bold">Et si…</h2>
          <span className="num text-sm font-semibold">{adjust === 0 ? 'rythme actuel' : `${adjust > 0 ? '+' : ''}${adjust} % de dépenses`}</span>
        </div>
        <p className="mt-0.5 text-sm muted">Fais varier tes dépenses courantes (hors récurrents) : {money(fc.dailyRate, { round: true })}/jour.</p>
        <input
          type="range"
          min={-50}
          max={30}
          step={5}
          value={adjust}
          onChange={(e) => setAdjust(Number(e.target.value))}
          className="mt-3 w-full accent-emerald-500"
          aria-label="Variation des dépenses courantes"
        />
        <div className="flex justify-between text-[11px] muted">
          <span>−50 %</span>
          <button onClick={() => setAdjust(0)} className="font-semibold">
            Réinitialiser
          </button>
          <span>+30 %</span>
        </div>
        {adjust !== 0 && (
          <p className="mt-2 rounded-xl bg-slate-50 p-2.5 text-sm dark:bg-white/5">
            {endName.charAt(0).toUpperCase() + endName.slice(1)} :{' '}
            <b className={`num ${fc.endBalance >= base.endBalance ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {fc.endBalance >= base.endBalance ? '+' : ''}
              {money(fc.endBalance - base.endBalance, { round: true })}
            </b>{' '}
            par rapport à ton rythme actuel.
          </p>
        )}
      </div>

      <div className="card">
        <h2 className="mb-2 font-bold">Mois par mois</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs muted">
                <th className="py-1.5 font-semibold">Mois</th>
                <th className="py-1.5 text-right font-semibold">Revenus</th>
                <th className="py-1.5 text-right font-semibold">Dépenses</th>
                <th className="py-1.5 text-right font-semibold">Solde fin</th>
              </tr>
            </thead>
            <tbody>
              {fc.months.map((m, n) => (
                <tr key={m.key} className="border-t border-slate-100 dark:border-white/5">
                  <td className="py-2 font-medium whitespace-nowrap">
                    {shortMonth(m.key)}
                    {n === 0 && <span className="ml-1 text-[10px] muted">reste</span>}
                  </td>
                  <td className="num py-2 text-right text-emerald-600 dark:text-emerald-400">{m.income ? `+${money(m.income, { round: true })}` : '—'}</td>
                  <td className="num py-2 text-right">−{money(m.recurring + m.variable, { round: true })}</td>
                  <td className={`num py-2 text-right font-semibold ${m.endBalance < 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}>{money(m.endBalance, { round: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs muted">
          Calcul : ton solde actuel, + tes revenus récurrents, − tes dépenses récurrentes, − tes dépenses courantes au rythme moyen. Les revenus ponctuels ne sont pas comptés.
        </p>
        {!hasIncome && (
          <button onClick={() => onTab('abonnements')} className="mt-2 text-left text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            Aucun revenu récurrent : ajoute ton salaire avec le + (« +1950 salaire tous les mois ») pour une projection juste →
          </button>
        )}
      </div>
    </div>
  )
}
