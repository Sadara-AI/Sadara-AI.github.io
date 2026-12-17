// Customer workspace pages that read real data: products, my images and settings.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { looks, plans, products as demoProducts } from '../data'
import { AppShell, Ico } from '../components'

const SB_URL = 'https://fraobbflchzcpeidxutx.supabase.co'
const SB_KEY = 'sb_publishable_GwsghaolH92QDjlOKotncQ_oQsVheDT'
import { BGS } from './studio'
import { fmtDate, isHttps, planInfo, readPrefs, readStore, storeDomain, useAccount, useCloud, writePrefs, writeStore, type Sb, jobPct, jobStageLabel, jobBadgeStore, invalidateAccount, type Job } from '../cloud'

/* ------------------------------------------------------------------ */
/* shared bits                                                         */
/* ------------------------------------------------------------------ */

function SearchBox({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <label className="search">
      <Ico name="search" />
      <span className="sr-only">{label}</span>
      <input className="input" type="search" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
      {value && <button type="button" className="search__clear" onClick={() => onChange('')} aria-label="مسح البحث"><Ico name="x" /></button>}
    </label>
  )
}

function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; n?: number }[]; label: string }) {
  return (
    <div className="seg" role="tablist" aria-label={label}>
      {items.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} className={`seg__btn${value === t.id ? ' is-on' : ''}`} onClick={() => onChange(t.id)}>
          {t.label}{t.n !== undefined && <span className="chip__n">{t.n}</span>}
        </button>
      ))}
    </div>
  )
}

/** Arabic count + "product" with the right number form. */
function nProducts(n: number) {
  if (n === 0) return 'لا منتجات'
  if (n === 1) return 'منتج واحد'
  if (n === 2) return 'منتجان'
  if (n >= 3 && n <= 10) return `${n} منتجات`
  return `${n} منتجاً`
}
/** Arabic count + "image" with the right number form. */
function nImages(n: number) {
  if (n === 0) return 'لا صور'
  if (n === 1) return 'صورة واحدة'
  if (n === 2) return 'صورتان'
  if (n >= 3 && n <= 10) return `${n} صور`
  return `${n} صورة`
}

const SOURCE_LABEL: Record<string, string> = { shopify: 'شوبيفاي', salla: 'سلة', manual: 'يدوي', demo: 'تجريبي' }

/* ------------------------------------------------------------------ */
/* products                                                            */
/* ------------------------------------------------------------------ */

type Item = { id: string; name: string; sku: string; group: string; img: string; date?: string | null; demo: boolean; studio: string }
type ShopItem = { id: string; title: string; sku: string; img: string }

function ImportPanel({ sb, uid, existing, onSaved, onClose }: { sb: Sb | null; uid: string | null; existing: Set<string>; onSaved: () => void; onClose: () => void }) {
  const [url, setUrl] = useState(readStore())
  const [busy, setBusy] = useState<'' | 'read' | 'save'>('')
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err' | ''; text: string }>({ tone: '', text: '' })
  const [found, setFound] = useState<ShopItem[]>([])
  const [pick, setPick] = useState<Set<string>>(new Set())
  const [domain, setDomain] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => { input.current?.focus() }, [])

  const read = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const d = storeDomain(url)
    if (!d) { setMsg({ tone: 'err', text: 'الرابط غير صحيح. مثال: https://store.com' }); return }
    setBusy('read'); setMsg({ tone: '', text: `جارٍ قراءة كتالوج ${d}…` }); setFound([])
    try {
      const r = await fetch(`https://${d}/products.json?limit=250`)
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const j = await r.json()
      // store data is third-party: keep only plain strings and https image URLs (React escapes the text)
      const items: ShopItem[] = (Array.isArray(j?.products) ? j.products : []).map((p: { id?: unknown; title?: unknown; variants?: { sku?: unknown }[]; images?: { src?: unknown }[] }) => ({
        id: String(p.id ?? ''),
        title: String(p.title ?? 'منتج').slice(0, 200),
        sku: String(p.variants?.[0]?.sku ?? '').slice(0, 80),
        img: isHttps(p.images?.[0]?.src) ? (p.images![0].src as string) : '',
      })).filter((p: ShopItem) => p.id)
      if (!items.length) { setMsg({ tone: 'err', text: 'لم نجد منتجات عامة في هذا المتجر.' }); return }
      setDomain(d)
      setFound(items)
      setPick(new Set(items.filter((p) => !existing.has(p.id)).map((p) => p.id)))
      const dup = items.filter((p) => existing.has(p.id)).length
      setMsg({ tone: '', text: `وجدنا ${nProducts(items.length)} في ${d}.${dup ? ` ${dup} منها مستورد من قبل.` : ''}` })
    } catch {
      setMsg({ tone: 'err', text: 'تعذّر قراءة الكتالوج. تأكد أن المتجر على شوبيفاي وأن الكتالوج العام غير محجوب.' })
    } finally {
      setBusy('')
    }
  }

  const save = async () => {
    if (!sb || !uid) { setMsg({ tone: 'err', text: 'سجّل الدخول لحفظ المنتجات في حسابك.' }); return }
    const rows = found.filter((p) => pick.has(p.id)).map((p) => ({ user_id: uid, title: p.title, sku: p.sku, source: 'shopify', source_id: p.id, image_url: p.img || null }))
    if (!rows.length) return
    setBusy('save')
    const r = await sb.from('products').insert(rows)
    setBusy('')
    if (r.error) { setMsg({ tone: 'err', text: 'تعذّر الحفظ. حاول مرة أخرى بعد قليل.' }); return }
    writeStore(domain)
    setMsg({ tone: 'ok', text: `حفظنا ${nProducts(rows.length)} في حسابك.` })
    setFound([])
    onSaved()
  }

  const allOn = found.length > 0 && found.every((p) => pick.has(p.id) || existing.has(p.id))
  return (
    <section className="panel" id="import" aria-labelledby="import-h">
      <div className="panel__head">
        <span className="panel__ico"><Ico name="download" /></span>
        <div>
          <h2 id="import-h">استيراد من متجر شوبيفاي</h2>
          <p className="small muted">الصق رابط المتجر. نقرأ الكتالوج العام وتختار ما تحفظه، بدون تركيب أي تطبيق. ربط سلة قريباً من <Link to="/app/settings#integrations" className="underlined">الإعدادات</Link>.</p>
        </div>
        <button type="button" className="iconbtn" onClick={onClose} aria-label="إغلاق"><Ico name="x" /></button>
      </div>
      <form className="row gap-8 wrapflex" onSubmit={read}>
        <label className="sr-only" htmlFor="imp-url">رابط المتجر</label>
        <input id="imp-url" ref={input} className="input" dir="ltr" inputMode="url" placeholder="https://store.com" value={url} onChange={(e) => setUrl(e.target.value)} style={{ flex: '1 1 260px' }} />
        <button className="btn btn--clay" disabled={busy !== ''}>{busy === 'read' ? <><span className="spin" />جارٍ القراءة…</> : 'اقرأ الكتالوج'}</button>
      </form>
      {msg.text && <p className={`panel__msg${msg.tone ? ' is-' + msg.tone : ''}`} role="status">{msg.text}</p>}
      {found.length > 0 && (
        <>
          <div className="filters__meta">
            <button type="button" className="linkbtn" onClick={() => setPick(allOn ? new Set() : new Set(found.filter((p) => !existing.has(p.id)).map((p) => p.id)))}>
              {allOn ? 'إلغاء تحديد الكل' : 'تحديد الكل'}
            </button>
            <span className="small muted">{pick.size} محدد</span>
          </div>
          <div className="imp-grid">
            {found.map((p) => {
              const had = existing.has(p.id)
              const on = pick.has(p.id)
              return (
                <button key={p.id} type="button" disabled={had} aria-pressed={on} className={`imp${on ? ' is-on' : ''}`}
                  onClick={() => { const n = new Set(pick); if (on) n.delete(p.id); else n.add(p.id); setPick(n) }}>
                  <span className="imp__img">{p.img ? <img src={p.img} alt="" loading="lazy" /> : <Ico name="image" />}</span>
                  <span className="imp__t">{p.title}</span>
                  {had ? <span className="pick__badge">مستورد</span> : on && <span className="pick__check"><Ico name="check" /></span>}
                </button>
              )
            })}
          </div>
          <div className="wizard__actions">
            <span className="small muted">تُحفظ المنتجات المحددة في حسابك ويمكنك إنشاء صورها من «جلسة جديدة».</span>
            <button type="button" className="btn btn--clay" disabled={!pick.size || busy !== ''} onClick={save}>
              {busy === 'save' ? <><span className="spin" />جارٍ الحفظ…</> : pick.size ? `احفظ ${nProducts(pick.size)}` : 'اختر منتجات للحفظ'}
            </button>
          </div>
        </>
      )}
    </section>
  )
}

export function Products() {
  const cl = useCloud()
  const loc = useLocation()
  const [rows, setRows] = useState<Item[] | null>(null)
  const [ids, setIds] = useState<Set<string>>(new Set())
  const [loadErr, setLoadErr] = useState(false)
  const [tab, setTab] = useState<'mine' | 'demo'>('mine')
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('الكل')
  const [sort, setSort] = useState('recent')
  const [showImport, setShowImport] = useState(() => new URLSearchParams(loc.search).has('import'))

  const load = useCallback(() => {
    if (cl.status !== 'in') return
    cl.sb.from('products').select('*').eq('user_id', cl.user!.id).limit(1000).then((r: { error?: unknown; data?: Record<string, unknown>[] }) => {
      if (r.error) { setLoadErr(true); setRows([]); return }
      const list = (r.data || []).map((p) => {
        const img = isHttps(p.image_url) ? p.image_url : ''
        const name = String(p.title || 'منتج')
        const qs = new URLSearchParams({ name, ...(img ? { src: img } : {}) })
        return { id: String(p.id), name, sku: String(p.sku || ''), group: SOURCE_LABEL[String(p.source)] || 'يدوي', img, date: (p.created_at as string) || null, demo: false, studio: `/app/studio?${qs}` }
      })
      setIds(new Set((r.data || []).map((p) => String(p.source_id || '')).filter(Boolean)))
      setRows(list)
    })
  }, [cl])
  useEffect(() => { load() }, [load])
  useEffect(() => { if (cl.status === 'out') setRows([]) }, [cl.status])
  useEffect(() => { if (rows && !rows.length && cl.status !== 'loading') setTab((t) => t) }, [rows, cl.status])

  const demo: Item[] = useMemo(() => demoProducts.map((p) => ({ id: p.id, name: p.name, sku: p.sku, group: p.category, img: p.img, demo: true, studio: `/app/studio?product=${p.id}` })), [])
  const base = tab === 'mine' ? rows || [] : demo
  const groups = useMemo(() => {
    const m = new Map<string, number>()
    base.forEach((p) => m.set(p.group, (m.get(p.group) || 0) + 1))
    return [['الكل', base.length] as [string, number], ...m.entries()]
  }, [base])
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    const out = base.filter((p) => (group === 'الكل' || p.group === group) && (!s || p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s)))
    if (sort === 'name') out.sort((a, b) => a.name.localeCompare(b.name, 'ar'))
    else if (tab === 'mine') out.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
    return out
  }, [base, q, group, sort, tab])
  const switchTab = (t: 'mine' | 'demo') => { setTab(t); setGroup('الكل'); setQ('') }
  const filtersOn = !!q || group !== 'الكل'
  const loading = tab === 'mine' && (cl.status === 'loading' || (cl.status === 'in' && rows === null))

  return (
    <AppShell title="المنتجات">
      {showImport && <ImportPanel sb={cl.sb} uid={cl.user?.id || null} existing={ids} onSaved={() => { setTab('mine'); load() }} onClose={() => setShowImport(false)} />}

      <div className="toolbar">
        <Tabs label="مصدر المنتجات" value={tab} onChange={switchTab} items={[{ id: 'mine', label: 'منتجاتي', n: rows?.length ?? 0 }, { id: 'demo', label: 'منتجات تجريبية', n: demo.length }]} />
        {!showImport && <button className="btn btn--clay btn--sm toolbar__cta" onClick={() => setShowImport(true)}><Ico name="download" />استيراد من متجر</button>}
        <div className="filters" style={{ flex: '1 1 100%' }}>
          <SearchBox value={q} onChange={setQ} placeholder="ابحث بالاسم أو الرمز" label="ابحث في المنتجات" />
          <label className="sr-only" htmlFor="p-sort">الترتيب</label>
          <select id="p-sort" className="select filters__select" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="recent">الأحدث</option>
            <option value="name">الاسم</option>
          </select>
        </div>
      </div>
      {base.length > 0 && (
        <div className="cats">
          {groups.map(([g, n]) => <button key={g} className="chip" aria-pressed={group === g} onClick={() => setGroup(g)}>{g} <span className="chip__n">{n}</span></button>)}
        </div>
      )}
      <div className="filters__meta">
        <span className="small muted">{loading ? 'جارٍ التحميل…' : list.length === base.length ? nProducts(base.length) : `${list.length} من ${nProducts(base.length)}`}</span>
        {filtersOn && <button type="button" className="linkbtn" onClick={() => { setQ(''); setGroup('الكل') }}>مسح الفلاتر</button>}
      </div>

      {loading ? (
        <div className="table-wrap">{[0, 1, 2].map((i) => <div key={i} className="skel-row"><span className="skel skel--thumb" /><span className="skel" style={{ width: '40%' }} /><span className="skel" style={{ width: '15%' }} /></div>)}</div>
      ) : tab === 'mine' && !base.length ? (
        <div className="emptybox">
          <span className="emptybox__ico"><Ico name="box" /></span>
          <b>{loadErr ? 'تعذّر تحميل منتجاتك' : cl.status === 'out' ? 'سجّل الدخول لعرض منتجاتك' : 'لا منتجات في حسابك بعد'}</b>
          <p>{loadErr ? 'تحقق من الاتصال ثم أعد المحاولة.' : 'استورد كتالوج متجرك، أو ابدأ جلسة برفع صورة منتج مباشرة.'}</p>
          <div className="row gap-8 wrapflex" style={{ justifyContent: 'center' }}>
            {loadErr
              ? <button className="btn btn--ghost btn--sm" onClick={() => { setLoadErr(false); setRows(null); load() }}>أعد المحاولة</button>
              : cl.status === 'out'
                ? <Link to="/login" className="btn btn--clay btn--sm">تسجيل الدخول</Link>
                : <button className="btn btn--clay btn--sm" onClick={() => setShowImport(true)}><Ico name="download" />استيراد من متجر</button>}
            <Link to="/app/studio" className="btn btn--ghost btn--sm"><Ico name="upload" />ارفع صورة منتج</Link>
            <button className="btn btn--ghost btn--sm" onClick={() => switchTab('demo')}>جرّب منتجاً تجريبياً</button>
          </div>
        </div>
      ) : !list.length ? (
        <div className="empty-mini"><Ico name="search" /><b>لا منتجات تطابق البحث</b><button type="button" className="btn btn--ghost btn--sm" onClick={() => { setQ(''); setGroup('الكل') }}>مسح الفلاتر</button></div>
      ) : (
        <div className="table-wrap">
          <table className="table ptable">
            <thead><tr><th>المنتج</th><th className="hide-sm">الرمز</th><th className="hide-sm">المصدر</th><th className="hide-sm">أضيف</th><th><span className="sr-only">إجراء</span></th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="dshoot">
                      <span className="dshoot__thumb">{p.img ? <img src={p.img} alt="" loading="lazy" /> : <Ico name="image" />}</span>
                      <span className="dshoot__txt"><b>{p.name}</b><small>{p.group}{p.sku ? <span className="show-sm"> · <span dir="ltr">{p.sku}</span></span> : null}</small></span>
                    </div>
                  </td>
                  <td className="hide-sm"><span dir="ltr" className="muted small">{p.sku || '—'}</span></td>
                  <td className="hide-sm"><span className={`tag${p.demo ? '' : ' tag--pine'}`}>{p.demo ? 'تجريبي' : p.group}</span></td>
                  <td className="hide-sm muted small">{p.demo ? '—' : fmtDate(p.date)}</td>
                  <td style={{ textAlign: 'end' }}><Link to={p.studio} className="btn btn--ghost btn--sm"><Ico name="camera" />أنشئ صوراً</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  )
}

/* ------------------------------------------------------------------ */
/* my images                                                           */
/* ------------------------------------------------------------------ */

type Pic = { id: string; url: string; full?: string; path?: string; pub?: boolean; title: string; sub: string; date?: string | null; demo: boolean }

type Fmt = 'orig' | 'jpg' | 'png' | 'webp'
const FMT_LABEL: Record<Fmt, string> = { orig: 'الأصلي', jpg: 'JPG', png: 'PNG', webp: 'WebP' }
const FMT_MIME: Record<Fmt, string> = { orig: 'image/jpeg', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

// a signed URL dropped into an anchor navigates instead of saving, so every download is
// fetched into a blob first: the browser then honours the file name and saves it to Downloads
async function toFormat(src: string, fmt: Fmt): Promise<Blob> {
  const r = await fetch(src, { cache: 'no-store' })
  if (!r.ok) throw new Error('fetch ' + r.status)
  const raw = await r.blob()
  if (fmt === 'orig') return raw
  const bmp = await createImageBitmap(raw)
  const c = document.createElement('canvas')
  c.width = bmp.width
  c.height = bmp.height
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('canvas')
  ctx.drawImage(bmp, 0, 0)
  const out = await new Promise<Blob | null>((res) => c.toBlob(res, FMT_MIME[fmt], fmt === 'webp' ? 0.9 : fmt === 'jpg' ? 0.92 : undefined))
  bmp.close()
  if (!out) throw new Error('encode')
  return out
}

function saveBlob(blob: Blob, name: string) {
  const u = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = u
  a.download = name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(u), 60000)
}

// the stored file's own extension: the label must say what he actually gets
const extOf = (p: Pic) => {
  const m = /\.(jpe?g|png|webp)(?:\?|$)/i.exec(p.path || p.full || p.url || '')
  return m ? m[1].toLowerCase().replace('jpeg', 'jpg') : 'jpg'
}

const extFor = (blob: Blob, fmt: Fmt) => (fmt !== 'orig' ? fmt : blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg')
const kbSize = (n: number) => `${Math.max(1, Math.round(n / 1024)).toLocaleString('en-US')} كيلوبايت`
const fileFor = (p: Pic, ext: string) => `sadara-${p.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'image'}.${ext}`

export function MyGallery() {
  const cl = useCloud()
  const [mine, setMine] = useState<Pic[] | null>(null)
  const [tab, setTab] = useState<'mine' | 'demo'>('mine')
  const [sort, setSort] = useState('new')
  const [sel, setSel] = useState<string[]>([])
  const [open, setOpen] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [fmt, setFmt] = useState<Fmt>('orig')
  const [busy, setBusy] = useState(false)
  // the saved file name is shown on its own so bidi does not scramble it
  const [saved, setSaved] = useState<{ file: string; size: string } | null>(null)
  const [jobs, setJobs] = useState<Job[]>([])
  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (cl.status === 'out') { setMine([]); return }
    if (cl.status !== 'in') return
    cl.sb.from('images').select('*').eq('user_id', cl.user!.id).order('created_at', { ascending: false }).limit(500)
      .then(async (r: { error?: unknown; data?: Record<string, unknown>[] }) => {
        const rows = r.data || []
        // generated files live in a private bucket: rows carry the storage path, never a public URL
        const paths = rows.flatMap((im) => [String(im.url || ''), String(im.thumb_url || '')]).filter((u) => u && !isHttps(u))
        const signed: Record<string, string> = {}
        if (paths.length) {
          const s = await cl.sb.storage.from('generated').createSignedUrls(paths, 3600)
          ;(s.data || []).forEach((x: { path?: string; signedUrl?: string }) => {
            if (x.path && x.signedUrl) signed[x.path] = x.signedUrl
          })
        }
        setMine(rows.map((im) => {
          const raw = String(im.url || '')
          const path = raw && !isHttps(raw) ? raw : ''
          return {
            id: String(im.id),
            // the grid gets the thumbnail; the full file is signed separately for the viewer and downloads
            url: (() => {
              const tp = String(im.thumb_url || '')
              if (tp && !isHttps(tp)) return signed[tp] || signed[path] || ''
              return isHttps(raw) ? raw : signed[path] || ''
            })(),
            full: isHttps(raw) ? raw : signed[path] || '',
            path,
            pub: !!im.is_public,
            title: im.kind === 'sample' ? 'صورة عيّنة' : 'صورة مولّدة',
            sub: String(im.resolution || '').toUpperCase() === 'SAMPLE' ? 'عيّنة مجانية' : String(im.resolution || ''),
            date: (im.created_at as string) || null,
            demo: false,
          }
        }))
      })
  }, [cl, reload])

  // opening صوري is what marks finished work as seen, on this device and on every other one:
  // the badge is derived from the row, so a reload or a second device sees the same zero
  useEffect(() => {
    if (cl.status !== 'in' || !cl.sb) return
    void (async () => {
      await cl.sb.rpc('mark_jobs_seen')
      jobBadgeStore.set(0)
    })()
  }, [cl])

  // running jobs render as tiles in the grid, so the slot he is waiting for is visible in place
  const prevJobs = useRef<string[]>([])
  useEffect(() => {
    if (cl.status !== 'in' || !cl.sb) { setJobs([]); return }
    let stop = false
    const tick = async () => {
      const since = new Date(Date.now() - 15 * 60000).toISOString()
      const r = await cl.sb.from('jobs').select('*').eq('user_id', cl.user!.id)
        .in('status', ['queued', 'running', 'failed']).eq('cleared', false).gte('created_at', since)
        .order('created_at', { ascending: true })
      if (stop) return
      const now = (r.data || []) as Job[]
      const ids = now.filter((j) => j.status !== 'failed').map((j) => j.id)
      const finished = prevJobs.current.filter((id) => !ids.includes(id))
      prevJobs.current = ids
      setJobs(now)
      if (finished.length) {
        setReload((x) => x + 1)
        invalidateAccount()
        // the badge change makes the bell reload its list, so it must come after the server marks them seen
        await cl.sb.rpc('mark_jobs_seen')
        jobBadgeStore.set(0)
      }
    }
    void tick()
    const t = window.setInterval(tick, 2500)
    return () => { stop = true; window.clearInterval(t) }
  }, [cl])

  const retryJob = async (j: Job) => {
    try {
      const { data: sess } = await cl.sb.auth.getSession()
      const token = sess?.session?.access_token
      if (!token) { setNote('سجّل الدخول لإعادة المحاولة.'); return }
      const r = await fetch(SB_URL + '/functions/v1/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + token },
        // the server reuses the failed job's photo, shape, quality and garment
        body: JSON.stringify({ retry_job: j.id })
      })
      const out = await r.json()
      if (!out.ok) { setNote(out.reason === 'credits' ? 'الرصيد لا يكفي لإعادة المحاولة.' : 'تعذّرت إعادة المحاولة.'); return }
      // the old failure must stop rendering the moment the retry is accepted: it becomes the running tile
      await cl.sb.rpc('dismiss_job', { p_id: j.id })
      invalidateAccount()
      setJobs((prev) => [
        ...prev.filter((x) => x.id !== j.id),
        { ...j, id: String(out.job_id), status: 'queued', stage: 'queued', stage_at: new Date().toISOString(), error: null, cleared: false }
      ])
      setNote('أُعيد تشغيل الطلب.')
    } catch { setNote('تعذّرت إعادة المحاولة.') }
  }

  const demo: Pic[] = useMemo(() => looks.map((l) => ({ id: l.id, url: l.img, title: l.garment, sub: l.bg, demo: true })), [])
  const list = useMemo(() => {
    const b = [...(tab === 'mine' ? mine || [] : demo)]
    if (sort === 'old') b.reverse()
    return b
  }, [tab, mine, demo, sort])
  const loading = tab === 'mine' && mine === null
  const switchTab = (t: 'mine' | 'demo') => { setTab(t); setSel([]); setNote('') }
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  // gallery is opt-in: an image stays private until its owner publishes it
  const setPublic = async (p: Pic) => {
    const next = !p.pub
    const r = await cl.sb.rpc('set_image_public', { p_image: p.id, p_public: next })
    if (r.error) { setNote('تعذّر تحديث ظهور الصورة. حاول مرة أخرى.'); return }
    setMine((m) => (m || []).map((x) => (x.id === p.id ? { ...x, pub: next } : x)))
    setNote(next ? 'الصورة الآن ظاهرة في المعرض العام.' : 'الصورة خاصة مرة أخرى.')
  }

  const download = async (items: Pic[]) => {
    const ok = items.filter((p) => p.url)
    const skipped = items.length - ok.length
    if (!ok.length) { setNote('العيّنات المحددة بلا ملفات قابلة للتنزيل.'); return }
    if (busy) return
    setBusy(true)
    setSaved(null)
    setNote(fmt === 'orig' ? 'جارٍ تجهيز الملف…' : `جارٍ تحويل ${nImages(ok.length)} إلى ${FMT_LABEL[fmt]}…`)
    let total = 0
    let done = 0
    let last = ''
    for (const p of ok) {
      try {
        const blob = await toFormat(p.full || p.url, fmt)
        last = fileFor(p, extFor(blob, fmt))
        total += blob.size
        done += 1
        saveBlob(blob, last)
        // one save at a time: a burst of downloads gets blocked on a phone
        if (done < ok.length) await new Promise((x) => window.setTimeout(x, 600))
      } catch {
        /* a file that fails to convert is skipped; the rest still download */
      }
    }
    setBusy(false)
    if (!done) { setNote('تعذّر تجهيز الملف. حاول مرة أخرى.'); return }
    const extNow = (last.split('.').pop() || '').toUpperCase()
    if (done === 1) { setSaved({ file: last, size: kbSize(total) }); setNote('') }
    else setNote(`تم تنزيل ${nImages(done)} بصيغة ${fmt === 'orig' ? extNow : FMT_LABEL[fmt]} (${kbSize(total)}).${skipped ? ` ${skipped} عيّنات بدون ملف تم تخطيها.` : ''}`)
  }

  // the phone's back button closes the viewer: opening pushes one history entry, closing consumes it
  const lbOpen = open !== null
  useEffect(() => {
    if (!lbOpen) return
    let closedByPop = false
    window.history.pushState({ sdLb: true }, '')
    const onPop = () => { closedByPop = true; setOpen(null); setNote(''); setSaved(null) }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      if (!closedByPop) window.history.back()
    }
  }, [lbOpen])

  // lightbox keyboard: Esc closes, arrows move (RTL: left = next)
  useEffect(() => {
    if (open === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(null); setNote(''); setSaved(null) }
      if (e.key === 'ArrowLeft') setOpen((i) => (i === null ? i : Math.min(list.length - 1, i + 1)))
      if (e.key === 'ArrowRight') setOpen((i) => (i === null ? i : Math.max(0, i - 1)))
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, list.length])

  const cur = open !== null ? list[open] : null
  const picked = list.filter((p) => sel.includes(p.id))
  const pickedExts = [...new Set(picked.map(extOf))]
  const origLabel = pickedExts.length === 1 ? `الأصلي (${pickedExts[0].toUpperCase()})` : 'الأصلي'
  // a format the original already is would only repeat «الأصلي», so it is left out (the viewer, or a selection of one format)
  const ctxExts = cur ? [extOf(cur)] : pickedExts
  const fmtOpts = (Object.keys(FMT_LABEL) as Fmt[]).filter((f) => f === 'orig' || !(ctxExts.length === 1 && ctxExts[0] === f))
  const fmtKey = fmtOpts.join()
  useEffect(() => { if (!fmtKey.split(',').includes(fmt)) setFmt('orig') }, [fmtKey, fmt])
  // closing the viewer clears its confirmation too: the message belongs to the viewer that showed it
  const closeLb = () => { setOpen(null); setNote(''); setSaved(null) }
  // the file name is Latin, so it gets its own LTR isolate inside the Arabic sentence
  const noteView = saved
    ? <>تم تنزيل <bdi dir="ltr">{saved.file}</bdi> ({saved.size}).</>
    : note
  return (
    <AppShell title="صوري">
      <div className="toolbar">
        <Tabs label="الصور" value={tab} onChange={switchTab} items={[{ id: 'mine', label: 'صوري', n: mine?.length ?? 0 }, { id: 'demo', label: 'أمثلة من الاستوديو', n: demo.length }]} />
      </div>

      {list.length > 0 && (
        <div className="selbar">
          <span className="small muted">{sel.length ? `${nImages(sel.length)} محددة` : nImages(list.length)}</span>
          <button type="button" className="linkbtn" onClick={() => setSel(sel.length === list.length ? [] : list.map((p) => p.id))}>{sel.length === list.length ? 'إلغاء التحديد' : 'تحديد الكل'}</button>
          <span className="selbar__end">
            {/* the download action appears only once something is selected: no dead buttons */}
            {sel.length > 0 ? (
              <>
                <label className="sr-only" htmlFor="g-fmt">صيغة التنزيل</label>
                <select id="g-fmt" className="select selbar__fmt" value={fmt} onChange={(e) => setFmt(e.target.value as Fmt)}>
                  {fmtOpts.map((f) => (
                    <option key={f} value={f}>{f === 'orig' ? origLabel : FMT_LABEL[f]}</option>
                  ))}
                </select>
                <button type="button" className="btn btn--clay btn--sm" disabled={busy} onClick={() => download(list.filter((p) => sel.includes(p.id)))}>
                  <Ico name="download" />{busy ? 'جارٍ التجهيز…' : `تنزيل (${sel.length})`}
                </button>
              </>
            ) : (
              <>
                <label className="sr-only" htmlFor="g-sort">الترتيب</label>
                <select id="g-sort" className="select selbar__sort" value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="new">الأحدث أولاً</option>
                  <option value="old">الأقدم أولاً</option>
                </select>
              </>
            )}
          </span>
        </div>
      )}
      {/* while the viewer is open its own confirmation is the only one: never two, never a clipped leftover */}
      {noteView && !cur && <div className="notice" role="status" style={{ marginBottom: 14 }}>{noteView}</div>}

      {loading ? (
        <div className="gal">{[0, 1, 2, 3].map((i) => <div key={i} className="gal__item"><span className="skel" style={{ position: 'absolute', inset: 0, borderRadius: 0 }} /></div>)}</div>
      ) : !list.length ? (
        <div className="emptybox">
          <span className="emptybox__ico"><Ico name="image" /></span>
          <b>{cl.status === 'out' ? 'سجّل الدخول لعرض صورك' : 'لا صور بعد'}</b>
          <p>الصور التي تنشئها في الاستوديو تظهر هنا، وتُحفظ 90 يوماً في باقتك الحالية.</p>
          <div className="row gap-8 wrapflex" style={{ justifyContent: 'center' }}>
            <Link to="/app/studio" className="btn btn--clay btn--sm"><Ico name="plus" />جلسة تصوير جديدة</Link>
            <button className="btn btn--ghost btn--sm" onClick={() => switchTab('demo')}>شاهد أمثلة</button>
          </div>
        </div>
      ) : (
        <div className="gal">
          {jobs.map((j) => (
            <div key={j.id} className={`gal__item gal__job${j.status === 'failed' ? ' is-failed' : ''}`}>
              <div className="gal__jobbox">
                {j.status === 'failed' ? (
                  <>
                    <Ico name="info" />
                    <b>تعذّر التوليد</b>
                    <small className="gal__err">لم تكتمل الصورة، ولم يُخصم رصيد.</small>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => retryJob(j)}>أعد المحاولة</button>
                  </>
                ) : (
                  <>
                    <span className="spin" />
                    <b>{jobStageLabel(j)}</b>
                    <small>{jobPct(j)}%</small>
                    <div className="gal__bar"><i style={{ width: `${jobPct(j)}%` }} /></div>
                  </>
                )}
              </div>
              <div className="gal__cap"><b>{j.pose || 'إطلالة جديدة'}</b><small>{j.quality || ''}</small></div>
            </div>
          ))}
          {list.map((p, i) => {
            const on = sel.includes(p.id)
            return (
              <div key={p.id} className={`gal__item${on ? ' is-on' : ''}`}>
                <button type="button" className="gal__open" onClick={() => { setNote(''); setSaved(null); setOpen(i) }} aria-label={`عرض ${p.title}`}>
                  {p.url ? <img src={p.url} alt="" loading="lazy" /> : <span className="gal__ph"><Ico name="image" /><small>عيّنة بدون ملف</small></span>}
                </button>
                <button type="button" className="gal__sel" aria-pressed={on} aria-label={on ? 'إلغاء التحديد' : 'تحديد'} onClick={() => toggle(p.id)}>{on && <Ico name="check" />}</button>
                {!p.demo && (
                  <button type="button" className={'gal__pub' + (p.pub ? ' is-on' : '')} aria-pressed={!!p.pub} aria-label={p.pub ? 'إخفاء من المعرض العام' : 'إظهار في المعرض العام'} onClick={() => setPublic(p)}>
                    <small>{p.pub ? 'في المعرض' : 'خاصة'}</small>
                  </button>
                )}
                <div className="gal__cap"><b>{p.title}</b><small>{p.demo ? p.sub : `${fmtDate(p.date)}${p.sub ? ' · ' + p.sub : ''}`}</small></div>
              </div>
            )
          })}
        </div>
      )}
      <p className="tiny muted" style={{ marginTop: 14 }}>تُحفظ الصور 90 يوماً في باقتك الحالية. {tab === 'demo' && 'الأمثلة للعرض فقط وليست من حسابك.'}</p>

      {cur && createPortal(
        <div className="lb" role="dialog" aria-modal="true" aria-label={cur.title} onMouseDown={(e) => { if (e.target === e.currentTarget) { setOpen(null); setNote(''); setSaved(null) } }}>
          <div className="lb__box">
            <div className="lb__img">
              {cur.url ? <img src={cur.full || cur.url} alt={cur.title} /> : <span className="gal__ph"><Ico name="image" /><small>عيّنة بدون ملف</small></span>}
            </div>
            {/* the save confirmation has to show where the button was pressed, not behind the overlay */}
            {noteView && <p className="lb__note" role="status">{noteView}</p>}
            <div className="lb__bar">
              <div><b>{cur.title}</b><small>{cur.demo ? cur.sub : fmtDate(cur.date)}</small></div>
              <div className="row gap-8">
                <button type="button" className="iconbtn" onClick={() => setOpen(Math.max(0, open! - 1))} disabled={open === 0} aria-label="السابقة"><Ico name="arrowLeft" className="flip" /></button>
                <button type="button" className="iconbtn" onClick={() => setOpen(Math.min(list.length - 1, open! + 1))} disabled={open === list.length - 1} aria-label="التالية"><Ico name="arrowLeft" /></button>
                <label className="sr-only" htmlFor="lb-fmt">صيغة التنزيل</label>
                <select id="lb-fmt" className="select lb__fmt" value={fmt} onChange={(e) => setFmt(e.target.value as Fmt)}>
                  {fmtOpts.map((f) => (
                    <option key={f} value={f}>{f === 'orig' ? `الأصلي (${extOf(cur).toUpperCase()})` : FMT_LABEL[f]}</option>
                  ))}
                </select>
                <button type="button" className="btn btn--clay btn--sm" disabled={!cur.url || busy} onClick={() => download([cur])}><Ico name="download" />{busy ? '…' : 'تنزيل'}</button>
                <button type="button" className="iconbtn" onClick={closeLb} aria-label="إغلاق" autoFocus><Ico name="x" /></button>
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </AppShell>
  )
}

/* ------------------------------------------------------------------ */
/* settings                                                            */
/* ------------------------------------------------------------------ */

type Msg = { tone: 'ok' | 'err' | ''; text: string }
function Status({ m }: { m: Msg }) {
  if (!m.text) return null
  return <p className={`panel__msg${m.tone ? ' is-' + m.tone : ''}`} role={m.tone === 'err' ? 'alert' : 'status'}>{m.text}</p>
}

const SECTIONS = [
  { id: 'account', label: 'الحساب', icon: 'users' },
  { id: 'password', label: 'كلمة المرور', icon: 'shield' },
  { id: 'integrations', label: 'التكاملات', icon: 'plug' },
  { id: 'studio', label: 'تفضيلات الاستوديو', icon: 'camera' },
  { id: 'security', label: 'الجلسات والأمان', icon: 'logout' },
]

function AccountSection({ sb, uid, email }: { sb: Sb | null; uid: string | null; email: string }) {
  const [name, setName] = useState('')
  const [saved, setSaved] = useState('')
  const [plan, setPlan] = useState('')
  const [nMsg, setNMsg] = useState<Msg>({ tone: '', text: '' })
  const [busy, setBusy] = useState('')

  useEffect(() => {
    if (!sb || !uid) return
    sb.from('profiles').select('full_name,plan').eq('id', uid).maybeSingle().then((r: { data?: { full_name?: string; plan?: string } | null }) => {
      setName(r.data?.full_name || ''); setSaved(r.data?.full_name || ''); setPlan(r.data?.plan || '')
    })
  }, [sb, uid])

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault()
    const v = name.trim().replace(/\s+/g, ' ')
    if (v.length < 2 || v.length > 60) { setNMsg({ tone: 'err', text: 'اكتب اسماً من 2 إلى 60 حرفاً.' }); return }
    setBusy('name')
    const r = await sb.rpc('set_my_name', { p_name: v })
    setBusy('')
    if (r.error) { setNMsg({ tone: 'err', text: 'تعذّر حفظ الاسم. حاول مرة أخرى.' }); return }
    setSaved(v); setName(v)
    window.dispatchEvent(new CustomEvent('sd:profile', { detail: { name: v } }))
    setNMsg({ tone: 'ok', text: 'تم حفظ الاسم.' })
  }

  const PLAN: Record<string, string> = { free: 'المجانية', starter: 'المبتدئة', pro: 'الاحترافية', business: 'الأعمال' }
  return (
    <section className="set" id="account" aria-labelledby="account-h">
      <header className="set__head"><h2 id="account-h">الحساب</h2><p>الاسم يظهر في قائمة حسابك وفي الفواتير.</p></header>
      <form className="set__body" onSubmit={saveName}>
        <div className="field">
          <label htmlFor="s-name">الاسم أو اسم المتجر</label>
          <input id="s-name" className="input" autoComplete="name" maxLength={60} value={name} onChange={(e) => { setName(e.target.value); setNMsg({ tone: '', text: '' }) }} />
        </div>
        <Status m={nMsg} />
        <div className="set__foot"><button className="btn btn--clay btn--sm" disabled={busy !== '' || !sb || name.trim() === saved}>{busy === 'name' ? 'جارٍ الحفظ…' : 'حفظ الاسم'}</button></div>
      </form>
      {/* changing the address is off: the owner removed it, and the auth setting refuses it too */}
      <div className="set__body set__row">
        <span><b>البريد الإلكتروني</b><small className="muted" dir="ltr">{email || '—'}</small></span>
      </div>
      <div className="set__body set__row">
        <span><b>الباقة</b><small className="muted">{PLAN[plan] || plan || '—'}</small></span>
        <Link to="/app/billing" className="btn btn--ghost btn--sm">إدارة الاشتراك</Link>
      </div>
    </section>
  )
}

function strength(p: string) {
  let s = 0
  if (p.length >= 8) s++
  if (p.length >= 12) s++
  if (/[a-z]/i.test(p) && /\d/.test(p)) s++
  if (/[^a-z0-9]/i.test(p)) s++
  return s
}

function PasswordSection({ sb, email }: { sb: Sb | null; email: string }) {
  const [cur, setCur] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [m, setM] = useState<Msg>({ tone: '', text: '' })
  const s = strength(pw)
  const LABEL = ['ضعيفة جداً', 'ضعيفة', 'متوسطة', 'جيدة', 'قوية']

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!cur) { setM({ tone: 'err', text: 'اكتب كلمة المرور الحالية.' }); return }
    if (pw.length < 8) { setM({ tone: 'err', text: 'كلمة المرور الجديدة 8 أحرف على الأقل.' }); return }
    if (!(/[a-z]/i.test(pw) && /\d/.test(pw))) { setM({ tone: 'err', text: 'استخدم حروفاً وأرقاماً معاً.' }); return }
    if (pw !== pw2) { setM({ tone: 'err', text: 'التأكيد لا يطابق كلمة المرور الجديدة.' }); return }
    if (pw === cur) { setM({ tone: 'err', text: 'اختر كلمة مرور مختلفة عن الحالية.' }); return }
    setBusy(true)
    // confirm the current password first, so an unattended open session cannot change it
    const re = await sb.auth.signInWithPassword({ email, password: cur })
    if (re.error) { setBusy(false); setM({ tone: 'err', text: 'كلمة المرور الحالية غير صحيحة.' }); return }
    const r = await sb.auth.updateUser({ password: pw })
    setBusy(false)
    if (r.error) { setM({ tone: 'err', text: 'تعذّر تغيير كلمة المرور. حاول مرة أخرى.' }); return }
    setCur(''); setPw(''); setPw2('')
    setM({ tone: 'ok', text: 'تم تغيير كلمة المرور.' })
  }

  const type = show ? 'text' : 'password'
  return (
    <section className="set" id="password" aria-labelledby="password-h">
      <header className="set__head"><h2 id="password-h">كلمة المرور</h2><p>8 أحرف على الأقل، بحروف وأرقام.</p></header>
      <form className="set__body" onSubmit={submit}>
        {/* hidden username helps password managers attach the new password to the right account */}
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <div className="field">
          <label htmlFor="s-cur">كلمة المرور الحالية</label>
          <input id="s-cur" className="input" type={type} dir="ltr" autoComplete="current-password" value={cur} onChange={(e) => { setCur(e.target.value); setM({ tone: '', text: '' }) }} />
        </div>
        <div className="grid2">
          <div className="field">
            <label htmlFor="s-new">كلمة المرور الجديدة</label>
            <input id="s-new" className="input" type={type} dir="ltr" autoComplete="new-password" value={pw} onChange={(e) => { setPw(e.target.value); setM({ tone: '', text: '' }) }} aria-describedby="s-strength" />
            {pw && <div id="s-strength" className={`pwm pwm--${s}`}><i /><i /><i /><i /><span>{LABEL[s]}</span></div>}
          </div>
          <div className="field">
            <label htmlFor="s-new2">تأكيد كلمة المرور</label>
            <input id="s-new2" className="input" type={type} dir="ltr" autoComplete="new-password" value={pw2} onChange={(e) => { setPw2(e.target.value); setM({ tone: '', text: '' }) }} />
          </div>
        </div>
        <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> إظهار كلمات المرور</label>
        <Status m={m} />
        <div className="set__foot"><button className="btn btn--clay btn--sm" disabled={busy || !sb || !email}>{busy ? 'جارٍ التغيير…' : 'تغيير كلمة المرور'}</button></div>
      </form>
    </section>
  )
}

function IntegrationsSection() {
  const nav = useNavigate()
  const [store, setStore] = useState(readStore())
  const apps = [
    { id: 'shopify', name: 'شوبيفاي', d: 'استيراد المنتجات من الكتالوج العام لمتجرك عبر رابطه، بدون تركيب تطبيق.', on: true },
    { id: 'salla', name: 'سلة', d: 'تطبيق داخل لوحة سلة: اختر المنتجات، أنشئ الصور، وأرجعها إلى صفحة المنتج.', on: false },
    { id: 'api', name: 'واجهة برمجية (API)', d: 'للوكالات والأنظمة: إنشاء الجلسات وإدارة الرصيد عبر REST بمفاتيح لكل فريق.', on: false },
  ]
  return (
    <section className="set" id="integrations" aria-labelledby="integrations-h">
      <header className="set__head"><h2 id="integrations-h">التكاملات</h2><p>اربط متجرك لتستورد المنتجات بدل إدخالها يدوياً.</p></header>
      <div className="set__body">
        <div className="intg">
          {apps.map((a) => (
            <div key={a.id} className={`intg__card${a.on ? '' : ' is-soon'}`}>
              <div className="intg__top">
                <span className={`intg__logo intg__logo--${a.id}`} aria-hidden="true">{a.id === 'api' ? <Ico name="plug" /> : a.name.slice(0, 1)}</span>
                <b>{a.name}</b>
                <span className={`tag${a.on ? (a.id === 'shopify' && store ? ' tag--pine' : '') : ''}`}>{a.on ? (store ? 'متصل' : 'متاح') : 'قريباً'}</span>
              </div>
              <p>{a.d}</p>
              {a.id === 'shopify' && store && <div className="intg__store"><Ico name="store" /><span dir="ltr">{store}</span></div>}
              <div className="intg__act">
                {a.id === 'shopify' ? (
                  <>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => nav('/app/products?import=1')}><Ico name="download" />{store ? 'استيراد مرة أخرى' : 'استيراد المنتجات'}</button>
                    {store && <button type="button" className="linkbtn" onClick={() => { writeStore(''); setStore('') }}>فصل المتجر</button>}
                  </>
                ) : (
                  <button type="button" className="btn btn--ghost btn--sm" disabled>قريباً</button>
                )}
              </div>
            </div>
          ))}
        </div>
        <p className="tiny muted" style={{ marginTop: 10 }}>فصل المتجر يزيله من هذا الجهاز فقط، ولا يحذف المنتجات المستوردة.</p>
      </div>
    </section>
  )
}

function StudioSection() {
  const [p, setP] = useState(readPrefs())
  const [m, setM] = useState<Msg>({ tone: '', text: '' })
  const set = (k: 'quality' | 'bg', v: string) => { const n = { ...p, [k]: v }; setP(n); writePrefs(n); setM({ tone: 'ok', text: 'تم الحفظ. تُطبَّق في الجلسة القادمة.' }) }
  return (
    <section className="set" id="studio" aria-labelledby="studio-h">
      <header className="set__head"><h2 id="studio-h">تفضيلات الاستوديو</h2><p>الاختيارات الافتراضية عند بدء جلسة جديدة. تُحفظ على هذا الجهاز.</p></header>
      <div className="set__body grid2">
        <div className="field">
          <label htmlFor="s-q">الجودة الافتراضية</label>
          <select id="s-q" className="select" value={p.quality || '2K'} onChange={(e) => set('quality', e.target.value)}>
            <option value="HD">HD · 30 رصيداً للصورة</option>
            <option value="2K">2K · 30 رصيداً للصورة</option>
            <option value="4K">4K · 60 رصيداً للصورة</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="s-bg">الخلفية الافتراضية</label>
          <select id="s-bg" className="select" value={p.bg || BGS[0].id} onChange={(e) => set('bg', e.target.value)}>
            {BGS.map((b) => <option key={b.id} value={b.id}>{b.id} · {b.kind}</option>)}
          </select>
        </div>
      </div>
      <div className="set__body" style={{ paddingTop: 0 }}><Status m={m} /></div>
    </section>
  )
}


// the sessions list needs plain words, not a user-agent string
function deviceOf(ua: string) {
  const s = ua || ''
  const browser = /Edg\//.test(s) ? 'Edge' : /OPR\//.test(s) ? 'Opera' : /Firefox\//.test(s) ? 'Firefox' : /Chrome\//.test(s) ? 'Chrome' : /Safari\//.test(s) ? 'Safari' : 'متصفح'
  const os = /iPhone|iPad|iPod/.test(s) ? 'iOS' : /Android/.test(s) ? 'Android' : /Mac OS X/.test(s) ? 'macOS' : /Windows/.test(s) ? 'Windows' : /Linux/.test(s) ? 'Linux' : ''
  return os ? browser + ' · ' + os : browser
}

function sinceLabel(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (m < 1) return 'الآن'
  if (m < 60) return `قبل ${m} دقيقة`
  const h = Math.round(m / 60)
  if (h < 24) return `قبل ${h} ساعة`
  const d = Math.round(h / 24)
  return d === 1 ? 'قبل يوم' : `قبل ${d} أيام`
}

type Session = { id: string; user_agent: string; ip: string; created_at: string; updated_at: string; is_current: boolean }

function SecuritySection({ sb }: { sb: Sb | null }) {
  const [arm, setArm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [m, setM] = useState<Msg>({ tone: '', text: '' })
  const [sessions, setSessions] = useState<Session[] | null>(null)
  const [revoking, setRevoking] = useState('')
  useEffect(() => { if (!arm) return; const t = window.setTimeout(() => setArm(false), 5000); return () => window.clearTimeout(t) }, [arm])

  const loadSessions = useCallback(async () => {
    if (!sb) return
    const r = await sb.rpc('my_sessions')
    setSessions(r.error ? [] : ((r.data || []) as Session[]))
  }, [sb])
  useEffect(() => { void loadSessions() }, [loadSessions])

  const revoke = async (id: string) => {
    setRevoking(id)
    const r = await sb.rpc('revoke_my_session', { p_id: id })
    setRevoking('')
    if (r.error) { setM({ tone: 'err', text: 'تعذّر إنهاء الجلسة. حاول مرة أخرى.' }); return }
    setM({ tone: 'ok', text: 'أُنهيت الجلسة.' })
    void loadSessions()
  }
  const everywhere = async () => {
    if (!arm) { setArm(true); return }
    setBusy(true)
    const r = await sb.auth.signOut({ scope: 'global' })
    if (r?.error) { setBusy(false); setArm(false); setM({ tone: 'err', text: 'تعذّر تسجيل الخروج. حاول مرة أخرى.' }); return }
    try { Object.keys(localStorage).filter((k) => k.startsWith('sadara.')).forEach((k) => localStorage.removeItem(k)) } catch { /* ignore */ }
    location.replace('/login')
  }
  return (
    <section className="set" id="security" aria-labelledby="security-h">
      <header className="set__head"><h2 id="security-h">الجلسات والأمان</h2><p>إن فقدت جهازاً أو شككت في دخول غيرك، سجّل الخروج من كل الأجهزة ثم غيّر كلمة المرور.</p></header>
      <div className="set__body" style={{ display: 'block' }}>
        <b style={{ display: 'block', marginBottom: 4 }}>الجلسات المفتوحة</b>
        <small className="muted">كل جهاز مسجّل الدخول بحسابك الآن. أنهِ أي جلسة لا تعرفها.</small>
        <div className="sesslist" style={{ marginTop: 10 }}>
          {sessions === null && <span className="skel skel--txt" aria-hidden="true" />}
          {sessions !== null && sessions.length === 0 && <small className="muted">لا جلسات أخرى.</small>}
          {(sessions || []).map((s) => (
            <div key={s.id} className="sessrow">
              <span className="sessrow__main">
                <b>{deviceOf(s.user_agent)}{s.is_current && <span className="tag tag--clay" style={{ marginInlineStart: 8 }}>هذا الجهاز</span>}</b>
                <small className="muted">{sinceLabel(s.updated_at)}{s.ip ? ` · ${s.ip}` : ''}</small>
              </span>
              {!s.is_current && (
                <button type="button" className="btn btn--ghost btn--sm" disabled={revoking === s.id} onClick={() => revoke(s.id)}>
                  {revoking === s.id ? '…' : 'إنهاء'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="set__body set__row">
        <span><b>تسجيل الخروج من كل الأجهزة</b><small className="muted">ينهي كل الجلسات المفتوحة، بما فيها هذا الجهاز.</small></span>
        <button type="button" className={`btn btn--sm ${arm ? 'btn--danger' : 'btn--ghost'}`} disabled={busy || !sb} onClick={everywhere}>
          {busy ? 'جارٍ الخروج…' : arm ? 'اضغط مرة أخرى للتأكيد' : 'خروج من كل الأجهزة'}
        </button>
      </div>
      <div className="set__body"><Status m={m} /></div>
    </section>
  )
}

export function Settings() {
  const cl = useCloud()
  const loc = useLocation()
  const [active, setActive] = useState('account')

  // jump to #section on load (links from the sidebar and products page)
  useEffect(() => {
    const id = loc.hash.slice(1)
    if (!id) return
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }, [loc.hash])

  // highlight the section in view
  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[]
    const io = new IntersectionObserver((es) => {
      const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (v) setActive(v.target.id)
    }, { rootMargin: '-80px 0px -60% 0px' })
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [])

  const sb = cl.status === 'in' ? cl.sb : null
  const email = cl.user?.email || ''
  return (
    <AppShell title="الإعدادات">
      {cl.status === 'out' && <div className="notice notice--warn" style={{ marginBottom: 16 }}>سجّل الدخول لتعديل بيانات حسابك. <Link to="/login" className="underlined">تسجيل الدخول</Link></div>}
      <div className="setwrap">
        <nav className="setnav" aria-label="أقسام الإعدادات">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className={active === s.id ? 'is-active' : ''} aria-current={active === s.id ? 'true' : undefined}
              onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); history.replaceState(null, '', `#${s.id}`); setActive(s.id) }}>
              <Ico name={s.icon} />{s.label}
            </a>
          ))}
        </nav>
        <div className="setmain">
          <AccountSection sb={sb} uid={cl.user?.id || null} email={email} />
          <PasswordSection sb={sb} email={email} />
          <IntegrationsSection />
          <StudioSection />
          <SecuritySection sb={sb} />
        </div>
      </div>
    </AppShell>
  )
}

/* ------------------------------------------------------------------ */
/* billing                                                             */
/* ------------------------------------------------------------------ */

type Move = { id: string; delta: number; label: string; date: string | null }

/** Turns a ledger reason code into Arabic; unknown codes fall back to add/charge. */
function moveLabel(raw: unknown, delta: number) {
  const k = String(raw || '').toLowerCase()
  const MAP: Record<string, string> = {
    signup: 'رصيد الترحيب', welcome: 'رصيد الترحيب', grant: 'رصيد مضاف', bonus: 'رصيد هدية', admin: 'تعديل من الإدارة',
    admin_add: 'تعديل من الإدارة', monthly: 'تجديد الرصيد الشهري', renewal: 'تجديد الرصيد الشهري', refund: 'استرجاع رصيد',
    session: 'جلسة تصوير', image: 'صورة مولّدة', generate: 'صورة مولّدة', generation: 'صورة مولّدة', sample: 'عيّنة مجانية', purchase: 'شراء رصيد',
  }
  for (const key of Object.keys(MAP)) if (k.includes(key)) return MAP[key]
  return delta >= 0 ? 'رصيد مضاف' : 'خصم رصيد'
}

export function Billing() {
  const { cl, acct } = useAccount()
  const [moves, setMoves] = useState<Move[] | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  const [note, setNote] = useState('')

  useEffect(() => {
    if (cl.status === 'out') { setMoves([]); return }
    if (cl.status !== 'in') return
    cl.sb.from('credit_ledger').select('*').eq('user_id', cl.user!.id).order('created_at', { ascending: false }).limit(50)
      .then((r: { error?: unknown; data?: Record<string, unknown>[] }) => {
        if (r.error) { setMoves([]); return }
        setMoves((r.data || []).map((m, i) => {
          const delta = Number(m.delta) || 0
          return { id: String(m.id ?? i), delta, label: moveLabel(m.reason ?? m.kind ?? m.source ?? m.note, delta), date: (m.created_at as string) || null }
        }))
      })
  }, [cl])

  const cur = planInfo(acct?.plan || 'free')
  const credits = acct?.credits ?? 0
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0)
  const usedMonth = (moves || []).filter((m) => m.delta < 0 && m.date && new Date(m.date) >= monthStart).reduce((a, m) => a - m.delta, 0)
  const pct = cur.allowance ? Math.min(100, Math.round((credits / cur.allowance) * 100)) : 0
  const target = pick && pick !== cur.id ? plans.find((p) => p.id === pick) : null
  const up = target ? target.monthly > cur.monthly : false

  return (
    <AppShell title="الاشتراك والرصيد">
      {cl.status === 'out' && <div className="notice notice--warn" style={{ marginBottom: 16 }}>سجّل الدخول لعرض باقتك ورصيدك. <Link to="/login" className="underlined">تسجيل الدخول</Link></div>}
      <div className="bill">
        <section className="bill__card" aria-labelledby="bill-plan">
          <div className="row between">
            <h2 id="bill-plan">باقتك</h2>
            {acct && <span className="tag tag--pine">نشطة</span>}
          </div>
          {!acct ? (
            <div style={{ display: 'grid', gap: 10, marginTop: 14 }}><span className="skel" style={{ width: '50%', height: 22 }} /><span className="skel" style={{ width: '80%' }} /><span className="skel" /></div>
          ) : (
            <>
              <div className="bill__plan">
                <b>{cur.name}</b>
                <span>{cur.monthly ? <><span dir="ltr">${cur.monthly}</span> / شهر</> : 'مجاناً'}</span>
              </div>
              <div className="bill__bal">
                <div><small>الرصيد المتبقي</small><b>{credits}</b></div>
                <div><small>الرصيد الشهري</small><span>{cur.allowance}</span></div>
                <div><small>مستخدم هذا الشهر</small><span>{moves ? usedMonth : '—'}</span></div>
              </div>
              <div className="meter" role="img" aria-label={`متبقٍ ${pct}% من الرصيد الشهري`}><i style={{ width: `${pct}%` }} /></div>
              <p className="tiny muted" style={{ marginTop: 8 }}>
                يكفي رصيدك لنحو {Math.floor(credits / 30)} صورة بجودة HD أو 2K، أو {Math.floor(credits / 60)} بدقة 4K.
              </p>
            </>
          )}
        </section>

        <section className="bill__card" aria-labelledby="bill-change">
          <h2 id="bill-change">الباقات</h2>
          <div className="bill__plans" role="radiogroup" aria-label="اختر باقة">
            {plans.map((p) => {
              const isCur = acct && p.id === cur.id
              const on = (pick ?? cur.id) === p.id
              return (
                <button key={p.id} type="button" role="radio" aria-checked={on} className={`bill__opt${on ? ' is-on' : ''}`} onClick={() => { setPick(p.id); setNote('') }}>
                  <span><b>{p.name}</b><small>{p.credits}</small></span>
                  <span className="bill__price">{p.monthly ? <span dir="ltr">${p.monthly}</span> : 'مجاناً'}{p.monthly ? <small>/ شهر</small> : null}</span>
                  {isCur && <span className="tag">باقتك</span>}
                </button>
              )
            })}
          </div>
          {target && (
            <div className="bill__cta">
              <button type="button" className="btn btn--clay btn--block" onClick={() => setNote('الدفع غير مفعّل بعد. سنفتح تغيير الباقة فور ربط بوابة الدفع، ولن يُخصم منك شيء الآن.')}>
                {up ? `الترقية إلى ${target.name}` : `التحويل إلى ${target.name}`}
              </button>
            </div>
          )}
          <p className={note ? 'notice' : 'tiny muted'} style={{ marginTop: 12 }} role="status">{note || 'قارن المزايا كاملة في صفحة الباقات.'} {!note && <Link to="/pricing" className="underlined">عرض الباقات</Link>}</p>
        </section>
      </div>

      <h2 className="bill__h">حركة الرصيد</h2>
      <div className="table-wrap">
        {moves === null ? (
          [0, 1, 2].map((i) => <div key={i} className="skel-row"><span className="skel" style={{ width: '20%' }} /><span className="skel" style={{ width: '40%' }} /><span className="skel" style={{ width: '10%' }} /></div>)
        ) : !moves.length ? (
          <div className="table__empty"><b>لا حركات رصيد بعد</b><span>كل إضافة أو خصم من رصيدك يظهر هنا.</span></div>
        ) : (
          <table className="table">
            <thead><tr><th>التاريخ</th><th>البيان</th><th style={{ textAlign: 'end' }}>الرصيد</th></tr></thead>
            <tbody>
              {moves.map((m) => (
                <tr key={m.id}>
                  <td className="muted small">{fmtDate(m.date)}</td>
                  <td>{m.label}</td>
                  <td style={{ textAlign: 'end' }}><b className={m.delta >= 0 ? 'bill__plus' : 'bill__minus'} dir="ltr">{m.delta > 0 ? '+' : ''}{m.delta}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <h2 className="bill__h">الفواتير</h2>
      <div className="table-wrap">
        <div className="table__empty">
          <b>لا فواتير بعد</b>
          <span>{cur.monthly ? 'ستظهر فواتير اشتراكك هنا.' : 'حسابك على الباقة المجانية، فلا توجد فواتير. أول فاتورة ستظهر هنا بعد أول اشتراك مدفوع.'}</span>
        </div>
      </div>
    </AppShell>
  )
}
