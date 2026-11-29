import { beforeEach, describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { db } from '../src/db/schema'
import { addItem, addOutfit, getSettings, logWear, updateSettings } from '../src/db/repo'
import { createBackup, restoreBackup } from '../src/lib/backup'

const img = (label: string, type = 'image/webp') => new Blob([`fake-${label}-bytes`], { type })
const text = (b: Blob) => b.text()

async function seed() {
  await updateSettings({
    tags: ['work', 'wedding'],
    categories: [
      { id: 'tops', name: 'Tops', role: 'top', subcategories: ['polo'] },
      { id: 'bottoms', name: 'Pants', role: 'bottom', subcategories: ['chinos'] },
      { id: 'shoes', name: 'Shoes', role: 'shoes', subcategories: [] },
    ],
  })
  const top = await addItem({
    photo: img('top'),
    thumbnail: img('top-thumb'),
    category: 'tops',
    subcategory: 'polo',
    colors: ['navy'],
    brand: 'Uniqlo',
    seasons: ['summer'],
    price: 39.9,
    notes: 'slim fit',
    favorite: true,
  })
  const bottom = await addItem({
    photo: img('bottom', 'image/jpeg'),
    thumbnail: img('bottom-thumb', 'image/jpeg'),
    category: 'bottoms',
    colors: ['tan'],
    seasons: [],
  })
  const shoes = await addItem({
    photo: img('shoes'),
    thumbnail: img('shoes-thumb'),
    category: 'shoes',
    colors: ['white'],
    seasons: [],
  })
  const outfit = await addOutfit({ name: 'Office', itemIds: [top, bottom, shoes], tags: ['work'] })
  const look = await addOutfit({
    name: 'Inspo',
    itemIds: [top],
    tags: [],
    photo: img('look', 'image/jpeg'),
    photoThumb: img('look-thumb', 'image/jpeg'),
    photoKind: 'inspo',
  })
  await logWear(outfit, new Date(2026, 10, 20))
  return { top, bottom, shoes, outfit, look }
}

async function snapshot() {
  const items = await db.items.orderBy('id').toArray()
  const outfits = await db.outfits.orderBy('id').toArray()
  return {
    settings: await getSettings(),
    items: await Promise.all(
      items.map(async (i) => ({
        ...i,
        photo: await text(i.photo),
        thumbnail: await text(i.thumbnail),
        types: [i.photo.type, i.thumbnail.type],
      })),
    ),
    outfits: await Promise.all(
      outfits.map(async (o) => ({
        ...o,
        photo: o.photo && (await text(o.photo)),
        photoThumb: o.photoThumb && (await text(o.photoThumb)),
        type: o.photo?.type,
      })),
    ),
  }
}

describe('backup export/import', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('round-trips everything, including images and wear history', async () => {
    const ids = await seed()
    const before = await snapshot()
    expect(before.items).toHaveLength(3)
    expect(before.outfits.find((o) => o.id === ids.outfit)?.wornDates).toEqual(['2026-11-20'])

    const zipBlob = await createBackup()

    // wipe and change things, then restore
    await db.items.clear()
    await db.outfits.clear()
    await updateSettings({ tags: ['other'] })
    await addItem({ photo: img('x'), thumbnail: img('x'), category: 'tops', colors: [], seasons: [] })

    const res = await restoreBackup(zipBlob)
    expect(res).toEqual({ items: 3, outfits: 2 })
    const after = await snapshot()
    // Restoring marks the data as backed up as of the export.
    expect(after.settings.lastBackupAt).toBeGreaterThan(Date.now() - 60_000)
    expect({ ...after, settings: { ...after.settings, lastBackupAt: undefined } }).toEqual(before)
  })

  it('writes a readable zip with backup.json and image files', async () => {
    const ids = await seed()
    const zip = await JSZip.loadAsync(await (await createBackup()).arrayBuffer())
    const json = JSON.parse(await zip.file('backup.json')!.async('string'))
    expect(json.app).toBe('closet')
    expect(json.items).toHaveLength(3)
    expect(zip.file(`images/items/${ids.top}.webp`)).toBeTruthy()
    expect(zip.file(`images/items/${ids.bottom}.jpg`)).toBeTruthy()
    expect(zip.file(`images/outfits/${ids.look}.jpg`)).toBeTruthy()
    expect(await zip.file(`images/items/${ids.top}-thumb.webp`)!.async('string')).toBe('fake-top-thumb-bytes')
  })

  it('rejects files that are not Closet backups and leaves data untouched', async () => {
    await seed()
    const before = await snapshot()
    const zip = new JSZip()
    zip.file('hello.txt', 'hi')
    const bad = new Blob([(await zip.generateAsync({ type: 'uint8array' })) as BlobPart])
    await expect(restoreBackup(bad)).rejects.toThrow(/backup/i)

    const broken = new JSZip()
    broken.file(
      'backup.json',
      JSON.stringify({
        app: 'closet',
        version: 1,
        settings: {},
        items: [{ id: 'a', photo: 'images/items/missing.webp', thumbnail: 'x' }],
        outfits: [],
      }),
    )
    await expect(
      restoreBackup(new Blob([(await broken.generateAsync({ type: 'uint8array' })) as BlobPart])),
    ).rejects.toThrow(/missing/)
    expect(await snapshot()).toEqual(before)
  })
})
