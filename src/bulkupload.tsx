// Uploading a whole group of products at once: pick several product photos, up to twenty, and each one becomes
// a product in the account. The same control sits on the products page and on the new-session page, so it looks
// and behaves the same in both. One image failing never loses the others: every row keeps its own outcome and
// can be retried on its own.
import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { Ico } from './components'
import { useLang, useT } from './i18n'
import { viewableImage } from './heic'

/** The most photos one upload takes, per the owner's rule. */
export const BULK_MAX = 20
/** How many photos are in flight at once: enough to be quick, few enough that a phone on mobile data copes. */
const BULK_CONCURRENCY = 3
const BUCKET = 'products'

type Row = {
  key: string
  file: File
  name: string
  status: 'wait' | 'work' | 'done' | 'fail'
  err?: string
}

/** Count + «منتج» with the right number form: 1, 2, 3-10, 11 and up. */
function arProducts(n: number) {
  if (n === 1) return 'منتج واحد'
  if (n === 2) return 'منتجان'
  if (n <= 10) return `${n} منتجات`
  return `${n} منتجاً`
}

/** A usable product name without typing twenty of them: the file name, cleaned, or «منتج N» when it has none. */
function nameFromFile(f: File, i: number, ar: boolean) {
  const base = f.name
    .replace(/\.[^.]+$/, '')
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
  const useful = base.length > 1 && !/^[\d\s]+$/.test(base) && !/^(img|image|photo|dsc|screenshot)[\s\d]*$/i.test(base)
  return useful ? base : ar ? `منتج ${i}` : `Product ${i}`
}

/**
 * A picked photo the storage bucket accepts, redrawn as JPEG when it is HEIC or very large. Every file is decoded
 * first: a file that only claims to be an image would otherwise be stored and saved as a product with a broken
 * thumbnail, so it fails here instead, on its own row.
 */
async function prepared(f: File): Promise<Blob> {
  const blob = await viewableImage(f)
  let bmp: ImageBitmap
  try {
    bmp = await createImageBitmap(blob)
  } catch {
    throw new Error('read')
  }
  if ((blob.type === 'image/jpeg' || blob.type === 'image/png' || blob.type === 'image/webp') && blob.size <= 10 * 1024 * 1024) {
    bmp.close()
    return blob
  }
  const scale = Math.min(1, 3072 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  const out = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.92))
  if (!out) throw new Error('read')
  return out
}

/** What a page can do with this control from its own buttons: hand it files, or open its file dialog. */
export type BulkController = { pick: (files: File[]) => void; open: () => void }

/**
 * The control is the picker: the button opens the file dialog straight away, with nothing in between. The same
 * label, icon and behaviour in every place it appears; the progress list only shows up once photos are chosen.
 */
export function BulkUpload({ sb, uid, onSaved, variant = 'button', controller }: {
  sb: any
  uid: string | null
  onSaved: (n: number) => void
  /** 'button' on its own, 'card' as a tile in a grid, 'hidden' when another control opens the picker */
  variant?: 'button' | 'card' | 'hidden'
  /** lets a page open this same picker from its own control, so the progress list lives in one place */
  controller?: MutableRefObject<BulkController | null>
}) {
  const t = useT()
  const lang = useLang()
  const input = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(0)
  const [summary, setSummary] = useState('')

  const patch = (key: string, next: Partial<Row>) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...next } : r)))

  /** Saves one row: the photo to the products bucket, then a product row that points at it. */
  const saveOne = async (row: Row) => {
    if (!sb || !uid) throw new Error('auth')
    patch(row.key, { status: 'work', err: undefined })
    const blob = await prepared(row.file)
    const ext = blob.type.includes('png') ? 'png' : blob.type.includes('webp') ? 'webp' : 'jpg'
    const path = `${uid}/${crypto.randomUUID()}.${ext}`
    const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false })
    if (up.error) throw new Error('upload')
    const pub = sb.storage.from(BUCKET).getPublicUrl(path)
    const url = String(pub?.data?.publicUrl || '')
    if (!url.startsWith('https://')) throw new Error('url')
    const ins = await sb.from('products').insert({
      user_id: uid,
      title: row.name,
      sku: '',
      source: 'manual',
      source_id: null,
      image_url: url
    })
    if (ins.error) {
      // the photo is already in storage: drop it so a failed product leaves nothing behind
      await sb.storage.from(BUCKET).remove([path])
      throw new Error('save')
    }
    patch(row.key, { status: 'done' })
  }

  /** Runs the rows three at a time; a failure marks only its own row. */
  const run = async (targets: Row[]) => {
    setBusy(true)
    setSummary('')
    let saved = 0
    let failed = 0
    const queue = [...targets]
    const worker = async () => {
      for (let row = queue.shift(); row; row = queue.shift()) {
        try {
          await saveOne(row)
          saved += 1
        } catch (e) {
          failed += 1
          patch(row.key, { status: 'fail', err: String((e as Error)?.message || 'failed') })
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(BULK_CONCURRENCY, targets.length) }, worker))
    setBusy(false)
    if (saved) onSaved(saved)
    setSummary(failed && !saved
      ? t('لم يُحفظ أي منتج. يمكنك إعادة المحاولة لكل منتج.', 'Nothing was saved. You can retry each one.')
      : failed
      ? t(`حُفظ ${arProducts(saved)} من أصل ${targets.length}، ولم يُحفظ الباقي. يمكنك إعادة المحاولة لكل منتج.`,
        `Saved ${saved} of ${targets.length} products. ${failed} could not be saved, and you can retry each one.`)
      : t(`حُفظ ${arProducts(saved)} في حسابك.`, saved === 1 ? 'Saved 1 product to your account.' : `Saved ${saved} products to your account.`))
  }

  const pick = (files: FileList | File[] | null) => {
    const all = Array.from(files || [])
    const keep = all.slice(0, BULK_MAX)
    setOver(all.length > BULK_MAX ? all.length : 0)
    setSummary('')
    const list: Row[] = keep.map((f, i) => ({
      key: `${Date.now()}-${i}-${f.name}`,
      file: f,
      name: nameFromFile(f, i + 1, lang === 'ar'),
      status: 'wait'
    }))
    setRows(list)
    if (input.current) input.current.value = ''
    if (list.length) void run(list)
  }

  const retry = (row: Row) => {
    if (busy) return
    patch(row.key, { status: 'wait', err: undefined })
    void run([row])
  }

  // the studio's own photo box hands its files here, and another button on the page (the products empty state)
  // opens this same picker, so there is only ever one progress list on the page
  const pickRef = useRef(pick)
  pickRef.current = pick
  const busyRef = useRef(busy)
  busyRef.current = busy
  useEffect(() => {
    if (!controller) return
    controller.current = {
      pick: (files: File[]) => pickRef.current(files),
      open: () => { if (!busyRef.current) input.current?.click() }
    }
    return () => { controller.current = null }
  }, [controller])

  const settled = rows.filter((r) => r.status === 'done' || r.status === 'fail').length
  const doneCount = rows.filter((r) => r.status === 'done').length
  const failedRows = rows.filter((r) => r.status === 'fail')

  const trigger = variant === 'card' ? (
    <button type="button" className="pick pick--bulk" onClick={() => input.current?.click()} disabled={busy}>
      <span className="pick__img"><Ico name="upload" /></span>
      <span className="pick__meta"><b>{t('ارفع صور منتجاتك', 'Upload your product photos')}</b><small>{t(`حتى ${BULK_MAX} صورة مرة واحدة`, `Up to ${BULK_MAX} photos at once`)}</small></span>
    </button>
  ) : (
    <button type="button" className="btn btn--ghost btn--sm bulk__btn" onClick={() => input.current?.click()} disabled={busy}>
      <span className="bulk__btn-ico"><Ico name="upload" /></span>
      <span className="bulk__btn-txt">
        <b>{t('ارفع صور منتجاتك', 'Upload your product photos')}</b>
        <small>{t(`حتى ${BULK_MAX} صورة مرة واحدة`, `Up to ${BULK_MAX} photos at once`)}</small>
      </span>
    </button>
  )

  const body = (
    <>
      {over > 0 && (
        <p className="tiny muted" role="status">
          {t(`اخترت ${over} صورة. نأخذ أول ${BULK_MAX} في المرة، وترفع الباقي بعدها.`, `You picked ${over} photos. We take the first ${BULK_MAX} now; upload the rest after.`)}
        </p>
      )}
      {rows.length > 0 && (
        <>
          <div className="bulk__bar">
            <div className="progress progress--sm"><i style={{ width: `${Math.round((settled / rows.length) * 100)}%` }} /></div>
            <span className="tiny muted" role="status">
              {busy ? t(`جارٍ الحفظ… ${settled} من ${rows.length}`, `Saving… ${settled} of ${rows.length}`) : t(`${doneCount} من ${rows.length} محفوظة`, `${doneCount} of ${rows.length} saved`)}
            </span>
          </div>
          <ul className="bulk__list">
            {rows.map((r, i) => (
              <li key={r.key} className={`bulk__row is-${r.status}`}>
                <span className="bulk__n">{i + 1}</span>
                <span className="bulk__name">
                  <b>{r.name}</b>
                  <small className="muted">
                    {r.status === 'wait' ? t('في الانتظار…', 'Waiting…')
                      : r.status === 'work' ? t('جارٍ الحفظ…', 'Saving…')
                      : r.status === 'done' ? t('تمّت', 'Saved')
                      : t('لم تُحفظ', 'Not saved')}
                  </small>
                </span>
                {r.status === 'fail' && (
                  <button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={() => retry(r)}>
                    {t('أعد المحاولة', 'Try again')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {summary && <p className={`panel__msg${failedRows.length ? ' is-err' : ' is-ok'}`} role="status">{summary}</p>}
    </>
  )

  const hidden = (
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple hidden onChange={(e) => pick(e.target.files)} />
  )

  // the page's own control opens the picker: no trigger of our own, only the list once photos are chosen
  if (variant === 'hidden') {
    return (
      <>
        {hidden}
        {(rows.length > 0 || over > 0 || summary) && <div className="bulk bulk__panel">{body}</div>}
      </>
    )
  }

  // in the wizard the trigger is a card in the pose grid, so the list after it spans the whole row
  if (variant === 'card') {
    return (
      <>
        {trigger}
        {hidden}
        {(rows.length > 0 || over > 0 || summary) && <div className="bulk bulk__panel">{body}</div>}
      </>
    )
  }

  return (
    <div className="bulk">
      {trigger}
      {hidden}
      {body}
    </div>
  )
}
