export const PHOTO_MAX = 1200
export const THUMB_MAX = 300
export const QUALITY = 0.8

async function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return img
  } finally {
    // The decoded image stays usable for drawImage after revoking.
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

/** WebP where the browser can encode it, otherwise JPEG (iOS Safari can't encode WebP). */
async function encode(canvas: HTMLCanvasElement): Promise<Blob> {
  const webp = await toBlob(canvas, 'image/webp', QUALITY)
  if (webp && webp.type === 'image/webp') return webp
  const jpeg = await toBlob(canvas, 'image/jpeg', QUALITY)
  if (!jpeg) throw new Error('Could not encode image')
  return jpeg
}

let webpSupport: boolean | undefined
async function canEncodeWebp() {
  if (webpSupport === undefined) {
    const c = document.createElement('canvas')
    c.width = c.height = 1
    const b = await toBlob(c, 'image/webp', QUALITY)
    webpSupport = b?.type === 'image/webp'
  }
  return webpSupport
}

async function render(img: HTMLImageElement, max: number): Promise<Blob> {
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.max(1, Math.round(img.naturalWidth * scale))
  const h = Math.max(1, Math.round(img.naturalHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  // JPEG has no alpha: give cut-out (background-removed) images a white background.
  if (!(await canEncodeWebp())) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, w, h)
  const out = await encode(canvas)
  canvas.width = canvas.height = 0 // free memory early on iOS
  return out
}

/** Resize a camera/library photo to a ~1200px photo plus a 300px thumbnail. */
export async function processImage(file: Blob): Promise<{ photo: Blob; thumbnail: Blob }> {
  const img = await loadImage(file)
  const photo = await render(img, PHOTO_MAX)
  const thumbnail = await render(img, THUMB_MAX)
  return { photo, thumbnail }
}

export function extFor(blob: Blob) {
  if (blob.type === 'image/webp') return 'webp'
  if (blob.type === 'image/png') return 'png'
  return 'jpg'
}
