// iPhone photos are often HEIC. Only Safari can draw them, so a picked HEIC file is turned into a JPEG right
// away: the preview then works in every browser and the upload is a type the storage bucket accepts.
// The decoder (libheif in WebAssembly) is large, so it is fetched only when a HEIC file is actually picked.

const looksHeic = (f: File) => /^image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name)

/** Returns the file as is, or a JPEG copy when it is HEIC/HEIF. Throws when it cannot be read. */
export async function viewableImage(f: File): Promise<Blob> {
  if (!looksHeic(f)) return f
  const { heicTo } = await import('heic-to/csp')
  return heicTo({ blob: f, type: 'image/jpeg', quality: 0.92 })
}
