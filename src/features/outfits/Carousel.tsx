import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BlobImg } from '../../components/ui'
import { Icon } from '../../components/Icon'
import type { Item } from '../../db/types'
import { cx } from '../../lib/util'

const GAP = 10

/**
 * One horizontal, snap-scrolling row of the outfit builder.
 * The centred slide is the selection. Locked rows don't scroll.
 */
export function CarouselRow({
  label,
  items,
  value,
  onChange,
  locked,
  onToggleLock,
  optional,
  w,
  h,
}: {
  label: string
  items: Item[]
  value: string | null
  onChange: (id: string | null) => void
  locked: boolean
  onToggleLock: () => void
  /** Optional rows start with a "None" slide. */
  optional?: boolean
  w: number
  h: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const slides: (Item | null)[] = optional ? [null, ...items] : items
  const indexOf = (id: string | null) =>
    Math.max(
      0,
      slides.findIndex((s) => (s?.id ?? null) === id),
    )
  const [current, setCurrent] = useState(() => indexOf(value))
  const mounted = useRef(false)
  /** Index we're animating to; scroll events are ignored until we get there. */
  const target = useRef<number | null>(null)
  const targetTimer = useRef<number | undefined>(undefined)
  const step = w + GAP

  const scrollToIndex = (idx: number, smooth: boolean) => {
    const el = ref.current
    if (!el) return
    target.current = idx
    window.clearTimeout(targetTimer.current)
    targetTimer.current = window.setTimeout(() => (target.current = null), 800)
    el.scrollTo({ left: idx * step, behavior: smooth ? 'smooth' : 'instant' })
  }

  // Scroll to the selected slide on mount (instantly) and when it changes from outside (smoothly).
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const idx = indexOf(value)
    if (idx !== Math.round(el.scrollLeft / step)) scrollToIndex(idx, mounted.current)
    setCurrent(idx)
    mounted.current = true
  }, [value, items.length, step]) // eslint-disable-line react-hooks/exhaustive-deps

  // Required rows default to their first piece; a deleted selection falls back to the first slide.
  useEffect(() => {
    if (!slides.some((s) => (s?.id ?? null) === value)) onChange(slides[0]?.id ?? null)
  }, [items, value]) // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = () => {
    const el = ref.current
    if (!el || locked) return
    const idx = Math.min(slides.length - 1, Math.max(0, Math.round(el.scrollLeft / step)))
    if (target.current !== null) {
      if (idx === target.current) target.current = null
      return
    }
    if (idx !== current) {
      setCurrent(idx)
      const id = slides[idx]?.id ?? null
      if (id !== value) onChange(id)
    }
  }

  const empty = items.length === 0

  return (
    <div className={cx('brow', empty && !optional && 'empty-row')}>
      <div className="brow-head">
        <span>{label}</span>
        {!empty && (
          <button
            className={cx('icon-btn', locked && 'locked')}
            onClick={onToggleLock}
            aria-pressed={locked}
            aria-label={locked ? `Unlock ${label}` : `Lock ${label}`}
          >
            <Icon name={locked ? 'lock' : 'unlock'} size={18} />
          </button>
        )}
      </div>
      <div
        ref={ref}
        className={cx('carousel', locked && 'locked')}
        style={{ ['--w' as string]: `${w}px`, ['--h' as string]: `${h}px`, ['--gap' as string]: `${GAP}px` }}
        onScroll={onScroll}
      >
        {slides.map((s, i) =>
          s ? (
            <button
              key={s.id}
              className={cx('slide', i === current && 'current')}
              onClick={() => !locked && ref.current?.scrollTo({ left: i * step, behavior: 'smooth' })}
              aria-label={s.subcategory ?? label}
            >
              <BlobImg blob={s.thumbnail} cacheKey={`item:${s.id}:t`} />
            </button>
          ) : (
            <button
              key="none"
              className={cx('slide none', i === current && 'current')}
              onClick={() => !locked && ref.current?.scrollTo({ left: 0, behavior: 'smooth' })}
            >
              None
            </button>
          ),
        )}
        {empty && (
          <Link to="/closet/add" className="slide add" style={{ opacity: 1, transform: 'none' }}>
            <span className="stack" style={{ alignItems: 'center', gap: 4, fontSize: 13 }}>
              <Icon name="plus" />
              Add {label.toLowerCase()}
            </span>
          </Link>
        )}
      </div>
    </div>
  )
}
