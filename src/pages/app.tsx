import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { models } from '../data'
import { AppShell, Ico } from '../components'
import { isHttps, useAccount } from '../cloud'

export { Studio } from './studio'
export { Products, MyGallery, Settings, Billing } from './workspace'

const SHOOTS = [
  { name: 'عباية كلوش مطرزة', model: 'ليان', n: 6, when: 'اليوم · 11:20', status: 'مكتملة', img: '/img/look-abaya.jpg' },
  { name: 'فستان ساتان بحمالات', model: 'دانة', n: 4, when: 'أمس · 19:04', status: 'مكتملة', img: '/img/model-01.jpg' },
  { name: 'بولو بيكيه كلاسيك', model: 'عمر', n: 5, when: 'أمس · 14:31', status: 'مكتملة', img: '/img/model-06.jpg' },
  { name: 'ثوب قطني سادة', model: 'فيصل', n: 2, when: '12 ديسمبر', status: 'قيد المعالجة', img: '' },
]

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
        <b>لا صور بعد</b>
        <span>ابدأ جلسة تصوير، وستظهر آخر صورك هنا.</span>
        <Link to="/app/studio" className="btn btn--clay btn--sm">جلسة تصوير جديدة</Link>
      </div>
    )
  }
  return (
    <div className="dimgs">
      {items.map((im) => (
        <Link key={im.id} to="/app/gallery" className="dimgs__item" aria-label="عرض في المعرض">
          <img src={im.url} alt="" loading="lazy" />
        </Link>
      ))}
    </div>
  )
}

export function Dashboard() {
  return (
    <AppShell title="نظرة عامة">
      <div className="dash">
        <div className="dash__head">
          <div>
            <h2 className="dash__title">مرحباً بك في استوديو صدارة</h2>
            <p className="muted small">مساحة عملك لتصوير الأزياء بالذكاء الاصطناعي وإدارة صور الكتالوج.</p>
          </div>
          <Link to="/app/studio" className="btn btn--clay"><Ico name="plus" />جلسة تصوير جديدة</Link>
        </div>

        <div className="dash__stats">
          <StatCard to="/app/products" label="إجمالي المنتجات" value="—" icon="shirt" sync="products" />
          <StatCard to="/app/gallery" label="جلسات التصوير" value="—" icon="camera" sync="sessions" />
          <StatCard to="/app/gallery" label="الصور المولّدة" value="—" icon="image" sync="images" />
          <StatCard to="/app/billing" label="الرصيد المتاح" value="—" icon="sparkles" sync="credits" accent />
        </div>

        <section>
          <h2 className="dash__h">إجراءات سريعة</h2>
          <div className="dash__qa">
            <QuickAction to="/app/products" icon="plusSquare" title="إضافة منتج يدوياً" body="ارفع صور القطعة وأضف تفاصيلها للبدء." />
            <QuickAction to="/app/products" icon="download" title="استيراد من متجرك" body="اجلب منتجاتك مباشرة من رابط متجر سلة أو شوبيفاي." />
            <QuickAction to="/app/studio" icon="aperture" title="بدء جلسة تصوير" body="اختر المنتج والعارض والخلفية والكادر." featured />
          </div>
        </section>

        <div className="dash__grid">
          <section className="dcard dcard--shoots">
            <div className="dcard__head">
              <h2>أحدث جلسات التصوير</h2>
              <Link to="/app/gallery" className="dcard__more">عرض الكل</Link>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="dtable">
                <thead>
                  <tr><th>الجلسة</th><th className="hide-sm">العارض</th><th>الحالة</th><th className="hide-sm"><span className="sr-only">إجراء</span></th></tr>
                </thead>
                <tbody data-sync="shoots">
                  {SHOOTS.map((s) => (
                    <tr key={s.name}>
                      <td>
                        <div className="dshoot">
                          <span className="dshoot__thumb">{s.img ? <img src={s.img} alt="" loading="lazy" /> : <Ico name="camera" />}</span>
                          <span className="dshoot__txt">
                            <b>{s.name}</b>
                            <small>{s.when} · {s.n} صور</small>
                          </span>
                        </div>
                      </td>
                      <td className="hide-sm muted small">{s.model}</td>
                      <td><span className={`tag ${s.status === 'مكتملة' ? 'tag--pine' : 'tag--clay'} dot-status`}>{s.status}</span></td>
                      <td className="hide-sm" style={{ textAlign: 'end' }}><Link to="/app/gallery" className="btn btn--ghost btn--sm">عرض التفاصيل</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="dcard dcard--images">
            <div className="dcard__head">
              <h2>أحدث الصور المولّدة</h2>
              <Link to="/app/gallery" className="dcard__more">عرض الكل</Link>
            </div>
            <RecentImages />
          </section>
        </div>

      </div>
    </AppShell>
  )
}

export function TeamHint() {
  return <div className="small muted">العارضون المتاحون: {models.length}</div>
}
