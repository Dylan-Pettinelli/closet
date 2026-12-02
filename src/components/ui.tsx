import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Icon, type IconName } from './Icon'
import { blobUrl } from '../lib/blobUrl'
import { COLOR_BY_ID } from '../lib/colors'
import { cx } from '../lib/util'

export function Header({
  title,
  large,
  back,
  left,
  right,
  children,
}: {
  title?: ReactNode
  /** iOS-style large title under the bar (tab roots). */
  large?: ReactNode
  back?: boolean | string
  left?: ReactNode
  right?: ReactNode
  children?: ReactNode
}) {
  const navigate = useNavigate()
  const goBack = () => {
    if (typeof back === 'string') navigate(back)
    else if (window.history.state?.idx > 0) navigate(-1)
    else navigate('/')
  }
  return (
    <header className="header">
      <div className="header-bar">
        <div className="left">
          {back ? (
            <button className="text-btn" onClick={goBack} aria-label="Back">
              <Icon name="back" />
            </button>
          ) : (
            left
          )}
        </div>
        <div className="title">{title}</div>
        <div className="right">{right}</div>
      </div>
      {large && <h1 className="large-title">{large}</h1>}
      {children}
    </header>
  )
}

export function Chip({
  on,
  onClick,
  children,
  big,
}: {
  on?: boolean
  onClick?: () => void
  children: ReactNode
  big?: boolean
}) {
  return (
    <button type="button" className={cx('chip', on && 'on', big && 'big')} onClick={onClick} aria-pressed={on}>
      {children}
    </button>
  )
}

export function ColorDot({ id, size = 12 }: { id: string; size?: number }) {
  const c = COLOR_BY_ID.get(id)
  return (
    <span
      className="color-dot"
      style={{ background: c?.swatch ?? '#ccc', width: size, height: size }}
      title={c?.name}
    />
  )
}

/** Image from a stored blob, with a cached object URL and a fade-in. */
/** Image URLs that have already been shown once; they skip the fade-in when they reappear. */
const shownUrls = new Set<string>()

export function BlobImg({ blob, cacheKey, alt = '' }: { blob?: Blob; cacheKey: string; alt?: string }) {
  const src = blob ? blobUrl(cacheKey, blob) : undefined
  const [loaded, setLoaded] = useState(() => !!src && shownUrls.has(src))
  if (!blob || !src) return null
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={cx('img-fade', loaded && 'loaded')}
      onLoad={() => {
        shownUrls.add(src)
        setLoaded(true)
      }}
    />
  )
}

export function Sheet({
  open,
  onClose,
  title,
  action,
  children,
}: {
  open: boolean
  onClose: () => void
  title?: ReactNode
  action?: ReactNode
  children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="sheet-head">
          <button className="text-btn" onClick={onClose}>
            Close
          </button>
          <div className="title">{title}</div>
          <div>{action}</div>
        </div>
        {children}
      </div>
    </>,
    document.body,
  )
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: IconName
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty">
      <div className="icon">
        <Icon name={icon} size={30} />
      </div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="center">
      <div className="stack" style={{ alignItems: 'center' }}>
        <div className="spinner" />
        {label && <span className="muted small">{label}</span>}
      </div>
    </div>
  )
}

export function GridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton" style={{ aspectRatio: '1' }} />
      ))}
    </div>
  )
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={cx('toggle', on && 'on')}
      onClick={() => onChange(!on)}
    />
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="segmented" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          className={cx(o.value === value && 'on')}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
