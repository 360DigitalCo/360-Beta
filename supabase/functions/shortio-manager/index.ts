import { createClient } from "npm:@supabase/supabase-js@2";

const DOMAIN = "url.360-search.com";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

function cleanText(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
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

function safeLink(link: Record<string, any>) {
  return {
    id: String(link.idString || link.id || ""),
    url: link.secureShortURL || link.shortURL || "",
    path: link.path || "",
    title: link.title || "",
    destination: link.originalURL || "",
    tags: Array.isArray(link.tags) ? link.tags : [],
    createdAt: link.createdAt || null,
    archived: !!link.archived,
    utmSource: link.utmSource || "",
    utmMedium: link.utmMedium || "",
    utmCampaign: link.utmCampaign || "",
    splitURL: link.splitURL || "",
    splitPercent: link.splitPercent || 50,
    iphoneURL: link.iphoneURL || "",
    androidURL: link.androidURL || "",
  };
}

async function shortIo(path: string, apiKey: string, method = "GET", body?: unknown, base = "https://api.short.io") {
  const response = await fetch(base + path, {
    method,
    headers: {
      Authorization: apiKey,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(12_000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.message || data?.error || "Short.io request failed");
    (error as any).status = response.status;
    throw error;
  }
  return data;
}

async function getDomainId(apiKey: string) {
  const domains = await shortIo("/api/domains?limit=100&pattern=" + encodeURIComponent(DOMAIN), apiKey);
  const domain = Array.isArray(domains)
    ? domains.find((item: any) => String(item.hostname || "").toLowerCase() === DOMAIN)
    : null;
  return domain?.id ? Number(domain.id) : null;
}

async function ensureManagedLink(linkId: string, apiKey: string) {
  const domainId = await getDomainId(apiKey);
  if (!domainId) return false;
  const link = await shortIo("/links/" + encodeURIComponent(linkId), apiKey);
  return Number(link.DomainId || link.domainId) === domainId;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "Sign in required." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "Account verification is unavailable." }, 503);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData?.user) return json({ error: "Sign in required." }, 401);

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("is_admin, banned, account_deleted")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profileError) return json({ error: "Could not verify account permissions." }, 503);
  if (!profile?.is_admin || profile.banned || profile.account_deleted) {
    return json({ error: "Short-link management is restricted to active 360 administrators." }, 403);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON." }, 400);
  }

  const action = cleanText(body.action, 24);
  const linkId = cleanText(body.linkId, 120);
  const apiKey = Deno.env.get("SHORTIO_API_KEY");
  if (!apiKey) return json({ error: "The short-link service is not configured." }, 503);

  try {
    if (action === "list") {
      const domainId = await getDomainId(apiKey);
      if (!domainId) return json({ error: "The configured Short.io domain could not be found." }, 404);
      const pageToken = cleanText(body.pageToken, 512);
      const params = new URLSearchParams({
        domain_id: String(domainId),
        limit: "100",
        dateSortOrder: "desc",
      });
      if (pageToken) params.set("pageToken", pageToken);
      const result = await shortIo("/api/links?" + params.toString(), apiKey);
      return json({
        links: (Array.isArray(result.links) ? result.links : []).map((link: Record<string, any>) => safeLink(link)),
        count: Number(result.count || 0),
        nextPageToken: result.nextPageToken || null,
      });
    }

    if (!linkId || !/^(?:lnk_[a-zA-Z0-9_]+|[0-9]+)$/.test(linkId)) {
      return json({ error: "A valid Short.io link ID is required." }, 400);
    }

    if (action === "stats" || action === "update") {
      if (!await ensureManagedLink(linkId, apiKey)) return json({ error: "That link is not on the 360 short domain." }, 404);
    }

    if (action === "stats") {
      const result = await shortIo(
        "/statistics/link/" + encodeURIComponent(linkId) + "?period=last30&skipTops=true&clicksChartInterval=day",
        apiKey,
        "GET",
        undefined,
        "https://statistics.short.io",
      );
      return json({
        totalClicks: Number(result.totalClicks || 0),
        humanClicks: Number(result.humanClicks || 0),
        totalClicksChange: result.totalClicksChange || null,
        humanClicksChange: result.humanClicksChange || null,
        interval: result.interval || null,
        chart: result.chart || result.clicksChart || null,
      });
    }

    if (action === "update") {
      const update: Record<string, unknown> = {};
      if (typeof body.title === "string") update.title = cleanText(body.title, 100);
      if (typeof body.path === "string") {
        const path = cleanText(body.path, 40);
        if (path && !/^[a-zA-Z0-9_-]{3,40}$/.test(path)) return json({ error: "Slug must be 3–40 letters, numbers, hyphens or underscores." }, 400);
        update.path = path || null;
      }
      if (typeof body.destination === "string") {
        const destination = cleanUrl(body.destination);
        if (!destination) return json({ error: "Destination must be a valid HTTP or HTTPS URL." }, 400);
        update.originalURL = destination;
      }
      if (Array.isArray(body.tags)) {
        update.tags = [...new Set(body.tags.map((tag) => cleanText(tag, 32).replace(/[^a-zA-Z0-9 _-]/g, "")).filter(Boolean))].slice(0, 10);
      }
      if (typeof body.archived === "boolean") update.archived = body.archived;
      if (typeof body.iphoneURL === "string") {
        const iphoneURL = body.iphoneURL.trim() ? cleanUrl(body.iphoneURL) : null;
        if (body.iphoneURL.trim() && !iphoneURL) return json({ error: "The iPhone destination must be a valid HTTP or HTTPS URL." }, 400);
        update.iphoneURL = iphoneURL;
      }
      if (typeof body.androidURL === "string") {
        const androidURL = body.androidURL.trim() ? cleanUrl(body.androidURL) : null;
        if (body.androidURL.trim() && !androidURL) return json({ error: "The Android destination must be a valid HTTP or HTTPS URL." }, 400);
        update.androidURL = androidURL;
      }
      if (!Object.keys(update).length) return json({ error: "No supported changes were provided." }, 400);
      const result = await shortIo("/links/" + encodeURIComponent(linkId), apiKey, "POST", update);
      return json({ link: safeLink(result) });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (error) {
    const status = Number((error as any)?.status) || 502;
    return json({
      error: error instanceof Error ? error.message : "The Short.io request failed.",
      code: status === 429 ? "RATE_LIMITED" : "SHORTIO_ERROR",
    }, status >= 400 && status < 600 ? status : 502);
  }
});
