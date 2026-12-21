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
  if (!/^[A-Z]{2,8}$/.test(boardingStation)) {
    return {
      valid: false,
      code: 'INVALID_STATION_CODE',
      message: 'Invalid 2-8 letter boardingStation code.',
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
    liveStatus: raw.liveStatus ?? null,
    meta: {
      provider: 'authorized-railway-provider',
      cacheTtlSeconds: ttl,
    },
  };
}

function normalizeRailRadarBundle(
  { scheduleRaw, coachesRaw, seatsRaw, liveRaw },
  { trainNo, date, boardingStation, ttl }
) {
  const schedData = scheduleRaw?.data ?? scheduleRaw ?? {};
  const trainMeta = schedData?.train && typeof schedData.train === 'object' ? schedData.train : schedData;
  const coachListRaw =
    coachesRaw?.data?.coaches ??
    coachesRaw?.coaches ??
    (Array.isArray(coachesRaw?.data) ? coachesRaw.data : []);

  const routeRaw =
    schedData?.route ??
    schedData?.stations ??
    schedData?.schedule ??
    [];

  if (!scheduleRaw && (!Array.isArray(coachListRaw) || coachListRaw.length === 0)) {
    return null;
  }

  const route = Array.isArray(routeRaw)
    ? routeRaw.map((s, idx) => ({
        code: String(s.stationCode || s.code || s.stnCode || ''),
        name: String(s.stationName || s.name || s.stnName || ''),
        arrival: String(s.arrivalTime || s.arrival || (idx === 0 ? 'Source' : '-')),
        departure: String(
          s.departureTime || s.departure || (idx === routeRaw.length - 1 ? 'Dest' : '-')
        ),
        halt: String(s.haltMinutes ? `${s.haltMinutes}m` : s.halt || '-'),
        distanceKm: Number(s.distanceKm ?? s.distance ?? 0),
        day: Number(s.day ?? 1),
        platform: String(s.platform ?? '-'),
      }))
    : [];

  const validClasses = new Set(['1A', '2A', '3A', '3E', 'SL', 'CC', 'EC', '2S']);
  const coaches = [];
  const rakeComposition = [];

  if (Array.isArray(coachListRaw)) {
    coachListRaw.forEach((c, idx) => {
      const code = String(c.coachName || c.code || c.name || `C${idx + 1}`);
      const cls = String(c.classCode || c.class || c.type || '').toUpperCase();
      const isPassenger = validClasses.has(cls);

      rakeComposition.push({
        position: Number(c.position ?? idx),
        code,
        classCode: cls || (isPassenger ? '3A' : 'GEN'),
        isPassengerCoach: isPassenger,
        vacantCount: 0,
        totalBerths: Number(c.totalBerths ?? c.capacity ?? (isPassenger ? 72 : 0)),
      });

      if (isPassenger) {
        const totalBerths = Number(c.totalBerths ?? c.capacity ?? (cls === '1A' ? 24 : cls === '2A' ? 54 : 72));
        const berths = Array.isArray(c.berths)
          ? c.berths
          : Array.from({ length: totalBerths }, (_, bIdx) => ({
              berthNo: bIdx + 1,
              type: 'UNKNOWN',
              status: 'UNKNOWN',
              from: boardingStation,
              to: route[route.length - 1]?.code || '-',
              coachPosition: Number(c.position ?? idx),
            }));

        const vacantCount = berths.filter(
          (b) => b.status === 'FULL' || b.status === 'PARTIAL'
        ).length;

        coaches.push({
          coachName: code,
          classCode: cls,
          totalBerths,
          vacantCount,
          berths,
        });
      }
    });
  }

  const seatsList = seatsRaw?.data?.availability ?? seatsRaw?.availability ?? [];
  const dateWiseAvailability = Array.isArray(seatsList)
    ? seatsList.map((row) => ({
        date: String(row.date || date),
        classSummary: String(row.classCode || row.class || ''),
        statusText: String(row.status || row.availability || 'CHECK'),
        statusType: String(row.status || '').includes('AVL') ? 'AVAILABLE' : 'WAITLIST',
        isSelected: String(row.date || '') === date,
      }))
    : [];

  const liveData = liveRaw?.data ?? liveRaw ?? null;
  const liveLoc = liveData?.currentLocation && typeof liveData.currentLocation === 'object'
    ? liveData.currentLocation
    : liveData;
  const liveStatus = liveLoc && typeof liveLoc === 'object'
    ? {
        currentStation: liveLoc.stationCode || liveLoc.currentStation || liveLoc.current_station || '',
        delayMinutes: Number(liveLoc.delayMinutes ?? liveLoc.delay ?? 0),
        statusMessage: liveLoc.delayText || liveLoc.statusMessage || liveLoc.status || '',
      }
    : null;

  return {
    success: true,
    source: 'live',
    cached: false,
    trainNo: String(trainMeta?.number || trainMeta?.trainNumber || trainMeta?.trainNo || trainNo),
    trainName: String(trainMeta?.name || trainMeta?.trainName || `TRAIN ${trainNo}`),
    journeyDate: date,
    boardingStation,
    chartingStation: boardingStation,
    runningDays: Array.isArray(trainMeta?.runDays)
      ? trainMeta.runDays
      : Array.isArray(trainMeta?.runningDays)
        ? trainMeta.runningDays
        : [],
    route,
    chartStatus: coaches.length > 0 ? 'PREPARED' : 'UNKNOWN',
    lastUpdated: new Date().toISOString(),
    coaches,
    rakeComposition,
    dateWiseAvailability,
    liveStatus,
    meta: {
      provider: 'railradar-v1',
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

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    let normalized = null;

    if (provider === 'railradar' && baseUrl) {
      const reqHeaders = buildProviderHeaders(env, baseUrl);
      const fetchJson = async (endpoint) => {
        const r = await fetch(endpoint, { method: 'GET', headers: reqHeaders, signal: controller.signal });
        if (r.status === 429) throw { code: 'API_RATE_LIMIT', status: 429 };
        if (!r.ok) return null;
        return r.json();
      };

      const [scheduleRes, coachesRes, seatsRes, liveRes] = await Promise.allSettled([
        fetchJson(`${baseUrl}/trains/${encodeURIComponent(trainNo)}`),
        fetchJson(`${baseUrl}/trains/${encodeURIComponent(trainNo)}/coaches`),
        fetchJson(`${baseUrl}/trains/${encodeURIComponent(trainNo)}/seats?from=${encodeURIComponent(boardingStation)}&date=${encodeURIComponent(date)}`),
        fetchJson(`${baseUrl}/trains/${encodeURIComponent(trainNo)}/live`),
      ]);

      for (const r of [scheduleRes, coachesRes, seatsRes, liveRes]) {
        if (r.status === 'rejected' && r.reason?.code === 'API_RATE_LIMIT') {
          throw r.reason;
        }
      }

      normalized = normalizeRailRadarBundle(
        {
          scheduleRaw: scheduleRes.status === 'fulfilled' ? scheduleRes.value : null,
          coachesRaw: coachesRes.status === 'fulfilled' ? coachesRes.value : null,
          seatsRaw: seatsRes.status === 'fulfilled' ? seatsRes.value : null,
          liveRaw: liveRes.status === 'fulfilled' ? liveRes.value : null,
        },
        { trainNo, date, boardingStation, ttl }
      );
    } else {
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
        throw {
          code: upstreamRes.status === 404 ? 'TRAIN_NOT_FOUND' : 'API_UNAVAILABLE',
          status: upstreamRes.status,
        };
      }

      const rawPayload = await upstreamRes.json();
      normalized = normalizeProviderPayload(rawPayload, {
        trainNo,
        date,
        boardingStation,
        ttl,
      });
    }

    if (!normalized) {
      throw { code: 'INVALID_PROVIDER_RESPONSE', status: 502 };
    }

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
