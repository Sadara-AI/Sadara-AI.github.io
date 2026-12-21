// Bridge to the vanilla cloud layer (public/cloud.js), which loads the Supabase client after the bundle.
import { useEffect, useState } from 'react'
import { plans, type Plan } from './data'
import { plansEn } from './en'

// The Supabase client comes from a CDN script, so it is typed loosely here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Sb = any
type Cloud = {
  sb: () => Sb | null
  ready: (cb: () => void) => void
  captcha?: () => Promise<string | undefined>
  captchaReset?: () => void
  captchaPrepare?: () => Promise<void>
}
const cloud = () => (window as unknown as { SadaraCloud?: Cloud }).SadaraCloud

export type CloudUser = { id: string; email: string }

/** A Cloudflare Turnstile token for the next auth request (see cloud.js); undefined when none could be issued. */
export function captchaToken(): Promise<string | undefined> {
  const c = cloud()
  return c && c.captcha ? c.captcha().catch(() => undefined) : Promise.resolve(undefined)
}
/** Tokens are single-use: call after every auth request that sent one. */
export function captchaReset(): void {
  try { cloud()?.captchaReset?.() } catch { /* never block the caller */ }
}
/** Starts the widget early so a token is ready when the form is sent. */
export function captchaPrepare(): void {
  try { cloud()?.captchaPrepare?.()?.catch(() => {}) } catch { /* never block the caller */ }
}

const SB_URL = 'https://fraobbflchzcpeidxutx.supabase.co'
const SB_KEY = 'sb_publishable_GwsghaolH92QDjlOKotncQ_oQsVheDT'
let googleOn: Promise<boolean> | null = null
/** True once Google is switched on in Supabase (public auth settings), so the button never leads to an error page. */
export function googleEnabled(): Promise<boolean> {
  googleOn ??= fetch(`${SB_URL}/auth/v1/settings`, { headers: { apikey: SB_KEY } })
    .then((r) => (r.ok ? r.json() : null))
    .then((j: { external?: { google?: boolean } } | null) => !!j?.external?.google)
    .catch(() => false)
  return googleOn
}

let accountCache: { at: number; uid: string; v: { plan: string; credits: number } } | null = null

/* ---------- last-known header values: first paint matches the loaded state ---------- */
export type Hdr = { email?: string; name?: string; credits?: number; plan?: string }
const HDR = 'sadara.hdr'
export function readHdr(): Hdr {
  try { return JSON.parse(localStorage.getItem(HDR) || '{}') as Hdr } catch { return {} }
}
export function writeHdr(patch: Hdr): void {
  try { localStorage.setItem(HDR, JSON.stringify({ ...readHdr(), ...patch })) } catch { /* storage blocked */ }
}

/** Wipes every last-known value that stood in for a session. Called whenever there is no live session. */
export function clearStale(): void {
  try {
    localStorage.removeItem(HDR)
    localStorage.removeItem('sd.admin.hdr')
    localStorage.removeItem('sadara.session')
    sessionStorage.removeItem('sadara.lastPath')
    sessionStorage.removeItem('sadara.intent')
  } catch { /* storage blocked */ }
  try { accountCache = null } catch { /* never block the caller */ }
}
export type CloudState = { status: 'loading' | 'out' | 'in'; sb: Sb | null; user: CloudUser | null }

const ENDED = 'sd.session.ended'

/**
 * The session is over (revoked server-side, or signed out in another tab): drop it and send the user to the login
 * screen instead of leaving a page sitting on stale data with generic failures. One place, used by every caller.
 */
export async function endSession(): Promise<void> {
  const c = cloud()?.sb()
  try { localStorage.setItem(ENDED, '1') } catch { /* storage blocked */ }
  clearStale()
  try { await c?.auth.signOut({ scope: 'local' }) } catch { /* the session is already gone */ }
  try { window.dispatchEvent(new Event('sd:session-ended')) } catch { /* never block the caller */ }
}

/** True once, when the last session ended on its own: the login page says why it is showing. */
export function takeSessionEnded(): boolean {
  try { const v = localStorage.getItem(ENDED) === '1'; localStorage.removeItem(ENDED); return v } catch { return false }
}

/** Waits for cloud.js, then reports the signed-in Supabase user (or 'out'). */
export function useCloud(): CloudState {
  const [st, setSt] = useState<CloudState>({ status: 'loading', sb: null, user: null })
  useEffect(() => {
    let alive = true
    let tries = 0
    const out = (c: Sb | null = null) => { clearStale(); if (alive) setSt({ status: 'out', sb: c, user: null }) }
    const giveUp = window.setTimeout(() => out(), 10000)
    const t = window.setInterval(() => {
      const U = cloud()
      if (!U && ++tries < 50) return
      window.clearInterval(t)
      if (!U) return out()
      U.ready(() => {
        const c = U.sb()
        if (!c) return out()
        c.auth.getSession()
          .then((r: { data?: { session?: { user?: { id: string; email?: string; user_metadata?: { store_identity?: unknown } } } | null } }) => {
            window.clearTimeout(giveUp)
            const u = r?.data?.session?.user
            // before any page reads it: RequireAuth only renders the app once this has run
            if (u) syncIdentity(c, u.user_metadata?.store_identity)
            if (!alive) return
            setSt(u ? { status: 'in', sb: c, user: { id: u.id, email: u.email || '' } } : { status: 'out', sb: c, user: null })
            // a local token proves nothing: ask the server once, so a session revoked elsewhere ends here too
            if (u) c.auth.getUser().then((g: { error?: unknown }) => { if (g?.error && authFail(g.error)) void endSession() }).catch(() => {})
          })
          .catch(() => out(c))
      })
    }, 200)
    // coming back to the tab is when a session that died in the meantime shows up: re-ask the server, at most once a minute
    let lastCheck = Date.now()
    const recheck = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastCheck < 60000) return
      lastCheck = Date.now()
      const c = cloud()?.sb()
      if (!c) return
      c.auth.getUser().then((g: { error?: unknown }) => { if (g?.error && authFail(g.error)) void endSession() }).catch(() => {})
    }
    const ended = () => { if (alive) setSt({ status: 'out', sb: cloud()?.sb() ?? null, user: null }) }
    document.addEventListener('visibilitychange', recheck)
    window.addEventListener('focus', recheck)
    window.addEventListener('sd:session-ended', ended)
    return () => {
      alive = false
      window.clearInterval(t)
      window.clearTimeout(giveUp)
      document.removeEventListener('visibilitychange', recheck)
      window.removeEventListener('focus', recheck)
      window.removeEventListener('sd:session-ended', ended)
    }
  }, [])
  return st
}

/* ---------- small local UI preferences (never tokens or personal data) ---------- */

/** Store identity: the look every new session starts from (model id, background id, ratio, pose names, quality). */
export type StudioPrefs = { quality?: string; bg?: string; model?: string; ratio?: string; poses?: string[] }
const PREFS = 'sadara.prefs'
const STORE = 'sadara.store'

export function readPrefs(): StudioPrefs {
  try { return JSON.parse(localStorage.getItem(PREFS) || '{}') as StudioPrefs } catch { return {} }
}
function cachePrefs(p: StudioPrefs) {
  try { localStorage.setItem(PREFS, JSON.stringify(p)) } catch { /* storage blocked */ }
  try { window.dispatchEvent(new Event('sd:prefs')) } catch { /* never block the caller */ }
}
/** Keeps only the known keys, as plain values: the account copy is user-editable, so it is never trusted as-is. */
function cleanPrefs(v: unknown): StudioPrefs {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const str = (x: unknown) => (typeof x === 'string' && x.length <= 60 ? x : undefined)
  const out: StudioPrefs = {}
  for (const k of ['quality', 'bg', 'model', 'ratio'] as const) { const s = str(o[k]); if (s) out[k] = s }
  if (Array.isArray(o.poses)) out.poses = o.poses.map(str).filter((x): x is string => !!x).slice(0, 12)
  return out
}
/** A token the server will accept: refreshed when it is close to expiry, or on demand after a 401. */
export async function freshToken(force = false): Promise<string | null> {
  const c = cloud()?.sb()
  if (!c) return null
  try {
    if (force) {
      const r = await c.auth.refreshSession()
      return r?.data?.session?.access_token ?? null
    }
    const { data } = await c.auth.getSession()
    const s = data?.session
    if (!s) return null
    // refresh one that is about to expire rather than send a token the server may already have dropped
    if (s.expires_at && s.expires_at * 1000 - Date.now() < 30000) {
      const r = await c.auth.refreshSession()
      return r?.data?.session?.access_token ?? s.access_token
    }
    return s.access_token
  } catch { return null }
}

/** True when the failure is the session itself (gone server-side), not the network or the server's own work. */
export function authFail(e: unknown): boolean {
  const err = e as { status?: number; message?: string } | null
  if (!err) return false
  if (err.status === 401 || err.status === 403) return true
  return /session|jwt|token/i.test(String(err.message || ''))
}

export type FnReply<T> = { status: number; auth: boolean; data: T | null }
/**
 * Calls an edge function with the user's token, refreshing once and retrying once when the server rejects it.
 * A session revoked while the tab sat open used to be sent as-is: the function answered 401 and the caller
 * showed a generic failure instead of asking the user to sign in again.
 */
export async function callFn<T = Record<string, unknown>>(name: string, body: unknown): Promise<FnReply<T>> {
  const send = (t: string) => fetch(`${SB_URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + t },
    body: JSON.stringify(body)
  })
  const token = await freshToken()
  if (!token) return { status: 401, auth: true, data: null }
  let res = await send(token)
  if (res.status === 401) {
    const fresh = await freshToken(true)
    if (fresh) res = await send(fresh)
  }
  let data: T | null = null
  try { data = (await res.json()) as T } catch { data = null }
  return { status: res.status, auth: res.status === 401, data }
}

/**
 * The store identity belongs to the account (Supabase user metadata, which only that user can write),
 * with a copy on the device so pages can read it at once. 'auth' means the session is gone, not the network.
 */
export async function writePrefs(p: StudioPrefs): Promise<'ok' | 'auth' | 'err'> {
  const clean = cleanPrefs(p)
  cachePrefs(clean)
  const c = cloud()?.sb()
  if (!c) return 'ok'
  try {
    const s = await c.auth.getSession()
    if (!s?.data?.session) return 'ok' // signed out (the public demo): the device copy is all there is
    let r = await c.auth.updateUser({ data: { store_identity: clean } })
    if (r?.error && authFail(r.error)) {
      // one refresh, one retry: the same rule the generate call follows
      const fresh = await freshToken(true)
      if (fresh) r = await c.auth.updateUser({ data: { store_identity: clean } })
    }
    if (!r?.error) return 'ok'
    return authFail(r.error) ? 'auth' : 'err'
  } catch { return 'err' }
}
let identityMoved = false
/** On sign-in the account copy wins; an identity set up on this device before it moved to the account goes up once. */
function syncIdentity(c: Sb, meta: unknown) {
  if (meta && typeof meta === 'object') { cachePrefs(cleanPrefs(meta)); return }
  const local = readPrefs()
  if (identityMoved || !Object.keys(local).length) return
  identityMoved = true
  c.auth.updateUser({ data: { store_identity: cleanPrefs(local) } }).catch(() => { identityMoved = false })
}

/** The public domain of the last Shopify store the user imported from. */
export function readStore(): string {
  try { return localStorage.getItem(STORE) || '' } catch { return '' }
}
export function writeStore(domain: string) {
  try {
    if (domain) localStorage.setItem(STORE, domain)
    else localStorage.removeItem(STORE)
    window.dispatchEvent(new CustomEvent('sd:store'))
  } catch { /* storage blocked */ }
}

/** Normalizes "store.com", "https://store.com/x" etc. to a bare hostname, or '' if it is not one. */
export function storeDomain(v: string): string {
  const s = v.trim()
  if (!s) return ''
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s)
    return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(u.hostname) ? u.hostname.toLowerCase() : ''
  } catch {
    return ''
  }
}

export const isHttps = (u: unknown): u is string => typeof u === 'string' && /^https:\/\//i.test(u)

export function fmtDate(iso?: string | null) {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric' })
}

/* ---------- account: plan + credits, shared by the sidebar and billing ---------- */

/** Drops the cached balance so the next read shows the real number (a job just spent or refunded credits). */
export function invalidateAccount(): void {
  accountCache = null
  try { window.dispatchEvent(new CustomEvent('sd:account')) } catch { /* no window */ }
}

export type Account = { plan: string; credits: number }
/** The signed-in user's plan and credit balance (cached for 30s across pages). */
export function useAccount(): { cl: CloudState; acct: Account | null; reload: () => void } {
  const cl = useCloud()
  const [acct, setAcct] = useState<Account | null>(() => {
    const h = readHdr()
    return typeof h.credits === 'number' ? { plan: h.plan || 'free', credits: h.credits } : null
  })
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const on = () => setTick((t) => t + 1)
    window.addEventListener('sd:account', on)
    return () => window.removeEventListener('sd:account', on)
  }, [])
  useEffect(() => {
    if (cl.status === 'out') { setAcct(null); return }
    if (cl.status !== 'in') return
    const uid = cl.user!.id
    if (!tick && accountCache && accountCache.uid === uid && Date.now() - accountCache.at < 30000) { setAcct(accountCache.v); return }
    let alive = true
    cl.sb.from('profiles').select('credits,plan').eq('id', uid).maybeSingle().then((r: { data?: { credits?: number; plan?: string } | null }) => {
      if (!alive || !r.data) return
      const v = { plan: r.data.plan || 'free', credits: Number(r.data.credits || 0) }
      accountCache = { at: Date.now(), uid, v }
      setAcct(v)
    })
    return () => { alive = false }
  }, [cl, tick])
  return { cl, acct, reload: () => setTick((t) => t + 1) }
}

/* ---------- plans: public.plans in the database, src/data.ts as the fallback ---------- */
// Pages draw the data.ts list at once and switch to the database rows when they arrive, so a slow or failed
// request never leaves a page without plans. Only active plans are read (the plans_read_active policy).
export type LivePlan = {
  id: string; name: string; latin: string; blurb: string
  monthly: number     // price per month on monthly billing
  yearTotal: number   // price of a whole year on yearly billing (data.ts keeps the per-month figure instead)
  currency: string
  prices: Partial<Record<Country, LocalPrice>>   // the owner's own price in Saudi Arabia and Egypt, when set
  allowance: number   // monthly credits
  credits: string     // the credits line, Arabic
  featured: boolean
  features: string[]
  en: { name: string; blurb: string; credits: string; features: string[] }
}
export type PlanInfo = LivePlan
export type Country = 'SA' | 'EG'
export type LocalPrice = { currency: string; monthly: number; yearly: number }

const allowanceOf = (p: Plan) => parseInt(p.credits.replace(/[^0-9 ]/g, '').trim(), 10) || 0

function creditsLine(n: number, lang: 'ar' | 'en'): string {
  const k = Math.floor(n / 30)
  if (lang === 'en') return `${n} credits a month (about ${k} ${k === 1 ? 'image' : 'images'})`
  const imgs = k === 1 ? 'صورة واحدة' : k === 2 ? 'صورتان' : k >= 3 && k <= 10 ? `${k} صور` : `${k} صورة`
  return `${n} رصيد شهرياً (نحو ${imgs})`
}

function fromStatic(p: Plan): LivePlan {
  const e = plansEn[p.id]
  return {
    id: p.id, name: p.name, latin: p.latin, blurb: p.blurb, monthly: p.monthly, yearTotal: p.yearly * 12, currency: 'USD', prices: {},
    allowance: allowanceOf(p), credits: p.credits, featured: !!p.featured, features: p.features,
    en: { name: e?.name || p.latin, blurb: e?.blurb || '', credits: e?.credits || p.credits, features: e?.features || p.features },
  }
}
const STATIC_PLANS: LivePlan[] = plans.map(fromStatic)

// English for a database row: the en.ts text wherever the Arabic still matches data.ts, otherwise the Latin
// name, no blurb, a worked-out credits line, and any new feature as written in the admin.
// An empty features list falls back to data.ts: the admin form has no features field yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromRow(r: any): LivePlan {
  const id = String(r.id)
  const s = plans.find((x) => x.id === id)
  const se = plansEn[id]
  const name = String(r.name || '') || s?.name || id
  const latin = String(r.latin || '') || s?.latin || id
  const blurb = String(r.blurb || '')
  const allowance = Math.max(0, Math.round(Number(r.credits) || 0))
  const same = !!s && allowanceOf(s) === allowance
  const own = Array.isArray(r.features) ? r.features.filter((x: unknown): x is string => typeof x === 'string' && x.trim() !== '') : []
  const features = own.length ? own : s?.features || []
  return {
    id, name, latin, blurb,
    monthly: Math.max(0, Number(r.monthly) || 0),
    yearTotal: Math.max(0, Number(r.yearly) || 0),
    currency: String(r.currency || 'USD').toUpperCase(),
    prices: localPrices(r.prices),
    allowance,
    credits: same ? s!.credits : creditsLine(allowance, 'ar'),
    featured: !!r.featured,
    features,
    en: {
      name: se && s && s.name === name ? se.name : latin,
      blurb: se && s && s.blurb === blurb ? se.blurb : '',
      credits: se && same ? se.credits : creditsLine(allowance, 'en'),
      features: features.map((f: string) => { const i = s ? s.features.indexOf(f) : -1; return (i > -1 && se?.features[i]) || f }),
    },
  }
}

// the prices column as typed in the admin: only a country with a monthly price above 0 counts
const COUNTRY_CUR: Record<Country, string> = { SA: 'SAR', EG: 'EGP' }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function localPrices(raw: any): Partial<Record<Country, LocalPrice>> {
  const out: Partial<Record<Country, LocalPrice>> = {}
  if (!raw || typeof raw !== 'object') return out
  ;(Object.keys(COUNTRY_CUR) as Country[]).forEach((c) => {
    const v = raw[c]
    const m = Math.max(0, Number(v && v.monthly) || 0)
    if (m > 0) out[c] = { currency: COUNTRY_CUR[c], monthly: m, yearly: Math.max(0, Number(v.yearly) || 0) }
  })
  return out
}

let livePlans: LivePlan[] | null = null
// how many SAR / EGP one US dollar buys today (plan_fx(): the admin's daily rates); empty until it loads
let usdRate: Partial<Record<string, number>> = {}
let plansAsked = false
const plansSubs = new Set<() => void>()
function loadPlans() {
  if (plansAsked) return
  plansAsked = true
  let tries = 0
  const go = () => {
    const U = cloud()
    if (!U) { if (++tries < 50) window.setTimeout(go, 200); return }
    U.ready(() => {
      const c = U.sb()
      if (!c) return
      // without the prices column (its SQL not run yet) the query is asked again without it
      const ask = (cols: string) => c.from('plans').select(cols).eq('active', true).order('sort', { ascending: true })
      const base = 'id,name,latin,blurb,monthly,yearly,currency,credits,features,featured,sort'
      ask(base + ',prices')
        .then((r: { error?: unknown; data?: unknown[] | null }) => (r.error ? ask(base) : r))
        .then((r: { error?: unknown; data?: unknown[] | null }) => {
          if (r.error || !Array.isArray(r.data) || !r.data.length) return
          livePlans = r.data.map(fromRow)
          plansSubs.forEach((f) => f())
        }, () => { /* data.ts stays */ })
      c.rpc('plan_fx').then((r: { error?: unknown; data?: unknown }) => {
        const d = r.data as Record<string, unknown> | null
        if (r.error || !d || typeof d !== 'object') return
        const out: Partial<Record<string, number>> = {}
        ;['SAR', 'EGP'].forEach((k) => { const v = Number(d[k]); if (v > 0) out[k] = v })
        usdRate = out
        plansSubs.forEach((f) => f())
      }, () => { /* no conversion: dollar prices stay */ })
    })
  }
  go()
}

/** The plans on sale: data.ts at first, the database rows once they load (once per page load). */
export function usePlans(): LivePlan[] {
  const [, bump] = useState(0)
  useEffect(() => {
    const f = () => bump((x) => x + 1)
    plansSubs.add(f)
    loadPlans()
    return () => { plansSubs.delete(f) }
  }, [])
  return livePlans || STATIC_PLANS
}

/** Maps the profile's plan code (free | starter | pro | business) to its plan; an archived plan falls back to data.ts. */
export function planInfo(code: string, list: LivePlan[] = livePlans || STATIC_PLANS): PlanInfo {
  const id = code === 'free' || !code ? 'starter' : code
  return list.find((x) => x.id === id) ?? STATIC_PLANS.find((x) => x.id === id) ?? list[0] ?? STATIC_PLANS[0]
}

/** Credits one image costs, by quality. The server charges with creditCost() in the generate function:
 *  change both together. */
export const IMAGE_CREDITS: Record<'HD' | '2K' | '4K', number> = { HD: 30, '2K': 40, '4K': 90 }

/** A plan price as people read it: "$19", "69 ر.س" / "SAR 69", "699 ج.م" / "EGP 699". */
export function priceText(n: number, cur: string, en: boolean): string {
  const v = Math.round(n * 100) / 100
  if (cur === 'SAR') return en ? `SAR ${v.toLocaleString('en-US')}` : `${v.toLocaleString('en-US')} ر.س`
  if (cur === 'EGP') return en ? `EGP ${v.toLocaleString('en-US')}` : `${v.toLocaleString('en-US')} ج.م`
  return money(n, cur)
}

/** Arabic count of images: 1 صورة واحدة, 2 صورتان, 3 to 10 «N صور», 11 and up «N صورة». */
export const imagesAr = (n: number) => (n === 1 ? 'صورة واحدة' : n === 2 ? 'صورتان' : n >= 3 && n <= 10 ? `${n} صور` : `${n} صورة`)

/** "$20" for dollars, "20 SAR" for any other currency. */
export function money(n: number, cur = 'USD'): string {
  const v = Math.round(n * 100) / 100
  return cur === 'USD' ? `$${v}` : `${v} ${cur}`
}

// a converted price is rounded to a figure a shop would print: whole units, and steps of 5 from 100 up
const roundPrice = (n: number) => (n >= 100 ? Math.round(n / 5) * 5 : Math.round(n))

/** The price a plan shows in one country: the owner's local price when set; else the dollar price converted
 *  with today's rate (approx: true); else the plan's own price. */
export function planPrice(p: LivePlan, c: Country | ''): { monthly: number; yearTotal: number; currency: string; approx: boolean } {
  const l = c ? p.prices[c] : undefined
  if (l) return { monthly: l.monthly, yearTotal: l.yearly, currency: l.currency, approx: false }
  const cur = c ? COUNTRY_CUR[c] : ''
  const rate = cur ? usdRate[cur] : undefined
  if (rate && p.currency === 'USD' && p.monthly > 0) {
    return { monthly: roundPrice(p.monthly * rate), yearTotal: p.yearTotal > 0 ? roundPrice(p.yearTotal * rate) : 0, currency: cur, approx: true }
  }
  return { monthly: p.monthly, yearTotal: p.yearTotal, currency: p.currency, approx: false }
}

/* The visitor's country for prices: a choice made on the page (sadara.country), else Cloudflare's guess from
   /api/country, else the time zone (localhost, or the call failed). '' means any other country. */
const COUNTRY_KEY = 'sadara.country'
let country: Country | '' | null = null
const countrySubs = new Set<() => void>()
function zoneCountry(): Country | '' {
  try {
    const z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
    return z === 'Asia/Riyadh' ? 'SA' : z === 'Africa/Cairo' ? 'EG' : ''
  } catch { return '' }
}
const asCountry = (v: unknown): Country | '' => (v === 'SA' || v === 'EG' ? v : '')
function setCountryNow(c: Country | '') { country = c; countrySubs.forEach((f) => f()) }
let countryAsked = false
function loadCountry() {
  if (countryAsked) return
  countryAsked = true
  let saved: string | null = null
  try { saved = localStorage.getItem(COUNTRY_KEY) } catch { /* private mode */ }
  if (saved !== null) { setCountryNow(saved === 'other' ? '' : asCountry(saved)); return }
  setCountryNow(zoneCountry())
  fetch('/api/country', { credentials: 'omit' })
    .then((r) => (r.ok && (r.headers.get('content-type') || '').includes('json') ? r.json() : null))
    .then((d) => {
      if (!d || typeof d.country !== 'string' || !d.country) return
      // a choice made while the call was in flight wins
      try { if (localStorage.getItem(COUNTRY_KEY) !== null) return } catch { /* ignore */ }
      setCountryNow(asCountry(d.country))
    })
    .catch(() => { /* the time zone guess stays */ })
}

/** [country, choose]: the country prices are shown for; choosing remembers it in sadara.country. */
export function useCountry(): [Country | '', (c: Country | '') => void] {
  const [, bump] = useState(0)
  useEffect(() => {
    const f = () => bump((x) => x + 1)
    countrySubs.add(f)
    loadCountry()
    return () => { countrySubs.delete(f) }
  }, [])
  const choose = (c: Country | '') => {
    try { localStorage.setItem(COUNTRY_KEY, c || 'other') } catch { /* ignore */ }
    setCountryNow(c)
  }
  // the build-time pre-render has no visitor: it shows the plans' own prices, never the build machine's time zone
  return [country ?? (typeof window === 'undefined' ? '' : zoneCountry()), choose]
}

/** Whole-number saving of yearly billing against 12 monthly payments; 0 when there is none. */
export function yearlySaving(p: LivePlan): number {
  if (p.monthly <= 0 || p.yearTotal <= 0) return 0
  return Math.max(0, Math.round((1 - p.yearTotal / (p.monthly * 12)) * 100))
}


/* ---------- background generation jobs ---------- */
export type Job = {
  id: string; status: string; stage: string; stage_at?: string; created_at?: string
  quality?: string; pose?: string; image_id?: string | null; error?: string | null
  session_id?: string | null; ref_path?: string | null; seen?: boolean
}

// each stage owns a band of the bar; the fill inside a band comes from the real elapsed time in it
const STAGE_BAND: Record<string, [number, number]> = {
  queued: [4, 30], sent: [30, 70], downloading: [70, 86], thumbnail: [86, 96], saved: [100, 100], failed: [0, 0]
}
// measured seconds a stage normally takes on this model
const STAGE_SPAN: Record<string, number> = { queued: 3, sent: 18, downloading: 3, thumbnail: 2 }

/** What the user reads. The internal stages (sent, downloading, thumbnail) only drive the bar, never the words. */
export function jobStageLabel(job: { stage?: string; status?: string } | null | undefined): string {
  if (job?.status === 'failed' || job?.stage === 'failed') return 'تعذّر التوليد'
  if (job?.status === 'done' || job?.stage === 'saved') return 'جاهزة'
  return 'جارٍ إنشاء الإطلالة…'
}

/** Percentage from the job's real stage plus elapsed time inside that stage. Never 100 before the image exists. */
export function jobPct(job: Job | null | undefined): number {
  if (!job) return 0
  if (job.status === 'failed' || job.stage === 'failed') return 0
  if (job.status === 'done' || job.stage === 'saved') return 100
  const band = STAGE_BAND[job.stage] || STAGE_BAND.queued
  const span = STAGE_SPAN[job.stage] ?? 6
  const started = job.stage_at ? new Date(job.stage_at).getTime() : Date.now()
  const elapsed = Math.max(0, (Date.now() - started) / 1000)
  const room = Math.max(0, band[1] - band[0] - 1)
  const creep = Math.min(room, (elapsed / span) * room)
  return Math.max(band[0], Math.min(96, Math.round(band[0] + creep)))
}

// one badge count shared by every panel: a job that finishes while he is elsewhere shows up in the nav
let jobBadgeCount = 0
const badgeSubs = new Set<(n: number) => void>()
export const jobBadgeStore = {
  get: () => jobBadgeCount,
  set: (n: number) => {
    if (n === jobBadgeCount) return
    jobBadgeCount = n
    badgeSubs.forEach((f) => f(n))
  },
  sub: (f: (n: number) => void) => { badgeSubs.add(f); return () => { badgeSubs.delete(f) } }
}
// whether images are being made right now, for the spinner on «صوري» in the sidebar: true from the click in the
// wizard (local) and while the server still has queued or running jobs (server), so it survives a page change
let busyLocal = false
let busyServer = false
const busySubs = new Set<(b: boolean) => void>()
const busyEmit = () => { const b = busyLocal || busyServer; busySubs.forEach((f) => f(b)) }
export const jobBusyStore = {
  get: () => busyLocal || busyServer,
  local: (b: boolean) => { if (b !== busyLocal) { busyLocal = b; busyEmit() } },
  server: (b: boolean) => { if (b !== busyServer) { busyServer = b; busyEmit() } },
  sub: (f: (b: boolean) => void) => { busySubs.add(f); return () => { busySubs.delete(f) } }
}
