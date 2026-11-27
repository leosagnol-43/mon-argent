import type { Rule, Settings, Subscription, Transaction } from '../types'
import { today } from './dates'

export interface Backup {
  app: 'mon-argent'
  version: 1
  exportedAt: string
  transactions: Transaction[]
  subscriptions: Subscription[]
  rules: Rule[]
  settings: Settings
}

type ClaudeHost = { use?: (n: string) => Promise<{ save: (f: { filename: string; data: string | Blob }) => Promise<unknown> } | null> }

/** Renvoie true si la sauvegarde a été proposée au téléchargement. */
export async function downloadBackup(data: Omit<Backup, 'app' | 'version' | 'exportedAt'>): Promise<boolean> {
  const backup: Backup = { app: 'mon-argent', version: 1, exportedAt: new Date().toISOString(), ...data }
  const json = JSON.stringify(backup, null, 2)
  const filename = `mon-argent-sauvegarde-${today()}.json`
  // Version en ligne sur claude.ai : le téléchargement passe par la plateforme.
  const host = (window as unknown as { claude?: ClaudeHost }).claude
  if (host?.use) {
    const dl = await host.use('downloads').catch(() => null)
    if (!dl) return false
    try {
      await dl.save({ filename, data: json })
      return true
    } catch {
      return false
    }
  }
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

export async function readBackup(file: File): Promise<Backup> {
  const data = JSON.parse(await file.text())
  if (data?.app !== 'mon-argent' || !Array.isArray(data.transactions) || !Array.isArray(data.subscriptions)) {
    throw new Error('Ce fichier ne ressemble pas à une sauvegarde Mon Argent.')
  }
  return { ...data, rules: data.rules ?? [] }
}
