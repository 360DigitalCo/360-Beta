import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const DOMAIN = "url.360-search.com";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

function cleanUrl(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function cleanText(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanTags(value: unknown) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((tag) => cleanText(tag, 32).replace(/[^a-zA-Z0-9 _-]/g, "")).filter(Boolean))].slice(0, 10);
}

// Best-effort per-instance guard. Short.io also enforces its own API limits.
const attempts = new Map<string, number[]>();
function allowCreate(ip: string) {
  const now = Date.now();
  const recent = (attempts.get(ip) || []).filter((time) => now - time < 60_000);
  if (recent.length >= 5) return false;
  recent.push(now);
  attempts.set(ip, recent);
  if (attempts.size > 5000) {
    for (const [key, times] of attempts) {
      if (!times.length || now - times[times.length - 1] > 120_000) attempts.delete(key);
    }
  }
  return true;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (!allowCreate(ip)) return json({ error: "Too many link requests. Please try again in a minute.", code: "RATE_LIMITED" }, 429);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Request body must be valid JSON." }, 400);
  }

  const destination = cleanUrl(body.url);
  const alias = cleanText(body.alias, 40);
  const title = cleanText(body.title, 100);
  const tags = cleanTags(body.tags);
  const utm = {
    utmSource: cleanText(body.utmSource, 100),
    utmMedium: cleanText(body.utmMedium, 100),
    utmCampaign: cleanText(body.utmCampaign, 100),
    utmTerm: cleanText(body.utmTerm, 100),
    utmContent: cleanText(body.utmContent, 100),
  };
  const splitUrl = body.splitURL ? cleanUrl(body.splitURL) : null;
  const splitPercent = Number.isFinite(Number(body.splitPercent)) ? Math.round(Number(body.splitPercent)) : 50;
  const iphoneUrl = body.iphoneURL ? cleanUrl(body.iphoneURL) : null;
  const androidUrl = body.androidURL ? cleanUrl(body.androidURL) : null;

  if (!destination) return json({ error: "Enter a valid HTTP or HTTPS URL." }, 400);
  if (alias && !/^[a-zA-Z0-9_-]{3,40}$/.test(alias)) {
    return json({ error: "Aliases must be 3–40 characters and use only letters, numbers, hyphens, or underscores." }, 400);
  }
  if (body.splitURL && !splitUrl) return json({ error: "The A/B destination must be a valid HTTP or HTTPS URL." }, 400);
  if (body.iphoneURL && !iphoneUrl) return json({ error: "The iPhone destination must be a valid HTTP or HTTPS URL." }, 400);
  if (body.androidURL && !androidUrl) return json({ error: "The Android destination must be a valid HTTP or HTTPS URL." }, 400);
  if (splitUrl && (splitPercent < 1 || splitPercent > 99)) {
    return json({ error: "The A/B split must be between 1% and 99%." }, 400);
  }

  const apiKey = Deno.env.get("SHORTIO_API_KEY");
  if (!apiKey) return json({ error: "The short-link service is not configured." }, 503);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const payload: Record<string, unknown> = {
      domain: DOMAIN,
      originalURL: destination,
      // Reuse an existing link when the same destination is shortened again.
      allowDuplicates: false,
      ...(alias ? { path: alias } : {}),
      ...(title ? { title } : {}),
      ...(tags.length ? { tags } : {}),
      ...Object.fromEntries(Object.entries(utm).filter(([, value]) => value)),
      ...(splitUrl ? { splitURL: splitUrl, splitPercent } : {}),
      ...(iphoneUrl ? { iphoneURL: iphoneUrl } : {}),
      ...(androidUrl ? { androidURL: androidUrl } : {}),
    };

    const response = await fetch("https://api.short.io/links", {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok || !(result.shortURL || result.secureShortURL)) {
      const status = response.status === 409 ? 409 : response.status === 429 ? 429 : 502;
      return json({
        error: result?.message || result?.error || (status === 409 ? "That alias is already in use." : "The short-link provider could not create this link."),
        code: status === 409 ? "ALIAS_TAKEN" : status === 429 ? "RATE_LIMITED" : "SHORTENER_UPSTREAM_ERROR",
      }, status);
    }

    return json({
      shortUrl: result.secureShortURL || result.shortURL,
      alias: result.path || alias || null,
      originalUrl: result.originalURL || destination,
      linkId: result.idString || result.id || null,
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    return json({
      error: aborted ? "The short-link provider took too long to respond." : "Could not reach the short-link provider.",
      code: aborted ? "UPSTREAM_TIMEOUT" : "UPSTREAM_UNAVAILABLE",
    }, 502);
  } finally {
    clearTimeout(timeout);
  }
});
