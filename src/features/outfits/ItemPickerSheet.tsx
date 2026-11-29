import { useMemo, useState } from 'react'
import { Chip, Sheet } from '../../components/ui'
import { ItemGrid } from '../../components/ItemGrid'
import { useCategories, useItems } from '../../db/hooks'
import { defaultFilters, filterItems, groupItems } from '../closet/filters'

/** Multi-select items from the closet (used to link pieces to a saved look). */
export function ItemPickerSheet({
  open,
  onClose,
  value,
  onChange,
}: {
  open: boolean
  onClose: () => void
  value: string[]
  onChange: (ids: string[]) => void
}) {
  const items = useItems()
  const { categories, nameOf } = useCategories()
  const [cat, setCat] = useState<string | null>(null)
  const selected = useMemo(() => new Set(value), [value])
  const groups = useMemo(
    () =>
      groupItems(
        filterItems(items ?? [], { ...defaultFilters, category: cat }, nameOf),
        cat ? 'none' : 'category',
        categories,
      ),
    [items, cat, nameOf, categories],
  )

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={value.length ? `${value.length} selected` : 'Pick pieces'}
      action={
        <button className="text-btn bold" onClick={onClose}>
          Done
        </button>
      }
    >
      <div className="chips scroll" style={{ margin: '4px -16px 12px' }}>
        <Chip on={!cat} onClick={() => setCat(null)}>
          All
        </Chip>
        {categories.map((c) => (
          <Chip key={c.id} on={cat === c.id} onClick={() => setCat(c.id)}>
            {c.name}
          </Chip>
        ))}
      </div>
      <ItemGrid
        inSheet
        groups={groups}
        selected={selected}
        onPick={(it) => onChange(selected.has(it.id) ? value.filter((x) => x !== it.id) : [...value, it.id])}
      />
    </Sheet>
  )
}
