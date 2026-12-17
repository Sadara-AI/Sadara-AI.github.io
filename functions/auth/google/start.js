// Cloudflare Pages Function: GET /auth/google/start?n=<sha256 of the browser's nonce>&lang=ar|en
// Sends the visitor to Google with this site as the return address, so Google's screen names
// studio.sadara-ai.com instead of the Supabase project. The callback (./callback.js) swaps Google's
// code for an ID token; the browser then signs in with Supabase (signInWithIdToken), so accounts,
// sessions and the CAPTCHA check stay with Supabase.
// Needs the Pages secret GOOGLE_CLIENT_SECRET. Without it, or on any other host, this falls back
// to Supabase's own Google sign-in, which keeps working exactly as before.

const CLIENT_ID = '308487073862-nevpi6t9mf8amoj9govfafgo7bshbaki.apps.googleusercontent.com';
const SUPABASE = 'https://fraobbflchzcpeidxutx.supabase.co';
const ORIGINS = ['https://studio.sadara-ai.com'];
const COOKIE = '__Host-sd_gstate';

function hex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function go(location, cookie) {
  const h = new Headers({ Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  if (cookie) h.append('Set-Cookie', cookie);
  return new Response(null, { status: 302, headers: h });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const ours = ORIGINS.includes(url.origin);
  const origin = ours ? url.origin : ORIGINS[0];
  const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'ar';
  const login = origin + (lang === 'en' ? '/en/login' : '/login');
  const nonce = url.searchParams.get('n') || '';

  if (!ours || !env.GOOGLE_CLIENT_SECRET || !/^[a-f0-9]{64}$/.test(nonce)) {
    const q = new URLSearchParams({ provider: 'google', redirect_to: login, prompt: 'select_account' });
    return go(`${SUPABASE}/auth/v1/authorize?${q}`);
  }

  // single-use state, checked by the callback against this httpOnly cookie (stops forged returns)
  const state = hex(crypto.getRandomValues(new Uint8Array(32)));
  const q = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: origin + '/auth/google/callback',
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
    state,
    nonce,
  });
  const cookie = `${COOKIE}=${state}.${lang}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`;
  return go(`https://accounts.google.com/o/oauth2/v2/auth?${q}`, cookie);
}
