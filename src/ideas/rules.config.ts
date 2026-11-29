/**
 * Outfit matching rules. Tweak freely.
 * Shuffle, "Build around this" and "Forgotten pieces" all read from this one file.
 */
import type { Formality, Season } from '../db/types'

export const rules = {
  /** Colors that pair with anything. Every other color counts as an "accent". */
  neutrals: ['black', 'charcoal', 'gray', 'white', 'cream', 'navy', 'tan', 'brown', 'olive', 'denim'],

  /** Max distinct accent (non-neutral) colors in one outfit. */
  maxAccentColors: 2,

  /** Max pieces flagged bold/patterned, or tagged with one of boldColors. */
  maxBoldPieces: 1,
  boldColors: ['multi'],

  /** Formality ladder, low to high. */
  formalityOrder: ['athletic', 'casual', 'smart-casual', 'work'] as Formality[],

  /** Max steps between the least and most formal piece (1 = neighbours only). Accessories are ignored. */
  maxFormalitySpread: 1,

  /** Used when an item has no explicit formality. Unknown subcategories fall back to defaultFormality. */
  subcategoryFormality: {
    't-shirt': 'casual',
    tank: 'athletic',
    hoodie: 'casual',
    sweatshirt: 'casual',
    henley: 'casual',
    polo: 'smart-casual',
    'quarter-zip': 'smart-casual',
    sweater: 'smart-casual',
    'button-down': 'smart-casual',
    oxford: 'work',
    jeans: 'casual',
    chinos: 'smart-casual',
    trousers: 'work',
    joggers: 'casual',
    sweatpants: 'athletic',
    shorts: 'casual',
    'athletic shorts': 'athletic',
    jacket: 'casual',
    bomber: 'casual',
    'denim jacket': 'casual',
    overshirt: 'casual',
    blazer: 'work',
    coat: 'smart-casual',
    puffer: 'casual',
    'rain jacket': 'casual',
    vest: 'casual',
    sneakers: 'casual',
    'running shoes': 'athletic',
    boots: 'casual',
    'chelsea boots': 'smart-casual',
    loafers: 'smart-casual',
    'dress shoes': 'work',
    sandals: 'casual',
  } as Record<string, Formality>,
  defaultFormality: 'casual' as Formality,

  /** Subcategory pairs that never go together, regardless of formality. */
  forbiddenPairs: [
    ['joggers', 'dress shoes'],
    ['joggers', 'blazer'],
    ['sweatpants', 'dress shoes'],
    ['sweatpants', 'loafers'],
    ['sweatpants', 'blazer'],
    ['athletic shorts', 'dress shoes'],
    ['athletic shorts', 'loafers'],
    ['athletic shorts', 'blazer'],
    ['shorts', 'dress shoes'],
    ['running shoes', 'trousers'],
    ['tank', 'blazer'],
  ] as [string, string][],

  /** With a formality filter, allow pieces this many steps away (exact matches still score higher). */
  formalityTolerance: 1,

  /** A tag used as a Shuffle filter implies these formalities. Tags not listed add no constraint. */
  tagFormality: {
    work: ['smart-casual', 'work'],
    gym: ['athletic'],
    date: ['casual', 'smart-casual'],
    'going out': ['casual', 'smart-casual'],
    weekend: ['athletic', 'casual'],
    event: ['smart-casual', 'work'],
  } as Record<string, Formality[]>,

  /** Chance Shuffle adds outerwear, by season ("any" = no season filter). */
  outerwearChance: { winter: 1, fall: 0.7, spring: 0.4, summer: 0, any: 0.35 } as Record<Season | 'any', number>,
  accessoryChance: 0.3,

  /** Soft scoring. Higher-scoring outfits get picked more often. */
  score: {
    base: 1,
    perExactFormalityMatch: 0.8,
    perAccentColor: -0.25,
    perFavorite: 0.15,
    /** Penalty for each piece worn within recentDays, which keeps things fresh. */
    recentlyWorn: -0.3,
    recentDays: 3,
  },

  /** "Forgotten pieces" threshold, in days. */
  forgottenDays: 30,
}

export type Rules = typeof rules
