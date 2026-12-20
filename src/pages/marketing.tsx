import { useState } from 'react'
import { faqs, looks, models } from '../data'
import { faqsEn } from '../en'
import { money, planPrice, useCountry, usePlans, type Country } from '../cloud'
import { Accordion, PageHead } from '../components'
import { Link, useLang, useT } from '../i18n'

export { Home } from './home'
export { UseCases, Integrations, About, Faq, Help, WhatsNew, Legal, NotFound } from './marketing2'

// local currencies read as their usual short form in each language; dollars stay "$20"
function priceText(n: number, cur: string, en: boolean): string {
  const v = Math.round(n * 100) / 100
  if (cur === 'SAR') return en ? `SAR ${v.toLocaleString('en-US')}` : `${v.toLocaleString('en-US')} ر.س`
  if (cur === 'EGP') return en ? `EGP ${v.toLocaleString('en-US')}` : `${v.toLocaleString('en-US')} ج.م`
  return money(n, cur)
}
// 1 صورة واحدة, 2 صورتان, 3 to 10 «N صور», 11 and up «N صورة»
const imagesAr = (n: number) => (n === 1 ? 'صورة واحدة' : n === 2 ? 'صورتان' : n <= 10 ? `${n} صور` : `${n} صورة`)
const COUNTRIES: { id: Country | ''; ar: string; en: string }[] = [
  { id: 'SA', ar: 'السعودية', en: 'Saudi Arabia' },
  { id: 'EG', ar: 'مصر', en: 'Egypt' },
  { id: '', ar: 'دول أخرى', en: 'Other countries' },
]

export function Pricing() {
  const [yearly, setYearly] = useState(false)
  const t = useT()
  const en = useLang() === 'en'
  // English FAQ only when it lines up with the Arabic list; filtering stays on the Arabic group
  const faqList = faqs.map((f, i) => (en && faqsEn.length === faqs.length ? faqsEn[i] : f))
  const payFaqs = faqList.filter((_, i) => faqs[i].group === 'الحساب والدفع' || faqs[i].group === 'الاستخدام')
  // plans come from the database (admin «الخطط»); the yearly badge follows their real prices
  const plans = usePlans()
  // the switcher always shows; a plan with no price set for the chosen country keeps its own (dollar) price
  const [country, choose] = useCountry()
  const offered = COUNTRIES
  const priced = plans.map((p) => planPrice(p, country))
  // what a new account gets once: the starter plan's credits, at 30 credits an HD image
  const free = (plans.find((p) => p.id === 'starter') || { allowance: 150 }).allowance || 150
  const freeImgs = Math.max(1, Math.floor(free / 30))
  const savings = priced.map((x) => (x.monthly > 0 && x.yearTotal > 0 ? Math.max(0, Math.round((1 - x.yearTotal / (x.monthly * 12)) * 100)) : 0)).filter((x) => x > 0)
  const save = savings.length ? Math.max(...savings) : 0
  const saveLabel = !save ? '' : savings.every((x) => x === save) ? t(`وفّر ${save}%`, `Save ${save}%`) : t(`وفّر حتى ${save}%`, `Save up to ${save}%`)
  return (
    <>
      <PageHead
        title={t('باقات واضحة، بلا مفاجآت', 'Clear plans, no surprises')}
        sub={t('اختر ما يناسب حجم متجرك، وبدّل الباقة متى شئت. كل الباقات تشمل الاستوديو الكامل والعارضين.', 'Pick what fits the size of your store and switch plans any time. Every plan includes the full studio and all the models.')}
        crumbs={[{ label: t('الرئيسية', 'Home'), to: '/' }, { label: t('الباقات', 'Pricing') }]}
      />
      <section className="section--tight section">
        <div className="wrap">
          <div className="row between wrapflex" style={{ marginBottom: 26, gap: 14 }}>
            <div className="row gap-8 small muted">
              <span>{t('الرصيد للصورة: HD ‏30 · 2K ‏40 · 4K ‏90 رصيداً', 'Credits per image: HD 30 · 2K 40 · 4K 90')}</span>
            </div>
            <div className="row gap-8 wrapflex">
            {offered.length > 1 && (
              <div className="toggle" role="group" aria-label={t('الدولة', 'Country')}>
                {offered.map((c) => (
                  <button key={c.id || 'other'} aria-pressed={country === c.id} onClick={() => choose(c.id)}>{t(c.ar, c.en)}</button>
                ))}
              </div>
            )}
            <div className="toggle">
              <button aria-pressed={!yearly} onClick={() => setYearly(false)}>{t('شهرياً', 'Monthly')}</button>
              <button aria-pressed={yearly} onClick={() => setYearly(true)}>{t('سنوياً', 'Yearly')} {saveLabel && <em>{saveLabel}</em>}</button>
            </div>
            </div>
          </div>

          <div className="plans">
            {plans.map((p, i) => {
              // the yearly price is shown per month, with the whole year under it
              const pp = priced[i]
              // riyals and pounds show the yearly price per month as a whole number (559 ج.م, not 559.17)
              const perMonth = pp.yearTotal / 12
              const price = yearly && pp.yearTotal > 0 ? (pp.currency === 'USD' ? Math.round(perMonth * 100) / 100 : Math.round(perMonth)) : pp.monthly
              const tx = en ? p.en : p
              return (
                <div key={p.id} className={`plan ${p.featured ? 'plan--featured' : ''}`}>
                  {p.featured && <span className="plan__badge tag tag--clay">{t('الأكثر اختياراً', 'Most popular')}</span>}
                  <div>
                    <div className="row gap-8" style={{ alignItems: 'baseline' }}>
                      <h3 style={{ fontFamily: 'var(--display)', fontWeight: 800 }}>{tx.name}</h3>
                      {!en && <span className="mono tiny muted">{p.latin}</span>}
                    </div>
                    {tx.blurb && <p className="small muted" style={{ marginTop: 4 }}>{tx.blurb}</p>}
                  </div>
                  <div className="plan__price">
                    {price === 0 ? t('مجاناً', 'Free') : priceText(price, pp.currency, en)}
                    {price > 0 && <small>{t('/ شهر', '/ month')}</small>}
                  </div>
                  {price > 0 && yearly && pp.yearTotal > 0 && <div className="tiny muted" style={{ marginTop: -8 }}>{t(`تُدفع سنوياً (${priceText(pp.yearTotal, pp.currency, false)})`, `Billed yearly (${priceText(pp.yearTotal, pp.currency, true)})`)}</div>}
                  <div className="small" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>{tx.credits}</div>
                  <ul className="checklist" style={{ flex: 1 }}>
                    {tx.features.map((f) => <li key={f}>{f}</li>)}
                  </ul>
                  <Link to={p.id === 'business' ? '/help' : '/signup'} className={`btn ${p.featured ? 'btn--clay' : 'btn--ghost'} btn--block`}>
                    {p.id === 'business' ? t('تحدّث مع المبيعات', 'Talk to sales') : p.id === 'starter' ? t('ابدأ مجاناً', 'Start free') : t('ابدأ بصورة مجانية', 'Start with a free image')}
                  </Link>
                </div>
              )
            })}
          </div>

          {priced.some((x) => x.approx) && (
            <p className="tiny muted" style={{ marginTop: 14 }}>
              {t('الأسعار بالعملة المحلية محسوبة من السعر بالدولار حسب سعر الصرف اليوم، وقد تتغيّر قليلاً.', 'Local-currency prices are worked out from the dollar price at today\'s exchange rate, and may change slightly.')}
            </p>
          )}

          <div className="notice" style={{ marginTop: 22 }}>
            {en ? (
              <><b>Free trial:</b> one free image on the home page without an account, then {freeImgs} free {freeImgs === 1 ? 'image' : 'images'} ({free} credits) when you sign up, on the Starter plan.
              No card needed, and no commitment.</>
            ) : (
              <><b>تجربة مجانية:</b> صورة مجانية من الصفحة الرئيسية بدون حساب، ثم {imagesAr(freeImgs)} مجاناً ({free} رصيداً) عند التسجيل، على باقة المبتدئة.
            لا نطلب بطاقة، ولا يوجد أي التزام.</>
            )}
          </div>
        </div>
      </section>

      <section className="section" style={{ background: 'var(--paper-2)', borderBlock: '1px solid var(--line)' }}>
        <div className="wrap">
          <h2>{t('أسئلة عن الحساب والدفع', 'Account and billing questions')}</h2>
          <div style={{ marginTop: 18 }}>
            <Accordion items={payFaqs} />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap center">
          <h2>{t('تحتاج باقة مخصّصة؟', 'Need a custom plan?')}</h2>
          <p className="lead" style={{ margin: '12px auto 22px', maxWidth: '50ch' }}>
            {t('للعلامات الكبيرة والوكالات: عارضون خاصون، هوية بصرية بهويتك، ومدير حساب.', 'For large brands and agencies: private models, visuals in your own brand identity, and an account manager.')}
          </p>
          <div className="row gap-12" style={{ justifyContent: 'center' }}>
            <Link to="/help" className="btn">{t('تواصل مع المبيعات', 'Contact sales')}</Link>
            <Link to="/faq" className="btn btn--ghost">{t('الأسئلة الشائعة', 'FAQ')}</Link>
          </div>
        </div>
      </section>
    </>
  )
}

export function Models() {
  const [group, setGroup] = useState('الكل')
  const t = useT()
  const en = useLang() === 'en'
  const groups = ['الكل', 'نساء', 'رجال', 'أطفال']
  const groupEn: Record<string, string> = { 'الكل': 'All', 'نساء': 'Women', 'رجال': 'Men', 'أطفال': 'Kids' }
  const list = group === 'الكل' ? models : models.filter((m) => m.group === group)
  return (
    <>
      <PageHead
        title={t('عارضون بوجوه ثابتة', 'Models with consistent faces')}
        sub={t('كل عارض في صدارة مولّد بالكامل، ويحافظ على ملامحه من صورة إلى أخرى. اختر وجه علامتك مرة، واستخدمه في كل تشكيلة وموسم.', 'Every model in Sadara is fully generated and keeps the same features from one image to the next. Pick the face of your brand once and use it in every collection and season.')}
        crumbs={[{ label: t('الرئيسية', 'Home'), to: '/' }, { label: t('العارضون', 'Models') }]}
      />
      <section className="section">
        <div className="wrap">
          <div className="row gap-8 wrapflex" style={{ marginBottom: 22 }}>
            {groups.map((g) => (
              <button key={g} className="chip" aria-pressed={group === g} onClick={() => setGroup(g)}>
                {t(g, groupEn[g])} <span className="tiny" style={{ opacity: 0.6 }}>{g === 'الكل' ? models.length : models.filter((m) => m.group === g).length}</span>
              </button>
            ))}
          </div>
          <div className="grid g4">
            {list.map((m) => (
              <div key={m.id}>
                <div className="plate plate--3x4"><img src={m.img} alt={t(`عارض ${m.name}`, `Model ${t(m.name)}`)} loading="lazy" /></div>
                <div className="model-card__meta"><b>{t(m.name)}</b><span>{t(m.country)}</span></div>
                <div className="tiny muted">{en ? m.height.replace(' سم', ' cm') : m.height} · {t(m.note)}</div>
              </div>
            ))}
          </div>
          <div className="notice" style={{ marginTop: 26 }}>
            {t('جميع العارضين أشخاص مولّدون داخل الاستوديو ولا يمثّلون أي شخص حقيقي، ويمكن استخدامهم تجارياً دون عقود.', 'All models are people generated inside the studio and do not represent any real person, so you can use them commercially without contracts.')}
            <Link to="/signup" style={{ marginInlineStart: 8, textDecoration: 'underline' }}>{t('ابدأ مجاناً', 'Start free')}</Link>
          </div>
        </div>
      </section>
    </>
  )
}

export function Gallery() {
  const [tag, setTag] = useState('الكل')
  const t = useT()
  const tagEn: Record<string, string> = { 'الكل': 'All', 'استوديو': 'Studio', 'خارجي': 'Outdoor', 'أطفال': 'Kids', 'رجالي': 'Menswear' }
  const tags = ['الكل', 'استوديو', 'خارجي', 'أطفال', 'رجالي']
  // keyed by the look id in data.ts (l1 to l8), not by the image file name
  const mapped: Record<string, string> = {
    l1: 'خارجي', l2: 'خارجي', l3: 'رجالي', l4: 'خارجي',
    l5: 'استوديو', l6: 'استوديو', l7: 'أطفال', l8: 'خارجي',
  }
  const list = looks.filter((l) => tag === 'الكل' || mapped[l.id] === tag)
  return (
    <>
      <PageHead
        title={t('أمثلة من تشكيلات حقيقية', 'Examples from real collections')}
        sub={t('كل صورة هنا بدأت بصورة منتج واحدة. الخلفيات والوضعيات مختلفة، والعارضون مولّدون بالكامل.', 'Every image here started from a single product photo. The backgrounds and poses vary, and the models are fully generated.')}
        crumbs={[{ label: t('الرئيسية', 'Home'), to: '/' }, { label: t('المعرض', 'Gallery') }]}
      />
      <section className="section">
        <div className="wrap">
          <div className="row gap-8 wrapflex" style={{ marginBottom: 22 }}>
            {tags.map((g) => <button key={g} className="chip" aria-pressed={tag === g} onClick={() => setTag(g)}>{t(g, tagEn[g])}</button>)}
          </div>
          <div className="gal-grid">
            {list.map((l) => (
              <div key={l.id} className="plate" style={{ aspectRatio: '3/4' }}>
                <img src={l.img} alt={t(l.title)} loading="lazy" />
                <div className="plate__cap"><span>{t(l.garment)}</span><span>{t(l.bg)}</span></div>
              </div>
            ))}
          </div>
          <div className="center" style={{ marginTop: 34 }}>
            <h2>{t('جاهز لتشكيلتك؟', 'Ready for your collection?')}</h2>
            <p className="lead" style={{ margin: '12px auto 20px', maxWidth: '46ch' }}>{t('ابدأ بمنتج واحد، وشاهد الفرق قبل أن تصوّر أي شيء آخر.', 'Start with one product and see the difference before you shoot anything else.')}</p>
            <Link to="/signup" className="btn btn--clay">{t('ابدأ مجاناً', 'Start free')}</Link>
          </div>
        </div>
      </section>
    </>
  )
}
