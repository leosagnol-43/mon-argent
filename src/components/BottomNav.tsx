import { Icon, type IconName } from './icons'

export type Tab = 'accueil' | 'historique' | 'abonnements' | 'previsions' | 'reglages'

const ITEMS: { tab: Tab; label: string; icon: IconName }[] = [
  { tab: 'accueil', label: 'Accueil', icon: 'home' },
  { tab: 'historique', label: 'Historique', icon: 'list' },
  { tab: 'abonnements', label: 'Récurrents', icon: 'repeat' },
  { tab: 'previsions', label: 'Prévisions', icon: 'trend' },
]

export function BottomNav({ tab, onTab, onAdd }: { tab: Tab; onTab: (t: Tab) => void; onAdd: () => void }) {
  const btn = (i: (typeof ITEMS)[number]) => (
    <button
      key={i.tab}
      onClick={() => onTab(i.tab)}
      className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition ${tab === i.tab ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}
      aria-current={tab === i.tab ? 'page' : undefined}
    >
      <Icon name={i.icon} size={24} strokeWidth={tab === i.tab ? 2.4 : 2} />
      {i.label}
    </button>
  )
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/70 bg-white/85 pb-safe backdrop-blur-xl dark:border-white/10 dark:bg-ink/85">
      <div className="mx-auto flex max-w-lg items-end px-2">
        {ITEMS.slice(0, 2).map(btn)}
        <div className="flex flex-1 justify-center">
          <button
            onClick={onAdd}
            className="-mt-7 mb-1 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-sky-500 text-white shadow-xl shadow-emerald-500/30 transition active:scale-90"
            aria-label="Ajouter une opération"
          >
            <Icon name="plus" size={32} strokeWidth={2.6} />
          </button>
        </div>
        {ITEMS.slice(2).map(btn)}
      </div>
    </nav>
  )
}
