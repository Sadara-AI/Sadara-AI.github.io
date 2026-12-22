import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { productImageUrls } from '../product-images'
import { IMAGE_CREDITS, isHttps, writePrefs, freshToken, callFn, authFail, endSession, useCloud, useAccount, invalidateAccount, jobPct, jobBusyStore, type Job } from '../cloud'
import { viewableImage } from '../heic'
import { L, Link, useLang, useT, type Lang } from '../i18n'

import { looks, models, products } from '../data'
import { AppShell, Ico } from '../components'
import { BULK_MAX, BulkUpload, type BulkController } from '../bulkupload'
import { ProductCard } from '../productcard'

/** An image that falls back to a quiet placeholder instead of a broken-image icon. */
function Photo({ src, alt = '' }: { src?: string; alt?: string }) {
  const [bad, setBad] = useState(false)
  useEffect(() => { setBad(false) }, [src])
  if (!src || bad) return <span className="photo-missing" aria-hidden="true"><Ico name="image" /></span>
  return <img src={src} alt={alt} loading="lazy" onError={() => setBad(true)} />
}

const steps = [L('المنتج', 'Product'), L('العارض والوضعيات', 'Model and poses'), L('الخلفية والجودة', 'Background and quality'), L('المراجعة والإنشاء', 'Review and create')]
export const poses = ['وقفة مسترخية', 'يد على الخصر', 'سير أمامي', 'التفاف جانبي', 'جلوس', 'كادر قريب',
  'سيلفي يغطي الوجه', 'سيلفي بجانب الوجه', 'تصوير الإطلالة بالجوال']
/** A small illustration of each pose for the picker. The pose names are what `generate` reads, never rename them. */
export const POSE_IMG: Record<string, string> = {
  'وقفة مسترخية': '/img/pose-relaxed.jpg',
  'يد على الخصر': '/img/pose-hip.jpg',
  'سير أمامي': '/img/pose-walk.jpg',
  'التفاف جانبي': '/img/pose-turn.jpg',
  'جلوس': '/img/pose-seated.jpg',
  'كادر قريب': '/img/pose-close.jpg',
  // phone poses: made with Gemini from pose-relaxed.jpg as the style example
  'سيلفي يغطي الوجه': '/img/pose-selfie-cover.jpg',
  'سيلفي بجانب الوجه': '/img/pose-selfie-side.jpg',
  'تصوير الإطلالة بالجوال': '/img/pose-outfit-check.jpg',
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
/**
 * English shown for values that stay Arabic in state and in the generate request (pose keys, background ids,
 * background kinds, model groups, product statuses). Display only: never send these.
 */
const SHOW_EN: Record<string, string> = {
  'وقفة مسترخية': 'Relaxed stance', 'يد على الخصر': 'Hand on hip', 'سير أمامي': 'Walking forward',
  'التفاف جانبي': 'Side turn', 'جلوس': 'Seated', 'كادر قريب': 'Close-up',
  'سيلفي يغطي الوجه': 'Selfie, face hidden', 'سيلفي بجانب الوجه': 'Selfie beside the face', 'تصوير الإطلالة بالجوال': 'Outfit photo with phone',
  'استوديو رمادي': 'Grey studio', 'أبيض نظيف': 'Clean white', 'استوديو بيج': 'Beige studio',
  'استوديو داكن': 'Dark studio', 'حجر طبيعي': 'Natural stone', 'جدة التاريخية': 'Historic Jeddah',
  'جدار طيني': 'Mud-brick wall', 'العُلا': 'AlUla', 'كثبان رملية': 'Sand dunes', 'كورنيش البحر': 'Seaside corniche',
  'مزرعة نخيل': 'Palm farm', 'شارع نهاري': 'Street by day', 'جدار خرساني': 'Concrete wall',
  'بهو فندق': 'Hotel lobby', 'مجلس عصري': 'Modern majlis', 'مقهى': 'Café', 'متجر أزياء': 'Fashion boutique',
  'صالة رياضية': 'Gym',
  'الكل': 'All', 'استوديو': 'Studio', 'خارجي': 'Outdoor', 'داخلي': 'Indoor',
  'نساء': 'Women', 'رجال': 'Men', 'أطفال': 'Kids',
  'جاهز': 'Ready', 'قيد الإنشاء': 'In progress', 'مسودة': 'Draft',
}
const BG_KINDS = ['الكل', 'استوديو', 'خارجي', 'داخلي'] as const
const MODEL_GROUPS = ['الكل', 'نساء', 'رجال', 'أطفال'] as const
/** Which model notes suit which product category, to flag a suggested model. */
const SUITS: Record<string, string[]> = { 'عبايات': ['عبايات', 'محتشمة'], 'فساتين': ['فساتين'], 'بولو': ['بولو', 'تيشيرتات'], 'أطقم': ['أطقم', 'كتان'] }
const PAGE = 12
export const QUALITY = [
  { id: 'HD', cost: IMAGE_CREDITS.HD, note: L('مناسبة للمعاينة والسوشيال', 'Good for previews and social media') },
  { id: '2K', cost: IMAGE_CREDITS['2K'], note: L('الأنسب لصفحة المنتج', 'Best for the product page') },
  { id: '4K', cost: IMAGE_CREDITS['4K'], note: L('للطباعة والتكبير', 'For print and zooming in') },
]
/**
 * Image shapes a store can pick. The generate function answers {action:'config'} with the ones the active image
 * model accepts (from OpenRouter's list), and only those are shown. The ids are sent as aspect_ratio.
 */
export const RATIO_OPTS = [
  { id: '3:4', label: L('كتالوج', 'Catalog'), note: L('صفحة المنتج في أغلب المتاجر', 'The product page in most stores') },
  { id: '4:5', label: L('منشور', 'Post'), note: L('منشورات إنستغرام وفيسبوك', 'Instagram and Facebook posts') },
  { id: '1:1', label: L('مربع', 'Square'), note: L('شبكة المنتجات والإعلانات', 'Product grids and ads') },
  { id: '2:3', label: L('طولي', 'Portrait'), note: L('بنترست والبانرات الطولية', 'Pinterest and tall banners') },
  { id: '9:16', label: L('ستوري', 'Story'), note: L('ستوري وريلز وتيك توك', 'Stories, Reels and TikTok') },
  { id: '16:9', label: L('عريض', 'Wide'), note: L('غلاف المتجر والبانرات', 'Store cover and banners') },
]
// planQuality and maxPoses are the account's plan limits, sent by the server (null maxPoses: every pose)
// the free model's offer; the generate function (FREE_MONTHLY, FREE_QUALITY) is what counts
const FREE_MONTHLY = 10
const FREE_QUALITY = 'HD'
type Caps = { ratios: string[]; qualities: string[]; planQuality?: string; maxPoses?: number | null; freeLeft?: number }
const Q_RANK = ['HD', '2K', '4K']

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

/** Count + noun with the right number form: Arabic (1, 2, 3–10, 11+) or English (1 look, N looks). */
function looksLabel(n: number, lang: Lang = 'ar') {
  if (lang === 'en') return n === 1 ? '1 look' : `${n} looks`
  if (n === 1) return 'إطلالة واحدة'
  if (n === 2) return 'إطلالتان'
  if (n <= 10) return `${n} إطلالات`
  return `${n} إطلالة`
}

/** Count + «صورة» with the right Arabic number form: 1, 2, 3-10, 11 and up. */
function imagesAr(n: number) {
  if (n === 1) return 'صورة واحدة'
  if (n === 2) return 'صورتان'
  if (n <= 10) return `${n} صور`
  return `${n} صورة`
}

/**
 * How many images of one shoot run at the same time. Decided from what actually limits a shoot: one image takes
 * 20-40s at the provider, so three at once turns a four-pose shoot from about two minutes into about one, and
 * three is low enough that the provider does not start answering 429, which would cost an image. The rest wait
 * their turn. Each image is its own job on the server, so one failure never takes the others down.
 */
const CONCURRENCY = 3

/** One image of a shoot: its pose, its own job and stage, and what happened to it. */
type Tile = {
  pose: string
  status: 'wait' | 'run' | 'done' | 'fail'
  job: Job | null
  url?: string
  res?: string
  err?: string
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
  const t = useT()
  const lang = useLang()
  /** A value kept Arabic in state (pose, background, kind, group, status, data) shown in the page language. */
  const tv = (v: string) => t(v, SHOW_EN[v])
  /** A model height such as '172 سم' in the page language. */
  const tHeight = (h: string) => (lang === 'en' ? h.replace('سم', 'cm') : h)
  // Demo links carry a preset ID; account links carry only an ID resolved under the signed-in owner.
  const qs = new URLSearchParams(loc.search)
  const qsProduct = products.find((p) => p.id === qs.get('product'))
  const itemId = embedded ? null : qs.get('item')
  const cl = useCloud()
  const prefs = (!embedded && cl.user?.prefs) || {}
  const [step, setStep] = useState(0)
  // a new step starts at the top: «التالي» sits at the bottom of a long list, and the page kept that scroll
  const firstStep = useRef(true)
  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [step])
  const [productId, setProductId] = useState<string>((qsProduct ?? products[0]).id)
  const [upload, setUpload] = useState<string | null>(null)
  // the sample garments are an offer, never the default: nothing is preselected unless he asks for a trial
  const [demoMode, setDemoMode] = useState(!!qsProduct)
  const [chosenId, setChosenId] = useState<string | null>(qsProduct ? qsProduct.id : null)
  // the store identity (settings) is where every session starts; without one, a model suited to the product
  const [modelId, setModelId] = useState(() => models.some((m) => m.id === prefs.model) ? prefs.model!
    : (models.find((m) => (SUITS[(qsProduct ?? products[0]).category] || []).some((k) => m.note.includes(k))) ?? models[0]).id)
  const startPoses = () => { const p = (prefs.poses || []).filter((x) => poses.includes(x)); return p.length ? p : [poses[0], poses[1]] }
  const [picked, setPicked] = useState<string[]>(startPoses)
  const [savedId, setSavedId] = useState<false | 'ok' | 'auth' | 'err'>(false)
  // the products saved in the account: the wizard offers them first, and the bulk box adds to them
  const [mine, setMine] = useState<{ id: string; name: string; img: string; src: string; sku: string }[]>([])
  // the picker's own filters: a name or code search and a source filter, the same pair the products page has
  const [fq, setFq] = useState('')
  const [fsrc, setFsrc] = useState<'all' | 'manual' | 'shopify' | 'demo'>('all')
  const [mineName, setMineName] = useState('')
  const { acct } = useAccount()
  /** The plan codes the generate function works with: a profile on 'free' is on 'starter'. */
  const planCode = acct?.plan === 'pro' || acct?.plan === 'business' ? acct.plan : 'starter'
  const [real, setReal] = useState(false)
  const [resultUrls, setResultUrls] = useState<string[]>([])
  const [genErr, setGenErr] = useState('')
  const [resultMeta, setResultMeta] = useState('')
  // the shoot's session, so the result can open the same shoot in «صوري»
  const [shootId, setShootId] = useState('')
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
  const [ratio, setRatio] = useState(RATIO_OPTS.some((r) => r.id === prefs.ratio) ? prefs.ratio! : '3:4')
  // what the active image model accepts; null until known (signed out, or the request failed): then all show
  const [caps, setCaps] = useState<Caps | null>(null)
  // bumped by «new session» so the free images left this month are read again
  const [cfgTick, setCfgTick] = useState(0)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState(0)
  const [done, setDone] = useState(false)
  const [note, setNote] = useState('')
  // every image of the run with its own job and stage: both bars are computed from these, never from a guess
  const [tiles, setTiles] = useState<Tile[]>([])
  const tilesRef = useRef<Tile[]>([])
  // the runner of the last shoot, so a failed image can be retried on its own without re-sending the photo
  const retryRef = useRef<null | ((tile: Tile) => Promise<void>)>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  // the group upload's picker, opened from the one photo box above
  const bulkCtl = useRef<BulkController | null>(null)
  // reading a picked photo (a HEIC one is converted first): '' idle, 'busy', or 'err' when it cannot be read
  const [prep, setPrep] = useState<'' | 'busy' | 'err'>('')
  const balance = useBalance()

  const product = products.find((p) => p.id === productId)!
  const model = models.find((m) => m.id === modelId)!
  // a model the plan does not allow is never left selected (a plan can change between visits)
  useEffect(() => {
    if (model.plans && !model.plans.includes(planCode)) {
      const m = models.find((x) => !x.plans || x.plans.includes(planCode))
      if (m) setModelId(m.id)
    }
  }, [model, planCode])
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
      (!q || p.name.toLowerCase().includes(q) || t(p.name).toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)))
    if (sort === 'name') list.sort((a, b) => t(a.name).localeCompare(t(b.name), lang))
    if (sort === 'price') list.sort((a, b) => b.price - a.price)
    return list
  }, [pq, cat, pStatus, sort, t, lang])
  const productFiltersOn = !!pq || cat !== 'الكل' || pStatus !== 'all'
  const clearProductFilters = () => { setPq(''); setCat('الكل'); setPStatus('all'); setLimit(PAGE) }

  const suits = (m: (typeof models)[number]) => !upload && (SUITS[product.category] || []).some((k) => m.note.includes(k))
  const countries = useMemo(() => [...new Set(models.map((m) => m.country))], [])
  const filteredModels = useMemo(() => {
    const q = mq.trim()
    const ql = q.toLowerCase()
    const hit = (m: (typeof models)[number]) => m.name.includes(q) || m.note.includes(q) ||
      t(m.name).toLowerCase().includes(ql) || t(m.note).toLowerCase().includes(ql)
    return models
      .filter((m) => (!m.plans || m.plans.includes(planCode)) && (group === 'الكل' || m.group === group) && (country === 'all' || m.country === country) && (!q || hit(m)) && (!onlySuited || suits(m)))
      .sort((a, b) => Number(suits(b)) - Number(suits(a)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mq, group, country, onlySuited, productId, upload, t, planCode])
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
  // a quality above the plan stays on screen, locked, with the way to unlock it
  const qLocked = (id: string) => !!caps?.planQuality && Q_RANK.indexOf(id) > Q_RANK.indexOf(caps.planQuality)
  const maxPoses = caps?.maxPoses ?? null
  const [poseNote, setPoseNote] = useState(false)

  // ask the server which shapes and qualities the active image model supports
  useEffect(() => {
    if (cl.status !== 'in' || !cl.sb) return
    let gone = false
    ;(async () => {
      try {
        const r = await callFn<{ ok?: boolean; ratios?: string[]; qualities?: string[]; plan_quality?: string; max_poses?: number | null; free?: { left?: number } }>('generate', { action: 'config' })
        const j = r.data
        if (!gone && j?.ok && Array.isArray(j.ratios) && Array.isArray(j.qualities)) {
          setCaps({
            ratios: j.ratios, qualities: j.qualities,
            planQuality: typeof j.plan_quality === 'string' && Q_RANK.includes(j.plan_quality) ? j.plan_quality : undefined,
            maxPoses: typeof j.max_poses === 'number' && j.max_poses > 0 ? j.max_poses : null,
            freeLeft: typeof j.free?.left === 'number' ? Math.max(0, j.free.left) : undefined,
          })
        }
      } catch { /* keep every option; the server still checks each request */ }
    })()
    return () => { gone = true }
  }, [cl.status, cl.sb, cfgTick])
  /** The account's own products, so a photo saved on the products page can start a session here. */
  const fqNorm = fq.trim().toLowerCase()
  const mineView = useMemo(() => mine.filter((p) => (fsrc === 'all' || fsrc === p.src) && (!fqNorm || (p.name + ' ' + p.sku).toLowerCase().includes(fqNorm))), [mine, fsrc, fqNorm])
  // the sample rows carry their own search (pq); the account search box is hidden while they are on screen,
  // so one search box filters one list and a query typed for the account cannot silently hide the samples
  const demoView = useMemo(() => (!demoMode || (fsrc !== 'all' && fsrc !== 'demo') ? [] : filteredProducts.slice(0, limit)), [demoMode, fsrc, filteredProducts, limit])
  const loadMine = () => {
    if (cl.status !== 'in' || !cl.sb) { setMine([]); return }
    const uid = cl.user!.id
    cl.sb.from('products').select('id,title,image_url,created_at,source,sku').eq('user_id', uid).order('created_at', { ascending: false }).limit(200)
      .then(async (r: { error?: unknown; data?: { id: string; title?: string; image_url?: string; source?: string; sku?: string }[] }) => {
        if (r.error) return
        const url = await productImageUrls(cl.sb, uid, (r.data || []).map((p) => p.image_url))
        setMine((r.data || []).map((p) => ({ id: String(p.id), name: String(p.title || ''), img: url(p.image_url), src: p.source === 'shopify' || p.source === 'salla' ? 'shopify' : 'manual', sku: String(p.sku || '') })).filter((p) => p.img))
      })
  }
  useEffect(() => { loadMine() }, [cl.status, cl.user?.id])
  useEffect(() => {
    if (!itemId || !cl.sb || !cl.user) return
    const uid = cl.user.id
    let alive = true
    cl.sb.from('products').select('id,title,image_url').eq('user_id', uid).eq('id', itemId).maybeSingle()
      .then(async (r: { data?: { title?: string; image_url?: string } | null }) => {
        if (!alive || !r.data) return
        const url = await productImageUrls(cl.sb, uid, [r.data.image_url])
        const img = url(r.data.image_url)
        if (alive && img) { setUpload(img); setChosenId(itemId); setMineName(r.data.title || ''); setDemoMode(false) }
      }).catch(() => {})
    return () => { alive = false }
  }, [itemId, cl.sb, cl.user?.id])
  // a choice the model cannot make moves to one it can: the first shape, the best quality
  useEffect(() => {
    if (!caps) return
    if (!caps.ratios.includes(ratio)) setRatio(caps.ratios[0])
    // the best quality the model makes and the plan allows
    const usable = caps.qualities.filter((q) => !qLocked(q))
    if (!usable.includes(quality) && usable.length) setQuality(usable[usable.length - 1])
  }, [caps, ratio, quality])
  // a saved pose list longer than the plan allows keeps its first poses
  useEffect(() => {
    if (maxPoses != null && picked.length > maxPoses) setPicked(picked.slice(0, maxPoses))
  }, [maxPoses, picked])

  useEffect(() => {
    if (!running) return
    setProgress(0)
    if (real) {
      // real run: every image has its own bar, and the overall bar is their average; it never moves backwards
      const t = setInterval(() => {
        const list = tilesRef.current
        if (!list.length) return
        const sum = list.reduce((a, tl) => a + (tl.status === 'done' || tl.status === 'fail' ? 100
          : tl.status === 'run' ? jobPct(tl.job) : 0), 0)
        setProgress((p) => Math.max(p, Math.min(99, Math.round(sum / list.length))))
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

  /** Mirrors the tile list into state: every change to a tile goes through here so the screen follows it. */
  const publishTiles = () => setTiles(tilesRef.current.map((tl) => ({ ...tl })))

  /** The stage wording of one image, in plain words, from the job's real stage. */
  const tileStatusText = (tl: Tile) => {
    if (tl.status === 'wait') return t('في الانتظار…', 'Waiting…')
    if (tl.status === 'fail') return t('تعذّرت', 'Failed')
    if (tl.status === 'done') return t('تمّت', 'Done')
    const st = tl.job?.stage
    if (st === 'sent') return t('جارٍ رسم الصورة…', 'Drawing the image…')
    if (st === 'downloading') return t('تنزيل الصورة…', 'Downloading…')
    if (st === 'thumbnail') return t('تجهيز المصغّرة…', 'Making the thumbnail…')
    if (st === 'saved') return t('تمّت', 'Done')
    return t('في قائمة المزوّد…', 'Queued at the provider…')
  }

  /** Why one image failed, in the user's words; the technical reason stays in the jobs table for the admin. */
  const tileFailText = (why: string) => {
    if (why === 'credits') return t('الرصيد لا يكفي لهذه الصورة.', 'Not enough credits for this image.')
    if (why === 'plan_quality') return t('هذه الجودة غير متاحة في باقتك.', 'This quality is not in your plan.')
    if (why === 'plan_poses') return t('تجاوزت عدد الوضعيات المتاح في باقتك.', 'Your plan does not allow this many poses.')
    if (why === 'plan_model') return t('هذا العارض غير متاح في باقتك.', 'This model is not in your plan.')
    if (why === 'auth') return t('انتهت جلستك.', 'Your session ended.')
    if (why === 'timeout') return t('استغرقت وقتاً أطول من المتوقع.', 'It took longer than expected.')
    return t('تعذّر إنشاء هذه الصورة.', 'This image could not be created.')
  }

  /** Each image of the shoot with its own bar and its own outcome, so one failure is never one line for the batch. */
  const tileGrid = (list: Tile[], result = false) => (
    <div className={`runGrid${result ? ' runGrid--result' : ''}`}>
      {list.map((tl, i) => (
        <div key={i} className={`runTile is-${tl.status}`}>
          <div className="runTile__top">
            <b>{tv(tl.pose)}</b>
            <span className="tiny muted">{i + 1}</span>
          </div>
          {tl.status === 'done' && tl.url ? (
            <div className="runTile__img" style={{ aspectRatio: ratio.replace(':', ' / ') }}>
              <img src={tl.url} alt={t(`إطلالة ${i + 1}`, `Look ${i + 1}`)} loading="lazy" decoding="async" />
            </div>
          ) : (
            <div className="runTile__body">
              <div className="progress progress--sm">
                <i style={{ width: `${tl.status === 'run' ? Math.max(5, jobPct(tl.job)) : tl.status === 'fail' ? 100 : 0}%` }} />
              </div>
              <span className="tiny muted">{tileStatusText(tl)}</span>
            </div>
          )}
          {tl.status === 'fail' && (
            <div className="runTile__fail">
              <span className="tiny">{tileFailText(tl.err || '')}</span>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => retryTile(i)} disabled={running}>
                {t('أعد المحاولة', 'Try again')}
              </button>
            </div>
          )}
          {tl.status === 'done' && <div className="tiny muted runTile__cap" dir="ltr">{tl.res || quality}</div>}
        </div>
      ))}
    </div>
  )

  /** Marks one image failed: it keeps its own reason on screen, and its session is closed if no job ever ran. */
  const failTile = (tile: Tile, e: unknown) => {
    const why = String((e as Error)?.message ?? e)
    tile.status = 'fail'
    tile.err = why
    publishTiles()
    // The session row is closed by the function itself when it refuses a request (sessions has no UPDATE policy
    // for the browser, so an update from here would silently touch nothing and leave it «pending» in the admin).
  }

  /** Puts what the run produced into the result state: the images that landed, and every failure stays visible. */
  const settle = (list: Tile[]) => {
    const landed = list.filter((tl) => tl.status === 'done' && tl.url)
    setResultUrls(landed.map((tl) => tl.url!))
    const meta = landed.find((tl) => tl.res)?.res || ''
    if (meta) setResultMeta(meta)
    setDone(landed.length > 0)
  }

  /**
   * One image retried on its own: the other images are untouched and nothing else runs while it does.
   * The tile is taken from the ref by its place, because the rendered list holds copies: the runner changes
   * the ref's own object, and a copy passed in here would show nothing.
   */
  const retryTile = async (i: number) => {
    const tile = tilesRef.current[i]
    if (!tile || running || !retryRef.current) return
    setRunning(true)
    setGenErr('')
    await retryRef.current(tile)
    setProgress(100)
    setRunning(false)
  }

  // from the click until the run ends, «صوري» in the sidebar spins; leaving the page hands it to the server poll
  useEffect(() => {
    if (!running || !real) return
    jobBusyStore.local(true)
    return () => jobBusyStore.local(false)
  }, [running, real])

  /** Real generation: one job per pose, CONCURRENCY at a time, each with its own progress and its own failure. */
  const runGenerate = async () => {
    setGenErr('')
    setResultUrls([])
    setShootId('')
    setDone(false)
    tilesRef.current = []
    setTiles([])
    if (cl.status !== 'in' || !cl.sb || !cl.user) { setReal(false); setRunning(true); return }
    setReal(true)
    setRunning(true)
    const sb = cl.sb
    const uid = cl.user.id
    try {
      const src = upload || product.img
      const blob = await refImage(await (await fetch(src)).blob())
      // the reference goes to storage once so a retry can reuse it without sending the image again
      const ext = blob.type.includes('png') ? 'png' : 'jpg'
      const refPath = `${uid}/refs/${crypto.randomUUID()}.${ext}`
      const up = await sb.storage.from('generated').upload(refPath, blob, { contentType: blob.type || 'image/jpeg', upsert: true })
      if (up.error) throw new Error('upload')
      // no session at all: stop before any session row is written. Each call below goes through callFn() in
      // cloud.ts, which refreshes the token when close to expiry and retries once after a 401.
      if (!(await freshToken())) throw new Error('auth')

      // One shoot is one session: every pose becomes a job (and an image) inside it, so the overview, the admin
      // and «صوري» count shoots, not poses. pose_key keeps the first pose for rows that predate per-job poses.
      const ins = await sb.from('sessions').insert({
        user_id: uid,
        gender: model.gender,
        model_key: modelId,
        background_key: bg,
        pose_key: picked[0] ?? null,
        status: 'pending',
        source: demoMode ? 'demo' : 'upload'
      }).select('id').single()
      if (ins.error || !ins.data) throw new Error('session')
      const sid = String(ins.data.id)
      setShootId(sid)

      const list: Tile[] = picked.map((pose) => ({ pose, status: 'wait', job: null }))
      tilesRef.current = list
      publishTiles()

      /** One pose: its own job and its own failure inside the shoot's session. It throws only for this image. */
      const runOne = async (tile: Tile) => {
        tile.status = 'run'
        tile.err = undefined
        tile.job = null
        publishTiles()
        // the garment type keeps a folded or cropped product photo from being drawn as the wrong garment;
        // the pose goes with each request because the session holds the whole shoot
        const reply = await callFn<{ ok?: boolean; job_id?: string; reason?: string; credits_left?: number }>('generate', {
          session_id: sid, pose: tile.pose, ref_path: refPath, quality, aspect_ratio: ratio,
          garment: upload ? (mineName ? { name: mineName } : {}) : { name: product.name, category: product.category }
        })
        // still 401 after one refresh: the session was revoked server-side, so stop instead of a generic failure
        if (reply.auth) throw new Error('auth')
        const j = reply.data
        if (!j || !j.ok || !j.job_id) throw new Error(j?.reason || 'failed')
        // the credits are reserved now: the header pill and the sidebar (React, useAccount) show the new balance
        invalidateAccount()
        // the job runs on the server: poll its real stage instead of guessing with a timer
        for (let i = 0; i < 240; i++) {
          const { data: job } = await sb.from('jobs').select('*').eq('user_id', uid).eq('id', j.job_id).single()
          if (job) {
            tile.job = job as Job
            publishTiles()
            if (job.status === 'failed') throw new Error(String(job.error || 'failed'))
            if (job.status === 'done' && job.image_id) {
              const im = await sb.from('images').select('url,resolution').eq('user_id', uid).eq('id', job.image_id).single()
              const signed = await sb.storage.from('generated').createSignedUrl(String(im.data?.url || ''), 3600)
              if (!signed.data?.signedUrl) throw new Error('sign')
              tile.status = 'done'
              tile.url = signed.data.signedUrl
              tile.res = String(im.data?.resolution || '')
              publishTiles()
              return
            }
          }
          await new Promise((x) => window.setTimeout(x, 1500))
        }
        throw new Error('timeout')
      }
      // the retry button on a failed image reuses this runner and the same reference photo
      retryRef.current = async (tile: Tile) => {
        try { await runOne(tile) } catch (e) { failTile(tile, e) }
        settle(tilesRef.current)
      }

      // Three workers share one queue: a worker keeps its slot until its own image is finished, so at most
      // CONCURRENCY images are ever in flight and the rest start as slots free up.
      let dead = false
      const queue = [...list]
      const worker = async () => {
        while (!dead) {
          const tile = queue.shift()
          if (!tile) return
          try {
            await runOne(tile)
          } catch (e) {
            failTile(tile, e)
            // a revoked session fails every image the same way: stop handing out work instead of repeating it
            if (String((e as Error)?.message || '') === 'auth') { dead = true; return }
          }
        }
      }
      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, list.length) }, worker))

      // failed images were refunded on the server: the header pill and the sidebar re-read the real balance
      invalidateAccount()
      setProgress(100)
      setRunning(false)
      settle(list)
      if (dead) {
        // a dead session cannot be repaired from here, and every later action would fail the same way:
        // clear it so the app goes back to the sign-in form instead of looking alive
        await endSession()
        setGenErr(t('انتهت جلستك. لم يُخصم رصيد. سجّل الدخول من جديد ثم أعد المحاولة.', 'Your session ended. No credits were used. Sign in again, then try once more.'))
        setReal(false)
      } else if (!list.some((tl) => tl.status === 'done')) {
        // nothing landed: each failure is on the tiles, and the line says nothing was charged
        setGenErr(t('تعذّر إنشاء الصور. لم يُخصم رصيد. حاول مرة أخرى.', 'We could not create the images. No credits were used. Please try again.'))
        setReal(false)
      }
    } catch (e) {
      const why = String((e as Error)?.message || '')
      // technical reasons stay in the jobs table for the admin; the user gets plain words
      const lostSession = why === 'auth'
      if (lostSession) {
        // a dead session cannot be repaired from here: clear it so the app goes back to the sign-in form
        await endSession()
      }
      setGenErr(lostSession
        ? t('انتهت جلستك. لم يُخصم رصيد. سجّل الدخول من جديد ثم أعد المحاولة.', 'Your session ended. No credits were used. Sign in again, then try once more.')
        : why === 'credits'
        ? t('رصيدك لا يكفي لإنشاء هذه الإطلالة. لم يُخصم رصيد.', 'You do not have enough credits for this look. No credits were used.')
        : why === 'plan_model'
        ? t('هذا العارض غير متاح في باقتك. اختر عارضاً آخر أو رقِّ الباقة. لم يُخصم رصيد.', 'This model is not in your plan. Pick another model or upgrade your plan. No credits were used.')
        : t('تعذّر إنشاء الصورة. لم يُخصم رصيد. حاول مرة أخرى.', 'We could not create the image. No credits were used. Please try again.'))
      setRunning(false)
      setReal(false)
    }
  }

  const reset = () => { clearProductFilters(); clearModelFilters(); setBgKind('الكل'); setStep(0); setDone(false); setRunning(false); setProgress(0); setUpload(null); setNote(''); setPicked(startPoses()); setSavedId(false); setReal(false); setResultUrls([]); setGenErr(''); setResultMeta(''); setShootId(''); setCfgTick((n) => n + 1) }
  const results = looks.slice(0, Math.max(2, picked.length))
  const shown = resultUrls.length ? resultUrls.map((u, i) => ({ id: 'gen-' + i, img: u })) : results
  // how many images of the run have settled, and how many failed: both are read off the tiles, never counted ahead
  const settledCount = tiles.filter((tl) => tl.status === 'done' || tl.status === 'fail').length
  const failedCount = tiles.filter((tl) => tl.status === 'fail').length
  const unit = QUALITY.find((q) => q.id === quality)?.cost ?? 30
  // a free model costs nothing at HD while the month's free images last (the server counts them; signed out, it says 10)
  const freeOn = !!model.free && quality === FREE_QUALITY
  const freeLeft = caps?.freeLeft ?? FREE_MONTHLY
  const freeImgs = freeOn ? Math.min(picked.length, freeLeft) : 0
  const cost = (picked.length - freeImgs) * unit
  const short = !embedded && balance !== null && cost > balance
  // every pose on means the one-tap control clears them, otherwise it selects them all
  const allPoses = poses.every((p) => picked.includes(p))
  const current = done ? steps.length : step

  const body = (
    <div className="wizard">
      <div>
        {step === 0 && (
          <div className="fade-in">
            <h2 style={{ fontSize: '1.4rem' }}>{t('اختر منتجاً أو ارفع صورة', 'Pick a product or upload a photo')}</h2>
            <p className="small muted" style={{ marginTop: 6, marginBottom: 18 }}>{t('صورة أمامية واضحة تكفي. الخلفية والتفاصيل اختيارية.', 'One clear front photo is enough. The background and details are optional.')}</p>
            {demoMode && (<>
            <div className="filters">
              <label className="search">
                <Ico name="search" />
                <span className="sr-only">{t('ابحث في المنتجات', 'Search products')}</span>
                <input className="input" type="search" placeholder={t('ابحث بالاسم أو رمز SKU', 'Search by name or SKU')} value={pq} onChange={(e) => { setPq(e.target.value); setLimit(PAGE) }} />
                {pq && <button type="button" className="search__clear" onClick={() => setPq('')} aria-label={t('مسح البحث', 'Clear search')}><Ico name="x" /></button>}
              </label>
              <label className="sr-only" htmlFor="f-status">{t('الحالة', 'Status')}</label>
              <select id="f-status" className="select filters__select" value={pStatus} onChange={(e) => { setPStatus(e.target.value); setLimit(PAGE) }}>
                <option value="all">{t('كل الحالات', 'All statuses')}</option>
                <option value="جاهز">{tv('جاهز')}</option>
                <option value="قيد الإنشاء">{tv('قيد الإنشاء')}</option>
                <option value="مسودة">{tv('مسودة')}</option>
              </select>
              <label className="sr-only" htmlFor="f-sort">{t('الترتيب', 'Sort')}</label>
              <select id="f-sort" className="select filters__select" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="recent">{t('الأحدث', 'Newest')}</option>
                <option value="name">{t('الاسم', 'Name')}</option>
                <option value="price">{t('الأعلى سعراً', 'Highest price')}</option>
              </select>
            </div>
            <div className="cats" role="tablist" aria-label={t('التصنيفات', 'Categories')}>
              {cats.map(([c, n]) => (
                <button key={c} role="tab" aria-selected={cat === c} className="chip" aria-pressed={cat === c} onClick={() => { setCat(c); setLimit(PAGE) }}>
                  {tv(c)} <span className="chip__n">{n}</span>
                </button>
              ))}
            </div>
            <div className="filters__meta">
              <span className="small muted">{t(`${filteredProducts.length} من ${products.length} منتج`, `${filteredProducts.length} of ${products.length} products`)}</span>
              {productFiltersOn && <button type="button" className="linkbtn" onClick={clearProductFilters}>{t('مسح الفلاتر', 'Clear filters')}</button>}
            </div>
            </>)}
            {/* the upload box sits on its own above the grid, full width, at every screen size */}
            <div className="pickbar">
              <button type="button" className={`pick pick--upload pick--wide${upload ? ' is-on' : ''}`} onClick={() => fileRef.current?.click()} aria-pressed={!!upload} disabled={prep === 'busy'}>
                <span className="pick__img">
                  {prep === 'busy'
                    ? <span className="pick__drop"><span className="spin" /></span>
                    : upload ? <img src={upload} alt={t('الصورة المرفوعة', 'Uploaded photo')} /> : <span className="pick__drop"><Ico name="upload" /></span>}
                </span>
                <span className="pick__meta">
                  <b>{upload ? t('صورة من جهازك', 'Photo from your device') : t('ارفع صورة', 'Upload a photo')}</b>
                  <small>{upload ? t('اضغط للتغيير', 'Click to change') : t(`JPG أو PNG أو HEIC · حتى ${BULK_MAX} صورة مرة واحدة`, `JPG, PNG or HEIC · up to ${BULK_MAX} photos at once`)}</small>
                </span>
                {upload && <span className="pick__check"><Ico name="check" /></span>}
              </button>
              <input ref={fileRef} type="file" accept="image/*,.heic,.heif" multiple hidden onChange={async (e) => {
                const files = Array.from(e.target.files || [])
                e.target.value = '' // picking the same file again still fires
                if (!files.length) return
                // more than one photo is a group to save as products, the same way the products page does it
                if (files.length > 1) { bulkCtl.current?.pick(files); return }
                const f = files[0]
                setPrep('busy')
                try {
                  // a HEIC photo becomes a JPEG here, so the preview shows in every browser
                  const blob = await viewableImage(f)
                  setUpload(URL.createObjectURL(blob)); setChosenId(null); setMineName(''); setPrep('')
                } catch { setPrep('err') }
              }} />
            </div>
            <BulkUpload sb={cl.sb} uid={cl.user?.id || null} onSaved={() => loadMine()} variant="hidden" controller={bulkCtl} />
            <div className="filters picks__filters">
              {!demoMode && (
                <input className="input" type="search" value={fq} onChange={(e) => setFq(e.target.value)} placeholder={t('ابحث بالاسم أو الرمز', 'Search by name or SKU')} aria-label={t('ابحث في المنتجات', 'Search products')} />
              )}
              <label className="sr-only" htmlFor="pick-src">{t('مصدر المنتج', 'Product source')}</label>
              <select id="pick-src" className="select filters__select" value={fsrc} onChange={(e) => { const v = e.target.value as 'all' | 'manual' | 'shopify' | 'demo'; setFsrc(v); if (v === 'demo') { setDemoMode(true); setFq('') } }}>
                <option value="all">{t('كل المصادر', 'All sources')}</option>
                <option value="manual">{t('يدوي', 'Manual')}</option>
                <option value="shopify">{t('شوبيفاي', 'Shopify')}</option>
                <option value="demo">{t('منتجات تجريبية', 'Sample products')}</option>
              </select>
            </div>
            <div className="picks">
              {mineView.map((p) => {
                const on = chosenId === p.id
                return (
                  <ProductCard
                    key={p.id}
                    img={p.img}
                    name={p.name || t('منتج', 'Product')}
                    sub={p.src === 'shopify' ? t('شوبيفاي · من حسابك', 'Shopify · from your account') : t('يدوي · من حسابك', 'Manual · from your account')}
                    selected={on}
                    onClick={() => { setUpload(p.img); setChosenId(p.id); setMineName(p.name); setDemoMode(false) }}
                  />
                )
              })}
              {demoView.map((p) => {
                const on = productId === p.id && !upload
                return (
                  <ProductCard
                    key={p.id}
                    img={p.img}
                    name={t(p.name)}
                    sub={<><span>{t(p.category)}</span><span dir="ltr">{p.sku}</span></>}
                    badges={<span className="pcard__badge pcard__badge--demo">{t('تجريبي', 'Sample')}</span>}
                    selected={on}
                    onClick={() => pickProduct(p.id)}
                  />
                )
              })}
            </div>
            {!demoMode && !mineView.length && !demoView.length && (fq.trim() || fsrc !== 'all') && (
              <p className="small muted" style={{ marginTop: 10 }}>
                {t('لا منتجات تطابق هذه الفلاتر.', 'No products match these filters.')}{' '}
                <button type="button" className="linkbtn" onClick={() => { setFq(''); setFsrc('all') }}>{t('مسح الفلاتر', 'Clear filters')}</button>
              </p>
            )}
            {prep === 'err' && <p className="field__err" role="status" style={{ marginTop: 10 }}>{t('تعذّرت قراءة الصورة. جرّب صورة أخرى بصيغة JPG أو PNG أو HEIC.', 'We could not read that photo. Try another one in JPG, PNG or HEIC.')}</p>}
            {!demoMode && !upload && !mine.length && (
              <div className="empty-mini">
                <Ico name="shirt" />
                <b>{t('لا منتجات في حسابك بعد', 'No products in your account yet')}</b>
                <span>{t('ارفع صورة منتج لتبدأ، أو جرّب الخطوات بمنتج تجريبي.', 'Upload a product photo to begin, or try the steps with a sample product.')}</span>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setDemoMode(true); setFq(''); pickProduct(products[0].id) }}>{t('جرّب بمنتج تجريبي', 'Try a sample product')}</button>
              </div>
            )}
            {demoMode && !filteredProducts.length && (
              <div className="empty-mini">
                <Ico name="search" />
                <b>{t('لا منتجات تطابق البحث', 'No products match your search')}</b>
                <button type="button" className="btn btn--ghost btn--sm" onClick={clearProductFilters}>{t('مسح الفلاتر', 'Clear filters')}</button>
              </div>
            )}
            {demoMode && filteredProducts.length > limit && (
              <div style={{ textAlign: 'center', marginTop: 16 }}>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setLimit(limit + PAGE)}>{t('عرض المزيد', 'Show more')} ({filteredProducts.length - limit})</button>
              </div>
            )}
            <div className="wizard__actions">
              {(upload || chosenId) && (
                <span className="wizard__sel">
                  <img src={sourceImg} alt="" />
                  <span><small>{t('المنتج المختار', 'Selected product')}</small><b>{upload ? (mineName || t('صورة من جهازك', 'Photo from your device')) : t(product.name)}</b>{demoMode && <em className="pick__badge pick__badge--demo">{t('تجريبي', 'Sample')}</em>}</span>
                </span>
              )}
              <button className="btn btn--clay" onClick={() => setStep(1)} disabled={!upload && !chosenId}>{t('التالي: العارض', 'Next: model')}<Ico name="arrowLeft" /></button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="fade-in">
            <h2 style={{ fontSize: '1.4rem' }}>{t('اختر العارض والوضعيات', 'Pick the model and poses')}</h2>
            <p className="small muted" style={{ marginTop: 6, marginBottom: 14 }}>{t('ثبّت العارض على كل منتجاتك لتبدو الشبكة موحّدة.', 'Keep one model across all your products so your grid looks consistent.')}</p>
            <div className="filters">
              <label className="search">
                <Ico name="search" />
                <span className="sr-only">{t('ابحث عن عارض', 'Search models')}</span>
                <input className="input" type="search" placeholder={t('ابحث بالاسم أو نوع الأزياء', 'Search by name or clothing type')} value={mq} onChange={(e) => setMq(e.target.value)} />
                {mq && <button type="button" className="search__clear" onClick={() => setMq('')} aria-label={t('مسح البحث', 'Clear search')}><Ico name="x" /></button>}
              </label>
              <label className="sr-only" htmlFor="f-country">{t('البلد', 'Country')}</label>
              <select id="f-country" className="select filters__select" value={country} onChange={(e) => setCountry(e.target.value)}>
                <option value="all">{t('كل البلدان', 'All countries')}</option>
                {countries.map((c) => <option key={c} value={c}>{t(c)}</option>)}
              </select>
            </div>
            <div className="cats">
              {MODEL_GROUPS.map((g) => (
                <button key={g} className="chip" aria-pressed={group === g} onClick={() => setGroup(g)}>
                  {tv(g)} <span className="chip__n">{g === 'الكل' ? models.length : models.filter((m) => m.group === g).length}</span>
                </button>
              ))}
              {!upload && (
                <button className="chip chip--suit" aria-pressed={onlySuited} onClick={() => setOnlySuited(!onlySuited)}>
                  <Ico name="star" />{t(`مناسب لـ${product.category}`, `Suited to ${t(product.category)}`)}
                </button>
              )}
            </div>
            <div className="filters__meta">
              <span className="small muted">{t(`${filteredModels.length} من ${models.length} عارض`, `${filteredModels.length} of ${models.length} models`)}</span>
              {modelFiltersOn && <button type="button" className="linkbtn" onClick={clearModelFilters}>{t('مسح الفلاتر', 'Clear filters')}</button>}
            </div>
            <div className="mpicks">
              {filteredModels.map((m) => {
                const on = modelId === m.id
                return (
                  <button key={m.id} className={`mpick${on ? ' is-on' : ''}`} onClick={() => setModelId(m.id)} aria-pressed={on}>
                    <span className="mpick__img"><Photo src={m.img} /></span>
                    <span className="mpick__meta">
                      <b>{t(m.name)}{m.free && <span className="tag tag--pine mpick__free"><Ico name="gift" />{t('مجاناً', 'Free')}</span>}</b>
                      <small>{t(m.country)} · {tHeight(m.height)}</small>
                      <small className="mpick__note">{t(m.note)}</small>
                    </span>
                    {suits(m) && <span className="pick__badge pick__badge--suit"><Ico name="star" />{t('مقترح', 'Suggested')}</span>}
                    {on && <span className="pick__check"><Ico name="check" /></span>}
                  </button>
                )
              })}
            </div>
            {!filteredModels.length && (
              <div className="empty-mini">
                <Ico name="search" />
                <b>{t('لا عارضين يطابقون الفلاتر', 'No models match the filters')}</b>
                <button type="button" className="btn btn--ghost btn--sm" onClick={clearModelFilters}>{t('مسح الفلاتر', 'Clear filters')}</button>
              </div>
            )}
            <div className="wizard__h3row">
              <h3 className="wizard__h3">{t('الوضعيات', 'Poses')} <span className="muted small">{t(`(${picked.length} مختارة · كل وضعية صورة)`, `(${picked.length} selected · one image per pose)`)}</span></h3>
              {(maxPoses == null || maxPoses >= poses.length) && (
                <button
                  type="button"
                  className={`posepickall${allPoses ? ' is-on' : ''}`}
                  aria-pressed={allPoses}
                  onClick={() => setPicked(allPoses ? [] : [...poses])}
                >
                  <span className="posepickall__dot"><Ico name="check" /></span>
                  {allPoses ? t('إلغاء تحديد الكل', 'Clear all') : t('تحديد كل الوضعيات', 'Select all poses')}
                </button>
              )}
            </div>
            <div className="posepicks">
              {poses.map((p) => {
                const on = picked.includes(p)
                return (
                  <button key={p} type="button" className={`pick posepick${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => {
                    if (on) { setPicked(picked.filter((x) => x !== p)); setPoseNote(false); return }
                    if (maxPoses != null && picked.length >= maxPoses) { setPoseNote(true); return }
                    setPicked([...picked, p])
                  }}>
                    <span className="pick__img"><img src={POSE_IMG[p]} alt="" loading="lazy" /></span>
                    <span className="pick__meta"><b>{tv(p)}</b></span>
                    {on && <span className="pick__check"><Ico name="check" /></span>}
                  </button>
                )
              })}
            </div>
            {!picked.length && <p className="field__err" style={{ marginTop: 10 }}>{t('اختر وضعية واحدة على الأقل.', 'Pick at least one pose.')}</p>}
            {maxPoses != null && maxPoses < poses.length && (
              <p className={poseNote ? 'field__err' : 'tiny muted'} role="status" style={{ marginTop: 10 }}>
                {t(`باقتك تسمح بحتى ${maxPoses === 2 ? 'وضعيتين' : `${maxPoses} وضعيات`} في الجلسة.`, `Your plan allows up to ${maxPoses} poses per session.`)}{' '}
                <Link to="/app/billing" className="underlined">{t('رقِّ باقتك', 'Upgrade your plan')}</Link>
              </p>
            )}
            <div className="wizard__actions">
              <button className="btn btn--ghost" onClick={() => setStep(0)}>{t('السابق', 'Back')}</button>
              <span className="wizard__sel">
                <img src={model.img} alt="" loading="lazy" decoding="async" />
                <span><small>{t('العارض المختار', 'Selected model')}</small><b>{t(model.name)} · {t(`${picked.length} وضعيات`, picked.length === 1 ? '1 pose' : `${picked.length} poses`)}</b></span>
              </span>
              <button className="btn btn--clay" onClick={() => setStep(2)} disabled={!picked.length}>{t('التالي: الخلفية', 'Next: background')}<Ico name="arrowLeft" /></button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="fade-in">
            <h2 style={{ fontSize: '1.4rem' }}>{t('الخلفية والجودة', 'Background and quality')}</h2>
            <p className="small muted" style={{ marginTop: 6, marginBottom: 16 }}>{t('الخلفية الواحدة تُبقي الكتالوج متناسقاً.', 'One background keeps your catalog consistent.')}</p>
            <div className="cats">
              {BG_KINDS.map((k) => (
                <button key={k} className="chip" aria-pressed={bgKind === k} onClick={() => setBgKind(k)}>
                  {tv(k)} <span className="chip__n">{k === 'الكل' ? BGS.length : BGS.filter((b) => b.kind === k).length}</span>
                </button>
              ))}
            </div>
            <div className="bgpicks" role="radiogroup" aria-label={t('الخلفية', 'Background')}>
              {filteredBgs.map((b) => {
                const on = bg === b.id
                return (
                  <button key={b.id} role="radio" aria-checked={on} className={`bgpick${on ? ' is-on' : ''}`} onClick={() => setBg(b.id)}>
                    <span className="bgpick__img" style={b.swatch ? { background: b.swatch } : undefined}>
                      {b.img ? <Photo src={b.img} /> : <span className="bgpick__floor" />}
                    </span>
                    <span className="bgpick__meta"><b>{tv(b.id)}</b><small>{tv(b.kind)}</small></span>
                    {on && <span className="pick__check"><Ico name="check" /></span>}
                  </button>
                )
              })}
            </div>
            <p className="tiny muted" style={{ marginTop: 8 }}>{t('الصور أمثلة على الخلفية. صورك ستُنشأ بمنتجك وعارضك.', 'These photos show the background only. Your images will be created with your product and model.')}</p>
            <h3 className="wizard__h3">{t('مقاس الصورة', 'Image shape')}</h3>
            <div className="qopts ropts" role="radiogroup" aria-label={t('مقاس الصورة', 'Image shape')}>
              {ratioOpts.map((r) => {
                const [w, h] = r.id.split(':').map(Number)
                return (
                  <button key={r.id} role="radio" aria-checked={ratio === r.id} className={`qopt ropt${ratio === r.id ? ' is-on' : ''}`} onClick={() => setRatio(r.id)}>
                    <i className="ropt__shape" style={{ aspectRatio: `${w} / ${h}` }} aria-hidden="true" />
                    <b dir="ltr">{r.id}</b>
                    <span>{t(r.label)}</span>
                    <small>{t(r.note)}</small>
                  </button>
                )
              })}
            </div>
            <h3 className="wizard__h3">{t('الجودة', 'Quality')}</h3>
            <div className="qopts" role="radiogroup" aria-label={t('الجودة', 'Quality')}>
              {qualityOpts.map((q) => qLocked(q.id) ? (
                // above the plan: shown with where it is included, and a link instead of a dead button
                <Link key={q.id} to="/app/billing" className="qopt qopt--locked" aria-label={t(`${q.id}: متاحة في باقة ${q.id === '4K' ? 'الأعمال' : 'الاحترافية'}`, `${q.id}: in the ${q.id === '4K' ? 'Business' : 'Pro'} plan`)}>
                  <b>{q.id} <Ico name="lock" className="qopt__lock" /></b>
                  <span>{t(`${q.cost} رصيداً للصورة`, `${q.cost} credits per image`)}</span>
                  <small>{t(`متاحة في باقة ${q.id === '4K' ? 'الأعمال' : 'الاحترافية'} · رقِّ باقتك`, `In the ${q.id === '4K' ? 'Business' : 'Pro'} plan · Upgrade`)}</small>
                </Link>
              ) : (
                <button key={q.id} role="radio" aria-checked={quality === q.id} className={`qopt${quality === q.id ? ' is-on' : ''}`} onClick={() => setQuality(q.id)}>
                  <b>{q.id}</b>
                  {model.free && q.id === FREE_QUALITY && freeLeft > 0
                    ? <span>{t(`مجاناً مع ${model.name}`, `Free with ${t(model.name)}`)}</span>
                    : <span>{t(`${q.cost} رصيداً للصورة`, `${q.cost} credits per image`)}</span>}
                  <small>{t(q.note)}</small>
                </button>
              ))}
            </div>
            <div className="wizard__actions">
              <button className="btn btn--ghost" onClick={() => setStep(1)}>{t('السابق', 'Back')}</button>
              <button className="btn btn--clay" onClick={() => setStep(3)}>{t('التالي: المراجعة', 'Next: review')}<Ico name="arrowLeft" /></button>
            </div>
          </div>
        )}

        {step === 3 && !done && (
          <div className="fade-in">
            <h2 style={{ fontSize: '1.4rem' }}>{t('المراجعة', 'Review')}</h2>
            <p className="small muted" style={{ marginTop: 6 }}>{t('راجع الإعدادات قبل الإنشاء. يُخصم الرصيد عند اكتمال الصور فقط.', 'Check your settings before you create. Credits are only used once the images are complete.')}</p>
            <div className="review">
              <div className="review__img"><Photo src={sourceImg} alt={t('المنتج', 'Product')} /></div>
              <div className="card review__card">
                <div className="kv"><span className="muted">{t('المنتج', 'Product')}</span><b>{upload ? (mineName || t('صورة مرفوعة', 'Uploaded photo')) : t(product.name)}</b></div>
                <div className="kv"><span className="muted">{t('العارض', 'Model')}</span><b>{t(model.name)} · {t(model.country)}</b></div>
                <div className="kv"><span className="muted">{t('الوضعيات', 'Poses')}</span><b>{picked.length}</b></div>
                <div className="kv"><span className="muted">{t('الخلفية', 'Background')}</span><b>{tv(bg)}</b></div>
                <div className="kv"><span className="muted">{t('المقاس', 'Shape')}</span><b dir="ltr">{ratio}</b></div>
                <div className="kv"><span className="muted">{t('الجودة', 'Quality')}</span><b>{quality}</b></div>
                <div className="kv review__total"><span>{t('التكلفة', 'Cost')}</span><b>{freeImgs && !cost ? t('مجاناً', 'Free') : t(`${cost} رصيداً`, `${cost} credits`)}</b></div>
                {model.free && (
                  <p className="tiny muted review__free">{freeOn
                    ? t(`${model.name} مجانية بجودة HD. الصور المجانية المتبقية هذا الشهر: ${freeLeft} من ${FREE_MONTHLY}.`, `${t(model.name)} is free in HD. Free images left this month: ${freeLeft} of ${FREE_MONTHLY}.`)
                    : t(`${model.name} مجانية بجودة HD فقط. الجودة الأعلى بسعرها المعتاد.`, `${t(model.name)} is free in HD only. Higher qualities cost the usual credits.`)}</p>
                )}
              </div>
            </div>
            {!embedded && (
              <div className="row gap-8 wrapflex" style={{ marginTop: 12 }}>
                <button type="button" className="btn btn--ghost btn--sm" onClick={async () => {
                  setSavedId(false)
                  const r = await writePrefs(cl, { ...prefs, model: modelId, bg, ratio, quality, poses: picked })
                  setSavedId(r === 'ok' ? 'ok' : r === 'auth' ? 'auth' : 'err')
                  // a session that is gone cannot save to the account: say so instead of blaming the connection
                  if (r === 'auth') { setGenErr(t('انتهت جلستك. لم يُخصم رصيد. سجّل الدخول من جديد ثم أعد المحاولة.', 'Your session ended. No credits were used. Sign in again, then try once more.')); await endSession() }
                }}>
                  <Ico name="bookmark" />{t('احفظ هذه الاختيارات كهوية المتجر', 'Save these choices as your store identity')}
                </button>
                {savedId === 'ok' && <span className="small muted" role="status">{t('تم الحفظ في حسابك. ستبدأ كل جلسة جديدة بها.', 'Saved to your account. Every new session will start with them.')} <Link to="/app/identity" className="underlined">{t('عرض الهوية', 'View identity')}</Link></span>}
                {savedId === 'auth' && <span className="small" style={{ color: 'var(--clay)' }} role="status">{t('انتهت جلستك. سجّل الدخول من جديد لتحفظها في حسابك.', 'Your session ended. Sign in again to save it to your account.')}</span>}
                {savedId === 'err' && <span className="small" style={{ color: 'var(--clay)' }} role="status">{t('تعذّر حفظها في حسابك. حاول مرة أخرى.', 'Could not save to your account. Try again.')}</span>}
              </div>
            )}
            {short && (
              <div className="notice notice--warn" style={{ marginTop: 16 }}>
                {lang === 'en'
                  ? <>Your available credits ({balance}) are less than this session's cost ({cost}). Choose fewer poses or a lower quality, or <Link to="/app/billing" className="underlined">add credits</Link>.</>
                  : <>رصيدك المتاح ({balance}) أقل من تكلفة الجلسة ({cost}). قلّل الوضعيات أو الجودة، أو <Link to="/app/billing" className="underlined">أضف رصيداً</Link>.</>}
              </div>
            )}
            {(running || tiles.length > 0) && (
              <div style={{ marginTop: 18 }}>
                <div className="progress"><i style={{ width: `${progress}%` }} /></div>
                <div className="small muted" style={{ marginTop: 8 }} role="status">
                  {running
                    ? <>{tiles.length > 1
                      ? t(`${settledCount} من ${tiles.length} اكتملت…`, `${settledCount} of ${tiles.length} finished…`)
                      : t('جارٍ إنشاء الإطلالة…', 'Creating your look…')} {progress}%</>
                    : ''}
                </div>
                {tiles.length > 0 && tileGrid(tiles)}
              </div>
            )}
            {/* a failed start has to be visible where the button is, not only on the results screen */}
            {genErr && !running && (
              <div className="notice notice--warn" style={{ marginTop: 16 }} role="alert">{genErr}</div>
            )}
            <div className="wizard__actions">
              <button className="btn btn--ghost" onClick={() => setStep(2)} disabled={running}>{t('السابق', 'Back')}</button>
              <button className="btn btn--clay" onClick={runGenerate} disabled={running || short}>
                {running ? <><span className="spin" />{t('جارٍ الإنشاء…', 'Creating…')}</> : <><Ico name="sparkles" />{lang === 'en' ? `Create ${looksLabel(picked.length, lang)}` : <>أنشئ {looksLabel(picked.length)}</>}</>}
              </button>
            </div>
          </div>
        )}

        {done && (
          <div className="fade-in">
            <div className="row between wrapflex" style={{ marginBottom: 14, gap: 10 }}>
              <div>
                <h2 style={{ fontSize: '1.4rem' }}>
                {t('النتيجة', 'Result')}
                {(tiles.length ? tiles.filter((tl) => tl.status === 'done').length : shown.length) > 0 &&
                  <> · {looksLabel(tiles.length ? tiles.filter((tl) => tl.status === 'done').length : shown.length, lang)}</>}
              </h2>
                <p className="small muted" style={{ marginTop: 4 }}>{t(model.name)} · {tv(bg)} · {quality}</p>
              </div>
              <div className="row gap-8 wrapflex">
                {/* only once the shoot has an image: the gallery opens on this shoot alone */}
                {shootId && tiles.some((tl) => tl.status === 'done') && (
                  <Link to={`/app/gallery?session=${shootId}`} className="btn btn--ghost btn--sm"><Ico name="image" />{t('اعرضها في صوري', 'See them in My images')}</Link>
                )}
                <button className="btn btn--ghost btn--sm" onClick={reset}><Ico name="plus" />{t('جلسة جديدة', 'New session')}</button>
                <button className="btn btn--clay btn--sm" onClick={() => {
                  if (!resultUrls.length) { setNote(t('التنزيل غير متاح في النسخة التجريبية. الصور هنا عيّنات.', 'Downloads are not available in the sample. These images are examples.')); return }
                  resultUrls.forEach((u, i) => window.setTimeout(() => {
                    const a = document.createElement('a')
                    a.href = u
                    a.download = `sadara-${Date.now()}-${i + 1}.jpg`
                    a.rel = 'noopener'
                    document.body.appendChild(a); a.click(); a.remove()
                  }, i * 300))
                  setNote(t('بدأ التنزيل.', 'Your download has started.'))
                }}><Ico name="download" />{t('تنزيل الكل', 'Download all')}</button>
              </div>
            </div>
            {/* the real tiles are their own grid: inside .g3 the whole list took one third of the row, one per line */}
            {tiles.length ? tileGrid(tiles, true) : (
              <div className="grid g3" style={{ gap: 10 }}>
                {shown.map((r, i) => (
                  <div key={r.id} className="plate plate--3x4" style={resultUrls.length ? { aspectRatio: ratio.replace(':', ' / ') } : undefined}>
                    <img src={r.img} alt={t(`إطلالة ${i + 1}`, `Look ${i + 1}`)} loading="lazy" decoding="async" />
                    <div className="plate__cap"><span>{tv(bg)}</span><span dir="ltr">{resultUrls.length ? resultMeta || quality : quality}</span></div>
                  </div>
                ))}
              </div>
            )}
            <div className="notice" style={{ marginTop: 16 }} role="status">
              {genErr
                || (failedCount > 0 ? t(`لم تُنشأ ${imagesAr(failedCount)} من أصل ${tiles.length}، ولم يُخصم رصيدها. يمكنك إعادة المحاولة لكل صورة.`, `${failedCount} of ${tiles.length} images were not created, and their credits were not used. You can retry any of them.`) : '')
                || note || (resultUrls.length ? t('صور مولّدة من صورة منتجك، محفوظة في صوري.', 'Created from your product photo and saved in My images.') : t('الصور هنا من معرض تجريبي. في النسخة الكاملة تُولَّد من صورة منتجك فعلياً.', 'These images come from a sample gallery. In the full version they are created from your own product photo.'))}
            </div>
          </div>
        )}
      </div>

      {/* is-finished: on phones the rail shows only the current step, and the result screen has none, so it hides */}
      <div className={`wizard__rail${done ? ' is-finished' : ''}`}>
        <div className="small" style={{ fontWeight: 700, marginBottom: 8 }}>{t('الخطوات', 'Steps')}</div>
        {steps.map((s, i) => {
          const isDone = current > i
          const canGo = isDone && !running && !done
          return (
            <button
              key={s.ar}
              type="button"
              className={`rail-step ${current === i ? 'is-active' : ''} ${isDone ? 'is-done' : ''}`}
              onClick={() => canGo && setStep(i)}
              disabled={!canGo}
              aria-current={current === i ? 'step' : undefined}
            >
              <b>{isDone ? <Ico name="check" /> : i + 1}</b> {t(s)}
            </button>
          )
        })}
        <hr className="hr" style={{ margin: '12px 0' }} />
        <div className="rail-cost">
          <span className="tiny muted">{t('التكلفة التقديرية', 'Estimated cost')}</span>
          {freeImgs && !cost
            ? <b>{t('مجاناً', 'Free')}</b>
            : <b><span className="num">{cost}</span> {t('رصيداً', 'credits')}</b>}
          <small className="tiny muted">{freeImgs
            ? (cost
              ? t(`${freeImgs} مجاناً + ${picked.length - freeImgs} × ${unit} رصيداً`, `${freeImgs} free + ${picked.length - freeImgs} × ${unit} credits`)
              : t(`${model.name} مجانية بجودة HD`, `${t(model.name)} is free in HD`))
            : <>{picked.length} × {unit} {t('رصيداً', 'credits')}</>}</small>
        </div>
        {!embedded && (
          <div className={`rail-bal${short ? ' is-short' : ''}`}>
            <span className="tiny">{t('الرصيد المتبقي', 'Credits left')}</span><b>{balance ?? '—'}</b>
          </div>
        )}
        <Link to="/app/billing" className="tiny underlined" style={{ display: 'inline-block', marginTop: 10 }}>{t('إدارة الاشتراك', 'Manage plan')}</Link>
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
                <span className="eyebrow">{t('جرّب بدون حساب', 'Try it without an account')}</span>
                <h1 style={{ fontSize: 'clamp(1.7rem,3.4vw,2.5rem)', marginTop: 8 }}>{t('الاستوديو', 'The studio')}</h1>
              </div>
              <Link to="/signup" className="btn btn--clay">{t('ابدأ مجاناً', 'Start free')}</Link>
            </div>
            {body}
          </div>
        </section>
      </>
    )
  }

  return <AppShell title={t('جلسة جديدة', 'New session')}>{body}</AppShell>
}
