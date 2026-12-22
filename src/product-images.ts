import { isHttps, type Sb } from './cloud'

const PROJECT = 'https://fraobbflchzcpeidxutx.supabase.co'
const OBJECT = '/storage/v1/object/'

function storedPath(value: unknown): string | null {
  if (!isHttps(value)) return null
  try {
    const url = new URL(value)
    if (url.origin !== PROJECT) return null
    const match = /^\/storage\/v1\/object\/(?:public|sign|authenticated)\/products\/(.+)$/.exec(url.pathname)
    return match ? decodeURIComponent(match[1]) : null
  } catch { return null }
}

export function ownedProductPath(value: unknown, uid: string): string | null {
  const path = storedPath(value)
  return path && path.startsWith(`${uid}/`) && !path.split('/').some((part) => part === '..' || part === '.') ? path : null
}

/** Resolve our uploads through Storage's authorization; leave public Shopify catalog images unchanged. */
export async function productImageUrls(sb: Sb, uid: string, values: unknown[]): Promise<(value: unknown) => string> {
  const paths = [...new Set(values.flatMap((v) => { const path = ownedProductPath(v, uid); return path ? [path] : [] }))]
  const signed = new Map<string, string>()
  for (let i = 0; i < paths.length; i += 100) {
    try {
      const { data } = await sb.storage.from('products').createSignedUrls(paths.slice(i, i + 100), 3600)
      for (const x of data || []) if (x.path && isHttps(x.signedUrl)) signed.set(x.path, x.signedUrl)
    } catch { /* fail closed: never fall back to a public URL for a stored upload */ }
  }
  return (v) => {
    const owned = ownedProductPath(v, uid)
    if (owned) return signed.get(owned) || ''
    if (!isHttps(v) || v.startsWith(`${PROJECT}${OBJECT}`)) return ''
    return v
  }
}
