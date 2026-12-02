import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useVirtualizer, useWindowVirtualizer, type Virtualizer } from '@tanstack/react-virtual'
import type { Item } from '../db/types'
import type { Group } from '../features/closet/filters'
import { BlobImg } from './ui'
import { Icon } from './Icon'
import { cx } from '../lib/util'

const COLS = 3
const GAP = 4
const HEADER_H = 46

type Row = { kind: 'header'; label: string; count: number; first: boolean } | { kind: 'items'; items: Item[] }

interface GridProps {
  groups: Group[]
  /** When set, tiles are buttons (picker mode) instead of links. */
  onPick?: (item: Item) => void
  selected?: Set<string>
  /** Render inside a scrolling Sheet instead of the window. */
  inSheet?: boolean
}

/**
 * Virtualized 3-column thumbnail grid. Only visible rows are in the DOM,
 * so 300+ items stay smooth on a phone.
 */
export function ItemGrid(props: GridProps) {
  return props.inSheet ? <SheetGrid {...props} /> : <WindowGrid {...props} />
}

function useLayout(groups: Group[]) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [offset, setOffset] = useState(0)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      setWidth(el.clientWidth)
      const scroller = el.closest('.sheet')
      const top = scroller
        ? el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop
        : el.getBoundingClientRect().top + window.scrollY
      setOffset(Math.round(top))
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  })

  const rows = useMemo(() => {
    const out: Row[] = []
    groups.forEach((g, gi) => {
      if (g.label) out.push({ kind: 'header', label: g.label, count: g.items.length, first: gi === 0 })
      for (let i = 0; i < g.items.length; i += COLS) out.push({ kind: 'items', items: g.items.slice(i, i + COLS) })
    })
    return out
  }, [groups])

  const cell = width ? (width - GAP * (COLS - 1)) / COLS : 120
  const sizeOf = (i: number) => {
    const r = rows[i]
    return r.kind === 'header' ? (r.first ? HEADER_H - 14 : HEADER_H) : cell + GAP
  }
  return { ref, offset, rows, cell, sizeOf }
}

/** Last scroll position per history entry, so going back renders the right rows on the first frame. */
const scrollMemo = new Map<string, number>()

function WindowGrid(p: GridProps) {
  const L = useLayout(p.groups)
  const { key } = useLocation()
  const v = useWindowVirtualizer({
    count: L.rows.length,
    estimateSize: L.sizeOf,
    overscan: 4,
    scrollMargin: L.offset,
    initialOffset: () => scrollMemo.get(key) ?? window.scrollY,
  })
  // Layout effect so the listener is gone before the next page resets the scroll.
  useLayoutEffect(() => {
    const save = () => scrollMemo.set(key, window.scrollY)
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [key])
  useLayoutEffect(() => v.measure(), [L.cell, L.rows, v])
  return <Body {...p} layout={L} v={v} />
}

function SheetGrid(p: GridProps) {
  const L = useLayout(p.groups)
  const v = useVirtualizer({
    count: L.rows.length,
    estimateSize: L.sizeOf,
    overscan: 4,
    scrollMargin: L.offset,
    getScrollElement: () => L.ref.current?.closest('.sheet') ?? null,
  })
  useLayoutEffect(() => v.measure(), [L.cell, L.rows, v])
  return <Body {...p} layout={L} v={v} />
}

function Body({
  onPick,
  selected,
  layout,
  v,
}: GridProps & {
  layout: ReturnType<typeof useLayout>
  v: Virtualizer<Window, Element> | Virtualizer<Element, Element>
}) {
  const { ref, rows, offset } = layout
  return (
    <div ref={ref} style={{ height: v.getTotalSize(), position: 'relative' }}>
      {v.getVirtualItems().map((vi) => {
        const r = rows[vi.index]
        if (!r) return null
        return (
          <div
            key={vi.key}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: vi.size,
              transform: `translateY(${vi.start - offset}px)`,
            }}
          >
            {r.kind === 'header' ? (
              <div className="group-header" style={{ height: '100%' }}>
                {r.label} <span>{r.count}</span>
              </div>
            ) : (
              <div className="grid3" style={{ gap: GAP }}>
                {r.items.map((it) =>
                  onPick ? (
                    <button
                      key={it.id}
                      className={cx('tile', selected?.has(it.id) && 'selected')}
                      onClick={() => onPick(it)}
                    >
                      <BlobImg blob={it.thumbnail} cacheKey={`item:${it.id}:t`} />
                      {selected?.has(it.id) && (
                        <span className="check">
                          <Icon name="check" size={28} strokeWidth={2.6} />
                        </span>
                      )}
                    </button>
                  ) : (
                    <Link key={it.id} to={`/item/${it.id}`} className="tile">
                      <BlobImg blob={it.thumbnail} cacheKey={`item:${it.id}:t`} />
                      {it.favorite && (
                        <span className="badge">
                          <Icon name="heart" size={16} fill />
                        </span>
                      )}
                    </Link>
                  ),
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
