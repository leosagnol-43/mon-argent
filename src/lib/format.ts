const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
const eur0 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

/** Formate des centimes en euros. */
export const money = (cents: number, opts: { round?: boolean; sign?: boolean } = {}) => {
  const s = (opts.round ? eur0 : eur).format(cents / 100)
  return opts.sign && cents > 0 ? `+${s}` : s
}

/** Lit un montant tapé par l'utilisateur, en centimes (NaN si illisible). */
export function parseEuro(input: string): number {
  let s = input.replace(/[\s€]/g, '').replace('−', '-').replace(/^\+/, '')
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.') // 1.234,56
  else if (s.includes(',')) s = s.replace(',', '.') // 1234,56
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '') // 1.234
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return NaN
  return Math.round(parseFloat(s) * 100)
}

export const pct = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v)} %`

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9&\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))
