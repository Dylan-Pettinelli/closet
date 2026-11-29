import type { Category, Formality, Item, Season } from '../../db/types'
import { effectiveFormality } from '../../ideas/engine'
import { COLORS } from '../../lib/colors'

export type GroupBy = 'category' | 'color' | 'none'
export type SortBy = 'newest' | 'most-worn' | 'least-worn' | 'last-worn'

export interface ClosetFilters {
  category: string | null
  colors: string[]
  formality: Formality[]
  seasons: Season[]
  favorites: boolean
  query: string
  groupBy: GroupBy
  sort: SortBy
}

export const defaultFilters: ClosetFilters = {
  category: null,
  colors: [],
  formality: [],
  seasons: [],
  favorites: false,
  query: '',
  groupBy: 'category',
  sort: 'newest',
}

export function activeFilterCount(f: ClosetFilters) {
  return f.colors.length + f.formality.length + f.seasons.length + (f.favorites ? 1 : 0)
}

export function filterItems(items: Item[], f: ClosetFilters, categoryName: (id: string) => string): Item[] {
  const q = f.query.trim().toLowerCase()
  const out = items.filter((it) => {
    if (f.category && it.category !== f.category) return false
    if (f.favorites && !it.favorite) return false
    if (f.colors.length && !it.colors.some((c) => f.colors.includes(c))) return false
    if (f.formality.length && !f.formality.includes(effectiveFormality(it))) return false
    if (f.seasons.length && it.seasons.length && !it.seasons.some((s) => f.seasons.includes(s))) return false
    if (q) {
      const hay = [it.brand, it.notes, it.subcategory, categoryName(it.category)]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
  const cmp: Record<SortBy, (a: Item, b: Item) => number> = {
    newest: (a, b) => b.createdAt - a.createdAt,
    'most-worn': (a, b) => b.wearCount - a.wearCount || b.createdAt - a.createdAt,
    'least-worn': (a, b) => a.wearCount - b.wearCount || (a.lastWorn ?? 0) - (b.lastWorn ?? 0),
    'last-worn': (a, b) => (b.lastWorn ?? 0) - (a.lastWorn ?? 0),
  }
  return out.sort(cmp[f.sort])
}

export interface Group {
  key: string
  label: string
  items: Item[]
}

export function groupItems(items: Item[], by: GroupBy, categories: Category[]): Group[] {
  if (by === 'none') return [{ key: 'all', label: '', items }]
  const groups = new Map<string, Group>()
  const order =
    by === 'category'
      ? categories.map((c) => ({ key: c.id, label: c.name }))
      : COLORS.map((c) => ({ key: c.id, label: c.name }))
  for (const o of order) groups.set(o.key, { ...o, items: [] })
  for (const it of items) {
    const key = by === 'category' ? it.category : (it.colors[0] ?? 'none')
    if (!groups.has(key)) groups.set(key, { key, label: by === 'category' ? 'Other' : 'No color', items: [] })
    groups.get(key)!.items.push(it)
  }
  return [...groups.values()].filter((g) => g.items.length > 0)
}
