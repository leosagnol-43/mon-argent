export type TxType = 'expense' | 'income'

export interface Transaction {
  id: string
  amount: number // en centimes, toujours positif
  type: TxType
  label: string
  categoryId: string
  date: string // YYYY-MM-DD (local)
  createdAt: number
  subscriptionId?: string
  demo?: boolean
}

export type Frequency = 'weekly' | 'monthly' | 'yearly'

export interface Subscription {
  id: string
  name: string
  amount: number // centimes
  frequency: Frequency
  day: number // jour du mois (1-31) ; pour hebdo : jour de la semaine 1=lundi … 7=dimanche
  month?: number // pour annuel : 1-12
  categoryId: string
  type?: TxType // 'income' = revenu automatique (salaire, CAF…) ; absent = dépense
  startDate: string // YYYY-MM-DD
  lastGenerated?: string // dernière échéance comptabilisée
  lastUsed?: string // dernière fois que l'utilisateur dit l'avoir utilisé
  active: boolean
  demo?: boolean
}

export interface Category {
  id: string
  name: string
  icon: string
  color: string
  dark: string
  kind: TxType
}

export interface Rule {
  key: string // libellé normalisé
  categoryId: string
}

export type Theme = 'system' | 'light' | 'dark'

export interface Settings {
  theme: Theme
  balanceOffset: number // centimes : solde avant la 1ère opération enregistrée
  balanceSet?: boolean // l'utilisateur a indiqué son vrai solde
  balanceSetAt?: string // date à laquelle il l'a indiqué
  demoSeeded: boolean
  dismissedSuggestions: string[]
  dismissedReports: string[] // mois YYYY-MM dont le bilan a été fermé
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  balanceOffset: 0,
  demoSeeded: false,
  dismissedSuggestions: [],
  dismissedReports: [],
}
