import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { L, LangSwitch, Link, NavLink, localPath, tNow, useT, type Bi } from './i18n'
import { jobBadgeStore, jobBusyStore, healThumbnails, planInfo, reapStalledJobs, usePlans, useAccount, useCloud, type Job } from './cloud'

/** The one public contact address (forwarded to the team inbox by Cloudflare Email Routing). */
export const CONTACT_EMAIL = 'support@sadara-ai.com'

const LUCIDE: Record<string, string> = {
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  chevronsLR: '<path d="m9 7-5 5 5 5"/><path d="m15 7 5 5-5 5"/>',
  languages: '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  menu: '<path d="M4 12h16"/><path d="M4 6h16"/><path d="M4 18h16"/>',
  palette: '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
  bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
  shirt: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>',
  plusSquare: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 12h8"/><path d="M12 8v8"/>',
  download: '<path d="M12 13v8l-4-4"/><path d="m12 21 4-4"/><path d="M4.393 15.269A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.436 8.284"/>',
  aperture: '<circle cx="12" cy="12" r="10"/><path d="m14.31 8 5.74 9.94"/><path d="M9.69 8h11.48"/><path d="m7.38 12 5.74-9.94"/><path d="M9.69 16 3.95 6.06"/><path d="M14.31 16H2.83"/><path d="m16.62 12-5.74 9.94"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  plug: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  logout: '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
  store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/>',
  list: '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
  grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
}

// icons that point the reading direction: drawn for Arabic, mirrored on English (ltr) pages
const DIRECTIONAL = new Set(['arrowLeft'])

export function Ico({ name, className }: { name: string; className?: string }) {
  return (
    <svg className={'sd-ico' + (DIRECTIONAL.has(name) ? ' sd-ico--dir' : '') + (className ? ' ' + className : '')} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: LUCIDE[name] || '' }} />
  )
}


const productLinks = [
  { to: '/studio', label: L('الاستوديو', 'Studio'), desc: L('حوّل صورة منتج إلى إطلالة كاملة', 'Turn a product photo into a full look'), icon: 'camera' },
  { to: '/models', label: L('العارضون', 'Models'), desc: L('وجوه ثابتة لكل تشكيلة', 'Consistent faces for every collection'), icon: 'users' },
  { to: '/gallery', label: L('المعرض', 'Gallery'), desc: L('أمثلة من تشكيلات حقيقية', 'Examples from real collections'), icon: 'image' },
  { to: '/use-cases', label: L('حالات الاستخدام', 'Use cases'), desc: L('عبايات، أزياء، أطفال وأكثر', 'Abayas, fashion, kids and more'), icon: 'layers' },
  { to: '/integrations', label: L('التكاملات', 'Integrations'), desc: L('سلة، شوبيفاي، وواجهة برمجية', 'Salla, Shopify and an API'), icon: 'plug' },
]

const resourceLinks = [
  { to: '/blog', label: L('المدونة', 'Blog'), desc: L('ملاحظات عن التصوير والكتالوج', 'Notes on photography and catalogs'), icon: 'book' },
  { to: '/help', label: L('مركز المساعدة', 'Help center'), desc: L('أسئلة متكررة ودعم', 'FAQ and support'), icon: 'help' },
  { to: '/whats-new', label: L('ما الجديد', "What's new"), desc: L('آخر التحديثات', 'Latest updates'), icon: 'sparkles' },
  { to: '/about', label: L('من نحن', 'About us'), desc: L('لماذا بنينا صدارة', 'Why we built Sadara'), icon: 'info' },
]
type NavItem = { to: string; label: Bi; desc: Bi; icon: string }

export function Brand({ dark = false }: { dark?: boolean }) {
  const t = useT()
  return (
    <Link to="/" className="brand" style={dark ? { color: 'var(--paper)' } : undefined} aria-label={t('استوديو صدارة، الصفحة الرئيسية', 'Sadara Studio, home page')}>
      <span className="brand__mark" aria-hidden="true">
        {/* the logo: a model framed in a camera viewfinder */}
        <svg viewBox="0 0 32 32"><path className="brand__frame" d="M8 12V9.2C8 8.5 8.5 8 9.2 8H12M20 8h2.8c.7 0 1.2.5 1.2 1.2V12M24 20v2.8c0 .7-.5 1.2-1.2 1.2H20M12 24H9.2C8.5 24 8 23.5 8 22.8V20" /><circle className="brand__fig" cx="16" cy="12.3" r="2.2" /><path className="brand__fig" d="M13.7 15.4h4.6l2.5 6.2h-9.6z" /></svg>
      </span>
      <span>
        {t('صدارة', 'Sadara')}
        <small>STUDIO</small>
      </span>
    </Link>
  )
}

function NavMenu({ id, items, title }: { id: string; items: NavItem[]; title: string }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const timer = useRef<number | null>(null)
  const suppress = useRef(0)
  const openedAt = useRef(0)
  const loc = useLocation()

  const clear = () => { if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null } }
  const show = () => { clear(); if (!open) openedAt.current = Date.now(); setOpen(true) }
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
        onClick={() => {
          // Hover or focus usually opens the menu a moment before the click lands;
          // that click should not close it again.
          if (open && Date.now() - openedAt.current > 400) hideNow()
          else show()
        }}
      >
        {title} <Ico name="chevronDown" className="nav__chev" />
      </button>
      {open && (
        <div className="nav__sub" id={'menu-' + id} role="menu">
          {items.map((i) => (
            <Link key={i.to} to={i.to} role="menuitem" tabIndex={-1}>
              <span className="nav__ico"><Ico name={i.icon} /></span>
              <b>{t(i.label)}</b>
              <i>{t(i.desc)}</i>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export function SiteHeader() {
  const t = useT()
  const [mobile, setMobile] = useState(false)
  const loc = useLocation()

  useEffect(() => { setMobile(false) }, [loc.pathname])

  return (
    <header className="topbar">
      <div className="wrap topbar__inner">
        <Brand />
        <nav className="nav" aria-label={t('القائمة الرئيسية', 'Main menu')}>
          <NavMenu id="p" items={productLinks} title={t('المنتجات', 'Product')} />
          <NavMenu id="r" items={resourceLinks} title={t('الموارد', 'Resources')} />
          <NavLink to="/pricing">{t('الباقات', 'Pricing')}</NavLink>
          <NavLink to="/about">{t('من نحن', 'About')}</NavLink>
          <LangSwitch className="nav__lang"><Ico name="languages" /></LangSwitch>
        </nav>
        <div className="nav__actions">
          <Link to="/login" className="btn btn--ghost btn--sm">{t('تسجيل الدخول', 'Sign in')}</Link>
          <Link to="/signup" className="btn btn--clay btn--sm"><Ico name="sparkles" />{t('ابدأ مجاناً', 'Start free')}</Link>
          <button className="burger" onClick={() => setMobile(!mobile)} aria-label={t('القائمة', 'Menu')} aria-expanded={mobile}>
            <span /><span /><span />
          </button>
        </div>
      </div>
      <div className={`mobile-menu ${mobile ? 'is-open' : ''}`}>
        {[...productLinks, ...resourceLinks, { to: '/pricing', label: L('الباقات', 'Pricing') }].map((l) => (
          <Link key={l.to} to={l.to}>{t(l.label)}</Link>
        ))}
        {/* the header's sign-in button is hidden on phones, so the menu carries it for returning users */}
        <Link to="/login">{t('تسجيل الدخول', 'Sign in')}</Link>
        <LangSwitch className="mobile-menu__lang"><Ico name="languages" /></LangSwitch>
      </div>
    </header>
  )
}

export function SiteFooter() {
  const t = useT()
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer__grid">
          <div>
            <Brand dark />
            <p className="small" style={{ marginTop: 14, maxWidth: '30ch', color: 'rgba(247,244,239,.65)' }}>
              {t('استوديو تصوير أزياء بالذكاء الاصطناعي. صور كتالوجك على عارضين، بدون يوم تصوير واحد.', 'An AI fashion photography studio. Your catalog on models, without a single shoot day.')}
            </p>
          </div>
          <div>
            <h4>{t('المنتج', 'Product')}</h4>
            {productLinks.map((l) => <div key={l.to}><Link to={l.to}>{t(l.label)}</Link></div>)}
            <div><Link to="/pricing">{t('الأسعار', 'Pricing')}</Link></div>
          </div>
          <div>
            <h4>{t('الموارد', 'Resources')}</h4>
            {resourceLinks.map((l) => <div key={l.to}><Link to={l.to}>{t(l.label)}</Link></div>)}
          </div>
          <div>
            <h4>{t('الحساب', 'Account')}</h4>
            <div><Link to="/login">{t('تسجيل الدخول', 'Sign in')}</Link></div>
            <div><Link to="/signup">{t('ابدأ مجاناً', 'Start free')}</Link></div>
            <div><Link to="/app">{t('لوحة التحكم', 'Dashboard')}</Link></div>
            <div><Link to="/app/billing">{t('الاشتراك والرصيد', 'Plan & credits')}</Link></div>
          </div>
          <div>
            <h4>{t('الشركة', 'Company')}</h4>
            <div><Link to="/about">{t('من نحن', 'About us')}</Link></div>
            <div><Link to="/help">{t('الدعم الفني', 'Support')}</Link></div>
            <div><Link to="/privacy">{t('سياسة الخصوصية', 'Privacy policy')}</Link></div>
            <div><Link to="/terms">{t('شروط الخدمة', 'Terms of service')}</Link></div>
            <div><a href={`mailto:${CONTACT_EMAIL}`} className="footer__mail" dir="ltr"><Ico name="mail" />{CONTACT_EMAIL}</a></div>
            <div><LangSwitch className="footer__lang"><Ico name="languages" /></LangSwitch></div>
          </div>
        </div>
        <div className="footer__bottom">
          <span>{t('© 2026 استوديو صدارة. جميع الحقوق محفوظة.', '© 2026 Sadara Studio. All rights reserved.')}</span>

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
            <i><Ico name="plus" /></i>
          </button>
          {open === i && <div className="acc__a">{it.a}</div>}
        </div>
      ))}
    </div>
  )
}

type CloudClient = {
  auth: {
    getSession: () => Promise<{ data: { session: { user: { id: string; email?: string } } | null } }>
    signOut: () => Promise<unknown>
  }
  from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => { maybeSingle: () => Promise<{ data: { full_name?: string } | null }> } } }
}
type Cloud = { sb: () => CloudClient | null; ready: (cb: () => void) => void }
const cloud = () => (window as unknown as { SadaraCloud?: Cloud }).SadaraCloud

function initials(s: string) {
  const t = s.trim()
  if (!t) return tNow('؟', '?')
  const words = t.split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w))
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase()
  if (words.length === 1 && !t.includes('@')) return words[0].slice(0, 2).toUpperCase()
  return t.split('@')[0].slice(0, 2).toUpperCase()
}

const SEEN_KEY = 'sadara.notesSeen'

function sinceShort(iso: string) {
  if (!iso) return ''
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  // Arabic counts agree with the number: 1 دقيقة, 2 دقيقتين, 3-10 دقائق, 11+ دقيقة (the same for hours and days)
  const ar = (n: number, one: string, two: string, few: string, many: string) =>
    n === 1 ? `قبل ${one}` : n === 2 ? `قبل ${two}` : n <= 10 ? `قبل ${n} ${few}` : `قبل ${n} ${many}`
  if (m < 1) return tNow('الآن', 'just now')
  if (m < 60) return tNow(ar(m, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة'), `${m} min ago`)
  const h = Math.round(m / 60)
  if (h < 24) return tNow(ar(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة'), h === 1 ? '1 hour ago' : `${h} hours ago`)
  const d = Math.round(h / 24)
  return tNow(ar(d, 'يوم', 'يومين', 'أيام', 'يوماً'), d === 1 ? '1 day ago' : `${d} days ago`)
}

/** newCount: unseen images in the row, so the bell's number counts images like the «صوري» badge does */
type Note = { id: string; icon: string; to: string; title: string; sub: string; when: string; isNew: boolean; newCount: number }

/* ---------- one shoot is one session: the bell and the toast speak per shoot, not per image ---------- */
type FinJob = { id: string; status: string; session_id?: string | null; pose?: string | null; quality?: string | null; seen?: boolean; created_at?: string; stage_at?: string }
/** Finished jobs grouped by their shoot (session), in first-seen order; a job without a session stands alone. */
function byShoot<T extends { id: string; session_id?: string | null }>(rows: T[]): T[][] {
  const m = new Map<string, T[]>()
  rows.forEach((j) => { const k = j.session_id || `job:${j.id}`; const g = m.get(k); if (g) g.push(j); else m.set(k, [j]) })
  return [...m.values()]
}
/** Count + «إطلالة» with the right Arabic number form (1, 2, 3-10, 11+), or the English plural. */
function looksN(n: number) {
  return tNow(n === 1 ? 'إطلالة واحدة' : n === 2 ? 'إطلالتان' : n <= 10 ? `${n} إطلالات` : `${n} إطلالة`, n === 1 ? '1 look' : `${n} looks`)
}
/** Count + «صورة» with the right Arabic number form, or the English plural. */
function imagesN(n: number) {
  return tNow(n === 1 ? 'صورة واحدة' : n === 2 ? 'صورتان' : n <= 10 ? `${n} صور` : `${n} صورة`, n === 1 ? '1 image' : `${n} images`)
}
/** The toast line for what just finished: done and failed images, across the shoots that settled. */
function shootToast(done: number, failed: number, shoots: number): { msg: string; tone: 'ok' | 'warn' | 'err' } {
  if (!failed) {
    if (done === 1) return { msg: tNow('اكتملت صورة جديدة في صوري.', 'A new image is ready in My images.'), tone: 'ok' }
    return shoots === 1
      ? { msg: tNow(`اكتملت جلسة التصوير: ${looksN(done)} في صوري.`, `Your photo session is ready: ${looksN(done)} in My images.`), tone: 'ok' }
      : { msg: tNow(`اكتملت ${looksN(done)} في صوري.`, `${looksN(done)} are ready in My images.`), tone: 'ok' }
  }
  if (done) {
    return { msg: tNow(`اكتملت ${looksN(done)} في صوري، وتعذّر إنشاء ${imagesN(failed)} دون خصم رصيدها.`,
      `${looksN(done)} ready in My images. ${imagesN(failed)} could not be created and were not charged.`), tone: 'warn' }
  }
  return failed === 1
    ? { msg: tNow('تعذّر إنشاء صورة، ولم يُخصم رصيد. أعد المحاولة من صوري.', 'An image could not be created, and no credits were used. Try again from My images.'), tone: 'err' }
    : { msg: tNow(`تعذّر إنشاء ${imagesN(failed)}، ولم يُخصم رصيدها. أعد المحاولة من صوري.`, `${imagesN(failed)} could not be created, and no credits were used. Try again from My images.`), tone: 'err' }
}
/** One bell row per shoot: a single image keeps its pose line; a shoot says how many looks and failures it has. */
function shootNote(g: FinJob[], t: (ar: string, en?: string) => string): Note {
  const done = g.filter((j) => j.status === 'done')
  const failed = g.length - done.length
  const first = g[0]
  const q = first.quality || ''
  let title: string
  let sub: string
  if (g.length === 1) {
    title = failed ? t('تعذّر توليد صورة', 'An image could not be created') : t('اكتملت صورة جديدة في صوري', 'A new image is ready in My images')
    sub = failed
      ? t('لم تكتمل الصورة، ولم يُخصم رصيد.', 'The image was not finished, and no credits were used.')
      : `${first.pose ? t(first.pose) : t('إطلالة', 'Look')} · ${q}`.replace(/ · $/, '')
  } else if (!done.length) {
    title = t('تعذّر إنشاء صور الجلسة', 'A photo session could not be created')
    sub = t(`لم تكتمل ${imagesN(failed)}، ولم يُخصم رصيدها.`, `${imagesN(failed)} were not finished, and no credits were used.`)
  } else {
    title = t('اكتملت جلسة تصوير', 'A photo session is ready')
    sub = failed
      ? t(`${looksN(done.length)}، وتعذّرت ${imagesN(failed)} دون خصم رصيدها`, `${looksN(done.length)}; ${imagesN(failed)} failed and were not charged`)
      : `${looksN(done.length)} · ${q}`.replace(/ · $/, '')
  }
  return {
    id: first.session_id || first.id,
    icon: done.length ? 'image' : 'info',
    to: first.session_id ? `/app/gallery?session=${first.session_id}` : '/app/gallery',
    title,
    sub,
    // rows come newest first, so the first job of a group is the shoot's latest finish
    when: sinceShort(String(first.created_at || first.stage_at || '')),
    isNew: g.some((j) => !j.seen),
    newCount: g.filter((j) => !j.seen).length,
  }
}

/** Notification bell in the app header: real studio events, unread until the list is opened. */
function Notifications() {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Note[]>([])
  const [leaving, setLeaving] = useState<string[]>([])
  const [clearing, setClearing] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const loc = useLocation()
  const cl = useCloud()
  // one row per shoot, but the number counts new images: a 3-pose shoot shows 3, the same as the «صوري» badge
  const unread = items.reduce((n, x) => n + x.newCount, 0)

  useEffect(() => { setOpen(false) }, [loc.pathname])

  const load = useCallback(async () => {
    if (cl.status !== 'in' || !cl.sb) { setItems([]); return }
    const r = await cl.sb.from('jobs')
      .select('id,status,error,pose,quality,seen,created_at,stage_at,session_id')
      .eq('user_id', cl.user!.id)
      .in('status', ['done', 'failed'])
      .eq('cleared', false)
      .order('created_at', { ascending: false })
      .limit(80)
    // one row per shoot (session): the technical reason stays in the jobs table for the admin, the store owner
    // gets plain words. 80 jobs keep the last shoots whole; the list shows the latest 20 of them.
    const rows = (r.data || []) as Job[]
    setItems(byShoot(rows).slice(0, 20).map((g) => shootNote(g, t)))
  }, [cl, t])

  useEffect(() => { void load() }, [load])
  // the shell polls finished jobs every 20s and «صوري» marks them seen: either change reloads the list,
  // so the bell count always matches the «صوري» badge without reopening the page
  useEffect(() => jobBadgeStore.sub(() => { void load() }), [load])

  const toggle = async () => {
    const next = !open
    setOpen(next)
    if (next) {
      await load()
      if (cl.sb) {
        // opening the list is what marks it read: the count and the badge clear together
        setItems((xs) => xs.map((x) => ({ ...x, isNew: false, newCount: 0 })))
        // wait for the server before clearing the badge: the badge change reloads this list from the table
        await cl.sb.rpc('mark_jobs_seen')
        jobBadgeStore.set(0)
      }
    }
  }

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const clearAll = async () => {
    if (clearing || items.length === 0) return
    setClearing(true)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!reduce) {
      for (const n of items) {
        setLeaving((l) => [...l, n.id])
        await new Promise((x) => window.setTimeout(x, 90))
      }
      await new Promise((x) => window.setTimeout(x, 220))
    }
    setItems([])
    setLeaving([])
    setClearing(false)
    if (cl.sb) {
      await cl.sb.rpc('clear_my_notifications')
      jobBadgeStore.set(0)
    }
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) return
    const items2 = Array.from(wrap.current?.querySelectorAll<HTMLElement>('.nt__item') || [])
    const i = items2.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') { setOpen(false); btn.current?.focus() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); items2[(i + 1) % items2.length]?.focus() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items2[(i - 1 + items2.length) % items2.length]?.focus() }
  }

  return (
    <div className="um nt" ref={wrap} onKeyDown={onKey}>
      <button
        ref={btn}
        className="nt__btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="nt-list"
        aria-label={unread ? t(`الإشعارات، ${unread} غير مقروءة`, `Notifications, ${unread} unread`) : t('الإشعارات', 'Notifications')}
        onClick={toggle}
      >
        <Ico name="bell" />
        {unread > 0 && <b className="nt__count">{unread}</b>}
      </button>
      {open && (
        <div className="um__menu nt__menu" id="nt-list" role="menu">
          <div className="nt__head">
            <b>{t('الإشعارات', 'Notifications')}</b>
            {items.length > 0
              ? <button type="button" className="nt__mark" disabled={clearing} onClick={clearAll}><Ico name="x" />{t('مسح الكل', 'Clear all')}</button>
              : <span className="nt__all">{t('لا جديد', 'Nothing new')}</span>}
          </div>
          {items.length === 0 && (
            <div className="nt__empty">
              <Ico name="bell" />
              <b>{t('لا إشعارات بعد', 'No notifications yet')}</b>
              <small>{t('ستجد هنا كل صورة تنتهي أو تفشل في الاستوديو.', 'Every image that finishes or fails in the studio shows up here.')}</small>
            </div>
          )}
          {items.map((n) => (
            <Link key={n.id} role="menuitem" to={n.to} className={`nt__item${n.isNew ? ' is-new' : ''}${leaving.includes(n.id) ? ' is-leaving' : ''}`} onClick={() => setOpen(false)}>
              <span className="nt__ico"><Ico name={n.icon} /></span>
              <span className="nt__txt"><b>{n.title}</b><small>{n.sub}</small><i>{n.when}</i></span>
              {n.isNew && <span className="nt__new" aria-label={t('جديد', 'New')} />}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

/** Account dropdown in the app header: who is signed in, quick links, and sign-out. */
function UserMenu({ admin }: { admin: boolean }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const { sb, user } = useCloud()
  const [name, setName] = useState('')
  const email = user?.email || ''
  const uid = user?.id
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const loc = useLocation()

  useEffect(() => { setOpen(false) }, [loc.pathname])

  useEffect(() => {
    if (!sb || !uid) return
    let alive = true
    sb.from('profiles').select('full_name').eq('id', uid).maybeSingle().then((r: { data?: { full_name?: string } | null }) => {
      if (alive) setName(r.data?.full_name || '')
    })
    return () => { alive = false }
  }, [sb, uid])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onDown)
    window.setTimeout(() => wrap.current?.querySelector<HTMLElement>('.um__item')?.focus(), 0)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) return
    const items = Array.from(wrap.current?.querySelectorAll<HTMLElement>('.um__item') || [])
    const i = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') { setOpen(false); btn.current?.focus() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus() }
  }

  // the settings page announces a saved name so the menu updates without a reload
  useEffect(() => {
    const onName = (e: Event) => { const n = (e as CustomEvent<{ name?: string }>).detail?.name; if (n) setName(n) }
    window.addEventListener('sd:profile', onName)
    return () => window.removeEventListener('sd:profile', onName)
  }, [])

  const signOut = async () => {
    setBusy(true)
    try {
      const c = cloud()?.sb()
      if (c) await Promise.race([c.auth.signOut(), new Promise((r) => window.setTimeout(r, 1500))])
    } catch { /* leave anyway */ }
    try {
      localStorage.removeItem('sadara.session')
      sessionStorage.removeItem('sadara.lastPath')
      sessionStorage.removeItem('sadara.intent')
    } catch { /* storage unavailable */ }
    window.location.replace(localPath('/'))
  }

  const known = !!(name || email)
  const label = name || t('حسابي', 'My account')
  const sub = email || t('باقة Pro', 'Pro plan')

  return (
    <div className="um" ref={wrap} onKeyDown={onKey}>
      <button ref={btn} className="um__btn" aria-haspopup="menu" aria-expanded={open} aria-controls="um-list" onClick={() => setOpen(!open)}>
        <span className="um__avatar">{known ? initials(name || email) : ''}</span>
        <span className="um__txt">{known
          ? <><b>{label}</b><small dir={email ? 'ltr' : undefined}>{sub}</small></>
          : <><span className="skel skel--txt" aria-hidden="true" /><span className="skel skel--sub" aria-hidden="true" /></>}</span>
        <Ico name="chevronDown" className="um__chev" />
      </button>
      {open && (
        <div className="um__menu" id="um-list" role="menu">
          <div className="um__head">
            <span className="um__avatar">{initials(name || email)}</span>
            <span><b>{label}</b><small dir={email ? 'ltr' : undefined}>{email || t('حساب تجريبي', 'Demo account')}</small></span>
          </div>
          <Link role="menuitem" to="/app" className="um__item"><Ico name="dashboard" />{t('نظرة عامة', 'Overview')}</Link>
          <Link role="menuitem" to="/app/billing" className="um__item"><Ico name="wallet" />{t('الاشتراك والرصيد', 'Plan & credits')}</Link>
          <Link role="menuitem" to="/app/settings" className="um__item"><Ico name="settings" />{t('الإعدادات', 'Settings')}</Link>
          <LangSwitch role="menuitem" className="um__item"><Ico name="languages" /></LangSwitch>
          {admin && <Link role="menuitem" to="/" className="um__item"><Ico name="arrowLeft" />{t('العودة للموقع', 'Back to the website')}</Link>}
          <div className="um__sep" role="separator" />
          <button role="menuitem" className="um__item um__item--danger" onClick={signOut} disabled={busy}>
            <Ico name="logout" />{busy ? t('جارٍ تسجيل الخروج...', 'Signing out...') : t('تسجيل الخروج', 'Sign out')}
          </button>
        </div>
      )}
    </div>
  )
}

// finished jobs the toast already knows about; module level, so it survives the shell remounting on each page
const toastKnown = new Set<string>()
let toastPrimed = false
let toastUid: string | undefined
// finished jobs waiting for the rest of their shoot, so one shoot gives one toast; held at most this long
const toastWait: { job: FinJob; at: number }[] = []
let thumbAskedAt = 0
const TOAST_HOLD = 90000

/** Page actions belong inside the page, never in the header: the header must stay one row on phones. */
export function AppShell({ title, children }: { title: string; children: React.ReactNode }) {
  const t = useT()
  const { acct } = useAccount()
  const cl = useCloud()
  const [badge, setBadge] = useState(() => toastUid === cl.user?.id ? jobBadgeStore.get() : 0)
  const [busy, setBusy] = useState(() => toastUid === cl.user?.id && jobBusyStore.get())
  useEffect(() => jobBusyStore.sub(setBusy), [])
  // tone sets the colour and icon: ok = pine with a check, warn = clay-soft, err = dark clay with an alert
  const [toast, setToast] = useState<{ msg: string; tone: 'ok' | 'warn' | 'err' } | null>(null)
  useEffect(() => jobBadgeStore.sub(setBadge), [])
  // the job finishes on the server: this poll is what tells him from any panel, not just the gallery
  useEffect(() => {
    if (cl.status !== 'in' || !cl.sb) return
    let stop = false
    const tick = async () => {
      const uid = cl.user!.id
      if (toastUid !== uid) {
        toastUid = uid
        toastKnown.clear()
        toastWait.length = 0
        toastPrimed = false
        jobBadgeStore.set(0)
        jobBusyStore.server(false)
      }
      const r = await cl.sb.from('jobs').select('id,status,session_id').eq('user_id', uid).in('status', ['done', 'failed']).eq('seen', false).eq('cleared', false)
      if (stop || r.error) return
      const rows = (r.data || []) as FinJob[]
      // toast only for jobs that finished while the app was open: the first poll after a load just records
      // what is already waiting (the badge shows it), so a reload or a page change never repeats the toast
      const fresh = toastPrimed ? rows.filter((j) => !toastKnown.has(j.id)) : []
      rows.forEach((j) => toastKnown.add(j.id))
      toastPrimed = true
      fresh.forEach((job) => toastWait.push({ job, at: Date.now() }))
      // a shoot is announced once all its images have settled (or after TOAST_HOLD), so its images that finish
      // across two polls still make one toast that counts them all
      if (toastWait.length) {
        const ids = [...new Set(toastWait.map((w) => w.job.session_id).filter((x): x is string => !!x))]
        const busy = new Set<string>()
        if (ids.length) {
          const q = await cl.sb.from('jobs').select('session_id').eq('user_id', uid).in('status', ['queued', 'running']).in('session_id', ids)
          if (stop) return
          ;((q.data || []) as { session_id: string }[]).forEach((x) => busy.add(x.session_id))
        }
        const ready = toastWait.filter((w) => !w.job.session_id || !busy.has(w.job.session_id) || Date.now() - w.at > TOAST_HOLD)
        if (ready.length) {
          const readyKeys = new Set(ready.map((w) => w.job.session_id || w.job.id))
          const out = toastWait.filter((w) => readyKeys.has(w.job.session_id || w.job.id)).map((w) => w.job)
          for (let i = toastWait.length - 1; i >= 0; i--) if (readyKeys.has(toastWait[i].job.session_id || toastWait[i].job.id)) toastWait.splice(i, 1)
          const done = out.filter((j) => j.status === 'done').length
          setToast(shootToast(done, out.length - done, byShoot(out).length))
        }
      }
      // the «صوري» badge and the bell both count new images (a 3-pose shoot is 3), so they show the same number
      jobBadgeStore.set(rows.length)
      // nothing has moved on a running job for three minutes: ask the server to close it, so a dead worker turns
      // into «تعذّر التوليد» with a retry and its credits come back, instead of a bar that never reaches the end
      const quiet = await cl.sb.from('jobs').select('id').eq('user_id', uid).in('status', ['queued', 'running'])
        .lt('updated_at', new Date(Date.now() - 3 * 60000).toISOString()).limit(1)
      if (stop) return
      if (!quiet.error && (quiet.data || []).length) void reapStalledJobs()
      // a row with no small copy gets one made by the server, once a minute, without anyone asking for it
      if (Date.now() - thumbAskedAt > 60000) {
        thumbAskedAt = Date.now()
        const miss = await cl.sb.from('images').select('id', { count: 'exact', head: true })
          .eq('user_id', uid).is('deleted_at', null).is('thumb_url', null)
        if (stop) return
        if (!miss.error && (miss.count || 0) > 0) void healThumbnails()
      }
      // images still being made keep the spinner on «صوري»; a job older than 30 minutes is stuck, not working
      const since = new Date(Date.now() - 30 * 60000).toISOString()
      const w = await cl.sb.from('jobs').select('id', { count: 'exact', head: true }).eq('user_id', uid).in('status', ['queued', 'running']).gte('created_at', since)
      if (stop) return
      if (!w.error) jobBusyStore.server((w.count || 0) > 0)
    }
    // every 20 seconds, or every 5 while images are being made, so the spinner and the badge change soon after
    let t = 0
    const loop = async () => { await tick(); if (!stop) t = window.setTimeout(loop, jobBusyStore.get() ? 5000 : 20000) }
    void loop()
    // the wizard's run just ended: look now, so the spinner hands over to the badge without waiting a whole round
    const off = jobBusyStore.sub((b) => { if (!b && !stop) { window.clearTimeout(t); void loop() } })
    return () => { stop = true; window.clearTimeout(t); off() }
  }, [cl])
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), toast.tone === 'ok' ? 6000 : 9000)
    return () => window.clearTimeout(t)
  }, [toast])
  const plans = usePlans()
  const plan = planInfo(acct?.plan || 'free', plans)
  const store = cl.user?.store || ''
  const uid = cl.user?.id
  const [adminUid, setAdminUid] = useState<string | null>(null)
  const admin = !!uid && adminUid === uid
  useEffect(() => {
    if (!uid || !cl.sb) return
    let alive = true
    cl.sb.rpc('is_admin').then((r: { data?: boolean; error?: unknown }) => {
      if (alive) setAdminUid(!r.error && r.data === true ? uid : null)
    }).catch(() => { if (alive) setAdminUid(null) })
    return () => { alive = false }
  }, [cl.sb, uid])
  const nav = [
    { to: '/app', label: t('نظرة عامة', 'Overview'), end: true, icon: 'dashboard' },
    { to: '/app/studio', label: t('جلسة جديدة', 'New session'), icon: 'camera' },
    { to: '/app/products', label: t('المنتجات', 'Products'), icon: 'box' },
    { to: '/app/gallery', label: t('صوري', 'My images'), icon: 'image' },
    { to: '/app/identity', label: t('هوية المتجر', 'Store identity'), short: t('الهوية', 'Identity'), icon: 'palette' },
    { to: '/app/billing', label: t('الاشتراك والرصيد', 'Plan & credits'), short: t('الرصيد', 'Credits'), icon: 'wallet' },
    { to: '/app/settings', label: t('الإعدادات', 'Settings'), icon: 'settings' },
  ]
  const [drawer, setDrawer] = useState(false)
  const loc = useLocation()
  useEffect(() => { setDrawer(false) }, [loc.pathname])
  useEffect(() => {
    if (!drawer) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false) }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [drawer])
  return (
    <div className={`shell${drawer ? ' is-drawer' : ''}`}>
      {toast && <div className={`toast toast--${toast.tone}`} role={toast.tone === 'err' ? 'alert' : 'status'}><Ico name={toast.tone === 'ok' ? 'check' : 'info'} />{toast.msg}</div>}
      <aside className="side" id="app-side">
        <div className="side__brand"><Brand /><button type="button" className="side__close" onClick={() => setDrawer(false)} aria-label={t('إغلاق القائمة', 'Close menu')}><Ico name="x" /></button></div>
        <div className="side__label">{t('مساحة العمل', 'Workspace')}</div>
        {nav.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end as boolean | undefined} aria-label={n.label} className={({ isActive }) => (isActive ? 'is-active' : '')}>
            <Ico name={n.icon} /> <span className="lbl-full" aria-hidden="true">{n.label}</span><span className="lbl-short" aria-hidden="true">{n.short || n.label}</span>
            {n.to === '/app/gallery' && busy && <span className="spin side__spin" role="status" aria-label={t('جارٍ إنشاء الصور', 'Creating images')} />}
            {n.to === '/app/gallery' && badge > 0 && <b className="side__badge" aria-label={t(`${badge} صورة جديدة`, badge === 1 ? '1 new image' : `${badge} new images`)}>{badge}</b>}
          </NavLink>
        ))}
        {admin && <>
          <div className="side__label">{t('أخرى', 'More')}</div>
          {/* The owner dashboard is Arabic only, so this deliberately leaves the /en prefix. */}
          <a href="/admin"><Ico name="shield" /> {t('لوحة المالك', 'Owner dashboard')}</a>
          <Link to="/"><Ico name="arrowLeft" /> {t('العودة للموقع', 'Back to the website')}</Link>
        </>}
        <Link to="/app/settings#integrations" className="side__store">
          <span><Ico name="store" /></span>
          {store ? <div><b>{t('متجري · شوبيفاي', 'My store · Shopify')}</b><small dir="ltr">{store}</small></div> : <div><b>{t('اربط متجرك', 'Connect your store')}</b><small>{t('شوبيفاي · سلة قريباً', 'Shopify · Salla soon')}</small></div>}
        </Link>
        <Link to="/app/billing" className="side__credits" style={{ marginTop: 8 }}>
          <div className="row between small"><span>{t('الرصيد المتبقي', 'Credits left')}</span>{acct
            ? <b>{acct.credits}</b>
            : <span className="skel skel--num" aria-hidden="true" />}</div>
          <div className="meter"><i style={{ width: `${acct && plan.allowance ? Math.min(100, Math.round((acct.credits / plan.allowance) * 100)) : 0}%` }} /></div>
          <div className="tiny muted" style={{ marginTop: 6 }}>{acct ? t(`الباقة ${plan.name} · ${plan.allowance} رصيد شهرياً`, `${plan.en.name} plan · ${plan.allowance} credits a month`) : t('جارٍ تحميل الرصيد…', 'Loading credits…')}</div>
        </Link>
      </aside>
      <button type="button" className="scrim" tabIndex={-1} aria-label={t('إغلاق القائمة', 'Close menu')} onClick={() => setDrawer(false)} />
      <div style={{ minWidth: 0 }}>
        <div className="appbar">
          <button type="button" className="appbar__burger" onClick={() => setDrawer(true)} aria-label={t('فتح القائمة', 'Open menu')} aria-expanded={drawer} aria-controls="app-side"><Ico name="menu" /></button>
          <h1>{title}</h1>
          <div className="row gap-8" style={{ marginInlineStart: 'auto' }}>
            <Link to="/app/billing" className="credit-pill" title={t('الرصيد المتبقي', 'Credits left')}><span className="sr-only">{t('الرصيد المتبقي', 'Credits left')}</span><Ico name="wallet" />{acct
              ? <b className="mono">{acct.credits}</b>
              : <span className="skel skel--num" aria-hidden="true" />}</Link>
            <Notifications />
            <UserMenu admin={admin} />
          </div>
        </div>
        <div className="appmain">{children}</div>
      </div>
    </div>
  )
}

export function Stars() {
  return <span className="stars">★★★★★</span>
}
