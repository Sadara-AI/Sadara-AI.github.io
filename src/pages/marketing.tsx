import { useState } from 'react'
import { Link } from 'react-router-dom'
import { faqs, looks, models, plans } from '../data'
import { Accordion, PageHead } from '../components'

export { Home } from './home'
export { UseCases, Integrations, About, Faq, Help, WhatsNew, Legal, NotFound } from './marketing2'

export function Pricing() {
  const [yearly, setYearly] = useState(false)
  return (
    <>
      <PageHead
        title="باقات واضحة، بلا مفاجآت"
        sub="اختر ما يناسب حجم متجرك، وبدّل الباقة متى شئت. كل الباقات تشمل الاستوديو الكامل والعارضين."
        crumbs={[{ label: 'الرئيسية', to: '/' }, { label: 'الباقات' }]}
      />
      <section className="section--tight section">
        <div className="wrap">
          <div className="row between wrapflex" style={{ marginBottom: 26, gap: 14 }}>
            <div className="row gap-8 small muted">
              <span>الرصيد: الصورة القياسية 30 رصيداً · 4K ‏60 رصيداً</span>
            </div>
            <div className="toggle">
              <button aria-pressed={!yearly} onClick={() => setYearly(false)}>شهرياً</button>
              <button aria-pressed={yearly} onClick={() => setYearly(true)}>سنوياً <em>وفّر 25٪</em></button>
            </div>
          </div>

          <div className="plans">
            {plans.map((p) => {
              const price = yearly ? p.yearly : p.monthly
              return (
                <div key={p.id} className={`plan ${p.featured ? 'plan--featured' : ''}`}>
                  {p.featured && <span className="plan__badge tag tag--clay">الأكثر اختياراً</span>}
                  <div>
                    <div className="row gap-8" style={{ alignItems: 'baseline' }}>
                      <h3 style={{ fontFamily: 'var(--display)', fontWeight: 800 }}>{p.name}</h3>
                      <span className="mono tiny muted">{p.latin}</span>
                    </div>
                    <p className="small muted" style={{ marginTop: 4 }}>{p.blurb}</p>
                  </div>
                  <div className="plan__price">
                    {price === 0 ? 'مجاناً' : `$${price}`}
                    {price > 0 && <small>/ شهر</small>}
                  </div>
                  {price > 0 && yearly && <div className="tiny muted" style={{ marginTop: -8 }}>تُدفع سنوياً (${price * 12})</div>}
                  <div className="small" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>{p.credits}</div>
                  <ul className="checklist" style={{ flex: 1 }}>
                    {p.features.map((f) => <li key={f}>{f}</li>)}
                  </ul>
                  <Link to={p.id === 'business' ? '/help' : '/signup'} className={`btn ${p.featured ? 'btn--clay' : 'btn--ghost'} btn--block`}>
                    {p.id === 'business' ? 'تحدّث مع المبيعات' : p.id === 'starter' ? 'ابدأ مجاناً' : 'جرّب 3 أيام مجاناً'}
                  </Link>
                </div>
              )
            })}
          </div>

          <div className="notice" style={{ marginTop: 22 }}>
            <b>تجربة مجانية:</b> 3 أيام على باقة Pro بكل مزاياها. لا نطلب بطاقة عند التسجيل،
            ويمكنك الإلغاء قبل نهاية التجربة دون أي رسوم.
          </div>
        </div>
      </section>

      <section className="section" style={{ background: 'var(--paper-2)', borderBlock: '1px solid var(--line)' }}>
        <div className="wrap">
          <h2>أسئلة عن الحساب والدفع</h2>
          <div style={{ marginTop: 18 }}>
            <Accordion items={faqs.filter((f) => f.group === 'الحساب والدفع' || f.group === 'الاستخدام')} />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap center">
          <h2>تحتاج باقة مخصّصة؟</h2>
          <p className="lead" style={{ margin: '12px auto 22px', maxWidth: '50ch' }}>
            للعلامات الكبيرة والوكالات: عارضون خاصون، هوية بصرية بهويتك، ومدير حساب.
          </p>
          <div className="row gap-12" style={{ justifyContent: 'center' }}>
            <Link to="/help" className="btn">تواصل مع المبيعات</Link>
            <Link to="/faq" className="btn btn--ghost">الأسئلة الشائعة</Link>
          </div>
        </div>
      </section>
    </>
  )
}

export function Models() {
  const [group, setGroup] = useState('الكل')
  const groups = ['الكل', 'نساء', 'رجال', 'أطفال']
  const list = group === 'الكل' ? models : models.filter((m) => m.group === group)
  return (
    <>
      <PageHead
        title="عارضون بوجوه ثابتة"
        sub="كل عارض في صدارة مولّد بالكامل، ويحافظ على ملامحه من صورة إلى أخرى. اختر وجه علامتك مرة، واستخدمه في كل تشكيلة وموسم."
        crumbs={[{ label: 'الرئيسية', to: '/' }, { label: 'العارضون' }]}
      />
      <section className="section">
        <div className="wrap">
          <div className="row gap-8 wrapflex" style={{ marginBottom: 22 }}>
            {groups.map((g) => (
              <button key={g} className="chip" aria-pressed={group === g} onClick={() => setGroup(g)}>
                {g} <span className="tiny" style={{ opacity: 0.6 }}>{g === 'الكل' ? models.length : models.filter((m) => m.group === g).length}</span>
              </button>
            ))}
          </div>
          <div className="grid g4">
            {list.map((m) => (
              <div key={m.id}>
                <div className="plate plate--3x4"><img src={m.img} alt={`عارض ${m.name}`} loading="lazy" /></div>
                <div className="model-card__meta"><b>{m.name}</b><span>{m.country}</span></div>
                <div className="tiny muted">{m.height} · {m.note}</div>
              </div>
            ))}
          </div>
          <div className="notice" style={{ marginTop: 26 }}>
            جميع العارضين أشخاص مولّدون داخل الاستوديو ولا يمثّلون أي شخص حقيقي، ويمكن استخدامهم تجارياً دون عقود.
            <Link to="/signup" style={{ marginInlineStart: 8, textDecoration: 'underline' }}>جرّب عارضاً الآن</Link>
          </div>
        </div>
      </section>
    </>
  )
}

export function Gallery() {
  const [tag, setTag] = useState('الكل')
  const tags = ['الكل', 'استوديو', 'خارجي', 'أطفال', 'رجالي']
  const mapped: Record<string, string> = {
    'look-01': 'خارجي', 'look-02': 'خارجي', 'look-03': 'رجالي', 'look-04': 'خارجي',
    'look-05': 'استوديو', 'look-06': 'استوديو', 'look-07': 'أطفال', 'look-08': 'أطفال',
  }
  const list = looks.filter((l) => tag === 'الكل' || mapped[l.id] === tag)
  return (
    <>
      <PageHead
        title="أمثلة من تشكيلات حقيقية"
        sub="كل صورة هنا بدأت بصورة منتج واحدة. الخلفيات والوضعيات مختلفة، والعارضون مولّدون بالكامل."
        crumbs={[{ label: 'الرئيسية', to: '/' }, { label: 'المعرض' }]}
      />
      <section className="section">
        <div className="wrap">
          <div className="row gap-8 wrapflex" style={{ marginBottom: 22 }}>
            {tags.map((t) => <button key={t} className="chip" aria-pressed={tag === t} onClick={() => setTag(t)}>{t}</button>)}
          </div>
          <div className="gal-grid">
            {list.map((l) => (
              <div key={l.id} className="plate" style={{ aspectRatio: '3/4' }}>
                <img src={l.img} alt={l.title} loading="lazy" />
                <div className="plate__cap"><span>{l.garment}</span><span>{l.bg}</span></div>
              </div>
            ))}
          </div>
          <div className="center" style={{ marginTop: 34 }}>
            <h2>جاهز لتشكيلتك؟</h2>
            <p className="lead" style={{ margin: '12px auto 20px', maxWidth: '46ch' }}>ابدأ بمنتج واحد، وشاهد الفرق قبل أن تصوّر أي شيء آخر.</p>
            <Link to="/signup" className="btn btn--clay">ابدأ مجاناً</Link>
          </div>
        </div>
      </section>
    </>
  )
}
