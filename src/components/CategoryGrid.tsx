import { CATEGORIES } from '../lib/categories'
import { useDark } from './useDark'

export function CategoryGrid({ value, onChange, kind }: { value: string; onChange: (id: string) => void; kind?: 'expense' | 'income' }) {
  const dark = useDark()
  const list = kind ? CATEGORIES.filter((c) => c.kind === kind) : CATEGORIES
  return (
    <div className="grid grid-cols-5 gap-2">
      {list.map((c) => {
        const on = c.id === value
        const col = dark ? c.dark : c.color
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => onChange(c.id)}
            className={`flex flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[11px] font-medium transition active:scale-95 ${on ? 'ring-2' : 'bg-slate-50 dark:bg-white/5'}`}
            style={on ? { backgroundColor: `${col}22`, boxShadow: `inset 0 0 0 2px ${col}` } : undefined}
          >
            <span className="text-xl leading-none">{c.icon}</span>
            <span className="w-full truncate">{c.name}</span>
          </button>
        )
      })}
    </div>
  )
}

export function CategoryBadge({ id, size = 40 }: { id: string; size?: number }) {
  const dark = useDark()
  const c = CATEGORIES.find((x) => x.id === id) ?? CATEGORIES.find((x) => x.id === 'autres')!
  return (
    <span className="flex shrink-0 items-center justify-center rounded-2xl" style={{ width: size, height: size, backgroundColor: `${dark ? c.dark : c.color}26`, fontSize: size * 0.48 }}>
      {c.icon}
    </span>
  )
}
