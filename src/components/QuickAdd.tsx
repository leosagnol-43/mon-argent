import { forwardRef, useMemo, useState } from 'react'
import { CATEGORIES, getCategory } from '../lib/categories'
import { addDays, shortDate, today } from '../lib/dates'
import { money, normalize } from '../lib/format'
import { parseQuick } from '../lib/parse'
import { useStore } from '../store'
import { Icon } from './icons'
import { useToast } from './ui'
import { useDark } from './useDark'

interface Suggestion {
  label: string
  amount: number
  categoryId: string
  type: 'expense' | 'income'
  count: number
}

/** Saisie éclair : un seul champ, l'appli devine montant, libellé et catégorie. */
export const QuickAdd = forwardRef<HTMLInputElement, { open: boolean; onClose: () => void }>(function QuickAdd({ open, onClose }, inputRef) {
  const { rules, transactions, addTransaction, deleteTransaction, learn } = useStore()
  const toast = useToast()
  const dark = useDark()
  const [text, setText] = useState('')
  const [date, setDate] = useState<string | null>(null)
  const [catOverride, setCatOverride] = useState<string | null>(null)

  const parsed = useMemo(() => parseQuick(text, rules), [text, rules])
  const categoryId = catOverride ?? parsed.categoryId
  const type = catOverride ? getCategory(catOverride).kind : parsed.type
  const finalDate = date ?? parsed.date ?? today()
  const canSave = !!parsed.amount && parsed.amount > 0

  // Saisies fréquentes (90 derniers jours)
  const frequent = useMemo<Suggestion[]>(() => {
    const since = addDays(today(), -90)
    const m = new Map<string, Suggestion & { last: string }>()
    for (const t of transactions) {
      if (t.subscriptionId || t.date < since || !t.label) continue
      const k = normalize(t.label)
      const s = m.get(k)
      if (!s) m.set(k, { label: t.label, amount: t.amount, categoryId: t.categoryId, type: t.type, count: 1, last: t.date })
      else {
        s.count++
        // on garde le montant et la catégorie de la saisie la plus récente
        if (t.date >= s.last) Object.assign(s, { amount: t.amount, categoryId: t.categoryId, type: t.type, label: t.label, last: t.date })
      }
    }
    return [...m.values()].filter((s) => s.count >= 2).sort((a, b) => b.count - a.count)
  }, [transactions])

  const q = normalize(parsed.label)
  const shown = useMemo(() => {
    if (!q) return frequent.slice(0, 8)
    const seen = new Set<string>()
    return frequent.filter((s) => {
      const n = normalize(s.label)
      if (!n.startsWith(q) && !n.includes(` ${q}`)) return false
      if (seen.has(n)) return false
      seen.add(n)
      return true
    }).slice(0, 6)
  }, [frequent, q])

  const reset = () => {
    setText('')
    setDate(null)
    setCatOverride(null)
  }
  const close = () => {
    reset()
    ;(document.activeElement as HTMLElement | null)?.blur()
    onClose()
  }

  const commit = (s: { amount: number; label: string; categoryId: string; type: 'expense' | 'income' }, d: string) => {
    const tx = addTransaction({ ...s, date: d })
    toast(`${s.type === 'income' ? '+' : '−'}${money(s.amount)} · ${s.label || getCategory(s.categoryId).name}${d !== today() ? ` (${shortDate(d)})` : ''}`, {
      label: 'Annuler',
      run: () => deleteTransaction(tx.id),
    })
    if (navigator.vibrate) navigator.vibrate(12)
  }

  const save = () => {
    if (!canSave) return
    const label = parsed.label
    if (catOverride && label) learn(label, catOverride)
    commit({ amount: parsed.amount!, label, categoryId, type }, finalDate)
    close()
  }

  const pickSuggestion = (s: Suggestion) => {
    if (!q) {
      commit(s, finalDate)
      close()
    } else {
      const amount = parsed.amount ?? s.amount
      setText(`${s.type === 'income' ? '+' : ''}${(amount / 100).toString().replace('.', ',')} ${s.label}`)
      setCatOverride(null)
      ;(inputRef as React.RefObject<HTMLInputElement>).current?.focus()
    }
  }

  const cat = getCategory(categoryId)
  const color = dark ? cat.dark : cat.color

  return (
    <>
      <div className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] transition-opacity duration-200 ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`} onClick={close} />
      <div
        className={`fixed inset-x-0 top-0 z-50 mx-auto max-w-lg transition-transform duration-300 ease-[cubic-bezier(.2,.9,.3,1.05)] ${open ? 'translate-y-0' : '-translate-y-[110%]'}`}
        aria-hidden={!open}
      >
        <div className="rounded-b-[28px] bg-white px-4 pt-safe pb-4 shadow-2xl dark:bg-slate-900">
          <form
            className="flex items-center gap-2 pt-3"
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <input
              ref={inputRef}
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                setCatOverride(null)
              }}
              onKeyDown={(e) => e.key === 'Escape' && close()}
              tabIndex={open ? 0 : -1}
              placeholder="12 kebab · 45,90 carrefour · +1200 salaire"
              className="input h-14 flex-1 text-lg"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
            />
            <button type="submit" disabled={!canSave} className="btn-primary h-14 w-14 shrink-0 !p-0" aria-label="Ajouter" tabIndex={open ? 0 : -1}>
              <Icon name="check" size={26} />
            </button>
          </form>

          {/* Aperçu de ce qui a été compris */}
          <div className={`mt-3 flex items-center gap-3 rounded-2xl p-3 transition ${text ? 'opacity-100' : 'opacity-50'}`} style={{ backgroundColor: `${color}18` }}>
            <span className="text-2xl">{cat.icon}</span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{parsed.label || (text ? cat.name : 'Tape un montant et un libellé')}</div>
              <div className="text-xs muted">
                {cat.name} · {shortDate(finalDate)}
              </div>
            </div>
            <div className={`num text-2xl font-bold ${type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
              {parsed.amount ? `${type === 'income' ? '+' : '−'}${money(parsed.amount)}` : '— €'}
            </div>
          </div>

          {/* Catégorie */}
          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
            {CATEGORIES.map((c) => {
              const on = c.id === categoryId
              const col = dark ? c.dark : c.color
              return (
                <button
                  key={c.id}
                  type="button"
                  tabIndex={open ? 0 : -1}
                  onClick={() => setCatOverride(c.id)}
                  className={`chip ${on ? '' : 'bg-slate-100 dark:bg-white/10'}`}
                  style={on ? { backgroundColor: `${col}2e`, boxShadow: `inset 0 0 0 1.5px ${col}` } : undefined}
                >
                  {c.icon} {c.name}
                </button>
              )
            })}
          </div>

          {/* Date */}
          <div className="mt-2 flex items-center gap-2">
            {[
              { l: "Aujourd'hui", d: today() },
              { l: 'Hier', d: addDays(today(), -1) },
            ].map((o) => (
              <button key={o.l} type="button" tabIndex={open ? 0 : -1} onClick={() => setDate(o.d)} className={`chip ${finalDate === o.d ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-100 dark:bg-white/10'}`}>
                {o.l}
              </button>
            ))}
            <label className={`chip relative cursor-pointer ${finalDate !== today() && finalDate !== addDays(today(), -1) ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-100 dark:bg-white/10'}`}>
              <Icon name="calendar" size={15} />
              {finalDate !== today() && finalDate !== addDays(today(), -1) ? shortDate(finalDate) : 'Autre date'}
              <input type="date" tabIndex={open ? 0 : -1} className="absolute inset-0 opacity-0" value={finalDate} max={addDays(today(), 366)} onChange={(e) => e.target.value && setDate(e.target.value)} />
            </label>
          </div>

          {/* Saisies fréquentes */}
          {shown.length > 0 && (
            <div className="mt-4">
              <div className="label">{q ? 'Suggestions' : 'Fréquents · un appui = ajouté'}</div>
              <div className="flex flex-wrap gap-2">
                {shown.map((s) => (
                  <button
                    key={`${s.label}${s.amount}`}
                    type="button"
                    tabIndex={open ? 0 : -1}
                    onClick={() => pickSuggestion(s)}
                    className="chip border border-slate-200 bg-white py-2 dark:border-white/10 dark:bg-white/5"
                  >
                    <span>{getCategory(s.categoryId).icon}</span>
                    <span>{s.label}</span>
                    <span className="num font-semibold muted">{money(s.amount).replace(',00', '')}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <button type="button" onClick={close} tabIndex={open ? 0 : -1} className="mx-auto mt-4 block h-1.5 w-12 rounded-full bg-slate-200 dark:bg-white/15" aria-label="Fermer" />
        </div>
      </div>
    </>
  )
})
