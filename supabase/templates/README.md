# Supabase Auth email templates (studio)

Pasted into Supabase → Authentication → Emails → Templates for project `fraobbflchzcpeidxutx`.
Edit them here first, then paste again; the dashboard is the live copy.

| File | Subject |
|---|---|
| confirmation.html | أكّد بريدك في استوديو صدارة |
| magic_link.html | رابط الدخول إلى استوديو صدارة |
| recovery.html | إعادة تعيين كلمة المرور في استوديو صدارة |
| email_change.html | تأكيد تغيير البريد الإلكتروني في استوديو صدارة |

Sender (Authentication → Emails → SMTP Settings, custom SMTP through Resend, as on sadara-ai.com):
host `smtp.resend.com`, port `465`, user `resend`, password = the Resend API key (never in this repo),
sender `no-reply@sadara-ai.com`, name `استوديو صدارة`.

`{{ .ConfirmationURL }}` goes through Supabase's verify endpoint and back to `/login`, where cloud.js
(`handleAuthLink`) finishes the sign-in and clears the token from the address bar.
