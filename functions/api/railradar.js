import { buildProviderHeaders } from './_providerAuth.js';

const UPSTREAM_TIMEOUT_MS = 10000;

/**
 * Complete registry of all 28 RailRadar v1 REST endpoints.
 */
export const RAILRADAR_ENDPOINTS = {
  // Trains (9)
  trainLive: { method: 'GET', path: '/trains/{number}/live', ttl: 60 },
  trainSchedule: { method: 'GET', path: '/trains/{number}', ttl: 3600 },
  trainsBetween: { method: 'GET', path: '/trains/between/{from}/{to}', ttl: 300 },
  trainDelay: { method: 'GET', path: '/trains/{number}/delay', ttl: 300 },
  trainRoute: { method: 'GET', path: '/trains/{number}/route', ttl: 86400 },
  trainCoaches: { method: 'GET', path: '/trains/{number}/coaches', ttl: 3600 },
  stationCoachPosition: { method: 'GET', path: '/trains/{number}/coaches/{station}', ttl: 3600 },
  trainExceptions: { method: 'GET', path: '/trains/exceptions', ttl: 300 },
  exceptionsSummary: { method: 'GET', path: '/trains/exceptions/summary', ttl: 300 },

  // Reservation (4)
  seatAvailability: { method: 'GET', path: '/trains/{number}/seats', ttl: 180 },
  ticketFare: { method: 'GET', path: '/trains/{number}/fare', ttl: 3600 },
  pnrStatus: { method: 'GET', path: '/pnr/{pnr}', ttl: 180 },
  pnrPrediction: { method: 'GET', path: '/pnr/{pnr}/prediction', ttl: 180 },

  // Stations (2)
  stationLive: { method: 'GET', path: '/stations/{code}/live', ttl: 60 },
  stationTrains: { method: 'GET', path: '/stations/{code}/trains', ttl: 3600 },

  // Journey Planner (2)
  journeyPlan: { method: 'POST', path: '/journeys/plan', ttl: 0 },
  journeyOverlay: { method: 'POST', path: '/journeys/overlay', ttl: 0 },

  // Search & Lookup (9)
  searchStations: { method: 'GET', path: '/lookup/search/stations', ttl: 600 },
  searchTrains: { method: 'GET', path: '/lookup/search/trains', ttl: 600 },
  allStations: { method: 'GET', path: '/lookup/stations', ttl: 86400 },
  allTrains: { method: 'GET', path: '/lookup/trains', ttl: 86400 },
  filterTrains: { method: 'GET', path: '/lookup/trains/filter', ttl: 600 },
  trainCategories: { method: 'GET', path: '/lookup/trains/categories', ttl: 86400 },
  speedTypes: { method: 'GET', path: '/lookup/trains/types', ttl: 86400 },
  stationsCompressed: { method: 'GET', path: '/lookup/stations/compressed', ttl: 86400 },
  trainsCompressed: { method: 'GET', path: '/lookup/trains/compressed', ttl: 86400 },

  // Suburban (2)
  localTrains: { method: 'GET', path: '/lookup/trains/local', ttl: 3600 },
  localCities: { method: 'GET', path: '/lookup/trains/local/cities', ttl: 86400 },
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

/**
 * Resolves path placeholders like {number}, {from}, {to}, {station}, {pnr}, {code}
 * from query parameters, forwarding remaining query params to upstream.
 */
export function buildUpstreamEndpoint(baseUrl, spec, searchParams) {
  let resolvedPath = spec.path;
  const usedKeys = new Set();

  resolvedPath = resolvedPath.replace(/\{([^}]+)\}/g, (_, key) => {
    const val = searchParams.get(key);
    if (!val) {
      throw { code: 'INVALID_INPUT', message: `Missing required parameter: ${key}`, status: 400 };
    }
    usedKeys.add(key);
    return encodeURIComponent(val.trim());
  });

  const target = new URL(`${baseUrl}${resolvedPath}`);
  for (const [k, v] of searchParams.entries()) {
    if (!usedKeys.has(k) && v !== '') {
      target.searchParams.set(k, v);
    }
  }
  return target.toString();
}

export async function handleRailRadarGateway(context, endpointKey) {
  const { request, env } = context;
  const spec = RAILRADAR_ENDPOINTS[endpointKey];

  if (!spec) {
    return jsonResponse(
      {
        success: false,
        error: { code: 'INVALID_INPUT', message: `Unknown RailRadar endpoint: ${endpointKey}` },
        availableEndpoints: Object.keys(RAILRADAR_ENDPOINTS),
      },
      404
    );
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  if (request.method !== spec.method) {
    return jsonResponse(
      { success: false, error: { code: 'INVALID_INPUT', message: `Expected ${spec.method}` } },
      405
    );
  }

  const baseUrl = String(env?.RAILWAY_API_BASE_URL || '').replace(/\/+$/, '');
  const apiKey = env?.RAILWAY_API_KEY;
  if (!baseUrl || !apiKey) {
    return jsonResponse(
      { success: false, error: { code: 'API_UNAVAILABLE', message: 'RailRadar API credentials not configured.' } },
      503
    );
  }

  const url = new URL(request.url);
  let targetUrl;
  try {
    targetUrl = buildUpstreamEndpoint(baseUrl, spec, url.searchParams);
  } catch (err) {
    return jsonResponse(
      { success: false, error: { code: err.code || 'INVALID_INPUT', message: err.message } },
      err.status || 400
    );
  }

  const cacheKey = `rr:${endpointKey}:${targetUrl}`;
  if (spec.method === 'GET' && spec.ttl > 0 && env?.RAILWAY_CACHE) {
    try {
      const cached = await env.RAILWAY_CACHE.get(cacheKey, { type: 'json' });
      if (cached) {
        return jsonResponse({ ...cached, cached: true });
      }
    } catch {
      // ignore cache read error
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const headers = buildProviderHeaders({ ...env, RAILWAY_API_PROVIDER: 'railradar' }, targetUrl);
    const fetchOpts = { method: spec.method, headers, signal: controller.signal };

    if (spec.method === 'POST') {
      headers['Content-Type'] = 'application/json';
      fetchOpts.body = await request.text();
    }

    const res = await fetch(targetUrl, fetchOpts);
    if (res.status === 429) {
      return jsonResponse({ success: false, error: { code: 'API_RATE_LIMIT' } }, 429);
    }
    if (!res.ok) {
      return jsonResponse(
        { success: false, error: { code: res.status === 404 ? 'TRAIN_NOT_FOUND' : 'API_UNAVAILABLE' } },
        res.status
      );
    }

    const data = await res.json();
    const payload = { success: true, endpoint: endpointKey, cached: false, data: data?.data ?? data };

    if (spec.method === 'GET' && spec.ttl > 0 && env?.RAILWAY_CACHE) {
      try {
        await env.RAILWAY_CACHE.put(cacheKey, JSON.stringify(payload), {
          expirationTtl: spec.ttl,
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
      err?.name === 'AbortError' ? 504 : 502
    );
  } finally {
    clearTimeout(timer);
  }
}
