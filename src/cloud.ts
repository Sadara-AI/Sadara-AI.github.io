// Bridge to the vanilla cloud layer (public/cloud.js), which loads the Supabase client after the bundle.
import { useEffect, useState } from 'react'
import { plans } from './data'

// The Supabase client comes from a CDN script, so it is typed loosely here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Sb = any
type Cloud = { sb: () => Sb | null; ready: (cb: () => void) => void }
const cloud = () => (window as unknown as { SadaraCloud?: Cloud }).SadaraCloud

export type CloudUser = { id: string; email: string }

/* ---------- last-known header values: first paint matches the loaded state ---------- */
export type Hdr = { email?: string; name?: string; credits?: number }
const HDR = 'sadara.hdr'
export function readHdr(): Hdr {
  try { return JSON.parse(localStorage.getItem(HDR) || '{}') as Hdr } catch { return {} }
}
export function writeHdr(patch: Hdr): void {
  try { localStorage.setItem(HDR, JSON.stringify({ ...readHdr(), ...patch })) } catch { /* storage blocked */ }
}
export type CloudState = { status: 'loading' | 'out' | 'in'; sb: Sb | null; user: CloudUser | null }

/** Waits for cloud.js, then reports the signed-in Supabase user (or 'out'). */
export function useCloud(): CloudState {
  const [st, setSt] = useState<CloudState>({ status: 'loading', sb: null, user: null })
  useEffect(() => {
    let alive = true
    let tries = 0
    const out = (c: Sb | null = null) => { if (alive) setSt({ status: 'out', sb: c, user: null }) }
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
          .then((r: { data?: { session?: { user?: { id: string; email?: string } } | null } }) => {
            window.clearTimeout(giveUp)
            const u = r?.data?.session?.user
            if (!alive) return
            setSt(u ? { status: 'in', sb: c, user: { id: u.id, email: u.email || '' } } : { status: 'out', sb: c, user: null })
          })
          .catch(() => out(c))
      })
    }, 200)
    return () => { alive = false; window.clearInterval(t); window.clearTimeout(giveUp) }
  }, [])
  return st
}

/* ---------- small local UI preferences (never tokens or personal data) ---------- */

export type StudioPrefs = { quality?: string; bg?: string }
const PREFS = 'sadara.prefs'
const STORE = 'sadara.store'

export function readPrefs(): StudioPrefs {
  try { return JSON.parse(localStorage.getItem(PREFS) || '{}') as StudioPrefs } catch { return {} }
}
export function writePrefs(p: StudioPrefs) {
  try { localStorage.setItem(PREFS, JSON.stringify(p)) } catch { /* storage blocked */ }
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

export type Account = { plan: string; credits: number }
let accountCache: { at: number; uid: string; v: Account } | null = null

/** The signed-in user's plan and credit balance (cached for 30s across pages). */
export function useAccount(): { cl: CloudState; acct: Account | null; reload: () => void } {
  const cl = useCloud()
  const [acct, setAcct] = useState<Account | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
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

export type PlanInfo = { id: string; name: string; monthly: number; allowance: number }
/** Maps the profile's plan code (free | starter | pro | business) to the public plan card data. */
export function planInfo(code: string): PlanInfo {
  const id = code === 'free' || !code ? 'starter' : code
  const p = plans.find((x) => x.id === id) ?? plans[0]
  const allowance = parseInt(p.credits.replace(/[^0-9 ]/g, '').trim(), 10) || 0
  return { id: p.id, name: p.name, monthly: p.monthly, allowance }
}
