/**
 * Backup format: a .zip containing
 *   backup.json: settings, items and outfits, with image fields replaced by paths
 *   images/items/<id>.<ext>, images/items/<id>-thumb.<ext>, images/outfits/<id>.<ext>, ...
 */
import type JSZip from 'jszip'
import { db } from '../db/schema'
import { getSettings } from '../db/repo'
import type { Item, Outfit, Settings } from '../db/types'
import { extFor } from './image'
import { isoDate } from './util'

export const BACKUP_VERSION = 1

// Loaded on demand so the zip library isn't part of the startup bundle.
const loadZip = async () => (await import('jszip')).default

type Paths<T, K extends keyof T> = Omit<T, K> & { [P in K]: string }
type ItemRecord = Paths<Item, 'photo' | 'thumbnail'>
type OutfitRecord = Omit<Outfit, 'photo' | 'photoThumb'> & { photo?: string; photoThumb?: string }

interface BackupJson {
  app: 'closet'
  version: number
  exportedAt: string
  settings: Settings
  items: ItemRecord[]
  outfits: OutfitRecord[]
}

const MIME: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' }

async function addBlob(zip: JSZip, path: string, blob: Blob) {
  zip.file(path, new Uint8Array(await blob.arrayBuffer()), { binary: true, compression: 'STORE' })
}

/** Build a backup zip of everything in the database. */
export async function createBackup(onProgress?: (done: number, total: number) => void): Promise<Blob> {
  const [settings, items, outfits] = await Promise.all([getSettings(), db.items.toArray(), db.outfits.toArray()])
  const JSZip = await loadZip()
  const zip = new JSZip()
  const total = items.length + outfits.length
  let done = 0

  const itemRecords: ItemRecord[] = []
  for (const it of items) {
    const photo = `images/items/${it.id}.${extFor(it.photo)}`
    const thumbnail = `images/items/${it.id}-thumb.${extFor(it.thumbnail)}`
    await addBlob(zip, photo, it.photo)
    await addBlob(zip, thumbnail, it.thumbnail)
    itemRecords.push({ ...it, photo, thumbnail })
    onProgress?.(++done, total)
  }

  const outfitRecords: OutfitRecord[] = []
  for (const o of outfits) {
    const { photo, photoThumb, ...rest } = o
    const rec: OutfitRecord = { ...rest }
    if (photo) {
      rec.photo = `images/outfits/${o.id}.${extFor(photo)}`
      await addBlob(zip, rec.photo, photo)
    }
    if (photoThumb) {
      rec.photoThumb = `images/outfits/${o.id}-thumb.${extFor(photoThumb)}`
      await addBlob(zip, rec.photoThumb, photoThumb)
    }
    outfitRecords.push(rec)
    onProgress?.(++done, total)
  }

  const json: BackupJson = {
    app: 'closet',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    items: itemRecords,
    outfits: outfitRecords,
  }
  zip.file('backup.json', JSON.stringify(json, null, 1), { compression: 'DEFLATE' })
  const bytes = await zip.generateAsync({ type: 'uint8array' })
  return new Blob([bytes as BlobPart], { type: 'application/zip' })
}

export const backupFileName = () => `closet-backup-${isoDate()}.zip`

/** Replace everything in the database with the contents of a backup zip. */
export async function restoreBackup(file: Blob): Promise<{ items: number; outfits: number }> {
  const JSZip = await loadZip()
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  const entry = zip.file('backup.json')
  if (!entry) throw new Error('This doesn’t look like a Closet backup (backup.json is missing).')
  const json = JSON.parse(await entry.async('string')) as BackupJson
  if (json.app !== 'closet' || typeof json.version !== 'number') throw new Error('Not a Closet backup.')
  if (json.version > BACKUP_VERSION) throw new Error('This backup is from a newer version of Closet.')

  const readBlob = async (path: string): Promise<Blob> => {
    const f = zip.file(path)
    if (!f) throw new Error(`Backup is missing ${path}`)
    const ext = path.split('.').pop()!.toLowerCase()
    return new Blob([(await f.async('uint8array')) as BlobPart], { type: MIME[ext] ?? 'application/octet-stream' })
  }

  // Read everything first so a broken zip never leaves the database half-replaced.
  const items: Item[] = []
  for (const r of json.items)
    items.push({ ...r, photo: await readBlob(r.photo), thumbnail: await readBlob(r.thumbnail) })
  const outfits: Outfit[] = []
  for (const r of json.outfits) {
    const { photo, photoThumb, ...rest } = r
    const o: Outfit = { ...rest }
    if (photo) o.photo = await readBlob(photo)
    if (photoThumb) o.photoThumb = await readBlob(photoThumb)
    outfits.push(o)
  }

  await db.transaction('rw', db.items, db.outfits, db.meta, async () => {
    await Promise.all([db.items.clear(), db.outfits.clear()])
    await db.items.bulkAdd(items)
    await db.outfits.bulkAdd(outfits)
    // The backup itself proves the data was backed up when it was exported.
    const exportedAt = Date.parse(json.exportedAt) || undefined
    const lastBackupAt = Math.max(json.settings.lastBackupAt ?? 0, exportedAt ?? 0) || undefined
    await db.meta.put({ key: 'settings', value: { ...json.settings, lastBackupAt } })
  })
  return { items: items.length, outfits: outfits.length }
}

/** Hand the zip to the iOS share sheet ("Save to Files"), or download it elsewhere. Returns false if cancelled. */
export async function saveBackupFile(blob: Blob, name = backupFileName()): Promise<boolean> {
  const file = new File([blob], name, { type: 'application/zip' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Closet backup' })
      return true
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
      // Fall through to a plain download.
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
  return true
}
