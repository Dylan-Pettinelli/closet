import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Chip, EmptyState, Header, Segmented } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { OutfitCard } from '../../components/OutfitCard'
import { useItemMap, useItems, useOutfits, useSettings } from '../../db/hooks'
import { useStickyState } from '../../lib/store'

type Kind = 'all' | 'outfits' | 'looks'

export function OutfitsPage() {
  const outfits = useOutfits()
  const items = useItems()
  const itemMap = useItemMap(items)
  const { tags } = useSettings()
  const [kind, setKind] = useStickyState<Kind>('outfits-kind', 'all')
  const [tag, setTag] = useStickyState<string | null>('outfits-tag', null)
  const [fav, setFav] = useStickyState('outfits-fav', false)
  const [query, setQuery] = useStickyState('outfits-q', '')

  const usedTags = useMemo(() => {
    const s = new Set((outfits ?? []).flatMap((o) => o.tags))
    return [...tags.filter((t) => s.has(t)), ...[...s].filter((t) => !tags.includes(t))]
  }, [outfits, tags])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (outfits ?? []).filter(
      (o) =>
        (kind === 'all' || (kind === 'looks') === !!o.photo) &&
        (!tag || o.tags.includes(tag)) &&
        (!fav || o.favorite) &&
        (!q || o.name.toLowerCase().includes(q)),
    )
  }, [outfits, kind, tag, fav, query])

  return (
    <>
      <Header
        large="Outfits"
        right={
          <>
            <Link to="/looks/new" className="icon-btn" aria-label="Save a look">
              <Icon name="camera" />
            </Link>
            <Link to="/build" className="icon-btn" aria-label="New outfit">
              <Icon name="plus" size={26} />
            </Link>
          </>
        }
      />
      <div className="page">
        {outfits && outfits.length > 0 && (
          <>
            <Segmented<Kind>
              value={kind}
              onChange={setKind}
              options={[
                { value: 'all', label: 'All' },
                { value: 'outfits', label: 'Outfits' },
                { value: 'looks', label: 'Saved looks' },
              ]}
            />
            {outfits.length > 6 && (
              <div className="search">
                <Icon name="search" size={18} />
                <input
                  className="input"
                  type="search"
                  placeholder="Search outfits"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            )}
            <div className="chips scroll" style={{ marginBottom: 14 }}>
              <Chip on={fav} onClick={() => setFav(!fav)}>
                <Icon name="heart" size={15} fill={fav} /> Favorites
              </Chip>
              {usedTags.map((t) => (
                <Chip key={t} on={tag === t} onClick={() => setTag(tag === t ? null : t)}>
                  {t}
                </Chip>
              ))}
            </div>
          </>
        )}

        {!outfits ? (
          <div className="grid2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton" style={{ aspectRatio: '4 / 5.6' }} />
            ))}
          </div>
        ) : outfits.length === 0 ? (
          <EmptyState
            icon="outfits"
            title="No outfits yet"
            action={
              <div className="stack" style={{ marginTop: 10 }}>
                <Link to="/build" className="btn">
                  <Icon name="build" /> Build an outfit
                </Link>
                <Link to="/looks/new" className="btn secondary">
                  <Icon name="camera" /> Save a look
                </Link>
              </div>
            }
          >
            Mix pieces from your closet, or save a photo of a look you wore or liked.
          </EmptyState>
        ) : shown.length === 0 ? (
          <EmptyState icon="search" title="No matches">
            No outfits match these filters.
          </EmptyState>
        ) : (
          <div className="grid2">
            {shown.map((o) => (
              <OutfitCard key={o.id} outfit={o} itemMap={itemMap} />
            ))}
          </div>
        )}
      </div>
    </>
  )
}
