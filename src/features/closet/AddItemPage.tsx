import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Header, Spinner } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useToast } from '../../components/Toast'
import { useItems, useSettings } from '../../db/hooks'
import { addItem } from '../../db/repo'
import { processImage } from '../../lib/image'
import { useObjectUrl } from '../../lib/blobUrl'
import { ItemForm, draftValid, emptyDraft, type ItemDraft } from './ItemForm'
import { prepareItemPhoto } from '../../lib/bgremoval'
import { requestPersistence } from '../../lib/storage'

export function PhotoPicker({
  onFiles,
  multiple = true,
  libraryLabel = 'Choose from library',
}: {
  onFiles: (files: File[]) => void
  multiple?: boolean
  libraryLabel?: string
}) {
  const cam = useRef<HTMLInputElement>(null)
  const lib = useRef<HTMLInputElement>(null)
  const handle = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length) onFiles(files)
  }
  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <button className="btn block" onClick={() => cam.current?.click()} style={{ minHeight: 64 }}>
        <Icon name="camera" /> Take photo
      </button>
      <button className="btn secondary block" onClick={() => lib.current?.click()} style={{ minHeight: 64 }}>
        <Icon name="image" /> {libraryLabel}
      </button>
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={handle} />
      <input ref={lib} type="file" accept="image/*" multiple={multiple} hidden onChange={handle} />
    </div>
  )
}

export function AddItemPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const settings = useSettings()
  const items = useItems()
  const brands = useMemo(
    () => [...new Set((items ?? []).map((i) => i.brand).filter((b): b is string => !!b))].sort(),
    [items],
  )

  const [queue, setQueue] = useState<File[]>([])
  const [total, setTotal] = useState(0)
  const [current, setCurrent] = useState<{ photo: Blob; thumbnail: Blob } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [draft, setDraft] = useState<ItemDraft>(emptyDraft())
  const [saving, setSaving] = useState(false)
  const preview = useObjectUrl(current?.thumbnail)
  const formTop = useRef<HTMLDivElement>(null)

  // Process the next queued photo.
  useEffect(() => {
    if (current || queue.length === 0) return
    let cancelled = false
    const file = queue[0]
    ;(async () => {
      try {
        const src = await prepareItemPhoto(file, settings.bgRemoval, setBusy)
        setBusy('Preparing photo…')
        const out = await processImage(src)
        if (!cancelled) setCurrent(out)
      } catch (err) {
        console.error(err)
        toast({ message: "Couldn't read that photo" })
        if (!cancelled) setQueue((q) => q.slice(1))
      } finally {
        if (!cancelled) setBusy(null)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [queue, current, settings.bgRemoval, toast])

  const save = async () => {
    if (!current || !draftValid(draft)) return
    setSaving(true)
    try {
      await addItem({ ...draft, photo: current.photo, thumbnail: current.thumbnail })
      // First real data: ask the browser to keep it (no-op if already granted).
      void requestPersistence()
      const rest = queue.slice(1)
      if (rest.length) {
        setQueue(rest)
        setCurrent(null)
        // Keep the category for batch adds; reset the rest.
        setDraft(emptyDraft(draft.category))
        window.scrollTo({ top: 0 })
        toast({ message: `Saved · ${total - rest.length} of ${total}` })
      } else {
        toast({ message: total > 1 ? `Added ${total} items` : 'Added to closet' })
        navigate('/closet', { replace: true })
      }
    } finally {
      setSaving(false)
    }
  }

  const skip = () => {
    const rest = queue.slice(1)
    setCurrent(null)
    setQueue(rest)
    if (!rest.length) navigate('/closet', { replace: true })
  }

  const position = total > 1 ? `${total - queue.length + 1} of ${total}` : undefined

  return (
    <>
      <Header
        back="/closet"
        title={position ? `New item · ${position}` : 'New item'}
        right={
          current && (
            <button className="text-btn bold" disabled={!draftValid(draft) || saving} onClick={save}>
              Save
            </button>
          )
        }
      />
      <div className="page">
        {queue.length === 0 && (
          <>
            <p className="muted" style={{ marginTop: 8 }}>
              Lay the piece flat or hang it against a plain background. You can pick several photos at once.
            </p>
            <PhotoPicker
              onFiles={(files) => {
                setQueue(files)
                setTotal(files.length)
              }}
            />
          </>
        )}

        {queue.length > 0 && !current && <Spinner label={busy ?? 'Preparing photo…'} />}

        {current && (
          <div ref={formTop}>
            <div className="hero" style={{ aspectRatio: '4 / 3' }}>
              {preview && <img src={preview} alt="" />}
            </div>
            <ItemForm
              draft={draft}
              onChange={(p) => setDraft((d) => ({ ...d, ...p }))}
              categories={settings.categories}
              brands={brands}
              detailsOpen={false}
            />
            <div className="sticky-actions">
              {total > 1 && (
                <button className="btn secondary" onClick={skip}>
                  Skip
                </button>
              )}
              <button className="btn block" disabled={!draftValid(draft) || saving} onClick={save}>
                {draftValid(draft) ? 'Save' : !draft.category ? 'Pick a category' : 'Pick a color'}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
