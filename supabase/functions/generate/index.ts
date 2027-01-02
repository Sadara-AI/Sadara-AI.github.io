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

// pricing rule (owner, 2026-12-20): HD 30 credits, 2K 40, 4K 90, in step with what each size costs the studio
// (matches the wizard's QUALITY table in src/pages/studio.tsx)
function creditCost(quality: string) {
  return quality === '4K' ? 90 : quality === '2K' ? 40 : 30;
}

const POSE: Record<string, string> = {
  'وقفة مسترخية': 'relaxed standing pose, weight on one leg, arms loose at the sides',
  'يد على الخصر': 'standing with one hand resting lightly on the hip',
  'سير أمامي': 'walking toward the camera mid-stride, natural movement in the fabric',
  'التفاف جانبي': 'turned three-quarters to the side, looking back over the shoulder',
  'جلوس': 'seated upright on a simple stool, garment falling naturally',
  'كادر قريب': 'standing, calm expression',
  // phone poses (owner request): the model holds an iPhone 18 Pro Max. {phone} becomes «the phone», and phoneLook() then
  // describes its real shape (so a model that does not know the name still draws it) in burgundy
  'سيلفي يغطي الوجه': 'standing, one hand raised holding {phone} directly in front of the face as if taking a mirror selfie; ' +
    'the back of the phone, with its camera plateau, faces the camera and hides the face; the other arm relaxed at the side',
  'سيلفي بجانب الوجه': 'standing, one hand holding {phone} up beside the face at cheek height, taking a selfie; the face fully ' +
    'visible with a natural relaxed expression; the back of the phone, with its camera plateau, toward the camera; ' +
    'the other arm relaxed at the side',
  'تصوير الإطلالة بالجوال': 'standing, holding {phone} at chest height with one hand and looking down at its screen as if ' +
    'photographing their own outfit, head slightly lowered; the other arm relaxed at the side; ' +
    'the phone never covers the garment\'s key details'
};

/**
 * The phone in the phone poses: an iPhone 18 Pro Max in burgundy (owner request; silver removed). The shape is
 * described from Apple's product picture, which the owner sent, so a model that does not know the name still draws
 * it right. The first real images drew an older iPhone (a small square camera island, small lenses, two flashes):
 * each of those is ruled out by name below. The prompt's own rules keep logos and text off it.
 */
function phoneLook(): string {
  return 'an Apple iPhone 18 Pro Max in deep burgundy (a dark wine-burgundy with a hint of purple, never a bright or cherry red): a large 6.9-inch phone ' +
    'with flat aluminium sides and gently rounded corners. Its back has two parts. At the top, one wide raised camera ' +
    'plateau in burgundy aluminium spans the full width from edge to edge and covers about the top quarter of the back; ' +
    'it is one single flat slab, with no smaller square camera island on it. On the left of the plateau, three very ' +
    'large camera lenses that clearly protrude, each in a thick burgundy metal ring, set close together: one top left, ' +
    'one bottom left, and the third to their right, halfway between them; together they fill most of the plateau\'s ' +
    'height. On the right of the plateau, only one round white flash near the top, a tiny microphone hole below it and ' +
    'one round black sensor near the bottom. Below the plateau, the rest of the back is a smooth, slightly lighter ' +
    'burgundy matte frosted-glass panel set inside a thin burgundy metal border';
}
/**
 * Apple's picture of the phone's back (logo removed), stored privately in the bucket. Words alone drew an older iPhone
 * or a cherry-red one, so phone poses send this picture as a second reference and the prompt takes only the phone
 * from it. Loaded once per function instance; when it is missing the text description above is used alone.
 */
const PHONE_REF_PATH = 'iphone-18-pro-max-burgundy-back.jpg';
let phoneRefUrl: string | null = null;
async function phoneRef(admin: any): Promise<string | null> {
  if (phoneRefUrl) return phoneRefUrl;
  const dl = await admin.storage.from(BUCKET).download(PHONE_REF_PATH);
  if (dl.error || !dl.data) return null;
  phoneRefUrl = toDataUrl(new Uint8Array(await dl.data.arrayBuffer()), 'image/jpeg');
  return phoneRefUrl;
}
function toDataUrl(buf: Uint8Array, mime: string): string {
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) {
    bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  }
  return `data:${mime};base64,${btoa(bin)}`;
}
/** whether a pose shows the phone */
function isPhonePose(poseKey: string): boolean { return (POSE[poseKey] ?? '').includes('{phone}'); }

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

// ---- image shape and size -------------------------------------------------------------------------------------
// The shapes the wizard can offer a store. Which of them a session may use depends on the active image model:
// OpenRouter publishes each model's accepted aspect_ratio and resolution values at /api/v1/images/models.
const RATIOS = ['3:4', '4:5', '1:1', '2:3', '9:16', '16:9'];
const DEFAULT_RATIO = '3:4';
// quality in the wizard -> resolution tier for models that take one
const TIER: Record<string, string> = { HD: '1K', '2K': '2K', '4K': '4K' };
// long edge in pixels for models that take an exact WIDTHxHEIGHT (OpenAI): multiples of 16, ratio at most 3:1
const LONG_EDGE: Record<string, number> = { HD: 1536, '2K': 2048, '4K': 3840 };
// what OpenRouter listed on 2026-12-17, used only when its list cannot be fetched
const FALLBACK_CAPS: Record<string, { aspect_ratio?: string[]; resolution?: string[] }> = {
  'google/gemini-nano-banana-3': { aspect_ratio: ['1:1', '1:4', '1:8', '2:3', '3:2', '3:4', '4:1', '4:3', '4:5', '5:4', '8:1', '9:16', '16:9', '21:9'], resolution: ['1K', '2K', '4K', '8K'] },
  'bytedance-seed/seedream-5-5': { aspect_ratio: ['1:1', '1:2', '2:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'], resolution: ['1K', '1.5K', '2K'] },
  'openai/gpt-image-2.6-sunburst': { aspect_ratio: ['1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16', '21:9', '4:5', '5:4', '2:1', '1:2', '3:1', '1:3'] }
};
let capsCache: { at: number; byModel: Record<string, { aspect_ratio?: string[]; resolution?: string[] }> } | null = null;

/** OpenAI image models take pixels; the rest take a resolution tier plus aspect_ratio. */
function takesPixels(model: string) { return model.startsWith('openai/'); }

/** The shapes and qualities the given image model accepts, limited to the ones the wizard offers. */
async function modelCaps(model: string): Promise<{ ratios: string[]; qualities: string[] }> {
  if (!capsCache || Date.now() - capsCache.at > 3600_000) {
    try {
      const r = await fetch('https://openrouter.ai/api/v1/images/models');
      if (r.ok) {
        const j = await r.json();
        const byModel: Record<string, { aspect_ratio?: string[]; resolution?: string[] }> = {};
        for (const m of j?.data ?? []) {
          const p = m?.supported_parameters ?? {};
          byModel[m.id] = { aspect_ratio: p.aspect_ratio?.values, resolution: p.resolution?.values };
        }
        capsCache = { at: Date.now(), byModel };
      }
    } catch (_) { /* keep the last list or fall back below */ }
  }
  const p = capsCache?.byModel[model] ?? FALLBACK_CAPS[model];
  const ratios = p?.aspect_ratio ? RATIOS.filter((x) => p.aspect_ratio!.includes(x)) : [DEFAULT_RATIO];
  const qualities = takesPixels(model) || !p?.resolution
    ? Object.keys(TIER)
    : Object.keys(TIER).filter((q) => p.resolution!.includes(TIER[q]));
  return { ratios: ratios.length ? ratios : [DEFAULT_RATIO], qualities: qualities.length ? qualities : ['HD'] };
}

/** WIDTHxHEIGHT for pixel-sized models: the long edge from the quality, both edges multiples of 16. */
function pixelSize(ratio: string, quality: string) {
  const [a, b] = ratio.split(':').map(Number);
  const long = LONG_EDGE[quality] ?? LONG_EDGE.HD;
  const r16 = (n: number) => Math.max(16, Math.round(n / 16) * 16);
  return a >= b ? `${long}x${r16((long * b) / a)}` : `${r16((long * a) / b)}x${long}`;
}

/** The image model set in admin settings. */
async function activeModel(admin: any) {
  const { data } = await admin.from('app_settings').select('value').eq('key', 'generation_model').maybeSingle();
  return String(data?.value ?? '').trim() || DEFAULT_MODEL;
}

// The casting list. model_key comes from the wizard (src/data.ts ids); the look is fixed per model so the
// same person comes back in every session. gender is taken from here, never from the client.
type Cast = { gender: 'f' | 'm'; age: number; hijab?: boolean; niqab?: boolean; plans?: string[]; free?: boolean; look: string };
const CAST: Record<string, Cast> = {
  m1: { gender: 'f', age: 25, look: 'a slim woman in her mid twenties, 172 cm, light olive skin, long dark wavy hair worn loose, soft natural make-up' },
  m2: { gender: 'f', age: 28, hijab: true, look: 'a woman in her late twenties, 168 cm, light-medium skin, calm elegant expression, subtle make-up' },
  m3: { gender: 'f', age: 27, hijab: true, look: 'a woman in her late twenties, 174 cm, fair skin, warm friendly expression, subtle make-up' },
  m4: { gender: 'f', age: 30, hijab: true, look: 'a tall woman around thirty, 175 cm, medium olive skin, poised confident expression, defined evening make-up' },
  m5: { gender: 'f', age: 26, look: 'an athletic woman in her mid twenties, 165 cm, light olive skin, long dark brown hair tied back in a ponytail' },
  m6: { gender: 'm', age: 30, look: 'a man around thirty, 176 cm, tan skin, short dark hair and a neatly trimmed full beard; when the garment is a thobe or bisht he wears a plain white ghutra with a black agal' },
  m7: { gender: 'm', age: 28, look: 'a man in his late twenties, 178 cm, medium-tan skin, short dark hair, short trimmed beard, relaxed friendly expression' },
  m8: { gender: 'f', age: 7, look: 'a cheerful girl about seven years old, 115 cm, medium skin, long curly dark hair' },
  m9: { gender: 'm', age: 8, look: 'a cheerful boy about eight years old, 128 cm, light-tan skin, short neat dark hair' },
  m10: { gender: 'm', age: 48, look: 'a dignified man in his late forties, 180 cm, medium-tan skin, short salt-and-pepper beard, calm confident expression; when the garment is a thobe or bisht he wears a red-and-white checked shemagh with a black agal' },
  m11: { gender: 'f', age: 14, hijab: true, look: 'a teenage girl about fourteen years old, 158 cm, light skin, gentle natural smile' },
  m12: { gender: 'f', age: 45, hijab: true, look: 'an elegant woman in her mid forties, 166 cm, warm medium skin, kind confident expression with natural fine lines, subtle make-up' },
  // رزان: the free niqab model (owner, 2026-12-21), on every plan; see FREE_MONTHLY
  m13: { gender: 'f', age: 32, hijab: true, niqab: true, free: true, look: 'a woman in her early thirties, 170 cm, medium olive skin, calm confident eyes with subtle kohl and natural eye make-up' }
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
  garment: { name?: string; category?: string } = {}, ratio = DEFAULT_RATIO, phonePic = false) {
  const kid = !!cast && cast.age < 13;
  const teen = !!cast && cast.age >= 13 && cast.age < 18;
  const who = cast
    ? cast.look
    : gender === 'm' ? 'an adult male model' : gender === 'f' ? 'an adult female model' : 'an adult fashion model';
  const close = poseKey === CLOSE_POSE;
  const [rw, rh] = ratio.split(':').map(Number);
  // a wide frame needs the model placed in it on purpose, or the model gets cropped or shrunk in the middle
  const shape = rw > rh
    ? ` Wide horizontal ${ratio} frame: the model stands in the left or right third, the setting fills the rest of the frame, nothing of the model cropped.`
    : rw === rh
      ? ` Square ${ratio} frame with the model centred.`
      : ` Vertical ${ratio} frame.`;
  const framing = (close ? 'framed from the waist up' : 'full body in frame, head to feet, with a little space around') + '.' + shape;
  // a phone pose names the phone briefly in the pose and describes it in its own sentence; with the phone picture
  // attached, the sentence points at it and keeps it apart from the garment reference
  const rawPose = POSE[poseKey] || POSE['وقفة مسترخية'];
  const pose = !rawPose.includes('{phone}')
    ? rawPose
    : phonePic
      ? `${rawPose.replace('{phone}', 'the phone')}. The phone is the Apple iPhone 18 Pro Max shown in the second reference ` +
        'image: draw it exactly like that picture, with the same body shape, the same full-width camera plateau, the same three ' +
        'large lenses, flash and sensor, and the same dark wine-burgundy colour. Take only the phone from the second image; ' +
        'the garment comes from the first reference image only'
      : `${rawPose.replace('{phone}', 'the phone')}. The phone is ${phoneLook()}`;
  const background = BACKGROUND[bgKey] || DEFAULT_BACKGROUND;

  const rules: string[] = [];
  if (cast?.niqab) {
    rules.push('She wears a black niqab: a black head cover comes down over her forehead to just above the eyebrows and covers her hair, ears and neck, ' +
      'and an opaque face veil covers everything from just below her eyes, so only her eyes show through one narrow opening; no forehead, cheeks or skin around it. Modest styling: a full-length opaque garment; if it leaves arms or legs bare, add modest layers underneath in a matching neutral colour.');
  }
  if (cast?.hijab && !cast?.niqab) {
    rules.push('She wears a plain hijab that fully covers her hair, ears and neck, in a neutral colour that suits the garment. ' +
      'Modest styling: if the garment leaves arms or legs bare, add simple modest layers underneath in a matching neutral colour.');
  }
  if (kid) {
    rules.push('This is a wholesome children\'s clothing catalogue photo: natural happy expression, relaxed age-appropriate pose, ' +
      'child fully dressed, no make-up, no adult styling.');
  }
  if (teen) {
    rules.push('This is a wholesome youth clothing catalogue photo: natural friendly expression, relaxed age-appropriate pose, ' +
      'fully dressed, no make-up, no adult styling.');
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
    `The model wears the garment shown in the ${phonePic ? 'first ' : ''}reference image. ${what} Pose: ${pose}. ${framing}`,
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

// what each plan may make (owner, 2026-12-20): the best quality, and how many poses one session may hold (null: all).
// The wizard learns them through action 'config' and only hides what is not allowed; this is the check that counts.
const PLAN_LIMITS: Record<string, { quality: string; poses: number | null }> = {
  starter: { quality: 'HD', poses: 2 },
  pro: { quality: '2K', poses: 5 },
  business: { quality: '4K', poses: null },
};
const QUALITY_RANK = ['HD', '2K', '4K'];

// a free model (cast.free) costs no credits at HD, for this many images per account per calendar month (UTC);
// past that, or at 2K/4K, it costs what any model costs. Free jobs are the only jobs with credits = 0.
const FREE_MONTHLY = 10;
const FREE_QUALITY = 'HD';

/** How many free images this account has left this month. Failed jobs do not count. */
async function freeLeft(admin: any, userId: string) {
  const now = new Date();
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const { count, error } = await admin.from('jobs').select('id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('credits', 0).neq('status', 'failed').gte('created_at', since);
  if (error) return 0;
  return Math.max(0, FREE_MONTHLY - (count ?? 0));
}

/** The user's plan limits; 'free' is the starter plan and an unknown plan gets the starter limits. Admins follow their
 * own plan too, so the owner can test each plan by changing it in /admin. */
async function planLimits(admin: any, userId: string) {
  const { data } = await admin.from('profiles').select('plan').eq('id', userId).maybeSingle();
  const raw = String(data?.plan ?? 'free');
  const plan = raw === 'free' || !PLAN_LIMITS[raw] ? 'starter' : raw;
  return { plan, ...PLAN_LIMITS[plan] };
}

/**
 * A session row is created by the wizard before it asks for an image. When the request is refused, nothing else
 * would ever touch that row and it would sit as «pending» in the admin forever, so it is closed here with the
 * reason. The owner check is repeated in the filter: a refused request must never write to someone else's row.
 * One session holds every pose of a shoot, so a refusal never overrides a session that already has an image.
 */
async function closeSession(admin: any, sessionId: string | undefined, userId: string, reason: string) {
  if (!sessionId) return;
  await admin.from('sessions')
    .update({ status: 'failed', error: reason.slice(0, 300) })
    .eq('id', sessionId)
    .eq('user_id', userId)
    .neq('status', 'done');
}

/**
 * A finished image makes its session done. The credits are the total of the session's images, read after this
 * image's row exists; images of one shoot finish in parallel, so the write only ever raises the number and a
 * slower, older total can never overwrite a newer one.
 */
async function markSessionDone(admin: any, sessionId: string) {
  const { data: imgs } = await admin.from('images').select('credits_spent').eq('session_id', sessionId);
  const total = (imgs ?? []).reduce((n: number, r: any) => n + (Number(r.credits_spent) || 0), 0);
  await admin.from('sessions')
    .update({ status: 'done', completed_at: new Date().toISOString() })
    .eq('id', sessionId);
  await admin.from('sessions')
    .update({ credits_spent: total })
    .eq('id', sessionId)
    .or(`credits_spent.is.null,credits_spent.lt.${total}`);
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
  // 0 is a real price (a free model's image), so only a missing value falls back to the quality's price
  const cost = job.credits != null && Number.isFinite(Number(job.credits)) ? Number(job.credits) : creditCost(String(job.quality ?? 'HD'));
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
      .in('key', ['openrouter_api_key', 'generation_model', 'phone_model']);
    const map: Record<string, string> = {};
    (settings ?? []).forEach((s: any) => { map[s.key] = s.value; });
    const apiKey = (map.openrouter_api_key ?? '').trim();
    if (!apiKey) throw new Error('no_key');
    // the pose belongs to the job: one session holds every pose of a shoot (older sessions held one, on the row)
    const poseKey = String(job.pose ?? session.pose_key ?? '');
    // the phone poses can have their own model in admin settings; unset, they use the app model like the rest
    const phoneModel = isPhonePose(poseKey) ? (map.phone_model ?? '').trim() : '';
    const model = phoneModel || (map.generation_model ?? '').trim() || DEFAULT_MODEL;

    const cast = CAST[String(session.model_key ?? '')] ?? null;
    const quality = String(job.quality ?? 'HD');
    // the shape and quality were checked against this model when the job was created; check again in case the
    // admin switched models in between, and step down to what this model can do instead of failing
    const caps = await modelCaps(model);
    const ratio = caps.ratios.includes(String(job.ratio)) ? String(job.ratio) : caps.ratios[0];
    const q = caps.qualities.includes(quality) ? quality : caps.qualities[caps.qualities.length - 1];
    // OpenAI image models take an exact WIDTHxHEIGHT (they reject "2K"); the others take a tier plus aspect_ratio
    const pixels = takesPixels(model);
    const sizing = pixels ? { size: pixelSize(ratio, q) } : { size: TIER[q], aspect_ratio: ratio };
    // a phone pose sends Apple's picture of the phone after the garment, when it can be read
    const phonePicUrl = isPhonePose(poseKey) ? await phoneRef(admin) : null;
    // the reference image is stored once at session creation, so a retry never has to re-send it
    let refUrl: string | null = null;
    if (job.ref_path) {
      const dl = await admin.storage.from(BUCKET).download(String(job.ref_path));
      if (!dl.error && dl.data) {
        const mime = String(job.ref_path).endsWith('.png') ? 'image/png' : 'image/jpeg';
        refUrl = toDataUrl(new Uint8Array(await dl.data.arrayBuffer()), mime);
      }
    }
    // the garment always comes first: the prompt calls the phone picture «the second reference image»
    const refs = refUrl ? [{ type: 'image_url', image_url: { url: refUrl } }] : [];
    if (refs.length && phonePicUrl) refs.push({ type: 'image_url', image_url: { url: phonePicUrl } });
    // built after the downloads, so the prompt names a second reference only when one is really sent
    const prompt = buildPrompt(cast, session.gender ?? null, String(session.background_key ?? ''), poseKey,
      job.garment ?? {}, ratio, refs.length === 2);

    await stage(admin, jobId, 'sent');
    // Several images of one shoot are in flight at once, and the provider answers 429 when it wants fewer of them:
    // wait and send again instead of failing the image. A 429 or a 5xx made no image, so a retry never bills twice.
    let r: Response | null = null;
    let data: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      r = await fetch('https://openrouter.ai/api/v1/images', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://studio.sadara-ai.com',
          'X-Title': 'Sadara Studio'
        },
        body: JSON.stringify({ model, prompt, input_references: refs, response_format: 'url', ...sizing }),
        // a provider that never answers must fail the image (and refund it), not leave the job running for hours
        signal: AbortSignal.timeout(120000)
      });
      try { data = await r.json(); } catch (_) { data = null; }
      if (r.ok) break;
      if ((r.status !== 429 && r.status < 500) || attempt === 2) break;
      await new Promise((x) => setTimeout(x, attempt === 0 ? 2000 : 6000));
      await stage(admin, jobId, 'sent');
    }
    if (!r || !r.ok) throw new Error(data?.error?.message ?? `openrouter_${r?.status}`);
    // what this image cost and which model made it, for the owner dashboard only (job_costs is invisible to customers).
    // Written once the provider has billed, so an image that fails later still shows its real cost; a failed write
    // never fails the image.
    const usd = Number(data?.usage?.cost);
    try {
      await admin.from('job_costs').upsert({
        job_id: jobId, session_id: sessionId, model, cost_usd: Number.isFinite(usd) ? usd : null
      });
    } catch (_) { /* the dashboard just shows no cost for this image */ }
    const mediaUrl: string | null = data?.data?.[0]?.url ?? null;
    const mediaType: string = data?.data?.[0]?.media_type ?? 'image/png';
    if (!mediaUrl) throw new Error('no_image_returned');

    await stage(admin, jobId, 'downloading');
    const bin = await (await fetch(mediaUrl, { signal: AbortSignal.timeout(60000) })).arrayBuffer();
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

    // The image row and the finished status come first. A worker that dies later can no longer lose a picture the
    // owner has already paid for: a 2K JPEG once pushed this isolate over its CPU limit inside the thumbnail step,
    // which left the bytes in the bucket with no row and the job running at 95% for hours. The thumbnail is made
    // afterwards, best effort, and can never fail the image; a row without one signs the full file instead.
    const ins = await admin.from('images').insert({
      id: imageId,
      session_id: sessionId,
      user_id: userId,
      kind: 'result',
      url: path,
      thumb_url: null,
      resolution: pxW && pxH ? `${pxW}x${pxH}` : quality,
      credits_spent: cost
    });
    if (ins.error) throw new Error(ins.error.message);

    await stage(admin, jobId, 'saved', {
      status: 'done',
      image_id: imageId,
      updated_at: new Date().toISOString()
    });
    await markSessionDone(admin, sessionId);

    // The small copy is not made here at all. Decoding a 2K or 4K JPEG costs more CPU than the rest of this job, and
    // a worker that is killed for it must never be the reason a picture or a job is lost. Thumbnails are made by the
    // «thumbs» action below, one image per call, and the app asks for them while any row is missing one.
  } catch (e) {
    const message = String((e as Error)?.message ?? e).slice(0, 300);
    await admin.from('jobs').update({
      status: 'failed',
      stage: 'failed',
      error: message,
      refunded: cost > 0,
      updated_at: new Date().toISOString()
    }).eq('id', jobId);
    if (cost > 0) await admin.rpc('refund_credits', {
      p_user: userId, p_cost: cost, p_session: sessionId, p_reason: 'refund_failed'
    });
    // another pose of the same shoot may already have an image: that session stays done
    if (sessionId) await admin.from('sessions').update({ status: 'failed' }).eq('id', sessionId).neq('status', 'done');
  }
}

// ---- the free try on the home page -----------------------------------------------------------------------------
// Owner, 2027-01-02: a visitor with no account gets one image, and that has to hold on the server, not in a cookie.
// The database already owns the rule: trial_claim() takes one claim per visitor for good and refuses once the day's
// claims reach trial_daily_cap (Africa/Cairo), and trial_release() gives a claim back. Clearing the browser's
// storage therefore buys nothing. What it cannot see: a visitor on a new address is a new visitor, and one shared
// address (an office, a carrier's NAT) counts as one visitor; trial_daily_cap is the backstop on the day's spend.
const TRIAL_RATIO = '3:4';
const TRIAL_QUALITY = 'HD';
// the photo travels inside the request, so the page redraws it smaller first; anything still oversized is refused
// here rather than spent on
const TRIAL_MAX_BASE64 = 14000000;

/**
 * Who is asking, as the edge proxy saw it, hashed so the database never holds a raw address. Supabase appends the
 * real client address LAST to X-Forwarded-For: anything before it was written by the client and cannot be trusted.
 */
async function visitorKey(req: Request) {
  const xff = (req.headers.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const ip = (req.headers.get('cf-connecting-ip') ?? '').trim() || xff[xff.length - 1] || '';
  if (!ip) return '';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`sadara-trial:${ip}`));
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, '0');
  return hex;
}

/**
 * One image for a visitor with no account. The claim is taken before the image is made and given back on every
 * failure path, because the page promises the visitor their try was not used. The trial has its own image model in
 * admin settings, so the owner can close it (no model set, or a cap of 0) without a deploy.
 */
async function trial(admin: any, req: Request, body: any) {
  const { data: rows } = await admin.from('app_settings').select('key,value')
    .in('key', ['trial_model', 'openrouter_api_key', 'generation_enabled']);
  const map: Record<string, string> = {};
  (rows ?? []).forEach((s: any) => { map[s.key] = String(s.value ?? ''); });
  const model = (map.trial_model ?? '').trim();
  const apiKey = (map.openrouter_api_key ?? '').trim();
  if (map.generation_enabled === 'false' || !model || !apiKey) return json({ ok: false, reason: 'trial_closed' });

  const image = String(body.image ?? '');
  if (!/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/.test(image) || image.length > TRIAL_MAX_BASE64) {
    return json({ ok: false, reason: 'image' }, 400);
  }

  const key = await visitorKey(req);
  // an address we cannot read is an uncountable try, and an uncountable try is a free generator
  if (!key) return json({ ok: false, reason: 'trial_closed' });

  const claim = await admin.rpc('trial_claim', { p_ip: key });
  if (claim.error) return json({ ok: false, reason: 'trial_failed' }, 500);
  const verdict = String(claim.data ?? '');
  if (verdict === 'used') return json({ ok: false, reason: 'trial_used' });
  if (verdict !== 'ok') return json({ ok: false, reason: 'trial_cap' });

  const release = async () => {
    try { await admin.rpc('trial_release', { p_ip: key }); } catch (_) { /* the claim stays spent, and the page says so */ }
  };

  try {
    const caps = await modelCaps(model);
    const ratio = caps.ratios.includes(TRIAL_RATIO) ? TRIAL_RATIO : caps.ratios[0];
    const quality = caps.qualities.includes(TRIAL_QUALITY) ? TRIAL_QUALITY : caps.qualities[0];
    const sizing = takesPixels(model) ? { size: pixelSize(ratio, quality) } : { size: TIER[quality], aspect_ratio: ratio };
    const gender = body.gender === 'm' ? 'm' : 'f';
    const prompt = buildPrompt(null, gender, 'استوديو رمادي', 'وقفة مسترخية', {}, ratio, false);

    // the visitor's own photo is the only reference, and it is not kept: it goes to the provider and no further
    const r = await fetch('https://openrouter.ai/api/v1/images', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://studio.sadara-ai.com',
        'X-Title': 'Sadara Studio'
      },
      body: JSON.stringify({
        model, prompt, input_references: [{ type: 'image_url', image_url: { url: image } }],
        response_format: 'url', ...sizing
      }),
      signal: AbortSignal.timeout(120000)
    });
    let data: any = null;
    try { data = await r.json(); } catch (_) { data = null; }
    const mediaUrl: string | null = data?.data?.[0]?.url ?? null;
    if (!r.ok || !mediaUrl) { await release(); return json({ ok: false, reason: 'trial_failed' }); }

    // kept privately like every other image, and handed over as a short-lived signed link
    const mediaType: string = data?.data?.[0]?.media_type ?? 'image/png';
    const ext = mediaType.includes('jpeg') || mediaType.includes('jpg') ? 'jpg' : 'png';
    const bin = await (await fetch(mediaUrl, { signal: AbortSignal.timeout(60000) })).arrayBuffer();
    const path = `trial/${crypto.randomUUID()}.${ext}`;
    const up = await admin.storage.from(BUCKET).upload(path, new Uint8Array(bin), { contentType: mediaType, upsert: false });
    if (up.error) { await release(); return json({ ok: false, reason: 'trial_failed' }); }
    const signed = await admin.storage.from(BUCKET).createSignedUrl(path, SIGNED_TTL);
    if (signed.error || !signed.data?.signedUrl) { await release(); return json({ ok: false, reason: 'trial_failed' }); }

    // The same three rows the app path writes, so a trial image counts in the owner's figures instead of being
    // invisible: a session (user_id null, which the trigger records as a guest), the image, and what the provider
    // charged for it. Only on success, so a released claim never leaves a half-row behind. A miss here must never
    // fail an image the visitor can already see.
    try {
      const sessionId = crypto.randomUUID();
      const sess = await admin.from('sessions').insert({
        id: sessionId, user_id: null, model_key: model, gender,
        background_key: 'استوديو رمادي', pose_key: 'وقفة مسترخية',
        status: 'done', source: 'trial', credits_spent: 0, completed_at: new Date().toISOString()
      });
      if (sess.error) throw new Error('trial_session: ' + sess.error.message);
      const img = await admin.from('images').insert({
        id: crypto.randomUUID(), session_id: sessionId, user_id: null, kind: 'result',
        url: path, resolution: String((sizing as { size?: string }).size ?? quality), credits_spent: 0
      });
      if (img.error) throw new Error('trial_image: ' + img.error.message);
      const usd = Number(data?.usage?.cost);
      const cost = await admin.from('job_costs').insert({
        job_id: crypto.randomUUID(), session_id: sessionId, model,
        cost_usd: Number.isFinite(usd) ? usd : null
      });
      if (cost.error) throw new Error('trial_cost: ' + cost.error.message);
    } catch (e) {
      // the image is made and the visitor has it: the books can miss a trial, they must not break it
      console.error('trial rows', String((e as Error)?.message ?? e));
    }

    return json({ ok: true, url: signed.data.signedUrl });
  } catch (_) {
    await release();
    return json({ ok: false, reason: 'trial_failed' });
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, reason: 'method' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  let body: any = {};
  try { body = await req.json(); } catch { return json({ ok: false, reason: 'body' }, 400); }

  // The home page's free try (owner, 2027-01-02). It comes before the sign-in check on purpose: a visitor with no
  // account has no token to send, and everything below this line is for signed-in users only.
  if (body.action === 'trial') return await trial(admin, req, body);

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return json({ ok: false, reason: 'auth' }, 401);

  const { data: userData, error: userErr } = await admin.auth.getUser(authHeader.replace('Bearer ', ''));
  if (userErr || !userData?.user) return json({ ok: false, reason: 'auth' }, 401);
  const userId = userData.user.id;

  // the wizard asks which shapes and qualities to offer; the answer follows the image model set in admin settings
  if (body.action === 'config') {
    const caps = await modelCaps(await activeModel(admin));
    const lim = await planLimits(admin, userId);
    return json({ ok: true, ratios: caps.ratios, qualities: caps.qualities, default_ratio: DEFAULT_RATIO,
      plan: lim.plan, plan_quality: lim.quality, max_poses: lim.poses,
      free: { models: Object.keys(CAST).filter((k) => CAST[k].free), quality: FREE_QUALITY,
        monthly: FREE_MONTHLY, left: await freeLeft(admin, userId) } });
  }

  // A job whose worker died (a killed isolate, a lost connection) leaves its row «running» for ever. The app asks
  // for this while it polls, so a stalled image fails visibly with its credits back instead of sitting at 95%.
  // Six minutes is far beyond any stage this function writes: every stage refreshes updated_at, and the provider
  // call and the download each carry their own deadline.
  if (body.action === 'reap') {
    const cutoff = new Date(Date.now() - 6 * 60000).toISOString();
    const { data: stale } = await admin.from('jobs')
      .select('id,session_id,credits')
      .eq('user_id', userId).in('status', ['queued', 'running']).lt('updated_at', cutoff);
    let reaped = 0;
    for (const j of stale ?? []) {
      const cost = Number((j as any).credits ?? 0);
      const { error } = await admin.from('jobs').update({
        status: 'failed',
        stage: 'failed',
        error: 'stalled',
        refunded: cost > 0,
        updated_at: new Date().toISOString()
      }).eq('id', (j as any).id).in('status', ['queued', 'running']);
      if (error) continue;
      reaped++;
      if (cost > 0) await admin.rpc('refund_credits', {
        p_user: userId, p_cost: cost, p_session: (j as any).session_id, p_reason: 'refund_stalled'
      });
      if ((j as any).session_id) {
        await admin.from('sessions').update({ status: 'failed' }).eq('id', (j as any).session_id).neq('status', 'done');
      }
    }
    return json({ ok: true, reaped });
  }

  // Rows whose small copy never got made (an older worker was killed inside that step) are filled here, one image
  // at a time, so no single call can run into the CPU limit. The app asks for it, and it reports what is left.
  if (body.action === 'thumbs') {
    const { data: rows } = await admin.from('images')
      .select('id,url')
      .eq('user_id', userId).is('deleted_at', null).is('thumb_url', null).not('url', 'is', null)
      .order('created_at', { ascending: false }).limit(1);
    let made = 0;
    let failed = 0;
    for (const r of rows ?? []) {
      const path = String((r as any).url || '');
      if (!path || /^https?:/i.test(path)) continue;
      const tp = `${userId}/thumbs/${(r as any).id}.jpg`;
      const dl = await admin.storage.from(BUCKET).download(path);
      if (dl.error || !dl.data) { failed++; continue; }
      try {
        const { Image } = await import('https://deno.land/x/imagescript@1.2.17/mod.ts');
        const img = await Image.decode(new Uint8Array(await dl.data.arrayBuffer()));
        const longest = Math.max(img.width, img.height);
        if (longest > 480) img.resize(Math.round((img.width * 480) / longest), Math.round((img.height * 480) / longest));
        const jpg = await img.encodeJPEG(70);
        const up = await admin.storage.from(BUCKET).upload(tp, jpg, { contentType: 'image/jpeg', upsert: true });
        if (up.error) { failed++; continue; }
        const upd = await admin.from('images').update({ thumb_url: tp }).eq('id', (r as any).id);
        if (upd.error) { failed++; continue; }
        made++;
      } catch (_) { failed++; }
    }
    const { count } = await admin.from('images')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId).is('deleted_at', null).is('thumb_url', null).not('url', 'is', null);
    return json({ ok: true, made, failed, left: count ?? 0 });
  }

  // a retry names the failed job and reuses everything it was created with: photo, shape, quality and garment
  let prior: any = null;
  if (body.retry_job) {
    const { data } = await admin.from('jobs')
      .select('id,user_id,session_id,ref_path,quality,ratio,garment,pose')
      .eq('id', String(body.retry_job)).eq('user_id', userId).maybeSingle();
    if (!data) return json({ ok: false, reason: 'job' }, 404);
    prior = data;
  }
  const sessionId: string | undefined = prior ? prior.session_id : body.session_id;
  const refPath: string | undefined = prior ? (prior.ref_path ?? undefined) : body.ref_path;
  if (!sessionId) return json({ ok: false, reason: 'session' }, 400);
  // the product photo must be one this user uploaded (the service role below can read every folder)
  if (refPath != null && !(typeof refPath === 'string' && refPath.startsWith(`${userId}/refs/`) &&
      !refPath.includes('..') && /\.(jpe?g|png|webp)$/i.test(refPath))) {
    return json({ ok: false, reason: 'ref' }, 400);
  }

  const { data: settings } = await admin
    .from('app_settings')
    .select('key,value')
    .in('key', ['generation_enabled']);
  const enabled = (settings ?? []).find((s: any) => s.key === 'generation_enabled');
  if (String(enabled?.value ?? 'true') !== 'true') {
    await closeSession(admin, sessionId, userId, 'disabled');
    return json({ ok: false, reason: 'disabled' });
  }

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

  const caps = await modelCaps(await activeModel(admin));
  let quality = ['HD', '2K', '4K'].includes(String(prior ? prior.quality : body.quality)) ? String(prior ? prior.quality : body.quality) : 'HD';
  let ratio = String((prior ? prior.ratio : body.aspect_ratio) ?? DEFAULT_RATIO);
  const garment = prior
    ? { name: cleanText(prior.garment?.name), category: cleanText(prior.garment?.category, 30) }
    : { name: cleanText(body.garment?.name), category: cleanText(body.garment?.category, 30) };
  if (prior) {
    // the admin may have switched image models since: a retry steps down to what this one can make
    if (!caps.ratios.includes(ratio)) ratio = caps.ratios[0];
    if (!caps.qualities.includes(quality)) quality = caps.qualities[caps.qualities.length - 1];
  } else {
    // refuse a shape or quality the active model cannot make, before any credit is reserved
    if (!caps.ratios.includes(ratio)) {
      await closeSession(admin, sessionId, userId, 'ratio');
      return json({ ok: false, reason: 'ratio', ratios: caps.ratios }, 400);
    }
    if (!caps.qualities.includes(quality)) {
      await closeSession(admin, sessionId, userId, 'quality');
      return json({ ok: false, reason: 'quality', qualities: caps.qualities }, 400);
    }
  }
  // the plan's limits; a retry repeats a job that was already allowed, so it is not checked again
  if (!prior) {
    const lim = await planLimits(admin, userId);
    // a model can be held to some plans; the picker hides it too, so this is the backstop that makes it true
    if (cast?.plans && !cast.plans.includes(lim.plan)) {
      await closeSession(admin, sessionId, userId, 'plan_model');
      return json({ ok: false, reason: 'plan_model' }, 403);
    }
    if (QUALITY_RANK.indexOf(quality) > QUALITY_RANK.indexOf(lim.quality)) {
      await closeSession(admin, sessionId, userId, 'plan_quality');
      return json({ ok: false, reason: 'plan_quality', plan_quality: lim.quality }, 403);
    }
    if (lim.poses != null) {
      const want = typeof body.pose === 'string' ? body.pose : String(session.pose_key ?? '');
      const { data: had } = await admin.from('jobs').select('pose').eq('session_id', sessionId);
      const seen = new Set((had ?? []).map((r: any) => String(r.pose ?? '')));
      // other poses of the same shoot may be running, so the session is left as it is
      if (!seen.has(want) && seen.size >= lim.poses) {
        return json({ ok: false, reason: 'plan_poses', max_poses: lim.poses }, 403);
      }
    }
  }
  // the free model costs nothing at HD while the month's free images last
  const cost = cast?.free && quality === FREE_QUALITY && (await freeLeft(admin, userId)) > 0 ? 0 : creditCost(quality);
  // one session holds every pose of a shoot, so each request names its pose; a known key only. A request without
  // one (an older wizard, a session made before shoots were grouped) uses the pose stored on the session row.
  const pose: string | null = prior
    ? (prior.pose ?? session.pose_key ?? null)
    : (typeof body.pose === 'string' && POSE[body.pose] ? body.pose : (session.pose_key ?? null));

  let creditsLeft: number;
  if (cost > 0) {
    const reserved = await admin.rpc('reserve_credits', {
      p_user: userId, p_cost: cost, p_session: sessionId
    });
    if (reserved.error) {
      await closeSession(admin, sessionId, userId, 'credits');
      return json({ ok: false, reason: 'credits', detail: reserved.error.message }, 500);
    }
    if (reserved.data === null) {
      await closeSession(admin, sessionId, userId, 'credits');
      return json({ ok: false, reason: 'credits' }, 402);
    }
    creditsLeft = Number(reserved.data);
  } else {
    // a free image reserves nothing, so there is nothing to refund if it fails
    const { data: prof } = await admin.from('profiles').select('credits').eq('id', userId).maybeSingle();
    creditsLeft = Number(prof?.credits ?? 0);
  }

  const { data: job, error: jobErr } = await admin.from('jobs').insert({
    user_id: userId,
    session_id: sessionId,
    status: 'queued',
    stage: 'queued',
    quality,
    pose,
    ref_path: refPath ?? null,
    ratio,
    garment,
    credits: cost
  }).select('id').single();

  if (jobErr || !job) {
    await closeSession(admin, sessionId, userId, 'job');
    if (cost > 0) await admin.rpc('refund_credits', {
      p_user: userId, p_cost: cost, p_session: sessionId, p_reason: 'refund_no_job'
    });
    return json({ ok: false, reason: 'job', detail: jobErr?.message ?? null }, 500);
  }

  const work = runJob(admin, {
    id: job.id, user_id: userId, session_id: sessionId, quality, credits: cost, ratio, pose,
    ref_path: refPath ?? null,
    // product name and category from the wizard, only used to describe the garment in the prompt
    garment
  });
  // the response goes back now; the function keeps working after it
  const rt = (globalThis as any).EdgeRuntime;
  if (rt && typeof rt.waitUntil === 'function') rt.waitUntil(work);
  else await work;

  return json({ ok: true, job_id: job.id, stage: 'queued', credits_left: creditsLeft }, 202);
});
