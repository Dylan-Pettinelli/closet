/**
 * Outfit idea engine. Pure functions, no DB or DOM, so it's easy to test.
 * All tunable behaviour comes from rules.config.ts.
 */
import { rules as defaultRules, type Rules } from './rules.config'
import type { CategoryRole, Formality, Item, Season } from '../db/types'

const DAY = 86_400_000

/** The fields the engine needs from an item, plus its role (from its category). */
export type RuleItem = Pick<Item, 'id' | 'subcategory' | 'colors' | 'formality' | 'seasons'> &
  Partial<Pick<Item, 'bold' | 'favorite' | 'lastWorn' | 'createdAt'>> & { role: CategoryRole }

export type Pieces = Partial<Record<CategoryRole, RuleItem>>

export interface Suggestion {
  pieces: Pieces
  ids: string[]
  score: number
}

export interface IdeaOptions {
  /** role → item id that must be used. */
  locked?: Partial<Record<CategoryRole, string>>
  formality?: Formality
  season?: Season
  tag?: string
  rng?: () => number
  now?: number
  /** Random combinations to try. More = better picks, slower. */
  attempts?: number
}

export type ShuffleResult = { ok: true; suggestion: Suggestion } | { ok: false; reason: string }

const REQUIRED: CategoryRole[] = ['top', 'bottom', 'shoes']
const ORDER: CategoryRole[] = ['outerwear', 'top', 'bottom', 'shoes', 'accessory']
const ROLE_NAME: Record<CategoryRole, string> = {
  top: 'tops',
  bottom: 'bottoms',
  shoes: 'shoes',
  outerwear: 'outerwear',
  accessory: 'accessories',
}

/** Small seeded PRNG so tests (and "show me that again") are reproducible. */
export function seededRng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Explicit formality, else inferred from subcategory, else the default. */
export function effectiveFormality(
  item: Pick<Item, 'formality' | 'subcategory'>,
  rules: Rules = defaultRules,
): Formality {
  return (
    item.formality ??
    (item.subcategory ? rules.subcategoryFormality[item.subcategory] : undefined) ??
    rules.defaultFormality
  )
}

const level = (f: Formality, rules: Rules) => rules.formalityOrder.indexOf(f)

export const isBold = (it: RuleItem, rules: Rules = defaultRules) =>
  !!it.bold || it.colors.some((c) => rules.boldColors.includes(c))

/** Distinct non-neutral colors across the outfit (pattern colors are handled by the bold rule). */
export function accentColors(pieces: RuleItem[], rules: Rules = defaultRules) {
  const s = new Set<string>()
  for (const p of pieces)
    for (const c of p.colors) if (!rules.neutrals.includes(c) && !rules.boldColors.includes(c)) s.add(c)
  return [...s]
}

/** Hard rules. An outfit that fails any of these is never suggested. */
export function checkOutfit(pieces: RuleItem[], rules: Rules = defaultRules): { ok: boolean; reason?: string } {
  const clothes = pieces.filter((p) => p.role !== 'accessory')
  const levels = clothes.map((p) => level(effectiveFormality(p, rules), rules))
  if (levels.length && Math.max(...levels) - Math.min(...levels) > rules.maxFormalitySpread)
    return { ok: false, reason: 'formality clash' }

  const subs = new Set(pieces.map((p) => p.subcategory).filter(Boolean))
  for (const [a, b] of rules.forbiddenPairs) if (subs.has(a) && subs.has(b)) return { ok: false, reason: `${a} + ${b}` }

  if (pieces.filter((p) => isBold(p, rules)).length > rules.maxBoldPieces)
    return { ok: false, reason: 'too many bold pieces' }

  if (accentColors(pieces, rules).length > rules.maxAccentColors) return { ok: false, reason: 'too many colors' }

  return { ok: true }
}

/** Does an item pass the Shuffle filters? (Locked items skip this.) */
export function eligible(it: RuleItem, opts: IdeaOptions, rules: Rules = defaultRules) {
  if (opts.season && it.seasons.length && !it.seasons.includes(opts.season)) return false
  if (it.role === 'accessory') return true
  const f = effectiveFormality(it, rules)
  if (opts.formality && Math.abs(level(f, rules) - level(opts.formality, rules)) > rules.formalityTolerance)
    return false
  const tagF = opts.tag ? rules.tagFormality[opts.tag] : undefined
  if (tagF && !tagF.includes(f)) return false
  return true
}

/** Soft score: higher = more likely to be picked. */
export function scoreOutfit(pieces: RuleItem[], opts: IdeaOptions, rules: Rules = defaultRules) {
  const s = rules.score
  const now = opts.now ?? Date.now()
  let score = s.base
  if (opts.formality)
    score +=
      s.perExactFormalityMatch *
      pieces.filter((p) => p.role !== 'accessory' && effectiveFormality(p, rules) === opts.formality).length
  score += s.perAccentColor * accentColors(pieces, rules).length
  score += s.perFavorite * pieces.filter((p) => p.favorite).length
  score += s.recentlyWorn * pieces.filter((p) => p.lastWorn && now - p.lastWorn < s.recentDays * DAY).length
  return Math.max(0.05, score)
}

function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)]
}

function idsOf(pieces: Pieces) {
  return ORDER.map((r) => pieces[r]?.id).filter((x): x is string => !!x)
}

/** All distinct valid outfits found in `attempts` random draws. */
export function candidates(
  items: RuleItem[],
  opts: IdeaOptions = {},
  rules: Rules = defaultRules,
): { list: Suggestion[]; missing?: CategoryRole } {
  const rng = opts.rng ?? Math.random
  const byId = new Map(items.map((i) => [i.id, i]))
  const locked: Pieces = {}
  for (const [role, id] of Object.entries(opts.locked ?? {}) as [CategoryRole, string][]) {
    const it = id ? byId.get(id) : undefined
    if (it) locked[role] = it
  }

  const pools = {} as Record<CategoryRole, RuleItem[]>
  for (const r of ORDER) pools[r] = []
  for (const it of items) if (eligible(it, opts, rules)) pools[it.role].push(it)

  for (const r of REQUIRED) if (!locked[r] && pools[r].length === 0) return { list: [], missing: r }

  const outerChance = rules.outerwearChance[opts.season ?? 'any'] ?? rules.outerwearChance.any
  const attempts = opts.attempts ?? 300
  const seen = new Map<string, Suggestion>()

  for (let i = 0; i < attempts; i++) {
    const pieces: Pieces = {}
    for (const r of REQUIRED) pieces[r] = locked[r] ?? pick(pools[r], rng)
    if (locked.outerwear) pieces.outerwear = locked.outerwear
    else if (pools.outerwear.length && rng() < outerChance) pieces.outerwear = pick(pools.outerwear, rng)
    if (locked.accessory) pieces.accessory = locked.accessory
    else if (pools.accessory.length && rng() < rules.accessoryChance) pieces.accessory = pick(pools.accessory, rng)

    const list = Object.values(pieces) as RuleItem[]
    if (!checkOutfit(list, rules).ok) continue
    const ids = idsOf(pieces)
    const key = ids.join('|')
    if (!seen.has(key)) seen.set(key, { pieces, ids, score: scoreOutfit(list, opts, rules) })
  }
  return { list: [...seen.values()] }
}

function weightedPick(list: Suggestion[], rng: () => number) {
  const total = list.reduce((s, x) => s + x.score, 0)
  let r = rng() * total
  for (const x of list) {
    r -= x.score
    if (r <= 0) return x
  }
  return list[list.length - 1]
}

/** One random outfit that follows the rules, respecting locks and filters. */
export function shuffle(items: RuleItem[], opts: IdeaOptions = {}, rules: Rules = defaultRules): ShuffleResult {
  const { list, missing } = candidates(items, opts, rules)
  if (missing)
    return {
      ok: false,
      reason:
        items.some((i) => i.role === missing) && (opts.formality || opts.season || opts.tag)
          ? `No ${ROLE_NAME[missing]} match these filters.`
          : `Add some ${ROLE_NAME[missing]} to your closet first.`,
    }
  if (!list.length)
    return {
      ok: false,
      reason:
        opts.locked && Object.values(opts.locked).some(Boolean)
          ? 'Nothing follows the rules with the locked pieces. Try unlocking one.'
          : 'No combination follows the rules. Try loosening the filters.',
    }
  return { ok: true, suggestion: weightedPick(list, opts.rng ?? Math.random) }
}

/** Up to `count` varied outfits that all include `anchorId`. */
export function buildAround(
  items: RuleItem[],
  anchorId: string,
  count = 5,
  opts: IdeaOptions = {},
  rules: Rules = defaultRules,
): Suggestion[] {
  const anchor = items.find((i) => i.id === anchorId)
  if (!anchor) return []
  const rng = opts.rng ?? Math.random
  const { list } = candidates(
    items,
    { ...opts, locked: { ...opts.locked, [anchor.role]: anchor.id }, attempts: opts.attempts ?? 600 },
    rules,
  )
  // Best first, with a little jitter so "More ideas" gives a different set.
  const ranked = list
    .map((s) => ({ s, k: s.score * (0.75 + rng() * 0.5) }))
    .sort((a, b) => b.k - a.k)
    .map((x) => x.s)

  // Prefer variety: avoid suggestions that share 2+ non-anchor pieces with one already chosen.
  const chosen: Suggestion[] = []
  const others = (s: Suggestion) => s.ids.filter((id) => id !== anchorId)
  for (const s of ranked) {
    if (chosen.length >= count) break
    const o = others(s)
    if (chosen.every((c) => others(c).filter((id) => o.includes(id)).length < 2)) chosen.push(s)
  }
  for (const s of ranked) {
    if (chosen.length >= count) break
    if (!chosen.includes(s)) chosen.push(s)
  }
  return chosen
}

/** Items not worn in `days`+ days (never-worn items count from when they were added). Oldest first. */
export function forgotten<T extends Pick<Item, 'lastWorn' | 'createdAt'>>(
  items: T[],
  now = Date.now(),
  days = defaultRules.forgottenDays,
): T[] {
  const cutoff = now - days * DAY
  const last = (i: T) => i.lastWorn ?? i.createdAt
  return items.filter((i) => last(i) < cutoff).sort((a, b) => last(a) - last(b))
}

/** Northern-hemisphere season for a date. */
export function seasonOf(d = new Date()): Season {
  const m = d.getMonth()
  return m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'fall'
}
