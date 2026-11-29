export interface Color {
  id: string
  name: string
  /** Any CSS background value. */
  swatch: string
}

/** Swatches offered when tagging an item. Which ones count as neutral lives in ideas/rules.config.ts. */
export const COLORS: Color[] = [
  { id: 'black', name: 'Black', swatch: '#141414' },
  { id: 'charcoal', name: 'Charcoal', swatch: '#3d3f42' },
  { id: 'gray', name: 'Gray', swatch: '#9a9a9a' },
  { id: 'white', name: 'White', swatch: '#ffffff' },
  { id: 'cream', name: 'Cream', swatch: '#efe6d2' },
  { id: 'tan', name: 'Tan', swatch: '#c8a77c' },
  { id: 'brown', name: 'Brown', swatch: '#6f4a2f' },
  { id: 'olive', name: 'Olive', swatch: '#6b6b3a' },
  { id: 'navy', name: 'Navy', swatch: '#1f2a44' },
  { id: 'denim', name: 'Denim', swatch: '#4a6584' },
  { id: 'blue', name: 'Blue', swatch: '#2f6fd1' },
  { id: 'light-blue', name: 'Light blue', swatch: '#a9c8ea' },
  { id: 'green', name: 'Green', swatch: '#2e7d4f' },
  { id: 'burgundy', name: 'Burgundy', swatch: '#6d1f2e' },
  { id: 'red', name: 'Red', swatch: '#c8312f' },
  { id: 'pink', name: 'Pink', swatch: '#eaa3b6' },
  { id: 'orange', name: 'Orange', swatch: '#e07a2e' },
  { id: 'yellow', name: 'Yellow', swatch: '#e9c43b' },
  { id: 'purple', name: 'Purple', swatch: '#6a4c9c' },
  {
    id: 'multi',
    name: 'Multi / pattern',
    swatch: 'conic-gradient(#c8312f, #e9c43b, #2e7d4f, #2f6fd1, #6a4c9c, #c8312f)',
  },
]

export const COLOR_BY_ID = new Map(COLORS.map((c) => [c.id, c]))
export const colorName = (id: string) => COLOR_BY_ID.get(id)?.name ?? id
