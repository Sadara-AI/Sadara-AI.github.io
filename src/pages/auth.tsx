import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Brand } from '../components'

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
        <li>1200 رصيد في الباقة الاحترافية</li>
        <li>جودة حتى 4K في باقة الأعمال</li>
        <li>بدون بطاقة عند التجربة</li>
      </ul>
    </aside>
  )
}

export function Login() {
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.includes('@')) return setErr('أدخل بريداً إلكترونياً صحيحاً.')
    if (pass.length < 6) return setErr('كلمة المرور يجب أن تكون 6 أحرف على الأقل.')
    nav('/app')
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
          <button className="btn btn--clay btn--block" type="submit">تسجيل الدخول</button>
          <p className="small muted center">ليس لديك حساب؟ <Link to="/signup" className="underlined">ابدأ مجاناً</Link></p>
          <p className="tiny muted center">نسخة تجريبية: أي بريد صحيح وكلمة مرور من 6 أحرف تفتح لوحة التحكم.</p>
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

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (name.trim().length < 2) return setErr('أدخل اسمك.')
    if (!email.includes('@')) return setErr('أدخل بريداً إلكترونياً صحيحاً.')
    if (pass.length < 6) return setErr('كلمة المرور يجب أن تكون 6 أحرف على الأقل.')
    if (!agree) return setErr('للمتابعة، وافق على الشروط وسياسة الخصوصية.')
    nav('/app')
  }

  return (
    <div className="auth">
      <div className="auth__panel">
        <div style={{ marginBottom: 26 }}><Brand /></div>
        <form className="auth__form" onSubmit={submit}>
          <h1 style={{ fontSize: '1.9rem' }}>أنشئ حسابك</h1>
          <p className="small muted">3 أيام على باقة Pro مجاناً، بدون بطاقة.</p>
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
          <button className="btn btn--clay btn--block" type="submit">ابدأ التجربة المجانية</button>
          <p className="small muted center">لديك حساب؟ <Link to="/login" className="underlined">تسجيل الدخول</Link></p>
        </form>
      </div>
      <Aside />
    </div>
  )
}
