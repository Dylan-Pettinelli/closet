import { useState } from 'react'
import { Chip, Toggle } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { COLORS } from '../../lib/colors'
import { cx } from '../../lib/util'
import { FORMALITIES, FORMALITY_LABEL, SEASONS, type Category, type Item } from '../../db/types'
import { effectiveFormality } from '../../ideas/engine'

export type ItemDraft = Pick<
  Item,
  'category' | 'subcategory' | 'colors' | 'brand' | 'formality' | 'seasons' | 'bold' | 'notes' | 'price'
>

export const emptyDraft = (category = ''): ItemDraft => ({ category, colors: [], seasons: [] })

export const draftValid = (d: ItemDraft) => !!d.category && d.colors.length > 0

function PriceInput({ value, onChange }: { value?: number; onChange: (v: number | undefined) => void }) {
  const [text, setText] = useState(value != null ? String(value) : '')
  return (
    <input
      id="price"
      className="input"
      inputMode="decimal"
      value={text}
      onChange={(e) => {
        const t = e.target.value.replace(/[^0-9.]/g, '')
        setText(t)
        const n = parseFloat(t)
        onChange(Number.isFinite(n) ? n : undefined)
      }}
      placeholder="Optional, used for cost per wear"
    />
  )
}

function toggle<T>(list: T[], v: T) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v]
}

export function ItemForm({
  draft,
  onChange,
  categories,
  brands,
  detailsOpen: detailsDefault = true,
}: {
  draft: ItemDraft
  onChange: (patch: Partial<ItemDraft>) => void
  categories: Category[]
  brands: string[]
  detailsOpen?: boolean
}) {
  const [detailsOpen, setDetailsOpen] = useState(detailsDefault)
  const cat = categories.find((c) => c.id === draft.category)
  const inferred = effectiveFormality({ subcategory: draft.subcategory })

  return (
    <div>
      <div className="field">
        <span className="label">Category</span>
        <div className="chips">
          {categories.map((c) => (
            <Chip
              key={c.id}
              big
              on={draft.category === c.id}
              onClick={() =>
                onChange({ category: c.id, subcategory: c.id === draft.category ? draft.subcategory : undefined })
              }
            >
              {c.name}
            </Chip>
          ))}
        </div>
      </div>

      {cat && cat.subcategories.length > 0 && (
        <div className="field">
          <span className="label">Type</span>
          <div className="chips">
            {cat.subcategories.map((s) => (
              <Chip
                key={s}
                on={draft.subcategory === s}
                onClick={() => onChange({ subcategory: draft.subcategory === s ? undefined : s })}
              >
                {s}
              </Chip>
            ))}
          </div>
        </div>
      )}

      <div className="field">
        <span className="label">Colors</span>
        <div className="swatches">
          {COLORS.map((c) => {
            const on = draft.colors.includes(c.id)
            return (
              <button
                type="button"
                key={c.id}
                className={cx('swatch', on && 'on')}
                onClick={() => onChange({ colors: toggle(draft.colors, c.id) })}
                aria-pressed={on}
              >
                <span className="dot" style={{ background: c.swatch }} />
                {c.name}
              </button>
            )
          })}
        </div>
      </div>

      {!detailsOpen ? (
        <button
          type="button"
          className="btn ghost block"
          style={{ marginTop: 16 }}
          onClick={() => setDetailsOpen(true)}
        >
          More details <span className="muted small">brand, formality, season…</span>
        </button>
      ) : (
        <>
          <div className="field">
            <label htmlFor="brand">Brand</label>
            <input
              id="brand"
              className="input"
              list="brand-list"
              autoCapitalize="words"
              autoComplete="off"
              value={draft.brand ?? ''}
              onChange={(e) => onChange({ brand: e.target.value || undefined })}
              placeholder="Optional"
            />
            <datalist id="brand-list">
              {brands.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </div>

          <div className="field">
            <span className="label">Formality</span>
            <div className="chips">
              {FORMALITIES.map((f) => (
                <Chip
                  key={f}
                  on={draft.formality === f}
                  onClick={() => onChange({ formality: draft.formality === f ? undefined : f })}
                >
                  {FORMALITY_LABEL[f]}
                </Chip>
              ))}
            </div>
            {!draft.formality && <p className="hint">Auto: {FORMALITY_LABEL[inferred]} (from type)</p>}
          </div>

          <div className="field">
            <span className="label">Seasons</span>
            <div className="chips">
              {SEASONS.map((s) => (
                <Chip
                  key={s}
                  on={draft.seasons.includes(s)}
                  onClick={() => onChange({ seasons: toggle(draft.seasons, s) })}
                >
                  {s[0].toUpperCase() + s.slice(1)}
                </Chip>
              ))}
            </div>
            {draft.seasons.length === 0 && <p className="hint">None selected = all seasons</p>}
          </div>

          <div className="field">
            <div className="list">
              <div className="row">
                <div className="grow">
                  Bold / patterned
                  <div className="sub">Shuffle uses at most one per outfit</div>
                </div>
                <Toggle
                  label="Bold or patterned"
                  on={!!draft.bold}
                  onChange={(v) => onChange({ bold: v || undefined })}
                />
              </div>
            </div>
          </div>

          <div className="field">
            <label htmlFor="price">Price</label>
            <PriceInput value={draft.price} onChange={(price) => onChange({ price })} />
          </div>

          <div className="field">
            <label htmlFor="notes">Notes</label>
            <textarea
              id="notes"
              className="input"
              value={draft.notes ?? ''}
              onChange={(e) => onChange({ notes: e.target.value || undefined })}
              placeholder="Fit, size, where it's from…"
            />
          </div>
        </>
      )}
      {!cat && categories.length === 0 && (
        <p className="hint">
          <Icon name="settings" size={14} /> Add a category in Settings first.
        </p>
      )}
    </div>
  )
}
