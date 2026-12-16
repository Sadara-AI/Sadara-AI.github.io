import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { looks, models, products } from '../data'
import { AppShell, SiteFooter, SiteHeader } from '../components'

const steps = ['المنتج', 'العارض والوضعيات', 'الخلفية والجودة', 'المراجعة والإنشاء']
const poses = ['وقفة مسترخية', 'يد على الخصر', 'سير أمامي', 'التفاف جانبي', 'جلوس', 'كادر قريب']
const bgs = ['استوديو رمادي', 'أبيض نظيف', 'خلفية رملية', 'حجر طبيعي', 'شارع نهاري', 'خلفية داكنة']

export function Studio({ embedded = false }: { embedded?: boolean }) {
  const [step, setStep] = useState(0)
  const [productId, setProductId] = useState<string>(products[0].id)
  const [upload, setUpload] = useState<string | null>(null)
  const [modelId, setModelId] = useState(models[0].id)
  const [picked, setPicked] = useState<string[]>([poses[0], poses[1]])
  const [bg, setBg] = useState(bgs[0])
  const [quality, setQuality] = useState('2K')
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState(0)
  const [done, setDone] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const product = products.find((p) => p.id === productId)!
  const model = models.find((m) => m.id === modelId)!
  const sourceImg = upload ?? product.img

  useEffect(() => {
    if (!running) return
    setProgress(0)
    const t = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) { clearInterval(t); setRunning(false); setDone(true); return 100 }
        return p + 7
      })
    }, 130)
    return () => clearInterval(t)
  }, [running])

  const reset = () => { setStep(0); setDone(false); setProgress(0); setUpload(null); setPicked([poses[0], poses[1]]) }
  const results = looks.slice(0, Math.max(2, picked.length))

  const body = (
    <div className="wizard">
      <div>
        {step === 0 && (
          <div className="fade-in">
            <h2 style={{ fontSize: '1.4rem' }}>اختر منتجاً أو ارفع صورة</h2>
            <p className="small muted" style={{ marginTop: 6, marginBottom: 18 }}>صورة أمامية واضحة تكفي. الخلفية والتفاصيل اختيارية.</p>
            <div className="grid g4" style={{ gap: 10 }}>
              {products.map((p) => (
                <button key={p.id} onClick={() => { setProductId(p.id); setUpload(null) }} className="plate plate--1x1"
                  style={{ border: productId === p.id && !upload ? '2px solid var(--clay)' : '2px solid transparent', padding: 0, cursor: 'pointer', background: 'var(--white)' }}>
                  <img src={p.img} alt={p.name} />
                </button>
              ))}
            </div>
            <div className="row gap-12 wrapflex" style={{ marginTop: 18 }}>
              <button className="btn btn--ghost btn--sm" onClick={() => fileRef.current?.click()}>ارفع صورة من جهازك</button>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => {
                const f = e.target.files?.[0]; if (f) setUpload(URL.createObjectURL(f))
              }} />
              {upload && <span className="tag tag--clay">تم اختيار صورة من الجهاز</span>}
            </div>
            {upload && <div className="plate plate--1x1" style={{ maxWidth: 220, marginTop: 14 }}><img src={upload} alt="الصورة المرفوعة" /></div>}
            <div className="row gap-12" style={{ marginTop: 24 }}>
              <button className="btn btn--clay" onClick={() => setStep(1)}>التالي: العارض</button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="fade-in">
            <h2 style={{ fontSize: '1.4rem' }}>اختر العارض والوضعيات</h2>
            <p className="small muted" style={{ marginTop: 6, marginBottom: 14 }}>ثبّت العارض على كل منتجاتك لتبدو الشبكة موحّدة.</p>
            <div className="thumb-row">
              {models.map((m) => (
                <button key={m.id} className={`thumb ${modelId === m.id ? 'is-on' : ''}`} onClick={() => setModelId(m.id)}>
                  <img src={m.img} alt={m.name} /><span>{m.name}</span>
                </button>
              ))}
            </div>
            <h3 style={{ fontSize: '1rem', marginTop: 20, marginBottom: 10 }}>الوضعيات ({picked.length})</h3>
            <div className="row gap-8 wrapflex">
              {poses.map((p) => (
                <button key={p} className="chip" aria-pressed={picked.includes(p)} onClick={() => setPicked(picked.includes(p) ? picked.filter((x) => x !== p) : [...picked, p])}>{p}</button>
              ))}
            </div>
            <div className="row gap-12" style={{ marginTop: 24 }}>
              <button className="btn btn--ghost" onClick={() => setStep(0)}>السابق</button>
              <button className="btn btn--clay" onClick={() => setStep(2)} disabled={!picked.length}>التالي: الخلفية</button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="fade-in">
            <h2 style={{ fontSize: '1.4rem' }}>الخلفية والجودة</h2>
            <p className="small muted" style={{ marginTop: 6, marginBottom: 16 }}>الخلفية الواحدة تُبقي الكتالوج متناسقاً.</p>
            <div className="row gap-8 wrapflex">
              {bgs.map((b) => <button key={b} className="chip" aria-pressed={bg === b} onClick={() => setBg(b)}>{b}</button>)}
            </div>
            <h3 style={{ fontSize: '1rem', marginTop: 20, marginBottom: 10 }}>الجودة</h3>
            <div className="row gap-8 wrapflex">
              {['HD', '2K', '4K'].map((q) => (
                <button key={q} className="chip" aria-pressed={quality === q} onClick={() => setQuality(q)}>
                  {q} <span className="tiny" style={{ opacity: .6 }}>{q === '4K' ? '60 رصيداً' : '30 رصيداً'}</span>
                </button>
              ))}
            </div>
            <div className="row gap-12" style={{ marginTop: 24 }}>
              <button className="btn btn--ghost" onClick={() => setStep(1)}>السابق</button>
              <button className="btn btn--clay" onClick={() => setStep(3)}>التالي: المراجعة</button>
            </div>
          </div>
        )}

        {step === 3 && !done && (
          <div className="fade-in">
            <h2 style={{ fontSize: '1.4rem' }}>المراجعة</h2>
            <div className="split" style={{ marginTop: 14, alignItems: 'start', gap: 18 }}>
              <div className="plate plate--3x4"><img src={sourceImg} alt="المنتج" /></div>
              <div className="card">
                <div className="kv"><span className="muted">المنتج</span><b>{upload ? 'صورة مرفوعة' : product.name}</b></div>
                <div className="kv"><span className="muted">العارض</span><b>{model.name} · {model.country}</b></div>
                <div className="kv"><span className="muted">الوضعيات</span><b>{picked.length}</b></div>
                <div className="kv"><span className="muted">الخلفية</span><b>{bg}</b></div>
                <div className="kv"><span className="muted">الجودة</span><b>{quality}</b></div>
                <div className="kv"><span className="muted">التكلفة</span><b>{picked.length * (quality === '4K' ? 60 : 30)} رصيداً</b></div>
              </div>
            </div>
            {running && (
              <div style={{ marginTop: 18 }}>
                <div className="progress"><i style={{ width: `${progress}%` }} /></div>
                <div className="small muted" style={{ marginTop: 8 }}>جارٍ التوليد… {progress}%</div>
              </div>
            )}
            <div className="row gap-12" style={{ marginTop: 20 }}>
              <button className="btn btn--ghost" onClick={() => setStep(2)} disabled={running}>السابق</button>
              <button className="btn btn--clay" onClick={() => setRunning(true)} disabled={running}>{running ? 'جارٍ الإنشاء…' : 'أنشئ الإطلالات'}</button>
            </div>
          </div>
        )}

        {done && (
          <div className="fade-in">
            <div className="row between wrapflex" style={{ marginBottom: 14, gap: 10 }}>
              <h2 style={{ fontSize: '1.4rem' }}>النتيجة ({results.length} إطلالات)</h2>
              <div className="row gap-8">
                <button className="btn btn--ghost btn--sm" onClick={reset}>جلسة جديدة</button>
                <button className="btn btn--sm" onClick={() => alert('في النسخة التجريبية لا يوجد تنزيل فعلي.')}>تنزيل الكل</button>
              </div>
            </div>
            <div className="grid g3" style={{ gap: 10 }}>
              {results.map((r, i) => (
                <div key={r.id} className="plate plate--3x4">
                  <img src={r.img} alt={`إطلالة ${i + 1}`} />
                  <div className="plate__cap"><span>{bg}</span><span>{quality}</span></div>
                </div>
              ))}
            </div>
            <div className="notice" style={{ marginTop: 16 }}>
              الصور هنا من معرض تجريبي. في النسخة الكاملة تُولَّد من صورة منتجك فعلياً.
            </div>
          </div>
        )}
      </div>

      <div className="wizard__rail">
        <div className="small" style={{ fontWeight: 700, marginBottom: 8 }}>الخطوات</div>
        {steps.map((s, i) => (
          <div key={s} className={`rail-step ${step === i ? 'is-active' : ''} ${step > i ? 'is-done' : ''}`}>
            <b>{step > i ? '✓' : i + 1}</b> {s}
          </div>
        ))}
        <hr className="hr" style={{ margin: '12px 0' }} />
        <div className="tiny muted">التكلفة التقديرية</div>
        <div className="mono" style={{ fontSize: '1.1rem', fontWeight: 700 }}>{picked.length * (quality === '4K' ? 60 : 30)} رصيداً</div>
        <div className="tiny muted" style={{ marginTop: 8 }}>الرصيد المتاح: 840</div>
        <Link to="/app/billing" className="tiny underlined" style={{ display: 'inline-block', marginTop: 8 }}>إدارة الاشتراك</Link>
      </div>
    </div>
  )

  if (embedded) {
    return (
      <>
        <SiteHeader />
        <section className="section">
          <div className="wrap">
            <div className="row between wrapflex" style={{ marginBottom: 18, gap: 10 }}>
              <div>
                <span className="eyebrow">جرّب بدون حساب</span>
                <h1 style={{ fontSize: 'clamp(1.7rem,3.4vw,2.5rem)', marginTop: 8 }}>الاستوديو</h1>
              </div>
              <Link to="/signup" className="btn btn--clay">أنشئ حساباً لحفظ الجلسات</Link>
            </div>
            {body}
          </div>
        </section>
        <SiteFooter />
      </>
    )
  }

  return <AppShell title="جلسة جديدة">{body}</AppShell>
}
