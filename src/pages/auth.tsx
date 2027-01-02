import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Link, useNav, useT, L, tNow, localPath, currentLang } from '../i18n'
import { Brand } from '../components'
import { captchaPrepare, captchaReset, captchaToken, googleEnabled, takeSessionEnded, useCloud, type Sb } from '../cloud'

/** The ?src= tag this visitor arrived with (kept by App's Source), so a post can be measured against the accounts it
 * brought. Empty when there is none: the account is created without it rather than with a blank. */
function srcTag() {
  try { return (localStorage.getItem('sadara.src') || '').slice(0, 40) } catch (e) { return '' }
}

/** Google's own mark (brand colours are Google's, not ours). */
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    </svg>
  )
}

/**
 * "Continue with Google" through Supabase's own Google sign-in. It only shows once Google is switched on in
 * Supabase. The return address is fixed to this site's /login (never taken from the URL, so it cannot be used
 * to send someone elsewhere); cloud.js reads the session from it, clears the token and opens the app.
 */
/**
 * True while a sign-in that came back from Google or an email link is still being exchanged. cloud.js owns that
 * work; the page reads its flag so the form is not shown as idle (and cannot be pressed again) during the wait.
 */
function useAuthArrival(): { waiting: boolean; failed: string } {
  const read = () => {
    const c = (window as unknown as { SadaraCloud?: { authPending?: () => boolean; authFailed?: () => string } }).SadaraCloud
    return { waiting: !!(c && c.authPending && c.authPending()), failed: String((c && c.authFailed && c.authFailed()) || '') }
  }
  const [state, setState] = useState(read)
  useEffect(() => {
    const sync = () => setState(read())
    sync()
    const id = window.setInterval(sync, 250)
    window.addEventListener('sd:authstate', sync)
    const stop = window.setTimeout(() => window.clearInterval(id), 30000)
    return () => { window.clearInterval(id); window.clearTimeout(stop); window.removeEventListener('sd:authstate', sync) }
  }, [])
  return state
}

const OWN_GOOGLE_ORIGIN = 'https://studio.sadara-ai.com'

function GoogleButton({ sb, onBusyChange }: { sb: Sb | null; onBusyChange: (b: boolean) => void }) {
  const t = useT()
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const watch = useRef<number | null>(null)
  useEffect(() => { let alive = true; googleEnabled().then((v) => { if (alive) setOn(v) }); return () => { alive = false } }, [])
  useEffect(() => () => { if (watch.current) window.clearTimeout(watch.current) }, [])
  if (!on) return null
  const go = async () => {
    if (!sb) { setErr(t(ERR.net)); return }
    // a second press must do nothing: the button is disabled, and this guard covers a press in the same tick
    if (busy) return
    setBusy(true); setErr('')
    onBusyChange(true)
    // if the browser never leaves this page (a blocked redirect, a dead network), say so instead of spinning for ever
    if (watch.current) window.clearTimeout(watch.current)
    watch.current = window.setTimeout(() => {
      setBusy(false)
      onBusyChange(false)
      setErr(t('تعذّر فتح تسجيل الدخول عبر Google. حاول مرة أخرى.', 'Could not open Google sign-in. Please try again.'))
    }, 20000)
    if (window.location.origin === OWN_GOOGLE_ORIGIN) {
      // our own Google flow (functions/auth/google): Google's screen names this site, not Supabase.
      // The raw nonce stays in this tab; Google only sees its hash, and Supabase checks the pair.
      try {
        const raw = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('')
        const dig = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
        const hashed = Array.from(new Uint8Array(dig), (b) => b.toString(16).padStart(2, '0')).join('')
        sessionStorage.setItem('sadara.gnonce', raw)
        window.location.assign(`/auth/google/start?n=${hashed}&lang=${currentLang()}`)
        return
      } catch { /* fall through to Supabase's own Google sign-in */ }
    }
    const r = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + localPath('/login'), queryParams: { prompt: 'select_account' } },
    }).catch(() => ({ error: true }))
    if (r && r.error) { setBusy(false); onBusyChange(false); setErr(t('تعذّر فتح تسجيل الدخول عبر Google. حاول مرة أخرى.', 'Could not open Google sign-in. Please try again.')) }
  }
  return (
    <>
      <button type="button" className="btn btn--ghost btn--block btn--google" onClick={go} disabled={busy} aria-busy={busy}>
        {busy ? <span className="spin" aria-hidden="true" /> : <GoogleMark />}
        {busy ? t('جارٍ تسجيل الدخول…', 'Signing you in…') : t('المتابعة عبر Google', 'Continue with Google')}
      </button>
      {err && <div className="field__err">{err}</div>}
      <div className="auth__or"><span>{t('أو بالبريد الإلكتروني', 'or with email')}</span></div>
    </>
  )
}

/** Turns Supabase's English auth errors into the one line the visitor can act on. */
function authError(msg: string): string {
  const m = (msg || '').toLowerCase()
  if (m.includes('captcha')) return tNow('تعذّر التحقق الأمني من المتصفح. حدّث الصفحة ثم حاول مرة أخرى.', 'The browser security check failed. Refresh the page, then try again.')
  // never say which part was wrong: that would tell a stranger which emails have accounts
  if (m.includes('invalid login')) return tNow('البريد الإلكتروني أو كلمة المرور غير صحيحة. إن أنشأت حسابك عبر Google فاستخدم «المتابعة عبر Google».', 'The email or password is incorrect. If you created your account with Google, use "Continue with Google".')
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
        <li>{t('5 صور مجانية عند التسجيل، بدون بطاقة', '5 free images when you sign up, no card needed')}</li>
        <li>{t('جودة HD و2K و4K، بمقاس كل منصة', 'HD, 2K or 4K, sized for every platform')}</li>
        <li>{t('بالعربية والإنجليزية، من الرفع حتى التنزيل', 'In Arabic or English, from upload to download')}</li>
      </ul>
    </aside>
  )
}

export function Login() {
  const nav = useNav()
  const t = useT()
  const { status, sb } = useCloud()
  const arrival = useAuthArrival()
  const [googleBusy, setGoogleBusy] = useState(false)
  const blocked = googleBusy || arrival.waiting
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  // a session that ended on its own says so here, instead of the user finding an empty login form
  const [ended] = useState(() => takeSessionEnded())

  useEffect(() => { if (status === 'in') nav('/app', { replace: true }) }, [status, nav])
  useEffect(() => { captchaPrepare() }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!email.includes('@')) return setErr(t(ERR.email))
    if (pass.length < 6) return setErr(t(ERR.pass))
    if (!sb) return setErr(t(ERR.net))
    setBusy(true)
    try {
      const captcha = await captchaToken()
      const r = await sb.auth.signInWithPassword({ email: email.trim(), password: pass, options: { captchaToken: captcha } })
      if (r && r.error) { setErr(authError(r.error.message)); return }
      nav('/app', { replace: true })
    } catch {
      setErr(t('تعذّر تسجيل الدخول. أعد المحاولة.', 'Could not sign in. Try again.'))
    } finally {
      captchaReset()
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
          {ended && <div className="notice notice--warn" role="status" style={{ marginBottom: 14 }}>{t('انتهت جلستك. سجّل الدخول من جديد لتكمل من حيث توقفت.', 'Your session ended. Sign in again to pick up where you left off.')}</div>}
          {arrival.waiting && (
            <div className="auth__wait" role="status" aria-live="polite">
              <span className="spin" aria-hidden="true" />
              <b>{t('جارٍ تسجيل الدخول…', 'Signing you in…')}</b>
              <span className="small muted">{t('لحظات وندخلك على حسابك.', 'One moment while we open your account.')}</span>
            </div>
          )}
          <GoogleButton sb={sb} onBusyChange={setGoogleBusy} />
          <div className="field">
            <label htmlFor="email">{t('البريد الإلكتروني', 'Email')}</label>
            <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@store.com" autoComplete="email" disabled={blocked || busy} />
          </div>
          <div className="field">
            <label htmlFor="pass">{t('كلمة المرور', 'Password')}</label>
            <input id="pass" className="input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="••••••••" autoComplete="current-password" disabled={blocked || busy} />
          </div>
          {(err || arrival.failed) && <div className="field__err">{err || arrival.failed}</div>}
          <div className="row between">
            <label className="check"><input type="checkbox" disabled={blocked || busy} /> {t('تذكّرني', 'Remember me')}</label>
            <Link to="/forgot" state={{ email: email.trim() }} className="small underlined">{t('نسيت كلمة المرور؟', 'Forgot your password?')}</Link>
          </div>
          <div data-captcha className="captcha" />
          <button className="btn btn--clay btn--block" type="submit" disabled={busy || blocked}>{busy ? <><span className="spin" aria-hidden="true" />{t('جارٍ تسجيل الدخول…', 'Signing you in…')}</> : t('تسجيل الدخول', 'Sign in')}</button>
          <p className="small muted center">{t('ليس لديك حساب؟', 'No account yet?')} <Link to="/signup" className="underlined">{t('ابدأ مجاناً', 'Start free')}</Link></p>
        </form>
      </div>
      <Aside />
    </div>
  )
}

/**
 * Forgot password: Supabase emails a recovery link (Studio's "reset password" template). The link signs the
 * person in on /login; cloud.js then opens Settings → Password, which skips "current password" for that tab.
 * The answer is the same whether or not the email has an account, so the page cannot be used to probe emails.
 */
export function Forgot() {
  const nav = useNav()
  const t = useT()
  const { status, sb } = useCloud()
  const loc = useLocation()
  const [email, setEmail] = useState(() => {
    const s = loc.state as { email?: unknown } | null
    return s && typeof s.email === 'string' ? s.email : ''
  })
  const [err, setErr] = useState('')
  const [sent, setSent] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (status === 'in') nav('/app/settings', { replace: true }) }, [status, nav])
  useEffect(() => { captchaPrepare() }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!email.includes('@')) return setErr(t(ERR.email))
    if (!sb) return setErr(t(ERR.net))
    setBusy(true)
    try {
      const captcha = await captchaToken()
      const r = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + localPath('/login'), captchaToken: captcha })
      const m = (r && r.error && r.error.message || '').toLowerCase()
      if (m.includes('captcha')) { setErr(authError(m)); return }
      if (m.includes('rate limit') || m.includes('seconds') || (r && r.error && (r.error as { status?: number }).status === 429)) {
        setErr(t('طلبت رابطاً قبل قليل. انتظر دقيقة ثم حاول مرة أخرى.', 'You asked for a link a moment ago. Wait a minute, then try again.'))
        return
      }
      // any other answer (including "no such user") gets the same message
      setSent(email.trim())
    } catch {
      setErr(t(ERR.net))
    } finally {
      captchaReset()
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth__panel">
        <div style={{ marginBottom: 26 }}><Brand /></div>
        <form className="auth__form" onSubmit={submit}>
          <h1 style={{ fontSize: '1.9rem' }}>{t('استعادة كلمة المرور', 'Reset your password')}</h1>
          <p className="small muted">{t('اكتب بريد حسابك، ونرسل لك رابطاً تدخل به وتختار كلمة مرور جديدة.', 'Enter your account email and we will send you a link to sign in and choose a new password.')}</p>
          {sent ? (
            <div className="notice" role="status">
              {t('إن كان لهذا البريد حساب لدينا، فستصلك رسالة خلال دقائق على ', 'If this email has an account, a message will arrive within minutes at ')}
              <b dir="ltr">{sent}</b>
              {t('. افتح الرابط فيها من هذا المتصفح. لم تصلك؟ تحقّق من مجلد الرسائل غير المرغوبة.', '. Open its link in this browser. Nothing yet? Check your spam folder.')}
            </div>
          ) : (
            <>
              <div className="field">
                <label htmlFor="email">{t('البريد الإلكتروني', 'Email')}</label>
                <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@store.com" autoComplete="email" autoFocus />
              </div>
              {err && <div className="field__err" role="status">{err}</div>}
              <div data-captcha className="captcha" />
              <button className="btn btn--clay btn--block" type="submit" disabled={busy}>{busy ? t('جارٍ الإرسال…', 'Sending…') : t('أرسل رابط الاستعادة', 'Send the reset link')}</button>
            </>
          )}
          {sent && <button className="btn btn--ghost btn--block" type="button" onClick={() => { setSent(''); setErr('') }}>{t('أرسل إلى بريد آخر', 'Use another email')}</button>}
          <p className="small muted center">{t('تذكّرت كلمة المرور؟', 'Remembered it?')} <Link to="/login" className="underlined">{t('تسجيل الدخول', 'Sign in')}</Link></p>
          <p className="small muted center">{t('أنشأت حسابك عبر Google؟ لا تحتاج كلمة مرور، استخدم «المتابعة عبر Google» في صفحة الدخول.', 'Created your account with Google? You need no password: use "Continue with Google" on the sign-in page.')}</p>
        </form>
      </div>
      <Aside />
    </div>
  )
}

export function Signup() {
  const nav = useNav()
  const t = useT()
  const arrival = useAuthArrival()
  const [googleBusy, setGoogleBusy] = useState(false)
  const blocked = googleBusy || arrival.waiting
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [agree, setAgree] = useState(false)
  const [err, setErr] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const { status, sb } = useCloud()

  useEffect(() => { if (status === 'in') nav('/app', { replace: true }) }, [status, nav])
  useEffect(() => { captchaPrepare() }, [])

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
      const captcha = await captchaToken()
      const src = srcTag()
      const r = await sb.auth.signUp({ email: email.trim(), password: pass, options: { data: { full_name: name.trim(), ...(src ? { signup_src: src } : {}) }, captchaToken: captcha } })
      if (r && r.error) { setErr(authError(r.error.message)); return }
      // with email confirmation on, a sign-up for an existing email "succeeds" with no identities and sends nothing
      const ids = r?.data?.user?.identities
      if (Array.isArray(ids) && ids.length === 0) {
        setErr(t('هذا البريد مسجّل لدينا بالفعل. سجّل الدخول بدلاً من إنشاء حساب جديد، وإن أنشأته عبر Google فاستخدم «المتابعة عبر Google».', 'This email already has an account. Sign in instead, and if you created it with Google, use "Continue with Google".'))
        return
      }
      if (r && r.data && r.data.session) { nav('/app', { replace: true }); return }
      setNotice(t('أنشأنا حسابك. افتح رسالة التأكيد في بريدك ثم سجّل الدخول.', 'Your account is ready. Open the confirmation email in your inbox, then sign in.'))
    } catch {
      setErr(t('تعذّر إنشاء الحساب. أعد المحاولة.', 'Could not create the account. Try again.'))
    } finally {
      captchaReset()
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth__panel">
        <div style={{ marginBottom: 26 }}><Brand /></div>
        <form className="auth__form" onSubmit={submit}>
          <h1 style={{ fontSize: '1.9rem' }}>{t('أنشئ حسابك', 'Create your account')}</h1>
          <p className="small muted">{t('5 صور مجانية عند التسجيل، بدون بطاقة.', '5 free images when you sign up, no card needed.')}</p>
          {arrival.waiting && (
            <div className="auth__wait" role="status" aria-live="polite">
              <span className="spin" aria-hidden="true" />
              <b>{t('جارٍ تسجيل الدخول…', 'Signing you in…')}</b>
              <span className="small muted">{t('لحظات وندخلك على حسابك.', 'One moment while we open your account.')}</span>
            </div>
          )}
          <GoogleButton sb={sb} onBusyChange={setGoogleBusy} />
          <div className="field">
            <label htmlFor="s-name">{t('الاسم', 'Name')}</label>
            <input id="s-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('اسمك أو اسم متجرك', 'Your name or your store name')} autoComplete="name" disabled={blocked || busy} />
          </div>
          <div className="field">
            <label htmlFor="s-email">{t('البريد الإلكتروني', 'Email')}</label>
            <input id="s-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@store.com" autoComplete="email" disabled={blocked || busy} />
          </div>
          <div className="field">
            <label htmlFor="s-pass">{t('كلمة المرور', 'Password')}</label>
            <input id="s-pass" className="input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder={t('6 أحرف على الأقل', 'At least 6 characters')} autoComplete="new-password" disabled={blocked || busy} />
          </div>
          <label className="check">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} disabled={blocked || busy} />
            <span>{t('أوافق على', 'I agree to the')} <Link to="/terms" className="underlined">{t('شروط الخدمة', 'Terms of Service')}</Link>{t(' و', ' and the ')}<Link to="/privacy" className="underlined">{t('سياسة الخصوصية', 'Privacy Policy')}</Link>.</span>
          </label>
          {(err || arrival.failed) && <div className="field__err">{err || arrival.failed}</div>}
          {notice && <div className="field__ok" style={{ marginTop: 10, padding: '10px 12px', borderRadius: 10, background: '#E7F0E6', color: '#2F5B34', fontSize: '.85rem', lineHeight: 1.7, textAlign: 'center' }}>{notice}</div>}
          <div data-captcha className="captcha" />
          <button className="btn btn--clay btn--block" type="submit" disabled={busy || blocked}>{busy ? <><span className="spin" aria-hidden="true" />{t('جارٍ الإنشاء…', 'Creating…')}</> : t('ابدأ التجربة المجانية', 'Start your free trial')}</button>
          <p className="small muted center">{t('لديك حساب؟', 'Have an account?')} <Link to="/login" className="underlined">{t('تسجيل الدخول', 'Sign in')}</Link></p>
        </form>
      </div>
      <Aside />
    </div>
  )
}
