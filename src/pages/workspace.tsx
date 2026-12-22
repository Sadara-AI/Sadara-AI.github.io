// Customer workspace pages that read real data: products, my images and settings.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { looks, models, products as demoProducts } from '../data'
import { AppShell, Ico } from '../components'
import { ownedProductPath, productImageUrls } from '../product-images'
import { BulkUpload, type BulkController } from '../bulkupload'
import { ProductCard } from '../productcard'
import { L, Link, localPath, stripLang, useLang, useNav, useT, withLang, type Lang } from '../i18n'
import { plansEn } from '../en'

/** One page of the credit ledger, the same on mobile and desktop. */
const LEDGER_PAGE = 10

const SB_URL = 'https://fraobbflchzcpeidxutx.supabase.co'
const SB_KEY = 'sb_publishable_GwsghaolH92QDjlOKotncQ_oQsVheDT'
import { BGS, POSE_IMG, QUALITY, RATIO_OPTS, poses as POSES } from './studio'
import { captchaReset, captchaToken, fmtDate, isHttps, planInfo, usePlans, planPrice, priceText, useCountry, IMAGE_CREDITS, imagesAr, type LivePlan, type StudioPrefs, storeDomain, useAccount, useCloud, writePrefs, writeStore, callFn, endSession, type Sb, jobPct, jobStageLabel, jobBadgeStore, invalidateAccount, type Job } from '../cloud'

/* ------------------------------------------------------------------ */
/* shared bits                                                         */
/* ------------------------------------------------------------------ */

/* Arabic values this file keeps internally (source groups, image titles, ledger reasons, job stages)
   and shows through tx(); anything not listed falls back to EN_DICT (demo data). */
const EN: Record<string, string> = {
  'الكل': 'All', 'شوبيفاي': 'Shopify', 'سلة': 'Salla', 'يدوي': 'Manual', 'تجريبي': 'Demo', 'منتج': 'Product',
  'صورة عيّنة': 'Sample image', 'صورة مولّدة': 'Generated image', 'عيّنة مجانية': 'Free sample',
  'رصيد الترحيب': 'Welcome credits', 'رصيد مضاف': 'Credits added', 'رصيد هدية': 'Gift credits',
  'تعديل من الإدارة': 'Adjusted by admin', 'تجديد الرصيد الشهري': 'Monthly credits renewal', 'استرجاع رصيد': 'Credits refund',
  'جلسة تصوير': 'Photo session', 'شراء رصيد': 'Credits purchase', 'خصم رصيد': 'Credits used',
  'تعذّر التوليد': 'Generation failed', 'جاهزة': 'Ready', 'جارٍ إنشاء الإطلالة…': 'Creating the look…',
}
/** t() for an internal Arabic value: the local table first, then EN_DICT. */
function useTx() {
  const t = useT()
  return useCallback((s: string) => t(s, EN[s]), [t])
}

/** Dates: Arabic keeps fmtDate from cloud.ts; English uses day month year. */
function useFmtDate() {
  const lang = useLang()
  return useCallback((iso?: string | null) => {
    if (lang !== 'en') return fmtDate(iso)
    if (!iso) return '—'
    const d = new Date(iso)
    return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  }, [lang])
}

/** Plan text in the page language (the English is worked out in cloud.ts, from en.ts where it still matches). */
function planText(p: LivePlan, lang: Lang) {
  return lang === 'en' ? { name: p.en.name, credits: p.en.credits } : { name: p.name, credits: p.credits }
}

function SearchBox({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  const t = useT()
  return (
    <label className="search">
      <Ico name="search" />
      <span className="sr-only">{label}</span>
      <input className="input" type="search" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
      {value && <button type="button" className="search__clear" onClick={() => onChange('')} aria-label={t('مسح البحث', 'Clear search')}><Ico name="x" /></button>}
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

/** Arabic count + "product" with the right number form (English: plain plural). */
function nProducts(n: number, lang: Lang = 'ar') {
  if (lang === 'en') return n === 0 ? 'No products' : n === 1 ? '1 product' : `${n} products`
  if (n === 0) return 'لا منتجات'
  if (n === 1) return 'منتج واحد'
  if (n === 2) return 'منتجان'
  if (n >= 3 && n <= 10) return `${n} منتجات`
  return `${n} منتجاً`
}
/** Arabic count + "image" with the right number form (English: plain plural). */
export function nImages(n: number, lang: Lang = 'ar') {
  if (lang === 'en') return n === 0 ? 'No images' : n === 1 ? '1 image' : `${n} images`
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

type Item = { id: string; name: string; sku: string; group: string; img: string; date?: string | null; demo: boolean; studio: string; storagePath?: string | null }
type ShopItem = { id: string; title: string; sku: string; img: string }

function ImportPanel({ existing, onSaved, onClose }: { existing: Set<string>; onSaved: () => void; onClose: () => void }) {
  const cl = useCloud()
  const { sb } = cl
  const uid = cl.user?.id
  const [url, setUrl] = useState(cl.user?.store || '')
  const [busy, setBusy] = useState<'' | 'read' | 'save'>('')
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err' | ''; text: string }>({ tone: '', text: '' })
  const [found, setFound] = useState<ShopItem[]>([])
  const [pick, setPick] = useState<Set<string>>(new Set())
  const [domain, setDomain] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const t = useT()
  const lang = useLang()

  useEffect(() => { input.current?.focus() }, [])

  const read = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const d = storeDomain(url)
    if (!d) { setMsg({ tone: 'err', text: t('الرابط غير صحيح. مثال: https://store.com', 'That link is not valid. Example: https://store.com') }); return }
    setBusy('read'); setMsg({ tone: '', text: t(`جارٍ قراءة كتالوج ${d}…`, `Reading the catalog of ${d}…`) }); setFound([])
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
      if (!items.length) { setMsg({ tone: 'err', text: t('لم نجد منتجات عامة في هذا المتجر.', 'We found no public products in this store.') }); return }
      setDomain(d)
      setFound(items)
      setPick(new Set(items.filter((p) => !existing.has(p.id)).map((p) => p.id)))
      const dup = items.filter((p) => existing.has(p.id)).length
      setMsg({ tone: '', text: t(
        `وجدنا ${nProducts(items.length)} في ${d}.${dup ? ` ${dup} منها مستورد من قبل.` : ''}`,
        `We found ${nProducts(items.length, 'en')} in ${d}.${dup ? ` ${dup} of them ${dup === 1 ? 'was' : 'were'} imported before.` : ''}`,
      ) })
    } catch {
      setMsg({ tone: 'err', text: t('تعذّر قراءة الكتالوج. تأكد أن المتجر على شوبيفاي وأن الكتالوج العام غير محجوب.', 'Could not read the catalog. Make sure the store is on Shopify and its public catalog is not blocked.') })
    } finally {
      setBusy('')
    }
  }

  const save = async () => {
    if (!sb || !uid) { setMsg({ tone: 'err', text: t('سجّل الدخول لحفظ المنتجات في حسابك.', 'Sign in to save products to your account.') }); return }
    const rows = found.filter((p) => pick.has(p.id)).map((p) => ({ user_id: uid, title: p.title, sku: p.sku, source: 'shopify', source_id: p.id, image_url: p.img || null }))
    if (!rows.length && !found.some((p) => existing.has(p.id))) return
    setBusy('save')
    const r = rows.length ? await sb.from('products').insert(rows) : { error: null }
    if (r.error) { setBusy(''); setMsg({ tone: 'err', text: t('تعذّر الحفظ. حاول مرة أخرى بعد قليل.', 'Could not save. Please try again in a moment.') }); return }
    const connected = await writeStore(cl, domain)
    setBusy('')
    setMsg(connected === 'ok'
      ? { tone: 'ok', text: rows.length ? t(`حفظنا ${nProducts(rows.length)} في حسابك.`, `Saved ${nProducts(rows.length, 'en')} to your account.`) : t('تم حفظ رابط المتجر في حسابك.', 'Store link saved to your account.') }
      : { tone: 'err', text: rows.length ? t('حُفظت المنتجات، لكن تعذّر حفظ رابط المتجر في حسابك.', 'Products were saved, but the store link could not be saved to your account.') : t('تعذّر حفظ رابط المتجر في حسابك.', 'Could not save the store link to your account.') })
    setFound([])
    onSaved()
  }

  const canRelink = found.length > 0 && found.every((p) => existing.has(p.id))
  const allOn = found.length > 0 && found.every((p) => pick.has(p.id) || existing.has(p.id))
  return (
    <section className="panel" id="import" aria-labelledby="import-h">
      <div className="panel__head">
        <span className="panel__ico"><Ico name="download" /></span>
        <div>
          <h2 id="import-h">{t('استيراد من متجر شوبيفاي', 'Import from a Shopify store')}</h2>
          <p className="small muted">{t('الصق رابط المتجر. نقرأ الكتالوج العام وتختار ما تحفظه، بدون تركيب أي تطبيق. ربط سلة قريباً من ', 'Paste your store link. We read the public catalog and you choose what to save, with no app to install. Salla connection is coming soon in ')}<Link to="/app/settings#integrations" className="underlined">{t('الإعدادات', 'Settings')}</Link>.</p>
        </div>
        <button type="button" className="iconbtn" onClick={onClose} aria-label={t('إغلاق', 'Close')}><Ico name="x" /></button>
      </div>
      <form className="row gap-8 wrapflex" onSubmit={read}>
        <label className="sr-only" htmlFor="imp-url">{t('رابط المتجر', 'Store link')}</label>
        <input id="imp-url" ref={input} className="input" dir="ltr" inputMode="url" placeholder="https://store.com" value={url} onChange={(e) => setUrl(e.target.value)} style={{ flex: '1 1 260px' }} />
        <button className="btn btn--clay" disabled={busy !== ''}>{busy === 'read' ? <><span className="spin" />{t('جارٍ القراءة…', 'Reading…')}</> : t('اقرأ الكتالوج', 'Read catalog')}</button>
      </form>
      {msg.text && <p className={`panel__msg${msg.tone ? ' is-' + msg.tone : ''}`} role="status">{msg.text}</p>}
      {found.length > 0 && (
        <>
          <div className="filters__meta">
            <button type="button" className="linkbtn" onClick={() => setPick(allOn ? new Set() : new Set(found.filter((p) => !existing.has(p.id)).map((p) => p.id)))}>
              {allOn ? t('إلغاء تحديد الكل', 'Deselect all') : t('تحديد الكل', 'Select all')}
            </button>
            <span className="small muted">{t(`${pick.size} محدد`, `${pick.size} selected`)}</span>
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
                  {had ? <span className="pick__badge">{t('مستورد', 'Imported')}</span> : on && <span className="pick__check"><Ico name="check" /></span>}
                </button>
              )
            })}
          </div>
          <div className="wizard__actions">
            <span className="small muted">{t('تُحفظ المنتجات المحددة في حسابك ويمكنك إنشاء صورها من «جلسة جديدة».', 'Selected products are saved to your account, and you can create their images from "New session".')}</span>
            <button type="button" className="btn btn--clay" disabled={(!pick.size && !canRelink) || busy !== ''} onClick={save}>
              {busy === 'save' ? <><span className="spin" />{t('جارٍ الحفظ…', 'Saving…')}</> : pick.size ? t(`احفظ ${nProducts(pick.size)}`, `Save ${nProducts(pick.size, lang)}`) : canRelink ? t('احفظ رابط المتجر', 'Save the store link') : t('اختر منتجات للحفظ', 'Choose products to save')}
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
  // the chosen way of showing the products, kept as he moves between pages
  const [view, setView] = useState<'list' | 'grid'>(() => (localStorage.getItem('sadara:products-view') === 'grid' ? 'grid' : 'list'))
  const setViewP = (v: 'list' | 'grid') => { setView(v); try { localStorage.setItem('sadara:products-view', v) } catch { /* private mode */ } }
  // the empty state's upload button opens the toolbar's picker, so there is one progress list
  const bulkCtl = useRef<BulkController | null>(null)
  const [del, setDel] = useState<Item | null>(null)
  const [delBusy, setDelBusy] = useState(false)
  const [delErr, setDelErr] = useState('')
  const t = useT()
  const tx = useTx()
  const lang = useLang()
  const fd = useFmtDate()

  const load = useCallback(() => {
    if (cl.status !== 'in') return
    const uid = cl.user!.id
    cl.sb.from('products').select('*').eq('user_id', uid).limit(1000).then(async (r: { error?: unknown; data?: Record<string, unknown>[] }) => {
      if (r.error) { setLoadErr(true); setRows([]); return }
      const image = await productImageUrls(cl.sb, uid, (r.data || []).map((p) => p.image_url))
      const list = (r.data || []).map((p) => {
        const img = image(p.image_url)
        const name = String(p.title || 'منتج')
        const qs = new URLSearchParams({ item: String(p.id) })
        return { id: String(p.id), name, sku: String(p.sku || ''), group: SOURCE_LABEL[String(p.source)] || 'يدوي', img, date: (p.created_at as string) || null, demo: false, studio: `/app/studio?${qs}`, storagePath: ownedProductPath(p.image_url, uid) }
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
    const out = base.filter((p) => (group === 'الكل' || p.group === group) && (!s || p.name.toLowerCase().includes(s) || tx(p.name).toLowerCase().includes(s) || p.sku.toLowerCase().includes(s)))
    if (sort === 'name') out.sort((a, b) => tx(a.name).localeCompare(tx(b.name), lang))
    else if (tab === 'mine') out.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
    return out
  }, [base, q, group, sort, tab, tx, lang])
  const switchTab = (t: 'mine' | 'demo') => { setTab(t); setGroup('الكل'); setQ('') }
  // deleting a product takes two taps: the bin opens this, and only «احذف» removes the row
  const removeProduct = async () => {
    if (!del || cl.status !== 'in' || delBusy) return
    setDelBusy(true); setDelErr('')
    const { error } = await cl.sb.from('products').delete().eq('id', del.id).eq('user_id', cl.user!.id)
    if (error) { setDelBusy(false); setDelErr(t('تعذّر الحذف. أعد المحاولة.', 'Could not delete it. Try again.')); return }
    // the stored photo goes with it; a missing file never blocks the delete
    if (del.storagePath) { try { await cl.sb.storage.from('products').remove([del.storagePath]) } catch { /* best effort */ } }
    setDelBusy(false); setDel(null); load()
  }
  const filtersOn = !!q || group !== 'الكل'
  const loading = tab === 'mine' && (cl.status === 'loading' || (cl.status === 'in' && rows === null))

  return (
    <AppShell title={t('المنتجات', 'Products')}>
      {showImport && <ImportPanel existing={ids} onSaved={() => { setTab('mine'); load() }} onClose={() => setShowImport(false)} />}

      <div className="toolbar">
        <Tabs label={t('مصدر المنتجات', 'Product source')} value={tab} onChange={switchTab} items={[{ id: 'mine', label: t('منتجاتي', 'My products'), n: rows?.length ?? 0 }, { id: 'demo', label: t('منتجات تجريبية', 'Demo products'), n: demo.length }]} />
        {!showImport && <button className="btn btn--clay btn--sm toolbar__cta" onClick={() => setShowImport(true)}><Ico name="download" />{t('استيراد من متجر', 'Import from a store')}</button>}
        <BulkUpload sb={cl.sb} uid={cl.user?.id || null} onSaved={() => { setTab('mine'); load() }} controller={bulkCtl} />
        <div className="filters" style={{ flex: '1 1 100%' }}>
          <SearchBox value={q} onChange={setQ} placeholder={t('ابحث بالاسم أو الرمز', 'Search by name or SKU')} label={t('ابحث في المنتجات', 'Search products')} />
          <label className="sr-only" htmlFor="p-sort">{t('الترتيب', 'Sort')}</label>
          <select id="p-sort" className="select filters__select" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="recent">{t('الأحدث', 'Newest')}</option>
            <option value="name">{t('الاسم', 'Name')}</option>
          </select>
          <div className="viewtoggle" role="group" aria-label={t('طريقة العرض', 'Display')}>
            <button type="button" className="viewtoggle__b" aria-pressed={view === 'list'} aria-label={t('عرض قائمة', 'List view')} title={t('عرض قائمة', 'List view')} onClick={() => setViewP('list')}><Ico name="list" /></button>
            <button type="button" className="viewtoggle__b" aria-pressed={view === 'grid'} aria-label={t('عرض شبكة', 'Grid view')} title={t('عرض شبكة', 'Grid view')} onClick={() => setViewP('grid')}><Ico name="grid" /></button>
          </div>
        </div>
      </div>
      {base.length > 0 && (
        <div className="cats">
          {groups.map(([g, n]) => <button key={g} className="chip" aria-pressed={group === g} onClick={() => setGroup(g)}>{tx(g)} <span className="chip__n">{n}</span></button>)}
        </div>
      )}
      <div className="filters__meta">
        <span className="small muted">{loading ? t('جارٍ التحميل…', 'Loading…') : list.length === base.length ? nProducts(base.length, lang) : t(`${list.length} من ${nProducts(base.length)}`, `${list.length} of ${nProducts(base.length, 'en')}`)}</span>
        {filtersOn && <button type="button" className="linkbtn" onClick={() => { setQ(''); setGroup('الكل') }}>{t('مسح الفلاتر', 'Clear filters')}</button>}
      </div>

      {loading ? (
        <div className="table-wrap">{[0, 1, 2].map((i) => <div key={i} className="skel-row"><span className="skel skel--thumb" /><span className="skel" style={{ width: '40%' }} /><span className="skel" style={{ width: '15%' }} /></div>)}</div>
      ) : tab === 'mine' && !base.length ? (
        <div className="emptybox">
          <span className="emptybox__ico"><Ico name="box" /></span>
          <b>{loadErr ? t('تعذّر تحميل منتجاتك', 'Could not load your products') : cl.status === 'out' ? t('سجّل الدخول لعرض منتجاتك', 'Sign in to see your products') : t('لا منتجات في حسابك بعد', 'No products in your account yet')}</b>
          <p>{loadErr ? t('تحقق من الاتصال ثم أعد المحاولة.', 'Check your connection, then try again.') : t('استورد كتالوج متجرك، أو ابدأ جلسة برفع صورة منتج مباشرة.', 'Import your store catalog, or start a session by uploading a product photo.')}</p>
          <div className="row gap-8 wrapflex" style={{ justifyContent: 'center' }}>
            {loadErr
              ? <button className="btn btn--ghost btn--sm" onClick={() => { setLoadErr(false); setRows(null); load() }}>{t('أعد المحاولة', 'Try again')}</button>
              : cl.status === 'out'
                ? <Link to="/login" className="btn btn--clay btn--sm">{t('تسجيل الدخول', 'Sign in')}</Link>
                : <button className="btn btn--clay btn--sm" onClick={() => setShowImport(true)}><Ico name="download" />{t('استيراد من متجر', 'Import from a store')}</button>}
            {/* the same picker as the toolbar: the button opens it, nothing else appears in between */}
            <button className="btn btn--ghost btn--sm" onClick={() => bulkCtl.current?.open()}><Ico name="upload" />{t('ارفع صور منتجاتك', 'Upload your product photos')}</button>
            <button className="btn btn--ghost btn--sm" onClick={() => switchTab('demo')}>{t('جرّب منتجاً تجريبياً', 'Try a demo product')}</button>
          </div>
        </div>
      ) : !list.length ? (
        <div className="empty-mini"><Ico name="search" /><b>{t('لا منتجات تطابق البحث', 'No products match your search')}</b><button type="button" className="btn btn--ghost btn--sm" onClick={() => { setQ(''); setGroup('الكل') }}>{t('مسح الفلاتر', 'Clear filters')}</button></div>
      ) : view === 'grid' ? (
        <div className="pgrid">
          {list.map((p) => (
            <ProductCard
              key={p.id}
              img={p.img}
              name={tx(p.name)}
              sub={<>{tx(p.group)}{p.sku ? <span dir="ltr"> · {p.sku}</span> : null}</>}
            >
              <Link to={p.studio} className="btn btn--ghost btn--sm"><Ico name="camera" />{t('ابدأ جلسة', 'Start a session')}</Link>
              {!p.demo && <button type="button" className="iconbtn" onClick={() => { setDel(p); setDelErr('') }} aria-label={t('احذف المنتج', 'Delete product')} title={t('احذف المنتج', 'Delete product')}><Ico name="trash" /></button>}
            </ProductCard>
          ))}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table ptable">
            <thead><tr><th>{t('المنتج', 'Product')}</th><th className="hide-sm">{t('الرمز', 'SKU')}</th><th className="hide-sm">{t('المصدر', 'Source')}</th><th className="hide-sm">{t('أضيف', 'Added')}</th><th><span className="sr-only">{t('إجراء', 'Action')}</span></th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="dshoot">
                      <span className="dshoot__thumb">{p.img ? <img src={p.img} alt="" loading="lazy" /> : <Ico name="image" />}</span>
                      <span className="dshoot__txt"><b>{tx(p.name)}</b><small>{tx(p.group)}{p.sku ? <span className="show-sm"> · <span dir="ltr">{p.sku}</span></span> : null}</small></span>
                    </div>
                  </td>
                  <td className="hide-sm"><span dir="ltr" className="muted small">{p.sku || '—'}</span></td>
                  <td className="hide-sm"><span className={`tag${p.demo ? '' : ' tag--pine'}`}>{p.demo ? t('تجريبي', 'Demo') : tx(p.group)}</span></td>
                  <td className="hide-sm muted small">{p.demo ? '—' : fd(p.date)}</td>
                  <td className="ptable__act">
                    <div className="rowacts">
                      <Link to={p.studio} className="btn btn--ghost btn--sm"><Ico name="camera" /><span className="btn__txt">{t('ابدأ جلسة', 'Start a session')}</span></Link>
                      {!p.demo && <button type="button" className="iconbtn" onClick={() => { setDel(p); setDelErr('') }} aria-label={t('احذف المنتج', 'Delete product')} title={t('احذف المنتج', 'Delete product')}><Ico name="trash" /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* the prompt goes to the page root: a transformed ancestor would trap a fixed overlay inside the list */}
      {del && createPortal(
        <div className="confirm" role="dialog" aria-modal="true" aria-label={t('حذف المنتج', 'Delete product')} onMouseDown={(e) => { if (e.target === e.currentTarget && !delBusy) setDel(null) }}>
          <div className="confirm__box">
            <b className="confirm__t">{t('هل تريد حذف هذا المنتج؟', 'Delete this product?')}</b>
            <span className="confirm__p">{tx(del.name)}</span>
            <span className="confirm__p">{t('سيُحذف من منتجاتك، ولن تتأثر جلسات التصوير السابقة.', 'It leaves your products; its sessions are not affected.')}</span>
            {delErr && <span className="field__err" role="status">{delErr}</span>}
            <div className="confirm__acts">
              <button type="button" className="btn btn--danger btn--sm" disabled={delBusy} onClick={removeProduct}>{delBusy ? t('جارٍ الحذف…', 'Deleting…') : t('احذف', 'Delete')}</button>
              <button type="button" className="btn btn--ghost btn--sm" disabled={delBusy} onClick={() => setDel(null)}>{t('إلغاء', 'Cancel')}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </AppShell>
  )
}

/* ------------------------------------------------------------------ */
/* my images                                                           */
/* ------------------------------------------------------------------ */

type Pic = { id: string; url: string; full?: string; path?: string; title: string; sub: string; date?: string | null; demo: boolean; sid?: string }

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
const kbSize = (n: number, lang: Lang = 'ar') => `${Math.max(1, Math.round(n / 1024)).toLocaleString('en-US')} ${lang === 'en' ? 'KB' : 'كيلوبايت'}`
const fmtLabel = (f: Fmt, lang: Lang) => (f === 'orig' && lang === 'en' ? 'Original' : FMT_LABEL[f])
const fileFor = (p: Pic, ext: string) => `sadara-${p.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'image'}.${ext}`

export function MyGallery() {
  const cl = useCloud()
  // a session row on the overview and a finished-job notification both open this page with ?session=<id>,
  // so one session is one page: the same grid, viewer and downloads, narrowed to that session's images
  const [params, setParams] = useSearchParams()
  const sid = params.get('session') || ''
  const [sess, setSess] = useState<{ created_at: string | null } | null>(null)
  const [failJob, setFailJob] = useState<Job | null>(null)
  const [flash, setFlash] = useState(false)
  const strip = useRef<HTMLDivElement>(null)
  const [mine, setMine] = useState<Pic[] | null>(null)
  const [tab, setTab] = useState<'mine' | 'demo'>('mine')
  const [sort, setSort] = useState('new')
  // the date filter runs in the query, so the count, select-all and the grid all see the same set
  const [when, setWhen] = useState<'all' | 'today' | 'yesterday' | 'week' | 'month' | 'custom'>('all')
  const [fromDay, setFromDay] = useState('')
  const [toDay, setToDay] = useState('')
  const [sel, setSel] = useState<string[]>([])
  const [open, setOpen] = useState<number | null>(null)
  const [note, setNote] = useState('')
  // the image whose delete popup is open: «حذف» asks in a dialog, only its own button deletes
  const [delAsk, setDelAsk] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [fmt, setFmt] = useState<Fmt>('orig')
  const [busy, setBusy] = useState(false)
  // the saved file name is shown on its own so bidi does not scramble it
  const [saved, setSaved] = useState<{ file: string; size: string } | null>(null)
  const [jobs, setJobs] = useState<Job[]>([])
  const [reload, setReload] = useState(0)
  const t = useT()
  const tx = useTx()
  const lang = useLang()
  const fd = useFmtDate()
  // at 320 the two controls share one row, so the closed labels shorten instead of truncating
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 340)
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth <= 340)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])

  // local midnight, not UTC: "today" has to mean his today
  const dayStart = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
  const bounds = (() => {
    const now = new Date()
    const endOf = (d: Date) => { const x = dayStart(d); x.setHours(23, 59, 59, 999); return x }
    if (when === 'today') return { lo: dayStart(now), hi: null as Date | null }
    if (when === 'yesterday') { const y = dayStart(now); y.setDate(y.getDate() - 1); return { lo: y, hi: endOf(y) } }
    if (when === 'week') { const w = dayStart(now); w.setDate(w.getDate() - 6); return { lo: w, hi: null } }
    if (when === 'month') { const m = dayStart(now); m.setDate(m.getDate() - 29); return { lo: m, hi: null } }
    if (when === 'custom') {
      const lo = fromDay ? dayStart(new Date(fromDay + 'T00:00:00')) : null
      const hi = toDay ? endOf(new Date(toDay + 'T00:00:00')) : null
      return { lo, hi }
    }
    return { lo: null as Date | null, hi: null as Date | null }
  })()
  const loIso = bounds.lo ? bounds.lo.toISOString() : ''
  const hiIso = bounds.hi ? bounds.hi.toISOString() : ''

  useEffect(() => {
    if (cl.status === 'out') { setMine([]); return }
    if (cl.status !== 'in') return
    // a deleted image keeps its row for the figures, but it is gone for its owner
    let q = cl.sb.from('images').select('*').eq('user_id', cl.user!.id).is('deleted_at', null).order('created_at', { ascending: false }).limit(500)
    if (loIso) q = q.gte('created_at', loIso)
    if (hiIso) q = q.lte('created_at', hiIso)
    q
      .then(async (r: { error?: unknown; data?: Record<string, unknown>[] }) => {
        // a row with no file behind it is not an image: never list it or count it
        const rows = (r.data || []).filter((im) => String(im.url || '') || String(im.thumb_url || ''))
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
            title: im.kind === 'sample' ? 'صورة عيّنة' : 'صورة مولّدة',
            sub: String(im.resolution || '').toUpperCase() === 'SAMPLE' ? 'عيّنة مجانية' : String(im.resolution || ''),
            date: (im.created_at as string) || null,
            demo: false,
            sid: String(im.session_id || ''),
          }
        }))
      })
  }, [cl, reload, loIso, hiIso])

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
      // shared call: the token is refreshed when needed and a 401 is retried once before anything is reported
      const r = await callFn<{ ok?: boolean; job_id?: string; reason?: string }>('generate', { retry_job: j.id })
      if (r.auth) {
        setNote(t('انتهت جلستك. لم يُخصم رصيد. سجّل الدخول من جديد ثم أعد المحاولة.', 'Your session ended. No credits were used. Sign in again, then try once more.'))
        await endSession()
        return
      }
      const out = r.data
      if (!out || !out.ok || !out.job_id) { setNote(out?.reason === 'credits' ? t('الرصيد لا يكفي لإعادة المحاولة.', 'Not enough credits to try again.') : t('تعذّرت إعادة المحاولة.', 'Could not try again.')); return }
      // the old failure must stop rendering the moment the retry is accepted: it becomes the running tile
      await cl.sb.rpc('dismiss_job', { p_id: j.id })
      invalidateAccount()
      setJobs((prev) => [
        ...prev.filter((x) => x.id !== j.id),
        { ...j, id: String(out.job_id), status: 'queued', stage: 'queued', stage_at: new Date().toISOString(), error: null, cleared: false }
      ])
      setNote(t('أُعيد تشغيل الطلب.', 'The request is running again.'))
    } catch { setNote(t('تعذّرت إعادة المحاولة.', 'Could not try again.')) }
  }

  // the strip takes its date from the session's own row, not from whichever image happens to be first
  useEffect(() => {
    if (!sid || cl.status !== 'in' || !cl.sb) { setSess(null); return }
    let alive = true
    cl.sb.from('sessions').select('id,created_at').eq('user_id', cl.user!.id).eq('id', sid).maybeSingle()
      .then((r: { data?: Record<string, unknown> | null }) => {
        if (!alive) return
        setSess(r.data && r.data.created_at ? { created_at: String(r.data.created_at) } : null)
      })
    return () => { alive = false }
  }, [sid, cl])

  // a session that finished with nothing keeps its failed job, so its empty state can offer the retry
  // instead of being a dead end
  useEffect(() => {
    if (!sid || cl.status !== 'in' || !cl.sb) { setFailJob(null); return }
    let alive = true
    cl.sb.from('jobs').select('*').eq('user_id', cl.user!.id).eq('session_id', sid)
      .eq('status', 'failed').order('created_at', { ascending: false }).limit(1)
      .then((r: { data?: Job[] | null }) => {
        if (!alive) return
        const rows = (r.data || []) as Job[]
        setFailJob(rows.length ? rows[0] : null)
      })
    return () => { alive = false }
  }, [sid, cl])

  // arriving on a session marks it twice and then leaves: no banner to dismiss, nothing left on screen
  useEffect(() => {
    if (!sid) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setFlash(true)
    // with reduced motion the mark is a steady ring that clears itself, never a flash
    const id = window.setTimeout(() => setFlash(false), reduce ? 2600 : 2400)
    return () => { window.clearTimeout(id) }
  }, [sid])

  useEffect(() => {
    if (!sid || !strip.current) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    strip.current.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' })
  }, [sid, mine])

  const demo: Pic[] = useMemo(() => looks.map((l) => ({ id: l.id, url: l.img, title: l.garment, sub: l.bg, demo: true })), [])
  const list = useMemo(() => {
    const b = [...(tab === 'mine' ? mine || [] : demo)]
    if (sort === 'old') b.reverse()
    return sid ? b.filter((p) => p.sid === sid) : b
  }, [tab, mine, demo, sort, sid])
  const loading = tab === 'mine' && mine === null
  // a session page shows only that session's running tiles: another session's work does not belong here
  const visJobs = sid ? jobs.filter((j) => String(j.session_id || '') === sid) : jobs
  const switchTab = (t: 'mine' | 'demo') => { setTab(t); setSel([]); setNote('') }
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  // deleting asks first in a popup; the row is marked on the server, then both files leave storage
  const delImage = async (p: Pic) => {
    if (p.demo || deleting) return
    setDeleting(true)
    const r = await cl.sb.rpc('delete_my_image', { p_id: p.id })
    const res = (r.data || {}) as { ok?: boolean; paths?: string[] }
    if (r.error || !res.ok) {
      setDeleting(false); setDelAsk(null)
      setNote(t('تعذّر حذف الصورة. حاول مرة أخرى.', 'Could not delete the image. Please try again.'))
      return
    }
    if (res.paths?.length) { try { await cl.sb.storage.from('generated').remove(res.paths) } catch { /* the row is already gone for its owner */ } }
    setDeleting(false); setDelAsk(null)
    setSel((s) => s.filter((x) => x !== p.id))
    setMine((m) => (m || []).filter((x) => x.id !== p.id))
    // the viewer stays open on the next image, or closes when it was the last one
    setOpen((i) => (i === null || list.length <= 1 ? null : Math.min(i, list.length - 2)))
    // the confirmation leaves on its own after 3 seconds, unless another message has replaced it
    const done = t('تم حذف الصورة نهائياً.', 'The image was deleted for good.')
    setNote(done)
    window.setTimeout(() => setNote((n) => (n === done ? '' : n)), 3000)
  }
  // moving to another image, or closing, cancels a waiting delete
  useEffect(() => { setDelAsk(null) }, [open])

  const download = async (items: Pic[]) => {
    const ok = items.filter((p) => p.url)
    const skipped = items.length - ok.length
    if (!ok.length) { setNote(t('العيّنات المحددة بلا ملفات قابلة للتنزيل.', 'The selected samples have no files to download.')); return }
    if (busy) return
    setBusy(true)
    setSaved(null)
    setNote(fmt === 'orig' ? t('جارٍ تجهيز الملف…', 'Preparing the file…') : t(`جارٍ تحويل ${nImages(ok.length)} إلى ${FMT_LABEL[fmt]}…`, `Converting ${nImages(ok.length, 'en')} to ${FMT_LABEL[fmt]}…`))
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
    if (!done) { setNote(t('تعذّر تجهيز الملف. حاول مرة أخرى.', 'Could not prepare the file. Please try again.')); return }
    const extNow = (last.split('.').pop() || '').toUpperCase()
    if (done === 1) { setSaved({ file: last, size: kbSize(total, lang) }); setNote('') }
    else setNote(t(
      `تم تنزيل ${nImages(done)} بصيغة ${fmt === 'orig' ? extNow : FMT_LABEL[fmt]} (${kbSize(total)}).${skipped ? ` ${skipped} عيّنات بدون ملف تم تخطيها.` : ''}`,
      `Downloaded ${nImages(done, 'en')} as ${fmt === 'orig' ? extNow : FMT_LABEL[fmt]} (${kbSize(total, 'en')}).${skipped ? ` Skipped ${skipped} ${skipped === 1 ? 'sample' : 'samples'} with no file.` : ''}`,
    ))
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

  // lightbox keyboard: Esc closes, arrows move (RTL: left = next; LTR English: right = next)
  useEffect(() => {
    if (open === null) return
    const nextKey = lang === 'en' ? 'ArrowRight' : 'ArrowLeft'
    const prevKey = lang === 'en' ? 'ArrowLeft' : 'ArrowRight'
    const onKey = (e: KeyboardEvent) => {
      // with the delete popup open, Esc closes only the popup and the arrows stay put
      if (delAsk) { if (e.key === 'Escape' && !deleting) setDelAsk(null); return }
      if (e.key === 'Escape') { setOpen(null); setNote(''); setSaved(null) }
      if (e.key === nextKey) setOpen((i) => (i === null ? i : Math.min(list.length - 1, i + 1)))
      if (e.key === prevKey) setOpen((i) => (i === null ? i : Math.max(0, i - 1)))
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, list.length, lang, delAsk, deleting])

  const cur = open !== null ? list[open] : null
  const picked = list.filter((p) => sel.includes(p.id))
  const pickedExts = [...new Set(picked.map(extOf))]
  const origLabel = pickedExts.length === 1 ? `${fmtLabel('orig', lang)} (${pickedExts[0].toUpperCase()})` : fmtLabel('orig', lang)
  // a format the original already is would only repeat «الأصلي», so it is left out (the viewer, or a selection of one format)
  const ctxExts = cur ? [extOf(cur)] : pickedExts
  const fmtOpts = (Object.keys(FMT_LABEL) as Fmt[]).filter((f) => f === 'orig' || !(ctxExts.length === 1 && ctxExts[0] === f))
  const fmtKey = fmtOpts.join()
  useEffect(() => { if (!fmtKey.split(',').includes(fmt)) setFmt('orig') }, [fmtKey, fmt])
  // closing the viewer clears its confirmation too: the message belongs to the viewer that showed it
  const closeLb = () => { setOpen(null); setNote(''); setSaved(null) }
  // the file name is Latin, so it gets its own LTR isolate inside the Arabic sentence
  const noteView = saved
    ? (lang === 'en'
      ? <>Downloaded <bdi dir="ltr">{saved.file}</bdi> ({saved.size}).</>
      : <>تم تنزيل <bdi dir="ltr">{saved.file}</bdi> ({saved.size}).</>)
    : note
  return (
    <AppShell title={t('صوري', 'My images')}>
      <div className="toolbar">
        <Tabs label={t('الصور', 'Images')} value={tab} onChange={switchTab} items={[{ id: 'mine', label: t('صوري', 'My images'), n: mine?.length ?? 0 }, { id: 'demo', label: t('أمثلة من الاستوديو', 'Studio examples'), n: demo.length }]} />
      </div>

      {tab === 'mine' && when === 'custom' && (
        <div className="galfilters">
          <div className="galfilters__range">
            <label className="sr-only" htmlFor="g-from">{t('من تاريخ', 'From')}</label>
            <input id="g-from" className="input galfilters__day" type="date" dir="ltr" lang={lang === 'ar' ? 'ar-EG' : 'en-GB'} value={fromDay} max={toDay || undefined} onChange={(e) => setFromDay(e.target.value)} />
            <span className="muted small">{t('إلى', 'to')}</span>
            <label className="sr-only" htmlFor="g-to">{t('إلى تاريخ', 'To')}</label>
            <input id="g-to" className="input galfilters__day" type="date" dir="ltr" lang={lang === 'ar' ? 'ar-EG' : 'en-GB'} value={toDay} min={fromDay || undefined} onChange={(e) => setToDay(e.target.value)} />
            {(fromDay || toDay) && (
              <span className="small muted galfilters__said">
                {fromDay ? fd(fromDay + 'T12:00:00') : t('البداية', 'Start')}
                {' — '}
                {toDay ? fd(toDay + 'T12:00:00') : t('اليوم', 'today')}
              </span>
            )}
          </div>
        </div>
      )}

      {sid && (
        <div ref={strip} className={'sessbar' + (flash ? ' is-flash' : '')}>
          <span className="sessbar__ico"><Ico name="camera" /></span>
          <span className="sessbar__txt">
            <b>{t('جلسة تصوير', 'Photo session')}</b>
            <small>{sess ? <span className="sessbar__date"><bdi>{fd(sess.created_at)}</bdi>{' · '}</span> : null}{loading ? '' : nImages(list.length, lang)}</small>
          </span>
          <button type="button" className="linkbtn" onClick={() => setParams({})}>{t('عرض كل الصور', 'Show all images')}</button>
        </div>
      )}

      {list.length > 0 && (
        <div className="selbar">
          <span className="small muted">{sel.length ? t(`${nImages(sel.length)} محددة`, `${nImages(sel.length, 'en')} selected`) : nImages(list.length, lang)}</span>
          <button type="button" className="linkbtn" onClick={() => setSel(sel.length === list.length ? [] : list.map((p) => p.id))}>{sel.length === list.length ? t('إلغاء التحديد', 'Deselect all') : t('تحديد الكل', 'Select all')}</button>
          <span className="selbar__end">
            {/* the date filter sits beside the sort on the same row, and both stay reachable when a selection is active */}
            <label className="sr-only" htmlFor="g-when">{t('تصفية بالتاريخ', 'Filter by date')}</label>
            <select id="g-when" className="select selbar__sort galfilters__when" value={when} onChange={(e) => setWhen(e.target.value as typeof when)}>
              <option value="all">{t(narrow ? 'التاريخ' : 'كل التواريخ', narrow ? 'Date' : 'All dates')}</option>
              <option value="today">{t('اليوم', 'Today')}</option>
              <option value="yesterday">{t('أمس', 'Yesterday')}</option>
              <option value="week">{t('آخر أسبوع', 'Last 7 days')}</option>
              <option value="month">{t('آخر شهر', 'Last 30 days')}</option>
              <option value="custom">{t('مخصص', 'Custom')}</option>
            </select>
            {when !== 'all' && (
              <button type="button" className="linkbtn galfilters__clear" onClick={() => { setWhen('all'); setFromDay(''); setToDay('') }}>{t('إزالة', 'Clear')}</button>
            )}
            {/* the download action appears only once something is selected: no dead buttons */}
            {sel.length > 0 ? (
              <>
                <label className="sr-only" htmlFor="g-fmt">{t('صيغة التنزيل', 'Download format')}</label>
                <select id="g-fmt" className="select selbar__fmt" value={fmt} onChange={(e) => setFmt(e.target.value as Fmt)}>
                  {fmtOpts.map((f) => (
                    <option key={f} value={f}>{f === 'orig' ? origLabel : FMT_LABEL[f]}</option>
                  ))}
                </select>
                <button type="button" className="btn btn--clay btn--sm" disabled={busy} onClick={() => download(list.filter((p) => sel.includes(p.id)))}>
                  <Ico name="download" />{busy ? t('جارٍ التجهيز…', 'Preparing…') : t(`تنزيل (${sel.length})`, `Download (${sel.length})`)}
                </button>
              </>
            ) : (
              <>
                <label className="sr-only" htmlFor="g-sort">{t('الترتيب', 'Sort')}</label>
                <select id="g-sort" className="select selbar__sort" value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="new">{t('الأحدث أولاً', 'Newest first')}</option>
                  <option value="old">{t('الأقدم أولاً', 'Oldest first')}</option>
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
      ) : !list.length && !visJobs.length ? (
        <div className="emptybox">
          <span className="emptybox__ico"><Ico name="image" /></span>
          {sid ? (
            <>
              <b>{failJob ? t('لم تكتمل صور هذه الجلسة', 'This session finished with no images') : t('لا صور في هذه الجلسة', 'No images in this session')}</b>
              <p>{failJob
                ? t('لم يُخصم رصيد عن الصور التي فشلت. أعد المحاولة لتبدأ من جديد.', 'No credits were charged for the images that failed. Try again to start over.')
                : t('لم تُنتج هذه الجلسة صوراً. ابدأ جلسة جديدة، أو ارجع لكل صورك.', 'This session produced no images. Start a new session, or go back to all your images.')}</p>
              <div className="row gap-8 wrapflex" style={{ justifyContent: 'center' }}>
                {failJob && <button type="button" className="btn btn--clay btn--sm" onClick={() => retryJob(failJob)}>{t('أعد المحاولة', 'Try again')}</button>}
                <Link to="/app/studio" className={`btn btn--sm ${failJob ? 'btn--ghost' : 'btn--clay'}`}><Ico name="plus" />{t('جلسة تصوير جديدة', 'New photo session')}</Link>
                <button type="button" className="linkbtn" onClick={() => setParams({})}>{t('عرض كل الصور', 'Show all images')}</button>
              </div>
            </>
          ) : (
            <>
              <b>{cl.status === 'out' ? t('سجّل الدخول لعرض صورك', 'Sign in to see your images') : t('لا صور بعد', 'No images yet')}</b>
              <p>{t('الصور التي تنشئها في الاستوديو تظهر هنا، وتبقى محفوظة في حسابك.', 'Images you create in the studio show up here and stay saved in your account.')}</p>
              <div className="row gap-8 wrapflex" style={{ justifyContent: 'center' }}>
                <Link to="/app/studio" className="btn btn--clay btn--sm"><Ico name="plus" />{t('جلسة تصوير جديدة', 'New photo session')}</Link>
                <button className="btn btn--ghost btn--sm" onClick={() => switchTab('demo')}>{t('شاهد أمثلة', 'See examples')}</button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="gal">
          {visJobs.map((j) => (
            <div key={j.id} className={`gal__item gal__job${j.status === 'failed' ? ' is-failed' : ''}`}>
              <div className="gal__jobbox">
                {j.status === 'failed' ? (
                  <>
                    <Ico name="info" />
                    <b>{t('تعذّر التوليد', 'Generation failed')}</b>
                    <small className="gal__err">{t('لم تكتمل الصورة، ولم يُخصم رصيد.', 'The image did not finish, and no credits were charged.')}</small>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => retryJob(j)}>{t('أعد المحاولة', 'Try again')}</button>
                  </>
                ) : (
                  <>
                    <span className="spin" />
                    <b>{tx(jobStageLabel(j))}</b>
                    <small>{jobPct(j)}%</small>
                    <div className="gal__bar"><i style={{ width: `${jobPct(j)}%` }} /></div>
                  </>
                )}
              </div>
              <div className="gal__cap"><b>{j.pose ? tx(j.pose) : t('إطلالة جديدة', 'New look')}</b><small>{j.quality || ''}</small></div>
            </div>
          ))}
          {list.map((p, i) => {
            const on = sel.includes(p.id)
            return (
              <div key={p.id} className={`gal__item${on ? ' is-on' : ''}`}>
                <button type="button" className="gal__open" onClick={() => { setNote(''); setSaved(null); setOpen(i) }} aria-label={t(`عرض ${p.title}`, `View ${tx(p.title)}`)}>
                  {p.url ? <img src={p.url} alt="" loading="lazy" /> : <span className="gal__ph"><Ico name="image" /><small>{t('عيّنة بدون ملف', 'Sample with no file')}</small></span>}
                </button>
                <button type="button" className="gal__sel" aria-pressed={on} aria-label={on ? t('إلغاء التحديد', 'Deselect') : t('تحديد', 'Select')} onClick={() => toggle(p.id)}>{on && <Ico name="check" />}</button>
                <div className="gal__cap"><b>{tx(p.title)}</b><small>{p.demo ? tx(p.sub) : `${fd(p.date)}${p.sub ? ' · ' + tx(p.sub) : ''}`}</small></div>
              </div>
            )
          })}
        </div>
      )}
      <p className="tiny muted" style={{ marginTop: 14 }}>{t('تبقى صورك محفوظة في حسابك.', 'Your images stay saved in your account.')} {tab === 'demo' && t('الأمثلة للعرض فقط وليست من حسابك.', 'Examples are for display only and are not from your account.')}</p>

      {cur && createPortal(
        <div className="lb" role="dialog" aria-modal="true" aria-label={tx(cur.title)} onMouseDown={(e) => { if (e.target === e.currentTarget) { setOpen(null); setNote(''); setSaved(null) } }}>
          <div className="lb__box">
            <div className="lb__img">
              {cur.url ? <img src={cur.full || cur.url} alt={tx(cur.title)} /> : <span className="gal__ph"><Ico name="image" /><small>{t('عيّنة بدون ملف', 'Sample with no file')}</small></span>}
              {/* the arrows ride on the image itself so the bar below stays free for the buttons */}
              {/* arrowLeft is drawn for Arabic and mirrored on English pages, so "previous" carries flip in both */}
              <button type="button" className="lb__nav lb__nav--prev" onClick={() => setOpen(Math.max(0, open! - 1))} disabled={open === 0} aria-label={t('السابقة', 'Previous')}><Ico name="arrowLeft" className="flip" /></button>
              <button type="button" className="lb__nav lb__nav--next" onClick={() => setOpen(Math.min(list.length - 1, open! + 1))} disabled={open === list.length - 1} aria-label={t('التالية', 'Next')}><Ico name="arrowLeft" /></button>
            </div>
            {/* the save confirmation has to show where the button was pressed, not behind the overlay */}
            {noteView && <p className="lb__note" role="status">{noteView}</p>}
            <div className="lb__bar">
              <div><b>{tx(cur.title)}</b><small>{cur.demo ? tx(cur.sub) : fd(cur.date)}</small></div>
              <div className="lb__acts">
                <label className="sr-only" htmlFor="lb-fmt">{t('صيغة التنزيل', 'Download format')}</label>
                <select id="lb-fmt" className="select lb__fmt" value={fmt} onChange={(e) => setFmt(e.target.value as Fmt)}>
                  {fmtOpts.map((f) => (
                    <option key={f} value={f}>{f === 'orig' ? `${fmtLabel('orig', lang)} (${extOf(cur).toUpperCase()})` : FMT_LABEL[f]}</option>
                  ))}
                </select>
                <button type="button" className="btn btn--clay btn--sm" disabled={!cur.url || busy} onClick={() => download([cur])}><Ico name="download" />{busy ? '…' : t('تنزيل', 'Download')}</button>
                {!cur.demo && (
                  <button type="button" className="btn btn--sm lb__del" disabled={deleting} aria-haspopup="dialog"
                    onClick={() => { setSaved(null); setNote(''); setDelAsk(cur.id) }} aria-label={t('حذف', 'Delete')} title={t('حذف', 'Delete')}>
                    <Ico name="trash" />
                  </button>
                )}
                <button type="button" className="iconbtn" onClick={closeLb} aria-label={t('إغلاق', 'Close')} autoFocus><Ico name="x" /></button>
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}
      {/* the delete question opens over the viewer; a click outside or Esc closes it and deletes nothing */}
      {cur && delAsk === cur.id && createPortal(
        <div className="confirm confirm--top" role="alertdialog" aria-modal="true" aria-labelledby="del-img-t" aria-describedby="del-img-p"
          onMouseDown={(e) => { if (e.target === e.currentTarget && !deleting) setDelAsk(null) }}>
          <div className="confirm__box">
            <b className="confirm__t" id="del-img-t">{t('هل تريد حذف هذه الصورة؟', 'Delete this image?')}</b>
            <span className="confirm__p" id="del-img-p">{t('سيُحذف الملف نهائياً من حسابك، ولا يمكن استرجاعه.', 'The file is removed from your account for good and cannot be recovered.')}</span>
            <div className="confirm__acts">
              <button type="button" className="btn btn--danger btn--sm" disabled={deleting} onClick={() => delImage(cur)}>{deleting ? t('جارٍ الحذف…', 'Deleting…') : t('احذف', 'Delete')}</button>
              <button type="button" className="btn btn--ghost btn--sm" disabled={deleting} onClick={() => setDelAsk(null)} autoFocus>{t('إلغاء', 'Cancel')}</button>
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
  { id: 'account', label: L('الحساب', 'Account'), icon: 'users' },
  { id: 'password', label: L('كلمة المرور', 'Password'), icon: 'shield' },
  { id: 'integrations', label: L('التكاملات', 'Integrations'), icon: 'plug' },
  { id: 'language', label: L('اللغة', 'Language'), icon: 'languages' },
  { id: 'security', label: L('الجلسات والأمان', 'Sessions and security'), icon: 'logout' },
]

function AccountSection({ sb, uid, email }: { sb: Sb | null; uid: string | null; email: string }) {
  const [name, setName] = useState('')
  const [saved, setSaved] = useState('')
  const [plan, setPlan] = useState('')
  const [nMsg, setNMsg] = useState<Msg>({ tone: '', text: '' })
  const [busy, setBusy] = useState('')
  const t = useT()
  const lang = useLang()

  useEffect(() => {
    if (!sb || !uid) return
    sb.from('profiles').select('full_name,plan').eq('id', uid).maybeSingle().then((r: { data?: { full_name?: string; plan?: string } | null }) => {
      setName(r.data?.full_name || ''); setSaved(r.data?.full_name || ''); setPlan(r.data?.plan || '')
    })
  }, [sb, uid])

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault()
    const v = name.trim().replace(/\s+/g, ' ')
    if (v.length < 2 || v.length > 60) { setNMsg({ tone: 'err', text: t('اكتب اسماً من 2 إلى 60 حرفاً.', 'Enter a name of 2 to 60 characters.') }); return }
    setBusy('name')
    const r = await sb.rpc('set_my_name', { p_name: v })
    setBusy('')
    if (r.error) { setNMsg({ tone: 'err', text: t('تعذّر حفظ الاسم. حاول مرة أخرى.', 'Could not save the name. Please try again.') }); return }
    setSaved(v); setName(v)
    window.dispatchEvent(new CustomEvent('sd:profile', { detail: { name: v } }))
    setNMsg({ tone: 'ok', text: t('تم حفظ الاسم.', 'Name saved.') })
  }

  const PLAN: Record<string, string> = lang === 'en'
    ? { free: 'Free', starter: plansEn.starter?.name || 'Starter', pro: plansEn.pro?.name || 'Pro', business: plansEn.business?.name || 'Business' }
    : { free: 'المجانية', starter: 'المبتدئة', pro: 'الاحترافية', business: 'الأعمال' }
  return (
    <section className="set" id="account" aria-labelledby="account-h">
      <header className="set__head"><h2 id="account-h">{t('الحساب', 'Account')}</h2><p>{t('الاسم يظهر في قائمة حسابك وفي الفواتير.', 'Your name shows in your account menu and on invoices.')}</p></header>
      <form className="set__body" onSubmit={saveName}>
        <div className="field">
          <label htmlFor="s-name">{t('الاسم أو اسم المتجر', 'Your name or store name')}</label>
          <input id="s-name" className="input" autoComplete="name" maxLength={60} value={name} onChange={(e) => { setName(e.target.value); setNMsg({ tone: '', text: '' }) }} />
        </div>
        <Status m={nMsg} />
        <div className="set__foot"><button className="btn btn--clay btn--sm" disabled={busy !== '' || !sb || name.trim() === saved}>{busy === 'name' ? t('جارٍ الحفظ…', 'Saving…') : t('حفظ الاسم', 'Save name')}</button></div>
      </form>
      {/* changing the address is off: the owner removed it, and the auth setting refuses it too */}
      <div className="set__body set__row">
        <span><b>{t('البريد الإلكتروني', 'Email')}</b><small className="muted" dir="ltr">{email || '—'}</small></span>
      </div>
      <div className="set__body set__row">
        <span><b>{t('الباقة', 'Plan')}</b><small className="muted">{PLAN[plan] || plan || '—'}</small></span>
        <Link to="/app/billing" className="btn btn--ghost btn--sm">{t('إدارة الاشتراك', 'Manage plan')}</Link>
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
  const t = useT()
  const LABEL = useLang() === 'en' ? ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'] : ['ضعيفة جداً', 'ضعيفة', 'متوسطة', 'جيدة', 'قوية']
  // arriving from a password-recovery email (cloud.js sets this for this tab only, for one hour): the email link
  // already proved who this is, and they do not know the old password, so that box is skipped this once
  const [recovery, setRecovery] = useState(() => {
    try { const at = Number(sessionStorage.getItem('sadara.recovery') || 0); return at > 0 && Date.now() - at < 3600_000 } catch { return false }
  })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!recovery && !cur) { setM({ tone: 'err', text: t('اكتب كلمة المرور الحالية.', 'Enter your current password.') }); return }
    if (pw.length < 8) { setM({ tone: 'err', text: t('كلمة المرور الجديدة 8 أحرف على الأقل.', 'The new password needs at least 8 characters.') }); return }
    if (!(/[a-z]/i.test(pw) && /\d/.test(pw))) { setM({ tone: 'err', text: t('استخدم حروفاً وأرقاماً معاً.', 'Use both letters and numbers.') }); return }
    if (pw !== pw2) { setM({ tone: 'err', text: t('التأكيد لا يطابق كلمة المرور الجديدة.', 'The confirmation does not match the new password.') }); return }
    if (!recovery && pw === cur) { setM({ tone: 'err', text: t('اختر كلمة مرور مختلفة عن الحالية.', 'Choose a password different from your current one.') }); return }
    setBusy(true)
    if (!recovery) {
      // confirm the current password first, so an unattended open session cannot change it
      const captcha = await captchaToken()
      const re = await sb.auth.signInWithPassword({ email, password: cur, options: { captchaToken: captcha } })
      captchaReset()
      if (re.error) {
        setBusy(false)
        setM({ tone: 'err', text: /captcha/i.test(re.error.message || '') ? t('تعذّر التحقق الأمني من المتصفح. حدّث الصفحة ثم حاول مرة أخرى.', 'The browser security check failed. Refresh the page, then try again.') : t('كلمة المرور الحالية غير صحيحة.', 'Your current password is not correct.') })
        return
      }
    }
    const r = await sb.auth.updateUser({ password: pw })
    setBusy(false)
    if (r.error) { setM({ tone: 'err', text: t('تعذّر تغيير كلمة المرور. حاول مرة أخرى.', 'Could not change the password. Please try again.') }); return }
    setCur(''); setPw(''); setPw2('')
    if (recovery) { try { sessionStorage.removeItem('sadara.recovery') } catch { /* ignore */ } setRecovery(false) }
    setM({ tone: 'ok', text: t('تم تغيير كلمة المرور.', 'Password changed.') })
  }

  const type = show ? 'text' : 'password'
  return (
    <section className="set" id="password" aria-labelledby="password-h">
      <header className="set__head"><h2 id="password-h">{t('كلمة المرور', 'Password')}</h2><p>{t('8 أحرف على الأقل، بحروف وأرقام.', 'At least 8 characters, with letters and numbers.')}</p></header>
      <form className="set__body" onSubmit={submit}>
        {/* hidden username helps password managers attach the new password to the right account */}
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        {recovery
          ? <div className="notice">{t('دخلت عبر رابط استعادة كلمة المرور. اختر كلمة مرور جديدة الآن.', 'You signed in with a password-recovery link. Choose a new password now.')}</div>
          : <div className="field">
              <label htmlFor="s-cur">{t('كلمة المرور الحالية', 'Current password')}</label>
              <input id="s-cur" className="input" type={type} dir="ltr" autoComplete="current-password" value={cur} onChange={(e) => { setCur(e.target.value); setM({ tone: '', text: '' }) }} />
            </div>}
        <div className="grid2">
          <div className="field">
            <label htmlFor="s-new">{t('كلمة المرور الجديدة', 'New password')}</label>
            <input id="s-new" className="input" type={type} dir="ltr" autoComplete="new-password" value={pw} onChange={(e) => { setPw(e.target.value); setM({ tone: '', text: '' }) }} aria-describedby="s-strength" />
            {pw && <div id="s-strength" className={`pwm pwm--${s}`}><i /><i /><i /><i /><span>{LABEL[s]}</span></div>}
          </div>
          <div className="field">
            <label htmlFor="s-new2">{t('تأكيد كلمة المرور', 'Confirm password')}</label>
            <input id="s-new2" className="input" type={type} dir="ltr" autoComplete="new-password" value={pw2} onChange={(e) => { setPw2(e.target.value); setM({ tone: '', text: '' }) }} />
          </div>
        </div>
        <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> {t('إظهار كلمات المرور', 'Show passwords')}</label>
        <Status m={m} />
        <div data-captcha className="captcha" />
        <div className="set__foot"><button className="btn btn--clay btn--sm" disabled={busy || !sb || !email}>{busy ? t('جارٍ التغيير…', 'Changing…') : t('تغيير كلمة المرور', 'Change password')}</button></div>
      </form>
    </section>
  )
}

function IntegrationsSection() {
  const nav = useNav()
  const t = useT()
  const cl = useCloud()
  const store = cl.user?.store || ''
  const [disconnecting, setDisconnecting] = useState(false)
  const [disconnectError, setDisconnectError] = useState(false)
  const disconnect = async () => {
    setDisconnecting(true)
    setDisconnectError(false)
    const saved = await writeStore(cl, '')
    setDisconnecting(false)
    setDisconnectError(saved !== 'ok')
  }
  const apps = [
    { id: 'shopify', name: t('شوبيفاي', 'Shopify'), d: t('استيراد المنتجات من الكتالوج العام لمتجرك عبر رابطه، بدون تركيب تطبيق.', 'Import products from your store\'s public catalog using its link, with no app to install.'), on: true },
    { id: 'salla', name: t('سلة', 'Salla'), d: t('تطبيق داخل لوحة سلة: اختر المنتجات، أنشئ الصور، وأرجعها إلى صفحة المنتج.', 'An app inside your Salla dashboard: pick products, create images, and send them back to the product page.'), on: false },
    { id: 'api', name: t('واجهة برمجية (API)', 'API'), d: t('للوكالات والأنظمة: إنشاء الجلسات وإدارة الرصيد عبر REST بمفاتيح لكل فريق.', 'For agencies and systems: create sessions and manage credits over REST, with keys for each team.'), on: false },
  ]
  return (
    <section className="set" id="integrations" aria-labelledby="integrations-h">
      <header className="set__head"><h2 id="integrations-h">{t('التكاملات', 'Integrations')}</h2><p>{t('اربط متجرك لتستورد المنتجات بدل إدخالها يدوياً.', 'Connect your store to import products instead of adding them by hand.')}</p></header>
      <div className="set__body">
        <div className="intg">
          {apps.map((a) => (
            <div key={a.id} className={`intg__card${a.on ? '' : ' is-soon'}`}>
              <div className="intg__top">
                <span className={`intg__logo intg__logo--${a.id}`} aria-hidden="true">{a.id === 'api' ? <Ico name="plug" /> : a.name.slice(0, 1)}</span>
                <b>{a.name}</b>
                <span className={`tag${a.on ? (a.id === 'shopify' && store ? ' tag--pine' : '') : ''}`}>{a.on ? (store ? t('متصل', 'Connected') : t('متاح', 'Available')) : t('قريباً', 'Coming soon')}</span>
              </div>
              <p>{a.d}</p>
              {a.id === 'shopify' && store && <div className="intg__store"><Ico name="store" /><span dir="ltr">{store}</span></div>}
              <div className="intg__act">
                {a.id === 'shopify' ? (
                  <>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => nav('/app/products?import=1')}><Ico name="download" />{store ? t('استيراد مرة أخرى', 'Import again') : t('استيراد المنتجات', 'Import products')}</button>
                    {store && <button type="button" className="linkbtn" disabled={disconnecting} onClick={disconnect}>{t('فصل المتجر', 'Disconnect store')}</button>}
                  </>
                ) : (
                  <button type="button" className="btn btn--ghost btn--sm" disabled>{t('قريباً', 'Coming soon')}</button>
                )}
              </div>
            </div>
          ))}
        </div>
        {disconnectError && <p role="status">{t('تعذّر فصل المتجر. حاول مرة أخرى.', 'Could not disconnect the store. Try again.')}</p>}
        <p className="tiny muted" style={{ marginTop: 10 }}>{t('فصل المتجر يزيل رابطه من حسابك، ولا يحذف المنتجات المستوردة.', 'Disconnecting removes the store link from your account. It does not delete imported products.')}</p>
      </div>
    </section>
  )
}

/** What the identity form edits: every field filled, so the preview and the dirty check are simple. */
type IdDraft = { model: string; bg: string; ratio: string; quality: string; poses: string[] }
function draftOf(p: StudioPrefs): IdDraft {
  const poses = (p.poses || []).filter((x) => POSES.includes(x))
  return {
    model: models.some((x) => x.id === p.model) ? p.model! : '',
    bg: BGS.some((b) => b.id === p.bg) ? p.bg! : BGS[0].id,
    ratio: RATIO_OPTS.some((r) => r.id === p.ratio) ? p.ratio! : '3:4',
    quality: ['HD', '2K', '4K'].includes(p.quality || '') ? p.quality! : '2K',
    poses: poses.length ? poses : [POSES[0], POSES[1]],
  }
}
const sameDraft = (a: IdDraft, b: IdDraft) => JSON.stringify(a) === JSON.stringify(b)

/**
 * A page of its own in the sidebar: the look every new photo session starts from.
 * Changes stay a draft (shown live in the preview) until Save; the account copy is written only then.
 */
export function Identity() {
  const t = useT()
  const cl = useCloud()
  const prefs = cl.user?.prefs
  const [saved, setSaved] = useState<IdDraft>(() => draftOf(prefs ?? {}))
  const [d, setD] = useState<IdDraft>(saved)
  const [busy, setBusy] = useState(false)
  const [m, setM] = useState<Msg>({ tone: '', text: '' })
  const savedRef = useRef(saved)
  savedRef.current = saved
  // Follow account metadata updates without throwing away a draft in progress.
  useEffect(() => {
    const n = draftOf(prefs ?? {})
    setD((cur) => sameDraft(cur, savedRef.current) ? n : cur)
    setSaved(n)
  }, [prefs])
  const dirty = !sameDraft(d, saved)
  const set = (patch: Partial<IdDraft>) => { setD({ ...d, ...patch }); setM({ tone: '', text: '' }) }
  const togglePose = (x: string) => {
    const on = d.poses.includes(x)
    if (on && d.poses.length === 1) { setM({ tone: 'err', text: t('اترك وضعية واحدة على الأقل.', 'Keep at least one pose.') }); return }
    set({ poses: on ? d.poses.filter((y) => y !== x) : POSES.filter((y) => y === x || d.poses.includes(y)) })
  }
  const save = async () => {
    setBusy(true)
    const draft = d
    const r = await writePrefs(cl, { ...prefs, model: draft.model || undefined, bg: draft.bg, ratio: draft.ratio, quality: draft.quality, poses: draft.poses })
    setBusy(false)
    if (r === 'ok') setSaved(draft)
    setM(r === 'ok' ? { tone: 'ok', text: t('تم الحفظ في حسابك. تبدأ بها كل جلسة تصوير جديدة، على أي جهاز.', 'Saved to your account. Every new photo session starts with it, on any device.') }
      : r === 'auth' ? { tone: 'err', text: t('انتهت جلستك. سجّل الدخول من جديد ثم احفظ مرة أخرى.', 'Your session ended. Sign in again, then save once more.') }
      : { tone: 'err', text: t('تعذّر الحفظ في حسابك. تحقّق من الاتصال وحاول مرة أخرى.', 'Could not save to your account. Check your connection and try again.') })
  }
  const mo = models.find((x) => x.id === d.model)
  const bg = BGS.find((b) => b.id === d.bg) ?? BGS[0]
  const ratioLabel = RATIO_OPTS.find((r) => r.id === d.ratio)
  return (
    <AppShell title={t('هوية المتجر', 'Store identity')}>
      <div className="setmain idpage">
        <section className="set idprev" aria-label={t('معاينة الهوية', 'Identity preview')}>
          <div className="idprev__top">
            <div className="idprev__img">{mo ? <img src={mo.img} alt="" /> : <span className="gal__ph"><Ico name="users" /></span>}<small>{mo ? `${t(mo.name)} · ${t(mo.country)}` : t('عارض حسب المنتج', 'Model to suit the product')}</small></div>
            <div className="idprev__img">{bg.img ? <img src={bg.img} alt="" /> : <span className="gal__ph"><Ico name="image" /></span>}<small>{t(bg.id)}</small></div>
            <div className="idprev__txt">
              <b>{t('كل جلسة جديدة تبدأ من هنا', 'Every new session starts here')}</b>
              <p className="small muted">{t('الكادر', 'Framing')} {ratioLabel ? t(ratioLabel.label) : ''} <span dir="ltr">{d.ratio}</span> · {t('الجودة', 'Quality')} {d.quality}</p>
              {dirty
                ? <p className="small" style={{ color: 'var(--clay)' }}>{t('معاينة لتغييرات لم تُحفظ بعد.', 'Previewing changes that are not saved yet.')}</p>
                : <Link to="/app/studio" className="btn btn--ghost btn--sm" style={{ marginTop: 10 }}><Ico name="camera" />{t('ابدأ جلسة بهذه الهوية', 'Start a session with this identity')}</Link>}
            </div>
          </div>
          <div className="idprev__poses">
            <small className="muted">{t(`الوضعيات: ${d.poses.length} لكل منتج`, `Poses: ${d.poses.length} per product`)}</small>
            <div className="idprev__strip">
              {d.poses.map((x) => (
                <figure key={x}><img src={POSE_IMG[x]} alt="" loading="lazy" /><figcaption>{t(x)}</figcaption></figure>
              ))}
            </div>
          </div>
        </section>

        <section className="set" id="studio" aria-labelledby="studio-h">
          <header className="set__head"><h2 id="studio-h">{t('العارض والخلفية والكادر', 'Model, background and framing')}</h2><p>{t('ثبّت العارض والخلفية والكادر والوضعيات، لتبدأ بها كل جلسة تصوير جديدة فتبدو صور متجرك كعلامة واحدة. تُحفظ في حسابك وتظهر على كل أجهزتك، ويمكنك تغييرها داخل أي جلسة.', 'Lock the model, background, framing and poses so every new photo session starts with them and your store looks like one brand. Saved to your account on all your devices, and you can still change them inside any session.')}</p></header>
          <div className="set__body grid2">
            <div className="field">
              <label htmlFor="s-m">{t('العارض', 'Model')}</label>
              <select id="s-m" className="select" value={d.model} onChange={(e) => set({ model: e.target.value })}>
                <option value="">{t('يُختار حسب المنتج', 'Chosen to suit the product')}</option>
                {models.map((x) => <option key={x.id} value={x.id}>{t(x.name)} · {t(x.country)}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="s-bg">{t('الخلفية', 'Background')}</label>
              <select id="s-bg" className="select" value={d.bg} onChange={(e) => set({ bg: e.target.value })}>
                {BGS.map((b) => <option key={b.id} value={b.id}>{t(b.id)} · {t(b.kind)}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="s-r">{t('الكادر', 'Framing')}</label>
              <select id="s-r" className="select" value={d.ratio} onChange={(e) => set({ ratio: e.target.value })}>
                {RATIO_OPTS.map((r) => <option key={r.id} value={r.id}>{t(r.label)} · {r.id}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="s-q">{t('الجودة', 'Quality')}</label>
              <select id="s-q" className="select" value={d.quality} onChange={(e) => set({ quality: e.target.value })}>
                {/* the price comes from the same table the wizard charges from, never typed twice */}
                {QUALITY.map((q) => (
                  <option key={q.id} value={q.id}>{q.id} · {t(`${q.cost} رصيداً للصورة`, `${q.cost} credits per image`)}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="set__body">
            <div className="field">
              <span className="label" id="s-p">{t(`الوضعيات (${d.poses.length} مختارة · كل وضعية صورة)`, `Poses (${d.poses.length} selected · one image per pose)`)}</span>
              <div className="posepicks" role="group" aria-labelledby="s-p">
                {POSES.map((x) => {
                  const on = d.poses.includes(x)
                  return (
                    <button key={x} type="button" className={`pick posepick${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => togglePose(x)}>
                      <span className="pick__img"><img src={POSE_IMG[x]} alt="" loading="lazy" /></span>
                      <span className="pick__meta"><b>{t(x)}</b></span>
                      {on && <span className="pick__check"><Ico name="check" /></span>}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
          <div className="set__foot idfoot">
            <Status m={m} />
            <span className="idfoot__btns">
              {dirty && <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setD(saved); setM({ tone: '', text: '' }) }} disabled={busy}>{t('تراجع', 'Discard')}</button>}
              <button type="button" className="btn btn--clay btn--sm" onClick={save} disabled={!dirty || busy}>{busy ? t('جارٍ الحفظ…', 'Saving…') : t('حفظ الهوية', 'Save identity')}</button>
            </span>
          </div>
        </section>
      </div>
    </AppShell>
  )
}

// the language lives in the address (/en), so choosing one opens this same page in that language
function LanguageSection() {
  const t = useT()
  const lang = useLang()
  const loc = useLocation()
  const go = useNavigate()
  const pick = (l: Lang) => {
    if (l === lang) return
    go(withLang(stripLang(loc.pathname), l) + '#language')
  }
  return (
    <section className="set" id="language" aria-labelledby="language-h">
      <header className="set__head"><h2 id="language-h">{t('اللغة', 'Language')}</h2><p>{t('لغة الموقع ولوحة التحكم. صورك وبياناتك لا تتغيّر.', 'The language of the site and your dashboard. Your images and data stay the same.')}</p></header>
      <div className="set__body">
        <div className="row gap-8 wrapflex" role="group" aria-label={t('لغة الواجهة', 'Interface language')}>
          <button type="button" className="chip" lang="ar" aria-pressed={lang === 'ar'} onClick={() => pick('ar')}>العربية</button>
          <button type="button" className="chip" lang="en" aria-pressed={lang === 'en'} onClick={() => pick('en')}>English</button>
        </div>
      </div>
    </section>
  )
}

// the sessions list needs plain words, not a user-agent string
function deviceOf(ua: string, lang: Lang) {
  const s = ua || ''
  const browser = /Edg\//.test(s) ? 'Edge' : /OPR\//.test(s) ? 'Opera' : /Firefox\//.test(s) ? 'Firefox' : /Chrome\//.test(s) ? 'Chrome' : /Safari\//.test(s) ? 'Safari' : lang === 'en' ? 'Browser' : 'متصفح'
  const os = /iPhone|iPad|iPod/.test(s) ? 'iOS' : /Android/.test(s) ? 'Android' : /Mac OS X/.test(s) ? 'macOS' : /Windows/.test(s) ? 'Windows' : /Linux/.test(s) ? 'Linux' : ''
  return os ? browser + ' · ' + os : browser
}

function sinceLabel(iso: string, lang: Lang) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (lang === 'en') {
    if (m < 1) return 'Just now'
    if (m < 60) return m === 1 ? '1 minute ago' : `${m} minutes ago`
    const h = Math.round(m / 60)
    if (h < 24) return h === 1 ? '1 hour ago' : `${h} hours ago`
    const d = Math.round(h / 24)
    return d === 1 ? '1 day ago' : `${d} days ago`
  }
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
  const t = useT()
  const lang = useLang()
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
    if (r.error) { setM({ tone: 'err', text: t('تعذّر إنهاء الجلسة. حاول مرة أخرى.', 'Could not end the session. Please try again.') }); return }
    setM({ tone: 'ok', text: t('أُنهيت الجلسة.', 'Session ended.') })
    void loadSessions()
  }
  const everywhere = async () => {
    if (!arm) { setArm(true); return }
    setBusy(true)
    const r = await sb.auth.signOut({ scope: 'global' })
    if (r?.error) { setBusy(false); setArm(false); setM({ tone: 'err', text: t('تعذّر تسجيل الخروج. حاول مرة أخرى.', 'Could not sign out. Please try again.') }); return }
    try { Object.keys(localStorage).filter((k) => k.startsWith('sadara.')).forEach((k) => localStorage.removeItem(k)) } catch { /* ignore */ }
    location.replace(localPath('/login'))
  }
  return (
    <section className="set" id="security" aria-labelledby="security-h">
      <header className="set__head"><h2 id="security-h">{t('الجلسات والأمان', 'Sessions and security')}</h2><p>{t('إن فقدت جهازاً أو شككت في دخول غيرك، سجّل الخروج من كل الأجهزة ثم غيّر كلمة المرور.', 'If you lose a device or suspect someone else signed in, sign out on all devices, then change your password.')}</p></header>
      <div className="set__body" style={{ display: 'block' }}>
        <b style={{ display: 'block', marginBottom: 4 }}>{t('الجلسات المفتوحة', 'Open sessions')}</b>
        <small className="muted">{t('كل جهاز مسجّل الدخول بحسابك الآن. أنهِ أي جلسة لا تعرفها.', 'Every device signed in to your account right now. End any session you do not recognize.')}</small>
        <div className="sesslist" style={{ marginTop: 10 }}>
          {sessions === null && <span className="skel skel--txt" aria-hidden="true" />}
          {sessions !== null && sessions.length === 0 && <small className="muted">{t('لا جلسات أخرى.', 'No other sessions.')}</small>}
          {(sessions || []).map((s) => (
            <div key={s.id} className="sessrow">
              <span className="sessrow__main">
                <b>{deviceOf(s.user_agent, lang)}{s.is_current && <span className="tag tag--clay" style={{ marginInlineStart: 8 }}>{t('هذا الجهاز', 'This device')}</span>}</b>
                <small className="muted">{sinceLabel(s.updated_at, lang)}{s.ip ? ` · ${s.ip}` : ''}</small>
              </span>
              {!s.is_current && (
                <button type="button" className="btn btn--ghost btn--sm" disabled={revoking === s.id} onClick={() => revoke(s.id)}>
                  {revoking === s.id ? '…' : t('إنهاء', 'End')}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="set__body set__row">
        <span><b>{t('تسجيل الخروج من كل الأجهزة', 'Sign out on all devices')}</b><small className="muted">{t('ينهي كل الجلسات المفتوحة، بما فيها هذا الجهاز.', 'Ends every open session, including this device.')}</small></span>
        <button type="button" className={`btn btn--sm ${arm ? 'btn--danger' : 'btn--ghost'}`} disabled={busy || !sb} onClick={everywhere}>
          {busy ? t('جارٍ الخروج…', 'Signing out…') : arm ? t('اضغط مرة أخرى للتأكيد', 'Press again to confirm') : t('خروج من كل الأجهزة', 'Sign out everywhere')}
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
  const t = useT()

  // jump to #section on load (links from the sidebar and products page)
  useEffect(() => {
    const id = loc.hash.slice(1)
    if (!id) return
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }, [loc.hash, loc.pathname]) // pathname too: switching language keeps #language but changes the path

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
    <AppShell title={t('الإعدادات', 'Settings')}>
      {cl.status === 'out' && <div className="notice notice--warn" style={{ marginBottom: 16 }}>{t('سجّل الدخول لتعديل بيانات حسابك.', 'Sign in to edit your account details.')} <Link to="/login" className="underlined">{t('تسجيل الدخول', 'Sign in')}</Link></div>}
      <div className="setwrap">
        <nav className="setnav" aria-label={t('أقسام الإعدادات', 'Settings sections')}>
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className={active === s.id ? 'is-active' : ''} aria-current={active === s.id ? 'true' : undefined}
              onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); history.replaceState(null, '', `#${s.id}`); setActive(s.id) }}>
              <Ico name={s.icon} />{t(s.label)}
            </a>
          ))}
        </nav>
        <div className="setmain">
          <AccountSection sb={sb} uid={cl.user?.id || null} email={email} />
          <PasswordSection sb={sb} email={email} />
          <IntegrationsSection />
          <LanguageSection />
          <SecuritySection sb={sb} />
        </div>
      </div>
    </AppShell>
  )
}

/* ------------------------------------------------------------------ */
/* billing                                                             */
/* ------------------------------------------------------------------ */

/** One line of «حركة الرصيد»: a whole photo session (every image's charge and refund together) or a single entry. */
type Move = {
  id: string; delta: number; label: string; date: string | null
  session: string | null; images: number; failed: number; charged: number; refunded: number
  thumb: string | null; model: string | null; background: string | null; quality: string | null
}

/** Turns a ledger reason code into Arabic; unknown codes fall back to add/charge. */
function moveLabel(raw: unknown, delta: number) {
  const k = String(raw || '').toLowerCase()
  const MAP: Record<string, string> = {
    signup: 'رصيد الترحيب', welcome: 'رصيد الترحيب', grant: 'رصيد مضاف', bonus: 'رصيد هدية', admin: 'تعديل من الإدارة',
    admin_add: 'تعديل من الإدارة', monthly: 'تجديد الرصيد الشهري', plan: 'تجديد الرصيد الشهري', renewal: 'تجديد الرصيد الشهري', refund: 'استرجاع رصيد',
    session: 'جلسة تصوير', image: 'صورة مولّدة', generate: 'صورة مولّدة', generation: 'صورة مولّدة', sample: 'عيّنة مجانية', purchase: 'شراء رصيد',
  }
  for (const key of Object.keys(MAP)) if (k.includes(key)) return MAP[key]
  return delta >= 0 ? 'رصيد مضاف' : 'خصم رصيد'
}

export function Billing() {
  const { cl, acct } = useAccount()
  const [moves, setMoves] = useState<Move[] | null>(null)
  // the ledger only grows, so it is paged on the server: one page of rows, plus the real total
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  const [usedMonth, setUsedMonth] = useState(0)
  const nav = useNav()
  const [pick, setPick] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const t = useT()
  const tx = useTx()
  const lang = useLang()
  const fd = useFmtDate()

  // one page of the history, grouped by session on the server (my_credit_history), plus this month's net spend
  useEffect(() => {
    if (cl.status === 'out') { setMoves([]); setTotal(0); return }
    if (cl.status !== 'in') return
    const start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0)
    cl.sb.rpc('my_credit_history', { p_offset: page * LEDGER_PAGE, p_limit: LEDGER_PAGE, p_since: start.toISOString() })
      .then(async (r: { error?: unknown; data?: { total?: number; used_since?: number; rows?: Record<string, unknown>[] } | null }) => {
        if (r.error || !r.data) { setMoves([]); return }
        const rows = r.data.rows || []
        // thumbnails live in the private bucket: sign the paths for an hour, as «صوري» does
        const paths = rows.map((m) => String(m.thumb || '')).filter((u) => u && !isHttps(u))
        const signed: Record<string, string> = {}
        if (paths.length) {
          try {
            const sg = await cl.sb.storage.from('generated').createSignedUrls(paths, 3600)
            ;(sg.data || []).forEach((x: { path?: string; signedUrl?: string }) => { if (x.path && x.signedUrl) signed[x.path] = x.signedUrl })
          } catch { /* the row keeps its camera icon */ }
        }
        // a page that emptied (rows removed elsewhere) steps back instead of showing nothing
        if (!rows.length && page > 0) { setPage((x) => Math.max(0, x - 1)); return }
        setTotal(Number(r.data.total) || 0)
        setUsedMonth(Math.max(0, Number(r.data.used_since) || 0))
        setMoves(rows.map((m, i) => {
          const delta = Number(m.net) || 0
          const raw = String(m.thumb || '')
          const thumb = isHttps(raw) ? raw : signed[raw] || null
          return {
            id: String(m.id ?? i), delta, label: moveLabel(m.reason, delta), date: (m.at as string) || null,
            session: m.session_id ? String(m.session_id) : null,
            images: Number(m.images) || 0, failed: Number(m.failed) || 0,
            charged: Number(m.charged) || 0, refunded: Number(m.refunded) || 0, thumb,
            model: m.model ? String(m.model) : null, background: m.background ? String(m.background) : null,
            quality: m.quality ? String(m.quality) : null,
          }
        }))
      }, () => setMoves([]))
  }, [cl, page])

  // the end of the paid month (profiles.plan_until, see supabase/sql/2026-12-21-plan-periods.sql); read on its own so a
  // database without that column yet only hides this line
  const [until, setUntil] = useState<string | null>(null)
  useEffect(() => {
    if (cl.status !== 'in') { setUntil(null); return }
    let alive = true
    cl.sb.from('profiles').select('plan_until').eq('id', cl.user!.id).maybeSingle()
      .then((r: { error?: unknown; data?: { plan_until?: string | null } | null }) => { if (alive) setUntil(r.error ? null : r.data?.plan_until ?? null) }, () => {})
    return () => { alive = false }
  }, [cl, acct?.plan])

  const plans = usePlans()
  // prices in the visitor's currency, as on /pricing (the same remembered country)
  const [country] = useCountry()
  const cur = planInfo(acct?.plan || 'free', plans)
  const curPrice = planPrice(cur, country)
  const fits = (q: keyof typeof IMAGE_CREDITS) => Math.floor(credits / IMAGE_CREDITS[q])
  const credits = acct?.credits ?? 0
  const pct = cur.allowance ? Math.min(100, Math.round((credits / cur.allowance) * 100)) : 0
  const target = pick && pick !== cur.id ? plans.find((p) => p.id === pick) : null
  const up = target ? target.monthly > cur.monthly : false
  // page numbers under the table: first and last always reachable, a window around the current page
  const pages = Math.max(1, Math.ceil(total / LEDGER_PAGE))
  const pageList = (() => {
    const all = Array.from({ length: pages }, (_, i) => i)
    if (pages <= 7) return all
    const win = all.filter((p) => Math.abs(p - page) <= 1)
    const set = new Set([0, pages - 1, ...win])
    const out: number[] = []
    let prev = -2
    for (const p of [...set].sort((a, b) => a - b)) {
      if (p - prev > 1) out.push(-1) // gap marker
      out.push(p)
      prev = p
    }
    return out
  })()

  return (
    <AppShell title={t('الرصيد', 'Plan & credits')}>
      {cl.status === 'out' && <div className="notice notice--warn" style={{ marginBottom: 16 }}>{t('سجّل الدخول لعرض باقتك ورصيدك.', 'Sign in to see your plan and credits.')} <Link to="/login" className="underlined">{t('تسجيل الدخول', 'Sign in')}</Link></div>}
      <div className="bill">
        <section className="bill__card" aria-labelledby="bill-plan">
          <div className="row between">
            <h2 id="bill-plan">{t('باقتك', 'Your plan')}</h2>
            {acct && <span className="tag tag--pine">{t('نشطة', 'Active')}</span>}
          </div>
          {!acct ? (
            <div style={{ display: 'grid', gap: 10, marginTop: 14 }}><span className="skel" style={{ width: '50%', height: 22 }} /><span className="skel" style={{ width: '80%' }} /><span className="skel" /></div>
          ) : (
            <>
              <div className="bill__plan">
                <b>{planText(cur, lang).name}</b>
                <span>{curPrice.monthly ? <>{priceText(curPrice.monthly, curPrice.currency, lang === 'en')} {t('/ شهر', '/ month')}</> : t('مجاناً', 'Free')}</span>
              </div>
              <div className="bill__bal">
                <div><small>{t('الرصيد المتبقي', 'Credits left')}</small><b>{credits}</b></div>
                <div><small>{t('الرصيد الشهري', 'Monthly credits')}</small><span>{cur.allowance}</span></div>
                <div><small>{t('مستخدم هذا الشهر', 'Used this month')}</small><span>{moves ? usedMonth : '—'}</span></div>
              </div>
              {until && acct && acct.plan !== 'free' && (
                <p className="tiny muted" style={{ margin: '-4px 0 12px' }}>
                  {t(`باقتك مدفوعة حتى ${fd(until)}. إن لم تُجدَّد تعود بعدها إلى الباقة المجانية، ويبقى رصيدك المتبقي.`,
                    `Your plan is paid until ${fd(until)}. If it is not renewed, you move to the free plan after that and keep the credits you have left.`)}
                </p>
              )}
              <div className="meter" role="img" aria-label={t(`متبقٍ ${pct}% من الرصيد الشهري`, `${pct}% of monthly credits left`)}><i style={{ width: `${pct}%` }} /></div>
              <p className="tiny muted" style={{ marginTop: 8 }}>
                {lang === 'en'
                  ? `Your credits cover about ${fits('HD')} ${fits('HD') === 1 ? 'image' : 'images'} in HD, ${fits('2K')} in 2K or ${fits('4K')} in 4K.`
                  : `يكفي رصيدك لنحو ${imagesAr(fits('HD'))} بجودة HD، أو ${fits('2K')} بدقة 2K، أو ${fits('4K')} بدقة 4K.`}
              </p>
            </>
          )}
        </section>

        <section className="bill__card" aria-labelledby="bill-change">
          <h2 id="bill-change">{t('الباقات', 'Plans')}</h2>
          <div className="bill__plans" role="radiogroup" aria-label={t('اختر باقة', 'Choose a plan')}>
            {plans.map((p) => {
              const isCur = acct && p.id === cur.id
              const on = (pick ?? cur.id) === p.id
              return (
                <button key={p.id} type="button" role="radio" aria-checked={on} className={`bill__opt${on ? ' is-on' : ''}`} onClick={() => { setPick(p.id); setNote('') }}>
                  <span><b>{planText(p, lang).name}</b><small>{planText(p, lang).credits}</small></span>
                  <span className="bill__price">{p.monthly ? priceText(planPrice(p, country).monthly, planPrice(p, country).currency, lang === 'en') : t('مجاناً', 'Free')}{p.monthly ? <small>{t('/ شهر', '/ month')}</small> : null}</span>
                  {isCur && <span className="tag">{t('باقتك', 'Your plan')}</span>}
                </button>
              )
            })}
          </div>
          {target && (
            <div className="bill__cta">
              <button type="button" className="btn btn--clay btn--block" onClick={() => setNote(t('الدفع غير مفعّل بعد. سنفتح تغيير الباقة فور ربط بوابة الدفع، ولن يُخصم منك شيء الآن.', 'Payments are not live yet. Plan changes open as soon as the payment gateway is connected, and you will not be charged anything now.'))}>
                {up ? t(`الترقية إلى ${target.name}`, `Upgrade to ${planText(target, 'en').name}`) : t(`التحويل إلى ${target.name}`, `Switch to ${planText(target, 'en').name}`)}
              </button>
            </div>
          )}
          <p className={note ? 'notice' : 'tiny muted'} style={{ marginTop: 12 }} role="status">{note || t('قارن المزايا كاملة في صفحة الباقات.', 'Compare every feature on the pricing page.')} {!note && <Link to="/pricing" className="underlined">{t('عرض الباقات', 'See plans')}</Link>}</p>
        </section>
      </div>

      <h2 className="bill__h">{t('حركة الرصيد', 'Credit history')}</h2>
      <div className="table-wrap">
        {moves === null ? (
          [0, 1, 2].map((i) => <div key={i} className="skel-row"><span className="skel" style={{ width: '20%' }} /><span className="skel" style={{ width: '40%' }} /><span className="skel" style={{ width: '10%' }} /></div>)
        ) : !moves.length ? (
          <div className="table__empty"><b>{t('لا حركات رصيد بعد', 'No credit activity yet')}</b><span>{t('كل إضافة أو خصم من رصيدك يظهر هنا.', 'Every credit added to or taken from your balance shows here.')}</span></div>
        ) : (
          <table className="table">
            <thead><tr><th>{t('البيان', 'Description')}</th><th className="hide-sm">{t('التاريخ', 'Date')}</th><th style={{ textAlign: 'end' }}>{t('الرصيد', 'Credits')}</th></tr></thead>
            <tbody>
              {moves.map((m) => {
                const href = m.session ? `/app/gallery?session=${m.session}` : ''
                const who = m.model ? models.find((x) => x.id === m.model) : null
                const facts = [who ? t(who.name) : '', m.background ? tx(m.background) : '', m.quality || ''].filter(Boolean).join(' · ')
                return (
                  <tr key={m.id} className={href ? 'dshoot-row' : undefined}
                    onClick={href ? (e) => { if (!(e.target as HTMLElement).closest('a')) nav(href) } : undefined}>
                    <td>
                      <div className="dshoot">
                        <span className="dshoot__thumb">{m.thumb ? <img src={m.thumb} alt="" loading="lazy" /> : <Ico name={href ? 'camera' : m.delta >= 0 ? 'plus' : 'minus'} />}</span>
                        <span className="dshoot__txt">
                          {href
                            ? <b><Link to={href} className="dshoot__link">{t('جلسة تصوير', 'Photo session')} · {nImages(m.images, lang)}</Link></b>
                            : <b>{tx(m.label)}</b>}
                          {facts && <small>{facts}</small>}
                          {m.refunded > 0 && <small className="bill__note">{m.failed > 0
                            ? t(`تعذّر ${m.failed === 1 ? 'إنشاء صورة واحدة' : m.failed === 2 ? 'إنشاء صورتين' : `إنشاء ${m.failed} صور`}، واسترجعنا ${m.refunded} رصيداً`, `${m.failed} failed, ${m.refunded} credits refunded`)
                            : t(`لم تكتمل، واسترجعنا ${m.refunded} رصيداً`, `Did not finish, ${m.refunded} credits refunded`)}</small>}
                          <small className="show-sm"><bdi>{fd(m.date)}</bdi></small>
                        </span>
                      </div>
                    </td>
                    <td className="hide-sm muted small" style={{ whiteSpace: 'nowrap' }}>{fd(m.date)}</td>
                    <td style={{ textAlign: 'end' }}>
                      <b className={m.delta >= 0 ? 'bill__plus' : 'bill__minus'} dir="ltr">{m.delta > 0 ? '+' : ''}{m.delta}</b>
                      {m.refunded > 0 && m.charged > 0 && <small className="bill__sub" dir="ltr">−{m.charged} / +{m.refunded}</small>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        {moves !== null && pages > 1 && (
          <nav className="pager" aria-label={t('صفحات حركة الرصيد', 'Credit history pages')}>
            <button type="button" className="pager__btn" onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0} aria-label={t('السابقة', 'Previous')}><Ico name="arrowLeft" className="flip" /></button>
            {pageList.map((p, i) => (p < 0
              ? <span key={'gap' + i} className="pager__gap" aria-hidden="true">…</span>
              : <button key={p} type="button" className={`pager__num${p === page ? ' is-on' : ''}`} aria-current={p === page ? 'page' : undefined} aria-label={t(`الصفحة ${p + 1}`, `Page ${p + 1}`)} onClick={() => setPage(p)}>{p + 1}</button>
            ))}
            <button type="button" className="pager__btn" onClick={() => setPage(Math.min(pages - 1, page + 1))} disabled={page === pages - 1} aria-label={t('التالية', 'Next')}><Ico name="arrowLeft" /></button>
          </nav>
        )}
      </div>

      <h2 className="bill__h">{t('الفواتير', 'Invoices')}</h2>
      <div className="table-wrap">
        <div className="table__empty">
          <b>{t('لا فواتير بعد', 'No invoices yet')}</b>
          <span>{cur.monthly ? t('ستظهر فواتير اشتراكك هنا.', 'Your plan invoices will show here.') : t('حسابك على الباقة المجانية، فلا توجد فواتير. أول فاتورة ستظهر هنا بعد أول اشتراك مدفوع.', 'You are on the free plan, so there are no invoices. Your first invoice will show here after your first paid subscription.')}</span>
        </div>
      </div>
    </AppShell>
  )
}
