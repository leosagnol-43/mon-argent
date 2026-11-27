import { categorize, type Rules } from './categorize'
import { addDays, today, toISO } from './dates'
import { capitalize } from './format'
import type { Frequency, TxType } from '../types'

export interface Parsed {
  amount: number | null // centimes
  label: string
  type: TxType
  categoryId: string
  date: string | null // date détectée dans le texte (sinon null)
  recurring: Frequency | null // « tous les mois », « chaque semaine »…
}

const AMOUNT_RE = /(?<![\p{L}\d.,])([+-]?)\s?(\d+(?:[.,]\d{1,2})?)\s?(?:€|eur(?:os?)?)?(?![\p{L}\d])/iu
const DATE_WORDS: [RegExp, number][] = [
  [/\bavant[- ]hier\b/i, -2],
  [/\bhier\b/i, -1],
  [/\bdemain\b/i, 1],
  [/\baujourd'?hui\b/i, 0],
]
const RECUR: [RegExp, Frequency][] = [
  [/\b(tous les mois|chaque mois|mensuel(le)?|par mois)\b/i, 'monthly'],
  [/\b(toutes les semaines|chaque semaine|hebdo(madaire)?|par semaine)\b/i, 'weekly'],
  [/\b(tous les ans|chaque ann[ée]e|annuel(le)?|par an)\b/i, 'yearly'],
]
const DM_RE = /(?<![\d])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![\d])/

/** « 12 kebab », « 45,90 carrefour », « +1200 salaire », « hier 8 pain », « 3/11 20 essence » */
export function parseQuick(input: string, rules: Rules): Parsed {
  let text = ` ${input.trim()} `
  let date: string | null = null
  let recurring: Frequency | null = null
  for (const [re, f] of RECUR) {
    if (re.test(text)) {
      recurring = f
      text = text.replace(re, ' ')
      break
    }
  }

  for (const [re, offset] of DATE_WORDS) {
    if (re.test(text)) {
      date = addDays(today(), offset)
      text = text.replace(re, ' ')
      break
    }
  }
  const dm = text.match(DM_RE)
  if (dm) {
    const now = new Date()
    let y = dm[3] ? Number(dm[3].length === 2 ? `20${dm[3]}` : dm[3]) : now.getFullYear()
    const d = new Date(y, Number(dm[2]) - 1, Number(dm[1]))
    if (!dm[3] && d > now) d.setFullYear(y - 1)
    if (!isNaN(d.getTime()) && Number(dm[2]) <= 12) {
      date = toISO(d)
      text = text.replace(dm[0], ' ')
    }
  }

  let amount: number | null = null
  let sign: '+' | '-' | '' = ''
  const m = text.match(AMOUNT_RE)
  if (m) {
    sign = m[1] as '+' | '-' | ''
    amount = Math.round(parseFloat(m[2].replace(',', '.')) * 100)
    text = text.replace(m[0], ' ')
  }
  const label = capitalize(text.replace(/\s+/g, ' ').trim())
  const { categoryId, type } = categorize(label, rules, sign)
  return { amount, label, type, categoryId, date, recurring }
}
