import { getDemoChart } from '../../js/services/demoData.js';
import { buildProviderHeaders } from './_providerAuth.js';

const DEFAULT_CACHE_TTL_SECONDS = 300;
const MAX_CACHE_TTL_SECONDS = 600;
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

function validateQueryParams(url) {
  const trainNo = String(url.searchParams.get('trainNo') || '').trim();
  const date = String(url.searchParams.get('date') || '').trim();
  const boardingStation = String(url.searchParams.get('boardingStation') || '')
    .trim()
    .toUpperCase();

  if (!/^\d{5}$/.test(trainNo)) {
    return { valid: false, code: 'INVALID_INPUT', message: 'Invalid 5-digit trainNo.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { valid: false, code: 'INVALID_INPUT', message: 'Invalid YYYY-MM-DD date.' };
  }
  if (!/^[A-Z]{2,5}$/.test(boardingStation)) {
    return {
      valid: false,
      code: 'INVALID_STATION_CODE',
      message: 'Invalid 2-5 letter boardingStation code.',
    };
  }

  return { valid: true, trainNo, date, boardingStation };
}

function resolveCacheTtl(env) {
  const raw = Number(env?.CACHE_TTL_SECONDS || DEFAULT_CACHE_TTL_SECONDS);
  if (!Number.isFinite(raw)) return DEFAULT_CACHE_TTL_SECONDS;
  return Math.min(MAX_CACHE_TTL_SECONDS, Math.max(DEFAULT_CACHE_TTL_SECONDS, raw));
}

function normalizeProviderPayload(raw, { trainNo, date, boardingStation, ttl }) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.coaches)) {
    return null;
  }

  return {
    success: true,
    source: 'live',
    cached: false,
    trainNo: String(raw.trainNo || trainNo),
    trainName: String(raw.trainName || `TRAIN ${trainNo}`),
    journeyDate: String(raw.journeyDate || date),
    boardingStation: String(raw.boardingStation || boardingStation).toUpperCase(),
    chartingStation: raw.chartingStation ? String(raw.chartingStation) : boardingStation,
    runningDays: Array.isArray(raw.runningDays) ? raw.runningDays : [],
    route: Array.isArray(raw.route) ? raw.route : [],
    chartStatus: String(raw.chartStatus || 'PREPARED'),
    lastUpdated: String(raw.lastUpdated || new Date().toISOString()),
    coaches: raw.coaches,
    rakeComposition: Array.isArray(raw.rakeComposition) ? raw.rakeComposition : [],
    dateWiseAvailability: Array.isArray(raw.dateWiseAvailability)
      ? raw.dateWiseAvailability
      : [],
    meta: {
      provider: 'authorized-railway-provider',
      cacheTtlSeconds: ttl,
    },
  };
}

function buildFallbackResponse(query, reason) {
  const demo = getDemoChart(query);
  return {
    ...demo,
    source: 'fallback',
    cached: false,
    meta: {
      ...demo.meta,
      fallbackReason: reason,
      disclaimer: 'FALLBACK DATA — Live railway provider unavailable.',
    },
  };
}

export async function onRequestOptions(context) {
  const headers = getCorsHeaders(context.request, context.env);
  return new Response(null, { status: 204, headers });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const headers = getCorsHeaders(request, env);
  const url = new URL(request.url);

  const validation = validateQueryParams(url);
  if (!validation.valid) {
    return jsonResponse(
      { success: false, error: { code: validation.code, message: validation.message } },
      400,
      headers
    );
  }

  const { trainNo, date, boardingStation } = validation;
  const cacheKey = `chart:${trainNo}:${date}:${boardingStation}`;
  const ttl = resolveCacheTtl(env);
  const fallbackEnabled = String(env?.ENABLE_DEMO_FALLBACK ?? 'true').toLowerCase() !== 'false';

  // 1. Check Cloudflare KV Cache (RAILWAY_CACHE)
  if (env?.RAILWAY_CACHE) {
    try {
      const cachedRaw = await env.RAILWAY_CACHE.get(cacheKey, { type: 'json' });
      if (cachedRaw && cachedRaw.success === true) {
        return jsonResponse({ ...cachedRaw, cached: true }, 200, headers);
      }
    } catch {
      // Cache read failure must not crash request
    }
  }

  // 2. Verify provider credentials exist on server
  const provider = String(env?.RAILWAY_API_PROVIDER || 'custom').trim().toLowerCase();
  const baseUrl = String(env?.RAILWAY_API_BASE_URL || '').replace(/\/+$/, '');
  const apiUrl =
    env?.RAILWAY_API_URL ||
    (baseUrl
      ? provider === 'railradar'
        ? `${baseUrl}/trains/${encodeURIComponent(trainNo)}/coaches`
        : `${baseUrl}/chart`
      : '');
  const apiKey = env?.RAILWAY_API_KEY;

  if (!apiUrl || !apiKey) {
    if (fallbackEnabled) {
      return jsonResponse(
        buildFallbackResponse({ trainNo, date, boardingStation }, 'API_UNAVAILABLE'),
        200,
        headers
      );
    }
    return jsonResponse(
      {
        success: false,
        error: { code: 'API_UNAVAILABLE', message: 'Railway provider is not configured.' },
      },
      503,
      headers
    );
  }

  // 3. Call upstream provider with AbortController timeout
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const upstreamUrl = new URL(apiUrl);
    upstreamUrl.searchParams.set('trainNo', trainNo);
    upstreamUrl.searchParams.set('date', date);
    upstreamUrl.searchParams.set('boardingStation', boardingStation);

    const upstreamRes = await fetch(upstreamUrl.toString(), {
      method: 'GET',
      headers: buildProviderHeaders(env, upstreamUrl.toString()),
      signal: controller.signal,
    });

    if (upstreamRes.status === 429) {
      if (fallbackEnabled) {
        return jsonResponse(
          buildFallbackResponse({ trainNo, date, boardingStation }, 'API_RATE_LIMIT'),
          200,
          headers
        );
      }
      return jsonResponse(
        {
          success: false,
          error: { code: 'API_RATE_LIMIT', message: 'Provider rate limit exceeded.' },
        },
        429,
        headers
      );
    }

    if (!upstreamRes.ok) {
      throw { code: upstreamRes.status === 404 ? 'TRAIN_NOT_FOUND' : 'API_UNAVAILABLE', status: upstreamRes.status };
    }

    const rawPayload = await upstreamRes.json();
    const normalized = normalizeProviderPayload(rawPayload, {
      trainNo,
      date,
      boardingStation,
      ttl,
    });

    if (!normalized) {
      throw { code: 'INVALID_PROVIDER_RESPONSE', status: 502 };
    }

    // 4. Write to Cloudflare KV Cache
    if (env?.RAILWAY_CACHE) {
      try {
        await env.RAILWAY_CACHE.put(cacheKey, JSON.stringify(normalized), {
          expirationTtl: ttl,
        });
      } catch {
        // Ignore cache write errors safely
      }
    }

    return jsonResponse(normalized, 200, headers);
  } catch (err) {
    const code =
      err?.name === 'AbortError'
        ? 'API_TIMEOUT'
        : err?.code ?? 'API_UNAVAILABLE';

    if (fallbackEnabled) {
      return jsonResponse(
        buildFallbackResponse({ trainNo, date, boardingStation }, code),
        200,
        headers
      );
    }

    const status = code === 'API_TIMEOUT' ? 504 : err?.status || 502;
    return jsonResponse(
      {
        success: false,
        error: { code, message: 'Unable to fetch reservation chart from upstream provider.' },
      },
      status,
      headers
    );
  } finally {
    clearTimeout(timer);
  }
}
