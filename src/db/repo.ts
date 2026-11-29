import { db } from './schema'
import { DEFAULT_SETTINGS } from './defaults'
import type { Item, Outfit, Settings } from './types'
import { isoDate, uid } from '../lib/util'

// ---------- settings ----------

export async function getSettings(): Promise<Settings> {
  const row = await db.meta.get('settings')
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings>) ?? {}) }
}

export async function updateSettings(patch: Partial<Settings>) {
  await db.transaction('rw', db.meta, async () => {
    const cur = await getSettings()
    await db.meta.put({ key: 'settings', value: { ...cur, ...patch } })
  })
}

// ---------- items ----------

export type NewItem = Omit<Item, 'id' | 'createdAt' | 'wearCount' | 'favorite'> & Partial<Pick<Item, 'favorite'>>

export async function addItem(data: NewItem): Promise<string> {
  const item: Item = { favorite: false, ...data, id: uid(), createdAt: Date.now(), wearCount: 0 }
  await db.items.add(item)
  return item.id
}

export async function updateItem(id: string, patch: Partial<Item>) {
  await db.items.update(id, patch)
}

/** Deletes an item and removes it from any outfits. Returns an undo function. */
export async function deleteItem(id: string): Promise<() => Promise<void>> {
  return db.transaction('rw', db.items, db.outfits, async () => {
    const item = await db.items.get(id)
    const outfits = await db.outfits.where('itemIds').equals(id).toArray()
    await db.items.delete(id)
    for (const o of outfits) await db.outfits.update(o.id, { itemIds: o.itemIds.filter((x) => x !== id) })
    return async () => {
      await db.transaction('rw', db.items, db.outfits, async () => {
        if (item) await db.items.put(item)
        for (const o of outfits) {
          const cur = await db.outfits.get(o.id)
          if (cur && !cur.itemIds.includes(id)) {
            const ids = [...cur.itemIds]
            ids.splice(Math.min(o.itemIds.indexOf(id), ids.length), 0, id)
            await db.outfits.update(o.id, { itemIds: ids })
          }
        }
      })
    }
  })
}

// ---------- outfits ----------

export type NewOutfit = Omit<Outfit, 'id' | 'createdAt' | 'wornDates' | 'favorite'> & Partial<Pick<Outfit, 'favorite'>>

export async function addOutfit(data: NewOutfit): Promise<string> {
  const o: Outfit = { favorite: false, ...data, id: uid(), createdAt: Date.now(), wornDates: [] }
  await db.outfits.add(o)
  return o.id
}

export async function updateOutfit(id: string, patch: Partial<Outfit>) {
  await db.outfits.update(id, patch)
}

export async function deleteOutfit(id: string): Promise<() => Promise<void>> {
  const o = await db.outfits.get(id)
  await db.outfits.delete(id)
  return async () => {
    if (o) await db.outfits.put(o)
  }
}

/** "Wore this today": logs the date on the outfit and bumps wearCount/lastWorn on each item. Returns undo. */
export async function logWear(outfitId: string, when = new Date()): Promise<() => Promise<void>> {
  const day = isoDate(when)
  return db.transaction('rw', db.items, db.outfits, async () => {
    const o = await db.outfits.get(outfitId)
    if (!o) throw new Error('Outfit not found')
    const items = (await db.items.bulkGet(o.itemIds)).filter((x): x is Item => !!x)
    await db.outfits.update(o.id, { wornDates: [...o.wornDates, day].sort() })
    for (const it of items) {
      await db.items.update(it.id, {
        wearCount: it.wearCount + 1,
        lastWorn: Math.max(it.lastWorn ?? 0, when.getTime()),
      })
    }
    return async () => {
      await db.transaction('rw', db.items, db.outfits, async () => {
        await db.outfits.update(o.id, { wornDates: o.wornDates })
        for (const it of items) await db.items.update(it.id, { wearCount: it.wearCount, lastWorn: it.lastWorn })
      })
    }
  })
}
