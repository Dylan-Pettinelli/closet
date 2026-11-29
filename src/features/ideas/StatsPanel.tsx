import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BlobImg, EmptyState, Segmented } from '../../components/ui'
import { useCategories, useItems, useOutfits } from '../../db/hooks'
import type { Item } from '../../db/types'
import { money, relativeDays } from '../../lib/util'

const label = (it: Item, nameOf: (id: string) => string) =>
  [it.subcategory ? it.subcategory[0].toUpperCase() + it.subcategory.slice(1) : nameOf(it.category), it.brand]
    .filter(Boolean)
    .join(' · ')

function ItemRow({ it, right, sub }: { it: Item; right: string; sub: string }) {
  const { nameOf } = useCategories()
  return (
    <Link to={`/item/${it.id}`} className="row">
      <div className="mini-thumb">
        <BlobImg blob={it.thumbnail} cacheKey={`item:${it.id}:t`} />
      </div>
      <div className="grow">
        <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label(it, nameOf)}</div>
        <div className="sub">{sub}</div>
      </div>
      <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{right}</span>
    </Link>
  )
}

export function StatsPanel() {
  const items = useItems()
  const outfits = useOutfits()
  const { categories } = useCategories()
  const [cpwView, setCpwView] = useState<'best' | 'worst'>('best')

  const s = useMemo(() => {
    const list = items ?? []
    const byWear = [...list].sort((a, b) => b.wearCount - a.wearCount || (b.lastWorn ?? 0) - (a.lastWorn ?? 0))
    const least = [...list].sort((a, b) => a.wearCount - b.wearCount || a.createdAt - b.createdAt)
    const priced = list.filter((i) => i.price != null && i.price > 0)
    const cpw = (i: Item) => i.price! / Math.max(1, i.wearCount)
    const byCpw = [...priced].sort((a, b) => cpw(a) - cpw(b))
    const value = priced.reduce((sum, i) => sum + i.price!, 0)
    const wears = (outfits ?? []).reduce((n, o) => n + o.wornDates.length, 0)
    const perCat = categories.map((c) => ({
      name: c.name,
      count: list.filter((i) => i.category === c.id).length,
      wears: list.filter((i) => i.category === c.id).reduce((n, i) => n + i.wearCount, 0),
    }))
    return { byWear, least, byCpw, cpw, value, wears, priced, perCat, total: list.length }
  }, [items, outfits, categories])

  if (!items) return null
  if (items.length === 0)
    return (
      <EmptyState icon="chart" title="No stats yet">
        Add pieces and log what you wear with “Wore this today” to see your most and least worn items.
      </EmptyState>
    )

  const maxCat = Math.max(1, ...s.perCat.map((c) => c.count))
  const cpwList = cpwView === 'best' ? s.byCpw : [...s.byCpw].reverse()

  return (
    <>
      <div className="stat-row">
        <div className="stat">
          <b>{s.total}</b>
          <span>pieces</span>
        </div>
        <div className="stat">
          <b>{outfits?.length ?? 0}</b>
          <span>outfits</span>
        </div>
        <div className="stat">
          <b>{s.wears}</b>
          <span>days logged</span>
        </div>
      </div>

      <h3 className="section-title">Closet mix</h3>
      <div className="list" style={{ padding: '6px 0' }}>
        {s.perCat.map((c) => (
          <div key={c.name} className="row" style={{ minHeight: 36, padding: '4px 16px' }}>
            <span style={{ width: 92, flex: 'none' }}>{c.name}</span>
            <div style={{ flex: 1, height: 8, borderRadius: 4, background: 'var(--surface-2)' }}>
              <div
                style={{
                  width: `${(c.count / maxCat) * 100}%`,
                  height: '100%',
                  borderRadius: 4,
                  background: 'var(--accent)',
                }}
              />
            </div>
            <span className="muted small" style={{ width: 28, textAlign: 'right' }}>
              {c.count}
            </span>
          </div>
        ))}
      </div>

      <h3 className="section-title">Most worn</h3>
      <div className="list">
        {s.byWear.slice(0, 5).map((it) => (
          <ItemRow
            key={it.id}
            it={it}
            right={`${it.wearCount}×`}
            sub={`Last worn ${relativeDays(it.lastWorn).toLowerCase()}`}
          />
        ))}
      </div>

      <h3 className="section-title">Least worn</h3>
      <div className="list">
        {s.least.slice(0, 5).map((it) => (
          <ItemRow
            key={it.id}
            it={it}
            right={`${it.wearCount}×`}
            sub={`Added ${new Date(it.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}
          />
        ))}
      </div>

      <h3 className="section-title">
        Cost per wear
        {s.value > 0 && <span className="muted small">{money(s.value)} total</span>}
      </h3>
      {s.priced.length === 0 ? (
        <p className="muted">Add a price to items (Edit → More details) to see what each wear costs you.</p>
      ) : (
        <>
          <Segmented
            value={cpwView}
            onChange={setCpwView}
            options={[
              { value: 'best', label: 'Best value' },
              { value: 'worst', label: 'Needs wearing' },
            ]}
          />
          <div className="list">
            {cpwList.slice(0, 8).map((it) => (
              <ItemRow
                key={it.id}
                it={it}
                right={money(s.cpw(it))}
                sub={`${money(it.price!)} · worn ${it.wearCount}×`}
              />
            ))}
          </div>
        </>
      )}
    </>
  )
}
