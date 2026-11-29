export type Formality = 'athletic' | 'casual' | 'smart-casual' | 'work'
export const FORMALITIES: Formality[] = ['athletic', 'casual', 'smart-casual', 'work']
export const FORMALITY_LABEL: Record<Formality, string> = {
  athletic: 'Athletic',
  casual: 'Casual',
  'smart-casual': 'Smart casual',
  work: 'Work',
}

export type Season = 'spring' | 'summer' | 'fall' | 'winter'
export const SEASONS: Season[] = ['spring', 'summer', 'fall', 'winter']

/** What a category does in an outfit. Lets you rename categories without breaking the builder or rules. */
export type CategoryRole = 'top' | 'bottom' | 'outerwear' | 'shoes' | 'accessory'
export const ROLES: CategoryRole[] = ['top', 'bottom', 'outerwear', 'shoes', 'accessory']
export const ROLE_LABEL: Record<CategoryRole, string> = {
  top: 'Top',
  bottom: 'Bottom',
  outerwear: 'Outerwear',
  shoes: 'Shoes',
  accessory: 'Accessory',
}

export interface Category {
  id: string
  name: string
  role: CategoryRole
  subcategories: string[]
}

export interface Item {
  id: string
  photo: Blob
  thumbnail: Blob
  /** Category id (see Settings.categories). */
  category: string
  subcategory?: string
  colors: string[]
  brand?: string
  /** Explicit formality; when unset, rules infer it from the subcategory. */
  formality?: Formality
  /** Empty = all seasons. */
  seasons: Season[]
  /** Bold color or pattern. The rules allow at most one per outfit. */
  bold?: boolean
  notes?: string
  price?: number
  favorite: boolean
  createdAt: number
  wearCount: number
  lastWorn?: number
}

export interface Outfit {
  id: string
  name: string
  itemIds: string[]
  /** Optional real photo: a selfie wearing it, or an inspo pic. Outfits with a photo are "Saved looks". */
  photo?: Blob
  photoThumb?: Blob
  photoKind?: 'worn' | 'inspo'
  tags: string[]
  favorite: boolean
  createdAt: number
  /** Local dates (YYYY-MM-DD). */
  wornDates: string[]
}

export interface Settings {
  categories: Category[]
  tags: string[]
  lastBackupAt?: number
  bgRemoval: boolean
}
