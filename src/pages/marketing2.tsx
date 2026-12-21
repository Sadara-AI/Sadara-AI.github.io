import { useState } from 'react'
import { faqs, posts, whatsNew, stats } from '../data'
import { faqsEn, postsEn, statsEn, whatsNewEn } from '../en'
import { Accordion, CONTACT_EMAIL, Ico, PageHead, Stars } from '../components'
import { L, Link, useLang, useT } from '../i18n'

export function UseCases() {
  const t = useT()
  const cases = [
    { t: L('العبايات والأزياء المحتشمة', 'Abayas and modest fashion'), d: L('قصّات واسعة ونسيج يتحرك. العارضة المناسبة تفرق كثيراً في إظهار الانسدال.', 'Loose cuts and fabric that moves. The right model makes a big difference in showing how it drapes.'), img: '/img/look-abaya.jpg', tag: L('الأكثر استخداماً', 'Most used') },
    { t: L('الفساتين والسهرة', 'Dresses and eveningwear'), d: L('ساتان ومخمل وتفاصيل دقيقة تحتاج إضاءة تحفظ لمعة القماش.', 'Satin, velvet and fine details that need lighting which keeps the sheen of the fabric.'), img: '/img/look-05.jpg' },
    { t: L('الملابس الرجالية', 'Menswear'), d: L('قمصان وأثواب وبدلات، بوقفات مستقيمة وكادر رسمي.', 'Shirts, thobes and suits, with upright poses and formal framing.'), img: '/img/look-polo.jpg' },
    { t: L('ملابس الأطفال', 'Kidswear'), d: L('مقاسات صغيرة ووضعيات هادئة، دون الحاجة إلى جلسة تصوير مع طفل.', 'Small sizes and calm poses, with no need for a photo session with a child.'), img: '/img/look-07.jpg' },
    { t: L('الرياضة والأداء', 'Sports and performance'), d: L('أقمشة تقنية تحتاج وضوحاً في الخطوط والقصّات.', 'Technical fabrics that need clear lines and cuts.'), img: '/img/look-sport.jpg' },
    { t: L('الكتالوج الموسمي', 'Seasonal catalog'), d: L('تشكيلة كاملة بنفس الهوية في يوم واحد، لا في شهر.', 'A full collection in the same style in one day, not one month.'), img: '/img/look-04.jpg' },
  ]
  return (
    <>
      <PageHead
        title={t('لمن بُني استوديو صدارة', 'Who Sadara Studio is for')}
        sub={t('أي متجر يبيع ملابس يحتاج صوراً كثيرة، سريعة، وبنفس الأسلوب. هذه أكثر الحالات التي تصلنا.', 'Any store that sells clothing needs lots of images, fast, all in the same style. These are the cases we see most.')}
        crumbs={[{ label: t('الرئيسية', 'Home'), to: '/' }, { label: t('حالات الاستخدام', 'Use cases') }]}
      />
      <section className="section">
        <div className="wrap">
          <div className="grid g3">
            {cases.map((c) => (
              <div key={c.t.ar} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="plate plate--4x5" style={{ borderRadius: 0 }}><img src={c.img} alt={t(c.t)} loading="lazy" /></div>
                <div style={{ padding: 18 }}>
                  <div className="row gap-8" style={{ marginBottom: 6 }}>
                    <h3 style={{ fontSize: '1.05rem' }}>{t(c.t)}</h3>
                    {c.tag && <span className="tag tag--clay">{t(c.tag)}</span>}
                  </div>
                  <p className="small muted">{t(c.d)}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="card card--pine" style={{ marginTop: 28 }}>
            <div className="split" style={{ gap: 20 }}>
              <div>
                <h2 style={{ fontSize: 'clamp(1.4rem,2.6vw,2rem)' }}>{t('لديك حالة مختلفة؟', 'Have a different case?')}</h2>
                <p className="lead" style={{ marginTop: 10, color: 'rgba(247,244,239,.8)' }}>
                  {t('أحذية، حقائب، إكسسوارات، أو حتى منتجات تحتاج وضعية حمل. أخبرنا بما تبيعه ونقترح الإعداد المناسب.', 'Shoes, bags, accessories, or even products that need a holding pose. Tell us what you sell and we will suggest the right setup.')}
                </p>
              </div>
              <div className="row gap-12 wrapflex" style={{ justifyContent: 'flex-end' }}>
                <Link to="/help" className="btn btn--light">{t('تحدّث معنا', 'Talk to us')}</Link>
                <Link to="/gallery" className="btn btn--outline-light">{t('شاهد المعرض', 'See the gallery')}</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export function Integrations() {
  const t = useT()
  const items = [
    { n: L('صدارة لشوبيفاي', 'Sadara for Shopify'), d: L('الصق رابط متجرك فتُجلب منتجاتك العامة بصورها، دون تركيب أي تطبيق، ثم اختر ما تحفظه وتصوّره.', 'Paste your store link to bring in your public products with their photos, with no app to install, then choose what to save and shoot.'), tags: [L('شوبيفاي', 'Shopify'), L('متاح الآن', 'Available now')] },
    { n: L('صدارة لسلة', 'Sadara for Salla'), d: L('ربط متجرك على سلة لجلب منتجاتك وصورها. نعمل عليه الآن، وحتى ذلك الحين ارفع صورة المنتج مباشرة.', 'Connect your Salla store to bring in your products and their photos. We are working on it; until then, upload the product photo directly.'), tags: [L('سلة', 'Salla'), L('قريباً', 'Coming soon')] },
    { n: L('واجهة برمجية (API)', 'API'), d: L('للوكالات والأنظمة: إنشاء جلسات التصوير برمجياً.', 'For agencies and systems: create photo sessions in code.'), tags: [L('REST', 'REST'), L('قريباً', 'Coming soon')] },
  ]
  const steps = [
    [L('الصق رابط المتجر', 'Paste your store link'), L('من صفحة المنتجات في حسابك، الصق رابط متجرك على شوبيفاي.', 'On the Products page in your account, paste your Shopify store link.')],
    [L('اختر المنتجات', 'Pick products'), L('تظهر منتجاتك بصورها الحالية داخل صدارة، فتحفظ ما تريد تصويره.', 'Your products appear in Sadara with their current photos, and you save the ones you want to shoot.')],
    [L('أنشئ ونزّل', 'Create and download'), L('أنشئ الصور في جلسة تصوير، ثم نزّلها وارفعها إلى صفحة المنتج في متجرك.', 'Create the images in a photo session, then download them and add them to the product page in your store.')],
  ]
  return (
    <>
      <PageHead
        title={t('اجلب منتجاتك من متجرك', 'Bring in your products from your store')}
        sub={t('الصق رابط متجرك على شوبيفاي واختر المنتجات التي تريد تصويرها. الربط مع سلة قريباً.', 'Paste your Shopify store link and pick the products you want to shoot. The Salla connection is coming soon.')}
        crumbs={[{ label: t('الرئيسية', 'Home'), to: '/' }, { label: t('التكاملات', 'Integrations') }]}
      />
      <section className="section">
        <div className="wrap">
          <div className="grid g3">
            {items.map((i) => (
              <div className="card" key={i.n.ar}>
                <div className="card__num">{t('تكامل', 'Integration')}</div>
                <h3 style={{ marginTop: 8 }}>{t(i.n)}</h3>
                <p className="small muted" style={{ marginTop: 8 }}>{t(i.d)}</p>
                <div className="row gap-6 wrapflex" style={{ marginTop: 14 }}>
                  {i.tags.map((g) => <span key={g.ar} className="tag">{t(g)}</span>)}
                </div>
              </div>
            ))}
          </div>

          <div className="section--tight">
            <h2>{t('كيف يعمل التكامل', 'How the integration works')}</h2>
            <div className="steps" style={{ marginTop: 18 }}>
              {steps.map(([h, d], i) => (
                <div className="step" key={h.ar}>
                  <span className="step__n">{i + 1}</span>
                  <div><b>{t(h)}</b><div className="small muted">{t(d)}</div></div>
                </div>
              ))}
            </div>
            <div className="notice" style={{ marginTop: 20 }}>
              {t('لا نعدّل متجرك: نقرأ الكتالوج العام فقط، وأنت من ينزّل الصور ويرفعها إلى منتجاتك.', 'We never change your store: we only read its public catalog, and you download the images and add them to your products.')}
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export function About() {
  const t = useT()
  const en = useLang() === 'en'
  const statList = en && statsEn.length === stats.length ? statsEn : stats
  return (
    <>
      <PageHead
        title={t('لماذا بنينا صدارة', 'Why we built Sadara')}
        sub={t('لأن التصوير أصبح أكبر عقبة بين المنتج وصفحة المنتج.', 'Because photography has become the biggest obstacle between a product and its product page.')}
        crumbs={[{ label: t('الرئيسية', 'Home'), to: '/' }, { label: t('من نحن', 'About') }]}
      />
      <section className="section">
        <div className="wrap split">
          {en ? (
            <div className="prose">
              <p>
                Every clothing store knows the equation: a new product needs a new photo. And a new photo means booking a studio,
                a model and a photographer, then waiting for the edit. In small stores a product waits a week or more,
                and in peak season it waits a month.
              </p>
              <h3>What we believe</h3>
              <p>
                A photo is not decoration; it is part of the buying decision. That is why we do not build a photo "beautifying" tool,
                but a studio that keeps the cut, the fabric and the fine details, and puts them on a model you can keep for your whole collection.
              </p>
              <h3>How we work</h3>
              <p>
                We combine image generation models trained on commercial photography with editing rules that make sure the product itself does not change:
                the length, the cut and where the buttons sit. The result is an image you can publish without fearing the complaint "the product is not like the photo".
              </p>
              <h3>A small team, a focused product</h3>
              <p>
                We work from Cairo and build for Arab store owners first: Arabic is the main language of the interface,
                and abayas, thobes and modest fashion are first-class use cases, not an exception.
              </p>
            </div>
          ) : (
          <div className="prose">
            <p>
              كل متجر ملابس يعرف المعادلة: منتج جديد يحتاج صورة جديدة. والصورة الجديدة تعني حجز استوديو،
              وعارضاً، ومصوّراً، ثم انتظار التحرير. في المتاجر الصغيرة ينتظر المنتج أسبوعاً أو أكثر،
              وفي المواسم ينتظر شهراً.
            </p>
            <h3>ما نؤمن به</h3>
            <p>
              الصورة ليست زينة، بل جزء من قرار الشراء. لهذا لا نبني أداة «تجميل» صور، بل استوديو يحافظ
              على القصّة والنسيج والتفاصيل الدقيقة، ويضعها على عارض يمكنك تثبيته لكل تشكيلتك.
            </p>
            <h3>كيف نعمل</h3>
            <p>
              نجمع بين نماذج توليد صور مدرَّبة على التصوير التجاري، وقواعد تحرير تضمن أن المنتج نفسه لا يتغيّر:
              الطول، والقصّة، وموضع الأزرار. النتيجة صورة تستطيع نشرها دون أن تخشى شكوى «المنتج ليس كما في الصورة».
            </p>
            <h3>فريق صغير، منتج مركّز</h3>
            <p>
              نعمل من القاهرة، ونبني لأصحاب المتاجر العرب أولاً: العربية هي اللغة الأساسية للواجهة،
              والعبايات والأثواب والأزياء المحتشمة حالات استخدام من الدرجة الأولى لا استثناء.
            </p>
          </div>
          )}
          <div>
            <div className="plate plate--3x4"><img src="/img/model-10.jpg" alt={t('عارض بثوب وشماغ من تصوير الاستوديو', 'A model in a thobe and shemagh, shot in the studio')} loading="lazy" decoding="async" /></div>
            <div className="stats" style={{ marginTop: 16, gridTemplateColumns: '1fr 1fr' }}>
              {statList.slice(0, 2).map((s) => <div className="stat" key={s.l}><b>{s.n}</b><span>{s.l}</span></div>)}
            </div>
          </div>
        </div>
      </section>
      <section className="section" style={{ background: 'var(--paper-2)', borderBlock: '1px solid var(--line)' }}>
        <div className="wrap">
          <h2>{t('ما يقوله العملاء', 'What customers say')}</h2>
          <div className="grid g2" style={{ marginTop: 18 }}>
            <div className="quote-card"><Stars /><blockquote style={{ marginTop: 10 }}>{t('«وفّرنا مصاريف جلسة تصوير كاملة في أول شهر.»', '"We saved the cost of a full photo session in the first month."')}</blockquote><div className="small muted">{t('متجر أزياء · جدة', 'Fashion store · Jeddah')}</div></div>
            <div className="quote-card"><Stars /><blockquote style={{ marginTop: 10 }}>{t('«أهم شيء أن الوجه لا يتغيّر بين الصور. هذا ما جعل الشبكة تبدو احترافية.»', '"The most important thing is that the face does not change between images. That is what made our grid look professional."')}</blockquote><div className="small muted">{t('علامة ملابس · دبي', 'Clothing brand · Dubai')}</div></div>
          </div>
        </div>
      </section>
    </>
  )
}

export function Faq() {
  const t = useT()
  const en = useLang() === 'en'
  const list = en && faqsEn.length === faqs.length ? faqsEn : faqs
  return (
    <>
      <PageHead title={t('الأسئلة الشائعة', 'Frequently asked questions')} sub={t('كل ما نُسأل عنه قبل الاشتراك، وبعده.', 'Everything we get asked before people subscribe, and after.')} crumbs={[{ label: t('الرئيسية', 'Home'), to: '/' }, { label: t('الأسئلة الشائعة', 'FAQ') }]} />
      <section className="section">
        <div className="wrap">
          <Accordion items={list} />
          <div className="center" style={{ marginTop: 30 }}>
            <p className="muted small">{t('لم تجد سؤالك؟', "Didn't find your question?")}</p>
            <Link to="/help" className="btn btn--ghost" style={{ marginTop: 10 }}>{t('تواصل مع الدعم', 'Contact support')}</Link>
          </div>
        </div>
      </section>
    </>
  )
}

export function Help() {
  const [sent, setSent] = useState(false)
  const [topic, setTopic] = useState('')
  const [msg, setMsg] = useState('')
  const t = useT()
  // no mail server in the browser: the form writes the email and the visitor's own mail app sends it
  const send = (e: React.FormEvent) => {
    e.preventDefault()
    const q = new URLSearchParams({ subject: `${t('استوديو صدارة', 'Sadara Studio')}: ${topic || t('مشكلة في جودة صورة', 'Image quality problem')}`, body: msg })
    window.location.href = `mailto:${CONTACT_EMAIL}?${q.toString().replace(/\+/g, '%20')}`
    setSent(true)
  }
  const topics: [ReturnType<typeof L>, ReturnType<typeof L>, string][] = [
    [L('البداية السريعة', 'Quick start'), L('من صورة المنتج إلى أول إطلالة في أربع خطوات.', 'From a product photo to your first look in four steps.'), '/blog/how-to-prepare-product-photos'],
    [L('الجودة والدقة', 'Quality and accuracy'), L('ماذا تفعل إن جاءت الصورة غير دقيقة.', 'What to do if an image comes out inaccurate.'), '/faq'],
    [L('الحساب والرصيد', 'Account and credits'), L('كيف يُحسب الرصيد وكيف يُستهلك.', 'How credits are counted and spent.'), '/faq'],
    [L('التكاملات', 'Integrations'), L('شوبيفاي الآن، وسلة والواجهة البرمجية قريباً.', 'Shopify now; Salla and the API soon.'), '/integrations'],
  ]
  return (
    <>
      <PageHead
        title={t('مركز المساعدة', 'Help center')}
        sub={t('نجيب عادة في أقل من يوم عمل. أرسل تفاصيل المشكلة وصورة المنتج إن أمكن.', 'We usually reply in less than one business day. Send the details of the problem, and the product photo if you can.')}
        crumbs={[{ label: t('الرئيسية', 'Home'), to: '/' }, { label: t('مركز المساعدة', 'Help center') }]}
      />
      <section className="section">
        <div className="wrap split" style={{ alignItems: 'start' }}>
          <div className="grid g2">
            {topics.map(([h, d, to]) => (
              <Link to={to} key={h.ar} className="card">
                <h3 style={{ fontSize: '1rem' }}>{t(h)}</h3>
                <p className="small muted" style={{ marginTop: 6 }}>{t(d)}</p>
                <span className="link-arrow" style={{ marginTop: 12, display: 'inline-block' }}>{t('اقرأ', 'Read')}</span>
              </Link>
            ))}
          </div>
          <div className="card">
            <h3>{t('أرسل رسالة للدعم', 'Message support')}</h3>
            <p className="small muted" style={{ marginTop: 6 }}>
              {t('راسلنا مباشرة على', 'Email us directly at')} <a href={`mailto:${CONTACT_EMAIL}`} className="link-mail" dir="ltr"><Ico name="mail" />{CONTACT_EMAIL}</a>
            </p>
            <form style={{ marginTop: 14, display: 'grid', gap: 12 }} onSubmit={send}>
              <div className="field"><label htmlFor="h-topic">{t('الموضوع', 'Topic')}</label>
                <select id="h-topic" className="select" value={topic} onChange={(e) => setTopic(e.target.value)}><option>{t('مشكلة في جودة صورة', 'Image quality problem')}</option><option>{t('الرصيد والاشتراك', 'Credits and subscription')}</option><option>{t('التكامل مع المتجر', 'Store integration')}</option><option>{t('أخرى', 'Other')}</option></select>
              </div>
              <div className="field"><label htmlFor="h-msg">{t('التفاصيل', 'Details')}</label><textarea id="h-msg" className="textarea" placeholder={t('اكتب ما حدث بالتفصيل', 'Describe what happened in detail')} required value={msg} onChange={(e) => setMsg(e.target.value)} /></div>
              <button className="btn btn--clay" type="submit"><Ico name="mail" />{t('اكتب الرسالة في بريدك', 'Write it in your email')}</button>
              <p className={sent ? 'notice' : 'tiny muted'} role="status">{sent
                ? t(`فتحنا الرسالة في تطبيق البريد لديك. اضغط «إرسال» هناك. إن لم يُفتح شيء، راسلنا على ${CONTACT_EMAIL}.`, `We opened the message in your email app. Press Send there. If nothing opened, email us at ${CONTACT_EMAIL}.`)
                : t('يفتح الزر رسالة جاهزة في تطبيق البريد لديك، وتُرسل من بريدك أنت.', 'The button opens a ready message in your email app, sent from your own address.')}</p>
            </form>
          </div>
        </div>
      </section>
    </>
  )
}

export function WhatsNew() {
  const t = useT()
  const en = useLang() === 'en'
  const useEn = en && whatsNewEn.length === whatsNew.length
  return (
    <>
      <PageHead title={t('ما الجديد', "What's new")} sub={t('آخر ما أضفناه إلى الاستوديو.', 'The latest additions to the studio.')} crumbs={[{ label: t('الرئيسية', 'Home'), to: '/' }, { label: t('ما الجديد', "What's new") }]} />
      <section className="section">
        <div className="wrap">
          <div style={{ display: 'grid', gap: 0 }}>
            {whatsNew.map((src, i) => {
              // tag colour follows the Arabic tag, whatever language is shown
              const w = useEn ? whatsNewEn[i] : src
              return (
                <div key={src.title} style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: 18, padding: '22px 0', borderTop: '1px solid var(--line)' }}>
                  <div className="small muted mono">{w.date}</div>
                  <div>
                    <div className="row gap-8"><h3 style={{ fontSize: '1.05rem' }}>{w.title}</h3><span className={`tag ${src.tag === 'جديد' ? 'tag--clay' : 'tag--pine'}`}>{useEn ? w.tag : t(src.tag, src.tag === 'جديد' ? 'New' : 'Improved')}</span></div>
                    <p className="small muted" style={{ marginTop: 6 }}>{w.body}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>
    </>
  )
}

export function Legal({ kind }: { kind: 'privacy' | 'terms' }) {
  const privacy = kind === 'privacy'
  const t = useT()
  const en = useLang() === 'en'
  return (
    <>
      <PageHead
        title={privacy ? t('سياسة الخصوصية', 'Privacy policy') : t('شروط الخدمة', 'Terms of service')}
        sub={privacy ? t('ما نجمعه، وكيف نستخدمه، وكيف تحذفه.', 'What we collect, how we use it, and how you delete it.') : t('القواعد التي تحكم استخدام استوديو صدارة.', 'The rules that govern the use of Sadara Studio.')}
        crumbs={[{ label: t('الرئيسية', 'Home'), to: '/' }, { label: privacy ? t('الخصوصية', 'Privacy') : t('الشروط', 'Terms') }]}
      />
      <section className="section">
        <div className="wrap prose">
          <p className="small muted">{t('آخر تحديث: 1 ديسمبر 2026 · هذه النسخة من الموقع واجهة تجريبية، والنصوص هنا نموذجية.', 'Last updated: 1 December 2026 · This version of the site is a demo interface, and the texts here are samples.')}</p>
          {en ? (privacy ? (
            <>
              <h2>What we collect</h2>
              <p>The images you upload, your account details (name and email), and your credit usage history. We do not collect payment details in this version.</p>
              <h2>How we use images</h2>
              <p>The images you upload are used only to create the looks you request. We do not use your images to train models, and we do not show them to other stores.</p>
              <h2>Retention period</h2>
              <p>Images stay in your account for as long as the account exists. You can delete any image yourself from My images: open it and choose Delete. The file is removed for good.</p>
              <h2>Deleting your account</h2>
              <p>Deleting your account removes the original images and the results within 30 days, and the deletion cannot be undone.</p>
              <h2>Children</h2>
              <p>Images of children are used for children's clothing only, and with a parent's or guardian's consent whenever an image of a child is uploaded.</p>
              <h2>Contact</h2>
              <p>For any question about privacy or deleting your data, email us at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
            </>
          ) : (
            <>
              <h2>Permitted use</h2>
              <p>You may use the images you generate commercially in your store and your ads. The studio may not be used to create images of real people without their permission.</p>
              <h2>Account and credits</h2>
              <p>Credits are personal and cannot be transferred between accounts. Images that are rejected automatically are not deducted from your credits.</p>
              <h2>Misuse</h2>
              <p>We have the right to suspend any account used to create prohibited content or to impersonate another brand.</p>
              <h2>Limitation of liability</h2>
              <p>The service is provided "as is" in the demo version, without a guarantee of continuous availability.</p>
              <h2>Changes</h2>
              <p>We may update these terms, and we will notify you of any material change before it takes effect.</p>
              <h2>Contact</h2>
              <p>For any question about these terms, email us at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
            </>
          )) : privacy ? (
            <>
              <h2>ما نجمعه</h2>
              <p>الصور التي ترفعها، وبيانات الحساب (الاسم والبريد)، وسجل استخدام الرصيد. لا نجمع بيانات دفع في هذه النسخة.</p>
              <h2>كيف نستخدم الصور</h2>
              <p>تُستخدم الصور التي ترفعها لإنشاء الإطلالات التي تطلبها فقط. لا نستخدم صورك في تدريب النماذج، ولا نعرضها على متاجر أخرى.</p>
              <h2>مدة الحفظ</h2>
              <p>تبقى الصور محفوظة في حسابك ما دام الحساب قائماً، ويمكنك حذف أي صورة بنفسك من «صوري»: افتحها واختر «حذف»، فيُزال الملف نهائياً.</p>
              <h2>حذف الحساب</h2>
              <p>حذف الحساب يزيل الصور الأصلية والنتائج خلال 30 يوماً، ولا يمكن التراجع عن الحذف.</p>
              <h2>الأطفال</h2>
              <p>صور الأطفال تُستخدم لملابس الأطفال فقط، وبموافقة ولي الأمر عند رفع أي صورة لطفل.</p>
              <h2>التواصل</h2>
              <p>لأي سؤال عن الخصوصية أو حذف بياناتك، راسلنا على <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr">{CONTACT_EMAIL}</a>.</p>
            </>
          ) : (
            <>
              <h2>الاستخدام المسموح</h2>
              <p>يمكنك استخدام الصور التي تولّدها تجارياً في متجرك وإعلاناتك. لا يجوز استخدام الاستوديو لإنشاء صور أشخاص حقيقيين دون إذنهم.</p>
              <h2>الحساب والرصيد</h2>
              <p>الرصيد شخصي ولا يُنقل بين الحسابات. الصور التي تُرفض تلقائياً لا تُخصم من الرصيد.</p>
              <h2>إساءة الاستخدام</h2>
              <p>يُحق لنا إيقاف أي حساب يُستخدم لإنشاء محتوى مخالف أو انتحال علامة تجارية أخرى.</p>
              <h2>حدود المسؤولية</h2>
              <p>الخدمة تُقدَّم «كما هي» في النسخة التجريبية، دون ضمان توافر مستمر.</p>
              <h2>التغييرات</h2>
              <p>قد نحدّث هذه الشروط، وسنُعلمك بأي تغيير جوهري قبل تطبيقه.</p>
              <h2>التواصل</h2>
              <p>لأي سؤال عن هذه الشروط، راسلنا على <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr">{CONTACT_EMAIL}</a>.</p>
            </>
          )}
        </div>
      </section>
    </>
  )
}

export function NotFound() {
  const t = useT()
  const en = useLang() === 'en'
  const titleOf = (slug: string, ar: string) => (en && postsEn.find((p) => p.slug === slug)?.title) || ar
  return (
    <>
      <PageHead title={t('الصفحة غير موجودة', 'Page not found')} sub={t('الرابط الذي فتحته لا يشير إلى صفحة في استوديو صدارة.', 'The link you opened does not point to a page on Sadara Studio.')} />
      <section className="section">
        <div className="wrap">
          <div className="row gap-12 wrapflex">
            <Link to="/" className="btn btn--clay">{t('العودة للرئيسية', 'Back to home')}</Link>
            <Link to="/gallery" className="btn btn--ghost">{t('شاهد المعرض', 'See the gallery')}</Link>
            <Link to="/pricing" className="btn btn--ghost">{t('الباقات', 'Pricing')}</Link>
          </div>
          <div className="grid g3" style={{ marginTop: 34 }}>
            {posts.slice(0, 3).map((p) => (
              <Link key={p.slug} to={`/blog/${p.slug}`} className="card">
                <div className="card__num">{t('مقال', 'Article')}</div>
                <h3 style={{ marginTop: 8, fontSize: '1rem' }}>{titleOf(p.slug, p.title)}</h3>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
