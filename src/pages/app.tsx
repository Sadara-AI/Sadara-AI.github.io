import { useEffect, useState } from 'react'
import { Link, useLang, useNav, useT } from '../i18n'
import { models } from '../data'
import { AppShell, Ico } from '../components'
import { fmtDate, isHttps, useAccount } from '../cloud'
import { nImages } from './workspace'

export { Studio } from './studio'
export { Products, MyGallery, Settings, Billing, Identity } from './workspace'

// The database keeps a status key and a source key; only the label a visitor reads is translated here.
const SESSION_STATUS: Record<string, { ar: string; en: string; tag: string }> = {
  done: { ar: 'مكتملة', en: 'Completed', tag: 'tag--pine' },
  completed: { ar: 'مكتملة', en: 'Completed', tag: 'tag--pine' },
  sample: { ar: 'عيّنة', en: 'Sample', tag: '' },
  processing: { ar: 'قيد المعالجة', en: 'Processing', tag: 'tag--clay' },
  pending: { ar: 'قيد المعالجة', en: 'Processing', tag: 'tag--clay' },
  failed: { ar: 'فشلت', en: 'Failed', tag: 'tag--clay' },
}
const SESSION_TITLE: Record<string, { ar: string; en: string }> = {
  demo: { ar: 'جلسة تجريبية', en: 'Sample session' },
  upload: { ar: 'جلسة تصوير', en: 'Photo session' },
  manual: { ar: 'جلسة يدوية', en: 'Manual session' },
}
const sessionTitle = (source: string | null) => SESSION_TITLE[String(source ?? '')] ?? SESSION_TITLE.upload

function StatCard({ to, label, value, icon, sync, accent }: { to: string; label: string; value: string; icon: string; sync: string; accent?: boolean }) {
  return (
    <Link to={to} className="dstat">
      {/* label + value share a parent so cloud.js can find and replace the real number */}
      <div className="dstat__body">
        <span className="dstat__label">{label}</span>
        <b className="dstat__value" data-sync={sync}>{value}</b>
      </div>
      <span className={`dstat__ico${accent ? ' is-accent' : ''}`}><Ico name={icon} /></span>
    </Link>
  )
}

function QuickAction({ to, icon, title, body, featured }: { to: string; icon: string; title: string; body: string; featured?: boolean }) {
  return (
    <Link to={to} className={`qa${featured ? ' qa--featured' : ''}`}>
      <span className="qa__ico"><Ico name={icon} /></span>
      <span>
        <b>{title}</b>
        <small>{body}</small>
      </span>
    </Link>
  )
}

/** The account's own latest sessions. Real rows only: skeleton while loading, an empty state when there are none.
    Rendered here rather than injected by cloud.js so a language switch re-renders it like the rest of the page. */
function RecentSessions() {
  const t = useT()
  const lang = useLang()
  const nav = useNav()
  const { cl } = useAccount()
  const [rows, setRows] = useState<{ id: string; model: string | null; status: string | null; source: string | null; created_at: string | null; images: number; thumb: string | null }[] | null>(null)

  useEffect(() => {
    if (cl.status === 'out') { setRows([]); return }
    if (cl.status !== 'in' || !cl.sb) return
    let alive = true
    cl.sb.from('sessions').select('id,model_key,status,source,created_at').eq('user_id', cl.user!.id)
      .order('created_at', { ascending: false }).limit(4)
      .then(async (r: { data?: Record<string, unknown>[] }) => {
        const list = r.data || []
        // one image per finished pose, so the count and thumbnail are read from the images table rather than assumed
        const counts: Record<string, number> = {}
        const firstImg: Record<string, string> = {}
        const ids = list.map((s) => String(s.id))
        if (ids.length) {
          const im = await cl.sb.from('images').select('session_id,url,thumb_url,created_at')
            .eq('user_id', cl.user!.id).in('session_id', ids).is('deleted_at', null).order('created_at', { ascending: true })
          ;((im.data || []) as { session_id?: string; url?: string | null; thumb_url?: string | null }[]).forEach((x) => {
            const k = String(x.session_id || '')
            if (!k) return
            counts[k] = (counts[k] || 0) + 1
            if (!firstImg[k]) {
              const pick = String(x.thumb_url || '') || String(x.url || '')
              if (pick) firstImg[k] = pick
            }
          })
        }
        // files live in the private bucket: sign storage paths for an hour, as Billing and RecentImages do
        const paths = Object.values(firstImg).filter((u) => u && !isHttps(u))
        const signed: Record<string, string> = {}
        if (paths.length) {
          try {
            const sg = await cl.sb.storage.from('generated').createSignedUrls(paths, 3600)
            ;(sg.data || []).forEach((x: { path?: string; signedUrl?: string }) => {
              if (x.path && x.signedUrl && isHttps(x.signedUrl)) signed[x.path] = x.signedUrl
            })
          } catch { /* rows keep their camera icon */ }
        }
        if (!alive) return
        setRows(list.map((s) => {
          const id = String(s.id)
          const raw = firstImg[id] || ''
          const thumb = isHttps(raw) ? raw : (signed[raw] || null)
          return {
            id,
            model: s.model_key ? String(s.model_key) : null,
            status: s.status ? String(s.status) : null,
            source: s.source ? String(s.source) : null,
            created_at: s.created_at ? String(s.created_at) : null,
            images: counts[id] || 0,
            thumb,
          }
        }))
      })
      .catch(() => { if (alive) setRows([]) })
    return () => { alive = false }
  }, [cl])

  // the date is formatted once per language and isolated with <bdi>, so RTL cannot reorder its parts
  const date = (iso: string | null) => {
    if (!iso) return '—'
    if (lang !== 'en') return fmtDate(iso)
    const d = new Date(iso)
    return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  if (rows === null) {
    return (
      <tbody aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <tr key={i}><td colSpan={4}><span className="skel" style={{ display: 'block', height: 38, borderRadius: 8 }} /></td></tr>
        ))}
      </tbody>
    )
  }
  if (!rows.length) {
    return (
      <tbody>
        <tr className="table__empty-row">
          <td colSpan={4}>
            <div className="table__empty">
              <Ico name="camera" />
              <b>{t('لا جلسات بعد', 'No sessions yet')}</b>
              <span>{t('ابدأ أول جلسة لترى صور منتجك على عارض.', 'Start your first session to see your product on a model.')}</span>
            </div>
          </td>
        </tr>
      </tbody>
    )
  }
  return (
    <tbody>
      {rows.map((s) => {
        const st = SESSION_STATUS[String(s.status ?? '')] ?? { ar: String(s.status ?? '—'), en: String(s.status ?? '—'), tag: '' }
        const who = models.find((m) => m.id === s.model)
        const href = `/app/gallery?session=${s.id}`
        return (
          <tr key={s.id} className="dshoot-row" onClick={(e) => { if (!(e.target as HTMLElement).closest('a')) nav(href) }}>
            <td>
              <div className="dshoot">
                <span className="dshoot__thumb">{s.thumb ? <img src={s.thumb} alt="" loading="lazy" /> : <Ico name="camera" />}</span>
                <span className="dshoot__txt">
                  <b><Link to={href} className="dshoot__link">{t(sessionTitle(s.source))}</Link></b>
                  <small style={{ whiteSpace: 'nowrap' }}><bdi>{date(s.created_at)}</bdi> · {nImages(s.images, lang)}</small>
                </span>
              </div>
            </td>
            <td className="hide-sm muted small">{who ? t(who.name) : '—'}</td>
            <td><span className={`tag ${st.tag} dot-status`}>{t(st.ar, st.en)}</span></td>
            <td className="hide-sm" style={{ textAlign: 'end' }}><Link to={href} className="btn btn--ghost btn--sm">{t('عرض التفاصيل', 'View details')}</Link></td>
          </tr>
        )
      })}
    </tbody>
  )
}

/** The four numbers on the overview: read from the account's own rows, never typed in. */
function StatCards() {
  const t = useT()
  const { cl } = useAccount()
  const [n, setN] = useState<{ products: number; sessions: number; images: number; credits: number } | null>(null)

  useEffect(() => {
    if (cl.status === 'out') { setN({ products: 0, sessions: 0, images: 0, credits: 0 }); return }
    if (cl.status !== 'in' || !cl.sb) return
    let alive = true
    const uid = cl.user!.id
    const count = (table: string, extra?: (q: any) => any) => {
      let q = cl.sb.from(table).select('id', { count: 'exact', head: true }).eq('user_id', uid)
      if (extra) q = extra(q)
      return q.then((r: { count?: number | null }) => (typeof r?.count === 'number' ? r.count : 0)).catch(() => 0)
    }
    Promise.all([
      count('products'),
      count('sessions'),
      // a row with no file is not an image, the same rule the gallery uses
      count('images', (q) => q.not('url', 'is', null).neq('url', '')),
      cl.sb.from('profiles').select('credits').eq('id', uid).maybeSingle().then((r: { data?: { credits?: number } | null }) => Number(r?.data?.credits ?? 0)).catch(() => 0),
    ]).then(([products, sessions, images, credits]) => { if (alive) setN({ products, sessions, images, credits }) })
    return () => { alive = false }
  }, [cl])

  const v = (x: number | undefined) => (n === null || x === undefined ? '—' : String(x))
  return (
    <div className="dash__stats">
      <StatCard to="/app/products" label={t('إجمالي المنتجات', 'Total products')} value={v(n?.products)} icon="shirt" sync="products" />
      <StatCard to="/app/gallery" label={t('جلسات التصوير', 'Photo sessions')} value={v(n?.sessions)} icon="camera" sync="sessions" />
      <StatCard to="/app/gallery" label={t('الصور المولّدة', 'Generated images')} value={v(n?.images)} icon="image" sync="images" />
      <StatCard to="/app/billing" label={t('الرصيد المتاح', 'Available credits')} value={v(n?.credits)} icon="sparkles" sync="credits" accent />
    </div>
  )
}

/** The account's own latest generations. Real rows only: skeleton while loading, an empty state when there are none. */
function RecentImages() {
  const t = useT()
  const { cl } = useAccount()
  const [items, setItems] = useState<{ id: string; url: string }[] | null>(null)

  useEffect(() => {
    if (cl.status === 'out') { setItems([]); return }
    if (cl.status !== 'in' || !cl.sb) return
    let alive = true
    cl.sb.from('images').select('id,url,thumb_url,created_at').eq('user_id', cl.user!.id).is('deleted_at', null)
      .order('created_at', { ascending: false }).limit(6)
      .then(async (r: { data?: Record<string, unknown>[] }) => {
        const rows = r.data || []
        // files live in a private bucket: rows carry storage paths, so the thumbnails are signed here
        const paths = rows
          .map((im) => { const tp = String(im.thumb_url || ''); const raw = String(im.url || ''); return tp && !isHttps(tp) ? tp : (raw && !isHttps(raw) ? raw : '') })
          .filter((x) => !!x)
        const signed: Record<string, string> = {}
        if (paths.length) {
          const s = await cl.sb.storage.from('generated').createSignedUrls(paths, 3600)
          ;(s.data || []).forEach((x: { path?: string; signedUrl?: string }) => {
            if (x.path && x.signedUrl) signed[x.path] = x.signedUrl
          })
        }
        if (!alive) return
        setItems(rows.map((im) => {
          const raw = String(im.url || '')
          const tp = String(im.thumb_url || '')
          const path = tp && !isHttps(tp) ? tp : (raw && !isHttps(raw) ? raw : '')
          return { id: String(im.id), url: signed[path] || (isHttps(raw) ? raw : '') }
        }).filter((x) => !!x.url))
      })
      .catch(() => { if (alive) setItems([]) })
    return () => { alive = false }
  }, [cl])

  if (items === null) {
    return (
      <div className="dimgs" aria-busy="true">
        {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="dimgs__item"><span className="skel" style={{ display: 'block', width: '100%', height: '100%', borderRadius: 12 }} /></div>)}
      </div>
    )
  }
  if (!items.length) {
    return (
      <div className="dimgs__empty">
        <Ico name="image" />
        <b>{t('لا صور بعد', 'No images yet')}</b>
        <span>{t('ابدأ جلسة تصوير، وستظهر آخر صورك هنا.', 'Start a photo session and your latest images will show up here.')}</span>
        <Link to="/app/studio" className="btn btn--clay btn--sm">{t('جلسة تصوير جديدة', 'New session')}</Link>
      </div>
    )
  }
  return (
    <div className="dimgs">
      {items.map((im) => (
        <Link key={im.id} to="/app/gallery" className="dimgs__item" aria-label={t('عرض في المعرض', 'View in gallery')}>
          <img src={im.url} alt="" loading="lazy" />
        </Link>
      ))}
    </div>
  )
}

export function Dashboard() {
  const t = useT()
  return (
    <AppShell title={t('نظرة عامة', 'Overview')}>
      <div className="dash">
        <div className="dash__head">
          <div>
            <h2 className="dash__title">{t('مرحباً بك في استوديو صدارة', 'Welcome to Sadara Studio')}</h2>
            <p className="muted small">{t('مساحة عملك لتصوير الأزياء بالذكاء الاصطناعي وإدارة صور الكتالوج.', 'Your workspace for AI fashion photography and catalog images.')}</p>
          </div>
          <Link to="/app/studio" className="btn btn--clay"><Ico name="plus" />{t('جلسة تصوير جديدة', 'New session')}</Link>
        </div>

        <StatCards />

        <section>
          <h2 className="dash__h">{t('إجراءات سريعة', 'Quick actions')}</h2>
          <div className="dash__qa">
            <QuickAction to="/app/products" icon="plusSquare" title={t('إضافة منتج يدوياً', 'Add a product manually')} body={t('ارفع صور القطعة وأضف تفاصيلها للبدء.', 'Upload photos of the piece and add its details to get started.')} />
            <QuickAction to="/app/products" icon="download" title={t('استيراد من متجرك', 'Import from your store')} body={t('اجلب منتجاتك مباشرة من رابط متجر سلة أو شوبيفاي.', 'Bring in your products straight from a Salla or Shopify store link.')} />
            <QuickAction to="/app/studio" icon="aperture" title={t('بدء جلسة تصوير', 'Start a photo session')} body={t('اختر المنتج والعارض والخلفية والكادر.', 'Choose the product, model, background and framing.')} featured />
          </div>
        </section>

        <div className="dash__grid">
          <section className="dcard dcard--shoots">
            <div className="dcard__head">
              <h2>{t('أحدث جلسات التصوير', 'Latest photo sessions')}</h2>
              <Link to="/app/gallery" className="dcard__more">{t('عرض الكل', 'View all')}</Link>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="dtable">
                <thead>
                  <tr><th>{t('الجلسة', 'Session')}</th><th className="hide-sm">{t('العارض', 'Model')}</th><th>{t('الحالة', 'Status')}</th><th className="hide-sm"><span className="sr-only">{t('إجراء', 'Action')}</span></th></tr>
                </thead>
                <RecentSessions />
              </table>
            </div>
          </section>

          <section className="dcard dcard--images">
            <div className="dcard__head">
              <h2>{t('أحدث الصور المولّدة', 'Latest generated images')}</h2>
              <Link to="/app/gallery" className="dcard__more">{t('عرض الكل', 'View all')}</Link>
            </div>
            <RecentImages />
          </section>
        </div>

      </div>
    </AppShell>
  )
}

export function TeamHint() {
  const t = useT()
  return <div className="small muted">{t('العارضون المتاحون', 'Available models')}: {models.length}</div>
}
