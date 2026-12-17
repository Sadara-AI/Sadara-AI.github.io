// Cloudflare Pages Function: GET /auth/google/callback (Google's return address, see ./start.js)
// Checks the state cookie, swaps the one-time code for Google's ID token using the client secret,
// and hands the ID token to /login in the URL fragment (never sent to any server; cloud.js reads it,
// removes it from the address bar and signs in with Supabase). Tokens are never logged.

const CLIENT_ID = '308487073862-nevpi6t9mf8amoj9govfafgo7bshbaki.apps.googleusercontent.com';
const ORIGINS = ['https://studio.sadara-ai.com'];
const COOKIE = '__Host-sd_gstate';
const CLEAR = `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

function go(location) {
  return new Response(null, {
    status: 302,
    headers: { Location: location, 'Set-Cookie': CLEAR, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  });
}

function readCookie(request) {
  const all = request.headers.get('Cookie') || '';
  for (const part of all.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === COOKIE) return part.slice(i + 1).trim();
  }
  return '';
}

// constant-time compare, so the state check does not leak how much of a guess was right
function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || !a.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const origin = ORIGINS.includes(url.origin) ? url.origin : ORIGINS[0];
  const [state, lang] = readCookie(request).split('.');
  const login = origin + (lang === 'en' ? '/en/login' : '/login');
  // cloud.js shows "Sign-in was not completed" for any ?error_description
  const fail = (why) => go(`${login}?error=google&error_code=${why}&error_description=google_sign_in`);

  if (url.searchParams.get('error')) return fail('access_denied');
  if (!same(url.searchParams.get('state') || '', state || '')) return fail('bad_state');
  const code = url.searchParams.get('code');
  if (!code || !env.GOOGLE_CLIENT_SECRET) return fail('no_code');

  let token = '';
  try {
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: origin + '/auth/google/callback',
        grant_type: 'authorization_code',
      }),
    });
    const j = r.ok ? await r.json() : null;
    token = (j && j.id_token) || '';
  } catch (e) {
    token = '';
  }
  if (!token) return fail('exchange_failed');
  return go(`${login}#sd_google=${encodeURIComponent(token)}`);
}
