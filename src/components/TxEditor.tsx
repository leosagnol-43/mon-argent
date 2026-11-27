import { useEffect, useState } from 'react'
import { getCategory } from '../lib/categories'
import { useStore } from '../store'
import type { Transaction } from '../types'
import { CategoryGrid } from './CategoryGrid'
import { Segmented, Sheet, useToast } from './ui'

const toCents = (s: string) => Math.round(parseFloat(s.replace(',', '.').replace(/[^\d.]/g, '')) * 100)

export function TxEditor({ tx, onClose }: { tx: Transaction | null; onClose: () => void }) {
  const { updateTransaction, deleteTransaction, restoreTransaction } = useStore()
  const toast = useToast()
  const [form, setForm] = useState({ amount: '', label: '', categoryId: 'autres', date: '', type: 'expense' as Transaction['type'] })

  useEffect(() => {
    if (tx) setForm({ amount: (tx.amount / 100).toString().replace('.', ','), label: tx.label, categoryId: tx.categoryId, date: tx.date, type: tx.type })
  }, [tx])

  if (!tx) return null
  const cents = toCents(form.amount)
  const valid = cents > 0 && form.date

  const save = () => {
    if (!valid) return
    const catChanged = form.categoryId !== tx.categoryId
    updateTransaction({ ...tx, amount: cents, label: form.label.trim(), categoryId: form.categoryId, date: form.date, type: form.type }, catChanged && !!form.label.trim())
    toast(catChanged && form.label.trim() ? `C'est noté : « ${form.label.trim()} » → ${getCategory(form.categoryId).name}` : 'Modifié')
    onClose()
  }
  const remove = () => {
    const t = deleteTransaction(tx.id)
    onClose()
    if (t) toast('Opération supprimée', { label: 'Annuler', run: () => restoreTransaction(t) })
  }

  return (
    <Sheet open onClose={onClose} title="Modifier">
      <div className="space-y-4">
        <Segmented
          value={form.type}
          onChange={(type) => setForm((f) => ({ ...f, type, categoryId: type === 'income' ? 'revenus' : f.categoryId === 'revenus' ? 'autres' : f.categoryId }))}
          options={[
            { value: 'expense', label: 'Dépense' },
            { value: 'income', label: 'Revenu' },
          ]}
        />
        <div className="grid grid-cols-[1fr_1.4fr] gap-3">
          <div>
            <label className="label">Montant</label>
            <div className="relative">
              <input className="input num pr-8 text-lg font-bold" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              <span className="absolute top-1/2 right-3 -translate-y-1/2 muted">€</span>
            </div>
          </div>
          <div>
            <label className="label">Libellé</label>
            <input className="input" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="label">Date</label>
          <input type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </div>
        <div>
          <label className="label">Catégorie {form.label && <span className="normal-case font-normal">· l'appli s'en souviendra</span>}</label>
          <CategoryGrid value={form.categoryId} onChange={(categoryId) => setForm({ ...form, categoryId, type: getCategory(categoryId).kind })} />
        </div>
        <div className="flex gap-3 pt-2">
          <button className="btn-danger" onClick={remove}>
            Supprimer
          </button>
          <button className="btn-primary flex-1" disabled={!valid} onClick={save}>
            Enregistrer
          </button>
        </div>
      </div>
    </Sheet>
  )
}
