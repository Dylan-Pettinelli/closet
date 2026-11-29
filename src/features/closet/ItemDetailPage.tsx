import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BlobImg, ColorDot, EmptyState, Header, Sheet, Spinner } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useToast } from '../../components/Toast'
import { OutfitCard } from '../../components/OutfitCard'
import { useCategories, useItem, useItemMap, useItems, useOutfitsWithItem, useSettings } from '../../db/hooks'
import { deleteItem, updateItem } from '../../db/repo'
import { FORMALITY_LABEL } from '../../db/types'
import { colorName } from '../../lib/colors'
import { money, plural, relativeDays } from '../../lib/util'
import { effectiveFormality } from '../../ideas/engine'
import { ItemForm, draftValid, type ItemDraft } from './ItemForm'
import { removeBackground } from '../../lib/bgremoval'
import { processImage } from '../../lib/image'
import { forgetBlobUrl } from '../../lib/blobUrl'

export function ItemDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const item = useItem(id)
  const items = useItems()
  const itemMap = useItemMap(items)
  const outfits = useOutfitsWithItem(id)
  const settings = useSettings()
  const { nameOf } = useCategories()
  const [editing, setEditing] = useState<ItemDraft | null>(null)
  const [bgStatus, setBgStatus] = useState<string | null>(null)
  const brands = useMemo(
    () => [...new Set((items ?? []).map((i) => i.brand).filter((b): b is string => !!b))].sort(),
    [items],
  )

  if (item === undefined) return <Spinner />
  if (item === null)
    return (
      <>
        <Header back="/closet" />
        <EmptyState icon="hanger" title="Item not found" />
      </>
    )

  const title = item.subcategory ? item.subcategory[0].toUpperCase() + item.subcategory.slice(1) : nameOf(item.category)
  const formality = effectiveFormality(item)

  const remove = async () => {
    const undo = await deleteItem(item.id)
    navigate(-1)
    toast({ message: 'Item deleted', action: { label: 'Undo', onClick: undo } })
  }

  const cutOut = async () => {
    const prev = { photo: item.photo, thumbnail: item.thumbnail }
    try {
      const png = await removeBackground(item.photo, setBgStatus)
      const next = await processImage(png)
      forgetBlobUrl(`item:${item.id}:p`)
      forgetBlobUrl(`item:${item.id}:t`)
      await updateItem(item.id, next)
      toast({ message: 'Background removed', action: { label: 'Undo', onClick: () => updateItem(item.id, prev) } })
    } catch (e) {
      console.error(e)
      toast({ message: 'Couldn’t remove the background. Check your connection the first time.' })
    } finally {
      setBgStatus(null)
    }
  }

  const startEdit = () =>
    setEditing({
      category: item.category,
      subcategory: item.subcategory,
      colors: item.colors,
      brand: item.brand,
      formality: item.formality,
      seasons: item.seasons,
      bold: item.bold,
      notes: item.notes,
      price: item.price,
    })

  const saveEdit = async () => {
    if (!editing || !draftValid(editing)) return
    // Explicitly clear optional fields that were emptied.
    await updateItem(item.id, {
      subcategory: undefined,
      brand: undefined,
      formality: undefined,
      bold: undefined,
      notes: undefined,
      price: undefined,
      ...editing,
    })
    setEditing(null)
    toast({ message: 'Saved' })
  }

  return (
    <>
      <Header
        back
        title={title}
        right={
          <>
            <button
              className="icon-btn"
              aria-label={item.favorite ? 'Unfavorite' : 'Favorite'}
              onClick={() => updateItem(item.id, { favorite: !item.favorite })}
            >
              <Icon name="heart" fill={item.favorite} />
            </button>
            <button className="text-btn" onClick={startEdit}>
              Edit
            </button>
          </>
        }
      />
      <div className="page">
        <div className="hero">
          <BlobImg blob={item.photo} cacheKey={`item:${item.id}:p`} alt={title} />
        </div>

        <div style={{ marginTop: 16 }}>
          <h2 style={{ fontSize: 24 }}>{title}</h2>
          <p className="muted">{[item.brand, nameOf(item.category)].filter(Boolean).join(' · ')}</p>
        </div>

        <div className="chips" style={{ marginTop: 12 }}>
          {item.colors.map((c) => (
            <span key={c} className="chip">
              <ColorDot id={c} /> {colorName(c)}
            </span>
          ))}
          <span className="chip">
            {FORMALITY_LABEL[formality]}
            {!item.formality && <span className="muted small">auto</span>}
          </span>
          <span className="chip">{item.seasons.length ? item.seasons.join(', ') : 'All seasons'}</span>
          {item.bold && <span className="chip">Bold</span>}
        </div>

        <div className="stat-row" style={{ marginTop: 16 }}>
          <div className="stat">
            <b>{item.wearCount}</b>
            <span>{item.wearCount === 1 ? 'time worn' : 'times worn'}</span>
          </div>
          <div className="stat">
            <b style={{ fontSize: 17, lineHeight: '27px' }}>{relativeDays(item.lastWorn)}</b>
            <span>last worn</span>
          </div>
          <div className="stat">
            <b>{item.price != null ? money(item.price / Math.max(1, item.wearCount)) : '—'}</b>
            <span>per wear</span>
          </div>
        </div>

        {item.notes && <p style={{ marginTop: 16, whiteSpace: 'pre-wrap' }}>{item.notes}</p>}

        <div className="stack" style={{ marginTop: 20 }}>
          <Link to={`/build?lock=${item.id}`} className="btn block">
            <Icon name="build" /> Build an outfit with this
          </Link>
          <Link to={`/ideas/around/${item.id}`} className="btn secondary block">
            <Icon name="sparkle" /> Ideas with this
          </Link>
          {settings.bgRemoval && (
            <button className="btn secondary block" onClick={cutOut} disabled={!!bgStatus}>
              <Icon name="wand" /> {bgStatus ?? 'Remove background'}
            </button>
          )}
        </div>

        <h3 className="section-title">
          Outfits with this{' '}
          {outfits && outfits.length > 0 && <span className="muted small">{plural(outfits.length, 'outfit')}</span>}
        </h3>
        {outfits && outfits.length === 0 && <p className="muted">Not in any saved outfits yet.</p>}
        {outfits && outfits.length > 0 && (
          <div className="grid2">
            {outfits.map((o) => (
              <OutfitCard key={o.id} outfit={o} itemMap={itemMap} />
            ))}
          </div>
        )}

        <p className="muted small" style={{ marginTop: 24 }}>
          Added {new Date(item.createdAt).toLocaleDateString()}
        </p>
        <button className="btn danger block" style={{ marginTop: 8 }} onClick={remove}>
          <Icon name="trash" size={20} /> Delete item
        </button>
      </div>

      <Sheet
        open={!!editing}
        onClose={() => setEditing(null)}
        title="Edit item"
        action={
          <button className="text-btn bold" onClick={saveEdit} disabled={!editing || !draftValid(editing)}>
            Save
          </button>
        }
      >
        {editing && (
          <ItemForm
            draft={editing}
            onChange={(p) => setEditing((d) => (d ? { ...d, ...p } : d))}
            categories={settings.categories}
            brands={brands}
          />
        )}
      </Sheet>
    </>
  )
}
