import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BlobImg, Sheet } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useToast } from '../../components/Toast'
import { useCategories, useItems } from '../../db/hooks'
import { addOutfit } from '../../db/repo'
import type { CategoryRole, Item } from '../../db/types'
import { setSticky } from '../../lib/store'
import type { RuleItem, Suggestion } from '../../ideas/engine'
import { OutfitMetaForm, type OutfitMeta } from '../outfits/OutfitMetaForm'
import { emptySlots, SLOT_ORDER, suggestName } from '../outfits/outfitUtils'
import type { BuilderState } from '../outfits/BuilderPage'

export type IdeaItem = Item & RuleItem

/** Closet items with their role attached, ready for the idea engine. */
export function useRuleItems(): IdeaItem[] | undefined {
  const items = useItems()
  const { roleOf } = useCategories()
  return useMemo(() => {
    if (!items) return undefined
    const out: IdeaItem[] = []
    for (const it of items) {
      const role = roleOf(it)
      if (role) out.push({ ...it, role })
    }
    return out
  }, [items, roleOf])
}

export function piecesOf(s: Suggestion) {
  return SLOT_ORDER.map((r) => s.pieces[r]).filter(Boolean) as IdeaItem[]
}

/** Send a suggestion to the builder, optionally keeping some rows locked. */
export function useOpenInBuilder() {
  const navigate = useNavigate()
  return (s: Suggestion, locked: CategoryRole[] = []) => {
    const slots = emptySlots()
    for (const r of SLOT_ORDER) slots[r] = s.pieces[r]?.id ?? null
    setSticky<BuilderState>('builder', { slots, locked })
    navigate('/build')
  }
}

/** A suggestion as a compact strip of tiles. */
export function SuggestionStrip({ s, highlight }: { s: Suggestion; highlight?: string }) {
  const pieces = piecesOf(s)
  return (
    <div className="hstack" style={{ gap: 4 }}>
      {pieces.map((p) => (
        <Link
          key={p.id}
          to={`/item/${p.id}`}
          className="tile"
          style={{
            flex: 1,
            minWidth: 0,
            outline: p.id === highlight ? '2px solid var(--accent)' : undefined,
            outlineOffset: -2,
          }}
        >
          <BlobImg blob={p.thumbnail} cacheKey={`item:${p.id}:t`} />
        </Link>
      ))}
    </div>
  )
}

export function SaveSuggestionSheet({
  suggestion,
  onClose,
  defaultTags = [],
}: {
  suggestion: Suggestion | null
  onClose: () => void
  defaultTags?: string[]
}) {
  const navigate = useNavigate()
  const toast = useToast()
  const [meta, setMeta] = useState<OutfitMeta>({ name: '', tags: defaultTags })
  const tagKey = defaultTags.join('|')
  useEffect(() => {
    if (suggestion) setMeta({ name: '', tags: tagKey ? tagKey.split('|') : [] })
  }, [suggestion, tagKey])
  const pieces = suggestion ? (suggestion.pieces as Partial<Record<CategoryRole, IdeaItem>>) : {}
  const placeholder = suggestName(pieces.top, pieces.bottom)

  const save = async () => {
    if (!suggestion) return
    const id = await addOutfit({
      name: meta.name.trim() || placeholder || 'Outfit',
      tags: meta.tags,
      itemIds: suggestion.ids,
    })
    onClose()
    setMeta({ name: '', tags: defaultTags })
    toast({ message: 'Outfit saved', action: { label: 'View', onClick: () => navigate(`/outfit/${id}`) } })
  }

  return (
    <Sheet
      open={!!suggestion}
      onClose={onClose}
      title="Save outfit"
      action={
        <button className="text-btn bold" onClick={save}>
          Save
        </button>
      }
    >
      {suggestion && (
        <div style={{ marginTop: 8 }}>
          <SuggestionStrip s={suggestion} />
        </div>
      )}
      <OutfitMetaForm meta={meta} onChange={setMeta} placeholder={placeholder} />
      <button className="btn block" style={{ marginTop: 24 }} onClick={save}>
        <Icon name="check" /> Save outfit
      </button>
    </Sheet>
  )
}
