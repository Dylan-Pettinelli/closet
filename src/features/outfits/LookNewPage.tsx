import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Header, Segmented, Spinner } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useToast } from '../../components/Toast'
import { addOutfit } from '../../db/repo'
import { processImage } from '../../lib/image'
import { useObjectUrl } from '../../lib/blobUrl'
import { PhotoPicker } from '../closet/AddItemPage'
import { OutfitMetaForm, type OutfitMeta } from './OutfitMetaForm'
import { ItemPickerSheet } from './ItemPickerSheet'
import { LinkedPieces } from './LinkedPieces'

/** Save a real photo (worn selfie or inspo pic), optionally linking closet items that match it. */
export function LookNewPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [photo, setPhoto] = useState<{ photo: Blob; thumbnail: Blob } | null>(null)
  const [busy, setBusy] = useState(false)
  const [kind, setKind] = useState<'worn' | 'inspo'>('inspo')
  const [itemIds, setItemIds] = useState<string[]>([])
  const [picker, setPicker] = useState(false)
  const [meta, setMeta] = useState<OutfitMeta>({ name: '', tags: [] })
  const preview = useObjectUrl(photo?.photo)

  const onFiles = async (files: File[]) => {
    setBusy(true)
    try {
      setPhoto(await processImage(files[0]))
    } catch {
      toast({ message: "Couldn't read that photo" })
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    if (!photo) return
    const id = await addOutfit({
      name: meta.name.trim() || (kind === 'inspo' ? 'Inspo' : 'Look'),
      tags: meta.tags,
      itemIds,
      photo: photo.photo,
      photoThumb: photo.thumbnail,
      photoKind: kind,
    })
    toast({ message: 'Look saved' })
    navigate(`/outfit/${id}`, { replace: true })
  }

  return (
    <>
      <Header
        back="/outfits"
        title="Save a look"
        right={
          photo && (
            <button className="text-btn bold" onClick={save}>
              Save
            </button>
          )
        }
      />
      <div className="page">
        {!photo && !busy && (
          <>
            <p className="muted" style={{ marginTop: 8 }}>
              A mirror selfie of something you wore, or a screenshot of a look you want to recreate.
            </p>
            <PhotoPicker onFiles={onFiles} multiple={false} />
          </>
        )}
        {busy && <Spinner label="Preparing photo…" />}
        {photo && (
          <>
            <div className="hero" style={{ aspectRatio: '4 / 5' }}>
              {preview && <img src={preview} alt="" />}
            </div>
            <div className="field">
              <Segmented
                value={kind}
                onChange={setKind}
                options={[
                  { value: 'inspo', label: 'Inspiration' },
                  { value: 'worn', label: 'I wore this' },
                ]}
              />
            </div>
            <div className="field" style={{ marginTop: 6 }}>
              <span className="label">Pieces from my closet</span>
              <LinkedPieces ids={itemIds} />
              <button className="btn secondary block" onClick={() => setPicker(true)}>
                <Icon name="link" size={20} /> {itemIds.length ? 'Change linked pieces' : 'Link matching pieces'}
              </button>
              <p className="hint">Optional. Linked looks show up on each item's page.</p>
            </div>
            <OutfitMetaForm meta={meta} onChange={setMeta} />
            <div className="sticky-actions">
              <button className="btn block" onClick={save}>
                Save look
              </button>
            </div>
          </>
        )}
      </div>
      <ItemPickerSheet open={picker} onClose={() => setPicker(false)} value={itemIds} onChange={setItemIds} />
    </>
  )
}
