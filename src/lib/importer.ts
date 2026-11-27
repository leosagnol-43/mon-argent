// Import de relevés bancaires : CSV (formats des banques françaises), OFX, QIF.
import { categorize, type Rules } from './categorize'
import { daysBetween, toISO } from './dates'
import { normalize, parseEuro } from './format'
import type { Transaction, TxType } from '../types'

export interface ImportRow {
  key: number
  date: string
  rawLabel: string
  label: string
  amount: number // centimes, positif
  type: TxType
  categoryId: string
  duplicate: boolean // ressemble à une opération déjà enregistrée
  selected: boolean
}

export interface CsvMapping {
  date: number
  label: number
  amount: number // -1 si débit/crédit séparés
  debit: number
  credit: number
  invert: boolean // les dépenses sont en positif dans le fichier
}

export interface ParsedFile {
  format: 'CSV' | 'OFX' | 'QIF' | 'PDF'
  rows: Omit<ImportRow, 'key' | 'categoryId' | 'duplicate' | 'selected' | 'label'>[]
  // pour le CSV : de quoi refaire le mapping à la main
  table?: string[][]
  header?: string[]
  mapping?: CsvMapping
}

/* ---------- Lecture du fichier (UTF-8 ou Windows-1252, fréquent dans les banques) ---------- */
export async function readText(file: File) {
  const buf = await file.arrayBuffer()
  try {
    // décodage strict : échoue si le fichier n'est pas de l'UTF-8 valide
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(buf)
  } catch {
    return new TextDecoder('windows-1252').decode(buf)
  }
}

/* ---------- Dates ---------- */
export function parseDate(s: string): string | null {
  s = s.trim().replace(/^"|"$/g, '')
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = s.match(/^(\d{4})(\d{2})(\d{2})/) // OFX : 20241115120000
  if (m && s.length >= 8 && !s.includes('/')) return `${m[1]}-${m[2]}-${m[3]}`
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/)
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
    const d = new Date(y, Number(m[2]) - 1, Number(m[1]))
    if (Number(m[2]) <= 12 && !isNaN(d.getTime())) return toISO(d)
  }
  return null
}

/* ---------- Nettoyage des libellés bancaires ---------- */
const PREFIX = /^(paiement par carte|paiement carte|paiement cb|paiement|achat cb|achat|facture carte|carte|cb|prlv sepa|pr[ée]l[èe]vement( sepa)?|prlv|vir(ement)? (sepa )?(inst(antan[ée])? )?(re[çc]u|[ée]mis)( de)?|vir(ement)?( sepa)?( en votre faveur)?|retrait dab|retrait|avoir|remise ch[èe]que|ch[èe]que)(?=\s|:|$)[\s:]*/i
export function cleanLabel(raw: string): string {
  let s = raw.replace(/\s+/g, ' ').trim()
  if (/^retrait\b/i.test(s)) return 'Retrait espèces'
  const de = s.match(/\/DE:?\s*([^/]+)/i) // VIR SEPA RECU /DE CAF DE PARIS /MOTIF …
  if (de) s = de[1]
  for (let i = 0; i < 3; i++) s = s.replace(PREFIX, '')
  s = s
    .replace(/\/(motif|ref|id|ech|mdt|lib|de|a)\b.*$/i, '')
    .replace(/\bX\d{4}\b/gi, '')
    .replace(/\b\d{1,2}[/.]\d{1,2}([/.]\d{2,4})?\b/g, '')
    .replace(/\b(du|le)\s+\d{6}\b/gi, '')
    .replace(/\b\d{4,}\b/g, '')
    .replace(/\bcp\b/gi, '')
    .replace(/\bcarte\b/gi, '')
    .replace(/[*#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!s) s = /retrait/i.test(raw) ? 'Retrait' : raw.trim()
  return s
    .toLowerCase()
    .replace(/(^|[\s'-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
    .slice(0, 60)
}

/* ---------- CSV ---------- */
function splitCsv(text: string): string[][] {
  const sample = text.slice(0, 4000)
  const delim = [';', '\t', ','].map((d) => ({ d, n: sample.split(d).length })).sort((a, b) => b.n - a.n)[0].d
  // lecture caractère par caractère : les champs entre guillemets peuvent contenir des retours à la ligne
  const rows: string[][] = []
  let row: string[] = []
  let cur = ''
  let q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        cur += '"'
        i++
      } else if (c === '"') q = false
      else cur += c === '\n' || c === '\r' ? ' ' : c
    } else if (c === '"') q = true
    else if (c === delim) {
      row.push(cur.trim())
      cur = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cur.trim())
      if (row.some((x) => x)) rows.push(row)
      row = []
      cur = ''
    } else cur += c
  }
  row.push(cur.trim())
  if (row.some((x) => x)) rows.push(row)
  return rows
}

const isNum = (s: string) => s.trim() !== '' && !isNaN(parseEuro(s))

export function guessMapping(table: string[][]): { headerRow: number; mapping: CsvMapping } | null {
  // ligne d'en-tête : la dernière ligne sans date avant la 1ère ligne contenant une date
  const firstData = table.findIndex((r) => r.some((c) => parseDate(c)) && r.some((c) => isNum(c) && !parseDate(c)))
  if (firstData < 0) return null
  const headerRow = firstData - 1
  const header = headerRow >= 0 ? table[headerRow].map((h) => normalize(h)) : []
  const data = table.slice(firstData, firstData + 40)
  const cols = Math.max(...data.map((r) => r.length))
  const ratio = (i: number, f: (s: string) => boolean) => data.filter((r) => r[i] !== undefined && f(r[i])).length / data.length
  const find = (re: RegExp) => header.findIndex((h) => re.test(h))

  let date = find(/date (d )?op|^date$|date operation|date comptable|^date/)
  if (date < 0 || ratio(date, (s) => !!parseDate(s)) < 0.6) date = [...Array(cols).keys()].find((i) => ratio(i, (s) => !!parseDate(s)) > 0.8) ?? -1
  let debit = find(/debit/)
  let credit = find(/credit/)
  let amount = debit >= 0 && credit >= 0 ? -1 : find(/montant|amount|somme|valeur|^eur/)
  if (amount < 0 && (debit < 0 || credit < 0)) {
    // pas d'en-tête explicite : colonnes numériques (hors dates)
    const nums = [...Array(cols).keys()].filter((i) => i !== date && ratio(i, (s) => s === '' || (isNum(s) && !parseDate(s))) > 0.9 && ratio(i, isNum) > 0.3)
    if (nums.length === 1 || (nums.length >= 1 && ratio(nums[0], isNum) > 0.9)) amount = nums[0]
    else if (nums.length >= 2) [debit, credit] = nums
  }
  let label = find(/libelle|description|label|intitule|detail|operation|nature|beneficiaire/)
  if (label < 0 || label === date || label === amount) {
    const avgLen = (i: number) => data.reduce((s, r) => s + (r[i]?.length ?? 0), 0) / data.length
    label = [...Array(cols).keys()].filter((i) => i !== date && i !== amount && i !== debit && i !== credit && ratio(i, (s) => !isNum(s)) > 0.7).sort((a, b) => avgLen(b) - avgLen(a))[0] ?? -1
  }
  if (date < 0 || label < 0 || (amount < 0 && (debit < 0 || credit < 0))) return null
  return { headerRow, mapping: { date, label, amount, debit: amount >= 0 ? -1 : debit, credit: amount >= 0 ? -1 : credit, invert: false } }
}

export function applyMapping(table: string[][], start: number, m: CsvMapping): ParsedFile['rows'] {
  const rows: ParsedFile['rows'] = []
  for (const r of table.slice(start)) {
    const date = parseDate(r[m.date] ?? '')
    if (!date) continue
    let signedCents: number
    if (m.amount >= 0) {
      signedCents = parseEuro(r[m.amount] ?? '')
      if (m.invert) signedCents = -signedCents
    } else {
      const d = parseEuro(r[m.debit] || '0')
      const c = parseEuro(r[m.credit] || '0')
      signedCents = (isNaN(c) ? 0 : Math.abs(c)) - (isNaN(d) ? 0 : Math.abs(d))
    }
    if (isNaN(signedCents) || signedCents === 0) continue
    const rawLabel = (r[m.label] ?? '').trim()
    rows.push({ date, rawLabel, amount: Math.abs(signedCents), type: signedCents > 0 ? 'income' : 'expense' })
  }
  return rows
}

/* ---------- OFX / QIF ---------- */
function parseOfx(text: string): ParsedFile['rows'] {
  const tag = (block: string, name: string) => block.match(new RegExp(`<${name}>([^<\\r\\n]*)`, 'i'))?.[1]?.trim() ?? ''
  return [...text.matchAll(/<STMTTRN>([\s\S]*?)(<\/STMTTRN>|(?=<STMTTRN>)|<\/BANKTRANLIST>)/gi)].flatMap(([, b]) => {
    const date = parseDate(tag(b, 'DTPOSTED'))
    const amt = Math.round(parseFloat(tag(b, 'TRNAMT').replace(',', '.')) * 100)
    if (!date || !amt) return []
    const name = tag(b, 'NAME')
    const memo = tag(b, 'MEMO')
    return [{ date, rawLabel: name.length >= 6 || !memo ? name : `${name} ${memo}`, amount: Math.abs(amt), type: (amt > 0 ? 'income' : 'expense') as TxType }]
  })
}
function parseQif(text: string): ParsedFile['rows'] {
  return text.split(/\r?\n\^/).flatMap((block) => {
    const lines = block.split(/\r?\n/)
    const get = (c: string) => lines.find((l) => l.startsWith(c))?.slice(1).trim() ?? ''
    const date = parseDate(get('D').replace(/'/g, '/'))
    const amt = parseEuro(get('T') || get('U'))
    if (!date || !amt || isNaN(amt)) return []
    return [{ date, rawLabel: get('P') || get('M'), amount: Math.abs(amt), type: (amt > 0 ? 'income' : 'expense') as TxType }]
  })
}

export function parseStatement(text: string): ParsedFile | null {
  if (/<OFX>|OFXHEADER/i.test(text)) return { format: 'OFX', rows: parseOfx(text) }
  if (/^!Type:/im.test(text)) return { format: 'QIF', rows: parseQif(text) }
  const table = splitCsv(text)
  const g = guessMapping(table)
  if (!g) return { format: 'CSV', rows: [], table, header: table[0], mapping: { date: 0, label: 1, amount: 2, debit: -1, credit: -1, invert: false } }
  const rows = applyMapping(table, g.headerRow + 1, g.mapping)
  // si presque tout est « revenu », les dépenses sont sans doute en positif : on inverse
  if (g.mapping.amount >= 0 && rows.length > 5 && rows.filter((r) => r.type === 'income').length / rows.length > 0.85) {
    g.mapping.invert = true
    return { format: 'CSV', rows: applyMapping(table, g.headerRow + 1, g.mapping), table, header: g.headerRow >= 0 ? table[g.headerRow] : undefined, mapping: g.mapping }
  }
  return { format: 'CSV', rows, table, header: g.headerRow >= 0 ? table[g.headerRow] : undefined, mapping: g.mapping }
}

/* ---------- Catégories + doublons ---------- */
export function enrich(rows: ParsedFile['rows'], existing: Transaction[], rules: Rules): ImportRow[] {
  const used = new Set<string>()
  return rows
    .map((r, key) => {
      const label = cleanLabel(r.rawLabel)
      const guess = categorize(label, rules, r.type === 'income' ? '+' : '-')
      // doublon : même montant, même sens, à 3 jours près, pas déjà apparié
      const dup = existing.find((t) => !used.has(t.id) && t.amount === r.amount && t.type === r.type && Math.abs(daysBetween(t.date, r.date)) <= 3)
      if (dup) used.add(dup.id)
      return { ...r, key, label, categoryId: guess.categoryId, duplicate: !!dup, selected: !dup }
    })
    .sort((a, b) => b.date.localeCompare(a.date))
}
