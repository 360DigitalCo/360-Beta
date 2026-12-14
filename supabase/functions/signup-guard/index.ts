import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

async function hashIp(ip: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('360-signup:' + ip));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}


const PIXABAY_CACHE_MS = 5 * 60 * 1000;
const pixabayCache = new Map<string, { expires: number; hits: any[] }>();
const pixabaySearchRate = new Map<string, { count: number; reset: number }>();

function isPixabayUrl(value: unknown) {
  if (typeof value !== 'string') return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && (u.hostname === 'pixabay.com' || u.hostname.endsWith('.pixabay.com'));
  } catch { return false; }
}

function cleanPixabayHit(hit: any) {
  if (!Number.isSafeInteger(Number(hit?.id)) || !isPixabayUrl(hit?.previewURL) ||
      !isPixabayUrl(hit?.webformatURL) || !isPixabayUrl(hit?.pageURL)) return null;
  return {
    id: Number(hit.id),
    tags: String(hit.tags || '').slice(0, 160),
    previewURL: hit.previewURL,
    webformatURL: hit.webformatURL,
    pageURL: hit.pageURL,
    user: String(hit.user || 'Pixabay contributor').slice(0, 80),
  };
}

async function searchPixabay(query: string, ipHash: string) {
  const key = Deno.env.get('PIXABAY_PFP_KEY');
  if (!key) return { error: 'Pixabay picture search is not configured yet.', status: 503 };

  const cacheKey = query.trim().toLowerCase();
  const cached = pixabayCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return { hits: cached.hits, cached: true };

  const now = Date.now();
  let rate = pixabaySearchRate.get(ipHash);
  if (!rate || rate.reset <= now) rate = { count: 0, reset: now + 60_000 };
  if (rate.count >= 10) return { error: 'You have searched enough for now. Try again in a minute.', status: 429 };
  rate.count++;
  pixabaySearchRate.set(ipHash, rate);

  const url = new URL('https://pixabay.com/api/');
  url.searchParams.set('key', key);
  url.searchParams.set('q', query);
  url.searchParams.set('image_type', 'photo');
  url.searchParams.set('orientation', 'vertical');
  url.searchParams.set('safesearch', 'true');
  url.searchParams.set('per_page', '16');
  url.searchParams.set('min_width', '256');
  url.searchParams.set('min_height', '256');

  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return {
    error: typeof data?.message === 'string' ? data.message : 'Pixabay search failed.',
    status: response.status === 429 ? 429 : 502,
  };

  const hits = (Array.isArray(data?.hits) ? data.hits : []).map(cleanPixabayHit).filter(Boolean);
  pixabayCache.set(cacheKey, { expires: now + PIXABAY_CACHE_MS, hits });
  return { hits, cached: false };
}

function sniffImage(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
  return null;
}

async function storePixabayAvatar(userId: string, imageId: number) {
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const baseUrl = Deno.env.get('SUPABASE_URL');
  if (!serviceKey || !anonKey || !baseUrl) {
    return { warning: 'Pixabay picture storage is not available right now. Your color avatar was kept.' };
  }

  const base = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  const response = await fetch(base + '/functions/v1/pfp-scan', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      'x-360-internal-key': serviceKey,
    },
    body: JSON.stringify({
      action: 'pixabay-signup-save',
      user_id: userId,
      image_id: imageId,
    }),
    signal: AbortSignal.timeout(60000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result?.avatar_url) {
    const reason = typeof result?.error === 'string' ? result.error : 'The picture could not be checked and saved.';
    return { warning: reason + ' Your color avatar was kept.' };
  }
  return { avatar_url: result.avatar_url as string };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  const ip = (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const ipHash = await hashIp(ip);

  if (body?.action === 'pixabay-search') {
    const query = typeof body.query === 'string' ? body.query.trim().slice(0, 100) : '';
    if (query.length < 2) return json({ error: 'Enter at least two characters to search.' }, 400);
    try {
      const result = await searchPixabay(query, ipHash);
      if ('error' in result) return json({ error: result.error }, result.status || 502);
      return json({ hits: result.hits, cached: result.cached, attribution: 'Pixabay' });
    } catch (error) {
      console.error('[signup-guard] Pixabay search:', error instanceof Error ? error.message : String(error));
      return json({ error: 'Could not reach Pixabay right now. Try again shortly.' }, 502);
    }
  }

  const { email, password, captchaToken, data: rawData = {}, emailRedirectTo } = body || {};
  if (!email || !password) return json({ error: 'Email and password are required.' }, 400);
  const data = { ...rawData };
  const ageAnswers = data.age_verification;
  delete data.age_verification;

  const birthParts = String(data.birthdate || '').slice(0, 10).split('-').map(Number);
  const birthYear = birthParts[0], birthMonth = birthParts[1], birthDay = birthParts[2];
  const birthCheck = new Date(Date.UTC(birthYear, birthMonth - 1, birthDay));
  const months = ['january','february','march','april','may','june','july','august','september','october','november','december'];
  const yearAnswer = Number(ageAnswers?.year);
  const ageAnswer = Number(ageAnswers?.age);
  const monthAnswer = String(ageAnswers?.month || '').trim().toLowerCase();
  const expectedMonth = months[birthMonth - 1];
  const expectedAge = new Date().getUTCFullYear() - birthYear;
  const ageScore =
    Number(yearAnswer === birthYear) +
    Number(ageAnswer === expectedAge || ageAnswer === expectedAge - 1) +
    Number(monthAnswer === expectedMonth || (monthAnswer.length >= 3 && expectedMonth?.startsWith(monthAnswer)));

  if (birthParts.length !== 3 || !birthParts.every(Number.isFinite) ||
      birthCheck.getUTCFullYear() !== birthYear || birthCheck.getUTCMonth() !== birthMonth - 1 ||
      birthCheck.getUTCDate() !== birthDay || ageScore < 2) {
    return json({ error: 'Complete the three signup verification questions before continuing.' }, 400);
  }

  const pixabayImageId = Number(data.pixabay_image_id);
  delete data.pixabay_image_id;

  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const { data: problem, error: chkErr } = await admin.rpc('check_signup', {
    p_ip_hash: ipHash,
    p_username: String(data.username || ''),
    p_first: String(data.first_name || ''),
    p_last: String(data.last_name || ''),
    p_birthdate: String(data.birthdate || ''),
  });
  if (chkErr) return json({ error: 'Could not verify signup. Try again.' }, 500);
  if (problem) return json({ error: problem }, 400);

  const anon = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false } });
  const { data: out, error } = await anon.auth.signUp({
    email, password,
    options: { data, captchaToken, emailRedirectTo },
  });
  if (error) return json({ error: error.message }, error.status && error.status < 500 ? error.status : 400);

  let age_warning: string | undefined;
  if (out.user?.id) {
    const { error: ageSaveError } = await admin.from('profiles')
      .update({ age_verified: true })
      .eq('id', out.user.id);
    if (ageSaveError) {
      console.error('[signup-guard] age status save:', ageSaveError.message);
      age_warning = 'Your account was created, but age verification must be completed after sign-in.';
    }
  }

  await admin.rpc('record_signup', { p_ip_hash: ipHash });

  let avatar_url: string | undefined;
  let avatar_warning: string | undefined;
  if (Number.isSafeInteger(pixabayImageId) && pixabayImageId > 0 && out.user?.id) {
    try {
      const saved = await storePixabayAvatar(out.user.id, pixabayImageId);
      avatar_url = saved.avatar_url;
      avatar_warning = saved.warning;
    } catch (error) {
      console.error('[signup-guard] Pixabay avatar save:', error instanceof Error ? error.message : String(error));
      avatar_warning = 'Your account was created, but the picture could not be saved.';
    }
  }

  return json({ user: out.user, session: out.session, avatar_url, avatar_warning, age_warning });
});
