import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Chip, ColorDot, EmptyState, GridSkeleton, Header, Segmented, Sheet, Toggle } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { ItemGrid } from '../../components/ItemGrid'
import { useCategories, useItems } from '../../db/hooks'
import { FORMALITIES, FORMALITY_LABEL, SEASONS } from '../../db/types'
import { COLORS, colorName } from '../../lib/colors'
import { useStickyState } from '../../lib/store'
import { cx } from '../../lib/util'
import {
  activeFilterCount,
  defaultFilters,
  filterItems,
  groupItems,
  type ClosetFilters,
  type GroupBy,
  type SortBy,
} from './filters'

function toggle<T>(list: T[], v: T) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v]
}

export function FilterSheet({
  open,
  onClose,
  f,
  set,
  showLayout = true,
}: {
  open: boolean
  onClose: () => void
  f: ClosetFilters
  set: (p: Partial<ClosetFilters>) => void
  showLayout?: boolean
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filter"
      action={
        <button
          className="text-btn"
          onClick={() => set({ colors: [], formality: [], seasons: [], favorites: false })}
          disabled={activeFilterCount(f) === 0}
        >
          Reset
        </button>
      }
    >
      <div className="field">
        <span className="label">Color</span>
        <div className="swatches">
          {COLORS.map((c) => (
            <button
              key={c.id}
              className={cx('swatch', f.colors.includes(c.id) && 'on')}
              onClick={() => set({ colors: toggle(f.colors, c.id) })}
            >
              <span className="dot" style={{ background: c.swatch }} />
              {c.name}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span className="label">Formality</span>
        <div className="chips">
          {FORMALITIES.map((x) => (
            <Chip key={x} on={f.formality.includes(x)} onClick={() => set({ formality: toggle(f.formality, x) })}>
              {FORMALITY_LABEL[x]}
            </Chip>
          ))}
        </div>
      </div>
      <div className="field">
        <span className="label">Season</span>
        <div className="chips">
          {SEASONS.map((x) => (
            <Chip key={x} on={f.seasons.includes(x)} onClick={() => set({ seasons: toggle(f.seasons, x) })}>
              {x[0].toUpperCase() + x.slice(1)}
            </Chip>
          ))}
        </div>
      </div>
      <div className="field">
        <div className="list">
          <div className="row">
            <span className="grow">Favorites only</span>
            <Toggle label="Favorites only" on={f.favorites} onChange={(v) => set({ favorites: v })} />
          </div>
        </div>
      </div>
      {showLayout && (
        <>
          <div className="field">
            <span className="label">Group by</span>
            <Segmented<GroupBy>
              value={f.groupBy}
              onChange={(groupBy) => set({ groupBy })}
              options={[
                { value: 'category', label: 'Category' },
                { value: 'color', label: 'Color' },
                { value: 'none', label: 'None' },
              ]}
            />
          </div>
          <div className="field" style={{ marginTop: 6 }}>
            <span className="label">Sort</span>
            <Segmented<SortBy>
              value={f.sort}
              onChange={(sort) => set({ sort })}
              options={[
                { value: 'newest', label: 'Newest' },
                { value: 'most-worn', label: 'Most worn' },
                { value: 'least-worn', label: 'Least worn' },
                { value: 'last-worn', label: 'Recent' },
              ]}
            />
          </div>
        </>
      )}
      <button className="btn block" style={{ marginTop: 20 }} onClick={onClose}>
        Done
      </button>
    </Sheet>
  )
}

export function ClosetPage() {
  const items = useItems()
  const { categories, nameOf } = useCategories()
  const [f, setF] = useStickyState<ClosetFilters>('closet-filters', defaultFilters)
  const set = (p: Partial<ClosetFilters>) => setF((x) => ({ ...x, ...p }))
  const [sheet, setSheet] = useState(false)

  const filtered = useMemo(() => filterItems(items ?? [], f, nameOf), [items, f, nameOf])
  const groups = useMemo(
    () => groupItems(filtered, f.category && f.groupBy === 'category' ? 'none' : f.groupBy, categories),
    [filtered, f.groupBy, f.category, categories],
  )
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const it of items ?? []) m.set(it.category, (m.get(it.category) ?? 0) + 1)
    return m
  }, [items])
  const nFilters = activeFilterCount(f)

  return (
    <>
      <Header
        right={
          <>
            {items && items.length > 0 && (
              <button
                className="icon-btn"
                onClick={() => setSheet(true)}
                aria-label="Filters"
                style={{ position: 'relative' }}
              >
                <Icon name="filter" />
                {nFilters > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: 6,
                      right: 4,
                      minWidth: 16,
                      height: 16,
                      borderRadius: 8,
                      background: 'var(--accent)',
                      color: 'var(--on-accent)',
                      fontSize: 11,
                      fontWeight: 700,
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {nFilters}
                  </span>
                )}
              </button>
            )}
            <Link to="/closet/add" className="icon-btn" aria-label="Add item">
              <Icon name="plus" size={26} />
            </Link>
          </>
        }
        large={<>Closet {items && items.length > 0 && <small>{items.length} pieces</small>}</>}
      />
      <div className="page">
        {items && items.length > 0 && (
          <>
            <div className="search">
              <Icon name="search" size={18} />
              <input
                className="input"
                type="search"
                placeholder="Search brand, notes, type"
                value={f.query}
                onChange={(e) => set({ query: e.target.value })}
                enterKeyHint="search"
              />
            </div>
            <div className="chips scroll" style={{ marginBottom: 10 }}>
              <Chip on={!f.category} onClick={() => set({ category: null })}>
                All
              </Chip>
              {categories.map((c) => (
                <Chip
                  key={c.id}
                  on={f.category === c.id}
                  onClick={() => set({ category: f.category === c.id ? null : c.id })}
                >
                  {c.name}
                  <span style={{ opacity: 0.55, fontSize: 13 }}>{counts.get(c.id) ?? 0}</span>
                </Chip>
              ))}
            </div>
            {nFilters > 0 && (
              <div className="chips scroll" style={{ marginBottom: 12 }}>
                {f.favorites && (
                  <Chip on onClick={() => set({ favorites: false })}>
                    Favorites <Icon name="x" size={14} />
                  </Chip>
                )}
                {f.colors.map((c) => (
                  <Chip key={c} on onClick={() => set({ colors: f.colors.filter((x) => x !== c) })}>
                    <ColorDot id={c} /> {colorName(c)} <Icon name="x" size={14} />
                  </Chip>
                ))}
                {f.formality.map((x) => (
                  <Chip key={x} on onClick={() => set({ formality: f.formality.filter((y) => y !== x) })}>
                    {FORMALITY_LABEL[x]} <Icon name="x" size={14} />
                  </Chip>
                ))}
                {f.seasons.map((x) => (
                  <Chip key={x} on onClick={() => set({ seasons: f.seasons.filter((y) => y !== x) })}>
                    {x} <Icon name="x" size={14} />
                  </Chip>
                ))}
              </div>
            )}
          </>
        )}

        {!items ? (
          <GridSkeleton />
        ) : items.length === 0 ? (
          <EmptyState
            icon="hanger"
            title="Your closet is empty"
            action={
              <Link to="/closet/add" className="btn">
                <Icon name="camera" /> Add your first piece
              </Link>
            }
          >
            Snap a photo of a piece, pick its category and color, and you're done. It takes about five seconds.
          </EmptyState>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="search"
            title="No matches"
            action={
              <button
                className="btn secondary"
                onClick={() => setF({ ...defaultFilters, groupBy: f.groupBy, sort: f.sort })}
              >
                Clear filters
              </button>
            }
          >
            Nothing in your closet matches these filters.
          </EmptyState>
        ) : (
          <ItemGrid groups={groups} />
        )}
      </div>
      <FilterSheet open={sheet} onClose={() => setSheet(false)} f={f} set={set} />
    </>
  )
}
