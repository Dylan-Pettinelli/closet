import { useState } from 'react'
import { Chip, Sheet } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useToast } from '../../components/Toast'
import { useItems, useSettings } from '../../db/hooks'
import { updateSettings } from '../../db/repo'
import { ROLES, ROLE_LABEL, type Category } from '../../db/types'
import { plural, uid } from '../../lib/util'

function AddInput({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => void }) {
  const [v, setV] = useState('')
  const submit = () => {
    const t = v.trim().toLowerCase()
    if (t) onAdd(t)
    setV('')
  }
  return (
    <form
      className="hstack"
      style={{ marginTop: 10 }}
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <input
        className="input"
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder={placeholder}
        enterKeyHint="done"
      />
      <button className="btn small secondary" type="submit" disabled={!v.trim()}>
        Add
      </button>
    </form>
  )
}

function CategorySheet({
  draft,
  setDraft,
  onClose,
  inUse,
}: {
  draft: Category | null
  setDraft: (c: Category | null) => void
  onClose: () => void
  inUse: number
}) {
  const settings = useSettings()
  const toast = useToast()
  const isNew = draft ? !settings.categories.some((c) => c.id === draft.id) : false

  const save = async () => {
    if (!draft || !draft.name.trim()) return
    const c = { ...draft, name: draft.name.trim() }
    const categories = isNew ? [...settings.categories, c] : settings.categories.map((x) => (x.id === c.id ? c : x))
    await updateSettings({ categories })
    onClose()
  }
  const remove = async () => {
    if (!draft) return
    if (inUse > 0) {
      toast({ message: `${inUse} items use this category. Move them first.` })
      return
    }
    await updateSettings({ categories: settings.categories.filter((x) => x.id !== draft.id) })
    onClose()
  }

  return (
    <Sheet
      open={!!draft}
      onClose={onClose}
      title={isNew ? 'New category' : 'Edit category'}
      action={
        <button className="text-btn bold" onClick={save} disabled={!draft?.name.trim()}>
          Save
        </button>
      }
    >
      {draft && (
        <>
          <div className="field">
            <label htmlFor="cat-name">Name</label>
            <input
              id="cat-name"
              className="input"
              value={draft.name}
              autoCapitalize="words"
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </div>
          <div className="field">
            <span className="label">Acts as</span>
            <div className="chips">
              {ROLES.map((r) => (
                <Chip key={r} on={draft.role === r} onClick={() => setDraft({ ...draft, role: r })}>
                  {ROLE_LABEL[r]}
                </Chip>
              ))}
            </div>
            <p className="hint">Tells the outfit builder and Shuffle where this category goes.</p>
          </div>
          <div className="field">
            <span className="label">Types</span>
            <div className="chips">
              {draft.subcategories.map((s) => (
                <Chip
                  key={s}
                  onClick={() => setDraft({ ...draft, subcategories: draft.subcategories.filter((x) => x !== s) })}
                >
                  {s} <Icon name="x" size={14} />
                </Chip>
              ))}
            </div>
            <AddInput
              placeholder="Add a type, e.g. overshirt"
              onAdd={(s) =>
                !draft.subcategories.includes(s) && setDraft({ ...draft, subcategories: [...draft.subcategories, s] })
              }
            />
          </div>
          {!isNew && (
            <button className="btn danger block" style={{ marginTop: 24 }} onClick={remove}>
              Delete category
            </button>
          )}
        </>
      )}
    </Sheet>
  )
}

export function TaxonomyEditor() {
  const settings = useSettings()
  const items = useItems()
  const [draft, setDraft] = useState<Category | null>(null)
  const count = (id: string) => (items ?? []).filter((i) => i.category === id).length

  const move = async (i: number, d: number) => {
    const cats = [...settings.categories]
    const j = i + d
    if (j < 0 || j >= cats.length) return
    ;[cats[i], cats[j]] = [cats[j], cats[i]]
    await updateSettings({ categories: cats })
  }

  return (
    <>
      <h3 className="section-title">
        Categories
        <button
          className="text-btn"
          onClick={() => setDraft({ id: uid(), name: '', role: 'accessory', subcategories: [] })}
        >
          <Icon name="plus" size={20} /> Add
        </button>
      </h3>
      <div className="list">
        {settings.categories.map((c, i) => (
          <div className="row" key={c.id}>
            <button className="grow" style={{ textAlign: 'left' }} onClick={() => setDraft(c)}>
              {c.name}
              <div className="sub">
                {ROLE_LABEL[c.role]} · {plural(c.subcategories.length, 'type')} · {plural(count(c.id), 'item')}
              </div>
            </button>
            <button className="icon-btn" aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>
              <span style={{ transform: 'rotate(90deg)', display: 'flex', opacity: i === 0 ? 0.25 : 0.6 }}>
                <Icon name="back" size={20} />
              </span>
            </button>
          </div>
        ))}
      </div>

      <h3 className="section-title">Outfit tags</h3>
      <div className="chips">
        {settings.tags.map((t) => (
          <Chip key={t} onClick={() => updateSettings({ tags: settings.tags.filter((x) => x !== t) })}>
            {t} <Icon name="x" size={14} />
          </Chip>
        ))}
      </div>
      <AddInput
        placeholder="Add a tag, e.g. wedding"
        onAdd={(t) => !settings.tags.includes(t) && updateSettings({ tags: [...settings.tags, t] })}
      />
      <p className="hint">Tap a tag to remove it. Outfits keep tags you remove here.</p>

      <CategorySheet
        draft={draft}
        setDraft={setDraft}
        onClose={() => setDraft(null)}
        inUse={draft ? count(draft.id) : 0}
      />
    </>
  )
}
