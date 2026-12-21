import { findDemoTrainsBetweenStations } from '../../js/services/demoData.js';
import { buildProviderHeaders } from './_providerAuth.js';

const DEFAULT_CACHE_TTL_SECONDS = 300;
const UPSTREAM_TIMEOUT_MS = 10000;

const ALLOWED_ORIGINS = [
  'https://railway.thekvworld.com',
  'https://thekvworld.com',
  'http://localhost:4173',
  'http://localhost:8040',
  'http://localhost:8788',
  'http://127.0.0.1:4173',
  'http://127.0.0.1:8040',
  'http://127.0.0.1:8788',
];

function getCorsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const extraOrigins = String(env?.CORS_ALLOW_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowlist = new Set([...ALLOWED_ORIGINS, ...extraOrigins]);

  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };

  if (origin && allowlist.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'GET, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Vary'] = 'Origin';
  }

  return headers;
}

function jsonResponse(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers });
}

/**
 * Converts YYYY-MM-DD -> DD-MM-YYYY for upstream /between/{from}/{to}?date=DD-MM-YYYY.
 */
export function toDDMMYYYY(isoDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate || '')) return '';
  const [y, m, d] = isoDate.split('-');
  return `${d}-${m}-${y}`;
}

function resolveBaseUrl(env) {
  if (env?.RAILWAY_API_BASE_URL) {
    return String(env.RAILWAY_API_BASE_URL).replace(/\/+$/, '');
  }
  if (env?.RAILWAY_API_URL) {
    try {
      const parsed = new URL(env.RAILWAY_API_URL);
      return parsed.origin;
    } catch {
      return '';
    }
  }
  return '';
}

export function normalizeBetweenResponse(raw, { from, to, date }) {
  if (!raw || raw.success !== true || !Array.isArray(raw?.data?.trains)) {
    return null;
  }

  const trains = raw.data.trains.map((tr) => ({
    trainNo: String(tr.train_no || ''),
    trainName: String(tr.train_name || ''),
    from: {
      code: String(tr.from_stn_code || from),
      departure: String(tr.from_time || '-'),
    },
    to: {
      code: String(tr.to_stn_code || to),
      arrival: String(tr.to_time || '-'),
    },
    travelTime: String(tr.travel_time || '-'),
    runningDaysMask: String(tr.running_days || ''),
    runningDays: Array.isArray(tr.runs_on)
      ? tr.runs_on.map((d) => String(d).toUpperCase())
      : [],
    classes: Array.isArray(tr.classes) ? tr.classes : ['1A', '2A', '3A', 'SL'],
  }));

  return {
    success: true,
    source: 'live',
    cached: false,
    from: String(raw.data.from || from),
    to: String(raw.data.to || to),
    date: date || null,
    count: trains.length,
    trains,
    generatedTimeStamp: raw.generatedTimeStamp ?? Date.now(),
  };
}

export async function onRequestOptions(context) {
  return new Response(null, { status: 204, headers: getCorsHeaders(context.request, context.env) });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const headers = getCorsHeaders(request, env);
  const url = new URL(request.url);

  const from = String(url.searchParams.get('from') || '').trim().toUpperCase();
  const to = String(url.searchParams.get('to') || '').trim().toUpperCase();
  const isoDate = String(url.searchParams.get('date') || '').trim();

  if (!/^[A-Z]{2,8}$/.test(from) || !/^[A-Z]{2,8}$/.test(to)) {
    return jsonResponse(
      { success: false, error: { code: 'INVALID_STATION_CODE', message: 'from and to must be 2-8 letters.' } },
      400,
      headers
    );
  }

  const ddmmyyyy = toDDMMYYYY(isoDate);
  const cacheKey = `between:${from}:${to}:${ddmmyyyy || 'all'}`;
  const fallbackEnabled = String(env?.ENABLE_DEMO_FALLBACK ?? 'true').toLowerCase() !== 'false';

  if (env?.RAILWAY_CACHE) {
    try {
      const cached = await env.RAILWAY_CACHE.get(cacheKey, { type: 'json' });
      if (cached && cached.success === true) {
        return jsonResponse({ ...cached, cached: true }, 200, headers);
      }
    } catch {
      // ignore cache read failure
    }
  }

  const baseUrl = resolveBaseUrl(env);
  if (!baseUrl) {
    if (fallbackEnabled) {
      const demoTrains = findDemoTrainsBetweenStations(from, to);
      return jsonResponse(
        {
          success: true,
          source: 'fallback',
          cached: false,
          from,
          to,
          date: isoDate || null,
          count: demoTrains.length,
          trains: demoTrains,
        },
        200,
        headers
      );
    }
    return jsonResponse(
      { success: false, error: { code: 'API_UNAVAILABLE', message: 'Upstream base URL not configured.' } },
      503,
      headers
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const upstreamUrl = new URL(`${baseUrl}/between/${encodeURIComponent(from)}/${encodeURIComponent(to)}`);
    if (ddmmyyyy) {
      upstreamUrl.searchParams.set('date', ddmmyyyy);
    }

    const reqHeaders = buildProviderHeaders(env, upstreamUrl.toString());

    const upstreamRes = await fetch(upstreamUrl.toString(), {
      method: 'GET',
      headers: reqHeaders,
      signal: controller.signal,
    });

    if (!upstreamRes.ok) {
      throw { code: upstreamRes.status === 429 ? 'API_RATE_LIMIT' : 'API_UNAVAILABLE', status: upstreamRes.status };
    }

    const raw = await upstreamRes.json();
    const normalized = normalizeBetweenResponse(raw, { from, to, date: isoDate });
    if (!normalized) {
      throw { code: 'INVALID_PROVIDER_RESPONSE', status: 502 };
    }

    if (env?.RAILWAY_CACHE) {
      try {
        await env.RAILWAY_CACHE.put(cacheKey, JSON.stringify(normalized), {
          expirationTtl: DEFAULT_CACHE_TTL_SECONDS,
        });
      } catch {
        // ignore cache write failure
      }
    }

    return jsonResponse(normalized, 200, headers);
  } catch (err) {
    if (fallbackEnabled) {
      const demoTrains = findDemoTrainsBetweenStations(from, to);
      return jsonResponse(
        {
          success: true,
          source: 'fallback',
          cached: false,
          from,
          to,
          date: isoDate || null,
          count: demoTrains.length,
          trains: demoTrains,
          meta: { fallbackReason: err?.code ?? 'API_UNAVAILABLE' },
        },
        200,
        headers
      );
    }
    return jsonResponse(
      { success: false, error: { code: err?.code ?? 'API_UNAVAILABLE', message: 'Failed to fetch trains.' } },
      err?.status || 502,
      headers
    );
  } finally {
    clearTimeout(timer);
  }
}
