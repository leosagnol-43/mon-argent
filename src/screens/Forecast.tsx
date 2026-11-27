import { useMemo } from 'react'
import { BalanceChart } from '../components/LineChart'
import { PageHeader } from '../components/PageHeader'
import { getCategory } from '../lib/categories'
import { currentMonth, fromISO, monthLabel, shortDate } from '../lib/dates'
import { forecast } from '../lib/forecast'
import { money } from '../lib/format'
import { useStore } from '../store'
import type { Tab } from '../components/BottomNav'

const TONES = {
  good: { bg: 'from-emerald-500 to-teal-600', label: 'Tranquille 😌', hint: 'Tu peux continuer comme ça.' },
  warn: { bg: 'from-amber-500 to-orange-600', label: 'Attention 👀', hint: 'Un peu plus serré que ton rythme habituel.' },
  bad: { bg: 'from-rose-500 to-red-600', label: 'Serré 🚨', hint: 'Il va falloir lever le pied.' },
}

export function Forecast({ onTab }: { onTab: (t: Tab) => void }) {
  const { transactions, subscriptions, settings } = useStore()
  const fc = useMemo(() => forecast(transactions, subscriptions, settings.balanceOffset), [transactions, subscriptions, settings.balanceOffset])
  const key = currentMonth()
  const monthName = monthLabel(key, false).toLowerCase()
  const monthShort = new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(fromISO(`${key}-01`))
  const tone = TONES[fc.tone]

  return (
    <div className="space-y-4">
      <PageHeader title="Prévisions" subtitle={`Fin ${monthName}`} />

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
          <BalanceChart points={fc.curve} monthName={monthName} monthShort={monthShort} />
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
