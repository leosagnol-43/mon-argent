const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
const eur0 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

/** Formate des centimes en euros. */
export const money = (cents: number, opts: { round?: boolean; sign?: boolean } = {}) => {
  const s = (opts.round ? eur0 : eur).format(cents / 100)
  return opts.sign && cents > 0 ? `+${s}` : s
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
