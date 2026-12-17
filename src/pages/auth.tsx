import { useEffect, useState } from 'react'
import { Link, useNav, useT, L, tNow } from '../i18n'
import { Brand } from '../components'
import { useCloud } from '../cloud'

/** Turns Supabase's English auth errors into the one line the visitor can act on. */
function authError(msg: string): string {
  const m = (msg || '').toLowerCase()
  if (m.includes('invalid login')) return tNow('البريد أو كلمة المرور غير صحيحة.', 'Wrong email or password.')
  if (m.includes('not confirmed')) return tNow('لم يُؤكَّد بريدك بعد. افتح رسالة التأكيد ثم سجّل الدخول.', 'Your email is not confirmed yet. Open the confirmation email, then sign in.')
  if (m.includes('already registered') || m.includes('already been registered')) return tNow('هذا البريد مسجّل بالفعل. سجّل الدخول بدلاً من ذلك.', 'This email is already registered. Sign in instead.')
  if (m.includes('rate limit') || m.includes('too many')) return tNow('محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.', 'Too many attempts. Wait a moment, then try again.')
  if (m.includes('password')) return tNow('كلمة المرور غير مقبولة. جرّب كلمة أقوى من 8 أحرف.', 'That password is not accepted. Try a stronger one, longer than 8 characters.')
  return tNow('تعذّر إكمال الطلب. أعد المحاولة.', 'We could not complete the request. Try again.')
}

const ERR = {
  email: L('أدخل بريداً إلكترونياً صحيحاً.', 'Enter a valid email address.'),
  pass: L('كلمة المرور يجب أن تكون 6 أحرف على الأقل.', 'The password must be at least 6 characters.'),
  net: L('تعذّر الاتصال بالخدمة. تحقّق من الشبكة وأعد المحاولة.', 'Could not reach the service. Check your connection and try again.'),
}

function Aside() {
  const t = useT()
  return (
    <aside className="auth__aside">
      <Brand dark />
      <div>
        <p className="quote">{t('صورة منتج واحدة تكفي لتبدأ تشكيلتك على عارضين، بخلفيات وكادرات جاهزة للنشر.', 'One product photo is all you need to start your collection on models, with backgrounds and framing ready to publish.')}</p>
      </div>
      <ul className="checklist checklist--pine small" style={{ color: 'rgba(247,244,239,.85)' }}>
        <li>{t('صورة واحدة مجانية عند التسجيل، بدون بطاقة', 'One free image when you sign up, no card needed')}</li>
        <li>{t('صور بدقة 1752×2336 بكسل، جاهزة للكتالوج', 'Images at 1752×2336 pixels, ready for your catalog')}</li>
        <li>{t('واجهة عربية من الرفع حتى التنزيل', 'An Arabic interface from upload to download')}</li>
      </ul>
    </aside>
  )
}

export function Login() {
  const nav = useNav()
  const t = useT()
  const { status, sb } = useCloud()
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (status === 'in') nav('/app', { replace: true }) }, [status, nav])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!email.includes('@')) return setErr(t(ERR.email))
    if (pass.length < 6) return setErr(t(ERR.pass))
    if (!sb) return setErr(t(ERR.net))
    setBusy(true)
    try {
      const r = await sb.auth.signInWithPassword({ email: email.trim(), password: pass })
      if (r && r.error) { setErr(authError(r.error.message)); return }
      nav('/app', { replace: true })
    } catch {
      setErr(t('تعذّر تسجيل الدخول. أعد المحاولة.', 'Could not sign in. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth__panel">
        <div style={{ marginBottom: 26 }}><Brand /></div>
        <form className="auth__form" onSubmit={submit}>
          <h1 style={{ fontSize: '1.9rem' }}>{t('أهلاً بعودتك', 'Welcome back')}</h1>
          <p className="small muted">{t('سجّل الدخول لمتابعة جلساتك وصورك.', 'Sign in to pick up your sessions and images.')}</p>
          <div className="field">
            <label htmlFor="email">{t('البريد الإلكتروني', 'Email')}</label>
            <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@store.com" autoComplete="email" />
          </div>
          <div className="field">
            <label htmlFor="pass">{t('كلمة المرور', 'Password')}</label>
            <input id="pass" className="input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
          </div>
          {err && <div className="field__err">{err}</div>}
          <div className="row between">
            <label className="check"><input type="checkbox" /> {t('تذكّرني', 'Remember me')}</label>
            <Link to="/help" className="small underlined">{t('نسيت كلمة المرور؟', 'Forgot your password?')}</Link>
          </div>
          <button className="btn btn--clay btn--block" type="submit" disabled={busy}>{busy ? t('جارٍ الدخول…', 'Signing in…') : t('تسجيل الدخول', 'Sign in')}</button>
          <p className="small muted center">{t('ليس لديك حساب؟', 'No account yet?')} <Link to="/signup" className="underlined">{t('ابدأ مجاناً', 'Start free')}</Link></p>
        </form>
      </div>
      <Aside />
    </div>
  )
}

export function Signup() {
  const nav = useNav()
  const t = useT()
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
    if (name.trim().length < 2) return setErr(t('أدخل اسمك.', 'Enter your name.'))
    if (!email.includes('@')) return setErr(t(ERR.email))
    if (pass.length < 6) return setErr(t(ERR.pass))
    if (!agree) return setErr(t('للمتابعة، وافق على الشروط وسياسة الخصوصية.', 'To continue, accept the terms and the privacy policy.'))
    if (!sb) return setErr(t(ERR.net))
    setBusy(true)
    try {
      const r = await sb.auth.signUp({ email: email.trim(), password: pass, options: { data: { full_name: name.trim() } } })
      if (r && r.error) { setErr(authError(r.error.message)); return }
      if (r && r.data && r.data.session) { nav('/app', { replace: true }); return }
      setNotice(t('أنشأنا حسابك. افتح رسالة التأكيد في بريدك ثم سجّل الدخول.', 'Your account is ready. Open the confirmation email in your inbox, then sign in.'))
    } catch {
      setErr(t('تعذّر إنشاء الحساب. أعد المحاولة.', 'Could not create the account. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth__panel">
        <div style={{ marginBottom: 26 }}><Brand /></div>
        <form className="auth__form" onSubmit={submit}>
          <h1 style={{ fontSize: '1.9rem' }}>{t('أنشئ حسابك', 'Create your account')}</h1>
          <p className="small muted">{t('صورة واحدة مجاناً عند التسجيل، بدون بطاقة.', 'One free image when you sign up, no card needed.')}</p>
          <div className="field">
            <label htmlFor="s-name">{t('الاسم', 'Name')}</label>
            <input id="s-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('اسمك أو اسم متجرك', 'Your name or your store name')} autoComplete="name" />
          </div>
          <div className="field">
            <label htmlFor="s-email">{t('البريد الإلكتروني', 'Email')}</label>
            <input id="s-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@store.com" autoComplete="email" />
          </div>
          <div className="field">
            <label htmlFor="s-pass">{t('كلمة المرور', 'Password')}</label>
            <input id="s-pass" className="input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder={t('6 أحرف على الأقل', 'At least 6 characters')} autoComplete="new-password" />
          </div>
          <label className="check">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>{t('أوافق على', 'I agree to the')} <Link to="/terms" className="underlined">{t('شروط الخدمة', 'Terms of Service')}</Link>{t(' و', ' and the ')}<Link to="/privacy" className="underlined">{t('سياسة الخصوصية', 'Privacy Policy')}</Link>.</span>
          </label>
          {err && <div className="field__err">{err}</div>}
          {notice && <div className="field__ok" style={{ marginTop: 10, padding: '10px 12px', borderRadius: 10, background: '#E7F0E6', color: '#2F5B34', fontSize: '.85rem', lineHeight: 1.7, textAlign: 'center' }}>{notice}</div>}
          <button className="btn btn--clay btn--block" type="submit" disabled={busy}>{busy ? t('جارٍ الإنشاء…', 'Creating…') : t('ابدأ التجربة المجانية', 'Start your free trial')}</button>
          <p className="small muted center">{t('لديك حساب؟', 'Have an account?')} <Link to="/login" className="underlined">{t('تسجيل الدخول', 'Sign in')}</Link></p>
        </form>
      </div>
      <Aside />
    </div>
  )
}
