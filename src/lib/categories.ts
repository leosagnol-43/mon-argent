import type { Category } from '../types'

export const CATEGORIES: Category[] = [
  { id: 'courses', name: 'Courses', icon: '🛒', color: '#008a17', dark: '#0aac23', kind: 'expense' },
  { id: 'restos', name: 'Restos', icon: '🍔', color: '#f47230', dark: '#e76624', kind: 'expense' },
  { id: 'transport', name: 'Transport', icon: '🚗', color: '#257de0', dark: '#338ced', kind: 'expense' },
  { id: 'loisirs', name: 'Loisirs', icon: '🎉', color: '#6a4ce2', dark: '#9887ef', kind: 'expense' },
  { id: 'logement', name: 'Logement', icon: '🏠', color: '#f2a600', dark: '#d28e05', kind: 'expense' },
  { id: 'abonnements', name: 'Abonnements', icon: '🔁', color: '#ee7fac', dark: '#e24d8b', kind: 'expense' },
  { id: 'sante', name: 'Santé', icon: '💊', color: '#00b894', dark: '#00a888', kind: 'expense' },
  { id: 'shopping', name: 'Shopping', icon: '🛍️', color: '#ec4647', dark: '#eb6263', kind: 'expense' },
  { id: 'autres', name: 'Autres', icon: '📦', color: '#8b95a5', dark: '#7c8696', kind: 'expense' },
  { id: 'revenus', name: 'Revenus', icon: '💰', color: '#008a17', dark: '#0aac23', kind: 'income' },
]

export const EXPENSE_CATEGORIES = CATEGORIES.filter((c) => c.kind === 'expense')

const byId = new Map(CATEGORIES.map((c) => [c.id, c]))
export const getCategory = (id: string): Category => byId.get(id) ?? byId.get('autres')!

/** Mots-clés de départ (normalisés : minuscules, sans accents). */
export const DEFAULT_KEYWORDS: Record<string, string[]> = {
  courses: ['carrefour', 'leclerc', 'auchan', 'lidl', 'aldi', 'intermarche', 'super u', 'casino', 'monoprix', 'franprix', 'picard', 'courses', 'supermarche', 'marche', 'boulangerie', 'pain', 'epicerie', 'biocoop', 'netto', 'grand frais'],
  restos: ['mcdo', 'mcdonald', 'kebab', 'burger', 'pizza', 'resto', 'restaurant', 'sushi', 'kfc', 'quick', 'subway', 'cafe', 'starbucks', 'brasserie', 'uber eats', 'ubereats', 'deliveroo', 'tacos', 'boulangerie midi', 'bar', 'biere', 'apero', 'dejeuner', 'diner', 'snack', 'crous'],
  transport: ['essence', 'carburant', 'gasoil', 'diesel', 'sncf', 'train', 'tgv', 'ouigo', 'uber', 'taxi', 'bolt', 'metro', 'ratp', 'navigo', 'bus', 'tram', 'peage', 'parking', 'blablacar', 'velib', 'total', 'garage', 'pneu', 'avion', 'vol'],
  loisirs: ['cinema', 'cine', 'concert', 'bowling', 'jeu', 'steam', 'playstation', 'xbox', 'nintendo', 'livre', 'fnac', 'musee', 'sortie', 'soiree', 'festival', 'sport', 'escape', 'theatre', 'vacances', 'voyage', 'hotel', 'airbnb'],
  logement: ['loyer', 'edf', 'engie', 'electricite', 'gaz', 'eau', 'assurance habitation', 'charges', 'ikea', 'leroy merlin', 'castorama', 'bricolage', 'box internet', 'box'],
  abonnements: ['netflix', 'spotify', 'deezer', 'disney', 'prime video', 'amazon prime', 'canal', 'youtube', 'apple', 'icloud', 'google one', 'free', 'sfr', 'orange', 'bouygues', 'forfait', 'abonnement', 'salle de sport', 'basic fit', 'chatgpt', 'adobe', 'xbox game pass'],
  sante: ['pharmacie', 'medecin', 'docteur', 'dentiste', 'ophtalmo', 'kine', 'mutuelle', 'hopital', 'analyse', 'lunettes', 'osteo', 'psy'],
  shopping: ['amazon', 'zara', 'h&m', 'hm', 'decathlon', 'vetements', 'chaussures', 'kiabi', 'primark', 'uniqlo', 'shein', 'vinted', 'sephora', 'cadeau', 'action', 'darty', 'boulanger', 'cdiscount', 'coiffeur'],
  revenus: ['salaire', 'paie', 'prime', 'remboursement', 'rembourse', 'caf', 'apl', 'virement recu', 'freelance', 'facture client', 'bourse', 'vente', 'leboncoin', 'cadeau recu', 'interets', 'chomage', 'pole emploi', 'france travail'],
}
