/** Ask the browser not to evict our data under storage pressure. Safe to call repeatedly. */
export async function requestPersistence(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  if (await navigator.storage.persisted?.()) return true
  try {
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

export async function storageInfo(): Promise<{ persisted: boolean | null; usage?: number; quota?: number }> {
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : null
  const est = navigator.storage?.estimate ? await navigator.storage.estimate() : undefined
  return { persisted, usage: est?.usage, quota: est?.quota }
}
