import { useMemo } from 'react'
import { CategoryBreakdown } from '../components/CategoryBreakdown'
import { Donut } from '../components/Donut'
import { Icon } from '../components/icons'
import { PageHeader } from '../components/PageHeader'
import { TxRow } from '../components/TxRow'
import { Empty, useToast } from '../components/ui'
import { getCategory } from '../lib/categories'
import { addDays, currentMonth, monthLabel, shortDate, today } from '../lib/dates'
import { forecast } from '../lib/forecast'
import { money } from '../lib/format'
import { computeInsights, monthReport } from '../lib/insights'
import { byCategory, compareMonths, inMonth, totals } from '../lib/stats'
import { upcoming } from '../lib/subscriptions'
import { useStore } from '../store'
import type { Transaction } from '../types'
import type { Tab } from '../components/BottomNav'

const TONE: Record<string, string> = {
  good: 'from-emerald-500/15 to-emerald-500/5 ring-emerald-500/20',
  warn: 'from-amber-500/15 to-amber-500/5 ring-amber-500/20',
  bad: 'from-rose-500/15 to-rose-500/5 ring-rose-500/20',
  info: 'from-sky-500/12 to-sky-500/5 ring-sky-500/15',
}
export const TONE_TEXT = { good: 'text-emerald-600 dark:text-emerald-400', warn: 'text-amber-600 dark:text-amber-400', bad: 'text-rose-600 dark:text-rose-400' }

export function Home({ onTab, onEdit, onCategory }: { onTab: (t: Tab) => void; onEdit: (t: Transaction) => void; onCategory: (id: string) => void }) {
  const store = useStore()
  const { transactions, subscriptions, settings, hasDemo, clearDemo, updateSettings } = store
  const toast = useToast()
  const key = currentMonth()
  const month = inMonth(transactions, key)
  const tot = totals(month)
  const cmp = useMemo(() => compareMonths(transactions, key), [transactions, key])
  const fc = useMemo(() => forecast(transactions, subscriptions, settings.balanceOffset), [transactions, subscriptions, settings.balanceOffset])
  const insights = useMemo(() => computeInsights(transactions, subscriptions, fc), [transactions, subscriptions, fc])
  const soon = upcoming(subscriptions, today(), addDays(today(), 7))
  const report = useMemo(() => monthReport(transactions), [transactions])
  const showReport = report && Number(today().slice(8)) <= 10 && !settings.dismissedReports.includes(report.key)

  const pctByCat = new Map(cmp.categories.map((c) => [c.categoryId, c.pct]))
  const cats = byCategory(month).map((c) => ({ ...c, pct: cmp.hasPrevious ? pctByCat.get(c.categoryId) : null }))
  const recent = [...transactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 5)
  const expPct = cmp.previous.expense > 0 ? ((cmp.current.expense - cmp.previous.expense) / cmp.previous.expense) * 100 : null

  return (
    <div className="space-y-4">
      <PageHeader
        subtitle="Ce mois-ci"
        title={monthLabel(key)}
        right={
          <button onClick={() => onTab('reglages')} className="mb-1 rounded-full p-2.5 muted hover:bg-white dark:hover:bg-white/10" aria-label="Réglages">
            <Icon name="settings" />
          </button>
        }
      />

      {hasDemo && (
        <div className="flex animate-fade items-center gap-3 rounded-2xl bg-amber-400/15 p-3 text-sm ring-1 ring-amber-500/25">
          <span className="text-lg">🧪</span>
          <span className="flex-1">Ce sont des <b>données de démo</b> pour découvrir l'appli.</span>
          <button
            className="rounded-xl bg-amber-500 px-3 py-1.5 font-semibold text-white active:scale-95"
            onClick={() => {
              clearDemo()
              toast('Démo effacée. À toi de jouer !')
            }}
          >
            Effacer
          </button>
        </div>
      )}

      {showReport && report && (
        <div className="card animate-fade">
          <div className="mb-2 flex items-start justify-between">
            <div>
              <div className="text-xs font-semibold tracking-wide text-emerald-600 uppercase dark:text-emerald-400">Bilan du mois</div>
              <div className="text-lg font-bold">{monthLabel(report.key)}</div>
            </div>
            <button onClick={() => updateSettings({ dismissedReports: [...settings.dismissedReports, report.key] })} className="rounded-full p-1.5 muted hover:bg-slate-100 dark:hover:bg-white/10" aria-label="Fermer le bilan">
              <Icon name="x" size={18} />
            </button>
          </div>
          <p className="text-sm">
            {report.net >= 0 ? (
              <>
                Tu as mis <b className="text-emerald-600 dark:text-emerald-400">{money(report.net, { round: true })}</b> de côté 🎉
              </>
            ) : (
              <>
                Tu as dépensé <b className="text-rose-600 dark:text-rose-400">{money(-report.net, { round: true })}</b> de plus que tes revenus.
              </>
            )}{' '}
            Dépenses : <b>{money(report.expense, { round: true })}</b>
            {report.vsPrev !== null && (
              <span className="muted">
                {' '}
                ({report.vsPrev > 0 ? '+' : ''}
                {Math.round(report.vsPrev)} % vs le mois d'avant)
              </span>
            )}
            .
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {report.top.map((c) => (
              <span key={c.categoryId} className="chip bg-slate-100 dark:bg-white/10">
                {getCategory(c.categoryId).icon} {getCategory(c.categoryId).name} <b className="num">{money(c.amount, { round: true })}</b>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Résumé du mois */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-500 to-sky-600 p-5 text-white shadow-xl shadow-emerald-600/20">
        <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-white/10" />
        <button onClick={() => onTab('reglages')} className="text-left">
          <div className="text-sm font-medium text-white/80">Sur ton compte</div>
          <div className="num mt-1 text-4xl font-extrabold">{money(fc.balance)}</div>
          <div className="mt-0.5 text-xs text-white/80">
            Ce mois-ci : <b className="num">{money(tot.net, { sign: true })}</b>
            {!settings.balanceSet && !hasDemo && <span> · touche pour régler ton vrai solde</span>}
          </div>
        </button>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/15 p-3">
            <div className="text-xs text-white/80">Dépensé</div>
            <div className="num text-lg font-bold">{money(tot.expense, { round: true })}</div>
            {expPct !== null && cmp.hasPrevious && (
              <div className="text-[11px] text-white/80">
                {expPct > 0 ? '+' : ''}
                {Math.round(expPct)} % vs {monthLabel(cmp.prevKey, false).toLowerCase()} à date
              </div>
            )}
          </div>
          <div className="rounded-2xl bg-white/15 p-3">
            <div className="text-xs text-white/80">Revenus</div>
            <div className="num text-lg font-bold">{money(tot.income, { round: true })}</div>
            <div className="text-[11px] text-white/80">ce mois-ci</div>
          </div>
        </div>
        <button onClick={() => onTab('previsions')} className="mt-3 flex w-full items-center justify-between rounded-2xl bg-white/95 px-3 py-2.5 text-sm text-slate-800 transition active:scale-[0.98]">
          <span>Reste à vivre</span>
          <span className={`num font-bold ${TONE_TEXT[fc.tone]}`}>
            {money(Math.max(0, fc.perDay), { round: true })} / jour
            <Icon name="right" size={16} className="ml-1 inline" />
          </span>
        </button>
      </div>

      {/* Conseils */}
      {insights.length > 0 && (
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0">
          {insights.map((i, n) => (
            <div key={i.id} style={{ animationDelay: `${n * 60}ms` }} className={`w-[78%] max-w-xs shrink-0 animate-fade snap-start sm:w-auto sm:max-w-none rounded-3xl bg-gradient-to-br p-4 ring-1 ${TONE[i.tone]}`}>
              <div className="text-2xl">{i.icon}</div>
              <div className="mt-2 leading-snug font-semibold">{i.title}</div>
              {i.text && <div className="mt-1 text-sm muted">{i.text}</div>}
            </div>
          ))}
        </div>
      )}

      {/* Prélèvements à venir */}
      {soon.length > 0 && (
        <button onClick={() => onTab('abonnements')} className="card block w-full text-left">
          <div className="mb-2 flex items-center gap-2 font-semibold">
            <Icon name="bell" size={18} className="text-amber-500" /> À venir dans les 7 prochains jours
          </div>
          <div className="space-y-1.5">
            {soon.slice(0, 4).map((u) => (
              <div key={u.sub.id + u.date} className="flex items-center gap-2 text-sm">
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
        </button>
      )}

      {/* Graphique par catégorie */}
      <div className="card">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-bold">Par catégorie</h2>
          {cmp.hasPrevious && <span className="text-xs muted">vs {monthLabel(cmp.prevKey, false).toLowerCase()} à date</span>}
        </div>
        {cats.length ? (
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            <Donut data={cats} />
            <div className="w-full flex-1">
              <CategoryBreakdown rows={cats} onPick={onCategory} />
            </div>
          </div>
        ) : (
          <Empty icon="🍃" title="Aucune dépense ce mois-ci" text="Appuie sur + pour en ajouter une." />
        )}
      </div>

      {/* Dernières opérations */}
      <div className="card">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="font-bold">Dernières opérations</h2>
          <button onClick={() => onTab('historique')} className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            Tout voir
          </button>
        </div>
        {recent.length ? recent.map((t) => <TxRow key={t.id} tx={t} showDate onClick={() => onEdit(t)} />) : <Empty icon="✍️" title="Rien pour l'instant" text="Tape « 12 kebab » après avoir appuyé sur +." />}
      </div>
    </div>
  )
}
