import { searchDemoTrainsByQuery } from '../../js/services/demoData.js';
import { buildProviderHeaders } from './_providerAuth.js';

const LOOKUP_TTL_SECONDS = 600;
const UPSTREAM_TIMEOUT_MS = 8000;

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function onRequestOptions() {
  return new Response(null, { status: 204 });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const type = url.searchParams.get('type') === 'stations' ? 'stations' : 'trains';
  const q = String(url.searchParams.get('q') || '').trim();

  if (q.length < 2) {
    return jsonResponse({ success: true, source: 'local', items: [] });
  }

  const cacheKey = `lookup:${type}:${q.toLowerCase()}`;
  if (env?.RAILWAY_CACHE) {
    try {
      const cached = await env.RAILWAY_CACHE.get(cacheKey, { type: 'json' });
      if (cached) return jsonResponse({ ...cached, cached: true });
    } catch {
      // ignore cache errors
    }
  }

  const baseUrl = String(env?.RAILWAY_API_BASE_URL || '').replace(/\/+$/, '');
  const apiKey = env?.RAILWAY_API_KEY;

  if (!baseUrl || !apiKey) {
    const items =
      type === 'trains'
        ? searchDemoTrainsByQuery(q).map((t) => ({
            trainNo: t.trainNo,
            trainName: t.trainName,
            defaultStation: t.defaultStation,
            destination: t.destination,
          }))
        : [];
    return jsonResponse({ success: true, source: 'fallback', cached: false, items });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const endpoint = `${baseUrl}/lookup/search/${type}?q=${encodeURIComponent(q)}`;
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: buildProviderHeaders(env, endpoint),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw { status: res.status };
    }

    const raw = await res.json();
    const rawItems = raw?.data?.items ?? raw?.data ?? raw?.items ?? [];
    const items = Array.isArray(rawItems)
      ? rawItems.slice(0, 15).map((item) =>
          type === 'trains'
            ? {
                trainNo: String(item.trainNumber || item.train_no || item.number || ''),
                trainName: String(item.trainName || item.train_name || item.name || ''),
                defaultStation: String(item.source || item.from || ''),
                destination: String(item.destination || item.to || ''),
              }
            : {
                code: String(item.code || item.stationCode || ''),
                name: String(item.name || item.stationName || ''),
              }
        )
      : [];

    const result = { success: true, source: 'live', cached: false, items };
    if (env?.RAILWAY_CACHE) {
      try {
        await env.RAILWAY_CACHE.put(cacheKey, JSON.stringify(result), {
          expirationTtl: LOOKUP_TTL_SECONDS,
        });
      } catch {
        // ignore cache write error
      }
    }
    return jsonResponse(result);
  } catch {
    return jsonResponse({ success: true, source: 'fallback', cached: false, items: [] });
  } finally {
    clearTimeout(timer);
  }
}
