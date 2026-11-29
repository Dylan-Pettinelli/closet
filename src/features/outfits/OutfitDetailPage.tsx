import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BlobImg, EmptyState, Header, Segmented, Sheet, Spinner } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useToast } from '../../components/Toast'
import { useCategories, useItemMap, useItems, useOutfit } from '../../db/hooks'
import { deleteOutfit, logWear, updateOutfit } from '../../db/repo'
import type { CategoryRole, Item } from '../../db/types'
import { forgetBlobUrl } from '../../lib/blobUrl'
import { processImage } from '../../lib/image'
import { isoDate, plural } from '../../lib/util'
import { PhotoPicker } from '../closet/AddItemPage'
import { ItemPickerSheet } from './ItemPickerSheet'
import { LinkedPieces } from './LinkedPieces'
import { OutfitMetaForm, type OutfitMeta } from './OutfitMetaForm'
import { orderPieces } from './outfitUtils'

const LAY_WIDTH: Record<CategoryRole, string> = {
  outerwear: '46%',
  top: '54%',
  bottom: '46%',
  shoes: '40%',
  accessory: '24%',
}

/** Pieces arranged top-to-bottom like a flat lay on a bed. */
export function Lay({ items, roleOf }: { items: Item[]; roleOf: (i: Item) => CategoryRole | undefined }) {
  const ordered = orderPieces(items, roleOf)
  const outer = ordered.filter((i) => roleOf(i) === 'outerwear')
  const top = ordered.filter((i) => roleOf(i) === 'top')
  const rest = ordered.filter((i) => !outer.includes(i) && !top.includes(i))
  const piece = (it: Item) => (
    <Link
      key={it.id}
      to={`/item/${it.id}`}
      className="tile"
      style={{ width: LAY_WIDTH[roleOf(it) ?? 'accessory'], aspectRatio: '1', flex: 'none' }}
    >
      <BlobImg blob={it.thumbnail} cacheKey={`item:${it.id}:t`} />
    </Link>
  )
  return (
    <div
      className="stack"
      style={{
        alignItems: 'center',
        padding: '14px 10px',
        background: 'var(--surface-2)',
        borderRadius: 'var(--radius)',
      }}
    >
      {(outer.length > 0 || top.length > 0) && (
        <div className="hstack" style={{ justifyContent: 'center', width: '100%' }}>
          {[...outer, ...top].map(piece)}
        </div>
      )}
      <div className="hstack" style={{ justifyContent: 'center', width: '100%', flexWrap: 'wrap' }}>
        {rest.filter((i) => roleOf(i) === 'bottom').map(piece)}
      </div>
      <div className="hstack" style={{ justifyContent: 'center', width: '100%', flexWrap: 'wrap' }}>
        {rest.filter((i) => roleOf(i) !== 'bottom').map(piece)}
      </div>
    </div>
  )
}

export function OutfitDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const outfit = useOutfit(id)
  const items = useItems()
  const itemMap = useItemMap(items)
  const { roleOf } = useCategories()
  const [metaOpen, setMetaOpen] = useState(false)
  const [meta, setMeta] = useState<OutfitMeta>({ name: '', tags: [] })
  const [photoOpen, setPhotoOpen] = useState(false)
  const [photoKind, setPhotoKind] = useState<'worn' | 'inspo'>('worn')
  const [picker, setPicker] = useState(false)
  const [busy, setBusy] = useState(false)

  if (outfit === undefined) return <Spinner />
  if (outfit === null)
    return (
      <>
        <Header back="/outfits" />
        <EmptyState icon="outfits" title="Outfit not found" />
      </>
    )

  const pieces = outfit.itemIds.map((x) => itemMap.get(x)).filter((x): x is Item => !!x)
  const today = isoDate()
  const wornToday = outfit.wornDates.includes(today)
  const lastWorn = outfit.wornDates[outfit.wornDates.length - 1]

  const wear = async () => {
    const undo = await logWear(outfit.id)
    toast({
      message: `Logged for today · ${plural(pieces.length, 'piece')} updated`,
      action: { label: 'Undo', onClick: undo },
    })
  }

  const remove = async () => {
    const undo = await deleteOutfit(outfit.id)
    navigate(-1)
    toast({ message: 'Outfit deleted', action: { label: 'Undo', onClick: undo } })
  }

  const setPhoto = async (files: File[]) => {
    setBusy(true)
    try {
      const { photo, thumbnail } = await processImage(files[0])
      forgetBlobUrl(`outfit:${outfit.id}:p`)
      forgetBlobUrl(`outfit:${outfit.id}:t`)
      await updateOutfit(outfit.id, { photo, photoThumb: thumbnail, photoKind })
      setPhotoOpen(false)
    } catch {
      toast({ message: "Couldn't read that photo" })
    } finally {
      setBusy(false)
    }
  }

  const removePhoto = async () => {
    const prev = { photo: outfit.photo, photoThumb: outfit.photoThumb, photoKind: outfit.photoKind }
    await updateOutfit(outfit.id, { photo: undefined, photoThumb: undefined, photoKind: undefined })
    toast({ message: 'Photo removed', action: { label: 'Undo', onClick: () => updateOutfit(outfit.id, prev) } })
  }

  return (
    <>
      <Header
        back
        title={outfit.name}
        right={
          <button
            className="icon-btn"
            aria-label={outfit.favorite ? 'Unfavorite' : 'Favorite'}
            onClick={() => updateOutfit(outfit.id, { favorite: !outfit.favorite })}
          >
            <Icon name="heart" fill={outfit.favorite} />
          </button>
        }
      />
      <div className="page">
        {outfit.photo ? (
          <>
            <div className="hero" style={{ aspectRatio: '4 / 5' }}>
              <BlobImg blob={outfit.photo} cacheKey={`outfit:${outfit.id}:p`} alt={outfit.name} />
            </div>
            {pieces.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <LinkedPieces ids={outfit.itemIds} linkable />
              </div>
            )}
          </>
        ) : pieces.length ? (
          <Lay items={pieces} roleOf={roleOf} />
        ) : (
          <EmptyState icon="outfits" title="No pieces">
            The items in this outfit were deleted.
          </EmptyState>
        )}

        <div style={{ marginTop: 16 }}>
          <h2 style={{ fontSize: 24 }}>{outfit.name}</h2>
          <p className="muted">
            {[
              outfit.photoKind === 'inspo' ? 'Inspiration' : outfit.photoKind === 'worn' ? 'Worn look' : null,
              outfit.wornDates.length
                ? `Worn ${plural(outfit.wornDates.length, 'time')} · last ${new Date(lastWorn + 'T12:00').toLocaleDateString()}`
                : 'Not worn yet',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        {outfit.tags.length > 0 && (
          <div className="chips" style={{ marginTop: 10 }}>
            {outfit.tags.map((t) => (
              <span key={t} className="chip">
                {t}
              </span>
            ))}
          </div>
        )}

        <button className="btn block" style={{ marginTop: 18 }} onClick={wear} disabled={wornToday || !pieces.length}>
          <Icon name={wornToday ? 'check' : 'worn'} />
          {wornToday ? 'Worn today' : 'Wore this today'}
        </button>

        <div className="list" style={{ marginTop: 20 }}>
          {outfit.photo ? (
            <button className="row" onClick={() => setPicker(true)}>
              <Icon name="link" size={20} />
              <span className="grow">Linked pieces</span>
              <span className="value">{pieces.length}</span>
            </button>
          ) : (
            <Link className="row" to={`/build?edit=${outfit.id}`}>
              <Icon name="build" size={20} />
              <span className="grow">Edit pieces</span>
              <Icon name="chevron" size={18} />
            </Link>
          )}
          <button
            className="row"
            onClick={() => {
              setMeta({ name: outfit.name, tags: outfit.tags })
              setMetaOpen(true)
            }}
          >
            <Icon name="edit" size={20} />
            <span className="grow">Name & tags</span>
          </button>
          <button className="row" onClick={() => setPhotoOpen(true)}>
            <Icon name="camera" size={20} />
            <span className="grow">{outfit.photo ? 'Replace photo' : 'Add a photo'}</span>
          </button>
          {outfit.photo && pieces.length > 0 && (
            <button className="row" onClick={removePhoto}>
              <Icon name="image" size={20} />
              <span className="grow">Remove photo</span>
            </button>
          )}
        </div>

        {outfit.wornDates.length > 0 && (
          <>
            <h3 className="section-title">Worn on</h3>
            <div className="chips">
              {[...outfit.wornDates]
                .reverse()
                .slice(0, 12)
                .map((d, i) => (
                  <span key={d + i} className="chip">
                    {new Date(d + 'T12:00').toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: '2-digit',
                    })}
                  </span>
                ))}
            </div>
          </>
        )}

        <button className="btn danger block" style={{ marginTop: 24 }} onClick={remove}>
          <Icon name="trash" size={20} /> Delete outfit
        </button>
      </div>

      <Sheet
        open={metaOpen}
        onClose={() => setMetaOpen(false)}
        title="Name & tags"
        action={
          <button
            className="text-btn bold"
            onClick={async () => {
              await updateOutfit(outfit.id, { name: meta.name.trim() || outfit.name, tags: meta.tags })
              setMetaOpen(false)
            }}
          >
            Save
          </button>
        }
      >
        <OutfitMetaForm meta={meta} onChange={setMeta} />
      </Sheet>

      <Sheet
        open={photoOpen}
        onClose={() => setPhotoOpen(false)}
        title={outfit.photo ? 'Replace photo' : 'Add a photo'}
      >
        {busy ? (
          <Spinner label="Preparing photo…" />
        ) : (
          <>
            <div className="field">
              <Segmented
                value={photoKind}
                onChange={setPhotoKind}
                options={[
                  { value: 'worn', label: 'I wore this' },
                  { value: 'inspo', label: 'Inspiration' },
                ]}
              />
            </div>
            <PhotoPicker onFiles={setPhoto} multiple={false} />
          </>
        )}
      </Sheet>

      <ItemPickerSheet
        open={picker}
        onClose={() => setPicker(false)}
        value={outfit.itemIds}
        onChange={(itemIds) => updateOutfit(outfit.id, { itemIds })}
      />
    </>
  )
}
