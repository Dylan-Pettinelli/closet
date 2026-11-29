/**
 * Optional in-browser background removal (@imgly/background-removal).
 * The library and its model (~40–50MB) load only when the Settings toggle is on and a photo is processed.
 * The model comes from imgly's CDN the first time; the service worker caches it for offline use.
 */
import { processImage } from './image'

type Status = (s: string) => void

let lib: Promise<typeof import('./bgremoval.lib')> | null = null
const load = () => (lib ??= import('./bgremoval.lib'))

/** Returns a cut-out PNG of the photo, or throws. Downscales first so it stays fast on a phone. */
export async function removeBackground(file: Blob, status: Status = () => {}): Promise<Blob> {
  status('Loading background remover…')
  const { removeBackground } = await load()
  const { photo } = await processImage(file)
  status('Removing background…')
  return removeBackground(photo, {
    model: 'isnet_quint8',
    output: { format: 'image/png' },
    progress: (key, current, total) => {
      if (key.startsWith('fetch:') && total > 0)
        status(`Downloading background remover… ${Math.round((current / total) * 100)}%`)
    },
  })
}

/** Used by the add-item flow: passes the photo through unless removal is enabled. Never blocks saving. */
export async function prepareItemPhoto(file: Blob, enabled: boolean, status: Status): Promise<Blob> {
  if (!enabled) return file
  try {
    return await removeBackground(file, status)
  } catch (err) {
    console.warn('Background removal failed, keeping original photo', err)
    return file
  }
}
