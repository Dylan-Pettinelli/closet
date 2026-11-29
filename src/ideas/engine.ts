import { rules as defaultRules, type Rules } from './rules.config'
import type { Formality, Item } from '../db/types'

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
