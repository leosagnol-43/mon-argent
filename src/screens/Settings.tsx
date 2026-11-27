import { useRef, useState } from 'react'
import { Icon } from '../components/icons'
import { PageHeader } from '../components/PageHeader'
import { Segmented, useToast } from '../components/ui'
import { downloadBackup, readBackup } from '../lib/backup'
import { getCategory } from '../lib/categories'
import { balanceAt } from '../lib/stats'
import { money } from '../lib/format'
import { useStore } from '../store'
import type { Theme } from '../types'

export function Settings({ onBack }: { onBack: () => void }) {
  const s = useStore()
  const toast = useToast()
  const file = useRef<HTMLInputElement>(null)
  const current = balanceAt(s.transactions, s.settings.balanceOffset)
  const [bal, setBal] = useState('')
  const rules = [...s.rules.entries()].sort((a, b) => a[0].localeCompare(b[0]))

  const exportNow = () => {
    downloadBackup({ transactions: s.transactions, subscriptions: s.subscriptions, rules: rules.map(([key, categoryId]) => ({ key, categoryId })), settings: s.settings })
    toast('Sauvegarde téléchargée')
  }
  const importFile = async (f: File | undefined) => {
    if (!f) return
    try {
      const b = await readBackup(f)
      if (!confirm(`Remplacer toutes tes données par cette sauvegarde (${b.transactions.length} opérations, ${b.subscriptions.length} abonnements) ?`)) return
      await s.importBackup(b)
      toast('Sauvegarde restaurée ✓')
    } catch (e) {
      alert((e as Error).message || 'Fichier illisible.')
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
            const cents = Math.round(parseFloat(bal.replace(/\s/g, '').replace(',', '.')) * 100)
            if (isNaN(cents)) return
            s.setBalance(cents, current)
            setBal('')
            toast(`Solde ajusté à ${money(cents)}`)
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

      <Section title="Sauvegarde" text="Tes données restent sur ce téléphone. Exporte une sauvegarde de temps en temps (et garde-la sur ton cloud) pour ne rien perdre.">
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-soft" onClick={exportNow}>
            <Icon name="download" size={18} /> Exporter
          </button>
          <button className="btn-soft" onClick={() => file.current?.click()}>
            <Icon name="upload" size={18} /> Importer
          </button>
        </div>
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
              if (confirm('Tout effacer définitivement ? Pense à exporter une sauvegarde avant.')) {
                s.resetAll()
                toast('Tout a été effacé')
              }
            }}
          >
            <Icon name="trash" size={18} /> Tout effacer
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
