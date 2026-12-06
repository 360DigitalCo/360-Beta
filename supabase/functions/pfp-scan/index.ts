import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-360-internal-key',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const MAX_BYTES = 3 * 1024 * 1024;

const PROMPT = `You are a strict image moderator for a community that includes teenagers. The image will be used as a profile picture.
Mark it unsafe if it contains any of: nudity or sexual content, suggestive poses, gore or graphic injury, graphic violence, weapons aimed at people, drugs or drug use, self-harm, hate symbols, extremist imagery, harassment text or slurs, a screenshot of private information, or anything else inappropriate for a profile picture.
Reply with JSON only: {"safe": true|false, "reason": "short phrase"}`;

function privateHost(h: string) {
  return /^(localhost|.*\.local|.*\.internal)$/i.test(h) ||
    /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|::1|fc|fd|fe80)/i.test(h);
}

async function resolvesPublic(host: string) {
  if (privateHost(host)) return false;
  for (const t of ['A', 'AAAA'] as const) {
    try {
      const ips = await Deno.resolveDns(host, t);
      if (ips.some((ip) => privateHost(String(ip)))) return false;
    } catch { /* no record of this type */ }
  }
  return true;
}

function sniff(b: Uint8Array): string | null {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'image/gif';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return 'image/webp';
  return null;
}

function b64(b: Uint8Array) {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

async function fetchImage(url: string): Promise<{ bytes: Uint8Array; type: string } | { error: string }> {
  let u: URL;
  try { u = new URL(url); } catch { return { error: 'That is not a valid link.' }; }
  if (u.protocol !== 'https:') return { error: 'Use an https link.' };
  if (u.username || u.password) return { error: 'That link is not allowed.' };
  if (!(await resolvesPublic(u.hostname))) return { error: 'That link is not allowed.' };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 10000);
  try {
    const r = await fetch(u, { signal: ctl.signal, redirect: 'error', headers: { 'User-Agent': '360-pfp-scan' } });
    if (!r.ok) return { error: 'Could not load that image.' };
    const len = Number(r.headers.get('content-length') || 0);
    if (len > MAX_BYTES) return { error: 'Image is too large (3 MB max).' };
    const reader = r.body!.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_BYTES) { ctl.abort(); return { error: 'Image is too large (3 MB max).' }; }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let o = 0;
    for (const c of chunks) { bytes.set(c, o); o += c.length; }
    const type = sniff(bytes);
    if (!type) return { error: 'Use a PNG, JPG, GIF or WebP image.' };
    return { bytes, type };
  } catch {
    return { error: 'Could not load that image.' };
  } finally {
    clearTimeout(timer);
  }
}

type Verdict = { safe: boolean; reason: string };
const dbg: string[] = [];

function parseVerdict(txt: string): Verdict | null {
  const mm = txt.match(/\{[\s\S]*\}/);
  if (!mm) return null;
  try {
    const v = JSON.parse(mm[0]);
    if (typeof v.safe === 'boolean') return { safe: v.safe, reason: String(v.reason || '') };
  } catch { /* not json */ }
  return null;
}

async function chatVision(base: string, key: string, model: string, dataUrl: string, extra: Record<string, string> = {}): Promise<Verdict | null> {
  const r = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, ...extra },
    body: JSON.stringify({
      model, temperature: 0, max_tokens: 150,
      messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT }, { type: 'image_url', image_url: { url: dataUrl } }] }],
    }),
  });
  if (!r.ok) { dbg.push(`${model} ${r.status} ${(await r.text()).slice(0, 100)}`); return null; }
  const j = await r.json();
  const v = parseVerdict(j.choices?.[0]?.message?.content || '');
  if (!v) dbg.push(`${model} unparsable`);
  return v;
}

async function visionModels(base: string, key: string, free: boolean): Promise<string[]> {
  // Groq's current multimodal production model replaces the retired Llama 4 Scout route.
  if (base === 'https://api.groq.com/openai/v1') return ['qwen/qwen3.8-27b'];
  try {
    const r = await fetch(`${base}/models`, { headers: { Authorization: `Bearer ${key}` } });
    if (!r.ok) { dbg.push(`models ${base} ${r.status}`); return []; }
    const j = await r.json();
    const list: any[] = j.data || [];
    if (free) {
      return list
        .filter((m) => (m.architecture?.input_modalities || []).includes('image') && Number(m.pricing?.prompt) === 0 && Number(m.pricing?.completion) === 0)
        .map((m) => m.id).slice(0, 4);
    }
    return [];
  } catch (e) { dbg.push(`models ${base} ${String(e)}`); return []; }
}

async function hfVerdict(bytes: Uint8Array, type: string): Promise<Verdict | null> {
  const key = Deno.env.get('HF_TOKEN');
  if (!key) return null;
  try {
    const r = await fetch('https://router.huggingface.co/hf-inference/models/Falconsai/nsfw_image_detection', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': type }, body: bytes,
    });
    if (!r.ok) { dbg.push(`hf ${r.status}`); return null; }
    const j = await r.json();
    const nsfw = (Array.isArray(j) ? j : []).find((x: any) => x.label === 'nsfw');
    if (!nsfw) return null;
    return { safe: nsfw.score < 0.3, reason: nsfw.score >= 0.3 ? 'explicit content' : '' };
  } catch (e) { dbg.push(`hf ${String(e)}`); return null; }
}

async function sightengineVerdict(url: string): Promise<Verdict | null> {
  const user = Deno.env.get('SIGHTENGINE_USER');
  const secret = Deno.env.get('SIGHTENGINE_SECRET');
  if (!user || !secret) return null;
  try {
    const q = new URLSearchParams({ url, models: 'nudity-2.1,offensive,gore-2.0', api_user: user, api_secret: secret });
    const r = await fetch(`https://api.sightengine.com/1.0/check.json?${q}`);
    if (!r.ok) { dbg.push(`sightengine ${r.status}`); return null; }
    const j = await r.json();
    if (j.status !== 'success') return null;
    const n = j.nudity || {};
    const bad = Math.max(n.sexual_activity || 0, n.sexual_display || 0, n.erotica || 0, j.gore?.prob || 0, j.offensive?.prob || 0);
    return { safe: bad < 0.4, reason: bad >= 0.4 ? 'explicit or graphic content' : '' };
  } catch (e) { dbg.push(`sightengine ${String(e)}`); return null; }
}

async function moderate(dataUrl: string, url: string, bytes: Uint8Array, type: string): Promise<Verdict | null> {
  const groq = Deno.env.get('GROQ_API_KEY');
  const or = Deno.env.get('OPENROUTER_API_KEY');
  if (groq) {
    for (const m of await visionModels('https://api.groq.com/openai/v1', groq, false)) {
      const v = await chatVision('https://api.groq.com/openai/v1', groq, m, dataUrl);
      if (v) return v;
    }
  }
  if (or) {
    const extra = { 'HTTP-Referer': 'https://360-search.com', 'X-Title': '360 pfp scan' };
    for (const m of await visionModels('https://openrouter.ai/api/v1', or, true)) {
      const v = await chatVision('https://openrouter.ai/api/v1', or, m, dataUrl, extra);
      if (v) return v;
    }
  }
  const viaSe = await sightengineVerdict(url);
  if (viaSe) return viaSe;
  const viaHf = await hfVerdict(bytes, type);
  if (viaHf) return viaHf;
  console.error('pfp-scan no provider', dbg.slice(0, 6).join(' | '));
  return null;
}

async function scan(url: string) {
  const img = await fetchImage(url);
  if ('error' in img) return { ok: false, error: img.error };
  const v = await moderate(`data:${img.type};base64,${b64(img.bytes)}`, url, img.bytes, img.type);
  if (!v) return { ok: false, error: 'Could not check that image right now. Try again in a minute.', unavailable: true };
  if (!v.safe) return { ok: false, error: 'That image is not allowed as a profile picture.', rejected: true, reason: v.reason };
  return { ok: true };
}

const PIXABAY_CACHE_MS = 24 * 60 * 60 * 1000;
const pixabayCache = new Map<string, { expires: number; hits: any[] }>();
const pixabaySearchRate = new Map<string, { count: number; reset: number }>();

function isPixabayUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && (u.hostname === 'pixabay.com' || u.hostname.endsWith('.pixabay.com'));
  } catch { return false; }
}

function cleanPixabayHit(hit: any) {
  if (!Number.isSafeInteger(Number(hit?.id)) || !isPixabayUrl(hit?.previewURL) || !isPixabayUrl(hit?.webformatURL) || !isPixabayUrl(hit?.pageURL)) return null;
  return {
    id: Number(hit.id),
    tags: String(hit.tags || '').slice(0, 160),
    previewURL: hit.previewURL,
    webformatURL: hit.webformatURL,
    pageURL: hit.pageURL,
    user: String(hit.user || 'Pixabay contributor').slice(0, 80),
  };
}

async function fetchPixabayHit(imageId: number, key: string) {
  const url = new URL('https://pixabay.com/api/');
  url.searchParams.set('key', key);
  url.searchParams.set('id', String(imageId));
  url.searchParams.set('image_type', 'photo');
  url.searchParams.set('safesearch', 'true');
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data?.message === 'string' ? data.message : 'Pixabay returned HTTP ' + response.status);
  const hit = (Array.isArray(data?.hits) ? data.hits : []).find((item: any) => Number(item.id) === imageId);
  return hit ? cleanPixabayHit(hit) : null;
}

async function pixabaySearch(query: string, userId: string) {
  const key = Deno.env.get('PIXABAY_PFP_KEY');
  if (!key) return { error: 'Pixabay search is not configured yet. Add PIXABAY_PFP_KEY to Supabase secrets.', status: 503 };
  const cacheKey = query.trim().toLowerCase();
  const cached = pixabayCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return { hits: cached.hits, cached: true };

  const now = Date.now();
  let rate = pixabaySearchRate.get(userId);
  if (!rate || rate.reset <= now) rate = { count: 0, reset: now + 60_000 };
  if (rate.count >= 10) return { error: 'You have searched enough for now. Try again in a minute.', status: 429 };
  rate.count++;
  pixabaySearchRate.set(userId, rate);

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
  if (!response.ok) {
    const status = response.status === 429 ? 429 : 502;
    return { error: typeof data?.message === 'string' ? data.message : 'Pixabay search failed.', status };
  }
  const hits = (Array.isArray(data?.hits) ? data.hits : []).map(cleanPixabayHit).filter(Boolean);
  pixabayCache.set(cacheKey, { expires: now + PIXABAY_CACHE_MS, hits });
  return { hits, cached: false };
}

async function savePixabayAvatar(admin: any, userId: string, imageId: number) {
  const key = Deno.env.get('PIXABAY_PFP_KEY');
  if (!key) return { error: 'Pixabay search is not configured yet. Add PIXABAY_PFP_KEY to Supabase secrets.', status: 503 };
  const hit = await fetchPixabayHit(imageId, key);
  if (!hit) return { error: 'That Pixabay image could not be found. Search again and choose another.', status: 404 };

  const image = await fetchImage(hit.webformatURL);
  if ('error' in image) return { error: image.error, status: 400 };
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(image.type)) {
    return { error: 'Pixabay returned an unsupported image format. Choose a different picture.', status: 415 };
  }

  const verdict = await moderate(`data:${image.type};base64,${b64(image.bytes)}`, hit.webformatURL, image.bytes, image.type);
  if (!verdict) return { error: 'Could not check that image right now. Try another picture in a minute.', status: 503 };
  if (!verdict.safe) return { error: 'That image is not allowed as a profile picture.', status: 400 };

  const ext = image.type === 'image/jpeg' ? 'jpg' : image.type === 'image/png' ? 'png' : 'webp';
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const bucket = admin.storage.from('profile-pictures');
  const { error: uploadError } = await bucket.upload(path, image.bytes, {
    contentType: image.type,
    cacheControl: '31536000',
    upsert: false,
  });
  if (uploadError) {
    console.error('[pfp-scan] Pixabay storage upload:', uploadError.message);
    return { error: 'Could not save that profile picture.', status: 500 };
  }

  const { data: publicData } = bucket.getPublicUrl(path);
  const avatarUrl = publicData?.publicUrl;
  if (!avatarUrl) {
    await bucket.remove([path]).catch(() => {});
    return { error: 'Could not create a profile picture link.', status: 500 };
  }

  const { error: profileError } = await admin.from('profiles').update({
    avatar_url: avatarUrl,
    avatar_style: 'url',
    avatar_seed: null,
    updated_at: new Date().toISOString(),
  }).eq('id', userId);
  if (profileError) {
    await bucket.remove([path]).catch(() => {});
    console.error('[pfp-scan] Pixabay profile update:', profileError.message);
    return { error: 'Could not update your profile picture.', status: 500 };
  }

  return { avatar_url: avatarUrl, pixabay_page_url: hit.pageURL, attribution: 'Pixabay' };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const action = String(body?.action || 'scan');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const internalKey = req.headers.get('x-360-internal-key') || '';

  // Private server-to-server path used by signup-guard before a user has a session.
  // Use a dedicated header so the gateway never sees conflicting API keys.
  if (action === 'pixabay-signup-save' && serviceKey && internalKey === serviceKey) {
    const userId = String(body?.user_id || '');
    const imageId = Number(body?.image_id);
    if (!/^[0-9a-f-]{36}$/i.test(userId) || !Number.isSafeInteger(imageId) || imageId <= 0) {
      return json({ error: 'Choose a valid Pixabay picture.' }, 400);
    }
    const { data: userRecord, error: userError } = await admin.auth.admin.getUserById(userId);
    if (userError || !userRecord?.user) return json({ error: 'That signup could not be verified.' }, 404);
    try {
      const result = await savePixabayAvatar(admin, userId, imageId);
      if ('error' in result) return json({ error: result.error }, result.status || 502);
      return json({ ok: true, avatar_url: result.avatar_url, pixabay_page_url: result.pixabay_page_url, attribution: 'Pixabay' });
    } catch (error) {
      console.error('[pfp-scan] signup Pixabay save:', error instanceof Error ? error.message : error);
      return json({ error: 'Could not save that profile picture. Your color avatar will be kept.' }, 502);
    }
  }

  const { data: u } = await admin.auth.getUser(token);
  const user = u?.user;
  if (!user) return json({ error: 'Sign in first.' }, 401);

  const { data: prof } = await admin.from('profiles').select('banned').eq('id', user.id).maybeSingle();
  if (prof?.banned) return json({ error: 'Not allowed.' }, 403);
  if (action === 'pixabay-search') {
    const query = typeof body?.query === 'string' ? body.query.trim().slice(0, 100) : '';
    if (query.length < 2) return json({ error: 'Enter at least two characters to search.' }, 400);
    try {
      const result = await pixabaySearch(query, user.id);
      if ('error' in result) return json({ error: result.error }, result.status || 502);
      return json({ hits: result.hits, cached: result.cached, attribution: 'Pixabay' });
    } catch (error) {
      console.error('[pfp-scan] Pixabay search:', error instanceof Error ? error.message : error);
      return json({ error: 'Could not reach Pixabay right now. Try again shortly.' }, 502);
    }
  }

  if (action === 'pixabay-choose') {
    const imageId = Number(body?.image_id);
    if (!Number.isSafeInteger(imageId) || imageId <= 0) return json({ error: 'Choose a valid Pixabay image.' }, 400);
    try {
      const result = await savePixabayAvatar(admin, user.id, imageId);
      if ('error' in result) return json({ error: result.error }, result.status || 502);
      return json({ ok: true, avatar_url: result.avatar_url, pixabay_page_url: result.pixabay_page_url, attribution: result.attribution });
    } catch (error) {
      console.error('[pfp-scan] Pixabay choose:', error instanceof Error ? error.message : error);
      return json({ error: 'Could not save that Pixabay image. Try another one.' }, 502);
    }
  }

  const link = String(body?.url || '').trim();
  if (!link) return json({ error: 'Paste an image link first.' }, 400);

  const res = await scan(link);
  if (!res.ok) return json({ error: res.error }, res.unavailable ? 503 : 400);

  const { error } = await admin.from('profiles').update({
    avatar_url: link, avatar_style: 'url', avatar_seed: null, updated_at: new Date().toISOString(),
  }).eq('id', user.id);
  if (error) return json({ error: 'Could not save your picture.' }, 500);
  return json({ ok: true, avatar_url: link });
});
