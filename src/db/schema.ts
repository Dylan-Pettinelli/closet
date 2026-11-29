import Dexie, { type EntityTable } from 'dexie'
import type { Item, Outfit } from './types'

export interface MetaRow {
  key: string
  value: unknown
}

export type ClosetDB = Dexie & {
  items: EntityTable<Item, 'id'>
  outfits: EntityTable<Outfit, 'id'>
  meta: EntityTable<MetaRow, 'key'>
}

export const db = new Dexie('closet') as ClosetDB

db.version(1).stores({
  items: 'id, category, createdAt, lastWorn',
  outfits: 'id, createdAt, *itemIds, *tags',
  meta: 'key',
})
