import { useEffect, useState } from 'react'

/**
 * Object-URL cache keyed by a stable id (e.g. "item:<id>:thumb").
 * Live queries hand back fresh Blob instances on every change. Keying by id + size + type
 * reuses one URL per image instead of leaking a new one on each re-render.
 */
const cache = new Map<string, { sig: string; url: string }>()

export function blobUrl(key: string, blob: Blob): string {
  const sig = `${blob.size}:${blob.type}`
  const hit = cache.get(key)
  if (hit && hit.sig === sig) return hit.url
  if (hit) URL.revokeObjectURL(hit.url)
  const url = URL.createObjectURL(blob)
  cache.set(key, { sig, url })
  return url
}

export function forgetBlobUrl(key: string) {
  const hit = cache.get(key)
  if (hit) {
    URL.revokeObjectURL(hit.url)
    cache.delete(key)
  }
}

/** For one-off blobs (previews) that aren't stored yet. */
export function useObjectUrl(blob: Blob | undefined | null) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) {
      setUrl(undefined)
      return
    }
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}
