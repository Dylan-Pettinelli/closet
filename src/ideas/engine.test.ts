import { describe, expect, it } from 'vitest'
import {
  accentColors,
  buildAround,
  checkOutfit,
  effectiveFormality,
  forgotten,
  seededRng,
  shuffle,
  type RuleItem,
} from './engine'
import { rules } from './rules.config'

let n = 0
const mk = (p: Partial<RuleItem> & Pick<RuleItem, 'role'>): RuleItem => ({
  id: `i${++n}`,
  colors: ['black'],
  seasons: [],
  ...p,
})

const closet: RuleItem[] = [
  mk({ id: 'polo', role: 'top', subcategory: 'polo', colors: ['navy'] }),
  mk({ id: 'tee', role: 'top', subcategory: 't-shirt', colors: ['white'] }),
  mk({ id: 'oxford', role: 'top', subcategory: 'oxford', colors: ['light-blue'] }),
  mk({ id: 'hawaiian', role: 'top', subcategory: 'button-down', colors: ['multi'] }),
  mk({ id: 'tank', role: 'top', subcategory: 'tank', colors: ['gray'], seasons: ['summer'] }),
  mk({ id: 'chinos', role: 'bottom', subcategory: 'chinos', colors: ['tan'] }),
  mk({ id: 'jeans', role: 'bottom', subcategory: 'jeans', colors: ['denim'] }),
  mk({ id: 'joggers', role: 'bottom', subcategory: 'joggers', colors: ['black'] }),
  mk({ id: 'trousers', role: 'bottom', subcategory: 'trousers', colors: ['charcoal'] }),
  mk({ id: 'sweats', role: 'bottom', subcategory: 'sweatpants', colors: ['gray'] }),
  mk({ id: 'sneakers', role: 'shoes', subcategory: 'sneakers', colors: ['white'] }),
  mk({ id: 'dress', role: 'shoes', subcategory: 'dress shoes', colors: ['brown'] }),
  mk({ id: 'runners', role: 'shoes', subcategory: 'running shoes', colors: ['red'] }),
  mk({ id: 'loafers', role: 'shoes', subcategory: 'loafers', colors: ['brown'] }),
  mk({ id: 'puffer', role: 'outerwear', subcategory: 'puffer', colors: ['olive'], seasons: ['winter'] }),
  mk({ id: 'blazer', role: 'outerwear', subcategory: 'blazer', colors: ['navy'] }),
  mk({ id: 'watch', role: 'accessory', subcategory: 'watch', colors: ['black'] }),
]
const byId = (id: string) => closet.find((i) => i.id === id)!
const outfit = (...ids: string[]) => ids.map(byId)

describe('formality', () => {
  it('uses explicit formality first, then subcategory, then the default', () => {
    expect(effectiveFormality({ formality: 'work', subcategory: 'joggers' })).toBe('work')
    expect(effectiveFormality({ subcategory: 'dress shoes' })).toBe('work')
    expect(effectiveFormality({ subcategory: 'something new' })).toBe(rules.defaultFormality)
  })
})

describe('checkOutfit', () => {
  it('accepts a clean smart-casual outfit', () => {
    expect(checkOutfit(outfit('polo', 'chinos', 'loafers')).ok).toBe(true)
  })
  it('rejects joggers with dress shoes', () => {
    expect(checkOutfit(outfit('tee', 'joggers', 'dress')).ok).toBe(false)
  })
  it('rejects a formality spread larger than allowed', () => {
    // sweatpants (athletic) with an oxford (work)
    expect(checkOutfit(outfit('oxford', 'sweats', 'sneakers')).ok).toBe(false)
  })
  it('allows at most one bold piece', () => {
    const boldShoes = mk({ role: 'shoes', subcategory: 'sneakers', colors: ['white'], bold: true })
    expect(checkOutfit([byId('hawaiian'), byId('chinos'), byId('sneakers')]).ok).toBe(true)
    expect(checkOutfit([byId('hawaiian'), byId('chinos'), boldShoes]).ok).toBe(false)
  })
  it('lets neutrals pair with anything but caps accent colors', () => {
    const green = mk({ role: 'top', subcategory: 't-shirt', colors: ['green'] })
    const red = mk({ role: 'shoes', subcategory: 'sneakers', colors: ['red'] })
    const yellow = mk({ role: 'bottom', subcategory: 'shorts', colors: ['yellow'] })
    expect(accentColors([green, byId('chinos'), byId('sneakers')])).toEqual(['green'])
    expect(checkOutfit([green, byId('chinos'), red]).ok).toBe(true) // 2 accents
    expect(checkOutfit([green, yellow, red]).ok).toBe(false) // 3 accents
  })
})

describe('shuffle', () => {
  it('always returns a top, bottom and shoes that pass every rule', () => {
    const rng = seededRng(42)
    for (let i = 0; i < 300; i++) {
      const r = shuffle(closet, { rng })
      expect(r.ok).toBe(true)
      if (!r.ok) continue
      const { pieces } = r.suggestion
      expect(pieces.top && pieces.bottom && pieces.shoes).toBeTruthy()
      expect(checkOutfit(Object.values(pieces) as RuleItem[]).ok).toBe(true)
    }
  })

  it('is reproducible with the same seed', () => {
    const a = shuffle(closet, { rng: seededRng(7) })
    const b = shuffle(closet, { rng: seededRng(7) })
    expect(a).toEqual(b)
  })

  it('keeps locked pieces', () => {
    const rng = seededRng(1)
    for (let i = 0; i < 50; i++) {
      const r = shuffle(closet, { rng, locked: { bottom: 'trousers', top: 'oxford' } })
      expect(r.ok && r.suggestion.pieces.bottom?.id).toBe('trousers')
      expect(r.ok && r.suggestion.pieces.top?.id).toBe('oxford')
    }
  })

  it('respects the formality filter', () => {
    const rng = seededRng(3)
    for (let i = 0; i < 100; i++) {
      const r = shuffle(closet, { rng, formality: 'work' })
      expect(r.ok).toBe(true)
      if (!r.ok) continue
      for (const p of Object.values(r.suggestion.pieces)) {
        if (p!.role === 'accessory') continue
        expect(['smart-casual', 'work']).toContain(effectiveFormality(p!))
      }
    }
  })

  it('respects the season filter', () => {
    const rng = seededRng(9)
    for (let i = 0; i < 100; i++) {
      const r = shuffle(closet, { rng, season: 'winter' })
      if (!r.ok) continue
      expect(r.suggestion.ids).not.toContain('tank')
      // winter always adds outerwear when available
      expect(r.suggestion.pieces.outerwear).toBeTruthy()
    }
    const summer = shuffle(closet, { rng, season: 'summer' })
    expect(summer.ok && summer.suggestion.ids).not.toContain('puffer')
  })

  it('maps a tag to formality (gym → athletic only)', () => {
    const r = shuffle(closet, { rng: seededRng(5), tag: 'gym' })
    // There are no athletic shoes+bottom+top combos... except tank + sweatpants + running shoes.
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.suggestion.ids.filter((id) => id !== 'watch').sort()).toEqual(['runners', 'sweats', 'tank'])
  })

  it('explains what is missing', () => {
    const r = shuffle(
      closet.filter((i) => i.role !== 'shoes'),
      { rng: seededRng(1) },
    )
    expect(r).toEqual({ ok: false, reason: 'Add some shoes to your closet first.' })
  })

  it('reports when locks make it impossible', () => {
    const r = shuffle(closet, { rng: seededRng(1), locked: { bottom: 'joggers', shoes: 'dress' } })
    expect(r.ok).toBe(false)
  })
})

describe('buildAround', () => {
  it('returns up to 5 distinct valid outfits that include the item', () => {
    const list = buildAround(closet, 'chinos', 5, { rng: seededRng(11) })
    expect(list.length).toBeGreaterThan(0)
    expect(list.length).toBeLessThanOrEqual(5)
    const keys = new Set(list.map((s) => s.ids.join('|')))
    expect(keys.size).toBe(list.length)
    for (const s of list) {
      expect(s.ids).toContain('chinos')
      expect(checkOutfit(Object.values(s.pieces) as RuleItem[]).ok).toBe(true)
    }
  })

  it('works when the anchor is outerwear or an accessory', () => {
    expect(buildAround(closet, 'blazer', 3, { rng: seededRng(2) }).every((s) => s.ids.includes('blazer'))).toBe(true)
    expect(buildAround(closet, 'watch', 3, { rng: seededRng(2) }).every((s) => s.ids.includes('watch'))).toBe(true)
  })
})

describe('forgotten', () => {
  it('finds items not worn in 30+ days, oldest first', () => {
    const now = Date.UTC(2026, 10, 29)
    const day = 86_400_000
    const items = [
      { id: 'a', lastWorn: now - 5 * day, createdAt: now - 100 * day },
      { id: 'b', lastWorn: now - 40 * day, createdAt: now - 100 * day },
      { id: 'c', lastWorn: undefined, createdAt: now - 90 * day },
      { id: 'd', lastWorn: undefined, createdAt: now - 3 * day },
    ]
    expect(forgotten(items, now, 30).map((i) => i.id)).toEqual(['c', 'b'])
  })
})
