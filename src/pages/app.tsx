import { useState } from 'react'
import { Link } from 'react-router-dom'
import { looks, models, plans, products } from '../data'
import { AppShell, Ico } from '../components'

export { Studio } from './studio'
export { Products, MyGallery, Settings } from './workspace'

const SHOOTS = [
  { name: 'عباية كلوش مطرزة', model: 'ليان', n: 6, when: 'اليوم · 11:20', status: 'مكتملة', img: '/img/look-01.jpg' },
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

export function Dashboard() {
  const recent = [...looks.map((l) => l.img), ...models.map((m) => m.img)].slice(0, 6)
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
          <StatCard to="/app/products" label="إجمالي المنتجات" value={String(products.length)} icon="shirt" sync="products" />
          <StatCard to="/app/gallery" label="جلسات التصوير" value={String(SHOOTS.length)} icon="camera" sync="sessions" />
          <StatCard to="/app/gallery" label="الصور المولّدة" value="28" icon="image" sync="images" />
          <StatCard to="/app/billing" label="الرصيد المتاح" value="840" icon="sparkles" sync="credits" accent />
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
            <div className="dimgs">
              {recent.map((src) => (
                <Link key={src} to="/app/gallery" className="dimgs__item" aria-label="عرض في المعرض">
                  <img src={src} alt="" loading="lazy" />
                </Link>
              ))}
            </div>
          </section>
        </div>

      </div>
    </AppShell>
  )
}

export function Billing() {
  const [plan, setPlan] = useState('pro')
  const [note, setNote] = useState('')
  return (
    <AppShell title="الاشتراك والرصيد">
      <div className="grid g2" style={{ gap: 16, alignItems: 'start' }}>
        <div className="card">
          <div className="row between"><h3 style={{ fontSize: '1.05rem' }}>الباقة الحالية</h3><span className="tag tag--pine">نشطة</span></div>
          <div className="plan__price" style={{ marginTop: 12 }}>$20<small>/ شهر</small></div>
          <div className="small muted" style={{ marginTop: 4 }}>الاحترافية · تتجدد في 1 يناير 2027</div>
          <div className="meter" style={{ marginTop: 16 }}><i style={{ width: '70%' }} /></div>
          <div className="row between tiny muted" style={{ marginTop: 6 }}><span>360 رصيداً مستخدماً</span><span>840 متبقياً</span></div>
        </div>
        <div className="card">
          <h3 style={{ fontSize: '1.05rem' }}>تغيير الباقة</h3>
          <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
            {plans.filter((p) => p.id !== 'starter').map((p) => (
              <button key={p.id} className="row between" onClick={() => setPlan(p.id)}
                style={{ background: plan === p.id ? 'var(--paper)' : 'transparent', border: `1px solid ${plan === p.id ? 'var(--ink)' : 'var(--line)'}`, borderRadius: 10, padding: '12px 14px', cursor: 'pointer', textAlign: 'start' }}>
                <span><b>{p.name}</b><div className="tiny muted">{p.credits}</div></span>
                <span className="mono">${p.monthly}/شهر</span>
              </button>
            ))}
          </div>
          <button className="btn btn--clay btn--block" style={{ marginTop: 14 }} onClick={() => setNote('الدفع غير مفعّل بعد. سنفتح الترقية فور ربط بوابة الدفع.')}>تأكيد التغيير</button>
          <div className="tiny muted" style={{ marginTop: 8 }} role="status">{note || 'لا يوجد دفع فعلي في هذه النسخة.'}</div>
        </div>
      </div>

      <h2 style={{ fontSize: '1.1rem', margin: '26px 0 12px' }}>الفواتير</h2>
      <div className="table-wrap">
        <table className="table table--inv">
          <colgroup>
            <col style={{ width: '22%' }} />
            <col />
            <col style={{ width: '18%' }} />
            <col style={{ width: '18%' }} />
          </colgroup>
          <thead><tr><th>التاريخ</th><th>البيان</th><th className="num">المبلغ</th><th className="center">الحالة</th></tr></thead>
          <tbody>
            <tr className="table__empty-row">
              <td colSpan={4}>
                <div className="table__empty">
                  <b>لا فواتير بعد</b>
                  <span>الدفع غير موصول بعد، والحساب على الباقة المجانية. أول فاتورة هتظهر هنا بعد أول اشتراك.</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </AppShell>
  )
}

export function TeamHint() {
  return <div className="small muted">العارضون المتاحون: {models.length}</div>
}
