import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { models, products, stats, looks } from '../data'
import { Stars } from '../components'
import { viewableImage } from '../heic'

function Announce() {
  const [show, setShow] = useState(true)
  if (!show) return null
  return (
    <div className="announce">
      <span>
        <b>صورة واحدة مجانية عند التسجيل</b> · بدون بطاقة، وبدون التزام
      </span>
      <Link to="/pricing">عرض الباقات</Link>
      <button className="announce__x" onClick={() => setShow(false)} aria-label="إغلاق">✕</button>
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
  const inputRef = useRef<HTMLInputElement>(null)
  const pick = async (f?: File | null) => {
    if (!f) return
    // a HEIC photo is converted so the preview shows in every browser; one that cannot be read is ignored
    try { setPreview(URL.createObjectURL(await viewableImage(f))) } catch { return }
    setPhase('idle')
  }
  const sample = gender === 'm'
    ? { before: '/img/product-polo.jpg', after: '/img/look-polo.jpg' }
    : { before: '/img/product-abaya.jpg', after: '/img/look-abaya.jpg' }

  const generate = () => {
    if (!preview || !gender) return
    if (trialUsed()) { setPhase('exhausted'); return }
    markTrialUsed()
    setPhase('result')
  }

  const exhausted = (
    <div>
      <h3 style={{ fontFamily: 'var(--display)', fontSize: '1.1rem', marginBottom: 8 }}>خلصت تجربتك المجانية</h3>
      <p className="small muted" style={{ margin: 0 }}>
        الصورة المجانية مرة واحدة لكل زائر. اعمل حساب مجاني وهتلاقي 150 كريدت جاهزة، وتقدر تحفظ صورك وترجع لها في أي وقت.
      </p>
      <Link to="/signup" className="btn btn--clay btn--block" style={{ marginTop: 14 }}>اعمل حساب مجاني</Link>
      <div className="tiny muted center" style={{ marginTop: 8 }}>
        عندك حساب؟ <Link to="/login" style={{ textDecoration: 'underline' }}>سجّل الدخول</Link>
      </div>
    </div>
  )

  return (
    <div className="uploader fade-in">
      <div className="row between" style={{ marginBottom: 14 }}>
        <div>
          <strong style={{ fontFamily: 'var(--display)', fontWeight: 800 }}>أضف صورة منتجك</strong>
          <div className="small muted">صورة مسطّحة، أو على علّاقة، أو على مانيكان.</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
          <span className="tag">مجاني للتجربة</span>
          <Link to="/gallery" style={{ fontSize: '.82rem', textDecoration: 'underline', textUnderlineOffset: 3, whiteSpace: 'nowrap' }}>شاهد أمثلة جاهزة</Link>
        </div>
      </div>

      <div className="uploader__drop" onClick={() => inputRef.current?.click()} role="button" tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]) }}>
        {preview ? (
          <div className="row gap-16" style={{ justifyContent: 'center' }}>
            <img src={preview} alt="معاينة المنتج" style={{ width: 88, height: 110, objectFit: 'cover', borderRadius: 8 }} />
            <div style={{ textAlign: 'start' }}>
              <strong>الصورة جاهزة</strong>
              <div className="small muted">سنضعها على العارض الذي تختاره.</div>
              <button type="button" className="small" onClick={(e) => { e.stopPropagation(); setPreview(null); setPhase('idle') }}
                style={{ marginTop: 6, background: 'none', border: 0, color: 'var(--clay)', cursor: 'pointer', padding: 0 }}>
                إزالة الصورة
              </button>
            </div>
          </div>
        ) : (
          <>
            <strong>اسحب الصورة هنا أو اضغط للاختيار</strong>
            <div className="small muted" style={{ marginTop: 4 }}>JPG أو PNG أو HEIC · حتى 10 ميجابايت</div>
          </>
        )}
        <input ref={inputRef} type="file" accept="image/*,.heic,.heif" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
      </div>

      {!preview && (
        <div className="small muted" style={{ marginTop: 10 }}>
          بعد ما ترفع الصورة تختار العارض وتشوف النتيجة
        </div>
      )}

      <div className="tiny muted center" style={{ marginTop: 10 }}>
        كل ما تراه هنا بيانات تجريبية. لا يتم رفع أي صورة إلى خادم.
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
                <img src={preview ?? sample.before} alt="صورة المنتج" />
                <div className="plate__cap"><span>صورتك</span><span>مسطّحة</span></div>
              </div>
              <div className="plate plate--3x4">
                <img src={sample.after} alt="النتيجة" />
                <div className="plate__cap"><span>النتيجة</span><span>على عارض</span></div>
              </div>
            </div>
            <p className="tiny muted" style={{ marginTop: 10 }}>
              نموذج توضيحي: الصورة الناتجة من عيّنة جاهزة مطابقة للجنس الذي اخترته، وليست معالجة لصورتك.
            </p>
            <Link to="/signup" className="btn btn--clay btn--block" style={{ marginTop: 12 }}>اعمل حساب مجاني</Link>
          </div>
        ) : (
          <div>
            <div style={{ fontWeight: 700, fontFamily: 'var(--display)' }}>اختر الجنس ثم اضغط وريني النتيجة</div>
            <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
              {([['m', 'ذكر'], ['f', 'أنثى']] as const).map(([v, label]) => (
                <button key={v} type="button" className="chip" aria-pressed={gender === v}
                  style={{ minHeight: 44 }} onClick={() => setGender(v)}>{label}</button>
              ))}
            </div>
            <button type="button" className="btn btn--clay btn--block" onClick={generate}>وريني النتيجة</button>
            <div className="tiny muted center" style={{ marginTop: 10 }}>
              صورة واحدة مجانية، بدون حساب. النتيجة من عيّنة جاهزة حتى يتصل التوليد الحقيقي.
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function BeforeAfter({ before, after }: { before: string; after: string }) {
  const [v, setV] = useState(48)
  return (
    <div className="plate plate--3x4 before-after" style={{ position: 'relative' }}>
      <img src={after} alt="النتيجة على عارض" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      <div style={{ position: 'absolute', inset: 0, width: `${v}%`, overflow: 'hidden', borderInlineEnd: '2px solid var(--paper)' }}>
        <img src={before} alt="الصورة الأصلية" style={{ width: `${100 / (v / 100)}%`, maxWidth: 'none', height: '100%', objectFit: 'cover' }} />
        <span className="before-after__label">قبل</span>
      </div>
      <span className="before-after__label" style={{ insetInlineStart: 'auto', insetInlineEnd: 10 }}>بعد</span>
      <input
        type="range" min={5} max={95} value={v} onChange={(e) => setV(+e.target.value)}
        aria-label="مقارنة قبل وبعد"
        style={{ position: 'absolute', insetInline: 12, insetBlockEnd: 12, width: 'calc(100% - 24px)', accentColor: 'var(--clay)' }}
      />
    </div>
  )
}

function ImportDemo() {
  const [url, setUrl] = useState('')
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle')
  const [picked, setPicked] = useState<string[]>(['p1', 'p2', 'p4'])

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
          {state === 'loading' ? 'جارٍ الاستخراج…' : 'استخرج الكتالوج'}
        </button>
      </div>
      {state === 'loading' && (
        <div style={{ marginTop: 14 }}>
          <div className="progress"><i style={{ width: '60%' }} /></div>
          <div className="tiny muted" style={{ marginTop: 6 }}>نقرأ صفحات المنتجات ونستخرج الصور…</div>
        </div>
      )}
      {state === 'done' && (
        <div style={{ marginTop: 14 }}>
          <div className="small muted" style={{ marginBottom: 8 }}>عُثر على 24 منتجاً · 78 صورة</div>
          <div className="grid g4" style={{ gap: 8 }}>
            {products.slice(0, 4).map((p) => {
              const on = picked.includes(p.id)
              return (
                <button key={p.id} onClick={() => setPicked(on ? picked.filter((x) => x !== p.id) : [...picked, p.id])}
                  className="plate plate--1x1" style={{ border: on ? '2px solid var(--clay)' : '2px solid transparent', padding: 0, cursor: 'pointer' }}>
                  <img src={p.img} alt={p.name} />
                </button>
              )
            })}
          </div>
          <div className="row between" style={{ marginTop: 12 }}>
            <span className="small muted">{picked.length} محدَّدة</span>
            <Link to="/signup" className="btn btn--sm btn--clay">ابدأ مجاناً</Link>
          </div>
        </div>
      )}
      {state === 'idle' && <div className="tiny muted" style={{ marginTop: 10 }}>الاستيراد مجاني ولا يحتاج بطاقة. جرّبه برابط أي متجر.</div>}
    </div>
  )
}

export function Home() {
  return (
    <>
      <Announce />
      <section className="hero">
        <div className="hero__grid-lines" />
        <div className="wrap hero__inner">
          <div className="center">
            <span className="eyebrow">استوديو تصوير أزياء بالذكاء الاصطناعي</span>
          </div>
          <h1 className="hero__title" style={{ marginTop: 18 }}>
            كتالوجك كامل على <em>عارضين</em>. بدون يوم تصوير.
          </h1>
          <p className="lead hero__sub">
            ارفع صورة منتج واحدة، واختر العارض والخلفية. النتيجة صورة كتالوج جاهزة للنشر، بنفس قصّة المنتج ونسيجه.
          </p>
          <div className="hero__art">
            <Uploader />
          </div>
          <div className="hero__note">تبيع على سلة أو شوبيفاي؟ <Link to="/integrations" className="underlined">استخدم صدارة من داخل متجرك مباشرة.</Link></div>
        </div>
      </section>

      <div className="marquee">
        <div className="marquee__track">
          {['25 عارضاً وعارضة', '34 وضعية جاهزة', 'مانيكان خفي', 'كتالوج فوري من رابط', 'توليد بالجملة', 'جودة حتى 4K', 'هوية متجر ثابتة', 'تطبيق سلة', 'صور أطفال', 'أثواب وعبايات'].map((t) => <span key={t}>{t}</span>)}
          {['25 عارضاً وعارضة', '34 وضعية جاهزة', 'مانيكان خفي', 'كتالوج فوري من رابط', 'توليد بالجملة', 'جودة حتى 4K', 'هوية متجر ثابتة', 'تطبيق سلة', 'صور أطفال', 'أثواب وعبايات'].map((t) => <span key={t + '2'}>{t}</span>)}
        </div>
      </div>

      <section className="section">
        <div className="wrap split">
          <div>
            <span className="eyebrow">صورة واحدة</span>
            <h2 style={{ marginTop: 12 }}>كل الإطلالات من صورة واحدة</h2>
            <p className="lead" style={{ marginTop: 12 }}>
              ارفع صورة المنتج كما هي في هاتفك. يقرأ الاستوديو القصّة واللون والنسيج، ثم يعيد بناءها
              على العارض الذي تختاره، بنفس التفاصيل التي يراها العميل عند التكبير.
            </p>
            <ul className="checklist" style={{ marginTop: 16 }}>
              <li>صورة مسطّحة أو على علّاقة أو على مانيكان</li>
              <li>وضعيات متعددة في الجلسة الواحدة</li>
              <li>خلفيات استوديو أو خارجية جاهزة</li>
              <li>نفس الوجه والبنية في كل صورة</li>
            </ul>
            <div className="row gap-12" style={{ marginTop: 22 }}>
              <Link to="/signup" className="btn btn--clay">ابدأ مجاناً</Link>
              <Link to="/gallery" className="btn btn--ghost">شاهد المعرض</Link>
            </div>
          </div>
          <BeforeAfter before="/img/product-abaya.jpg" after="/img/look-abaya.jpg" />
        </div>
      </section>

      <section className="section" style={{ background: 'var(--paper-2)', borderBlock: '1px solid var(--line)' }}>
        <div className="wrap">
          <div className="row between wrapflex" style={{ marginBottom: 24, gap: 16 }}>
            <div>
              <span className="eyebrow">العارضون</span>
              <h2 style={{ marginTop: 10 }}>اختر وجه علامتك</h2>
            </div>
            <Link to="/models" className="link-arrow">كل العارضين</Link>
          </div>
          <div className="grid g4">
            {models.slice(0, 4).map((mo) => (
              <Link key={mo.id} to="/models" className="model-card">
                <div className="plate plate--3x4"><img src={mo.img} alt={`عارضة ${mo.name}`} loading="lazy" /></div>
                <div className="model-card__meta"><b>{mo.name}</b><span>{mo.country}</span></div>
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
                «كنا نصوّر 40 منتجاً في يوم كامل وننتظر أسبوعاً للتحرير. الآن نرفع الصور ونخرج بالكتالوج في نفس اليوم.»
              </blockquote>
              <div className="small muted">نورة · متجر عبايات · الرياض</div>
            </div>
            <div className="quote-card">
              <Stars />
              <blockquote style={{ marginTop: 12 }}>
                «الفرق الحقيقي أن الوجه يبقى نفسه في كل الصور. العميل يشعر أنه يتسوّق من علامة واحدة.»
              </blockquote>
              <div className="small muted">كريم · علامة ملابس رجالية · القاهرة</div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="stats">
            {stats.map((s) => (
              <div className="stat" key={s.l}><b>{s.n}</b><span>{s.l}</span></div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap split split--rev">
          <div className="grid g2">
            <div className="plate plate--3x4"><img src={looks[2].img} alt={looks[2].title} loading="lazy" /><div className="plate__cap"><span>{looks[2].garment}</span><span>خلفية خارجية</span></div></div>
            <div className="plate plate--3x4" style={{ marginTop: 26 }}><img src={looks[3].img} alt={looks[3].title} loading="lazy" /><div className="plate__cap"><span>{looks[3].garment}</span><span>خلفية رملية</span></div></div>
          </div>
          <div>
            <span className="eyebrow">هوية المتجر</span>
            <h2 style={{ marginTop: 12 }}>اضبط الهوية مرة واحدة وتبقى</h2>
            <p className="lead" style={{ marginTop: 12 }}>
              ثبّت العارض والخلفية والكادر في «هوية المتجر»، ليتبع كل منتج جديد نفس الأسلوب.
              الشبكة كلها تبدو كعلامة واحدة، لا كصور من مصادر مختلفة.
            </p>
            <div className="card" style={{ marginTop: 18 }}>
              <div className="kv"><span className="muted">العارض</span><b>ليان · السعودية</b></div>
              <div className="kv"><span className="muted">الخلفية</span><b>استوديو رمادي</b></div>
              <div className="kv"><span className="muted">الكادر</span><b>جسم كامل · 3:4</b></div>
              <div className="kv"><span className="muted">الوضعيات</span><b>4 لكل منتج</b></div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ background: 'var(--paper-2)', borderBlock: '1px solid var(--line)' }}>
        <div className="wrap split">
          <div>
            <span className="eyebrow">الكتالوج الفوري</span>
            <h2 style={{ marginTop: 12 }}>متجرك كله من رابط واحد</h2>
            <p className="lead" style={{ marginTop: 12 }}>
              الصق رابط متجرك، ويسحب صدارة منتجاتك وصورها. اختر ما تريد، وأنشئه دفعة واحدة.
              يعمل مع سلة وشوبيفاي وأي متجر على نطاق خاص.
            </p>
            <div className="steps" style={{ marginTop: 18 }}>
              {[
                ['الصق الرابط', 'نقرأ صفحات المنتجات ونستخرج الصور تلقائياً.'],
                ['اختر الصور', 'تُبقى ما تريد فقط، ويمكنك استبعاد الصور غير الواضحة.'],
                ['أنشئها كلها', 'التوليد بالجملة ينجز الكتالوج في جلسة واحدة.'],
              ].map(([t, d], i) => (
                <div className="step" key={t}>
                  <span className="step__n">{i + 1}</span>
                  <div><b>{t}</b><div className="small muted">{d}</div></div>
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
                <span className="eyebrow" style={{ color: 'rgba(247,244,239,.7)' }}>تجربة مجانية</span>
                <h2 style={{ marginTop: 12 }}>صورة واحدة مجانية، بدون بطاقة</h2>
                <p className="lead" style={{ marginTop: 12, color: 'rgba(247,244,239,.8)' }}>
                  ابدأ بحساب مجاني وصورة واحدة على حسابك، بدقة 1752×2336 بكسل جاهزة للكتالوج.
                  لا بطاقة مطلوبة، ولا التزام.
                </p>
              </div>
              <div className="row gap-12 wrapflex" style={{ justifyContent: 'flex-end' }}>
                <Link to="/signup" className="btn btn--light">ابدأ مجاناً</Link>
                <Link to="/pricing" className="btn btn--outline-light">تفاصيل الباقات</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
