import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db } from './schema'
import { getSettings } from './repo'
import { DEFAULT_SETTINGS } from './defaults'
import type { Category, CategoryRole, Item, Outfit, Settings } from './types'

export function useSettings(): Settings {
  return useLiveQuery(getSettings, []) ?? DEFAULT_SETTINGS
}

// Last results are kept in memory so returning to a page renders instantly
// (which also lets scroll restoration land in the right place).
let lastItems: Item[] | undefined
let lastOutfits: Outfit[] | undefined

/** All items, newest first. `undefined` while loading. */
export function useItems(): Item[] | undefined {
  const items = useLiveQuery(() => db.items.orderBy('createdAt').reverse().toArray(), [])
  if (items) lastItems = items
  return items ?? lastItems
}

/** `null` = not found, `undefined` = loading. */
export function useItem(id: string | undefined): Item | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.items.get(id)) ?? null) : null), [id])
}

export function useOutfits(): Outfit[] | undefined {
  const outfits = useLiveQuery(() => db.outfits.orderBy('createdAt').reverse().toArray(), [])
  if (outfits) lastOutfits = outfits
  return outfits ?? lastOutfits
}

export function useOutfit(id: string | undefined): Outfit | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.outfits.get(id)) ?? null) : null), [id])
}

export function useOutfitsWithItem(itemId: string | undefined): Outfit[] | undefined {
  return useLiveQuery(
    () => (itemId ? db.outfits.where('itemIds').equals(itemId).reverse().sortBy('createdAt') : []),
    [itemId],
  )
}

export function useItemMap(items: Item[] | undefined) {
  return useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items])
}

export function useCategories() {
  const settings = useSettings()
  return useMemo(() => {
    const byId = new Map<string, Category>(settings.categories.map((c) => [c.id, c]))
    const roleOf = (item: Pick<Item, 'category'>): CategoryRole | undefined => byId.get(item.category)?.role
    const nameOf = (id: string) => byId.get(id)?.name ?? 'Uncategorized'
    return { categories: settings.categories, byId, roleOf, nameOf }
  }, [settings.categories])
}
