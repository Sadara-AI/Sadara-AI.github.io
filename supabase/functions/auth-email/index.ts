
// Sends Supabase auth mail ourselves so every message carries Reply-To: info@sadara-ai.com.
// Templates come from the project's own auth config, so the body and footer stay exactly as they are;
// the only header we add is Reply-To. From stays hello@sadara-ai.com.
const TEMPLATES: Record<string, { subject: string; content: string }> = {"confirmation": {"content": "<!DOCTYPE html>\n<html lang=\"ar\" dir=\"rtl\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<meta name=\"color-scheme\" content=\"light\">\n<title>أكّد بريدك في استوديو صدارة</title>\n</head>\n<body dir=\"rtl\" style=\"margin:0;padding:0;background:#f5f3ef;\">\n<table role=\"presentation\" dir=\"rtl\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"background:#f5f3ef;\">\n<tr><td align=\"center\" style=\"padding:32px 16px;\">\n  <table role=\"presentation\" dir=\"rtl\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"max-width:520px;background:#ffffff;border:1px solid #eae7e2;border-radius:12px;\">\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:24px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <a href=\"https://studio.sadara-ai.com\" style=\"font-size:20px;font-weight:800;color:#292724;text-decoration:none;border-bottom:2px solid #b4462a;padding-bottom:2px;\">استوديو صدارة</a>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:22px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <h1 style=\"margin:0 0 10px;font-size:20px;line-height:1.6;color:#292724;\">أكّد بريدك الإلكتروني</h1>\n      <p style=\"margin:0;font-size:15px;line-height:1.9;color:#4a4640;\">اضغط الزر لتأكيد بريدك وتفعيل حسابك في استوديو صدارة. بعدها تبدأ بـ 5 صور مجانية، بدون بطاقة.</p>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:22px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <a href=\"{{ .ConfirmationURL }}\" style=\"display:inline-block;padding:12px 28px;background:#b4462a;color:#ffffff;border-radius:8px;text-decoration:none;font-size:15px;font-weight:700;\">تأكيد البريد</a>\n    </td></tr>\n    <tr><td dir=\"ltr\" align=\"left\" style=\"padding:22px 28px 0;font-family:'Segoe UI',Arial,sans-serif;text-align:left;\">\n      <p style=\"margin:0;font-size:13px;line-height:1.7;color:#78726a;\">Confirm your email to activate your Sadara Studio account. You then start with 5 free images, no card needed. <a href=\"{{ .ConfirmationURL }}\" style=\"color:#b4462a;\">Confirm email</a></p>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:20px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <p style=\"margin:0;font-size:12px;line-height:1.8;color:#78726a;\">إن لم يعمل الزر، انسخ هذا الرابط في المتصفح:</p>\n      <p dir=\"ltr\" style=\"margin:4px 0 0;font-size:12px;line-height:1.6;color:#8f3520;word-break:break-all;text-align:left;\"><a href=\"{{ .ConfirmationURL }}\" style=\"color:#8f3520;\">{{ .ConfirmationURL }}</a></p>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:24px 28px 24px;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <p style=\"margin:0;padding-top:16px;border-top:1px solid #eae7e2;font-size:12px;line-height:1.8;color:#78726a;\">\n        الرابط صالح لمرة واحدة. إن لم تنشئ حساباً في استوديو صدارة، تجاهل هذه الرسالة.<br>\n        <span dir=\"ltr\">The link works once. If you did not sign up for Sadara Studio, ignore this email.</span><br>\n        <a href=\"https://studio.sadara-ai.com\" style=\"color:#78726a;\">studio.sadara-ai.com</a> · <a href=\"mailto:info@sadara-ai.com\" style=\"color:#78726a;\">info@sadara-ai.com</a>\n      </p>\n    </td></tr>\n  </table>\n</td></tr>\n</table>\n</body>\n</html>\n", "subject": "أكّد بريدك في استوديو صدارة"}, "email_change": {"content": "<!DOCTYPE html>\n<html lang=\"ar\" dir=\"rtl\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<meta name=\"color-scheme\" content=\"light\">\n<title>تأكيد تغيير البريد الإلكتروني في استوديو صدارة</title>\n</head>\n<body dir=\"rtl\" style=\"margin:0;padding:0;background:#f5f3ef;\">\n<table role=\"presentation\" dir=\"rtl\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"background:#f5f3ef;\">\n<tr><td align=\"center\" style=\"padding:32px 16px;\">\n  <table role=\"presentation\" dir=\"rtl\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"max-width:520px;background:#ffffff;border:1px solid #eae7e2;border-radius:12px;\">\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:24px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <a href=\"https://studio.sadara-ai.com\" style=\"font-size:20px;font-weight:800;color:#292724;text-decoration:none;border-bottom:2px solid #b4462a;padding-bottom:2px;\">استوديو صدارة</a>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:22px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <h1 style=\"margin:0 0 10px;font-size:20px;line-height:1.6;color:#292724;\">تأكيد البريد الجديد</h1>\n      <p style=\"margin:0;font-size:15px;line-height:1.9;color:#4a4640;\">طلبت تغيير بريد حسابك في استوديو صدارة إلى <span dir=\"ltr\">{{ .NewEmail }}</span>. اضغط الزر لتأكيد التغيير.</p>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:22px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <a href=\"{{ .ConfirmationURL }}\" style=\"display:inline-block;padding:12px 28px;background:#b4462a;color:#ffffff;border-radius:8px;text-decoration:none;font-size:15px;font-weight:700;\">تأكيد التغيير</a>\n    </td></tr>\n    <tr><td dir=\"ltr\" align=\"left\" style=\"padding:22px 28px 0;font-family:'Segoe UI',Arial,sans-serif;text-align:left;\">\n      <p style=\"margin:0;font-size:13px;line-height:1.7;color:#78726a;\">You asked to change your Sadara Studio email to {{ .NewEmail }}. Use the button to confirm. <a href=\"{{ .ConfirmationURL }}\" style=\"color:#b4462a;\">Confirm change</a></p>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:20px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <p style=\"margin:0;font-size:12px;line-height:1.8;color:#78726a;\">إن لم يعمل الزر، انسخ هذا الرابط في المتصفح:</p>\n      <p dir=\"ltr\" style=\"margin:4px 0 0;font-size:12px;line-height:1.6;color:#8f3520;word-break:break-all;text-align:left;\"><a href=\"{{ .ConfirmationURL }}\" style=\"color:#8f3520;\">{{ .ConfirmationURL }}</a></p>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:24px 28px 24px;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <p style=\"margin:0;padding-top:16px;border-top:1px solid #eae7e2;font-size:12px;line-height:1.8;color:#78726a;\">\n        إن لم تطلب هذا التغيير، تجاهل الرسالة وراسلنا على info@sadara-ai.com.<br>\n        <span dir=\"ltr\">If you did not ask for this change, ignore this email and contact info@sadara-ai.com.</span><br>\n        <a href=\"https://studio.sadara-ai.com\" style=\"color:#78726a;\">studio.sadara-ai.com</a> · <a href=\"mailto:info@sadara-ai.com\" style=\"color:#78726a;\">info@sadara-ai.com</a>\n      </p>\n    </td></tr>\n  </table>\n</td></tr>\n</table>\n</body>\n</html>\n", "subject": "تأكيد تغيير البريد الإلكتروني في استوديو صدارة"}, "invite": {"content": "<h2>You've been invited</h2>\n\n<p>You've been invited to create an account. Follow the link below to accept.</p>\n<p><a href=\"{{ .ConfirmationURL }}\">Accept invitation</a></p>", "subject": "You've been invited"}, "magic_link": {"content": "<!DOCTYPE html>\n<html lang=\"ar\" dir=\"rtl\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<meta name=\"color-scheme\" content=\"light\">\n<title>رابط الدخول إلى استوديو صدارة</title>\n</head>\n<body dir=\"rtl\" style=\"margin:0;padding:0;background:#f5f3ef;\">\n<table role=\"presentation\" dir=\"rtl\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"background:#f5f3ef;\">\n<tr><td align=\"center\" style=\"padding:32px 16px;\">\n  <table role=\"presentation\" dir=\"rtl\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"max-width:520px;background:#ffffff;border:1px solid #eae7e2;border-radius:12px;\">\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:24px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <a href=\"https://studio.sadara-ai.com\" style=\"font-size:20px;font-weight:800;color:#292724;text-decoration:none;border-bottom:2px solid #b4462a;padding-bottom:2px;\">استوديو صدارة</a>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:22px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <h1 style=\"margin:0 0 10px;font-size:20px;line-height:1.6;color:#292724;\">رابط الدخول إلى حسابك</h1>\n      <p style=\"margin:0;font-size:15px;line-height:1.9;color:#4a4640;\">اضغط الزر لتسجيل الدخول إلى استوديو صدارة.</p>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:22px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <a href=\"{{ .ConfirmationURL }}\" style=\"display:inline-block;padding:12px 28px;background:#b4462a;color:#ffffff;border-radius:8px;text-decoration:none;font-size:15px;font-weight:700;\">تسجيل الدخول</a>\n    </td></tr>\n    <tr><td dir=\"ltr\" align=\"left\" style=\"padding:22px 28px 0;font-family:'Segoe UI',Arial,sans-serif;text-align:left;\">\n      <p style=\"margin:0;font-size:13px;line-height:1.7;color:#78726a;\">Use the button to sign in to Sadara Studio. <a href=\"{{ .ConfirmationURL }}\" style=\"color:#b4462a;\">Sign in</a></p>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:20px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <p style=\"margin:0;font-size:12px;line-height:1.8;color:#78726a;\">إن لم يعمل الزر، انسخ هذا الرابط في المتصفح:</p>\n      <p dir=\"ltr\" style=\"margin:4px 0 0;font-size:12px;line-height:1.6;color:#8f3520;word-break:break-all;text-align:left;\"><a href=\"{{ .ConfirmationURL }}\" style=\"color:#8f3520;\">{{ .ConfirmationURL }}</a></p>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:24px 28px 24px;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <p style=\"margin:0;padding-top:16px;border-top:1px solid #eae7e2;font-size:12px;line-height:1.8;color:#78726a;\">\n        الرابط صالح لمرة واحدة ولمدة قصيرة. إن لم تطلبه، تجاهل هذه الرسالة.<br>\n        <span dir=\"ltr\">The link works once and expires soon. If you did not ask for it, ignore this email.</span><br>\n        <a href=\"https://studio.sadara-ai.com\" style=\"color:#78726a;\">studio.sadara-ai.com</a> · <a href=\"mailto:info@sadara-ai.com\" style=\"color:#78726a;\">info@sadara-ai.com</a>\n      </p>\n    </td></tr>\n  </table>\n</td></tr>\n</table>\n</body>\n</html>\n", "subject": "رابط الدخول إلى استوديو صدارة"}, "reauthentication": {"content": "<h2>Your verification code</h2>\n\n<p>Use the code below to verify your identity. It expires shortly.</p>\n\n<p>{{ .Token }}</p>", "subject": "{{ .Token }} is your verification code"}, "recovery": {"content": "<!DOCTYPE html>\n<html lang=\"ar\" dir=\"rtl\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<meta name=\"color-scheme\" content=\"light\">\n<title>إعادة تعيين كلمة المرور في استوديو صدارة</title>\n</head>\n<body dir=\"rtl\" style=\"margin:0;padding:0;background:#f5f3ef;\">\n<table role=\"presentation\" dir=\"rtl\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"background:#f5f3ef;\">\n<tr><td align=\"center\" style=\"padding:32px 16px;\">\n  <table role=\"presentation\" dir=\"rtl\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"max-width:520px;background:#ffffff;border:1px solid #eae7e2;border-radius:12px;\">\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:24px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <a href=\"https://studio.sadara-ai.com\" style=\"font-size:20px;font-weight:800;color:#292724;text-decoration:none;border-bottom:2px solid #b4462a;padding-bottom:2px;\">استوديو صدارة</a>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:22px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <h1 style=\"margin:0 0 10px;font-size:20px;line-height:1.6;color:#292724;\">اختر كلمة مرور جديدة</h1>\n      <p style=\"margin:0;font-size:15px;line-height:1.9;color:#4a4640;\">اضغط الزر لتسجيل الدخول، ثم تفتح صفحة كلمة المرور لتختار كلمة جديدة.</p>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:22px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <a href=\"{{ .ConfirmationURL }}\" style=\"display:inline-block;padding:12px 28px;background:#b4462a;color:#ffffff;border-radius:8px;text-decoration:none;font-size:15px;font-weight:700;\">تعيين كلمة مرور جديدة</a>\n    </td></tr>\n    <tr><td dir=\"ltr\" align=\"left\" style=\"padding:22px 28px 0;font-family:'Segoe UI',Arial,sans-serif;text-align:left;\">\n      <p style=\"margin:0;font-size:13px;line-height:1.7;color:#78726a;\">Use the button to sign in; the password page then opens so you can choose a new one. <a href=\"{{ .ConfirmationURL }}\" style=\"color:#b4462a;\">Set a new password</a></p>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:20px 28px 0;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <p style=\"margin:0;font-size:12px;line-height:1.8;color:#78726a;\">إن لم يعمل الزر، انسخ هذا الرابط في المتصفح:</p>\n      <p dir=\"ltr\" style=\"margin:4px 0 0;font-size:12px;line-height:1.6;color:#8f3520;word-break:break-all;text-align:left;\"><a href=\"{{ .ConfirmationURL }}\" style=\"color:#8f3520;\">{{ .ConfirmationURL }}</a></p>\n    </td></tr>\n    <tr><td dir=\"rtl\" align=\"right\" style=\"padding:24px 28px 24px;font-family:Almarai,'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;text-align:right;\">\n      <p style=\"margin:0;padding-top:16px;border-top:1px solid #eae7e2;font-size:12px;line-height:1.8;color:#78726a;\">\n        الرابط صالح لمرة واحدة. إن لم تطلب تغيير كلمة المرور، تجاهل هذه الرسالة وستبقى كلمتك الحالية كما هي.<br>\n        <span dir=\"ltr\">The link works once. If you did not ask to change your password, ignore this email; your current password stays the same.</span><br>\n        <a href=\"https://studio.sadara-ai.com\" style=\"color:#78726a;\">studio.sadara-ai.com</a> · <a href=\"mailto:info@sadara-ai.com\" style=\"color:#78726a;\">info@sadara-ai.com</a>\n      </p>\n    </td></tr>\n  </table>\n</td></tr>\n</table>\n</body>\n</html>\n", "subject": "إعادة تعيين كلمة المرور في استوديو صدارة"}, "password_changed_notification": {"content": "<h2>Your password was changed</h2>\n\n<p>The password for your account was recently changed.</p>\n\n<p>If you didn't make this change, reset your password and contact support immediately.</p>", "subject": "Your password was changed"}, "email_changed_notification": {"content": "<h2>Your email address was changed</h2>\n\n<p>The email address for your account was changed from {{ .OldEmail }} to {{ .Email }}.</p>\n\n<p>If you didn't make this change, contact support immediately.</p>", "subject": "Your email address was changed"}, "phone_changed_notification": {"content": "<h2>Your phone number was changed</h2>\n\n<p>The phone number for your account was changed from {{ .OldPhone }} to {{ .Phone }}.</p>\n\n<p>If you didn't make this change, contact support immediately.</p>", "subject": "Your phone number was changed"}, "mfa_factor_enrolled_notification": {"content": "<h2>A new verification method was added</h2>\n\n<p>Sign-in verification method {{ .FactorType }} was added to your account.</p>\n\n<p>If you didn't make this change, contact support immediately.</p>", "subject": "A new verification method was added to your account"}, "mfa_factor_unenrolled_notification": {"content": "<h2>A verification method was removed</h2>\n\n<p>Sign-in verification method {{ .FactorType }} was removed from your account.</p>\n\n<p>If you didn't make this change, contact support immediately.</p>", "subject": "A verification method was removed from your account"}, "identity_linked_notification": {"content": "<h2>A new sign-in method was linked</h2>\n\n<p>Your {{ .Provider }} account was linked as a new sign-in method for {{ .Email }}.</p>\n\n<p>If you didn't make this change, contact support immediately.</p>", "subject": "A new sign-in method was linked to your account"}, "identity_unlinked_notification": {"content": "<h2>A sign-in method was removed</h2>\n\n<p>Your {{ .Provider }} account was removed as a sign-in method for {{ .Email }}.</p>\n\n<p>If you didn't make this change, contact support immediately.</p>", "subject": "A sign-in method was removed from your account"}};

const FROM_EMAIL = 'hello@sadara-ai.com';
const FROM_NAME = 'استوديو صدارة';
const REPLY_TO = 'info@sadara-ai.com';
const SMTP_HOST = 'smtp.resend.com';
const SMTP_PORT = 465;

function b64utf8(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}
function mimeWord(s: string): string {
  return '=?UTF-8?B?' + b64utf8(s) + '?=';
}
function base64Body(html: string): string {
  const b = b64utf8(html);
  const lines: string[] = [];
  for (let i = 0; i < b.length; i += 76) lines.push(b.slice(i, i + 76));
  return lines.join('\r\n');
}

// standardwebhooks: v1,<base64 hmac over "id.timestamp.body">
async function verifySignature(secret: string, id: string, ts: string, body: string, sigHeader: string): Promise<boolean> {
  const raw = secret.replace(/^v1,/, '').replace(/^whsec_/, '');
  const bin = atob(raw);
  const keyBytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) keyBytes[i] = bin.charCodeAt(i);
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(id + '.' + ts + '.' + body));
  const macBin = String.fromCharCode(...new Uint8Array(mac));
  const expected = btoa(macBin);
  for (const part of sigHeader.split(' ')) {
    const candidate = part.includes(',') ? part.split(',')[1] : part;
    if (candidate === expected) return true;
  }
  return false;
}

function actionToVerifyType(a: string): string {
  if (a === 'signup' || a === 'recovery' || a === 'invite' || a === 'magiclink' || a === 'email_change' || a === 'reauthentication') return a;
  if (a === 'email_change_current' || a === 'email_change_new') return 'email_change';
  return a;
}
function templateKey(a: string): string {
  const map: Record<string, string> = {
    signup: 'confirmation', invite: 'invite', magiclink: 'magic_link', recovery: 'recovery',
    email_change: 'email_change', email_change_current: 'email_change', email_change_new: 'email_change',
    reauthentication: 'reauthentication',
    password_changed_notification: 'password_changed_notification',
    email_changed_notification: 'email_changed_notification',
    phone_changed_notification: 'phone_changed_notification',
    identity_linked_notification: 'identity_linked_notification',
    identity_unlinked_notification: 'identity_unlinked_notification',
    mfa_factor_enrolled_notification: 'mfa_factor_enrolled_notification',
    mfa_factor_unenrolled_notification: 'mfa_factor_unenrolled_notification',
  };
  return map[a] || a;
}

async function readReply(sock: Deno.Conn, dec: TextDecoder): Promise<string> {
  const buf = new Uint8Array(4096);
  let out = '';
  while (true) {
    const n = await sock.read(buf);
    if (n === null) break;
    out += dec.decode(buf.subarray(0, n));
    // a multi-line reply ends with "250 text" (space, not dash)
    const lines = out.split('\r\n').filter((l) => l.length > 3);
    if (lines.length && /^\d{3} /.test(lines[lines.length - 1])) break;
  }
  return out;
}

async function sendMail(to: string, subject: string, html: string) {
  const key = Deno.env.get('RESEND_API_KEY') || '';
  if (!key) throw new Error('RESEND_API_KEY is not set');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM_NAME + ' <' + FROM_EMAIL + '>',
      to: [to],
      subject,
      html,
      reply_to: REPLY_TO,
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error('resend ' + res.status + ': ' + text.slice(0, 200));
  return text;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const url = new URL(req.url);
  const body = await req.text();
  const secret = Deno.env.get('HOOK_SECRET') || '';
  const id = req.headers.get('webhook-id') || '';
  const ts = req.headers.get('webhook-timestamp') || '';
  const sig = req.headers.get('webhook-signature') || '';
  if (secret) {
    const ok = await verifySignature(secret, id, ts, body, sig);
    if (!ok) return new Response(JSON.stringify({ error: 'bad signature' }), { status: 401, headers: { 'content-type': 'application/json' } });
  }
  let payload: any;
  try { payload = JSON.parse(body); } catch (_) { return new Response('bad json', { status: 400 }); }
  const emailData = payload.email_data || payload.emailData || {};
  const user = payload.user || {};
  const to: string = user.email || payload.email || '';
  const action: string = emailData.email_action_type || emailData.emailActionType || 'signup';
  if (!to) return new Response(JSON.stringify({ error: 'no recipient' }), { status: 400, headers: { 'content-type': 'application/json' } });

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || 'https://fraobbflchzcpeidxutx.supabase.co';
  const siteUrl = emailData.site_url || 'https://studio.sadara-ai.com';
  const redirectTo = emailData.redirect_to || siteUrl;
  const tokenHash = emailData.token_hash || '';
  const token = emailData.token || '';
  const type = actionToVerifyType(action);
  const confirmationUrl = tokenHash
    ? supabaseUrl + '/auth/v1/verify?token=' + encodeURIComponent(tokenHash) + '&type=' + encodeURIComponent(type) + '&redirect_to=' + encodeURIComponent(redirectTo)
    : siteUrl;

  const key = templateKey(action);
  const tpl = TEMPLATES[key] || TEMPLATES['confirmation'];
  const fill = (s: string) => (s || '')
    .split('{{ .ConfirmationURL }}').join(confirmationUrl)
    .split('{{ .Token }}').join(token)
    .split('{{ .TokenHash }}').join(tokenHash)
    .split('{{ .SiteURL }}').join(siteUrl)
    .split('{{ .RedirectTo }}').join(redirectTo)
    .split('{{ .Email }}').join(to)
    .split('{{ .NewEmail }}').join(emailData.new_email || to);
  const subject = fill(tpl.subject) || 'استوديو صدارة';
  const html = fill(tpl.content);

  try {
    await sendMail(to, subject, html);
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e && (e as Error).message || e), action, to }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
  return new Response(JSON.stringify({ ok: true, action, to, reply_to: REPLY_TO }), { headers: { 'content-type': 'application/json' } });
});
