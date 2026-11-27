import { DEFAULT_KEYWORDS, getCategory } from './categories'
import { normalize } from './format'
import type { TxType } from '../types'

export type Rules = Map<string, string> // libellé normalisé -> categoryId

const containsWords = (hay: string, needle: string) => ` ${hay}`.includes(` ${needle}`)

function bestKeyword(n: string, kind: TxType): { cat: string; len: number } | null {
  let best: { cat: string; len: number } | null = null
  for (const [cat, words] of Object.entries(DEFAULT_KEYWORDS)) {
    if (getCategory(cat).kind !== kind) continue
    for (const w of words) {
      if (w.length > (best?.len ?? 0) && containsWords(n, w)) best = { cat, len: w.length }
    }
  }
  return best
}

function learned(n: string, rules: Rules): string | null {
  if (!n) return null
  const exact = rules.get(n)
  if (exact) return exact
  let best: string | null = null
  let len = 0
  for (const [key, cat] of rules) {
    if (key.length > len && containsWords(n, key)) {
      best = cat
      len = key.length
    }
  }
  return best
}

/** Devine catégorie et type à partir d'un libellé. `sign` : '+' force un revenu, '-' une dépense. */
export function categorize(label: string, rules: Rules, sign?: '+' | '-' | ''): { categoryId: string; type: TxType } {
  const n = normalize(label)
  const rule = learned(n, rules)
  if (sign === '+') {
    return { categoryId: rule && getCategory(rule).kind === 'income' ? rule : 'revenus', type: 'income' }
  }
  if (rule) {
    const kind = getCategory(rule).kind
    if (!(sign === '-' && kind === 'income')) return { categoryId: rule, type: kind }
  }
  const exp = bestKeyword(n, 'expense')
  const inc = sign === '-' ? null : bestKeyword(n, 'income')
  if (inc && (!exp || inc.len > exp.len)) return { categoryId: inc.cat, type: 'income' }
  return { categoryId: exp?.cat ?? 'autres', type: 'expense' }
}
