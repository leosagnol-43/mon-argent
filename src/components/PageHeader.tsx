import type { ReactNode } from 'react'

export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 pt-4 pb-4">
      <div>
        {subtitle && <div className="text-sm font-medium muted">{subtitle}</div>}
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
      </div>
      {right}
    </header>
  )
}
