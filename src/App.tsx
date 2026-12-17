import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { SiteFooter, SiteHeader } from './components'
import { useCloud } from './cloud'
import { faqs } from './data'
import { Home, Pricing, Models, Gallery, UseCases, Integrations, About, Faq, Help, WhatsNew, Legal, NotFound } from './pages/marketing'
import { Blog, BlogPost } from './pages/content'
import { Login, Signup } from './pages/auth'
import { Dashboard, Studio, Products, MyGallery, Billing, Settings } from './pages/app'

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname])
  return null
}


const SITE = 'https://studio.sadara-ai.com'

const META: Record<string, { title: string; description: string }> = {
  '/': { title: 'استوديو صدارة — تصوير أزياء بالذكاء الاصطناعي لكتالوج متجرك', description: 'صورة منتج واحدة تكفي: صور كتالوج على عارضين مولّدين بالذكاء الاصطناعي، بخلفيات وكادرات جاهزة للنشر. لمتاجر سلة وشوبيفاي.' },
  '/pricing': { title: 'الباقات والأسعار — استوديو صدارة', description: 'باقة مجانية شهرية، ورصيد واضح لكل صورة: 30 رصيداً للصورة القياسية و60 للصورة بدقة 4K. قارن الباقات واختر ما يناسب حجم كتالوجك.' },
  '/models': { title: 'العارضون والعارضات — استوديو صدارة', description: 'عارضون وعارضات مولّدون بالكامل، بهوية ثابتة بين الصور، وأوضاعيات وكادرات جاهزة لمتاجر الأزياء العربية.' },
  '/gallery': { title: 'معرض النتائج — استوديو صدارة', description: 'أمثلة نتائج من تشكيلات حقيقية: منتج مسطّح يتحول إلى صورة كتالوج على عارض، بنفس القصة والنسيج واللون.' },
  '/use-cases': { title: 'حالات الاستخدام — استوديو صدارة', description: 'عبايات وأزياء وأحذية وإكسسوارات: كيف يختصر الاستوديو جلسة التصوير إلى دقائق داخل المتجر.' },
  '/integrations': { title: 'التكاملات: سلة وشوبيفاي — استوديو صدارة', description: 'تطبيق صدارة لمتجر سلة، واستيراد كتالوج كامل من رابط متجر شوبيفاي، مع إرجاع الصور إلى المنتجات.' },
  '/studio': { title: 'كيف يعمل الاستوديو — استوديو صدارة', description: 'من رفع صورة المنتج إلى اختيار العارض والخلفية والكادر، ثم تنزيل الصور جاهزة لصفحة المنتج.' },
  '/about': { title: 'من نحن — استوديو صدارة', description: 'فريق صدارة وسبب بناء استوديو تصوير أزياء عربي يعمل بالذكاء الاصطناعي لمتاجر التجزئة.' },
  '/faq': { title: 'الأسئلة الشائعة — استوديو صدارة', description: 'ما تحتاجه للبدء، حساب الرصيد، ملكية الصور، التكاملات، وماذا يحدث إن جاءت الصورة غير دقيقة.' },
  '/help': { title: 'الدعم والمساعدة — استوديو صدارة', description: 'قنوات التواصل مع فريق صدارة، وأوقات الرد، وما تحتاجه لتسريع حل أي مشكلة.' },
  '/whats-new': { title: 'ما الجديد — استوديو صدارة', description: 'آخر تحديثات الاستوديو: هوية المتجر، استيراد الكتالوج، المانيكان الخفي، وجودة 4K.' },
  '/blog': { title: 'المدونة — استوديو صدارة', description: 'مقالات عملية عن تصوير المنتجات، تجهيز الصور، ورفع معدل التحويل في متاجر الأزياء.' },
  '/privacy': { title: 'سياسة الخصوصية — استوديو صدارة', description: 'كيف نجمع بيانات المتجر والصور ونحفظها ونحذفها في استوديو صدارة.' },
  '/terms': { title: 'شروط الخدمة — استوديو صدارة', description: 'شروط استخدام استوديو صدارة، ملكية الصور المولّدة، والالتزامات بين المتجر والمنصة.' },
}

function setMeta(attr: 'name' | 'property', key: string, value: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', value)
}

const FAQ_LD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.slice(0, 8).map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
}

function SeoFaq() {
  const { pathname } = useLocation()
  useEffect(() => {
    const id = 'sd-faq-ld'
    const existing = document.getElementById(id)
    if (pathname !== '/faq') {
      if (existing) existing.remove()
      return
    }
    if (existing) return
    const el = document.createElement('script')
    el.id = id
    el.type = 'application/ld+json'
    el.textContent = JSON.stringify(FAQ_LD)
    document.head.appendChild(el)
  }, [pathname])
  return null
}

function Seo() {
  const { pathname } = useLocation()
  useEffect(() => {
    const meta = META[pathname]
    const url = SITE + (pathname === '/' ? '/' : pathname)
    if (!meta) {
      document.title = 'استوديو صدارة'
      setMeta('name', 'robots', 'noindex, follow')
      return
    }
    document.title = meta.title
    setMeta('name', 'description', meta.description)
    setMeta('name', 'robots', 'index, follow, max-image-preview:large, max-snippet:-1')
    setMeta('property', 'og:title', meta.title)
    setMeta('property', 'og:description', meta.description)
    setMeta('property', 'og:url', url)
    setMeta('name', 'twitter:title', meta.title)
    setMeta('name', 'twitter:description', meta.description)
    let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null
    if (!link) {
      link = document.createElement('link')
      link.rel = 'canonical'
      document.head.appendChild(link)
    }
    link.href = url
  }, [pathname])
  return null
}

function Marketing({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </>
  )
}

/** Every /app route needs a real Supabase session. No session: straight to the login form. */
function RequireAuth({ children }: { children: React.ReactElement }) {
  const { status } = useCloud()
  // never sit on a skeleton forever: if the session check has not answered in 6s, treat it as signed out
  const [late, setLate] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setLate(true), 6000)
    return () => window.clearTimeout(t)
  }, [])
  const state = status === 'loading' ? (late ? 'out' : 'loading') : status
  if (state === 'loading') {
    return (
      <div className="auth" aria-busy="true">
        <div className="auth__panel">
          <div className="skel" style={{ height: 220, borderRadius: 18 }} />
        </div>
      </div>
    )
  }
  if (state === 'out') return <Navigate to="/login" replace />
  return children
}

const g = (el: JSX.Element) => <RequireAuth>{el}</RequireAuth>

const m = (el: JSX.Element) => <Marketing>{el}</Marketing>

export default function App() {
  const base = import.meta.env.BASE_URL
  return (
    <BrowserRouter basename={base === '/' ? undefined : base.replace(/\/$/, '')}>
      <ScrollTop />
      <Seo />
      <SeoFaq />
      <Routes>
        <Route path="/" element={m(<Home />)} />
        <Route path="/pricing" element={m(<Pricing />)} />
        <Route path="/models" element={m(<Models />)} />
        <Route path="/gallery" element={m(<Gallery />)} />
        <Route path="/use-cases" element={m(<UseCases />)} />
        <Route path="/integrations" element={m(<Integrations />)} />
        <Route path="/studio" element={m(<StudioPublic />)} />
        <Route path="/about" element={m(<About />)} />
        <Route path="/faq" element={m(<Faq />)} />
        <Route path="/help" element={m(<Help />)} />
        <Route path="/whats-new" element={m(<WhatsNew />)} />
        <Route path="/blog" element={m(<Blog />)} />
        <Route path="/blog/:slug" element={m(<BlogPost />)} />
        <Route path="/privacy" element={m(<Legal kind="privacy" />)} />
        <Route path="/terms" element={m(<Legal kind="terms" />)} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/app" element={g(<Dashboard />)} />
        <Route path="/app/studio" element={g(<Studio />)} />
        <Route path="/app/products" element={g(<Products />)} />
        <Route path="/app/gallery" element={g(<MyGallery />)} />
        <Route path="/app/billing" element={g(<Billing />)} />
        <Route path="/app/settings" element={g(<Settings />)} />
        {/* /admin is drawn by public/admin.js; cloud.js reloads into it on in-app navigation. */}
        <Route path="/admin" element={null} />
        <Route path="*" element={m(<NotFound />)} />
      </Routes>
    </BrowserRouter>
  )
}

function StudioPublic() {
  return <Studio embedded />
}
