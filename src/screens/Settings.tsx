import { useRef, useState } from 'react'
import { Icon } from '../components/icons'
import { ImportSheet } from '../components/ImportSheet'
import { PageHeader } from '../components/PageHeader'
import { Segmented, useToast } from '../components/ui'
import { downloadBackup, readBackup, type Backup } from '../lib/backup'
import { getCategory } from '../lib/categories'
import { balanceAt } from '../lib/stats'
import { money, parseEuro } from '../lib/format'
import { useStore } from '../store'
import type { Theme } from '../types'

export function Settings({ onBack }: { onBack: () => void }) {
  const s = useStore()
  const toast = useToast()
  const file = useRef<HTMLInputElement>(null)
  const current = balanceAt(s.transactions, s.settings.balanceOffset)
  const [bal, setBal] = useState('')
  const [pending, setPending] = useState<Backup | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [importing, setImporting] = useState(false)
  const rules = [...s.rules.entries()].sort((a, b) => a[0].localeCompare(b[0]))

  const exportNow = async () => {
    const ok = await downloadBackup({ transactions: s.transactions, subscriptions: s.subscriptions, rules: rules.map(([key, categoryId]) => ({ key, categoryId })), settings: s.settings })
    toast(ok ? 'Sauvegarde téléchargée' : "Téléchargement annulé ou indisponible ici")
  }
  const importFile = async (f: File | undefined) => {
    if (!f) return
    try {
      setPending(await readBackup(f))
    } catch (e) {
      toast((e as Error).message || 'Fichier illisible.')
    } finally {
      if (file.current) file.current.value = ''
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Réglages"
        right={
          <button onClick={onBack} className="btn-soft mb-1 !rounded-full !py-2">
            <Icon name="left" size={18} /> Retour
          </button>
        }
      />

      <Section title="Apparence">
        <Segmented<Theme>
          value={s.settings.theme}
          onChange={(theme) => s.updateSettings({ theme })}
          options={[
            { value: 'system', label: 'Auto' },
            { value: 'light', label: '☀️ Clair' },
            { value: 'dark', label: '🌙 Sombre' },
          ]}
        />
      </Section>

      <Section title="Solde du compte" text={`Actuellement : ${money(current)}. Indique ce qu'affiche ta banque pour des prévisions justes.`}>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const cents = parseEuro(bal)
            if (isNaN(cents)) return toast('Montant illisible, essaie par ex. 1234,56')
            s.setBalance(cents, current)
            setBal('')
            toast(`Solde mis à jour : ${money(cents)} ✓`)
          }}
        >
          <div className="relative flex-1">
            <input className="input num pr-8" inputMode="decimal" placeholder="1 234,56" value={bal} onChange={(e) => setBal(e.target.value)} />
            <span className="absolute top-1/2 right-3 -translate-y-1/2 muted">€</span>
          </div>
          <button className="btn-primary" disabled={!bal}>
            Ajuster
          </button>
        </form>
      </Section>

      <Section title="Relevé bancaire" text="Importe les opérations exportées depuis ta banque (CSV, OFX, QIF). Les doublons avec tes saisies sont repérés.">
        <button className="btn-soft w-full" onClick={() => setImporting(true)}>
          <Icon name="upload" size={18} /> Importer un relevé
        </button>
        <ImportSheet open={importing} onClose={() => setImporting(false)} />
      </Section>

      <Section title="Sauvegarde" text="Tes données restent sur ce téléphone. Exporte une sauvegarde de temps en temps (et garde-la sur ton cloud) pour ne rien perdre.">
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-soft" onClick={exportNow}>
            <Icon name="download" size={18} /> Exporter
          </button>
          <button className="btn-soft" onClick={() => file.current?.click()}>
            <Icon name="upload" size={18} /> Importer
          </button>
        </div>
        {pending && (
          <div className="mt-3 rounded-2xl bg-amber-400/15 p-3 text-sm ring-1 ring-amber-500/25">
            <p>
              Remplacer toutes tes données par cette sauvegarde ({pending.transactions.length} opérations, {pending.subscriptions.length} abonnements) ?
            </p>
            <div className="mt-2 flex gap-2">
              <button className="btn-soft flex-1 !py-2" onClick={() => setPending(null)}>
                Annuler
              </button>
              <button
                className="btn-primary flex-1 !py-2"
                onClick={async () => {
                  await s.importBackup(pending)
                  setPending(null)
                  toast('Sauvegarde restaurée ✓')
                }}
              >
                Remplacer
              </button>
            </div>
          </div>
        )}
        <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => importFile(e.target.files?.[0])} />
      </Section>

      <Section title="Mots-clés appris" text="Quand tu corriges une catégorie, l'appli s'en souvient pour ce libellé.">
        {rules.length ? (
          <ul className="space-y-1">
            {rules.map(([key, cat]) => (
              <li key={key} className="flex items-center gap-2 rounded-xl px-1 py-1 text-sm">
                <span className="flex-1 truncate">« {key} »</span>
                <span className="muted">
                  → {getCategory(cat).icon} {getCategory(cat).name}
                </span>
                <button onClick={() => s.forgetRule(key)} className="rounded-full p-1.5 muted hover:bg-slate-100 dark:hover:bg-white/10" aria-label={`Oublier ${key}`}>
                  <Icon name="x" size={16} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm muted">Aucun pour l'instant.</p>
        )}
      </Section>

      <Section title="Données">
        <div className="space-y-2">
          {s.hasDemo ? (
            <button
              className="btn-soft w-full"
              onClick={() => {
                s.clearDemo()
                toast('Données de démo effacées')
              }}
            >
              🧪 Effacer les données de démo
            </button>
          ) : (
            <button
              className="btn-soft w-full"
              onClick={() => {
                s.loadDemo()
                toast('Données de démo ajoutées')
              }}
            >
              🧪 Recharger les données de démo
            </button>
          )}
          <button
            className="btn-danger w-full"
            onClick={() => {
              if (!confirmReset) return setConfirmReset(true)
              s.resetAll()
              setConfirmReset(false)
              toast('Tout a été effacé')
            }}
            onBlur={() => setConfirmReset(false)}
          >
            <Icon name="trash" size={18} /> {confirmReset ? 'Appuie encore pour tout effacer' : 'Tout effacer'}
          </button>
        </div>
      </Section>

      <Section title="Installer sur le téléphone">
        <ul className="space-y-1.5 text-sm muted">
          <li>
            <b className="text-slate-700 dark:text-slate-200">iPhone (Safari)</b> : bouton Partager ⬆️ → « Sur l'écran d'accueil ».
          </li>
          <li>
            <b className="text-slate-700 dark:text-slate-200">Android (Chrome)</b> : menu ⋮ → « Installer l'application ».
          </li>
          <li>Ensuite, l'appli marche même sans réseau.</li>
        </ul>
      </Section>
      <p className="pb-4 text-center text-xs muted">Mon Argent · 100 % local, aucun compte, aucun serveur.</p>
    </div>
  )
}

function Section({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <h2 className="font-bold">{title}</h2>
      {text && <p className="mt-0.5 mb-3 text-sm muted">{text}</p>}
      {!text && <div className="h-3" />}
      {children}
    </section>
  )
}
