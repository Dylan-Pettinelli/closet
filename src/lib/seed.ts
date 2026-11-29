// Dev-only: fills the closet with placeholder items to test performance with 300+ pieces.
import { db } from '../db/schema'
import { getSettings } from '../db/repo'
import { COLORS } from './colors'
import { uid } from './util'
import type { Item, Season } from '../db/types'

function swatchImage(color: string, label: string, size: number): Promise<Blob> {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#f1f0ec'
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = color.startsWith('#') ? color : '#a855f7'
  ctx.beginPath()
  ctx.roundRect(size * 0.18, size * 0.14, size * 0.64, size * 0.72, size * 0.08)
  ctx.fill()
  ctx.fillStyle = '#00000088'
  ctx.font = `${Math.round(size / 10)}px system-ui`
  ctx.textAlign = 'center'
  ctx.fillText(label, size / 2, size * 0.95)
  return new Promise((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.7))
}

export async function seedSampleItems(n = 300) {
  const { categories } = await getSettings()
  const seasons: Season[] = ['spring', 'summer', 'fall', 'winter']
  const batch: Item[] = []
  for (let i = 0; i < n; i++) {
    const cat = categories[i % categories.length]
    const sub = cat.subcategories[Math.floor(Math.random() * cat.subcategories.length)]
    const col = COLORS[Math.floor(Math.random() * COLORS.length)]
    const thumb = await swatchImage(col.swatch, sub ?? cat.name, 300)
    batch.push({
      id: uid(),
      photo: thumb,
      thumbnail: thumb,
      category: cat.id,
      subcategory: sub,
      colors: [col.id],
      brand: ['Uniqlo', 'J.Crew', 'Nike', 'Levi’s', 'Patagonia'][i % 5],
      seasons: Math.random() < 0.5 ? [] : [seasons[i % 4]],
      favorite: Math.random() < 0.1,
      createdAt: Date.now() - i * 3600_000,
      wearCount: Math.floor(Math.random() * 20),
      lastWorn: Math.random() < 0.7 ? Date.now() - Math.random() * 60 * 86400_000 : undefined,
      price: Math.random() < 0.5 ? Math.round(20 + Math.random() * 150) : undefined,
    })
  }
  await db.items.bulkAdd(batch)
}
