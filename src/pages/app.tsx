import { useState } from 'react'
import { Link } from 'react-router-dom'
import { looks, models, plans, products } from '../data'
import { AppShell } from '../components'

export { Studio } from './studio'

export function Dashboard() {
  const shoots = [
    { name: 'عباية كلوش مطرزة', model: 'ليان', n: 6, when: 'اليوم · 11:20', status: 'مكتملة' },
    { name: 'فستان ساتان بحمالات', model: 'دانة', n: 4, when: 'أمس · 19:04', status: 'مكتملة' },
    { name: 'بولو بيكيه كلاسيك', model: 'عمر', n: 5, when: 'أمس · 14:31', status: 'مكتملة' },
    { name: 'ثوب قطني سادة', model: 'فيصل', n: 2, when: '12 ديسمبر', status: 'قيد المعالجة' },
  ]
  return (
    <AppShell title="نظرة عامة" actions={<Link to="/app/studio" className="btn btn--clay btn--sm">جلسة جديدة</Link>}>
      <div className="grid g3" style={{ gap: 14 }}>
        <div className="card">
          <div className="card__ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg></div>
          <div className="tiny muted">الرصيد المتاح</div>
          <div className="mono" style={{ fontSize: '1.8rem', fontWeight: 700, fontFamily: 'var(--display)' }}>840</div>
          <div className="meter" style={{ marginTop: 10 }}><i style={{ width: '70%' }} /></div>
          <div className="tiny muted" style={{ marginTop: 6 }}>من 1200 شهرياً · يتجدد 1 يناير</div>
        </div>
        <div className="card">
          <div className="card__ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg></div>
          <div className="tiny muted">صور هذا الشهر</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, fontFamily: 'var(--display)' }}>28</div>
          <div className="tiny muted" style={{ marginTop: 10 }}>12 منتجاً · 4 عارضين</div>
        </div>
        <div className="card">
          <div className="card__ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg></div>
          <div className="tiny muted">الباقة الحالية</div>
          <div style={{ fontSize: '1.4rem', fontWeight: 700, fontFamily: 'var(--display)' }}>الاحترافية</div>
          <Link to="/app/billing" className="tiny underlined" style={{ display: 'inline-block', marginTop: 12 }}>إدارة الاشتراك</Link>
        </div>
      </div>

      <div className="row between wrapflex" style={{ margin: '28px 0 12px', gap: 10 }}>
        <h2 style={{ fontSize: '1.15rem' }}>آخر الجلسات</h2>
        <Link to="/app/gallery" className="link-arrow">كل الصور</Link>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className="table">
          <thead><tr><th>المنتج</th><th>العارض</th><th>الصور</th><th>التاريخ</th><th>الحالة</th><th /></tr></thead>
          <tbody>
            {shoots.map((s) => (
              <tr key={s.name}>
                <td><b>{s.name}</b></td>
                <td>{s.model}</td>
                <td className="mono">{s.n}</td>
                <td className="muted">{s.when}</td>
                <td><span className={`tag ${s.status === 'مكتملة' ? 'tag--pine' : 'tag--clay'}`}>{s.status}</span></td>
                <td style={{ textAlign: 'end' }}><Link to="/app/gallery" className="small underlined">عرض</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid g3" style={{ marginTop: 26, gap: 14 }}>
        <Link to="/app/studio" className="card"><h3 style={{ fontSize: '1rem' }}>جلسة جديدة</h3><p className="small muted" style={{ marginTop: 6 }}>ارفع منتجاً واختر عارضاً ووضعيات.</p></Link>
        <Link to="/app/products" className="card"><h3 style={{ fontSize: '1rem' }}>استيراد الكتالوج</h3><p className="small muted" style={{ marginTop: 6 }}>الصق رابط متجرك لجلب المنتجات.</p></Link>
        <Link to="/app/gallery" className="card"><h3 style={{ fontSize: '1rem' }}>المعرض</h3><p className="small muted" style={{ marginTop: 6 }}>نزّل الصور أو احذفها.</p></Link>
      </div>
    </AppShell>
  )
}

export function Products() {
  const [q, setQ] = useState('')
  const [url, setUrl] = useState('')
  const [imported, setImported] = useState(false)
  const list = products.filter((p) => p.name.includes(q) || p.sku.toLowerCase().includes(q.toLowerCase()))

  return (
    <AppShell title="المنتجات" actions={<button className="btn btn--clay btn--sm" onClick={() => setImported(true)}>استيراد من متجر</button>}>
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="row gap-8 wrapflex">
          <input className="input" placeholder="https://your-store.com" value={url} onChange={(e) => setUrl(e.target.value)} style={{ flex: 1, minWidth: 220 }} />
          <button className="btn btn--sm" onClick={() => setImported(true)}>استخرج المنتجات</button>
        </div>
        {imported && <div className="notice" style={{ marginTop: 12 }}>تم استيراد 6 منتجات (بيانات تجريبية). استخدم «جلسة جديدة» لإنشاء صورها.</div>}
      </div>

      <div className="row between wrapflex" style={{ marginBottom: 12, gap: 10 }}>
        <input className="input" placeholder="ابحث بالاسم أو الكود" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 300 }} />
        <span className="small muted">{list.length} منتجاً</span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table className="table">
          <thead><tr><th></th><th>المنتج</th><th>الكود</th><th>السعر</th><th>الإطلالات</th><th>الحالة</th><th /></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td style={{ width: 56 }}><img src={p.img} alt={p.name} style={{ width: 40, height: 50, objectFit: 'cover', borderRadius: 6 }} /></td>
                <td><b>{p.name}</b><div className="tiny muted">{p.category}</div></td>
                <td className="mono tiny">{p.sku}</td>
                <td className="mono">{p.price} ر.س</td>
                <td className="mono">{p.looks}</td>
                <td><span className={`tag ${p.status === 'جاهز' ? 'tag--pine' : p.status === 'مسودة' ? '' : 'tag--clay'}`}>{p.status}</span></td>
                <td style={{ textAlign: 'end' }}><Link to="/app/studio" className="small underlined">أنشئ صوراً</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && <div className="empty" style={{ marginTop: 16 }}>لا توجد نتائج مطابقة.</div>}
    </AppShell>
  )
}

export function MyGallery() {
  const [sel, setSel] = useState<string[]>([])
  const items = looks
  return (
    <AppShell title="صوري" actions={
      <button className="btn btn--sm" disabled={!sel.length} onClick={() => { alert(`تنزيل ${sel.length} صورة (تجريبي)`); setSel([]) }}>
        تنزيل المحدد ({sel.length})
      </button>
    }>
      <div className="grid g4" style={{ gap: 10 }}>
        {items.map((l) => {
          const on = sel.includes(l.id)
          return (
            <button key={l.id} onClick={() => setSel(on ? sel.filter((x) => x !== l.id) : [...sel, l.id])}
              className="plate plate--3x4" style={{ border: on ? '3px solid var(--clay)' : '3px solid transparent', padding: 0, cursor: 'pointer' }}>
              <img src={l.img} alt={l.title} loading="lazy" />
              <div className="plate__cap"><span>{l.garment}</span><span>{l.bg}</span></div>
            </button>
          )
        })}
      </div>
      <div className="small muted" style={{ marginTop: 14 }}>تُحفظ الصور 90 يوماً في باقتك الحالية.</div>
    </AppShell>
  )
}

export function Billing() {
  const [plan, setPlan] = useState('pro')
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
          <button className="btn btn--clay btn--block" style={{ marginTop: 14 }} onClick={() => alert('الدفع غير مفعّل في النسخة التجريبية.')}>تأكيد التغيير</button>
          <div className="tiny muted" style={{ marginTop: 8 }}>لا يوجد دفع فعلي في هذه النسخة.</div>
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
