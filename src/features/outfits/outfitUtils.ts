import type { CategoryRole, Item } from '../../db/types'
import { colorName } from '../../lib/colors'

export type Slots = Record<CategoryRole, string | null>
export const emptySlots = (): Slots => ({ outerwear: null, top: null, bottom: null, shoes: null, accessory: null })

/** Order pieces appear in a flat lay. */
export const SLOT_ORDER: CategoryRole[] = ['outerwear', 'top', 'bottom', 'shoes', 'accessory']

export function describe(item: Item | undefined, fallback = '') {
  if (!item) return fallback
  const color = item.colors[0] ? colorName(item.colors[0]).toLowerCase() : ''
  return [color, item.subcategory ?? fallback].filter(Boolean).join(' ')
}

/** "Navy polo + tan chinos" */
export function suggestName(top?: Item, bottom?: Item) {
  const parts = [describe(top), describe(bottom)].filter(Boolean)
  const s = parts.join(' + ')
  return s ? s[0].toUpperCase() + s.slice(1) : ''
}

/** Sort for carousels: favorites, then most recently added. */
export function carouselOrder(a: Item, b: Item) {
  return Number(b.favorite) - Number(a.favorite) || b.createdAt - a.createdAt
}

/** Item ids ordered for display (outerwear, top, bottom, shoes, accessories, then anything else). */
export function orderPieces(items: Item[], roleOf: (i: Item) => CategoryRole | undefined) {
  const rank = (i: Item) => {
    const r = roleOf(i)
    return r ? SLOT_ORDER.indexOf(r) : 99
  }
  return [...items].sort((a, b) => rank(a) - rank(b))
}
