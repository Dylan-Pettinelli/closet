import { Link } from 'react-router-dom'
import type { Item, Outfit } from '../db/types'
import { BlobImg } from './ui'
import { Icon } from './Icon'
import { cx, plural } from '../lib/util'

/** 2×2-ish collage of an outfit's item thumbnails. */
export function FlatLay({ items, max = 5 }: { items: Item[]; max?: number }) {
  const shown = items.slice(0, max)
  return (
    <div className={cx('flatlay', `n${shown.length}`)}>
      {shown.map((it) => (
        <div className="piece" key={it.id}>
          <BlobImg blob={it.thumbnail} cacheKey={`item:${it.id}:t`} />
        </div>
      ))}
    </div>
  )
}

export function OutfitCard({ outfit, itemMap }: { outfit: Outfit; itemMap: Map<string, Item> }) {
  const items = outfit.itemIds.map((id) => itemMap.get(id)).filter((x): x is Item => !!x)
  const worn = outfit.wornDates.length
  return (
    <Link to={`/outfit/${outfit.id}`} className="card">
      {outfit.photoThumb ? (
        <div className="cover">
          <BlobImg blob={outfit.photoThumb} cacheKey={`outfit:${outfit.id}:t`} />
        </div>
      ) : items.length ? (
        <FlatLay items={items} />
      ) : (
        <div className="cover" />
      )}
      <div className="meta">
        <div className="name hstack" style={{ gap: 4 }}>
          {outfit.favorite && <Icon name="heart" size={13} fill />}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{outfit.name || 'Untitled'}</span>
        </div>
        <div className="sub">
          {worn ? `Worn ${plural(worn, 'time')}` : outfit.tags.slice(0, 2).join(' · ') || plural(items.length, 'piece')}
        </div>
      </div>
    </Link>
  )
}
