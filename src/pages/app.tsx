import { useEffect, useState } from 'react'
import { Link, useT, L, type Bi } from '../i18n'
import { models } from '../data'
import { AppShell, Ico } from '../components'
import { isHttps, useAccount } from '../cloud'

export { Studio } from './studio'
export { Products, MyGallery, Settings, Billing, Identity } from './workspace'

// status stays the Arabic value (it picks the tag colour); only its display is translated
const SHOOTS: { name: Bi; model: string; n: number; when: Bi; status: string; img: string }[] = [
  { name: L('عباية كلوش مطرزة', 'Embroidered flared abaya'), model: 'ليان', n: 6, when: L('اليوم · 11:20', 'Today · 11:20'), status: 'مكتملة', img: '/img/look-abaya.jpg' },
  { name: L('فستان ساتان بحمالات', 'Satin slip dress'), model: 'دانة', n: 4, when: L('أمس · 19:04', 'Yesterday · 19:04'), status: 'مكتملة', img: '/img/model-01.jpg' },
  { name: L('بولو بيكيه كلاسيك', 'Classic piqué polo'), model: 'عمر', n: 5, when: L('أمس · 14:31', 'Yesterday · 14:31'), status: 'مكتملة', img: '/img/model-06.jpg' },
  { name: L('ثوب قطني سادة', 'Plain cotton thobe'), model: 'فيصل', n: 2, when: L('12 ديسمبر', '12 December'), status: 'قيد المعالجة', img: '' },
]
const STATUS_EN: Record<string, string> = { 'مكتملة': 'Completed', 'قيد المعالجة': 'Processing', 'فاشلة': 'Failed' }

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

/** The account's own latest generations. Real rows only: skeleton while loading, an empty state when there are none. */
function RecentImages() {
  const t = useT()
  const { cl } = useAccount()
  const [items, setItems] = useState<{ id: string; url: string }[] | null>(null)

  useEffect(() => {
    if (cl.status === 'out') { setItems([]); return }
    if (cl.status !== 'in' || !cl.sb) return
    let alive = true
    cl.sb.from('images').select('id,url,thumb_url,created_at').eq('user_id', cl.user!.id)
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

        <div className="dash__stats">
          <StatCard to="/app/products" label={t('إجمالي المنتجات', 'Total products')} value="—" icon="shirt" sync="products" />
          <StatCard to="/app/gallery" label={t('جلسات التصوير', 'Photo sessions')} value="—" icon="camera" sync="sessions" />
          <StatCard to="/app/gallery" label={t('الصور المولّدة', 'Generated images')} value="—" icon="image" sync="images" />
          <StatCard to="/app/billing" label={t('الرصيد المتاح', 'Available credits')} value="—" icon="sparkles" sync="credits" accent />
        </div>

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
                <tbody data-sync="shoots">
                  {SHOOTS.map((s) => (
                    <tr key={s.name.ar}>
                      <td>
                        <div className="dshoot">
                          <span className="dshoot__thumb">{s.img ? <img src={s.img} alt="" loading="lazy" /> : <Ico name="camera" />}</span>
                          <span className="dshoot__txt">
                            <b>{t(s.name)}</b>
                            <small>{t(s.when)} · {t(`${s.n} صور`, `${s.n} ${s.n === 1 ? 'image' : 'images'}`)}</small>
                          </span>
                        </div>
                      </td>
                      <td className="hide-sm muted small">{t(s.model)}</td>
                      <td><span className={`tag ${s.status === 'مكتملة' ? 'tag--pine' : 'tag--clay'} dot-status`}>{t(s.status, STATUS_EN[s.status])}</span></td>
                      <td className="hide-sm" style={{ textAlign: 'end' }}><Link to="/app/gallery" className="btn btn--ghost btn--sm">{t('عرض التفاصيل', 'View details')}</Link></td>
                    </tr>
                  ))}
                </tbody>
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
