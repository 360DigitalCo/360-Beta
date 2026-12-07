import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SERP_API_KEY = Deno.env.get("SERP_API_KEY") || Deno.env.get("SERPAPI_KEY") || "";
const rateLimit = new Map<string, { count: number; reset: number }>();
const responseCache = new Map<string, { until: number; value: unknown }>();

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { ...CORS, "Content-Type": "application/json" },
    });
}

function clean(value: unknown, max = 300) {
    return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function number(value: unknown) {
    if (value === null || value === undefined || value === "") return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
}

function rateAllowed(req: Request, action: string) {
    const ip = req.headers.get("cf-connecting-ip")
        || req.headers.get("x-forwarded-for")?.split(",")[0].trim()
        || "unknown";
    const key = ip + ":" + action;
    const now = Date.now();
    const limits: Record<string, number> = {
        places: 40,
        search: 8,
        "yelp-reviews": 20,
        "glassdoor-reviews": 8,
    };
    const limit = limits[action] || 20;
    const entry = rateLimit.get(key);
    if (!entry || now > entry.reset) {
        rateLimit.set(key, { count: 1, reset: now + 60_000 });
        return true;
    }
    if (entry.count >= limit) return false;
    entry.count++;
    return true;
}

function cached<T>(key: string): T | null {
    const entry = responseCache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.until) {
        responseCache.delete(key);
        return null;
    }
    return entry.value as T;
}

function saveCache(key: string, value: unknown, ttl: number) {
    if (responseCache.size > 250) {
        const now = Date.now();
        for (const [entryKey, entry] of responseCache) {
            if (now > entry.until) responseCache.delete(entryKey);
        }
        if (responseCache.size > 250) responseCache.clear();
    }
    responseCache.set(key, { value, until: Date.now() + ttl });
}

async function serp(engine: string, params: Record<string, string>) {
    const url = new URL("https://serpapi.com/search");
    url.searchParams.set("engine", engine);
    url.searchParams.set("api_key", SERP_API_KEY);
    url.searchParams.set("output", "json");
    for (const [key, value] of Object.entries(params)) {
        if (value) url.searchParams.set(key, value);
    }

    const response = await fetch(url, { signal: AbortSignal.timeout(18_000) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data?.error) {
        throw new Error("SerpApi " + engine + " request failed (" + response.status + ").");
    }
    return data;
}

function coordinate(row: any) {
    const gps = row?.gps_coordinates || row?.coordinates || {};
    const lat = number(gps.latitude ?? row?.latitude ?? row?.lat);
    const lon = number(gps.longitude ?? row?.longitude ?? row?.lon ?? row?.lng);
    if (lat === null || lon === null || lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    return { lat, lon };
}

function normalizeApple(row: any) {
    const point = coordinate(row);
    if (!point || !clean(row?.title, 180)) return null;

    const attribution = row?.ratings?.attribution || {};
    const vendor = (clean(attribution.vendor_id, 80) + " " + clean(attribution.name, 80)).toLowerCase();
    let yelpPlaceId = vendor.includes("yelp") ? clean(attribution.external_item_id, 100) : "";
    if (!yelpPlaceId && vendor.includes("yelp")) {
        try {
            yelpPlaceId = clean(new URL(clean(attribution.serpapi_yelp_reviews_link, 1000)).searchParams.get("place_id"), 100);
        } catch {
            yelpPlaceId = "";
        }
    }
    const photos = Array.isArray(row?.photos)
        ? row.photos.map((photo: any) => clean(photo?.link, 1000)).filter(Boolean).slice(0, 5)
        : [];

    const categories = Array.isArray(row?.categories)
        ? row.categories.map((item: any) => clean(item?.name || item, 80)).filter(Boolean)
        : [];

    return {
        name: clean(row.title, 180),
        secondaryName: clean(row.secondary_name, 180),
        lat: point.lat,
        lon: point.lon,
        address: clean(row.address || row.structured_address?.formatted_lines?.join(", "), 400),
        category: categories.join(", ") || clean(row.category || row.primary_category, 120),
        rating: number(row.rating),
        ratingMax: number(row.max_rating) || 5,
        reviewsCount: number(row.reviews),
        phone: clean(row.phone_formatted || row.phone, 80),
        website: clean(row.website, 1000),
        openState: clean(row.open_state, 100),
        photo: photos[0] || "",
        photos,
        applePlaceId: clean(row.place_id, 100),
        yelpPlaceId,
        appleUrl: clean(row.link, 1000),
        yelpUrl: clean(attribution.serpapi_yelp_reviews_link || attribution.link, 1000),
        source: "Apple Maps",
        sources: ["Apple Maps"],
    };
}

function normalizeDuck(row: any) {
    const point = coordinate(row);
    if (!point || !clean(row?.title, 180)) return null;

    const sources = Array.isArray(row?.source)
        ? row.source.map((item: any) => clean(item?.name, 80)).filter(Boolean)
        : [];
    const appleSource = Array.isArray(row?.source)
        ? row.source.find((item: any) => clean(item?.name, 80).toLowerCase() === "apple maps")
        : null;
    const photos = Array.isArray(row?.photos)
        ? row.photos.map((photo: any) => clean(photo?.link || photo, 1000)).filter(Boolean).slice(0, 5)
        : [];

    return {
        name: clean(row.title, 180),
        secondaryName: "",
        lat: point.lat,
        lon: point.lon,
        address: clean(row.address || row.full_address, 400),
        category: clean(row.category, 120),
        rating: number(row.rating),
        ratingMax: 5,
        reviewsCount: number(row.reviews),
        phone: clean(row.phone, 80),
        website: clean(row.website, 1000),
        openState: clean(row.open_state, 100),
        photo: photos[0] || clean(row.thumbnail || row.image, 1000),
        photos,
        applePlaceId: clean(appleSource?.place_id, 100),
        yelpPlaceId: "",
        appleUrl: "",
        yelpUrl: "",
        source: "DuckDuckGo Maps",
        sources: [...new Set(["DuckDuckGo Maps", ...sources])],
        previewReviews: Array.isArray(row.review_details) ? row.review_details.slice(0, 2).map((review: any) => ({
            text: clean(review?.snippet, 700),
            rating: number(review?.rating),
            date: clean(review?.date, 80),
            user: clean(review?.user?.name, 80),
            source: sources[0] || "DuckDuckGo Maps",
        })) : [],
    };
}

function distanceMeters(a: any, b: any) {
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLon = (b.lon - a.lon) * rad;
    const x = Math.sin(dLat / 2) ** 2
        + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
    return 6_371_000 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function mergePlaces(appleRows: any[], duckRows: any[]) {
    const merged: any[] = [];

    for (const row of [...appleRows.map(normalizeApple), ...duckRows.map(normalizeDuck)]) {
        if (!row) continue;
        const nameKey = row.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
        const existing = merged.find((place) => {
            const existingKey = place.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
            return nameKey === existingKey && distanceMeters(place, row) < 180;
        });

        if (!existing) {
            merged.push(row);
            continue;
        }

        existing.sources = [...new Set([...existing.sources, ...row.sources])];
        existing.source = existing.sources.join(" · ");
        existing.address = existing.address || row.address;
        existing.category = existing.category || row.category;
        existing.rating = existing.rating ?? row.rating;
        existing.reviewsCount = existing.reviewsCount ?? row.reviewsCount;
        existing.phone = existing.phone || row.phone;
        existing.website = existing.website || row.website;
        existing.openState = existing.openState || row.openState;
        existing.photo = existing.photo || row.photo;
        existing.photos = [...new Set([...(existing.photos || []), ...(row.photos || [])])].slice(0, 5);
        existing.applePlaceId = existing.applePlaceId || row.applePlaceId;
        existing.yelpPlaceId = existing.yelpPlaceId || row.yelpPlaceId;
        existing.appleUrl = existing.appleUrl || row.appleUrl;
        existing.yelpUrl = existing.yelpUrl || row.yelpUrl;
        existing.previewReviews = existing.previewReviews || row.previewReviews;
    }

    return merged.slice(0, 40);
}

async function searchPlaces(body: Record<string, unknown>) {
    const query = clean(body.query, 160);
    const center = clean(body.center, 80);
    const span = clean(body.span, 80);
    const bbox = clean(body.bbox, 180);
    if (!query || !center || !span || !bbox) {
        throw new Error("A query and map bounds are required for place search.");
    }

    const [lat, lon] = center.split(",").map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        throw new Error("The map center is invalid.");
    }

    const cacheKey = "places:" + JSON.stringify({ query: query.toLowerCase(), center, span, bbox });
    const hit = cached<any>(cacheKey);
    if (hit) return hit;

    const results = await Promise.allSettled([
        serp("apple_maps", { query, center, span }),
        serp("duckduckgo_maps", { q: query, bbox, strict_bbox: "1" }),
    ]);

    const appleData = results[0].status === "fulfilled" ? results[0].value : null;
    const duckData = results[1].status === "fulfilled" ? results[1].value : null;
    const places = mergePlaces(
        Array.isArray(appleData?.local_results) ? appleData.local_results : [],
        Array.isArray(duckData?.local_results) ? duckData.local_results : [],
    );

    const providers = {
        apple_maps: appleData ? "ok" : "unavailable",
        duckduckgo_maps: duckData ? "ok" : "unavailable",
    };
    const errors = results.map((result, index) => result.status === "rejected"
        ? (index === 0 ? "Apple Maps" : "DuckDuckGo Maps") + " could not be reached."
        : "");

    if (!appleData && !duckData) throw new Error(errors.filter(Boolean).join(" "));
    const value = { places, providers, warnings: errors.filter(Boolean) };
    saveCache(cacheKey, value, 60_000);
    return value;
}

function normalizeWebResults(data: any, engine: string) {
    const rows = data?.organic_results
        || data?.organic
        || data?.web?.results
        || data?.web_results
        || data?.results
        || [];
    return (Array.isArray(rows) ? rows : []).slice(0, 8).map((row: any) => ({
        title: clean(row?.title || row?.name, 240),
        link: clean(row?.link || row?.url, 1200),
        snippet: clean(row?.snippet || row?.description || row?.content, 700),
        source: clean(row?.source || row?.displayed_link, 160),
        date: clean(row?.date || row?.published, 80),
        favicon: clean(row?.favicon, 1000),
        engine,
    })).filter((row: any) => row.title && /^https?:\/\//i.test(row.link));
}

async function searchWeb(query: string) {
    const cacheKey = "web:" + query.toLowerCase();
    const hit = cached<any>(cacheKey);
    if (hit) return hit;

    const engines = [
        { id: "brave", label: "Brave" },
        { id: "bing", label: "Bing" },
        { id: "google", label: "Google" },
    ];

    const results = await Promise.all(engines.map(async (engine) => {
        try {
            const data = await serp(engine.id, { q: query });
            return { engine: engine.id, label: engine.label, results: normalizeWebResults(data, engine.id), error: "" };
        } catch {
            return { engine: engine.id, label: engine.label, results: [], error: engine.label + " Search is unavailable." };
        }
    }));

    saveCache(cacheKey, results, 60_000);
    return results;
}

async function yelpReviews(placeId: string) {
    if (!/^[a-zA-Z0-9_-]{4,100}$/.test(placeId)) throw new Error("The Yelp place ID is invalid.");
    const cacheKey = "yelp:" + placeId;
    const hit = cached<any>(cacheKey);
    if (hit) return hit;

    const data = await serp("yelp_reviews", { place_id: placeId, num: "10" });
    const reviews = Array.isArray(data?.reviews) ? data.reviews.slice(0, 10).map((row: any) => ({
        user: clean(row?.user?.name, 100),
        userPhoto: clean(row?.user?.thumbnail, 1000),
        rating: number(row?.rating),
        date: clean(row?.date, 100),
        text: clean(row?.comment?.text, 1200),
        link: clean(row?.link, 1200),
    })) : [];
    const value = {
        business: clean(data?.place_info?.name || data?.search_information?.business, 180),
        totalReviews: number(data?.search_information?.total_results),
        reviews,
    };
    saveCache(cacheKey, value, 10 * 60_000);
    return value;
}

function normalizedCompanyName(value: string) {
    return value.toLowerCase()
        .replace(/&/g, " and ")
        .replace(/\b(incorporated|inc|llc|ltd|limited|corporation|corp|company|co)\b/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .replace(/\s+/g, " ");
}

async function glassdoorReviews(companyName: string) {
    const query = clean(companyName, 140);
    if (!query) throw new Error("A company name is required.");
    const cacheKey = "glassdoor:" + normalizedCompanyName(query);
    const hit = cached<any>(cacheKey);
    if (hit) return hit;

    const companies = await serp("glassdoor_companies", { q: query });
    const matches = Array.isArray(companies?.organic_results) ? companies.organic_results : [];
    const wanted = normalizedCompanyName(query);
    const company = matches.find((row: any) => normalizedCompanyName(clean(row?.name, 180)) === wanted);
    if (!company?.employer_id) {
        const value = { company: null, reviews: [] };
        saveCache(cacheKey, value, 10 * 60_000);
        return value;
    }

    const data = await serp("glassdoor_reviews", { employer_id: String(company.employer_id) });
    const reviews = Array.isArray(data?.reviews) ? data.reviews.slice(0, 10).map((row: any) => ({
        title: clean(row?.summary || row?.review_title, 180),
        rating: number(row?.overall_rating || row?.rating),
        date: clean(row?.review_date || row?.date, 100),
        jobTitle: clean(row?.job_title, 120),
        employmentStatus: clean(row?.employment_status, 80),
        location: clean(row?.location, 120),
        pros: clean(row?.pros, 700),
        cons: clean(row?.cons, 700),
        advice: clean(row?.advice, 500),
    })) : [];

    const value = {
        company: {
            name: clean(company.name, 180),
            rating: number(company.rating),
            totalReviews: number(company.reviews),
            link: clean(company.link, 1200),
        },
        reviews,
    };
    saveCache(cacheKey, value, 10 * 60_000);
    return value;
}

Deno.serve(async (req: Request) => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
    if (!SERP_API_KEY) return json({ error: "SERP_API_KEY is not configured in Supabase." }, 503);

    let body: Record<string, unknown>;
    try {
        body = await req.json();
    } catch {
        return json({ error: "Request body must be valid JSON." }, 400);
    }

    const action = clean(body.action, 40);
    if (!["places", "search", "yelp-reviews", "glassdoor-reviews"].includes(action)) {
        return json({ error: "Unsupported maps search action." }, 400);
    }
    if (!rateAllowed(req, action)) return json({ error: "Too many searches. Please try again shortly." }, 429);

    try {
        if (action === "places") return json(await searchPlaces(body));

        if (action === "search") {
            const query = clean(body.query, 160);
            if (!query) return json({ error: "A search query is required." }, 400);
            const [placesResult, webResult] = await Promise.allSettled([
                searchPlaces(body),
                searchWeb(query),
            ]);
            const places = placesResult.status === "fulfilled" ? placesResult.value : null;
            const webResults = webResult.status === "fulfilled" ? webResult.value : [];
            if (!places && !webResults.length) throw new Error("Maps and web search providers are unavailable.");
            return json({
                places: places?.places || [],
                placeProviders: places?.providers || {},
                placeWarnings: [
                    ...(places?.warnings || []),
                    ...(placesResult.status === "rejected" ? ["Place listings could not be loaded."] : []),
                    ...(webResult.status === "rejected" ? ["Web search could not be loaded."] : []),
                ],
                webResults,
            });
        }

        if (action === "yelp-reviews") {
            return json(await yelpReviews(clean(body.placeId, 100)));
        }

        return json(await glassdoorReviews(clean(body.companyName || body.query, 140)));
    } catch (error) {
        const message = error instanceof Error ? error.message : "Search failed.";
        return json({ error: message }, 502);
    }
});
