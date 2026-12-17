// Sadara Studio: the OpenRouter balance for the owner dashboard (/admin).
// The key lives in app_settings and never leaves the server; only the numbers go back.
// Access: the caller's own JWT must pass public.is_admin(), the same check every admin_* RPC uses.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS'
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

// OpenRouter sends null for "no limit"; Number(null) is 0, so null has to stay null
function money(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

async function orGet(path: string, apiKey: string) {
  try {
    const r = await fetch(`https://openrouter.ai/api/v1/${path}`, { headers: { Authorization: `Bearer ${apiKey}` } });
    if (!r.ok) return null;
    const j = await r.json();
    return j?.data ?? null;
  } catch (_) {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return json({ ok: false, reason: 'auth' }, 401);

  // is_admin() reads auth.jwt(), so it has to run as the caller, not as the service role
  const asUser = createClient(url, anonKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: authHeader } }
  });
  const { data: isAdmin, error: adminErr } = await asUser.rpc('is_admin');
  if (adminErr || isAdmin !== true) return json({ ok: false, reason: 'forbidden' }, 403);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: row } = await admin.from('app_settings').select('value').eq('key', 'openrouter_api_key').maybeSingle();
  const apiKey = String(row?.value ?? '').trim();
  if (!apiKey) return json({ ok: false, reason: 'no_key' });

  // account balance (all keys) and this key's own limit, if it has one
  const [credits, key] = await Promise.all([orGet('credits', apiKey), orGet('key', apiKey)]);
  if (!credits && !key) return json({ ok: false, reason: 'openrouter' });

  const total = money(credits?.total_credits);
  const used = money(credits?.total_usage);
  return json({
    ok: true,
    account: credits ? { total, used, remaining: total !== null && used !== null ? money(total - used) : null } : null,
    key: key ? { limit: money(key.limit), remaining: money(key.limit_remaining), used: money(key.usage) } : null,
    checked_at: new Date().toISOString()
  });
});
