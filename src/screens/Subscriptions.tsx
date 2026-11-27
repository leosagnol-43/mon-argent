import { useMemo, useState } from 'react'
import { CategoryBadge, CategoryGrid } from '../components/CategoryGrid'
import { Icon } from '../components/icons'
import { PageHeader } from '../components/PageHeader'
import { Empty, Segmented, Sheet, useToast } from '../components/ui'
import { getCategory } from '../lib/categories'
import { addDays, daysBetween, shortDate, today } from '../lib/dates'
import { money, uid } from '../lib/format'
import { detectSubscriptions, FREQ_LABEL, isIncome, monthlyCost, nextOccurrence, upcoming } from '../lib/subscriptions'
import { useStore } from '../store'
import type { Frequency, Subscription, TxType } from '../types'

const WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

export function Subscriptions() {
  const { subscriptions, transactions, settings, acceptSuggestion, dismissSuggestion } = useStore()
  const toast = useToast()
  const [editing, setEditing] = useState<Subscription | TxType | null>(null)
  const active = subscriptions.filter((s) => s.active && !isIncome(s))
  const incomes = subscriptions.filter(isIncome).sort((a, b) => Number(b.active) - Number(a.active) || (nextOccurrence(a) ?? '9').localeCompare(nextOccurrence(b) ?? '9'))
  const incomePerMonth = incomes.filter((s) => s.active).reduce((s, x) => s + monthlyCost(x), 0)
  const subsOnly = active.filter((x) => x.categoryId !== 'logement')
  const fixed = active.filter((x) => x.categoryId === 'logement')
  const perMonth = subsOnly.reduce((s, x) => s + monthlyCost(x), 0)
  const fixedPerMonth = fixed.reduce((s, x) => s + monthlyCost(x), 0)
  const suggestions = useMemo(() => detectSubscriptions(transactions, subscriptions, settings.dismissedSuggestions), [transactions, subscriptions, settings.dismissedSuggestions])
  const soon = upcoming(subscriptions, today(), addDays(today(), 7))
  const sorted = subscriptions.filter((s) => !isIncome(s)).sort((a, b) => Number(b.active) - Number(a.active) || (nextOccurrence(a) ?? '9').localeCompare(nextOccurrence(b) ?? '9'))

  return (
    <div className="space-y-4">
      <PageHeader
        title="Abonnements"
        right={
          <button onClick={() => setEditing('expense')} className="btn-primary mb-1 !rounded-full !py-2.5">
            <Icon name="plus" size={18} /> Ajouter
          </button>
        }
      />

      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-fuchsia-500 to-indigo-600 p-5 text-white shadow-xl shadow-fuchsia-600/20">
        <div className="absolute -right-8 -bottom-12 h-40 w-40 rounded-full bg-white/10" />
        <div className="text-sm text-white/80">Tes abonnements te coûtent</div>
        <div className="num mt-1 text-4xl font-extrabold">
          {money(perMonth * 12, { round: true })}
          <span className="text-xl font-semibold text-white/80"> /an</span>
        </div>
        <div className="mt-2 text-sm text-white/85">
          soit <b className="num">{money(perMonth)}</b> par mois · {subsOnly.length} abonnement{subsOnly.length > 1 ? 's' : ''}
        </div>
        {fixed.length > 0 && (
          <div className="mt-1 text-xs text-white/75">
            + {money(fixedPerMonth, { round: true })}/mois de charges fixes ({fixed.map((f) => f.name).join(', ')})
          </div>
        )}
      </div>

      {suggestions.map((s) => (
        <div key={s.key} className="card animate-fade ring-1 ring-sky-500/30">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🕵️</span>
            <p className="flex-1 text-sm">
              <b>{s.label}</b> à <b className="num">{money(s.amount)}</b> revient chaque mois.{' '}
              {s.type === 'income' ? "L'ajouter aux revenus automatiques ?" : 'Le transformer en abonnement ?'}
            </p>
          </div>
          <div className="mt-3 flex gap-2">
            <button className="btn-soft flex-1 !py-2.5" onClick={() => dismissSuggestion(s.key)}>
              Non merci
            </button>
            <button
              className="btn-primary flex-1 !py-2.5"
              onClick={() => {
                acceptSuggestion(s)
                toast(`${s.label} ajouté aux ${s.type === 'income' ? 'revenus automatiques' : 'abonnements'}`)
              }}
            >
              Oui, le suivre
            </button>
          </div>
        </div>
      ))}

      {soon.length > 0 && (
        <div className="card">
          <div className="mb-2 flex items-center gap-2 font-semibold">
            <Icon name="bell" size={18} className="text-amber-500" /> Dans les 7 prochains jours
          </div>
          {soon.map((u) => (
            <div key={u.sub.id + u.date} className="flex items-center gap-2 py-1 text-sm">
              <span className="w-24 font-medium text-amber-600 dark:text-amber-400">{shortDate(u.date)}</span>
              <span className="flex-1">{u.sub.name}</span>
              <span className={`num font-semibold ${isIncome(u.sub) ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                {isIncome(u.sub) ? '+' : ''}
                {money(u.sub.amount)}
              </span>
            </div>
          ))}
          <div className="mt-2 border-t border-slate-100 pt-2 text-right text-sm dark:border-white/10">
            Prélevé : <b className="num">{money(soon.filter((u) => !isIncome(u.sub)).reduce((s, u) => s + u.sub.amount, 0))}</b>
          </div>
        </div>
      )}

      <div className="card !px-2">
        {sorted.length ? (
          sorted.map((s) => {
            const next = nextOccurrence(s)
            const unused = s.active && daysBetween(s.lastUsed ?? s.startDate, today()) > 60
            return (
              <button key={s.id} onClick={() => setEditing(s)} className={`flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 ${s.active ? '' : 'opacity-50'}`}>
                <CategoryBadge id={s.categoryId} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">
                    {s.name} {unused && <span className="ml-1 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">pas utilisé ?</span>}
                  </div>
                  <div className="text-xs muted">{s.active ? (next ? `Prochain : ${shortDate(next)}` : '—') : 'En pause'}</div>
                </div>
                <div className="text-right">
                  <div className="num font-semibold">{money(s.amount)}</div>
                  <div className="text-[11px] muted">{FREQ_LABEL[s.frequency]}</div>
                </div>
              </button>
            )
          })
        ) : (
          <Empty icon="🔁" title="Aucun abonnement" text="Ajoute ton loyer, Netflix, ton forfait… Ils seront comptés automatiquement chaque mois." />
        )}
      </div>
      <div className="card !px-2">
        <div className="flex items-center justify-between px-2 pb-1">
          <div>
            <h2 className="font-bold">Revenus automatiques</h2>
            {incomes.length > 0 && <div className="text-xs muted">+{money(incomePerMonth, { round: true })} par mois, ajoutés tout seuls</div>}
          </div>
          <button onClick={() => setEditing('income')} className="chip bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
            <Icon name="plus" size={16} /> Revenu
          </button>
        </div>
        {incomes.length ? (
          incomes.map((s) => {
            const next = nextOccurrence(s)
            return (
              <button key={s.id} onClick={() => setEditing(s)} className={`flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 ${s.active ? '' : 'opacity-50'}`}>
                <CategoryBadge id="revenus" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{s.name}</div>
                  <div className="text-xs muted">{s.active ? (next ? `Prochain : ${shortDate(next)}` : '—') : 'En pause'}</div>
                </div>
                <div className="text-right">
                  <div className="num font-semibold text-emerald-600 dark:text-emerald-400">+{money(s.amount)}</div>
                  <div className="text-[11px] muted">{FREQ_LABEL[s.frequency]}</div>
                </div>
              </button>
            )
          })
        ) : (
          <p className="px-2 py-3 text-sm muted">Salaire, CAF, APL, pension… Ajoute-les une fois : ils seront comptés automatiquement chaque mois.</p>
        )}
      </div>

      <p className="px-2 text-center text-xs muted">Astuce : ajoute aussi ton loyer et tes factures récurrentes ici, les prévisions seront plus justes.</p>

      {editing && <SubEditor sub={typeof editing === 'string' ? null : editing} initialType={typeof editing === 'string' ? editing : editing.type ?? 'expense'} onClose={() => setEditing(null)} />}
    </div>
  )
}

function SubEditor({ sub, initialType, onClose }: { sub: Subscription | null; initialType: TxType; onClose: () => void }) {
  const { saveSubscription, deleteSubscription } = useStore()
  const toast = useToast()
  const [f, setF] = useState({
    type: initialType,
    name: sub?.name ?? '',
    amount: sub ? (sub.amount / 100).toString().replace('.', ',') : '',
    frequency: sub?.frequency ?? ('monthly' as Frequency),
    day: sub?.day ?? Number(today().slice(8)),
    month: sub?.month ?? Number(today().slice(5, 7)),
    categoryId: sub?.categoryId ?? (initialType === 'income' ? 'revenus' : 'abonnements'),
    active: sub?.active ?? true,
    lastUsed: sub?.lastUsed,
  })
  const cents = Math.round(parseFloat(f.amount.replace(',', '.')) * 100)
  const valid = f.name.trim() && cents > 0

  const save = () => {
    if (!valid) return
    const t = today()
    const day = f.frequency === 'weekly' ? Math.min(f.day, 7) : f.day
    saveSubscription({
      id: sub?.id ?? uid(),
      startDate: sub?.startDate ?? t,
      lastGenerated: sub?.lastGenerated ?? addDays(t, -1),
      lastUsed: f.lastUsed ?? (sub ? undefined : t),
      name: f.name.trim(),
      amount: cents,
      frequency: f.frequency,
      day,
      month: f.frequency === 'yearly' ? f.month : undefined,
      categoryId: f.type === 'income' ? 'revenus' : f.categoryId === 'revenus' ? 'abonnements' : f.categoryId,
      type: f.type === 'income' ? 'income' : undefined,
      active: f.active,
      demo: sub?.demo,
    })
    toast(f.type === 'income' ? (sub ? 'Revenu modifié' : 'Revenu automatique ajouté') : sub ? 'Abonnement modifié' : 'Abonnement ajouté')
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title={sub ? sub.name : f.type === 'income' ? 'Nouveau revenu automatique' : 'Nouvel abonnement'}>
      <div className="space-y-4">
        <Segmented<TxType>
          value={f.type}
          onChange={(type) => setF({ ...f, type })}
          options={[
            { value: 'expense', label: 'Dépense' },
            { value: 'income', label: 'Revenu' },
          ]}
        />
        <div className="grid grid-cols-[1.4fr_1fr] gap-3">
          <div>
            <label className="label">Nom</label>
            <input className="input" placeholder={f.type === 'income' ? 'Salaire, CAF…' : 'Netflix'} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </div>
          <div>
            <label className="label">{f.type === 'income' ? 'Montant' : 'Prix'}</label>
            <div className="relative">
              <input className="input num pr-8 font-bold" inputMode="decimal" placeholder="13,49" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
              <span className="absolute top-1/2 right-3 -translate-y-1/2 muted">€</span>
            </div>
          </div>
        </div>
        <div>
          <label className="label">Fréquence</label>
          <Segmented
            value={f.frequency}
            onChange={(frequency) => setF({ ...f, frequency, day: frequency === 'weekly' ? 1 : f.day })}
            options={[
              { value: 'weekly', label: 'Semaine' },
              { value: 'monthly', label: 'Mois' },
              { value: 'yearly', label: 'Année' },
            ]}
          />
        </div>
        <div>
          <label className="label">{f.type === 'income' ? 'Versé le' : 'Prélevé le'}</label>
          {f.frequency === 'weekly' ? (
            <select className="input" value={f.day} onChange={(e) => setF({ ...f, day: Number(e.target.value) })}>
              {WEEKDAYS.map((w, i) => (
                <option key={w} value={i + 1}>
                  chaque {w}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex gap-2">
              <select className="input" value={f.day} onChange={(e) => setF({ ...f, day: Number(e.target.value) })}>
                {Array.from({ length: 31 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i === 0 ? '1er' : i + 1}
                  </option>
                ))}
              </select>
              {f.frequency === 'yearly' ? (
                <select className="input" value={f.month} onChange={(e) => setF({ ...f, month: Number(e.target.value) })}>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="flex items-center px-2 whitespace-nowrap muted">de chaque mois</span>
              )}
            </div>
          )}
        </div>
        {f.type === 'expense' && (
          <div>
            <label className="label">Catégorie</label>
            <CategoryGrid kind="expense" value={f.categoryId === 'revenus' ? 'abonnements' : f.categoryId} onChange={(categoryId) => setF({ ...f, categoryId })} />
          </div>
        )}
        {sub && f.type === 'income' && (
          <label className="flex items-center justify-between rounded-2xl bg-slate-50 p-3 text-sm dark:bg-white/5">
            <span>Actif (ajouté chaque mois)</span>
            <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
          </label>
        )}
        {sub && f.type === 'expense' && (
          <div className="flex flex-col gap-2 rounded-2xl bg-slate-50 p-3 text-sm dark:bg-white/5">
            <div className="flex items-center justify-between">
              <span>
                Dernière utilisation : <b>{f.lastUsed ? shortDate(f.lastUsed) : 'jamais indiquée'}</b>
              </span>
              <button className="chip bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" onClick={() => setF({ ...f, lastUsed: today() })}>
                Je l'utilise ✓
              </button>
            </div>
            <label className="flex items-center justify-between">
              <span>Actif (compté chaque mois)</span>
              <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
            </label>
          </div>
        )}
        <div className="flex gap-3 pt-1">
          {sub && (
            <button
              className="btn-danger"
              onClick={() => {
                deleteSubscription(sub.id)
                toast(f.type === 'income' ? 'Revenu supprimé' : 'Abonnement supprimé')
                onClose()
              }}
            >
              <Icon name="trash" size={18} />
            </button>
          )}
          <button className="btn-primary flex-1" disabled={!valid} onClick={save}>
            Enregistrer
          </button>
        </div>
        {!sub && <p className="text-center text-xs muted">Il sera ajouté automatiquement à ton historique à chaque échéance. {f.type === 'income' ? 'Soit' : 'Coût :'} {valid ? `${money(monthlyCost({ amount: cents, frequency: f.frequency } as Subscription) * 12, { round: true })}/an` : '—'}</p>}
        {sub && f.type === 'expense' && <p className="text-center text-xs muted">{getCategory(f.categoryId).icon} {money(monthlyCost({ amount: cents || 0, frequency: f.frequency } as Subscription) * 12, { round: true })} par an</p>}
      </div>
    </Sheet>
  )
}
