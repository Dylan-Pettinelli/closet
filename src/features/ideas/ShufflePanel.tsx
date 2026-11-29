import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BlobImg, Chip, EmptyState } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useSettings } from '../../db/hooks'
import {
  FORMALITIES,
  FORMALITY_LABEL,
  ROLE_LABEL,
  SEASONS,
  type CategoryRole,
  type Formality,
  type Season,
} from '../../db/types'
import { accentColors, effectiveFormality, seasonOf, shuffle, type Suggestion } from '../../ideas/engine'
import { rules } from '../../ideas/rules.config'
import { colorName } from '../../lib/colors'
import { useStickyState } from '../../lib/store'
import { cx } from '../../lib/util'
import { SLOT_ORDER } from '../outfits/outfitUtils'
import { SaveSuggestionSheet, useOpenInBuilder, useRuleItems, type IdeaItem } from './shared'

interface ShuffleState {
  formality: Formality | null
  season: Season | null
  tag: string | null
  locked: Partial<Record<CategoryRole, string>>
  ids: string[] | null
  reason?: string
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

function why(pieces: IdeaItem[]) {
  const accents = accentColors(pieces, rules)
  const fs = [
    ...new Set(pieces.filter((p) => p.role !== 'accessory').map((p) => FORMALITY_LABEL[effectiveFormality(p)])),
  ]
  const color = accents.length ? `Neutrals + ${accents.map(colorName).join(' & ').toLowerCase()}` : 'All neutrals'
  return `${fs.join(' / ')} · ${color}`
}

export function ShufflePanel() {
  const items = useRuleItems()
  const { tags } = useSettings()
  const openInBuilder = useOpenInBuilder()
  const [st, setSt] = useStickyState<ShuffleState>('shuffle', {
    formality: null,
    season: null,
    tag: null,
    locked: {},
    ids: null,
  })
  const [saving, setSaving] = useState<Suggestion | null>(null)
  const [spin, setSpin] = useState(0)

  const byId = useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items])
  const current: Suggestion | null = useMemo(() => {
    if (!st.ids) return null
    const pieces: Suggestion['pieces'] = {}
    for (const id of st.ids) {
      const it = byId.get(id)
      if (it) pieces[it.role] = it
    }
    return { pieces, ids: st.ids.filter((id) => byId.has(id)), score: 0 }
  }, [st.ids, byId])

  if (!items) return null
  if (items.length === 0)
    return (
      <EmptyState
        icon="shuffle"
        title="Nothing to shuffle yet"
        action={
          <Link to="/closet/add" className="btn">
            Add pieces
          </Link>
        }
      >
        Add some tops, bottoms and shoes and Shuffle will start mixing them for you.
      </EmptyState>
    )

  const run = (patch: Partial<ShuffleState> = {}) => {
    const next = { ...st, ...patch }
    // Drop locks for pieces that no longer exist.
    const locked = Object.fromEntries(Object.entries(next.locked).filter(([, id]) => id && byId.has(id)))
    const r = shuffle(items, {
      locked,
      formality: next.formality ?? undefined,
      season: next.season ?? undefined,
      tag: next.tag ?? undefined,
    })
    setSt({ ...next, locked, ids: r.ok ? r.suggestion.ids : null, reason: r.ok ? undefined : r.reason })
    setSpin((x) => x + 1)
  }

  const toggleLock = (role: CategoryRole, id: string) =>
    setSt((s) => {
      const locked = { ...s.locked }
      if (locked[role] === id) delete locked[role]
      else locked[role] = id
      return { ...s, locked }
    })

  const pieces = current ? (SLOT_ORDER.map((r) => current.pieces[r]).filter(Boolean) as IdeaItem[]) : []
  const now = seasonOf()

  return (
    <>
      <div className="chips scroll" style={{ marginBottom: 8 }}>
        <Chip on={!st.formality} onClick={() => run({ formality: null })}>
          Any formality
        </Chip>
        {FORMALITIES.map((f) => (
          <Chip key={f} on={st.formality === f} onClick={() => run({ formality: st.formality === f ? null : f })}>
            {FORMALITY_LABEL[f]}
          </Chip>
        ))}
      </div>
      <div className="chips scroll" style={{ marginBottom: 8 }}>
        <Chip on={!st.season} onClick={() => run({ season: null })}>
          Any season
        </Chip>
        {SEASONS.map((s) => (
          <Chip key={s} on={st.season === s} onClick={() => run({ season: st.season === s ? null : s })}>
            {cap(s)}
            {s === now && <span style={{ opacity: 0.55, fontSize: 12 }}>now</span>}
          </Chip>
        ))}
      </div>
      <div className="chips scroll" style={{ marginBottom: 14 }}>
        <Chip on={!st.tag} onClick={() => run({ tag: null })}>
          Any occasion
        </Chip>
        {tags.map((t) => (
          <Chip key={t} on={st.tag === t} onClick={() => run({ tag: st.tag === t ? null : t })}>
            {t}
          </Chip>
        ))}
      </div>

      {current && pieces.length > 0 ? (
        <div className="card" style={{ padding: 10 }} key={spin}>
          <div className="stack" style={{ gap: 6 }}>
            {pieces.map((p, i) => {
              const locked = st.locked[p.role] === p.id
              return (
                <div key={p.id} className="hstack" style={{ animation: `page-in .35s var(--ease) ${i * 50}ms both` }}>
                  <Link to={`/item/${p.id}`} className="tile" style={{ width: 92, flex: 'none' }}>
                    <BlobImg blob={p.thumbnail} cacheKey={`item:${p.id}:t`} />
                  </Link>
                  <div className="grow" style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{cap(p.subcategory ?? ROLE_LABEL[p.role])}</div>
                    <div className="muted small">
                      {[p.colors.map(colorName).join(', '), p.brand].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <button
                    className={cx('icon-btn', locked && 'filled')}
                    aria-pressed={locked}
                    aria-label={locked ? 'Unlock' : 'Lock'}
                    onClick={() => toggleLock(p.role, p.id)}
                  >
                    <Icon name={locked ? 'lock' : 'unlock'} size={20} />
                  </button>
                </div>
              )
            })}
          </div>
          <p className="muted small" style={{ marginTop: 10 }}>
            {why(pieces)}
          </p>
        </div>
      ) : st.reason ? (
        <EmptyState icon="shuffle" title="No outfit found">
          {st.reason}
        </EmptyState>
      ) : (
        <EmptyState icon="shuffle" title="Get a random outfit">
          Shuffle mixes pieces from your closet following your matching rules. Lock anything you want to keep.
        </EmptyState>
      )}

      <div className="sticky-actions">
        {current && (
          <button className="btn secondary" onClick={() => setSaving(current)} aria-label="Save">
            Save
          </button>
        )}
        <button className="btn block" onClick={() => run()}>
          <Icon name="shuffle" /> {current ? 'Shuffle again' : 'Shuffle'}
        </button>
        {current && (
          <button
            className="btn secondary"
            aria-label="Open in builder"
            onClick={() => openInBuilder(current, Object.keys(st.locked) as CategoryRole[])}
          >
            <Icon name="build" size={20} />
          </button>
        )}
      </div>

      <SaveSuggestionSheet suggestion={saving} onClose={() => setSaving(null)} defaultTags={st.tag ? [st.tag] : []} />
    </>
  )
}
