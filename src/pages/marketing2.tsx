import { useState } from 'react'
import { Link } from 'react-router-dom'
import { faqs, posts, whatsNew, stats } from '../data'
import { Accordion, PageHead, Stars } from '../components'

export function UseCases() {
  const cases = [
    { t: 'العبايات والأزياء المحتشمة', d: 'قصّات واسعة ونسيج يتحرك. العارضة المناسبة تفرق كثيراً في إظهار الانسدال.', img: '/img/look-abaya.jpg', tag: 'الأكثر استخداماً' },
    { t: 'الفساتين والسهرة', d: 'ساتان ومخمل وتفاصيل دقيقة تحتاج إضاءة تحفظ لمعة القماش.', img: '/img/look-05.jpg' },
    { t: 'الملابس الرجالية', d: 'قمصان وأثواب وبدلات، بوقفات مستقيمة وكادر رسمي.', img: '/img/look-polo.jpg' },
    { t: 'ملابس الأطفال', d: 'مقاسات صغيرة ووضعيات هادئة، دون الحاجة إلى جلسة تصوير مع طفل.', img: '/img/look-07.jpg' },
    { t: 'الرياضة والأداء', d: 'أقمشة تقنية تحتاج وضوحاً في الخطوط والقصّات.', img: '/img/look-06.jpg' },
    { t: 'الكتالوج الموسمي', d: 'تشكيلة كاملة بنفس الهوية في يوم واحد، لا في شهر.', img: '/img/look-04.jpg' },
  ]
  return (
    <>
      <PageHead
        title="لمن بُني استوديو صدارة"
        sub="أي متجر يبيع ملابس يحتاج صوراً كثيرة، سريعة، وبنفس الأسلوب. هذه أكثر الحالات التي تصلنا."
        crumbs={[{ label: 'الرئيسية', to: '/' }, { label: 'حالات الاستخدام' }]}
      />
      <section className="section">
        <div className="wrap">
          <div className="grid g3">
            {cases.map((c) => (
              <div key={c.t} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="plate plate--4x5" style={{ borderRadius: 0 }}><img src={c.img} alt={c.t} loading="lazy" /></div>
                <div style={{ padding: 18 }}>
                  <div className="row gap-8" style={{ marginBottom: 6 }}>
                    <h3 style={{ fontSize: '1.05rem' }}>{c.t}</h3>
                    {c.tag && <span className="tag tag--clay">{c.tag}</span>}
                  </div>
                  <p className="small muted">{c.d}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="card card--pine" style={{ marginTop: 28 }}>
            <div className="split" style={{ gap: 20 }}>
              <div>
                <h2 style={{ fontSize: 'clamp(1.4rem,2.6vw,2rem)' }}>لديك حالة مختلفة؟</h2>
                <p className="lead" style={{ marginTop: 10, color: 'rgba(247,244,239,.8)' }}>
                  أحذية، حقائب، إكسسوارات، أو حتى منتجات تحتاج وضعية حمل. أخبرنا بما تبيعه ونقترح الإعداد المناسب.
                </p>
              </div>
              <div className="row gap-12 wrapflex" style={{ justifyContent: 'flex-end' }}>
                <Link to="/help" className="btn btn--light">تحدّث معنا</Link>
                <Link to="/gallery" className="btn btn--outline-light">شاهد المعرض</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export function Integrations() {
  const items = [
    { n: 'صدارة لسلة', d: 'تطبيق داخل لوحة سلة: اختر المنتجات، أنشئ الصور، وأرجعها إلى المنتج دون مغادرة المتجر.', tags: ['سلة', 'الأكثر طلباً'] },
    { n: 'صدارة لشوبيفاي', d: 'استيراد المنتجات من رابط المتجر أو عبر الكتالوج، مع تحديث الصور دفعة واحدة.', tags: ['شوبيفاي'] },
    { n: 'واجهة برمجية (API)', d: 'للوكالات والأنظمة: إنشاء جلسات وإدارة الرصيد برمجياً عبر REST، مع مفاتيح منفصلة لكل فريق.', tags: ['REST', 'وكالات'] },
  ]
  return (
    <>
      <PageHead
        title="صدارة من داخل متجرك"
        sub="لا تحتاج ملفات ولا روابط مشاركة. اختر المنتج في متجرك، وأنشئ صورته، وارجع إلى صفحة المنتج."
        crumbs={[{ label: 'الرئيسية', to: '/' }, { label: 'التكاملات' }]}
      />
      <section className="section">
        <div className="wrap">
          <div className="grid g3">
            {items.map((i) => (
              <div className="card" key={i.n}>
                <div className="card__num">تكامل</div>
                <h3 style={{ marginTop: 8 }}>{i.n}</h3>
                <p className="small muted" style={{ marginTop: 8 }}>{i.d}</p>
                <div className="row gap-6 wrapflex" style={{ marginTop: 14 }}>
                  {i.tags.map((t) => <span key={t} className="tag">{t}</span>)}
                </div>
              </div>
            ))}
          </div>

          <div className="section--tight">
            <h2>كيف يعمل التكامل</h2>
            <div className="steps" style={{ marginTop: 18 }}>
              {[
                ['اربط المتجر', 'تثبيت تطبيق صدارة من متجر تطبيقات سلة، أو ربط دومين شوبيفاي.'],
                ['اختر المنتجات', 'تظهر منتجاتك بصورها الحالية داخل صدارة، مع إمكانية التصفية.'],
                ['أنشئ وأرجع', 'تُنشأ الصور وتُضاف إلى المنتج كصورة إضافية أو تُستبدل الأولى.'],
              ].map(([t, d], i) => (
                <div className="step" key={t}>
                  <span className="step__n">{i + 1}</span>
                  <div><b>{t}</b><div className="small muted">{d}</div></div>
                </div>
              ))}
            </div>
            <div className="notice" style={{ marginTop: 20 }}>
              التكاملات هنا موصوفة كجزء من واجهة المنتج التجريبية. لا يوجد ربط فعلي بمتجر في هذه النسخة.
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export function About() {
  return (
    <>
      <PageHead
        title="لماذا بنينا صدارة"
        sub="لأن التصوير أصبح أكبر عقبة بين المنتج وصفحة المنتج."
        crumbs={[{ label: 'الرئيسية', to: '/' }, { label: 'من نحن' }]}
      />
      <section className="section">
        <div className="wrap split">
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
          <div>
            <div className="plate plate--3x4"><img src="/img/look-02.jpg" alt="من تصوير الاستوديو" /></div>
            <div className="stats" style={{ marginTop: 16, gridTemplateColumns: '1fr 1fr' }}>
              {stats.slice(0, 2).map((s) => <div className="stat" key={s.l}><b>{s.n}</b><span>{s.l}</span></div>)}
            </div>
          </div>
        </div>
      </section>
      <section className="section" style={{ background: 'var(--paper-2)', borderBlock: '1px solid var(--line)' }}>
        <div className="wrap">
          <h2>ما يقوله العملاء</h2>
          <div className="grid g2" style={{ marginTop: 18 }}>
            <div className="quote-card"><Stars /><blockquote style={{ marginTop: 10 }}>«وفّرنا مصاريف جلسة تصوير كاملة في أول شهر.»</blockquote><div className="small muted">متجر أزياء · جدة</div></div>
            <div className="quote-card"><Stars /><blockquote style={{ marginTop: 10 }}>«أهم شيء أن الوجه لا يتغيّر بين الصور. هذا ما جعل الشبكة تبدو احترافية.»</blockquote><div className="small muted">علامة ملابس · دبي</div></div>
          </div>
        </div>
      </section>
    </>
  )
}

export function Faq() {
  return (
    <>
      <PageHead title="الأسئلة الشائعة" sub="كل ما نُسأل عنه قبل الاشتراك، وبعده." crumbs={[{ label: 'الرئيسية', to: '/' }, { label: 'الأسئلة الشائعة' }]} />
      <section className="section">
        <div className="wrap">
          <Accordion items={faqs} />
          <div className="center" style={{ marginTop: 30 }}>
            <p className="muted small">لم تجد سؤالك؟</p>
            <Link to="/help" className="btn btn--ghost" style={{ marginTop: 10 }}>تواصل مع الدعم</Link>
          </div>
        </div>
      </section>
    </>
  )
}

export function Help() {
  const [sent, setSent] = useState(false)
  return (
    <>
      <PageHead
        title="مركز المساعدة"
        sub="نجيب عادة في أقل من يوم عمل. أرسل تفاصيل المشكلة وصورة المنتج إن أمكن."
        crumbs={[{ label: 'الرئيسية', to: '/' }, { label: 'مركز المساعدة' }]}
      />
      <section className="section">
        <div className="wrap split" style={{ alignItems: 'start' }}>
          <div className="grid g2">
            {[
              ['البداية السريعة', 'من صورة المنتج إلى أول إطلالة في أربع خطوات.', '/blog/how-to-prepare-product-photos'],
              ['الجودة والدقة', 'ماذا تفعل إن جاءت الصورة غير دقيقة.', '/faq'],
              ['الحساب والرصيد', 'كيف يُحسب الرصيد وكيف يُرحَّل.', '/faq'],
              ['التكاملات', 'سلة وشوبيفاي وواجهة البرمجة.', '/integrations'],
            ].map(([t, d, to]) => (
              <Link to={to} key={t} className="card">
                <h3 style={{ fontSize: '1rem' }}>{t}</h3>
                <p className="small muted" style={{ marginTop: 6 }}>{d}</p>
                <span className="link-arrow" style={{ marginTop: 12, display: 'inline-block' }}>اقرأ</span>
              </Link>
            ))}
          </div>
          <div className="card">
            <h3>أرسل رسالة للدعم</h3>
            <form style={{ marginTop: 14, display: 'grid', gap: 12 }} onSubmit={(e) => { e.preventDefault(); setSent(true) }}>
              <div className="field"><label htmlFor="h-email">البريد الإلكتروني</label><input id="h-email" className="input" type="email" placeholder="you@store.com" required /></div>
              <div className="field"><label htmlFor="h-topic">الموضوع</label>
                <select id="h-topic" className="select"><option>مشكلة في جودة صورة</option><option>الرصيد والاشتراك</option><option>التكامل مع المتجر</option><option>أخرى</option></select>
              </div>
              <div className="field"><label htmlFor="h-msg">التفاصيل</label><textarea id="h-msg" className="textarea" placeholder="اكتب ما حدث بالتفصيل" required /></div>
              <button className="btn btn--clay" type="submit">إرسال</button>
              <p className={sent ? 'notice' : 'tiny muted'} role="status">{sent ? 'تم تسجيل رسالتك في النسخة التجريبية فقط، ولم تُرسل فعلياً.' : 'هذا النموذج تجريبي ولا يرسل بيانات فعلية.'}</p>
            </form>
          </div>
        </div>
      </section>
    </>
  )
}

export function WhatsNew() {
  return (
    <>
      <PageHead title="ما الجديد" sub="آخر ما أضفناه إلى الاستوديو." crumbs={[{ label: 'الرئيسية', to: '/' }, { label: 'ما الجديد' }]} />
      <section className="section">
        <div className="wrap">
          <div style={{ display: 'grid', gap: 0 }}>
            {whatsNew.map((w) => (
              <div key={w.title} style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: 18, padding: '22px 0', borderTop: '1px solid var(--line)' }}>
                <div className="small muted mono">{w.date}</div>
                <div>
                  <div className="row gap-8"><h3 style={{ fontSize: '1.05rem' }}>{w.title}</h3><span className={`tag ${w.tag === 'جديد' ? 'tag--clay' : 'tag--pine'}`}>{w.tag}</span></div>
                  <p className="small muted" style={{ marginTop: 6 }}>{w.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}

export function Legal({ kind }: { kind: 'privacy' | 'terms' }) {
  const privacy = kind === 'privacy'
  return (
    <>
      <PageHead
        title={privacy ? 'سياسة الخصوصية' : 'شروط الخدمة'}
        sub={privacy ? 'ما نجمعه، وكيف نستخدمه، وكيف تحذفه.' : 'القواعد التي تحكم استخدام استوديو صدارة.'}
        crumbs={[{ label: 'الرئيسية', to: '/' }, { label: privacy ? 'الخصوصية' : 'الشروط' }]}
      />
      <section className="section">
        <div className="wrap prose">
          <p className="small muted">آخر تحديث: 1 ديسمبر 2026 · هذه النسخة من الموقع واجهة تجريبية، والنصوص هنا نموذجية.</p>
          {privacy ? (
            <>
              <h2>ما نجمعه</h2>
              <p>الصور التي ترفعها، وبيانات الحساب (الاسم والبريد)، وسجل استخدام الرصيد. لا نجمع بيانات دفع في هذه النسخة.</p>
              <h2>كيف نستخدم الصور</h2>
              <p>تُستخدم الصور التي ترفعها لإنشاء الإطلالات التي تطلبها فقط. لا نستخدم صورك في تدريب النماذج، ولا نعرضها على متاجر أخرى.</p>
              <h2>مدة الحفظ</h2>
              <p>تُحفظ الصور لمدة تختلف بحسب الباقة (7 أيام، 90 يوماً، أو سنة). يمكنك حذف أي صورة قبل ذلك من المعرض.</p>
              <h2>حذف الحساب</h2>
              <p>حذف الحساب يزيل الصور الأصلية والنتائج خلال 30 يوماً، ولا يمكن التراجع عن الحذف.</p>
              <h2>الأطفال</h2>
              <p>صور الأطفال تُستخدم لملابس الأطفال فقط، وبموافقة ولي الأمر عند رفع أي صورة لطفل.</p>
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
            </>
          )}
        </div>
      </section>
    </>
  )
}

export function NotFound() {
  return (
    <>
      <PageHead title="الصفحة غير موجودة" sub="الرابط الذي فتحته لا يشير إلى صفحة في استوديو صدارة." />
      <section className="section">
        <div className="wrap">
          <div className="row gap-12 wrapflex">
            <Link to="/" className="btn btn--clay">العودة للرئيسية</Link>
            <Link to="/gallery" className="btn btn--ghost">شاهد المعرض</Link>
            <Link to="/pricing" className="btn btn--ghost">الباقات</Link>
          </div>
          <div className="grid g3" style={{ marginTop: 34 }}>
            {posts.slice(0, 3).map((p) => (
              <Link key={p.slug} to={`/blog/${p.slug}`} className="card">
                <div className="card__num">مقال</div>
                <h3 style={{ marginTop: 8, fontSize: '1rem' }}>{p.title}</h3>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
