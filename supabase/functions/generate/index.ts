// Sadara Studio generation: the request returns a job immediately and the work finishes in the
// background, so closing the page, switching panels or locking the phone does not lose the image.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const BUCKET = 'generated';
const SIGNED_TTL = 3600;
const DEFAULT_MODEL = 'google/gemini-nano-banana-3';

// pricing rule: a standard image costs 30 credits, a 4K image 60 (matches the wizard's QUALITY table)
function creditCost(quality: string) {
  return quality === '4K' ? 60 : 30;
}

const POSE: Record<string, string> = {
  'وقفة مسترخية': 'relaxed standing pose, weight on one leg, arms loose at the sides',
  'يد على الخصر': 'standing with one hand resting lightly on the hip',
  'سير أمامي': 'walking toward the camera mid-stride, natural movement in the fabric',
  'التفاف جانبي': 'turned three-quarters to the side, looking back over the shoulder',
  'جلوس': 'seated upright on a simple stool, garment falling naturally',
  'كادر قريب': 'standing, calm expression'
};
// the close crop is the only pose that is not full body
const CLOSE_POSE = 'كادر قريب';

// The wizard sends the Arabic background name (BGS ids in src/pages/studio.tsx); the image model gets an
// English scene. Each scene matches the empty thumbnail photo the store owner picked, so keep them in step.
// Never rename a key: old sessions and saved preferences store it.
const BACKGROUND: Record<string, string> = {
  // studios
  'استوديو رمادي': 'a professional photo studio with a seamless mid-grey paper backdrop curving into the floor, soft large softbox light and a soft floor shadow',
  'أبيض نظيف': 'a professional e-commerce photo studio with a seamless pure white backdrop curving into the floor, bright even soft light and a faint floor shadow',
  'استوديو بيج': 'a photo studio with a warm beige seamless backdrop and a light oak floor, soft daylight from a large window on one side',
  'استوديو داكن': 'a photo studio with a dark charcoal backdrop, the model lit by a soft spotlight, gentle falloff to darkness at the edges',
  // outdoor places
  'حجر طبيعي': 'a courtyard of warm sandstone arches with an olive tree and large clay pots, stone-paved floor, warm late-afternoon sun',
  'جدة التاريخية': 'a lane in historic Jeddah Al-Balad with tall coral-stone houses and carved wooden roshan balconies, soft warm daylight',
  'جدار طيني': 'traditional Najdi mud-brick architecture like historic Diriyah, earthen walls with small triangular openings and a carved wooden door, warm daylight',
  'العُلا': 'the sandstone rock formations and canyon of AlUla in Saudi Arabia, a sandy foreground, golden-hour light',
  'كثبان رملية': 'golden Arabian desert sand dunes with soft wind ripples, warm low sun near sunset, clear sky',
  'كورنيش البحر': 'a seaside corniche promenade with a calm turquoise sea, light stone paving and palm trees, bright soft morning light',
  'مزرعة نخيل': 'a lush date palm farm with rows of tall palms and dappled sunlight on the sandy ground',
  'شارع نهاري': 'a quiet tree-lined city street with modern stone buildings and a clean wide sidewalk, daytime, background softly out of focus',
  'جدار خرساني': 'in front of a smooth raw architectural concrete wall with small form-tie holes, concrete floor, soft overcast daylight',
  // indoor places
  'بهو فندق': 'an elegant luxury hotel lobby with cream marble floors, tall columns and warm ambient lighting',
  'مجلس عصري': 'a modern Arabic majlis with low cream sofas along the walls, patterned cushions, a carved wooden screen and warm lamps',
  'مقهى': 'a bright specialty coffee shop with light wood, green plants and large windows, soft natural light',
  'متجر أزياء': 'a minimal fashion boutique with clothing rails, a full-length mirror, light walls and warm spotlights',
  'صالة رياضية': 'a bright modern gym with large windows, a light concrete floor and training equipment softly out of focus'
};
const DEFAULT_BACKGROUND = 'a clean light-grey seamless studio backdrop';

// The casting list. model_key comes from the wizard (src/data.ts ids); the look is fixed per model so the
// same person comes back in every session. gender is taken from here, never from the client.
type Cast = { gender: 'f' | 'm'; age: number; hijab?: boolean; look: string };
const CAST: Record<string, Cast> = {
  m1: { gender: 'f', age: 25, look: 'a slim woman in her mid twenties, 172 cm, light olive skin, long dark wavy hair worn loose, soft natural make-up' },
  m2: { gender: 'f', age: 28, hijab: true, look: 'a woman in her late twenties, 168 cm, light-medium skin, calm elegant expression, subtle make-up' },
  m3: { gender: 'f', age: 27, hijab: true, look: 'a woman in her late twenties, 174 cm, fair skin, warm friendly expression, subtle make-up' },
  m4: { gender: 'f', age: 30, hijab: true, look: 'a tall woman around thirty, 175 cm, medium olive skin, poised confident expression, defined evening make-up' },
  m5: { gender: 'f', age: 26, look: 'an athletic woman in her mid twenties, 165 cm, light olive skin, long dark brown hair tied back in a ponytail' },
  m6: { gender: 'm', age: 30, look: 'a man around thirty, 176 cm, tan skin, short dark hair and a neatly trimmed full beard; when the garment is a thobe or bisht he wears a plain white ghutra with a black agal' },
  m7: { gender: 'm', age: 28, look: 'a man in his late twenties, 178 cm, medium-tan skin, short dark hair, short trimmed beard, relaxed friendly expression' },
  m8: { gender: 'f', age: 7, look: 'a cheerful girl about seven years old, 115 cm, medium skin, long curly dark hair' }
};

// The garment type, from the product's category. A folded or cropped product photo hides the length and shape,
// so the model is told what the garment is instead of guessing (a folded abaya came out as a short jacket).
const GARMENT: Record<string, string> = {
  'عبايات': 'an abaya: a loose, floor-length robe worn over clothing, reaching the ankles',
  'فساتين': 'a dress',
  'بولو': 'a polo shirt',
  'تيشيرتات': 'a t-shirt',
  'قمصان': 'a shirt',
  'أطقم': 'a matching two-piece set: wear both pieces together',
  'بناطيل': 'a pair of trousers',
  'جاكيتات': 'a jacket',
  'تنانير': 'a skirt'
};

/** Store text that reaches the prompt: one short line, no control characters. */
function cleanText(v: unknown, max = 80) {
  return String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Everything the image model is told. One template for every model and session. */
function buildPrompt(cast: Cast | null, gender: string | null, bgKey: string, poseKey: string,
  garment: { name?: string; category?: string } = {}) {
  const kid = !!cast && cast.age < 13;
  const who = cast
    ? cast.look
    : gender === 'm' ? 'an adult male model' : gender === 'f' ? 'an adult female model' : 'an adult fashion model';
  const close = poseKey === CLOSE_POSE;
  const framing = close ? 'framed from the waist up' : 'full body in frame, head to feet, with a little space around';
  const pose = POSE[poseKey] || POSE['وقفة مسترخية'];
  const background = BACKGROUND[bgKey] || DEFAULT_BACKGROUND;

  const rules: string[] = [];
  if (cast?.hijab) {
    rules.push('She wears a plain hijab that fully covers her hair, ears and neck, in a neutral colour that suits the garment. ' +
      'Modest styling: if the garment leaves arms or legs bare, add simple modest layers underneath in a matching neutral colour.');
  }
  if (kid) {
    rules.push('This is a wholesome children\'s clothing catalogue photo: natural happy expression, relaxed age-appropriate pose, ' +
      'child fully dressed, no make-up, no adult styling.');
  }

  const kind = GARMENT[cleanText(garment.category, 30)];
  const name = cleanText(garment.name);
  const what = [
    kind ? `The garment is ${kind}.` : '',
    name ? `Product name (Arabic): "${name}".` : '',
    kind || name ? 'If the reference photo is folded or cropped, show the complete garment at its true length and shape.' : ''
  ].filter(Boolean).join(' ');

  return [
    `Professional e-commerce fashion catalogue photo. The model is ${who}.`,
    `The model wears the garment shown in the reference image. ${what} Pose: ${pose}. ${framing}.`,
    `Setting: ${background}. The model is really there: light, shadows and perspective match the setting, ` +
      'feet grounded on the floor, the background slightly softer than the model. ' +
      'True-to-life garment colour even in warm or dim light; sharp fabric texture; realistic skin.',
    ...rules,
    'Keep the garment exactly as in the reference: the same design, cut, neckline, sleeves, length, placket, buttons, ' +
      'print, embroidery, hardware, seams, colour and proportions. Do not restyle it, do not add or remove details, ' +
      'do not change the fabric. Complete the outfit only with simple neutral pieces that do not compete with the garment.',
    'Natural anatomy with correct hands and fingers, no extra limbs. One person only. No text, no logos, no watermark, no frame.'
  ].join(' ');
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

// every stage is written the moment it really starts: the bar is driven from these rows, never from a timer
async function stage(admin: any, jobId: string, name: string, extra: Record<string, unknown> = {}) {
  await admin.from('jobs').update({
    stage: name,
    stage_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...extra
  }).eq('id', jobId);
}

async function runJob(admin: any, job: any) {
  const { id: jobId, user_id: userId, session_id: sessionId } = job;
  const cost = Number(job.credits) || creditCost(String(job.quality ?? 'HD'));
  try {
    await admin.from('jobs').update({ status: 'running', updated_at: new Date().toISOString() }).eq('id', jobId);

    const { data: session } = await admin
      .from('sessions')
      .select('id,user_id,gender,model_key,background_key,pose_key')
      .eq('id', sessionId)
      .single();
    if (!session) throw new Error('session_missing');

    const { data: settings } = await admin
      .from('app_settings')
      .select('key,value')
      .in('key', ['openrouter_api_key', 'generation_model']);
    const map: Record<string, string> = {};
    (settings ?? []).forEach((s: any) => { map[s.key] = s.value; });
    const apiKey = (map.openrouter_api_key ?? '').trim();
    if (!apiKey) throw new Error('no_key');
    const model = (map.generation_model ?? '').trim() || DEFAULT_MODEL;

    const cast = CAST[String(session.model_key ?? '')] ?? null;
    const quality = String(job.quality ?? 'HD');
    // OpenAI image models take an exact WIDTHxHEIGHT (they reject "2K"); the others take a size class plus aspect_ratio.
    // Both forms are 3:4 portrait.
    const pixelSize = model.startsWith('openai/');
    const size = pixelSize
      ? (quality === '4K' ? '2880x3840' : quality === '2K' ? '1536x2048' : '1152x1536')
      : (quality === '4K' ? '4K' : quality === '2K' ? '2K' : '1K');
    const prompt = buildPrompt(cast, session.gender ?? null, String(session.background_key ?? ''), String(session.pose_key ?? ''),
      job.garment ?? {});
    // the reference image is stored once at session creation, so a retry never has to re-send it
    let refUrl: string | null = job.image_b64 || null;
    if (!refUrl && job.ref_path) {
      const dl = await admin.storage.from(BUCKET).download(String(job.ref_path));
      if (!dl.error && dl.data) {
        const buf = new Uint8Array(await dl.data.arrayBuffer());
        let bin = '';
        for (let i = 0; i < buf.length; i += 0x8000) {
          bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        }
        const mime = String(job.ref_path).endsWith('.png') ? 'image/png' : 'image/jpeg';
        refUrl = `data:${mime};base64,${btoa(bin)}`;
      }
    }
    const refs = refUrl ? [{ type: 'image_url', image_url: { url: refUrl } }] : [];

    await stage(admin, jobId, 'sent');
    const r = await fetch('https://openrouter.ai/api/v1/images', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://studio.sadara-ai.com',
        'X-Title': 'Sadara Studio'
      },
      body: JSON.stringify(pixelSize
        ? { model, prompt, input_references: refs, response_format: 'url', size }
        : { model, prompt, input_references: refs, response_format: 'url', size, aspect_ratio: '3:4' })
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data?.error?.message ?? `openrouter_${r.status}`);
    const mediaUrl: string | null = data?.data?.[0]?.url ?? null;
    const mediaType: string = data?.data?.[0]?.media_type ?? 'image/png';
    if (!mediaUrl) throw new Error('no_image_returned');

    await stage(admin, jobId, 'downloading');
    const bin = await (await fetch(mediaUrl)).arrayBuffer();
    const bytes = new Uint8Array(bin);
    let pxW = 0;
    let pxH = 0;
    // the real pixel size, read out of the file header, so the UI never claims more than the file has
    try {
      if (bytes[0] === 0x89 && bytes[1] === 0x50) {
        pxW = (bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19];
        pxH = (bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23];
      } else if (bytes[0] === 0xff && bytes[1] === 0xd8) {
        let i = 2;
        while (i < bytes.length - 9) {
          if (bytes[i] !== 0xff) { i++; continue; }
          const marker = bytes[i + 1];
          const len = (bytes[i + 2] << 8) | bytes[i + 3];
          if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
            pxH = (bytes[i + 5] << 8) | bytes[i + 6];
            pxW = (bytes[i + 7] << 8) | bytes[i + 8];
            break;
          }
          i += 2 + len;
        }
      }
    } catch (_) { /* keep 0x0 if the header is odd */ }

    const imageId = crypto.randomUUID();
    const ext = mediaType.includes('jpeg') || mediaType.includes('jpg') ? 'jpg' : 'png';
    const path = `${userId}/${imageId}.${ext}`;
    const up = await admin.storage.from(BUCKET).upload(path, bytes, { contentType: mediaType, upsert: false });
    if (up.error) throw new Error(up.error.message);

    await stage(admin, jobId, 'thumbnail');
    let thumbPath: string | null = null;
    try {
      const { Image } = await import('https://deno.land/x/imagescript@1.2.17/mod.ts');
      const img = await Image.decode(bytes);
      const longest = Math.max(img.width, img.height);
      if (longest > 480) img.resize(Math.round((img.width * 480) / longest), Math.round((img.height * 480) / longest));
      const jpg = await img.encodeJPEG(70);
      const tp = `${userId}/thumbs/${imageId}.jpg`;
      const up2 = await admin.storage.from(BUCKET).upload(tp, jpg, { contentType: 'image/jpeg', upsert: true });
      if (!up2.error) thumbPath = tp;
    } catch (_) { thumbPath = null; }

    const signed = await admin.storage.from(BUCKET).createSignedUrl(path, SIGNED_TTL);
    if (signed.error || !signed.data?.signedUrl) throw new Error('sign_failed');

    // the image row is the only thing that makes a job finished: nothing is marked done before it exists
    const ins = await admin.from('images').insert({
      id: imageId,
      session_id: sessionId,
      user_id: userId,
      kind: 'result',
      url: path,
      thumb_url: thumbPath,
      resolution: pxW && pxH ? `${pxW}x${pxH}` : quality,
      credits_spent: cost
    });
    if (ins.error) throw new Error(ins.error.message);

    await stage(admin, jobId, 'saved', {
      status: 'done',
      image_id: imageId,
      updated_at: new Date().toISOString()
    });
    await admin.from('sessions')
      .update({ status: 'done', credits_spent: cost, completed_at: new Date().toISOString() })
      .eq('id', sessionId);
  } catch (e) {
    const message = String((e as Error)?.message ?? e).slice(0, 300);
    await admin.from('jobs').update({
      status: 'failed',
      stage: 'failed',
      error: message,
      refunded: true,
      updated_at: new Date().toISOString()
    }).eq('id', jobId);
    await admin.rpc('refund_credits', {
      p_user: userId, p_cost: cost, p_session: sessionId, p_reason: 'refund_failed'
    });
    if (sessionId) await admin.from('sessions').update({ status: 'failed' }).eq('id', sessionId);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, reason: 'method' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return json({ ok: false, reason: 'auth' }, 401);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: userData, error: userErr } = await admin.auth.getUser(authHeader.replace('Bearer ', ''));
  if (userErr || !userData?.user) return json({ ok: false, reason: 'auth' }, 401);
  const userId = userData.user.id;

  let body: any = {};
  try { body = await req.json(); } catch { return json({ ok: false, reason: 'body' }, 400); }
  const sessionId: string | undefined = body.session_id;
  const imageB64: string | undefined = body.image_b64;
  const refPath: string | undefined = body.ref_path;
  if (!sessionId) return json({ ok: false, reason: 'session' }, 400);

  const { data: settings } = await admin
    .from('app_settings')
    .select('key,value')
    .in('key', ['generation_enabled']);
  const enabled = (settings ?? []).find((s: any) => s.key === 'generation_enabled');
  if (String(enabled?.value ?? 'true') !== 'true') return json({ ok: false, reason: 'disabled' });

  const { data: session } = await admin
    .from('sessions')
    .select('id,user_id,pose_key,model_key,gender')
    .eq('id', sessionId)
    .single();
  if (!session) return json({ ok: false, reason: 'session' }, 404);
  if (session.user_id !== userId) return json({ ok: false, reason: 'forbidden' }, 403);

  // gender follows the chosen model, not whatever the client wrote, so the admin list and the prompt agree
  const cast = CAST[String(session.model_key ?? '')];
  if (cast && session.gender !== cast.gender) {
    await admin.from('sessions').update({ gender: cast.gender }).eq('id', sessionId);
  }

  const quality = ['HD', '2K', '4K'].includes(String(body.quality)) ? String(body.quality) : 'HD';
  const cost = creditCost(quality);

  const reserved = await admin.rpc('reserve_credits', {
    p_user: userId, p_cost: cost, p_session: sessionId
  });
  if (reserved.error) return json({ ok: false, reason: 'credits', detail: reserved.error.message }, 500);
  if (reserved.data === null) return json({ ok: false, reason: 'credits' }, 402);
  const creditsLeft = Number(reserved.data);

  const { data: job, error: jobErr } = await admin.from('jobs').insert({
    user_id: userId,
    session_id: sessionId,
    status: 'queued',
    stage: 'queued',
    quality,
    pose: session.pose_key ?? null,
    ref_path: refPath ?? null,
    credits: cost
  }).select('id').single();

  if (jobErr || !job) {
    await admin.rpc('refund_credits', {
      p_user: userId, p_cost: cost, p_session: sessionId, p_reason: 'refund_no_job'
    });
    return json({ ok: false, reason: 'job', detail: jobErr?.message ?? null }, 500);
  }

  const work = runJob(admin, {
    id: job.id, user_id: userId, session_id: sessionId, quality, credits: cost,
    image_b64: imageB64, ref_path: refPath ?? null,
    // product name and category from the wizard, only used to describe the garment in the prompt
    garment: { name: cleanText(body.garment?.name), category: cleanText(body.garment?.category, 30) }
  });
  // the response goes back now; the function keeps working after it
  const rt = (globalThis as any).EdgeRuntime;
  if (rt && typeof rt.waitUntil === 'function') rt.waitUntil(work);
  else await work;

  return json({ ok: true, job_id: job.id, stage: 'queued', credits_left: creditsLeft }, 202);
});
