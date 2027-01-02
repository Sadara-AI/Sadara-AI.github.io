import { Suspense, lazy, useEffect, useState } from 'react'
import { BrowserRouter, Navigate as RouterNavigate, Route, Routes, useLocation } from 'react-router-dom'
import { DocLang, Navigate, langOf, stripLang, useT, withLang } from './i18n'
import { faqsEn, postsEn } from './en'
import { SiteFooter, SiteHeader } from './components'
import { useCloud, WorkspaceAccount } from './cloud'
import { faqs, posts } from './data'
import { Home, Pricing, Models, Gallery, UseCases, Integrations, About, Faq, Help, WhatsNew, Legal, NotFound } from './pages/marketing'
import { useReveal } from './reveal'

// the app, sign-in pages and blog load only when someone opens them, so the landing page ships less code
const appPage = <K extends 'Dashboard' | 'Studio' | 'Products' | 'MyGallery' | 'Billing' | 'Settings' | 'Identity'>(k: K) =>
  lazy(() => import('./pages/app').then((mod) => ({ default: mod[k] as React.ComponentType<any> })))
const Dashboard = appPage('Dashboard')
const Studio = appPage('Studio')
const Products = appPage('Products')
const MyGallery = appPage('MyGallery')
const Billing = appPage('Billing')
const Settings = appPage('Settings')
const Identity = appPage('Identity')
const Login = lazy(() => import('./pages/auth').then((mod) => ({ default: mod.Login })))
const Signup = lazy(() => import('./pages/auth').then((mod) => ({ default: mod.Signup })))
const Forgot = lazy(() => import('./pages/auth').then((mod) => ({ default: mod.Forgot })))
const Blog = lazy(() => import('./pages/content').then((mod) => ({ default: mod.Blog })))
const BlogPost = lazy(() => import('./pages/content').then((mod) => ({ default: mod.BlogPost })))

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname])
  return null
}


// Which post brought this visitor: ?src= on any page is kept on the device, so sign-up can record it even when the
// visitor lands on the home page and creates the account a page later. It is the only way to tell the posts apart.
export const SRC_KEY = 'sadara.src'

function Source() {
  const { search } = useLocation()
  useEffect(() => {
    const src = new URLSearchParams(search).get('src')
    if (!src) return
    try { localStorage.setItem(SRC_KEY, src.slice(0, 40)) } catch (e) {}
  }, [search])
  return null
}

const SITE = 'https://studio.sadara-ai.com'

const META: Record<string, { title: string; description: string }> = {
  '/': { title: 'استوديو صدارة — تصوير أزياء بالذكاء الاصطناعي لكتالوج متجرك', description: 'صورة منتج واحدة تكفي: صور كتالوج على عارضين مولّدين بالذكاء الاصطناعي، بخلفيات وكادرات جاهزة للنشر. لمتاجر سلة وشوبيفاي.' },
  '/pricing': { title: 'الباقات والأسعار — استوديو صدارة', description: 'رصيد مجاني عند التسجيل، ورصيد واضح لكل صورة: 30 رصيداً بجودة HD، و40 بدقة 2K، و90 بدقة 4K. قارن الباقات واختر ما يناسب حجم كتالوجك.' },
  '/models': { title: 'العارضون والعارضات — استوديو صدارة', description: 'عارضون وعارضات مولّدون بالكامل، بهوية ثابتة بين الصور، وأوضاعيات وكادرات جاهزة لمتاجر الأزياء العربية.' },
  '/gallery': { title: 'معرض النتائج — استوديو صدارة', description: 'أمثلة نتائج من تشكيلات حقيقية: منتج مسطّح يتحول إلى صورة كتالوج على عارض، بنفس القصة والنسيج واللون.' },
  '/use-cases': { title: 'حالات الاستخدام — استوديو صدارة', description: 'عبايات وأزياء وأحذية وإكسسوارات: كيف يختصر الاستوديو جلسة التصوير إلى دقائق داخل المتجر.' },
  '/integrations': { title: 'التكاملات: شوبيفاي، وسلة قريباً — استوديو صدارة', description: 'اجلب منتجاتك وصورها من رابط متجرك على شوبيفاي واختر ما تريد تصويره. الربط مع سلة قريباً.' },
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

const META_EN: Record<string, { title: string; description: string }> = {
  '/': { title: 'Sadara Studio — AI fashion photography for your store catalog', description: 'One product photo is enough: catalog images on AI-generated models, with ready backgrounds and framing. For Salla and Shopify stores.' },
  '/pricing': { title: 'Plans and pricing — Sadara Studio', description: 'Free credits when you sign up and clear credits per image: 30 for HD, 40 for 2K and 90 for 4K. Compare plans and pick the one that fits your catalog.' },
  '/models': { title: 'Models — Sadara Studio', description: 'Fully generated male and female models with a consistent identity across images, plus ready poses and framing for Arab fashion stores.' },
  '/gallery': { title: 'Results gallery — Sadara Studio', description: 'Examples from real collections: a flat product photo turned into a catalog image on a model, with the same cut, fabric and color.' },
  '/use-cases': { title: 'Use cases — Sadara Studio', description: 'Abayas, fashion, shoes and accessories: how the studio turns a photo shoot into minutes inside your store.' },
  '/integrations': { title: 'Integrations: Shopify, and Salla soon — Sadara Studio', description: 'Bring in your products and their photos from your Shopify store link and pick what to shoot. The Salla connection is coming soon.' },
  '/studio': { title: 'How the studio works — Sadara Studio', description: 'Upload a product photo, choose the model, background and framing, then download images ready for your product page.' },
  '/about': { title: 'About us — Sadara Studio', description: 'The Sadara team and why we built an AI fashion photography studio for Arab retail stores.' },
  '/faq': { title: 'FAQ — Sadara Studio', description: 'What you need to start, how credits work, who owns the images, integrations, and what happens if an image is not accurate.' },
  '/help': { title: 'Help and support — Sadara Studio', description: 'How to reach the Sadara team, response times, and what to send so we can solve any issue faster.' },
  '/whats-new': { title: "What's new — Sadara Studio", description: 'The latest studio updates: store identity, catalog import, invisible mannequin and 4K quality.' },
  '/blog': { title: 'Blog — Sadara Studio', description: 'Practical articles on product photography, preparing images and raising conversion in fashion stores.' },
  '/privacy': { title: 'Privacy policy — Sadara Studio', description: 'How Sadara Studio collects, stores and deletes store data and images.' },
  '/terms': { title: 'Terms of service — Sadara Studio', description: 'Terms of use for Sadara Studio, ownership of generated images, and the obligations between the store and the platform.' },
}

const faqLd = (list: typeof faqs) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: list.slice(0, 8).map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
})

function SeoFaq() {
  const { pathname } = useLocation()
  useEffect(() => {
    const id = 'sd-faq-ld'
    const existing = document.getElementById(id)
    if (existing) existing.remove()
    if (pagePath(stripLang(pathname)) !== '/faq') return
    const en = langOf(pathname) === 'en' && faqsEn.length === faqs.length
    const el = document.createElement('script')
    el.id = id
    el.type = 'application/ld+json'
    el.textContent = JSON.stringify(faqLd(en ? faqsEn : faqs))
    document.head.appendChild(el)
  }, [pathname])
  return null
}

/** A route without its trailing slash: Cloudflare Pages answers /pricing with a redirect to /pricing/, and META is
 * keyed without the slash, so the lookup must not depend on it (it once marked every page but the home noindex). */
const pagePath = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') || '/' : p)
/** The page's public address, written the way scripts/postbuild.mjs writes it (with a trailing slash). */
const fullUrl = (p: string) => SITE + (p === '/' ? '/' : pagePath(p) + '/')

/** A blog post's title and description (its excerpt), so a post is indexed like any other page. */
function postMeta(bare: string, lang: string) {
  const slug = /^\/blog\/([^/]+)$/.exec(bare)?.[1]
  const post = slug ? (lang === 'en' ? postsEn : posts).find((p) => p.slug === slug) : undefined
  return post ? { title: `${post.title} — ${lang === 'en' ? 'Sadara Studio' : 'استوديو صدارة'}`, description: post.excerpt } : undefined
}

function Seo() {
  const { pathname } = useLocation()
  useEffect(() => {
    const lang = langOf(pathname)
    const bare = pagePath(stripLang(pathname))
    const meta = (lang === 'en' ? META_EN : META)[bare] ?? postMeta(bare, lang)
    const url = fullUrl(pagePath(pathname))
    // each page names its translation, so search engines show the right language
    for (const [hl, path] of [['ar', withLang(bare, 'ar')], ['en', withLang(bare, 'en')], ['x-default', withLang(bare, 'ar')]] as const) {
      let alt = document.head.querySelector(`link[rel="alternate"][hreflang="${hl}"]`) as HTMLLinkElement | null
      if (!alt) {
        alt = document.createElement('link')
        alt.rel = 'alternate'
        alt.hreflang = hl
        document.head.appendChild(alt)
      }
      alt.href = fullUrl(path)
    }
    setMeta('property', 'og:locale', lang === 'en' ? 'en_US' : 'ar_SA')
    if (!meta) {
      document.title = lang === 'en' ? 'Sadara Studio' : 'استوديو صدارة'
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
  useReveal()
  const t = useT()
  return (
    <>
      <a href="#main-content" className="skip-link">{t('تخطي إلى المحتوى', 'Skip to content')}</a>
      <SiteHeader />
      <main id="main-content" tabIndex={-1}>{children}</main>
      <SiteFooter />
    </>
  )
}

/** Every /app route needs a real Supabase session. No session: straight to the login form. */
function RequireAuth({ children }: { children: React.ReactElement }) {
  const account = useCloud()
  const { status } = account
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
  return <WorkspaceAccount.Provider key={account.user?.id} value={account}>{children}</WorkspaceAccount.Provider>
}

const g = (el: JSX.Element) => <RequireAuth>{el}</RequireAuth>

const m = (el: JSX.Element) => <Marketing>{el}</Marketing>

export default function App() {
  const base = import.meta.env.BASE_URL
  return (
    <BrowserRouter basename={base === '/' ? undefined : base.replace(/\/$/, '')}>
      <AppRoutes />
    </BrowserRouter>
  )
}

/** Every route, without the router: the browser wraps it in BrowserRouter, and the build-time
 * pre-render (src/entry-server.tsx) in StaticRouter, so both draw the same pages. */
export function AppRoutes() {
  return (
    <>
      <ScrollTop />
      <Source />
      <Seo />
      <SeoFaq />
      <DocLang />
      <Suspense fallback={<div className="page-wait" aria-busy="true" />}>
      <Routes>
        {['', '/en'].flatMap((pre) => [
          <Route key={pre + '/'} path={pre || '/'} element={m(<Home />)} />,
          <Route key={pre + 'pricing'} path={pre + '/pricing'} element={m(<Pricing />)} />,
          <Route key={pre + 'models'} path={pre + '/models'} element={m(<Models />)} />,
          <Route key={pre + 'gallery'} path={pre + '/gallery'} element={m(<Gallery />)} />,
          <Route key={pre + 'use-cases'} path={pre + '/use-cases'} element={m(<UseCases />)} />,
          <Route key={pre + 'integrations'} path={pre + '/integrations'} element={m(<Integrations />)} />,
          <Route key={pre + 'studio'} path={pre + '/studio'} element={m(<StudioPublic />)} />,
          <Route key={pre + 'about'} path={pre + '/about'} element={m(<About />)} />,
          <Route key={pre + 'faq'} path={pre + '/faq'} element={m(<Faq />)} />,
          <Route key={pre + 'help'} path={pre + '/help'} element={m(<Help />)} />,
          <Route key={pre + 'whats-new'} path={pre + '/whats-new'} element={m(<WhatsNew />)} />,
          <Route key={pre + 'blog'} path={pre + '/blog'} element={m(<Blog />)} />,
          <Route key={pre + 'post'} path={pre + '/blog/:slug'} element={m(<BlogPost />)} />,
          <Route key={pre + 'privacy'} path={pre + '/privacy'} element={m(<Legal kind="privacy" />)} />,
          <Route key={pre + 'terms'} path={pre + '/terms'} element={m(<Legal kind="terms" />)} />,
          <Route key={pre + 'login'} path={pre + '/login'} element={<Login />} />,
          <Route key={pre + 'signup'} path={pre + '/signup'} element={<Signup />} />,
          <Route key={pre + 'forgot'} path={pre + '/forgot'} element={<Forgot />} />,
          <Route key={pre + 'app'} path={pre + '/app'} element={g(<Dashboard />)} />,
          <Route key={pre + 'app/studio'} path={pre + '/app/studio'} element={g(<Studio />)} />,
          <Route key={pre + 'app/products'} path={pre + '/app/products'} element={g(<Products />)} />,
          <Route key={pre + 'app/gallery'} path={pre + '/app/gallery'} element={g(<MyGallery />)} />,
          <Route key={pre + 'app/billing'} path={pre + '/app/billing'} element={g(<Billing />)} />,
          <Route key={pre + 'app/identity'} path={pre + '/app/identity'} element={g(<Identity />)} />,
          <Route key={pre + 'app/settings'} path={pre + '/app/settings'} element={g(<Settings />)} />,
        ])}
        {/* /admin is drawn by public/admin.js; cloud.js reloads into it on in-app navigation. It stays Arabic. */}
        <Route path="/admin" element={null} />
        <Route path="/en/admin" element={<RouterNavigate to="/admin" replace />} />
        <Route path="*" element={m(<NotFound />)} />
      </Routes>
      </Suspense>
    </>
  )
}

function StudioPublic() {
  return <Studio embedded />
}
