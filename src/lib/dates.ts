const pad = (n: number) => String(n).padStart(2, '0')

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const fromISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const today = () => toISO(new Date())
export const addDays = (s: string, n: number) => {
  const d = fromISO(s)
  d.setDate(d.getDate() + n)
  return toISO(d)
}
export const monthKey = (s: string) => s.slice(0, 7)
export const currentMonth = () => monthKey(today())
export const addMonths = (key: string, n: number) => {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}
export const daysInMonth = (key: string) => {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}
export const daysBetween = (a: string, b: string) => Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86400000)

const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
const monthOnly = new Intl.DateTimeFormat('fr-FR', { month: 'long' })
const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const shortFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })

export const monthLabel = (key: string, withYear = true) => {
  const d = fromISO(`${key}-01`)
  const s = (withYear && key.slice(0, 4) !== currentMonth().slice(0, 4) ? monthFmt : withYear ? monthOnly : monthOnly).format(d)
  return s.charAt(0).toUpperCase() + s.slice(1)
}
export const dayLabel = (s: string) => {
  const t = today()
  if (s === t) return "Aujourd'hui"
  if (s === addDays(t, -1)) return 'Hier'
  if (s === addDays(t, 1)) return 'Demain'
  const r = dayFmt.format(fromISO(s))
  return r.charAt(0).toUpperCase() + r.slice(1)
}
export const shortDate = (s: string) => {
  const t = today()
  if (s === t) return "Aujourd'hui"
  if (s === addDays(t, -1)) return 'Hier'
  if (s === addDays(t, 1)) return 'Demain'
  return shortFmt.format(fromISO(s))
}
/** 0 = lundi … 6 = dimanche */
export const weekday = (s: string) => (fromISO(s).getDay() + 6) % 7
