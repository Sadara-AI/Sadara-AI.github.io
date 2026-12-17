import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Brand } from '../components'
import { useCloud } from '../cloud'

/** Turns Supabase's English auth errors into the one line the visitor can act on. */
function authError(msg: string): string {
  const m = (msg || '').toLowerCase()
  if (m.includes('invalid login')) return 'البريد أو كلمة المرور غير صحيحة.'
  if (m.includes('not confirmed')) return 'لم يُؤكَّد بريدك بعد. افتح رسالة التأكيد ثم سجّل الدخول.'
  if (m.includes('already registered') || m.includes('already been registered')) return 'هذا البريد مسجّل بالفعل. سجّل الدخول بدلاً من ذلك.'
  if (m.includes('rate limit') || m.includes('too many')) return 'محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.'
  if (m.includes('password')) return 'كلمة المرور غير مقبولة. جرّب كلمة أقوى من 8 أحرف.'
  return 'تعذّر إكمال الطلب. أعد المحاولة.'
}

function Aside() {
  return (
    <aside className="auth__aside">
      <Brand dark />
      <div>
        <p className="quote">
          «من صورة منتج واحدة إلى تشكيلة كاملة على عارضين. هذا ما كان يستغرق أسبوعين.»
        </p>
        <div className="small" style={{ marginTop: 14, color: 'rgba(247,244,239,.6)' }}>نورة · متجر عبايات · الرياض</div>
      </div>
      <ul className="checklist checklist--pine small" style={{ color: 'rgba(247,244,239,.85)' }}>
        <li>صورة واحدة مجانية عند التسجيل، بدون بطاقة</li>
        <li>صور بدقة 1752×2336 بكسل، جاهزة للكتالوج</li>
        <li>واجهة عربية من الرفع حتى التنزيل</li>
      </ul>
    </aside>
  )
}

export function Login() {
  const nav = useNavigate()
  const { status, sb } = useCloud()
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (status === 'in') nav('/app', { replace: true }) }, [status, nav])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!email.includes('@')) return setErr('أدخل بريداً إلكترونياً صحيحاً.')
    if (pass.length < 6) return setErr('كلمة المرور يجب أن تكون 6 أحرف على الأقل.')
    if (!sb) return setErr('تعذّر الاتصال بالخدمة. تحقّق من الشبكة وأعد المحاولة.')
    setBusy(true)
    try {
      const r = await sb.auth.signInWithPassword({ email: email.trim(), password: pass })
      if (r && r.error) { setErr(authError(r.error.message)); return }
      nav('/app', { replace: true })
    } catch {
      setErr('تعذّر تسجيل الدخول. أعد المحاولة.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth__panel">
        <div style={{ marginBottom: 26 }}><Brand /></div>
        <form className="auth__form" onSubmit={submit}>
          <h1 style={{ fontSize: '1.9rem' }}>أهلاً بعودتك</h1>
          <p className="small muted">سجّل الدخول لمتابعة جلساتك وصورك.</p>
          <div className="field">
            <label htmlFor="email">البريد الإلكتروني</label>
            <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@store.com" autoComplete="email" />
          </div>
          <div className="field">
            <label htmlFor="pass">كلمة المرور</label>
            <input id="pass" className="input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
          </div>
          {err && <div className="field__err">{err}</div>}
          <div className="row between">
            <label className="check"><input type="checkbox" /> تذكّرني</label>
            <Link to="/help" className="small underlined">نسيت كلمة المرور؟</Link>
          </div>
          <button className="btn btn--clay btn--block" type="submit" disabled={busy}>{busy ? 'جارٍ الدخول…' : 'تسجيل الدخول'}</button>
          <p className="small muted center">ليس لديك حساب؟ <Link to="/signup" className="underlined">ابدأ مجاناً</Link></p>
        </form>
      </div>
      <Aside />
    </div>
  )
}

export function Signup() {
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [agree, setAgree] = useState(false)
  const [err, setErr] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const { status, sb } = useCloud()

  useEffect(() => { if (status === 'in') nav('/app', { replace: true }) }, [status, nav])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    setNotice('')
    if (name.trim().length < 2) return setErr('أدخل اسمك.')
    if (!email.includes('@')) return setErr('أدخل بريداً إلكترونياً صحيحاً.')
    if (pass.length < 6) return setErr('كلمة المرور يجب أن تكون 6 أحرف على الأقل.')
    if (!agree) return setErr('للمتابعة، وافق على الشروط وسياسة الخصوصية.')
    if (!sb) return setErr('تعذّر الاتصال بالخدمة. تحقّق من الشبكة وأعد المحاولة.')
    setBusy(true)
    try {
      const r = await sb.auth.signUp({ email: email.trim(), password: pass, options: { data: { full_name: name.trim() } } })
      if (r && r.error) { setErr(authError(r.error.message)); return }
      if (r && r.data && r.data.session) { nav('/app', { replace: true }); return }
      setNotice('أنشأنا حسابك. افتح رسالة التأكيد في بريدك ثم سجّل الدخول.')
    } catch {
      setErr('تعذّر إنشاء الحساب. أعد المحاولة.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth__panel">
        <div style={{ marginBottom: 26 }}><Brand /></div>
        <form className="auth__form" onSubmit={submit}>
          <h1 style={{ fontSize: '1.9rem' }}>أنشئ حسابك</h1>
          <p className="small muted">صورة واحدة مجاناً عند التسجيل، بدون بطاقة.</p>
          <div className="field">
            <label htmlFor="s-name">الاسم</label>
            <input id="s-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="اسمك أو اسم متجرك" autoComplete="name" />
          </div>
          <div className="field">
            <label htmlFor="s-email">البريد الإلكتروني</label>
            <input id="s-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@store.com" autoComplete="email" />
          </div>
          <div className="field">
            <label htmlFor="s-pass">كلمة المرور</label>
            <input id="s-pass" className="input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="6 أحرف على الأقل" autoComplete="new-password" />
          </div>
          <label className="check">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>أوافق على <Link to="/terms" className="underlined">شروط الخدمة</Link> و<Link to="/privacy" className="underlined">سياسة الخصوصية</Link>.</span>
          </label>
          {err && <div className="field__err">{err}</div>}
          {notice && <div className="field__ok" style={{ marginTop: 10, padding: '10px 12px', borderRadius: 10, background: '#E7F0E6', color: '#2F5B34', fontSize: '.85rem', lineHeight: 1.7, textAlign: 'center' }}>{notice}</div>}
          <button className="btn btn--clay btn--block" type="submit" disabled={busy}>{busy ? 'جارٍ الإنشاء…' : 'ابدأ التجربة المجانية'}</button>
          <p className="small muted center">لديك حساب؟ <Link to="/login" className="underlined">تسجيل الدخول</Link></p>
        </form>
      </div>
      <Aside />
    </div>
  )
}
