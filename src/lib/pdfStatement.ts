// Lecture des relevés bancaires PDF (texte extrait par pdf.js, directement sur l'appareil).
// Chargé à la demande : pdf.js n'est téléchargé que si l'on importe un PDF.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { parseEuro } from './format'
import { toISO } from './dates'
import type { ParsedFile } from './importer'
import type { TxType } from '../types'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

interface Cell {
  str: string
  x: number // bord gauche
  xr: number // bord droit
}
interface Line {
  page: number
  y: number
  cells: Cell[]
  text: string
}

const DATE_RE = /^(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?$/
const AMOUNT_RE = /^[-+−]?\s?\d{1,3}(?:[ .  ]?\d{3})*,\d{2}(?:\s?€)?$|^[-+−]?\d+\.\d{2}$/
const SKIP_RE = /\b(ancien solde|nouveau solde|solde (cr[ée]diteur|d[ée]biteur|au|pr[ée]c[ée]dent|final|initial)|total des op[ée]rations|totaux|report|sous[- ]total)\b/i
const INCOME_HINT = /\b(vir(ement)?\s+(sepa\s+)?(inst\s+)?re[çc]u|virement en votre faveur|salaire|remboursement|rembt|caf\b|cpam|allocation|avoir|remise|prime|interets)\b/i

/** Regroupe les morceaux de texte d'une page en lignes (même hauteur, à 3 pt près). */
async function readLines(data: ArrayBuffer): Promise<Line[]> {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise
  const lines: Line[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    const rows: { y: number; cells: Cell[] }[] = []
    for (const it of content.items) {
      if (!('str' in it) || !it.str.trim()) continue
      const x = it.transform[4]
      const y = it.transform[5]
      const row = rows.find((r) => Math.abs(r.y - y) < 3)
      const cell = { str: it.str.trim(), x, xr: x + (it.width || 0) }
      if (row) row.cells.push(cell)
      else rows.push({ y, cells: [cell] })
    }
    rows.sort((a, b) => b.y - a.y) // de haut en bas
    for (const r of rows) {
      r.cells.sort((a, b) => a.x - b.x)
      // fusionne les morceaux collés (pdf.js coupe parfois « 1 234,56 » en plusieurs bouts)
      const merged: Cell[] = []
      for (const c of r.cells) {
        const last = merged[merged.length - 1]
        if (last && c.x - last.xr < 2.5) {
          last.str += (c.x - last.xr > 0.8 ? ' ' : '') + c.str
          last.xr = c.xr
        } else merged.push({ ...c })
      }
      lines.push({ page: p, y: r.y, cells: merged, text: merged.map((c) => c.str).join(' ') })
    }
  }
  return lines
}

/** Année du relevé : la plus fréquente parmi les dates complètes du document. */
function guessYear(lines: Line[]): number {
  const count = new Map<number, number>()
  for (const l of lines)
    for (const m of l.text.matchAll(/\b\d{1,2}[/.]\d{1,2}[/.](\d{4}|\d{2})\b/g)) {
      const y = m[1].length === 2 ? 2000 + Number(m[1]) : Number(m[1])
      if (y > 2000 && y < 2100) count.set(y, (count.get(y) ?? 0) + 1)
    }
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? new Date().getFullYear()
}

function toDate(s: string, year: number): string | null {
  const m = s.match(DATE_RE)
  if (!m || Number(m[2]) > 12 || Number(m[1]) > 31) return null
  const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : year
  const d = new Date(y, Number(m[2]) - 1, Number(m[1]))
  // relevé à cheval sur deux années (ex. décembre → janvier) : une date sans année trop dans le futur = année précédente
  if (!m[3] && d.getTime() - Date.now() > 45 * 86400000) d.setFullYear(y - 1)
  return toISO(d)
}

export async function parsePdfStatement(data: ArrayBuffer): Promise<ParsedFile> {
  const lines = await readLines(data)
  const year = guessYear(lines)

  // Colonnes Débit / Crédit, si le relevé en a (position horizontale de l'en-tête)
  let debitX: number | null = null
  let creditX: number | null = null
  for (const l of lines) {
    const d = l.cells.find((c) => /^d[ée]bits?(\s|$)/i.test(c.str))
    const c = l.cells.find((c) => /^cr[ée]dits?(\s|$)/i.test(c.str))
    if (d && c) {
      debitX = (d.x + d.xr) / 2
      creditX = (c.x + c.xr) / 2
      break
    }
  }

  const rows: ParsedFile['rows'] = []
  let last: { row: ParsedFile['rows'][number]; page: number; y: number } | null = null
  for (const l of lines) {
    const first = l.cells[0]
    const date = first ? toDate(first.str, year) : null
    const amounts = l.cells.filter((c) => AMOUNT_RE.test(c.str))
    if (date && amounts.length && !SKIP_RE.test(l.text)) {
      const a = amounts[amounts.length - 1]
      const raw = a.str.replace(/€/g, '').trim()
      const cents = parseEuro(raw.replace(/[.   ](?=\d{3}(,|$))/g, ''))
      if (isNaN(cents) || cents === 0) continue
      // Libellé : ce qui est entre la date et les montants, sans les autres dates (date de valeur)
      const label = l.cells
        .slice(1)
        .filter((c) => c !== a && !amounts.includes(c) && !DATE_RE.test(c.str))
        .map((c) => c.str)
        .join(' ')
      let type: TxType
      if (/^[-−]/.test(raw)) type = 'expense'
      else if (/^\+/.test(raw)) type = 'income'
      else if (debitX !== null && creditX !== null) {
        const ax = (a.x + a.xr) / 2
        type = Math.abs(ax - creditX) < Math.abs(ax - debitX) ? 'income' : 'expense'
      } else type = INCOME_HINT.test(label) ? 'income' : 'expense'
      const row = { date, rawLabel: label, amount: Math.abs(cents), type }
      rows.push(row)
      last = { row, page: l.page, y: l.y }
    } else if (last && !date && !amounts.length && l.page === last.page && last.y - l.y < 16 && !SKIP_RE.test(l.text) && l.text.length < 80) {
      // suite du libellé sur la ligne suivante
      last.row.rawLabel = `${last.row.rawLabel} ${l.text}`.trim()
      last.y = l.y
    } else last = null
  }
  return { format: 'PDF', rows }
}
