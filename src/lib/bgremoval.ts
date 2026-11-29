/** Background removal hook point. Implemented in Phase 4; passes the photo through for now. */
export async function prepareItemPhoto(file: Blob, _enabled: boolean, _status: (s: string) => void): Promise<Blob> {
  return file
}
