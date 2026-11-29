import { Link } from 'react-router-dom'
import { BlobImg } from '../../components/ui'
import { useCategories, useItemMap, useItems } from '../../db/hooks'
import type { Item } from '../../db/types'
import { orderPieces } from './outfitUtils'

/** Horizontal strip of small thumbnails. */
export function LinkedPieces({ ids, linkable }: { ids: string[]; linkable?: boolean }) {
  const items = useItems()
  const map = useItemMap(items)
  const { roleOf } = useCategories()
  const list = orderPieces(
    ids.map((id) => map.get(id)).filter((x): x is Item => !!x),
    roleOf,
  )
  if (!list.length) return null
  return (
    <div className="chips scroll" style={{ gap: 6 }}>
      {list.map((it) =>
        linkable ? (
          <Link key={it.id} to={`/item/${it.id}`} className="mini-thumb" style={{ width: 64, height: 64 }}>
            <BlobImg blob={it.thumbnail} cacheKey={`item:${it.id}:t`} />
          </Link>
        ) : (
          <div key={it.id} className="mini-thumb" style={{ width: 64, height: 64 }}>
            <BlobImg blob={it.thumbnail} cacheKey={`item:${it.id}:t`} />
          </div>
        ),
      )}
    </div>
  )
}
