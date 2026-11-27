import { useMemo, useRef, useState } from 'react'
import { CATEGORIES, getCategory } from '../lib/categories'
import { shortDate } from '../lib/dates'
import { money } from '../lib/format'
import { applyMapping, enrich, guessMapping, parseStatement, readText, type CsvMapping, type ImportRow, type ParsedFile } from '../lib/importer'
import { useStore } from '../store'
import { Icon } from './icons'
import { Sheet, useToast } from './ui'

/** Import d'un relevé bancaire : choix du fichier → aperçu (catégories, doublons) → import. */
export function ImportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { transactions, rules, importTransactions, removeTransactions, learn } = useStore()
  const toast = useToast()
  const file = useRef<HTMLInputElement>(null)
  const [parsed, setParsed] = useState<ParsedFile | null>(null)
  const [rows, setRows] = useState<ImportRow[]>([])
  const [error, setError] = useState('')
  const [fileName, setFileName] = useState('')
  const [showDup, setShowDup] = useState(false)

  const close = () => {
    setParsed(null)
    setRows([])
    setError('')
    onClose()
  }

  const load = async (f: File | undefined) => {
    if (!f) return
    setError('')
    setFileName(f.name)
    try {
      const isPdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf'
      // pdf.js n'est chargé que pour les PDF (gros fichier)
      const p = isPdf ? await (await import('../lib/pdfStatement')).parsePdfStatement(await f.arrayBuffer()) : parseStatement(await readText(f))
      if (!p) throw new Error()
      setParsed(p)
      setRows(enrich(p.rows, transactions, rules))
      if (!p.rows.length)
        setError(
          p.format === 'CSV'
            ? "Je n'ai pas reconnu les colonnes : indique-les ci-dessous."
            : p.format === 'PDF'
              ? "Aucune opération trouvée dans ce PDF. S'il s'agit d'un scan (image), il ne peut pas être lu : essaie l'export CSV depuis le site de ta banque."
              : 'Aucune opération trouvée dans ce fichier.',
        )
    } catch {
      setError('Fichier illisible. Utilise un relevé PDF de ta banque, ou un export CSV, OFX ou QIF.')
    } finally {
      if (file.current) file.current.value = ''
    }
  }

  const remap = (m: CsvMapping) => {
    if (!parsed?.table) return
    const start = (guessMapping(parsed.table)?.headerRow ?? -1) + 1
    const r = applyMapping(parsed.table, start, m)
    setParsed({ ...parsed, rows: r, mapping: m })
    setRows(enrich(r, transactions, rules))
    setError(r.length ? '' : 'Toujours rien : vérifie les colonnes.')
  }

  const selected = rows.filter((r) => r.selected)
  const dups = rows.filter((r) => r.duplicate).length
  const stats = useMemo(() => {
    const exp = selected.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amount, 0)
    const inc = selected.filter((r) => r.type === 'income').reduce((s, r) => s + r.amount, 0)
    const dates = rows.map((r) => r.date).sort()
    return { exp, inc, from: dates[0], to: dates[dates.length - 1] }
  }, [rows, selected])

  const update = (key: number, patch: Partial<ImportRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  const doImport = () => {
    const ids = importTransactions(selected.map((r) => ({ amount: r.amount, type: r.type, label: r.label, categoryId: r.categoryId, date: r.date })))
    toast(`${ids.length} opération${ids.length > 1 ? 's' : ''} importée${ids.length > 1 ? 's' : ''} ✓`, { label: 'Annuler', run: () => removeTransactions(ids) })
    close()
  }

  const cols = parsed?.table ? Math.max(...parsed.table.slice(0, 50).map((r) => r.length)) : 0
  const colName = (i: number) => (parsed?.header?.[i] ? `${String.fromCharCode(65 + i)} · ${parsed.header[i]}` : `Colonne ${String.fromCharCode(65 + i)}`)
  const ColSelect = ({ label, value, onChange, allowNone }: { label: string; value: number; onChange: (v: number) => void; allowNone?: boolean }) => (
    <label className="block">
      <span className="label">{label}</span>
      <select className="input !py-2 text-sm" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {allowNone && <option value={-1}>—</option>}
        {Array.from({ length: cols }, (_, i) => (
          <option key={i} value={i}>
            {colName(i)}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <Sheet open={open} onClose={close} title="Importer un relevé">
      {!parsed ? (
        <div className="space-y-4">
          <button onClick={() => file.current?.click()} className="flex w-full flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-slate-300 px-4 py-8 text-center transition hover:border-emerald-500 dark:border-white/15">
            <Icon name="upload" size={30} className="text-emerald-500" />
            <span className="font-semibold">Choisir le fichier de ta banque</span>
            <span className="text-sm muted">Relevé PDF, CSV, OFX ou QIF</span>
          </button>
          <input ref={file} type="file" accept=".pdf,.csv,.txt,.ofx,.qfx,.qif,application/pdf,text/csv" className="hidden" onChange={(e) => load(e.target.files?.[0])} />
          {error && <p className="rounded-2xl bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
          <div className="rounded-2xl bg-slate-50 p-3 text-sm dark:bg-white/5">
            <p className="font-semibold">Où trouver ce fichier ?</p>
            <p className="mt-1 muted">
              <b>Le plus simple :</b> dans l'appli de ta banque, ouvre un <b>relevé de compte PDF</b> → Partager → Enregistrer dans Fichiers, puis choisis-le ici.
            </p>
            <p className="mt-1 muted">
              <b>Le plus fiable :</b> sur le site de ta banque, « Télécharger mes opérations » au format <b>CSV</b> (ou OFX / Money / Quicken).
            </p>
            <p className="mt-2 muted">Le fichier est lu sur ton appareil uniquement, rien n'est envoyé.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-bold dark:bg-white/10">{parsed.format}</span>
            <span className="min-w-0 flex-1 truncate muted">{fileName}</span>
            <button onClick={() => setParsed(null)} className="font-semibold text-emerald-600 dark:text-emerald-400">
              Changer
            </button>
          </div>

          {parsed.format === 'CSV' && parsed.mapping && (
            <details className="rounded-2xl bg-slate-50 p-3 dark:bg-white/5" open={!rows.length}>
              <summary className="cursor-pointer text-sm font-semibold">Colonnes {rows.length ? 'détectées' : 'à choisir'}</summary>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <ColSelect label="Date" value={parsed.mapping.date} onChange={(v) => remap({ ...parsed.mapping!, date: v })} />
                <ColSelect label="Libellé" value={parsed.mapping.label} onChange={(v) => remap({ ...parsed.mapping!, label: v })} />
                <ColSelect label="Montant" allowNone value={parsed.mapping.amount} onChange={(v) => remap({ ...parsed.mapping!, amount: v })} />
                {parsed.mapping.amount < 0 ? (
                  <>
                    <ColSelect label="Débit" allowNone value={parsed.mapping.debit} onChange={(v) => remap({ ...parsed.mapping!, debit: v })} />
                    <ColSelect label="Crédit" allowNone value={parsed.mapping.credit} onChange={(v) => remap({ ...parsed.mapping!, credit: v })} />
                  </>
                ) : (
                  <label className="flex items-end gap-2 pb-2 text-sm">
                    <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={parsed.mapping.invert} onChange={(e) => remap({ ...parsed.mapping!, invert: e.target.checked })} />
                    Dépenses en positif
                  </label>
                )}
              </div>
            </details>
          )}

          {error && <p className="rounded-2xl bg-amber-400/15 p-3 text-sm">{error}</p>}

          {rows.length > 0 && (
            <>
              <div className="rounded-2xl bg-slate-50 p-3 text-sm dark:bg-white/5">
                <b>{rows.length} opérations</b> du {shortDate(stats.from)} au {shortDate(stats.to)}
                {dups > 0 && (
                  <div className="mt-1 text-amber-700 dark:text-amber-400">
                    {dups} semble{dups > 1 ? 'nt' : ''} déjà saisie{dups > 1 ? 's' : ''} à la main : décochée{dups > 1 ? 's' : ''}.{' '}
                    <button className="font-semibold underline" onClick={() => setShowDup(!showDup)}>
                      {showDup ? 'Masquer' : 'Voir'}
                    </button>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between px-1 text-xs font-semibold muted">
                <button onClick={() => setRows((rs) => rs.map((r) => ({ ...r, selected: !r.duplicate })))}>Tout cocher</button>
                <button onClick={() => setRows((rs) => rs.map((r) => ({ ...r, selected: false })))}>Tout décocher</button>
              </div>
              <ul className="-mx-2 max-h-[46dvh] overflow-y-auto">
                {rows
                  .filter((r) => showDup || !r.duplicate || r.selected)
                  .map((r) => (
                    <li key={r.key} className={`flex items-center gap-2 rounded-2xl px-2 py-2 ${r.selected ? '' : 'opacity-45'}`}>
                      <input type="checkbox" className="h-5 w-5 shrink-0 accent-emerald-500" checked={r.selected} onChange={(e) => update(r.key, { selected: e.target.checked })} aria-label={`Importer ${r.label}`} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium" title={r.rawLabel}>
                          {r.label}
                          {r.duplicate && <span className="ml-1 rounded-full bg-amber-500/15 px-1.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">déjà saisi ?</span>}
                        </div>
                        <div className="flex items-center gap-1 text-xs muted">
                          <span className="shrink-0">{shortDate(r.date)} ·</span>
                          <select
                            value={r.categoryId}
                            onChange={(e) => {
                              update(r.key, { categoryId: e.target.value })
                              learn(r.label, e.target.value)
                            }}
                            className="min-w-0 truncate rounded-md bg-transparent py-0.5 font-medium text-slate-700 dark:text-slate-200"
                          >
                            {CATEGORIES.filter((c) => c.kind === r.type).map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.icon} {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <span className={`num shrink-0 text-sm font-semibold ${r.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                        {r.type === 'income' ? '+' : '−'}
                        {money(r.amount)}
                      </span>
                    </li>
                  ))}
              </ul>
              <button className="btn-primary w-full" disabled={!selected.length} onClick={doImport}>
                Importer {selected.length} opération{selected.length > 1 ? 's' : ''}
              </button>
              <p className="text-center text-xs muted">
                −{money(stats.exp, { round: true })} · +{money(stats.inc, { round: true })} · {getCategory('autres').icon} change une catégorie : l'appli s'en souviendra
              </p>
            </>
          )}
        </div>
      )}
    </Sheet>
  )
}
