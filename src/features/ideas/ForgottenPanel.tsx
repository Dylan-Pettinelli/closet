import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BlobImg, EmptyState } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { buildAround, forgotten, type Suggestion } from '../../ideas/engine'
import { rules } from '../../ideas/rules.config'
import { relativeDays } from '../../lib/util'
import { SaveSuggestionSheet, SuggestionStrip, useRuleItems, type IdeaItem } from './shared'

const PAGE = 15

export function ForgottenPanel() {
  const items = useRuleItems()
  const [limit, setLimit] = useState(PAGE)
  const [saving, setSaving] = useState<Suggestion | null>(null)

  const list = useMemo(() => forgotten(items ?? [], Date.now(), rules.forgottenDays), [items])
  // One suggested outfit per forgotten piece (computed for the visible page only).
  const ideas = useMemo(() => {
    const m = new Map<string, Suggestion | undefined>()
    if (!items) return m
    for (const it of list.slice(0, limit)) m.set(it.id, buildAround(items, it.id, 1, { attempts: 200 })[0])
    return m
  }, [items, list, limit])

  if (!items) return null
  if (list.length === 0)
    return (
      <EmptyState icon="check" title="Nothing forgotten">
        Every piece has been worn in the last {rules.forgottenDays} days. Nice rotation!
      </EmptyState>
    )

  return (
    <>
      <p className="muted small" style={{ marginBottom: 12 }}>
        {list.length} {list.length === 1 ? 'piece hasn’t' : 'pieces haven’t'} been worn in {rules.forgottenDays}+ days.
        Here's a way to wear each.
      </p>
      <div className="stack" style={{ gap: 14 }}>
        {list.slice(0, limit).map((it: IdeaItem) => {
          const s = ideas.get(it.id)
          return (
            <div key={it.id} className="card" style={{ padding: 10 }}>
              <Link to={`/item/${it.id}`} className="hstack">
                <div className="mini-thumb">
                  <BlobImg blob={it.thumbnail} cacheKey={`item:${it.id}:t`} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>
                    {it.subcategory ? it.subcategory[0].toUpperCase() + it.subcategory.slice(1) : 'Item'}
                    {it.brand && <span className="muted"> · {it.brand}</span>}
                  </div>
                  <div className="muted small">
                    {it.lastWorn ? `Last worn ${relativeDays(it.lastWorn).toLowerCase()}` : 'Never worn'}
                  </div>
                </div>
                <Icon name="chevron" size={18} />
              </Link>
              {s ? (
                <>
                  <div style={{ marginTop: 10 }}>
                    <SuggestionStrip s={s} highlight={it.id} />
                  </div>
                  <div className="hstack" style={{ marginTop: 8, gap: 8 }}>
                    <button className="btn small secondary" style={{ flex: 1 }} onClick={() => setSaving(s)}>
                      Save outfit
                    </button>
                    <Link to={`/ideas/around/${it.id}`} className="btn small secondary" style={{ flex: 1 }}>
                      More ideas
                    </Link>
                  </div>
                </>
              ) : (
                <p className="muted small" style={{ marginTop: 8 }}>
                  No matching outfit under the current rules.
                </p>
              )}
            </div>
          )
        })}
      </div>
      {list.length > limit && (
        <button className="btn secondary block" style={{ marginTop: 14 }} onClick={() => setLimit((l) => l + PAGE)}>
          Show more ({list.length - limit})
        </button>
      )}
      <SaveSuggestionSheet suggestion={saving} onClose={() => setSaving(null)} />
    </>
  )
}
