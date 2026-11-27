import { useCallback, useEffect, useRef, useState } from 'react'
import { BottomNav, type Tab } from './components/BottomNav'
import { QuickAdd } from './components/QuickAdd'
import { TxEditor } from './components/TxEditor'
import { Forecast } from './screens/Forecast'
import { History } from './screens/History'
import { Home } from './screens/Home'
import { Settings } from './screens/Settings'
import { Subscriptions } from './screens/Subscriptions'
import { useStore } from './store'
import type { Transaction } from './types'

const TABS: Tab[] = ['accueil', 'historique', 'abonnements', 'previsions', 'reglages']
const fromHash = (): Tab => {
  const h = location.hash.replace('#/', '') as Tab
  return TABS.includes(h) ? h : 'accueil'
}

export default function App() {
  const { ready } = useStore()
  const [tab, setTabState] = useState<Tab>(fromHash)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [histCat, setHistCat] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const on = () => setTabState(fromHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const setTab = useCallback((t: Tab) => {
    if (t !== fromHash()) location.hash = `/${t}`
    window.scrollTo({ top: 0 })
  }, [])

  // Le focus doit être donné dans le geste (clic) pour ouvrir le clavier sur iPhone.
  const openAdd = useCallback(() => {
    setAdding(true)
    inputRef.current?.focus({ preventScroll: true })
  }, [])

  // Raccourci clavier sur PC : « n » ou « + » pour saisir
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el.closest('input, textarea, select') || e.metaKey || e.ctrlKey) return
      if (e.key === 'n' || e.key === '+') {
        e.preventDefault()
        openAdd()
      }
      if (e.key === 'Escape') setAdding(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openAdd])

  if (!ready)
    return (
      <div className="flex h-dvh items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
      </div>
    )

  return (
    <>
      <main key={tab} className="mx-auto max-w-lg animate-fade px-4 pt-safe pb-32">
        {tab === 'accueil' && (
          <Home
            onTab={setTab}
            onEdit={setEditing}
            onCategory={(c) => {
              setHistCat(c)
              setTab('historique')
            }}
          />
        )}
        {tab === 'historique' && <History onEdit={setEditing} category={histCat} setCategory={setHistCat} />}
        {tab === 'abonnements' && <Subscriptions />}
        {tab === 'previsions' && <Forecast onTab={setTab} />}
        {tab === 'reglages' && <Settings onBack={() => history.length > 1 ? history.back() : setTab('accueil')} />}
      </main>
      <BottomNav tab={tab} onTab={setTab} onAdd={openAdd} />
      <QuickAdd ref={inputRef} open={adding} onClose={() => setAdding(false)} />
      <TxEditor tx={editing} onClose={() => setEditing(null)} />
    </>
  )
}
