import { buildProviderHeaders } from './_providerAuth.js';

const PNR_TTL_SECONDS = 300;
const UPSTREAM_TIMEOUT_MS = 10000;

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
  const pnr = String(url.searchParams.get('pnr') || '').trim();

  if (!/^\d{10}$/.test(pnr)) {
    return jsonResponse(
      { success: false, error: { code: 'INVALID_INPUT', message: 'PNR must be 10 digits.' } },
      400
    );
  }

  const cacheKey = `pnr:${pnr}`;
  if (env?.RAILWAY_CACHE) {
    try {
      const cached = await env.RAILWAY_CACHE.get(cacheKey, { type: 'json' });
      if (cached) return jsonResponse({ ...cached, cached: true });
    } catch {
      // ignore cache read error
    }
  }

  const baseUrl = String(env?.RAILWAY_API_BASE_URL || '').replace(/\/+$/, '');
  const apiKey = env?.RAILWAY_API_KEY;
  if (!baseUrl || !apiKey) {
    return jsonResponse(
      { success: false, error: { code: 'API_UNAVAILABLE', message: 'PNR provider not configured.' } },
      503
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const endpoint = `${baseUrl}/pnr/${encodeURIComponent(pnr)}`;
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: buildProviderHeaders(env, endpoint),
      signal: controller.signal,
    });

    if (!res.ok) {
      return jsonResponse(
        {
          success: false,
          error: { code: res.status === 429 ? 'API_RATE_LIMIT' : 'API_UNAVAILABLE' },
        },
        res.status === 429 ? 429 : 502
      );
    }

    const raw = await res.json();
    const payload = { success: true, source: 'live', cached: false, pnr, data: raw?.data ?? raw };

    if (env?.RAILWAY_CACHE) {
      try {
        await env.RAILWAY_CACHE.put(cacheKey, JSON.stringify(payload), {
          expirationTtl: PNR_TTL_SECONDS,
        });
      } catch {
        // ignore cache write error
      }
    }

    return jsonResponse(payload);
  } catch (err) {
    return jsonResponse(
      {
        success: false,
        error: { code: err?.name === 'AbortError' ? 'API_TIMEOUT' : 'API_UNAVAILABLE' },
      },
      504
    );
  } finally {
    clearTimeout(timer);
  }
}
