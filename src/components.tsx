import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'

const productLinks = [
  { to: '/studio', label: 'الاستوديو', desc: 'حوّل صورة منتج إلى إطلالة كاملة' },
  { to: '/models', label: 'العارضون', desc: 'وجوه ثابتة لكل تشكيلة' },
  { to: '/gallery', label: 'المعرض', desc: 'أمثلة من تشكيلات حقيقية' },
  { to: '/use-cases', label: 'حالات الاستخدام', desc: 'عبايات، أزياء، أطفال وأكثر' },
  { to: '/integrations', label: 'التكاملات', desc: 'سلة، شوبيفاي، وواجهة برمجية' },
]

const resourceLinks = [
  { to: '/blog', label: 'المدونة', desc: 'ملاحظات عن التصوير والكتالوج' },
  { to: '/help', label: 'مركز المساعدة', desc: 'أسئلة متكررة ودعم' },
  { to: '/whats-new', label: 'ما الجديد', desc: 'آخر التحديثات' },
  { to: '/about', label: 'من نحن', desc: 'لماذا بنينا صدارة' },
]

export function Brand({ dark = false }: { dark?: boolean }) {
  return (
    <Link to="/" className="brand" style={dark ? { color: 'var(--paper)' } : undefined} aria-label="استوديو صدارة، الصفحة الرئيسية">
      <span className="brand__mark">ص<span>·</span></span>
      <span>
        صدارة
        <small>STUDIO</small>
      </span>
    </Link>
  )
}

function NavMenu({ id, items, title }: { id: string; items: typeof productLinks; title: string }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const timer = useRef<number | null>(null)
  const suppress = useRef(0)
  const loc = useLocation()

  const clear = () => { if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null } }
  const show = () => { clear(); setOpen(true) }
  const hideNow = () => { clear(); suppress.current = Date.now(); setOpen(false) }
  const hideSoon = () => { clear(); timer.current = window.setTimeout(() => setOpen(false), 200) }

  useEffect(() => { hideNow() }, [loc.pathname])
  useEffect(() => () => clear(), [])

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); hideNow(); btn.current?.focus(); return }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const links = Array.from(wrap.current?.querySelectorAll<HTMLAnchorElement>('.nav__sub a') || [])
      if (!links.length) return
      e.preventDefault()
      show()
      window.setTimeout(() => {
        const i = links.indexOf(document.activeElement as HTMLAnchorElement)
        const next = e.key === 'ArrowDown'
          ? links[(i + 1) % links.length]
          : links[(i - 1 + links.length) % links.length]
        ;(i === -1 ? links[0] : next).focus()
      }, 0)
    }
  }

  return (
    <div
      className="nav__item"
      ref={wrap}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') show() }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') hideSoon() }}
      onFocus={() => { if (Date.now() - suppress.current > 350) show() }}
      onBlur={(e) => { if (!wrap.current?.contains(e.relatedTarget as Node)) hideSoon() }}
      onKeyDown={onKey}
    >
      <button
        ref={btn}
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls={'menu-' + id}
        onClick={() => (open ? hideNow() : show())}
      >
        {title} <span style={{ fontSize: '.6rem', opacity: 0.6 }}>▾</span>
      </button>
      {open && (
        <div className="nav__sub" id={'menu-' + id} role="menu">
          {items.map((i) => (
            <Link key={i.to} to={i.to} role="menuitem" tabIndex={-1}>
              <b>{i.label}</b>
              <i>{i.desc}</i>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export function SiteHeader() {
  const [mobile, setMobile] = useState(false)
  const loc = useLocation()

  useEffect(() => { setMobile(false) }, [loc.pathname])

  return (
    <header className="topbar">
      <div className="wrap topbar__inner">
        <Brand />
        <nav className="nav" aria-label="القائمة الرئيسية">
          <NavMenu id="p" items={productLinks} title="المنتجات" />
          <NavMenu id="r" items={resourceLinks} title="الموارد" />
          <NavLink to="/pricing">الباقات</NavLink>
          <NavLink to="/about">من نحن</NavLink>
        </nav>
        <div className="nav__actions">
          <Link to="/login" className="btn btn--ghost btn--sm">تسجيل الدخول</Link>
          <Link to="/signup" className="btn btn--clay btn--sm">ابدأ مجاناً</Link>
          <button className="burger" onClick={() => setMobile(!mobile)} aria-label="القائمة" aria-expanded={mobile}>
            <span /><span /><span />
          </button>
        </div>
      </div>
      <div className={`mobile-menu ${mobile ? 'is-open' : ''}`}>
        {[...productLinks, ...resourceLinks, { to: '/pricing', label: 'الباقات', desc: '' }].map((l) => (
          <Link key={l.to} to={l.to}>{l.label}</Link>
        ))}
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer__grid">
          <div>
            <Brand dark />
            <p className="small" style={{ marginTop: 14, maxWidth: '30ch', color: 'rgba(247,244,239,.65)' }}>
              استوديو تصوير أزياء بالذكاء الاصطناعي. صور كتالوجك على عارضين، بدون يوم تصوير واحد.
            </p>
          </div>
          <div>
            <h4>المنتج</h4>
            {productLinks.map((l) => <div key={l.to}><Link to={l.to}>{l.label}</Link></div>)}
            <div><Link to="/pricing">الأسعار</Link></div>
          </div>
          <div>
            <h4>الموارد</h4>
            {resourceLinks.map((l) => <div key={l.to}><Link to={l.to}>{l.label}</Link></div>)}
          </div>
          <div>
            <h4>الحساب</h4>
            <div><Link to="/login">تسجيل الدخول</Link></div>
            <div><Link to="/signup">إنشاء حساب</Link></div>
            <div><Link to="/app">لوحة التحكم</Link></div>
            <div><Link to="/app/billing">الاشتراك والرصيد</Link></div>
          </div>
          <div>
            <h4>الشركة</h4>
            <div><Link to="/about">من نحن</Link></div>
            <div><Link to="/help">الدعم الفني</Link></div>
            <div><Link to="/privacy">سياسة الخصوصية</Link></div>
            <div><Link to="/terms">شروط الخدمة</Link></div>
          </div>
        </div>
        <div className="footer__bottom">
          <span>© 2026 استوديو صدارة. جميع الحقوق محفوظة.</span>
          <span>صُنع في القاهرة · نسخة تجريبية للعرض</span>
        </div>
      </div>
    </footer>
  )
}

export function PageHead({ title, sub, crumbs }: { title: string; sub?: string; crumbs?: { to?: string; label: string }[] }) {
  return (
    <section className="pagehead">
      <div className="wrap">
        {crumbs && (
          <div className="breadcrumb">
            {crumbs.map((c, i) => (
              <span key={i}>
                {c.to ? <Link to={c.to}>{c.label}</Link> : c.label}
                {i < crumbs.length - 1 && <span style={{ opacity: 0.4, margin: '0 8px' }}>/</span>}
              </span>
            ))}
          </div>
        )}
        <h1>{title}</h1>
        {sub && <p className="lead" style={{ marginTop: 14, maxWidth: '62ch' }}>{sub}</p>}
      </div>
    </section>
  )
}

export function Accordion({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <div className="acc">
      {items.map((it, i) => (
        <div className={`acc__item ${open === i ? 'is-open' : ''}`} key={i}>
          <button className="acc__q" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
            <span>{it.q}</span>
            <i>+</i>
          </button>
          {open === i && <div className="acc__a">{it.a}</div>}
        </div>
      ))}
    </div>
  )
}

const LUCIDE: Record<string, string> = {
  dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
}

function Ico({ name }: { name: string }) {
  return (
    <svg className="sd-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: LUCIDE[name] || '' }} />
  )
}

export function AppShell({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  const nav = [
    { to: '/app', label: 'نظرة عامة', end: true, icon: 'dashboard' },
    { to: '/app/studio', label: 'جلسة جديدة', icon: 'camera' },
    { to: '/app/products', label: 'المنتجات', icon: 'box' },
    { to: '/app/gallery', label: 'صوري', icon: 'image' },
    { to: '/app/billing', label: 'الاشتراك والرصيد', icon: 'wallet' },
  ]
  return (
    <div className="shell">
      <aside className="side">
        <div className="side__brand"><Brand /></div>
        <div className="side__label">مساحة العمل</div>
        {nav.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end as boolean | undefined} className={({ isActive }) => (isActive ? 'is-active' : '')}>
            <Ico name={n.icon} /> {n.label}
          </NavLink>
        ))}
        <div className="side__label">أخرى</div>
        <Link to="/admin" id="sd-owner-link" style={{ display: 'none' }}><Ico name="shield" /> لوحة المالك</Link>
        <Link to="/">← العودة للموقع</Link>
        <div className="side__credits">
          <div className="row between small"><span>الرصيد المتبقي</span><b>840</b></div>
          <div className="meter"><i style={{ width: '70%' }} /></div>
          <div className="tiny muted" style={{ marginTop: 6 }}>من 1200 رصيد شهرياً · باقة Pro</div>
        </div>
      </aside>
      <div>
        <div className="appbar">
          <h1>{title}</h1>
          <div className="row gap-8" style={{ marginInlineStart: 'auto' }}>{actions}</div>
        </div>
        <div className="appmain">{children}</div>
      </div>
    </div>
  )
}

export function Stars() {
  return <span className="stars">★★★★★</span>
}
