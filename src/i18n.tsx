/* Two languages, chosen by the URL: Arabic at /, English under /en (same paths after the prefix).
   Arabic stays the source text everywhere. Any value the server or cloud.js reads (pose and
   background keys, garment categories, data-sync hooks) stays Arabic; only what is shown changes. */
import { forwardRef, useCallback, useLayoutEffect } from 'react'
import {
  Link as RLink, NavLink as RNavLink, Navigate as RNavigate, useLocation, useNavigate,
  type LinkProps, type NavLinkProps, type NavigateOptions, type NavigateProps,
} from 'react-router-dom'
import { EN_DICT } from './en'

export type Lang = 'ar' | 'en'
/** A bilingual string for module-level constants: L('عربي', 'English'), shown with t(x). */
export type Bi = { ar: string; en: string }
export const L = (ar: string, en: string): Bi => ({ ar, en })

export const langOf = (path: string): Lang => (/^\/en(\/|$|\?|#)/.test(path) ? 'en' : 'ar')
/** '/en/app/gallery' -> '/app/gallery', '/en' -> '/' */
export const stripLang = (path: string) => {
  const s = path.replace(/^\/en(?=\/|$|\?|#)/, '')
  return s === '' || s[0] === '?' || s[0] === '#' ? '/' + s : s
}
/** Puts an absolute in-site path into the given language. External URLs and relative paths pass through. */
export const withLang = (path: string, lang: Lang) => {
  if (!path.startsWith('/') || path.startsWith('//')) return path
  const s = stripLang(path)
  if (lang === 'ar') return s
  return s === '/' ? '/en' : s[0] === '/' && (s[1] === '?' || s[1] === '#') ? '/en' + s.slice(1) : '/en' + s
}
/** Language of the page right now, for code outside React components. */
export const currentLang = (): Lang => (typeof location === 'undefined' ? 'ar' : langOf(location.pathname))
/** An in-site path in the current language, for window.location and plain <a href>. */
export const localPath = (path: string) => withLang(path, currentLang())

const missing = new Set<string>()
function tr(lang: Lang, ar: string | Bi, en?: string): string {
  if (typeof ar !== 'string') return lang === 'en' ? ar.en : ar.ar
  if (lang === 'ar') return ar
  if (en !== undefined) return en
  const hit = EN_DICT[ar]
  if (hit !== undefined) return hit
  if (import.meta.env.DEV && ar && /[\u0600-\u06FF]/.test(ar) && !missing.has(ar)) {
    missing.add(ar)
    ;(window as unknown as { __i18nMissing: string[] }).__i18nMissing = [...missing]
  }
  return ar
}
/** Text for code outside React components (reads the current URL). */
export const tNow = (ar: string | Bi, en?: string) => tr(currentLang(), ar, en)

export function useLang(): Lang {
  return langOf(useLocation().pathname)
}

/**
 * const t = useT()
 * t('عربي', 'English')   inline pair
 * t(L(...))              a bilingual constant
 * t(model.name)          Arabic data value, translated through EN_DICT (src/en.ts)
 */
export function useT() {
  const lang = useLang()
  return useCallback((ar: string | Bi, en?: string) => tr(lang, ar, en), [lang])
}

/** Same API as react-router's Link, but keeps the visitor in their language. */
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ to, ...rest }, ref) {
  const lang = useLang()
  return <RLink ref={ref} to={typeof to === 'string' ? withLang(to, lang) : to} {...rest} />
})

export const NavLink = forwardRef<HTMLAnchorElement, NavLinkProps>(function NavLink({ to, ...rest }, ref) {
  const lang = useLang()
  return <RNavLink ref={ref} to={typeof to === 'string' ? withLang(to, lang) : to} {...rest} />
})

export function Navigate({ to, ...rest }: NavigateProps) {
  const lang = useLang()
  return <RNavigate to={typeof to === 'string' ? withLang(to, lang) : to} {...rest} />
}

/** useNavigate that keeps the language prefix. */
export function useNav() {
  const nav = useNavigate()
  const lang = useLang()
  return useCallback((to: string | number, opts?: NavigateOptions) => {
    if (typeof to === 'number') nav(to)
    else nav(withLang(to, lang), opts)
  }, [nav, lang])
}

/** Keeps <html lang dir> in step with the URL. gate.js sets the same before first paint. */
export function DocLang() {
  const lang = useLang()
  useLayoutEffect(() => {
    const el = document.documentElement
    el.lang = lang
    el.dir = lang === 'en' ? 'ltr' : 'rtl'
  }, [lang])
  return null
}

/** Link to the same page in the other language. */
export function LangSwitch({ className, onClick, role, children }: { className?: string; onClick?: () => void; role?: string; children?: React.ReactNode }) {
  const { pathname, search, hash } = useLocation()
  const lang = langOf(pathname)
  const other: Lang = lang === 'en' ? 'ar' : 'en'
  return (
    <RLink className={className} to={withLang(stripLang(pathname), other) + search + hash} hrefLang={other} lang={other} role={role} onClick={onClick}>
      {children}{other === 'en' ? 'English' : 'العربية'}
    </RLink>
  )
}
