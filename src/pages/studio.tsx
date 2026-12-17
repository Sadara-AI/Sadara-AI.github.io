import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { isHttps, readPrefs, useCloud, writeHdr, jobPct, type Job } from '../cloud'
import { viewableImage } from '../heic'

const SB_URL = 'https://fraobbflchzcpeidxutx.supabase.co'
const SB_KEY = 'sb_publishable_GwsghaolH92QDjlOKotncQ_oQsVheDT'
import { looks, models, products } from '../data'
import { AppShell, Ico } from '../components'

/** An image that falls back to a quiet placeholder instead of a broken-image icon. */
function Photo({ src, alt = '' }: { src?: string; alt?: string }) {
  const [bad, setBad] = useState(false)
  useEffect(() => { setBad(false) }, [src])
  if (!src || bad) return <span className="photo-missing" aria-hidden="true"><Ico name="image" /></span>
  return <img src={src} alt={alt} loading="lazy" onError={() => setBad(true)} />
}

const steps = ['المنتج', 'العارض والوضعيات', 'الخلفية والجودة', 'المراجعة والإنشاء']
const poses = ['وقفة مسترخية', 'يد على الخصر', 'سير أمامي', 'التفاف جانبي', 'جلوس', 'كادر قريب']
/** A small illustration of each pose for the picker. The pose names are what `generate` reads, never rename them. */
const POSE_IMG: Record<string, string> = {
  'وقفة مسترخية': '/img/pose-relaxed.jpg',
  'يد على الخصر': '/img/pose-hip.jpg',
  'سير أمامي': '/img/pose-walk.jpg',
  'التفاف جانبي': '/img/pose-turn.jpg',
  'جلوس': '/img/pose-seated.jpg',
  'كادر قريب': '/img/pose-close.jpg',
}
type Bg = { id: string; kind: 'استوديو' | 'خارجي' | 'داخلي'; img?: string; swatch?: string }
/**
 * Every background has an empty photo of the place (no model) as its thumbnail.
 * The id is what the session stores and what `generate` looks up in its BACKGROUND map,
 * so a new id needs a scene there too, and an existing id must never be renamed.
 */
export const BGS: Bg[] = [
  { id: 'استوديو رمادي', kind: 'استوديو', img: '/img/bg-grey.jpg' },
  { id: 'أبيض نظيف', kind: 'استوديو', img: '/img/bg-white.jpg' },
  { id: 'استوديو بيج', kind: 'استوديو', img: '/img/bg-beige.jpg' },
  { id: 'استوديو داكن', kind: 'استوديو', img: '/img/bg-dark.jpg' },
  { id: 'حجر طبيعي', kind: 'خارجي', img: '/img/bg-stone.jpg' },
  { id: 'جدة التاريخية', kind: 'خارجي', img: '/img/bg-jeddah.jpg' },
  { id: 'جدار طيني', kind: 'خارجي', img: '/img/bg-diriyah.jpg' },
  { id: 'العُلا', kind: 'خارجي', img: '/img/bg-alula.jpg' },
  { id: 'كثبان رملية', kind: 'خارجي', img: '/img/bg-dunes.jpg' },
  { id: 'كورنيش البحر', kind: 'خارجي', img: '/img/bg-corniche.jpg' },
  { id: 'مزرعة نخيل', kind: 'خارجي', img: '/img/bg-palms.jpg' },
  { id: 'شارع نهاري', kind: 'خارجي', img: '/img/bg-street.jpg' },
  { id: 'جدار خرساني', kind: 'خارجي', img: '/img/bg-concrete.jpg' },
  { id: 'بهو فندق', kind: 'داخلي', img: '/img/bg-lobby.jpg' },
  { id: 'مجلس عصري', kind: 'داخلي', img: '/img/bg-majlis.jpg' },
  { id: 'مقهى', kind: 'داخلي', img: '/img/bg-cafe.jpg' },
  { id: 'متجر أزياء', kind: 'داخلي', img: '/img/bg-boutique.jpg' },
  { id: 'صالة رياضية', kind: 'داخلي', img: '/img/bg-gym.jpg' },
]
const BG_KINDS = ['الكل', 'استوديو', 'خارجي', 'داخلي'] as const
const MODEL_GROUPS = ['الكل', 'نساء', 'رجال', 'أطفال'] as const
/** Which model notes suit which product category, to flag a suggested model. */
const SUITS: Record<string, string[]> = { 'عبايات': ['عبايات', 'محتشمة'], 'فساتين': ['فساتين'], 'بولو': ['بولو', 'تيشيرتات'], 'أطقم': ['أطقم', 'كتان'] }
const PAGE = 12
const QUALITY = [
  { id: 'HD', cost: 30, note: 'مناسبة للمعاينة والسوشيال' },
  { id: '2K', cost: 30, note: 'الأنسب لصفحة المنتج' },
  { id: '4K', cost: 60, note: 'للطباعة والتكبير' },
]
/**
 * Image shapes a store can pick. The generate function answers {action:'config'} with the ones the active image
 * model accepts (from OpenRouter's list), and only those are shown. The ids are sent as aspect_ratio.
 */
const RATIO_OPTS = [
  { id: '3:4', label: 'كتالوج', note: 'صفحة المنتج في أغلب المتاجر' },
  { id: '4:5', label: 'منشور', note: 'منشورات إنستغرام وفيسبوك' },
  { id: '1:1', label: 'مربع', note: 'شبكة المنتجات والإعلانات' },
  { id: '2:3', label: 'طولي', note: 'بنترست والبانرات الطولية' },
  { id: '9:16', label: 'ستوري', note: 'ستوري وريلز وتيك توك' },
  { id: '16:9', label: 'عريض', note: 'غلاف المتجر والبانرات' },
]
type Caps = { ratios: string[]; qualities: string[] }

/**
 * The storage bucket takes only JPEG and PNG/WebP up to 15 MB. A phone photo in another format (HEIC) or a very
 * large one is redrawn as a JPEG with its long edge at most 3072px, which is still more than the models use.
 */
async function refImage(blob: Blob): Promise<Blob> {
  if ((blob.type === 'image/jpeg' || blob.type === 'image/png') && blob.size <= 10 * 1024 * 1024) return blob
  const bmp = await createImageBitmap(blob)
  const scale = Math.min(1, 3072 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  const out = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.92))
  if (!out) throw new Error('upload')
  return out
}

/** Arabic count + noun with the right number form (1, 2, 3–10, 11+). */
function looksLabel(n: number) {
  if (n === 1) return 'إطلالة واحدة'
  if (n === 2) return 'إطلالتان'
  if (n <= 10) return `${n} إطلالات`
  return `${n} إطلالة`
}

/** Reads the balance cloud.js wrote into the header pill, so the wizard can warn before spending. */
function useBalance() {
  const [bal, setBal] = useState<number | null>(null)
  useEffect(() => {
    const read = () => {
      const el = document.querySelector('.credit-pill b')
      const n = el ? parseInt((el.textContent || '').replace(/[^0-9]/g, ''), 10) : NaN
      setBal(Number.isFinite(n) ? n : null)
    }
    read()
    const t = window.setInterval(read, 1000)
    return () => window.clearInterval(t)
  }, [])
  return bal
}

export function Studio({ embedded = false }: { embedded?: boolean }) {
  const loc = useLocation()
  // links from the products page: ?product=<demo id> or ?src=<https image>&name=<title>
  const qs = new URLSearchParams(loc.search)
  const qsProduct = products.find((p) => p.id === qs.get('product'))
  const qsSrc = isHttps(qs.get('src')) ? qs.get('src') : null
  const prefs = readPrefs()
  const [step, setStep] = useState(0)
  const [productId, setProductId] = useState<string>((qsProduct ?? products[0]).id)
  const [upload, setUpload] = useState<string | null>(qsSrc)
  // the sample garments are an offer, never the default: nothing is preselected unless he asks for a trial
  const [demoMode, setDemoMode] = useState(!!qsProduct)
  const [chosenId, setChosenId] = useState<string | null>(qsProduct ? qsProduct.id : null)
  const [uploadName] = useState(qsSrc ? (qs.get('name') || '').slice(0, 120) : '')
  const [modelId, setModelId] = useState(() => (models.find((m) => (SUITS[(qsProduct ?? products[0]).category] || []).some((k) => m.note.includes(k))) ?? models[0]).id)
  const [picked, setPicked] = useState<string[]>([poses[0], poses[1]])
  const cl = useCloud()
  const [real, setReal] = useState(false)
  const [resultUrls, setResultUrls] = useState<string[]>([])
  const [genErr, setGenErr] = useState('')
  const [resultMeta, setResultMeta] = useState('')
  const [bg, setBg] = useState(BGS.some((b) => b.id === prefs.bg) ? prefs.bg! : BGS[0].id)
  // step 1 filters
  const [pq, setPq] = useState('')
  const [cat, setCat] = useState('الكل')
  const [pStatus, setPStatus] = useState('all')
  const [sort, setSort] = useState('recent')
  const [limit, setLimit] = useState(PAGE)
  // step 2 filters
  const [mq, setMq] = useState('')
  const [group, setGroup] = useState<string>('الكل')
  const [country, setCountry] = useState('all')
  const [onlySuited, setOnlySuited] = useState(false)
  // step 3 filter
  const [bgKind, setBgKind] = useState<string>('الكل')
  const [quality, setQuality] = useState(['HD', '2K', '4K'].includes(prefs.quality || '') ? prefs.quality! : '2K')
  const [ratio, setRatio] = useState('3:4')
  // what the active image model accepts; null until known (signed out, or the request failed): then all show
  const [caps, setCaps] = useState<Caps | null>(null)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState(0)
  const [done, setDone] = useState(false)
  const [note, setNote] = useState('')
  // the job being polled and its place in the run: the bar is computed from these, never from a guess
  const live = useRef<{ job: Job | null; i: number; n: number }>({ job: null, i: 0, n: 1 })
  const [runAt, setRunAt] = useState({ i: 0, n: 1 })
  const fileRef = useRef<HTMLInputElement>(null)
  // reading a picked photo (a HEIC one is converted first): '' idle, 'busy', or 'err' when it cannot be read
  const [prep, setPrep] = useState<'' | 'busy' | 'err'>('')
  const balance = useBalance()

  const product = products.find((p) => p.id === productId)!
  const model = models.find((m) => m.id === modelId)!
  const sourceImg = upload ?? product.img

  const cats = useMemo(() => {
    const m = new Map<string, number>()
    products.forEach((p) => m.set(p.category, (m.get(p.category) || 0) + 1))
    return [['الكل', products.length] as const, ...[...m.entries()]]
  }, [])
  const filteredProducts = useMemo(() => {
    const q = pq.trim().toLowerCase()
    const list = products.filter((p) =>
      (cat === 'الكل' || p.category === cat) &&
      (pStatus === 'all' || p.status === pStatus) &&
      (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)))
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'ar'))
    if (sort === 'price') list.sort((a, b) => b.price - a.price)
    return list
  }, [pq, cat, pStatus, sort])
  const productFiltersOn = !!pq || cat !== 'الكل' || pStatus !== 'all'
  const clearProductFilters = () => { setPq(''); setCat('الكل'); setPStatus('all'); setLimit(PAGE) }

  const suits = (m: (typeof models)[number]) => !upload && (SUITS[product.category] || []).some((k) => m.note.includes(k))
  const countries = useMemo(() => [...new Set(models.map((m) => m.country))], [])
  const filteredModels = useMemo(() => {
    const q = mq.trim()
    return models
      .filter((m) => (group === 'الكل' || m.group === group) && (country === 'all' || m.country === country) && (!q || m.name.includes(q) || m.note.includes(q)) && (!onlySuited || suits(m)))
      .sort((a, b) => Number(suits(b)) - Number(suits(a)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mq, group, country, onlySuited, productId, upload])
  const modelFiltersOn = !!mq || group !== 'الكل' || country !== 'all' || onlySuited
  const clearModelFilters = () => { setMq(''); setGroup('الكل'); setCountry('all'); setOnlySuited(false) }
  /** Picking a product also picks a model suited to it, unless the current one already suits. */
  const pickProduct = (id: string) => {
    setProductId(id); setUpload(null); setChosenId(id)
    const keys = SUITS[products.find((p) => p.id === id)!.category] || []
    const fits = (m: (typeof models)[number]) => keys.some((k) => m.note.includes(k))
    if (!fits(model)) { const m = models.find(fits); if (m) setModelId(m.id) }
  }
  const filteredBgs = BGS.filter((b) => bgKind === 'الكل' || b.kind === bgKind)
  const ratioOpts = RATIO_OPTS.filter((r) => !caps || caps.ratios.includes(r.id))
  const qualityOpts = QUALITY.filter((q) => !caps || caps.qualities.includes(q.id))

  // ask the server which shapes and qualities the active image model supports
  useEffect(() => {
    if (cl.status !== 'in' || !cl.sb) return
    let gone = false
    ;(async () => {
      try {
        const { data: sess } = await cl.sb!.auth.getSession()
        const token = sess?.session?.access_token
        if (!token) return
        const r = await fetch(SB_URL + '/functions/v1/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + token },
          body: JSON.stringify({ action: 'config' }),
        })
        const j = await r.json()
        if (!gone && j.ok && Array.isArray(j.ratios) && Array.isArray(j.qualities)) setCaps({ ratios: j.ratios, qualities: j.qualities })
      } catch { /* keep every option; the server still checks each request */ }
    })()
    return () => { gone = true }
  }, [cl.status, cl.sb])
  // a choice the model cannot make moves to one it can: the first shape, the best quality
  useEffect(() => {
    if (!caps) return
    if (!caps.ratios.includes(ratio)) setRatio(caps.ratios[0])
    if (!caps.qualities.includes(quality)) setQuality(caps.qualities[caps.qualities.length - 1])
  }, [caps, ratio, quality])

  useEffect(() => {
    if (!running) return
    setProgress(0)
    if (real) {
      // real run: images already finished plus the current job's real stage; the bar never moves backwards
      const t = setInterval(() => {
        const { job, i, n } = live.current
        const overall = Math.round(((i + jobPct(job) / 100) / n) * 100)
        setProgress((p) => Math.max(p, Math.min(99, overall)))
      }, 400)
      return () => clearInterval(t)
    }
    // sample run without an account: a short animation, no server work
    const t = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) { clearInterval(t); setRunning(false); setDone(true); return 100 }
        return p + 7
      })
    }, 130)
    return () => clearInterval(t)
  }, [running, real])

  /** Real generation: create the session row, send the chosen image, show the signed URL we get back. */
  const runGenerate = async () => {
    setGenErr('')
    setResultUrls([])
    if (cl.status !== 'in' || !cl.sb || !cl.user) { setReal(false); setRunning(true); return }
    setReal(true)
    setRunning(true)
    try {
      const src = upload || product.img
      const blob = await refImage(await (await fetch(src)).blob())
      // the reference goes to storage once so a retry can reuse it without sending the image again
      const ext = blob.type.includes('png') ? 'png' : 'jpg'
      const refPath = `${cl.user.id}/refs/${crypto.randomUUID()}.${ext}`
      const up = await cl.sb.storage.from('generated').upload(refPath, blob, { contentType: blob.type || 'image/jpeg', upsert: true })
      if (up.error) throw new Error('upload')
      const { data: sess } = await cl.sb.auth.getSession()
      const token = sess?.session?.access_token
      if (!token) throw new Error('auth')
      // one image per chosen pose: the estimate shown in the rail is poses x unit
      const urls: string[] = []
      live.current = { job: null, i: 0, n: picked.length }
      setRunAt({ i: 0, n: picked.length })
      for (const [idx, pose] of picked.entries()) {
        live.current = { job: null, i: idx, n: picked.length }
        setRunAt({ i: idx, n: picked.length })
        const ins = await cl.sb.from('sessions').insert({
          user_id: cl.user.id,
          gender: model.gender,
          model_key: modelId,
          background_key: bg,
          pose_key: pose,
          status: 'pending',
          source: demoMode ? 'demo' : 'upload'
        }).select('id').single()
        if (ins.error || !ins.data) throw new Error('session')
        const r = await fetch(SB_URL + '/functions/v1/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + token },
          // the garment type keeps a folded or cropped product photo from being drawn as the wrong garment
          body: JSON.stringify({
            session_id: String(ins.data.id), ref_path: refPath, quality, aspect_ratio: ratio,
            garment: upload ? {} : { name: product.name, category: product.category }
          })
        })
        const j = await r.json()
        if (!j.ok || !j.job_id) throw new Error(j.reason || 'failed')
        if (typeof j.credits_left === 'number') writeHdr({ credits: j.credits_left })
        // the job runs on the server: poll its real stage instead of guessing with a timer
        let img: { url: string; res: string } | null = null
        for (let i = 0; i < 240 && !img; i++) {
          const { data: job } = await cl.sb.from('jobs').select('*').eq('id', j.job_id).single()
          if (job) {
            live.current.job = job as Job
            if (job.status === 'failed') throw new Error(String(job.error || 'failed'))
            if (job.status === 'done' && job.image_id) {
              const im = await cl.sb.from('images').select('url,resolution').eq('id', job.image_id).single()
              const signed = await cl.sb.storage.from('generated').createSignedUrl(String(im.data?.url || ''), 3600)
              if (!signed.data?.signedUrl) throw new Error('sign')
              img = { url: signed.data.signedUrl, res: String(im.data?.resolution || '') }
            }
          }
          if (!img) await new Promise((x) => window.setTimeout(x, 1500))
        }
        if (!img) throw new Error('timeout')
        urls.push(img.url)
        if (!resultMeta && img.res) setResultMeta(img.res)
        setResultUrls([...urls])
      }
      // the header pill is rendered from a profile read that happened on mount: refresh it from the row
      const fresh = await cl.sb.from('profiles').select('credits').eq('id', cl.user.id).maybeSingle()
      const left = fresh?.data?.credits
      if (typeof left === 'number') {
        writeHdr({ credits: left })
        document.querySelectorAll('.credit-pill b, .side__credits b').forEach((el) => { el.textContent = String(left) })
      }
      setProgress(100)
      setRunning(false)
      setDone(true)
    } catch (e) {
      const why = String((e as Error)?.message || '')
      // technical reasons stay in the jobs table for the admin; the user gets plain words
      setGenErr(why === 'credits'
        ? 'رصيدك لا يكفي لإنشاء هذه الإطلالة. لم يُخصم رصيد.'
        : 'تعذّر إنشاء الصورة. لم يُخصم رصيد. حاول مرة أخرى.')
      setRunning(false)
      setReal(false)
    }
  }

  const reset = () => { clearProductFilters(); clearModelFilters(); setBgKind('الكل'); setStep(0); setDone(false); setRunning(false); setProgress(0); setUpload(null); setNote(''); setPicked([poses[0], poses[1]]); setReal(false); setResultUrls([]); setGenErr(''); setResultMeta('') }
  const results = looks.slice(0, Math.max(2, picked.length))
  const shown = resultUrls.length ? resultUrls.map((u, i) => ({ id: 'gen-' + i, img: u })) : results
  const unit = QUALITY.find((q) => q.id === quality)?.cost ?? 30
  const cost = picked.length * unit
  const short = !embedded && balance !== null && cost > balance
  const current = done ? steps.length : step

  const body = (
    <div className="wizard">
      <div>
        {step === 0 && (
          <div className="fade-in">
            <h2 style={{ fontSize: '1.4rem' }}>اختر منتجاً أو ارفع صورة</h2>
            <p className="small muted" style={{ marginTop: 6, marginBottom: 18 }}>صورة أمامية واضحة تكفي. الخلفية والتفاصيل اختيارية.</p>
            {demoMode && (<>
            <div className="filters">
              <label className="search">
                <Ico name="search" />
                <span className="sr-only">ابحث في المنتجات</span>
                <input className="input" type="search" placeholder="ابحث بالاسم أو رمز SKU" value={pq} onChange={(e) => { setPq(e.target.value); setLimit(PAGE) }} />
                {pq && <button type="button" className="search__clear" onClick={() => setPq('')} aria-label="مسح البحث"><Ico name="x" /></button>}
              </label>
              <label className="sr-only" htmlFor="f-status">الحالة</label>
              <select id="f-status" className="select filters__select" value={pStatus} onChange={(e) => { setPStatus(e.target.value); setLimit(PAGE) }}>
                <option value="all">كل الحالات</option>
                <option value="جاهز">جاهز</option>
                <option value="قيد الإنشاء">قيد الإنشاء</option>
                <option value="مسودة">مسودة</option>
              </select>
              <label className="sr-only" htmlFor="f-sort">الترتيب</label>
              <select id="f-sort" className="select filters__select" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="recent">الأحدث</option>
                <option value="name">الاسم</option>
                <option value="price">الأعلى سعراً</option>
              </select>
            </div>
            <div className="cats" role="tablist" aria-label="التصنيفات">
              {cats.map(([c, n]) => (
                <button key={c} role="tab" aria-selected={cat === c} className="chip" aria-pressed={cat === c} onClick={() => { setCat(c); setLimit(PAGE) }}>
                  {c} <span className="chip__n">{n}</span>
                </button>
              ))}
            </div>
            <div className="filters__meta">
              <span className="small muted">{filteredProducts.length} من {products.length} منتج</span>
              {productFiltersOn && <button type="button" className="linkbtn" onClick={clearProductFilters}>مسح الفلاتر</button>}
            </div>
            </>)}
            <div className="picks">
              <button type="button" className={`pick pick--upload${upload ? ' is-on' : ''}`} onClick={() => fileRef.current?.click()} aria-pressed={!!upload} disabled={prep === 'busy'}>
                <span className="pick__img">
                  {prep === 'busy'
                    ? <span className="pick__drop"><span className="spin" /><small>جارٍ تجهيز الصورة…</small></span>
                    : upload ? <img src={upload} alt="الصورة المرفوعة" /> : <span className="pick__drop"><Ico name="upload" /><b>ارفع صورة</b><small>من جهازك</small></span>}
                </span>
                <span className="pick__meta"><b>{upload ? 'صورة من جهازك' : 'منتج جديد'}</b><small>{upload ? 'اضغط للتغيير' : 'JPG أو PNG أو HEIC'}</small></span>
                {upload && <span className="pick__check"><Ico name="check" /></span>}
              </button>
              <input ref={fileRef} type="file" accept="image/*,.heic,.heif" hidden onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = '' // picking the same file again still fires
                if (!f) return
                setPrep('busy')
                try {
                  // a HEIC photo becomes a JPEG here, so the preview shows in every browser
                  const blob = await viewableImage(f)
                  setUpload(URL.createObjectURL(blob)); setChosenId(null); setPrep('')
                } catch { setPrep('err') }
              }} />
              {demoMode && filteredProducts.slice(0, limit).map((p) => {
                const on = productId === p.id && !upload
                return (
                  <button key={p.id} onClick={() => pickProduct(p.id)} className={`pick${on ? ' is-on' : ''}`} aria-pressed={on}>
                    <span className="pick__img"><Photo src={p.img} /></span>
                    <span className="pick__meta"><b>{p.name}</b><small><span>{p.category}</span><span dir="ltr">{p.sku}</span></small></span>
                    {demoMode && <span className="pick__badge pick__badge--demo">تجريبي</span>}
                    {p.status !== 'جاهز' && <span className="pick__badge">{p.status}</span>}
                    {on && <span className="pick__check"><Ico name="check" /></span>}
                  </button>
                )
              })}
            </div>
            {prep === 'err' && <p className="field__err" role="status" style={{ marginTop: 10 }}>تعذّرت قراءة الصورة. جرّب صورة أخرى بصيغة JPG أو PNG أو HEIC.</p>}
            {!demoMode && !upload && (
              <div className="empty-mini">
                <Ico name="shirt" />
                <b>لا منتجات في حسابك بعد</b>
                <span>ارفع صورة منتج لتبدأ، أو جرّب الخطوات بمنتج تجريبي.</span>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setDemoMode(true); pickProduct(products[0].id) }}>جرّب بمنتج تجريبي</button>
              </div>
            )}
            {demoMode && !filteredProducts.length && (
              <div className="empty-mini">
                <Ico name="search" />
                <b>لا منتجات تطابق البحث</b>
                <button type="button" className="btn btn--ghost btn--sm" onClick={clearProductFilters}>مسح الفلاتر</button>
              </div>
            )}
            {demoMode && filteredProducts.length > limit && (
              <div style={{ textAlign: 'center', marginTop: 16 }}>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setLimit(limit + PAGE)}>عرض المزيد ({filteredProducts.length - limit})</button>
              </div>
            )}
            <div className="wizard__actions">
              {(upload || chosenId) && (
                <span className="wizard__sel">
                  <img src={sourceImg} alt="" />
                  <span><small>المنتج المختار</small><b>{upload ? (uploadName || 'صورة من جهازك') : product.name}</b>{demoMode && <em className="pick__badge pick__badge--demo">تجريبي</em>}</span>
                </span>
              )}
              <button className="btn btn--clay" onClick={() => setStep(1)} disabled={!upload && !chosenId}>التالي: العارض<Ico name="arrowLeft" /></button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="fade-in">
            <h2 style={{ fontSize: '1.4rem' }}>اختر العارض والوضعيات</h2>
            <p className="small muted" style={{ marginTop: 6, marginBottom: 14 }}>ثبّت العارض على كل منتجاتك لتبدو الشبكة موحّدة.</p>
            <div className="filters">
              <label className="search">
                <Ico name="search" />
                <span className="sr-only">ابحث عن عارض</span>
                <input className="input" type="search" placeholder="ابحث بالاسم أو نوع الأزياء" value={mq} onChange={(e) => setMq(e.target.value)} />
                {mq && <button type="button" className="search__clear" onClick={() => setMq('')} aria-label="مسح البحث"><Ico name="x" /></button>}
              </label>
              <label className="sr-only" htmlFor="f-country">البلد</label>
              <select id="f-country" className="select filters__select" value={country} onChange={(e) => setCountry(e.target.value)}>
                <option value="all">كل البلدان</option>
                {countries.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="cats">
              {MODEL_GROUPS.map((g) => (
                <button key={g} className="chip" aria-pressed={group === g} onClick={() => setGroup(g)}>
                  {g} <span className="chip__n">{g === 'الكل' ? models.length : models.filter((m) => m.group === g).length}</span>
                </button>
              ))}
              {!upload && (
                <button className="chip chip--suit" aria-pressed={onlySuited} onClick={() => setOnlySuited(!onlySuited)}>
                  <Ico name="star" />مناسب لـ{product.category}
                </button>
              )}
            </div>
            <div className="filters__meta">
              <span className="small muted">{filteredModels.length} من {models.length} عارض</span>
              {modelFiltersOn && <button type="button" className="linkbtn" onClick={clearModelFilters}>مسح الفلاتر</button>}
            </div>
            <div className="mpicks">
              {filteredModels.map((m) => {
                const on = modelId === m.id
                return (
                  <button key={m.id} className={`mpick${on ? ' is-on' : ''}`} onClick={() => setModelId(m.id)} aria-pressed={on}>
                    <span className="mpick__img"><Photo src={m.img} /></span>
                    <span className="mpick__meta">
                      <b>{m.name}</b>
                      <small>{m.country} · {m.height}</small>
                      <small className="mpick__note">{m.note}</small>
                    </span>
                    {suits(m) && <span className="pick__badge pick__badge--suit"><Ico name="star" />مقترح</span>}
                    {on && <span className="pick__check"><Ico name="check" /></span>}
                  </button>
                )
              })}
            </div>
            {!filteredModels.length && (
              <div className="empty-mini">
                <Ico name="search" />
                <b>لا عارضين يطابقون الفلاتر</b>
                <button type="button" className="btn btn--ghost btn--sm" onClick={clearModelFilters}>مسح الفلاتر</button>
              </div>
            )}
            <h3 className="wizard__h3">الوضعيات <span className="muted small">({picked.length} مختارة · كل وضعية صورة)</span></h3>
            <div className="posepicks">
              {poses.map((p) => {
                const on = picked.includes(p)
                return (
                  <button key={p} type="button" className={`pick posepick${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== p) : [...picked, p])}>
                    <span className="pick__img"><img src={POSE_IMG[p]} alt="" loading="lazy" /></span>
                    <span className="pick__meta"><b>{p}</b></span>
                    {on && <span className="pick__check"><Ico name="check" /></span>}
                  </button>
                )
              })}
            </div>
            {!picked.length && <p className="field__err" style={{ marginTop: 10 }}>اختر وضعية واحدة على الأقل.</p>}
            <div className="wizard__actions">
              <button className="btn btn--ghost" onClick={() => setStep(0)}>السابق</button>
              <span className="wizard__sel">
                <img src={model.img} alt="" />
                <span><small>العارض المختار</small><b>{model.name} · {picked.length} وضعيات</b></span>
              </span>
              <button className="btn btn--clay" onClick={() => setStep(2)} disabled={!picked.length}>التالي: الخلفية<Ico name="arrowLeft" /></button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="fade-in">
            <h2 style={{ fontSize: '1.4rem' }}>الخلفية والجودة</h2>
            <p className="small muted" style={{ marginTop: 6, marginBottom: 16 }}>الخلفية الواحدة تُبقي الكتالوج متناسقاً.</p>
            <div className="cats">
              {BG_KINDS.map((k) => (
                <button key={k} className="chip" aria-pressed={bgKind === k} onClick={() => setBgKind(k)}>
                  {k} <span className="chip__n">{k === 'الكل' ? BGS.length : BGS.filter((b) => b.kind === k).length}</span>
                </button>
              ))}
            </div>
            <div className="bgpicks" role="radiogroup" aria-label="الخلفية">
              {filteredBgs.map((b) => {
                const on = bg === b.id
                return (
                  <button key={b.id} role="radio" aria-checked={on} className={`bgpick${on ? ' is-on' : ''}`} onClick={() => setBg(b.id)}>
                    <span className="bgpick__img" style={b.swatch ? { background: b.swatch } : undefined}>
                      {b.img ? <Photo src={b.img} /> : <span className="bgpick__floor" />}
                    </span>
                    <span className="bgpick__meta"><b>{b.id}</b><small>{b.kind}</small></span>
                    {on && <span className="pick__check"><Ico name="check" /></span>}
                  </button>
                )
              })}
            </div>
            <p className="tiny muted" style={{ marginTop: 8 }}>الصور أمثلة على الخلفية. صورك ستُنشأ بمنتجك وعارضك.</p>
            <h3 className="wizard__h3">مقاس الصورة</h3>
            <div className="qopts ropts" role="radiogroup" aria-label="مقاس الصورة">
              {ratioOpts.map((r) => {
                const [w, h] = r.id.split(':').map(Number)
                return (
                  <button key={r.id} role="radio" aria-checked={ratio === r.id} className={`qopt ropt${ratio === r.id ? ' is-on' : ''}`} onClick={() => setRatio(r.id)}>
                    <i className="ropt__shape" style={{ aspectRatio: `${w} / ${h}` }} aria-hidden="true" />
                    <b dir="ltr">{r.id}</b>
                    <span>{r.label}</span>
                    <small>{r.note}</small>
                  </button>
                )
              })}
            </div>
            <h3 className="wizard__h3">الجودة</h3>
            <div className="qopts" role="radiogroup" aria-label="الجودة">
              {qualityOpts.map((q) => (
                <button key={q.id} role="radio" aria-checked={quality === q.id} className={`qopt${quality === q.id ? ' is-on' : ''}`} onClick={() => setQuality(q.id)}>
                  <b>{q.id}</b>
                  <span>{q.cost} رصيداً للصورة</span>
                  <small>{q.note}</small>
                </button>
              ))}
            </div>
            <div className="wizard__actions">
              <button className="btn btn--ghost" onClick={() => setStep(1)}>السابق</button>
              <button className="btn btn--clay" onClick={() => setStep(3)}>التالي: المراجعة<Ico name="arrowLeft" /></button>
            </div>
          </div>
        )}

        {step === 3 && !done && (
          <div className="fade-in">
            <h2 style={{ fontSize: '1.4rem' }}>المراجعة</h2>
            <p className="small muted" style={{ marginTop: 6 }}>راجع الإعدادات قبل الإنشاء. يُخصم الرصيد عند اكتمال الصور فقط.</p>
            <div className="review">
              <div className="review__img"><Photo src={sourceImg} alt="المنتج" /></div>
              <div className="card review__card">
                <div className="kv"><span className="muted">المنتج</span><b>{upload ? (uploadName || 'صورة مرفوعة') : product.name}</b></div>
                <div className="kv"><span className="muted">العارض</span><b>{model.name} · {model.country}</b></div>
                <div className="kv"><span className="muted">الوضعيات</span><b>{picked.length}</b></div>
                <div className="kv"><span className="muted">الخلفية</span><b>{bg}</b></div>
                <div className="kv"><span className="muted">المقاس</span><b dir="ltr">{ratio}</b></div>
                <div className="kv"><span className="muted">الجودة</span><b>{quality}</b></div>
                <div className="kv review__total"><span>التكلفة</span><b>{cost} رصيداً</b></div>
              </div>
            </div>
            {short && (
              <div className="notice notice--warn" style={{ marginTop: 16 }}>
                رصيدك المتاح ({balance}) أقل من تكلفة الجلسة ({cost}). قلّل الوضعيات أو الجودة، أو <Link to="/app/billing" className="underlined">أضف رصيداً</Link>.
              </div>
            )}
            {running && (
              <div style={{ marginTop: 18 }}>
                <div className="progress"><i style={{ width: `${progress}%` }} /></div>
                <div className="small muted" style={{ marginTop: 8 }} role="status">
                  {runAt.n > 1 ? `جارٍ إنشاء الإطلالة ${runAt.i + 1} من ${runAt.n}…` : 'جارٍ إنشاء الإطلالة…'} {progress}%
                </div>
              </div>
            )}
            {/* a failed start has to be visible where the button is, not only on the results screen */}
            {genErr && !running && (
              <div className="notice notice--warn" style={{ marginTop: 16 }} role="alert">{genErr}</div>
            )}
            <div className="wizard__actions">
              <button className="btn btn--ghost" onClick={() => setStep(2)} disabled={running}>السابق</button>
              <button className="btn btn--clay" onClick={runGenerate} disabled={running || short}>
                {running ? <><span className="spin" />جارٍ الإنشاء…</> : <><Ico name="sparkles" />أنشئ {looksLabel(picked.length)}</>}
              </button>
            </div>
          </div>
        )}

        {done && (
          <div className="fade-in">
            <div className="row between wrapflex" style={{ marginBottom: 14, gap: 10 }}>
              <div>
                <h2 style={{ fontSize: '1.4rem' }}>النتيجة · {looksLabel(shown.length)}</h2>
                <p className="small muted" style={{ marginTop: 4 }}>{model.name} · {bg} · {quality}</p>
              </div>
              <div className="row gap-8">
                <button className="btn btn--ghost btn--sm" onClick={reset}><Ico name="plus" />جلسة جديدة</button>
                <button className="btn btn--clay btn--sm" onClick={() => {
                  if (!resultUrls.length) { setNote('التنزيل غير متاح في النسخة التجريبية. الصور هنا عيّنات.'); return }
                  resultUrls.forEach((u, i) => window.setTimeout(() => {
                    const a = document.createElement('a')
                    a.href = u
                    a.download = `sadara-${Date.now()}-${i + 1}.jpg`
                    a.rel = 'noopener'
                    document.body.appendChild(a); a.click(); a.remove()
                  }, i * 300))
                  setNote('بدأ التنزيل.')
                }}><Ico name="download" />تنزيل الكل</button>
              </div>
            </div>
            <div className="grid g3" style={{ gap: 10 }}>
              {shown.map((r, i) => (
                <div key={r.id} className="plate plate--3x4" style={resultUrls.length ? { aspectRatio: ratio.replace(':', ' / ') } : undefined}>
                  <img src={r.img} alt={`إطلالة ${i + 1}`} />
                  <div className="plate__cap"><span>{bg}</span><span dir="ltr">{resultUrls.length ? resultMeta || quality : quality}</span></div>
                </div>
              ))}
            </div>
            <div className="notice" style={{ marginTop: 16 }} role="status">
              {genErr || note || (resultUrls.length ? 'صورة مولّدة من صورة منتجك، محفوظة في صوري.' : 'الصور هنا من معرض تجريبي. في النسخة الكاملة تُولَّد من صورة منتجك فعلياً.')}
            </div>
          </div>
        )}
      </div>

      <div className="wizard__rail">
        <div className="small" style={{ fontWeight: 700, marginBottom: 8 }}>الخطوات</div>
        {steps.map((s, i) => {
          const isDone = current > i
          const canGo = isDone && !running && !done
          return (
            <button
              key={s}
              type="button"
              className={`rail-step ${current === i ? 'is-active' : ''} ${isDone ? 'is-done' : ''}`}
              onClick={() => canGo && setStep(i)}
              disabled={!canGo}
              aria-current={current === i ? 'step' : undefined}
            >
              <b>{isDone ? <Ico name="check" /> : i + 1}</b> {s}
            </button>
          )
        })}
        <hr className="hr" style={{ margin: '12px 0' }} />
        <div className="rail-cost">
          <span className="tiny muted">التكلفة التقديرية</span>
          <b><span className="num">{cost}</span> رصيداً</b>
          <small className="tiny muted">{picked.length} × {unit} رصيداً</small>
        </div>
        {!embedded && (
          <div className={`rail-bal${short ? ' is-short' : ''}`}>
            <span className="tiny">الرصيد المتبقي</span><b>{balance ?? '—'}</b>
          </div>
        )}
        <Link to="/app/billing" className="tiny underlined" style={{ display: 'inline-block', marginTop: 10 }}>إدارة الاشتراك</Link>
      </div>
    </div>
  )

  if (embedded) {
    return (
      <>
        {/* the /studio route already wraps this page in the site header and footer */}
        <section className="section">
          <div className="wrap">
            <div className="row between wrapflex" style={{ marginBottom: 18, gap: 10 }}>
              <div>
                <span className="eyebrow">جرّب بدون حساب</span>
                <h1 style={{ fontSize: 'clamp(1.7rem,3.4vw,2.5rem)', marginTop: 8 }}>الاستوديو</h1>
              </div>
              <Link to="/signup" className="btn btn--clay">ابدأ مجاناً</Link>
            </div>
            {body}
          </div>
        </section>
      </>
    )
  }

  return <AppShell title="جلسة جديدة">{body}</AppShell>
}
