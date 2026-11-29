import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { EmptyState, Header, Sheet, Spinner } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useToast } from '../../components/Toast'
import { useCategories, useItemMap, useItems, useOutfit } from '../../db/hooks'
import { addOutfit, updateOutfit } from '../../db/repo'
import { ROLES, type CategoryRole, type Item } from '../../db/types'
import { useStickyState } from '../../lib/store'
import { activeFilterCount, defaultFilters, filterItems, type ClosetFilters } from '../closet/filters'
import { FilterSheet } from '../closet/ClosetPage'
import { CarouselRow } from './Carousel'
import { OutfitMetaForm, type OutfitMeta } from './OutfitMetaForm'
import { shuffle, type RuleItem } from '../../ideas/engine'
import { carouselOrder, emptySlots, SLOT_ORDER, suggestName, type Slots } from './outfitUtils'

const ROW: Record<CategoryRole, { label: string; w: number; h: number; optional?: boolean }> = {
  outerwear: { label: 'Outerwear', w: 118, h: 118, optional: true },
  top: { label: 'Top', w: 150, h: 150 },
  bottom: { label: 'Bottom', w: 132, h: 160 },
  shoes: { label: 'Shoes', w: 120, h: 84 },
  accessory: { label: 'Accessory', w: 84, h: 72, optional: true },
}

export interface BuilderState {
  slots: Slots
  locked: CategoryRole[]
  /** Outfit being edited, if any. */
  editId?: string
  /** Pieces of the edited outfit that don't fit a row (e.g. a second accessory). Kept on save. */
  extras?: string[]
}

export function BuilderPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const items = useItems()
  const itemMap = useItemMap(items)
  const { roleOf } = useCategories()
  const [state, setState] = useStickyState<BuilderState>('builder', { slots: emptySlots(), locked: [] })
  const [f, setF] = useStickyState<ClosetFilters>('builder-filters', defaultFilters)
  const [filterOpen, setFilterOpen] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)
  const [meta, setMeta] = useState<OutfitMeta>({ name: '', tags: [] })

  const editParam = params.get('edit') ?? undefined
  const editing = useOutfit(editParam)

  // ?lock=<itemId> (from item detail) seeds the builder with that piece locked.
  useEffect(() => {
    if (!items) return
    const lockId = params.get('lock')
    if (!lockId) return
    const it = itemMap.get(lockId)
    const role = it && roleOf(it)
    if (it && role) {
      setState((s) => ({
        slots: { ...(s.editId ? emptySlots() : s.slots), [role]: it.id },
        locked: [role],
      }))
    }
    setParams({}, { replace: true })
  }, [items, params]) // eslint-disable-line react-hooks/exhaustive-deps

  // ?edit=<outfitId> loads an outfit into the rows.
  useEffect(() => {
    if (!editing || !items) return
    const slots = emptySlots()
    const extras: string[] = []
    for (const id of editing.itemIds) {
      const it = itemMap.get(id)
      const role = it && roleOf(it)
      if (it && role && !slots[role]) slots[role] = id
      else extras.push(id)
    }
    setState({ slots, locked: [], editId: editing.id, extras })
    setMeta({ name: editing.name, tags: editing.tags })
    setParams({}, { replace: true })
  }, [editing, items]) // eslint-disable-line react-hooks/exhaustive-deps

  const byRole = useMemo(() => {
    const filtered = filterItems(items ?? [], { ...f, category: null, query: '' }, () => '')
    const out = Object.fromEntries(ROLES.map((r) => [r, [] as Item[]])) as Record<CategoryRole, Item[]>
    for (const it of filtered) {
      const r = roleOf(it)
      if (r) out[r].push(it)
    }
    // Keep selected pieces visible even if a filter would hide them.
    for (const r of ROLES) {
      const sel = state.slots[r]
      const it = sel ? itemMap.get(sel) : undefined
      if (it && !out[r].includes(it)) out[r].push(it)
      out[r].sort(carouselOrder)
    }
    return out
  }, [items, f, roleOf, state.slots, itemMap])

  if (!items) return <Spinner />

  const setSlot = (role: CategoryRole, id: string | null) =>
    setState((s) => (s.slots[role] === id ? s : { ...s, slots: { ...s.slots, [role]: id } }))
  const toggleLock = (role: CategoryRole) =>
    setState((s) => ({
      ...s,
      locked: s.locked.includes(role) ? s.locked.filter((r) => r !== role) : [...s.locked, role],
    }))

  const chosen = SLOT_ORDER.map((r) => state.slots[r]).filter((x): x is string => !!x && itemMap.has(x))
  const top = state.slots.top ? itemMap.get(state.slots.top) : undefined
  const bottom = state.slots.bottom ? itemMap.get(state.slots.bottom) : undefined

  /** Re-roll every unlocked row with the matching rules, using only pieces that pass the builder filters. */
  const shuffleRows = () => {
    const pool: RuleItem[] = ROLES.flatMap((r) => byRole[r].map((it) => ({ ...it, role: r })))
    const locked = Object.fromEntries(
      state.locked.map((r) => [r, state.slots[r]] as const).filter(([, id]) => !!id),
    ) as Partial<Record<CategoryRole, string>>
    const res = shuffle(pool, { locked })
    if (!res.ok) {
      toast({ message: res.reason })
      return
    }
    setState((s) => ({
      ...s,
      slots: Object.fromEntries(
        SLOT_ORDER.map((r) => [r, s.locked.includes(r) ? s.slots[r] : (res.suggestion.pieces[r]?.id ?? null)]),
      ) as Slots,
    }))
  }

  const reset = () => setState({ slots: emptySlots(), locked: [] })

  const save = async () => {
    const name = meta.name.trim() || suggestName(top, bottom) || 'Outfit'
    if (state.editId) {
      const id = state.editId
      const extras = (state.extras ?? []).filter((x) => !chosen.includes(x))
      await updateOutfit(id, { name, tags: meta.tags, itemIds: [...chosen, ...extras] })
      toast({ message: 'Outfit updated' })
      reset()
      setSaveOpen(false)
      navigate(`/outfit/${id}`, { replace: true })
    } else {
      const id = await addOutfit({ name, tags: meta.tags, itemIds: chosen })
      toast({ message: 'Outfit saved' })
      setSaveOpen(false)
      setMeta({ name: '', tags: [] })
      navigate(`/outfit/${id}`)
    }
  }

  const nFilters = activeFilterCount(f)
  // Shrink rows on shorter phones so the whole outfit fits on one screen.
  const scale = Math.min(1, Math.max(0.68, (window.innerHeight - 290) / 560))

  return (
    <>
      <Header
        title={state.editId ? 'Edit outfit' : 'Build'}
        left={
          state.editId ? (
            <button
              className="text-btn"
              onClick={() => {
                const id = state.editId
                reset()
                navigate(`/outfit/${id}`, { replace: true })
              }}
            >
              Cancel
            </button>
          ) : (
            <button className="icon-btn" aria-label="Filters" onClick={() => setFilterOpen(true)}>
              <Icon name="filter" />
              {nFilters > 0 && (
                <span className="small" style={{ fontWeight: 700 }}>
                  {nFilters}
                </span>
              )}
            </button>
          )
        }
        right={
          <button className="text-btn bold" disabled={chosen.length < 2} onClick={() => setSaveOpen(true)}>
            Save
          </button>
        }
      />
      {items.length === 0 ? (
        <EmptyState icon="build" title="Nothing to build with yet">
          Add a few tops, bottoms and shoes to your closet, then come back to mix and match.
        </EmptyState>
      ) : (
        <div className="builder">
          {SLOT_ORDER.map((role) => (
            <CarouselRow
              key={role}
              label={ROW[role].label}
              items={byRole[role]}
              value={state.slots[role]}
              onChange={(id) => setSlot(role, id)}
              locked={state.locked.includes(role)}
              onToggleLock={() => toggleLock(role)}
              optional={ROW[role].optional}
              w={Math.round(ROW[role].w * scale)}
              h={Math.round(ROW[role].h * scale)}
            />
          ))}
          <div style={{ padding: '8px 16px 0' }}>
            <button className="btn block" onClick={shuffleRows}>
              <Icon name="shuffle" /> {state.locked.length ? 'Shuffle unlocked' : 'Shuffle'}
            </button>
          </div>
          {state.extras && state.extras.length > 0 && (
            <p className="hint" style={{ textAlign: 'center' }}>
              +{state.extras.length} more piece(s) in this outfit are kept as is.
            </p>
          )}
        </div>
      )}

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        f={f}
        set={(p) => setF((x) => ({ ...x, ...p }))}
        showLayout={false}
      />

      <Sheet
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title={state.editId ? 'Update outfit' : 'Save outfit'}
        action={
          <button className="text-btn bold" onClick={save}>
            Save
          </button>
        }
      >
        <OutfitMetaForm meta={meta} onChange={setMeta} placeholder={suggestName(top, bottom) || 'Outfit name'} />
        <button className="btn block" style={{ marginTop: 24 }} onClick={save}>
          {state.editId ? 'Update outfit' : 'Save outfit'}
        </button>
      </Sheet>
    </>
  )
}
