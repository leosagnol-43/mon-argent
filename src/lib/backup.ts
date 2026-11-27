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

export function downloadBackup(data: Omit<Backup, 'app' | 'version' | 'exportedAt'>) {
  const backup: Backup = { app: 'mon-argent', version: 1, exportedAt: new Date().toISOString(), ...data }
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `mon-argent-sauvegarde-${today()}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function readBackup(file: File): Promise<Backup> {
  const data = JSON.parse(await file.text())
  if (data?.app !== 'mon-argent' || !Array.isArray(data.transactions) || !Array.isArray(data.subscriptions)) {
    throw new Error('Ce fichier ne ressemble pas à une sauvegarde Mon Argent.')
  }
  return { ...data, rules: data.rules ?? [] }
}
