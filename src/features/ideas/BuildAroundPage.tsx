import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { BlobImg, EmptyState, Header, Spinner } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { buildAround, seasonOf, type Suggestion } from '../../ideas/engine'
import { SaveSuggestionSheet, SuggestionStrip, useOpenInBuilder, useRuleItems } from './shared'

export function BuildAroundPage() {
  const { id } = useParams()
  const items = useRuleItems()
  const openInBuilder = useOpenInBuilder()
  const [round, setRound] = useState(0)
  const [inSeason, setInSeason] = useState(false)
  const [saving, setSaving] = useState<Suggestion | null>(null)
  const anchor = items?.find((i) => i.id === id)

  const list = useMemo(
    () => (items && id ? buildAround(items, id, 5, { season: inSeason ? seasonOf() : undefined }) : []),
    // `round` re-rolls the suggestions.
    [items, id, round, inSeason], // eslint-disable-line react-hooks/exhaustive-deps
  )

  if (!items) return <Spinner />
  if (!anchor)
    return (
      <>
        <Header back="/ideas" title="Build around" />
        <EmptyState icon="hanger" title="Item not found" />
      </>
    )

  const title = anchor.subcategory ? anchor.subcategory[0].toUpperCase() + anchor.subcategory.slice(1) : 'This piece'

  return (
    <>
      <Header back title="Build around" />
      <div className="page">
        <div className="hstack" style={{ marginTop: 4 }}>
          <div className="mini-thumb" style={{ width: 64, height: 64 }}>
            <BlobImg blob={anchor.thumbnail} cacheKey={`item:${anchor.id}:t`} />
          </div>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: 20 }}>{title}</h2>
            <p className="muted small">{list.length ? `${list.length} ideas using this piece` : 'No ideas yet'}</p>
          </div>
        </div>

        <div className="chips" style={{ marginTop: 12 }}>
          <button className={`chip${inSeason ? ' on' : ''}`} onClick={() => setInSeason(!inSeason)}>
            In season ({seasonOf()})
          </button>
        </div>

        {list.length === 0 ? (
          <EmptyState icon="sparkle" title="No matches">
            Nothing in your closet pairs with this under the current rules. Add more tops, bottoms or shoes, or loosen
            the rules in rules.config.ts.
          </EmptyState>
        ) : (
          <div className="stack" style={{ marginTop: 14, gap: 14 }}>
            {list.map((s, i) => (
              <div
                key={s.ids.join('|')}
                className="card"
                style={{ padding: 8, animation: `page-in .3s var(--ease) ${i * 40}ms both` }}
              >
                <SuggestionStrip s={s} highlight={anchor.id} />
                <div className="hstack" style={{ marginTop: 8, gap: 8 }}>
                  <button className="btn small secondary" style={{ flex: 1 }} onClick={() => setSaving(s)}>
                    Save
                  </button>
                  <button
                    className="btn small secondary"
                    style={{ flex: 1 }}
                    onClick={() => openInBuilder(s, [anchor.role])}
                  >
                    <Icon name="build" size={18} /> Tweak
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <button className="btn block" style={{ marginTop: 18 }} onClick={() => setRound((r) => r + 1)}>
          <Icon name="shuffle" /> More ideas
        </button>
      </div>
      <SaveSuggestionSheet suggestion={saving} onClose={() => setSaving(null)} />
    </>
  )
}
