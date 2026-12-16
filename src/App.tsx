import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { SiteFooter, SiteHeader } from './components'
import { Home, Pricing, Models, Gallery, UseCases, Integrations, About, Faq, Help, WhatsNew, Legal, NotFound } from './pages/marketing'
import { Blog, BlogPost } from './pages/content'
import { Login, Signup } from './pages/auth'
import { Dashboard, Studio, Products, MyGallery, Billing } from './pages/app'

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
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

const m = (el: JSX.Element) => <Marketing>{el}</Marketing>

export default function App() {
  const base = import.meta.env.BASE_URL
  return (
    <BrowserRouter basename={base === '/' ? undefined : base.replace(/\/$/, '')}>
      <ScrollTop />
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
        <Route path="/app" element={<Dashboard />} />
        <Route path="/app/studio" element={<Studio />} />
        <Route path="/app/products" element={<Products />} />
        <Route path="/app/gallery" element={<MyGallery />} />
        <Route path="/app/billing" element={<Billing />} />
        <Route path="*" element={m(<NotFound />)} />
      </Routes>
    </BrowserRouter>
  )
}

function StudioPublic() {
  return <Studio embedded />
}
