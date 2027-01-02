import { useRef, useState } from 'react'
import { Link, useT, useLang, L } from '../i18n'
import { models, products, stats, looks } from '../data'
import { Ico, Stars } from '../components'
import { viewableImage } from '../heic'
import { statsEn } from '../en'

const SB_URL = 'https://fraobbflchzcpeidxutx.supabase.co'
const SB_KEY = 'sb_publishable_GwsghaolH92QDjlOKotncQ_oQsVheDT'

function Announce() {
  const [show, setShow] = useState(true)
  const t = useT()
  if (!show) return null
  return (
    <div className="announce">
      <span>
        <b>{t('جرّب صورة مجاناً بدون تسجيل', 'Try one image free, no sign-up')}</b> · {t('و5 صور مجانية عند إنشاء حسابك، بدون بطاقة', 'then 5 free images when you create an account, no card needed')}
      </span>
      <Link to="/signup">{t('أنشئ حسابك', 'Create your account')}</Link>
      <button className="announce__x" onClick={() => setShow(false)} aria-label={t('إغلاق', 'Close')}><Ico name="x" /></button>
    </div>
  )
}

const TRIAL_KEY = 'sadara.trialUsed'

function trialUsed(): boolean {
  try {
    const ls = localStorage.getItem(TRIAL_KEY) === '1'
    const ck = document.cookie.split('; ').some((c) => c.indexOf(TRIAL_KEY + '=') === 0)
    return ls || ck
  } catch (e) { return false }
}

function markTrialUsed() {
  try { localStorage.setItem(TRIAL_KEY, '1') } catch (e) {}
  try { document.cookie = TRIAL_KEY + '=1; path=/; max-age=31536000; SameSite=Lax' } catch (e) {}
}

function Uploader() {
  const [preview, setPreview] = useState<string | null>(null)
  const [gender, setGender] = useState<'m' | 'f' | null>(null)
  const [phase, setPhase] = useState<'idle' | 'result' | 'exhausted'>('idle')
  const [needGender, setNeedGender] = useState(false)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [out, setOut] = useState<string | null>(null)
  // three different walls, three different sentences: this browser used its try, the site's day is full, the trial is off
  const [wall, setWall] = useState<'' | 'used' | 'cap' | 'closed' | 'failed'>('')
  const inputRef = useRef<HTMLInputElement>(null)
  const t = useT()
  const pick = async (f?: File | null) => {
    if (!f) return
    // a HEIC photo is converted so the preview shows in every browser; one that cannot be read is ignored
    try { const b = await viewableImage(f); setBlob(b); setPreview(URL.createObjectURL(b)) } catch { return }
    setPhase('idle'); setOut(null); setWall('')
  }

  const read64 = (b: Blob) => new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result || ''))
    r.onerror = () => reject(new Error('read'))
    r.readAsDataURL(b)
  })

  // The free try carries the photo inside the request, so it is redrawn smaller first: the same garment detail in a
  // fraction of the bytes, a smaller upload for the visitor and a quicker image.
  const sendable = async (b: Blob) => {
    try {
      const img = await createImageBitmap(b)
      const long = Math.max(img.width, img.height)
      const scale = long > 1600 ? 1600 / long : 1
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * scale)
      c.height = Math.round(img.height * scale)
      const ctx = c.getContext('2d')
      if (!ctx) return await read64(b)
      ctx.drawImage(img, 0, 0, c.width, c.height)
      return c.toDataURL('image/jpeg', 0.9)
    } catch { return await read64(b) }
  }

  const generate = async () => {
    if (!preview || !blob || busy) return
    if (!gender) { setNeedGender(true); return }
    if (trialUsed()) { setPhase('exhausted'); return }
    setBusy(true); setWall(''); setOut(null)
    try {
      const image = await sendable(blob)
      const res = await fetch(SB_URL + '/functions/v1/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SB_KEY },
        body: JSON.stringify({ action: 'trial', image, gender })
      })
      const j = await res.json().catch(() => null)
      if (j && j.ok && j.url) {
        setOut(String(j.url))
        markTrialUsed()
        setPhase('result')
      } else {
        const reason = String(j?.reason || '')
        setWall(reason === 'trial_used' ? 'used' : reason === 'trial_cap' ? 'cap' : reason === 'trial_closed' ? 'closed' : 'failed')
      }
    } catch {
      setWall('failed')
    } finally {
      setBusy(false)
    }
  }

  const exhausted = (
    <div>
      <h3 style={{ fontFamily: 'var(--display)', fontSize: '1.1rem', marginBottom: 8 }}>{t('استخدمت تجربتك المجانية', 'You have used your free try')}</h3>
      <p className="small muted" style={{ margin: 0 }}>
        {t('التجربة بدون تسجيل صورة واحدة لكل زائر. أنشئ حساباً مجانياً لتحصل على 150 رصيداً تكفي 5 صور، بدون بطاقة، وتُحفظ صورك في حسابك.',
          'The no-sign-up try is one image per visitor. Create a free account to get 150 credits, enough for 5 images, with no card, and your images are saved to your account.')}
      </p>
      <Link to="/signup" className="btn btn--clay btn--block" style={{ marginTop: 14 }}>{t('أنشئ حساباً مجانياً', 'Create a free account')}</Link>
      <div className="tiny muted center" style={{ marginTop: 8 }}>
        {t('عندك حساب؟', 'Have an account?')} <Link to="/login" style={{ textDecoration: 'underline' }}>{t('سجّل الدخول', 'Sign in')}</Link>
      </div>
    </div>
  )

  return (
    <div className="uploader fade-in">
      <div className="row between" style={{ marginBottom: 14 }}>
        <div>
          <strong style={{ fontFamily: 'var(--display)', fontWeight: 800 }}>{t('أضف صورة منتجك', 'Add your product photo')}</strong>
          <div className="small muted">{t('صورة مسطّحة، أو على علّاقة، أو على مانيكان.', 'Flat lay, on a hanger, or on a mannequin.')}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
          <span className="tag">{t('مجاني للتجربة', 'Free to try')}</span>
          <Link to="/gallery" style={{ fontSize: '.82rem', textDecoration: 'underline', textUnderlineOffset: 3, whiteSpace: 'nowrap' }}>{t('شاهد أمثلة جاهزة', 'See examples')}</Link>
        </div>
      </div>

      <div className="uploader__drop" onClick={() => inputRef.current?.click()} role="button" tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]) }}>
        {preview ? (
          <div className="row gap-16" style={{ justifyContent: 'center' }}>
            <img src={preview} alt={t('معاينة المنتج', 'Product preview')} style={{ width: 88, height: 110, objectFit: 'cover', borderRadius: 8 }} />
            <div style={{ textAlign: 'start' }}>
              <strong>{t('الصورة جاهزة', 'Photo ready')}</strong>
              <div className="small muted">{t('سنضعها على العارض الذي تختاره.', 'We will put it on the model you choose.')}</div>
              <button type="button" className="small" onClick={(e) => { e.stopPropagation(); setPreview(null); setPhase('idle') }}
                style={{ marginTop: 6, background: 'none', border: 0, color: 'var(--clay)', cursor: 'pointer', padding: 0 }}>
                {t('إزالة الصورة', 'Remove photo')}
              </button>
            </div>
          </div>
        ) : (
          <>
            <strong>{t('اسحب الصورة هنا أو اضغط للاختيار', 'Drag the photo here or click to choose')}</strong>
            <div className="small muted" style={{ marginTop: 4 }}>{t('JPG أو PNG أو HEIC · حتى 10 ميجابايت', 'JPG, PNG or HEIC · up to 10 MB')}</div>
          </>
        )}
        <input ref={inputRef} type="file" accept="image/*,.heic,.heif" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
      </div>

      {!preview && (
        <div className="small muted" style={{ marginTop: 10 }}>
          {t('بعد رفع الصورة اختر نوع العارض، ثم اعرض النتيجة.', 'After you upload the photo, choose the model type, then see the result.')}
        </div>
      )}

      <div className="tiny muted center" style={{ marginTop: 10 }}>
        {t('تُستخدم صورتك لإنشاء هذه الصورة فقط. لا حساب، ولا تُحفظ في مكتبة.', 'Your photo is used only to make this one image. No account, and it is not saved to a library.')}
      </div>

      <div style={{
        overflow: 'hidden',
        transition: 'max-height .28s ease, opacity .22s ease, margin .28s ease, padding .28s ease',
        maxHeight: preview ? '700px' : '0px',
        opacity: preview ? 1 : 0,
        marginTop: preview ? 18 : 0,
        paddingTop: preview ? 18 : 0,
        borderTop: preview ? '1px solid var(--line)' : 'none',
      }}>
        {phase === 'exhausted' ? exhausted : phase === 'result' ? (
          <div>
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="plate plate--3x4">
                <img src={preview ?? ''} alt={t('صورة المنتج', 'Product photo')} />
                <div className="plate__cap"><span>{t('صورتك', 'Your photo')}</span><span>{t('مسطّحة', 'Flat lay')}</span></div>
              </div>
              <div className="plate plate--3x4">
                <img src={out ?? ''} alt={t('النتيجة', 'Result')} />
                <div className="plate__cap"><span>{t('النتيجة', 'Result')}</span><span>{t('على عارض', 'On a model')}</span></div>
              </div>
            </div>
            <p className="tiny muted" style={{ marginTop: 10 }}>
              {t('هذه الصورة أُنشئت من صورتك أنت. لتحفظ صورك في حساب وتُنشئ المزيد، أنشئ حساباً مجانياً: 5 صور بدون بطاقة.',
                'This image was made from your own photo. To keep your images in an account and make more, create a free account: 5 images, no card.')}
            </p>
            <Link to="/signup" className="btn btn--clay btn--block" style={{ marginTop: 12 }}>{t('أنشئ حساباً مجانياً', 'Create a free account')}</Link>
          </div>
        ) : (
          <div>
            <div style={{ fontWeight: 700, fontFamily: 'var(--display)' }}>{t('اختر نوع العارض ثم اعرض النتيجة', 'Choose the model type, then see the result')}</div>
            <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
              {([['m', t('رجل', 'Man')], ['f', t('امرأة', 'Woman')]] as const).map(([v, label]) => (
                <button key={v} type="button" className="chip" data-gender={v} aria-pressed={gender === v}
                  style={{ minHeight: 44 }} onClick={() => { setGender(v); setNeedGender(false) }}>{label}</button>
              ))}
            </div>
            {needGender && <p className="field__err" role="status" style={{ margin: '0 0 10px' }}>{t('اختر نوع العارض أولاً: رجل أو امرأة.', 'Choose the model type first: man or woman.')}</p>}
            <button type="button" className="btn btn--clay btn--block" onClick={generate} disabled={busy}>{busy ? t('جارٍ إنشاء الصورة… قد تأخذ نصف دقيقة', 'Creating your image… this can take half a minute') : t('اعرض النتيجة', 'Show me the result')}</button>
            {wall !== '' && (
              <div className="notice notice--warn" role="status" style={{ marginTop: 12 }}>
                {wall === 'used' ? t('استخدمت تجربتك المجانية. أنشئ حساباً مجانياً لتحصل على 5 صور وتُحفظ في حسابك.', 'You have used your free try. Create a free account for 5 images, saved to your account.')
                  : wall === 'cap' ? t('انتهت حصة التجربة لهذا اليوم. يمكنك إنشاء حساب مجاني وتكمل من هناك.', 'Today’s free tries are used up. You can create a free account and carry on from there.')
                    : wall === 'closed' ? t('التجربة المجانية غير متاحة الآن. إنشاء الحساب يعمل كالمعتاد.', 'The free try is not available right now. Creating an account works as usual.')
                      : t('تعذّر إنشاء الصورة هذه المرة، ولم تُحسب تجربتك. جرّب مرة أخرى.', 'The image did not come through this time, and your try was not used. Please try again.')}
                {/* this is the highest-intent moment on the page, so the way out sits beside the message */}
                <Link to="/signup" className="btn btn--clay btn--sm" style={{ display: 'inline-flex', marginTop: 10 }}>{t('أنشئ حساباً مجانياً', 'Create a free account')}</Link>
              </div>
            )}
            <div className="tiny muted center" style={{ marginTop: 10 }}>
              {t('صورة واحدة مجانية بدون حساب، من صورتك أنت.', 'One free image without an account, from your own photo.')}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function BeforeAfter({ before, after }: { before: string; after: string }) {
  const [v, setV] = useState(48)
  const [drag, setDrag] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const t = useT()
  const rtl = useLang() === 'ar'
  // the divider follows the pointer: on hover with a mouse, and while dragging with a finger or a held mouse button.
  // v is measured from the inline start, so "before" stays on the reading side in Arabic and in English
  const follow = (clientX: number) => {
    const el = box.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const frac = rtl ? (r.right - clientX) / r.width : (clientX - r.left) / r.width
    setV(Math.round(Math.min(95, Math.max(5, frac * 100))))
  }
  return (
    <div
      ref={box}
      className={`plate plate--3x4 before-after${drag ? ' is-dragging' : ''}`}
      style={{ position: 'relative', touchAction: 'pan-y' }}
      onPointerMove={(e) => { if (e.pointerType === 'mouse' || drag) follow(e.clientX) }}
      onPointerDown={(e) => { if ((e.target as HTMLElement).tagName === 'INPUT') return; setDrag(true); follow(e.clientX); e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerUp={() => setDrag(false)}
      onPointerCancel={() => setDrag(false)}
    >
      <img src={after} alt={t('النتيجة على عارض', 'Result on a model')} loading="lazy" decoding="async" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      {/* the before photo stays full size and still; only the part past the divider is cut away */}
      <div className="before-after__clip" style={{ clipPath: rtl ? `inset(0 0 0 ${100 - v}%)` : `inset(0 ${100 - v}% 0 0)` }}>
        <img src={before} alt={t('الصورة الأصلية', 'Original photo')} loading="lazy" decoding="async" draggable={false} />
        <span className="before-after__label">{t('قبل', 'Before')}</span>
      </div>
      <span className="before-after__line" style={{ insetInlineStart: `${v}%` }} aria-hidden="true" />
      <span className="before-after__handle" style={{ insetInlineStart: `${v}%` }} aria-hidden="true"><Ico name="chevronsLR" /></span>
      <span className="before-after__label" style={{ insetInlineStart: 'auto', insetInlineEnd: 10 }}>{t('بعد', 'After')}</span>
      <input
        type="range" min={5} max={95} value={v} onChange={(e) => setV(+e.target.value)}
        aria-label={t('مقارنة قبل وبعد', 'Before and after comparison')}
        style={{ position: 'absolute', insetInline: 12, insetBlockEnd: 12, width: 'calc(100% - 24px)', accentColor: 'var(--clay)' }}
      />
    </div>
  )
}

function ImportDemo() {
  const [url, setUrl] = useState('')
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle')
  const [picked, setPicked] = useState<string[]>(['p1', 'p2', 'p4'])
  const t = useT()

  const run = () => {
    if (!url.trim()) return
    setState('loading')
    setTimeout(() => setState('done'), 1100)
  }

  return (
    <div className="card" style={{ padding: 22 }}>
      <div className="row gap-8 wrapflex">
        <input className="input" placeholder="https://store.example" value={url} onChange={(e) => setUrl(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
        <button className="btn" onClick={run} disabled={state === 'loading'}>
          {state === 'loading' ? t('جارٍ الاستخراج…', 'Extracting…') : t('استخرج الكتالوج', 'Extract the catalog')}
        </button>
      </div>
      {state === 'loading' && (
        <div style={{ marginTop: 14 }}>
          <div className="progress"><i style={{ width: '60%' }} /></div>
          <div className="tiny muted" style={{ marginTop: 6 }}>{t('نقرأ صفحات المنتجات ونستخرج الصور…', 'Reading product pages and pulling the photos…')}</div>
        </div>
      )}
      {state === 'done' && (
        <div style={{ marginTop: 14 }}>
          <div className="small muted" style={{ marginBottom: 8 }}>{t('عُثر على 24 منتجاً · 78 صورة (مثال)', 'Found 24 products · 78 photos (example)')}</div>
          <div className="grid g4" style={{ gap: 8 }}>
            {products.slice(0, 4).map((p) => {
              const on = picked.includes(p.id)
              return (
                <button key={p.id} onClick={() => setPicked(on ? picked.filter((x) => x !== p.id) : [...picked, p.id])}
                  className="plate plate--1x1" style={{ border: on ? '2px solid var(--clay)' : '2px solid transparent', padding: 0, cursor: 'pointer' }}>
                  <img src={p.img} alt={t(p.name)} loading="lazy" decoding="async" />
                </button>
              )
            })}
          </div>
          <div className="row between" style={{ marginTop: 12 }}>
            <span className="small muted">{t(`${picked.length} محدَّدة`, `${picked.length} selected`)}</span>
            <Link to="/signup" className="btn btn--sm btn--clay">{t('ابدأ مجاناً', 'Start free')}</Link>
          </div>
        </div>
      )}
      {state === 'idle' && <div className="tiny muted" style={{ marginTop: 10 }}>{t('الاستيراد مجاني ولا يحتاج بطاقة. جرّبه برابط أي متجر شوبيفاي.', 'Importing is free and needs no card. Try it with any Shopify store link.')}</div>}
    </div>
  )
}

const MARQUEE = [
  L('13 عارضاً وعارضة', '13 male and female models'), L('9 وضعيات', '9 poses'),
  L('18 خلفية استوديو وخارجية', '18 studio and outdoor backgrounds'), L('استيراد من شوبيفاي', 'Shopify import'),
  L('عدة وضعيات في الجلسة', 'Several poses per session'), L('جودة حتى 4K', 'Quality up to 4K'),
  L('هوية متجر ثابتة', 'Consistent store identity'), L('مقاسات لكل منصة', 'Sizes for every platform'),
  L('صور أطفال', 'Kids photos'), L('أثواب وعبايات', 'Thobes and abayas'),
]

const IMPORT_STEPS = [
  [L('الصق الرابط', 'Paste the link'), L('نقرأ صفحات المنتجات ونستخرج الصور تلقائياً.', 'We read your product pages and pull the photos automatically.')],
  [L('اختر الصور', 'Pick the photos'), L('تُبقى ما تريد فقط، ويمكنك استبعاد الصور غير الواضحة.', 'Keep only what you want, and leave out unclear photos.')],
  [L('أنشئ صورها', 'Create the images'), L('افتح أي منتج في الاستوديو وأنشئ صوره بنفس الهوية.', 'Open any product in the studio and create its images in the same style.')],
] as const

export function Home() {
  const t = useT()
  const lang = useLang()
  const statList = lang === 'en' && statsEn.length === stats.length ? statsEn : stats
  return (
    <>
      <Announce />
      <section className="hero">
        <div className="hero__grid-lines" />
        <div className="wrap hero__inner">
          <div className="center">
            <span className="eyebrow">{t('استوديو تصوير أزياء بالذكاء الاصطناعي', 'AI fashion photography studio')}</span>
          </div>
          <h1 className="hero__title" style={{ marginTop: 18 }}>
            {lang === 'en'
              ? <>Your whole catalog on <em>models</em>. No shoot day.</>
              : <>كتالوجك كامل على <em>عارضين</em>. بدون يوم تصوير.</>}
          </h1>
          <p className="lead hero__sub">
            {t('ارفع صورة منتج واحدة، واختر العارض والخلفية. النتيجة صورة كتالوج جاهزة للنشر، بنفس قصّة المنتج ونسيجه.',
              'Upload one product photo, then pick the model and background. You get a catalog image ready to publish, with the same cut and fabric as your product.')}
          </p>
          <div className="hero__art">
            <Uploader />
          </div>
          <div className="hero__note">{t('تبيع على شوبيفاي؟', 'Selling on Shopify?')} <Link to="/integrations" className="underlined">{t('استورد منتجاتك من رابط متجرك.', 'Import your products from your store link.')}</Link></div>
        </div>
      </section>

      <div className="marquee">
        <div className="marquee__track">
          {MARQUEE.map((m) => <span key={m.ar}>{t(m)}</span>)}
          {MARQUEE.map((m) => <span key={m.ar + '2'}>{t(m)}</span>)}
        </div>
      </div>

      <section className="section">
        <div className="wrap split">
          <div>
            <span className="eyebrow">{t('صورة واحدة', 'One photo')}</span>
            <h2 style={{ marginTop: 12 }}>{t('كل الإطلالات من صورة واحدة', 'Every look from one photo')}</h2>
            <p className="lead" style={{ marginTop: 12 }}>
              {t('ارفع صورة المنتج كما هي في هاتفك. يقرأ الاستوديو القصّة واللون والنسيج، ثم يعيد بناءها على العارض الذي تختاره، بنفس التفاصيل التي يراها العميل عند التكبير.',
              'Upload the product photo straight from your phone. The studio reads the cut, color and fabric, then rebuilds it on the model you choose, with the same detail a customer sees when zooming in.')}
            </p>
            <ul className="checklist" style={{ marginTop: 16 }}>
              <li>{t('صورة مسطّحة أو على علّاقة أو على مانيكان', 'Flat lay, on a hanger or on a mannequin')}</li>
              <li>{t('وضعيات متعددة في الجلسة الواحدة', 'Several poses in one session')}</li>
              <li>{t('خلفيات استوديو أو خارجية جاهزة', 'Ready studio or outdoor backgrounds')}</li>
              <li>{t('نفس الوجه والبنية في كل صورة', 'The same face and build in every image')}</li>
            </ul>
            <div className="row gap-12" style={{ marginTop: 22 }}>
              <Link to="/signup" className="btn btn--clay">{t('ابدأ مجاناً', 'Start free')}</Link>
              <Link to="/gallery" className="btn btn--ghost">{t('شاهد المعرض', 'View the gallery')}</Link>
            </div>
          </div>
          <BeforeAfter before="/img/product-abaya.jpg" after="/img/look-abaya.jpg" />
        </div>
      </section>

      <section className="section" style={{ background: 'var(--paper-2)', borderBlock: '1px solid var(--line)' }}>
        <div className="wrap">
          <div className="row between wrapflex" style={{ marginBottom: 24, gap: 16 }}>
            <div>
              <span className="eyebrow">{t('العارضون', 'Models')}</span>
              <h2 style={{ marginTop: 10 }}>{t('اختر وجه علامتك', 'Choose the face of your brand')}</h2>
            </div>
            <Link to="/models" className="link-arrow">{t('كل العارضين', 'All models')}</Link>
          </div>
          <div className="grid g4">
            {models.slice(0, 4).map((mo) => (
              <Link key={mo.id} to="/models" className="model-card">
                <div className="plate plate--3x4"><img src={mo.img} alt={t(`عارضة ${mo.name}`, `Model ${t(mo.name)}`)} loading="lazy" /></div>
                <div className="model-card__meta"><b>{t(mo.name)}</b><span>{t(mo.country)}</span></div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="grid g2" style={{ gap: 24 }}>
            <div className="quote-card">
              <Stars />
              <blockquote style={{ marginTop: 12 }}>
                {t('«كنا نصوّر 40 منتجاً في يوم كامل وننتظر أسبوعاً للتحرير. الآن نرفع الصور ونخرج بالكتالوج في نفس اليوم.»',
                  '"We used to shoot 40 products in a full day and wait a week for editing. Now we upload the photos and have the catalog the same day."')}
              </blockquote>
              <div className="small muted">{t('نورة · متجر عبايات · الرياض', 'Noura · Abaya store · Riyadh')}</div>
            </div>
            <div className="quote-card">
              <Stars />
              <blockquote style={{ marginTop: 12 }}>
                {t('«الفرق الحقيقي أن الوجه يبقى نفسه في كل الصور. العميل يشعر أنه يتسوّق من علامة واحدة.»',
                  '"The real difference is that the face stays the same in every image. Customers feel they are shopping from one brand."')}
              </blockquote>
              <div className="small muted">{t('كريم · علامة ملابس رجالية · القاهرة', 'Karim · Menswear brand · Cairo')}</div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="stats">
            {statList.map((s) => (
              <div className="stat" key={s.l}><b>{s.n}</b><span>{s.l}</span></div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap split split--rev">
          <div className="grid g2">
            <div className="plate plate--3x4"><img src={looks[2].img} alt={t(looks[2].title)} loading="lazy" /><div className="plate__cap"><span>{t(looks[2].garment)}</span><span>{t('خلفية خارجية', 'Outdoor background')}</span></div></div>
            <div className="plate plate--3x4" style={{ marginTop: 26 }}><img src={looks[3].img} alt={t(looks[3].title)} loading="lazy" /><div className="plate__cap"><span>{t(looks[3].garment)}</span><span>{t('خلفية رملية', 'Sand background')}</span></div></div>
          </div>
          <div>
            <span className="eyebrow">{t('هوية المتجر', 'Store identity')}</span>
            <h2 style={{ marginTop: 12 }}>{t('حدّد أسلوب متجرك مرة واحدة، وتلتزم به كل الصور', 'Set your store\'s style once, and every image follows it')}</h2>
            <p className="lead" style={{ marginTop: 12 }}>
              {t('ثبّت العارض والخلفية والكادر في «هوية المتجر»، ليتبع كل منتج جديد نفس الأسلوب. الشبكة كلها تبدو كعلامة واحدة، لا كصور من مصادر مختلفة.',
              'Lock the model, background and framing in Store identity, so every new product follows the same style. Your whole grid looks like one brand, not photos from different sources.')}
            </p>
            <div className="card" style={{ marginTop: 18 }}>
              <div className="kv"><span className="muted">{t('العارض', 'Model')}</span><b>{t('ليان · السعودية', 'Layan · Saudi Arabia')}</b></div>
              <div className="kv"><span className="muted">{t('الخلفية', 'Background')}</span><b>{t('استوديو رمادي', 'Grey studio')}</b></div>
              <div className="kv"><span className="muted">{t('الكادر', 'Framing')}</span><b>{t('جسم كامل · 3:4', 'Full body · 3:4')}</b></div>
              <div className="kv"><span className="muted">{t('الوضعيات', 'Poses')}</span><b>{t('4 لكل منتج', '4 per product')}</b></div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ background: 'var(--paper-2)', borderBlock: '1px solid var(--line)' }}>
        <div className="wrap split">
          <div>
            <span className="eyebrow">{t('الكتالوج الفوري', 'Instant catalog')}</span>
            <h2 style={{ marginTop: 12 }}>{t('متجرك كله من رابط واحد', 'Your whole store from one link')}</h2>
            <p className="lead" style={{ marginTop: 12 }}>
              {t('الصق رابط متجرك على شوبيفاي، ويسحب صدارة منتجاتك وصورها، ثم اختر ما تريد تصويره. الربط مع سلة قريباً.',
              'Paste your Shopify store link and Sadara pulls in your products and their photos, then pick what to shoot. Salla is coming soon.')}
            </p>
            <div className="steps" style={{ marginTop: 18 }}>
              {IMPORT_STEPS.map(([h, d], i) => (
                <div className="step" key={h.ar}>
                  <span className="step__n">{i + 1}</span>
                  <div><b>{t(h)}</b><div className="small muted">{t(d)}</div></div>
                </div>
              ))}
            </div>
          </div>
          <ImportDemo />
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="card card--pine" style={{ padding: 'clamp(26px, 5vw, 54px)' }}>
            <div className="split" style={{ gap: 24 }}>
              <div>
                <span className="eyebrow" style={{ color: 'rgba(247,244,239,.7)' }}>{t('تجربة مجانية', 'Free trial')}</span>
                <h2 style={{ marginTop: 12 }}>{t('5 صور مجانية، بدون بطاقة', '5 free images, no card')}</h2>
                <p className="lead" style={{ marginTop: 12, color: 'rgba(247,244,239,.8)' }}>
                  {t('أنشئ حساباً مجانياً وتحصل على 150 رصيداً عند التسجيل، تكفي 5 صور بجودة HD لمنتجاتك أنت. لا بطاقة مطلوبة، ولا التزام.',
                  'Create a free account and get 150 credits when you sign up, enough for 5 HD images of your own products. No card required, no commitment.')}
                </p>
              </div>
              <div className="row gap-12 wrapflex" style={{ justifyContent: 'flex-end' }}>
                <Link to="/signup" className="btn btn--light">{t('ابدأ مجاناً', 'Start free')}</Link>
                <Link to="/pricing" className="btn btn--outline-light">{t('تفاصيل الباقات', 'Plan details')}</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
