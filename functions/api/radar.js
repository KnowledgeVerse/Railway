import { buildProviderHeaders } from './_providerAuth.js';

const RADAR_TTL_SECONDS = 60;
const UPSTREAM_TIMEOUT_MS = 10000;

const DEMO_ROUTE_COORDS = {
  '12393': [
    [25.6039, 85.1376], // PNBE
    [25.2804, 83.1187], // DDU
    [25.4358, 81.8463], // PRYJ
    [26.4499, 80.3319], // CNB
    [28.6419, 77.2194], // NDLS
  ],
  '12951': [
    [18.9696, 72.8194], // MMCT
    [21.1702, 72.8311], // ST
    [22.3072, 73.1812], // BRC
    [23.3315, 75.0367], // RTM
    [25.2138, 75.8648], // KOTA
    [28.6419, 77.2194], // NDLS
  ],
  '12303': [
    [22.5839, 88.3426], // HWH
    [24.4926, 86.6967], // JSME
    [25.6039, 85.1376], // PNBE
    [25.2804, 83.1187], // DDU
    [26.4499, 80.3319], // CNB
    [28.6419, 77.2194], // NDLS
  ],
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

function buildFallbackRadar(trainNo, date, reason = 'DEMO_MODE') {
  const pts = DEMO_ROUTE_COORDS[trainNo] ?? DEMO_ROUTE_COORDS['12393'];
  const mid = pts[Math.min(1, pts.length - 1)];
  return {
    success: true,
    source: reason === 'DEMO_MODE' ? 'demo' : 'fallback',
    cached: false,
    trainNo,
    date,
    live: {
      lat: mid[0],
      lng: mid[1],
      currentStation: trainNo === '12951' ? 'BRC' : 'DDU',
      delayMinutes: 0,
      statusMessage: 'On Time (Simulated)',
    },
    geojson: {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: pts.map(([lat, lng]) => [lng, lat]),
          },
          properties: { trainNo },
        },
      ],
    },
    delayReport: null,
  };
}

export async function onRequestOptions() {
  return new Response(null, { status: 204 });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const trainNo = String(url.searchParams.get('train') || url.searchParams.get('trainNo') || '').trim();
  const date = String(url.searchParams.get('date') || '').trim();

  if (!/^\d{5}$/.test(trainNo)) {
    return jsonResponse(
      { success: false, error: { code: 'INVALID_INPUT', message: 'Invalid 5-digit train number.' } },
      400
    );
  }

  const cacheKey = `radar:${trainNo}:${date || 'today'}`;
  if (env?.RAILWAY_CACHE) {
    try {
      const cached = await env.RAILWAY_CACHE.get(cacheKey, { type: 'json' });
      if (cached && cached.success === true) {
        return jsonResponse({ ...cached, cached: true });
      }
    } catch {
      // ignore cache errors
    }
  }

  const baseUrl = String(env?.RAILWAY_API_BASE_URL || '').replace(/\/+$/, '');
  const apiKey = env?.RAILWAY_API_KEY;

  if (!baseUrl || !apiKey) {
    return jsonResponse(buildFallbackRadar(trainNo, date, 'API_UNAVAILABLE'));
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const headers = buildProviderHeaders(env, baseUrl);
    const fetchJson = async (endpoint) => {
      const r = await fetch(endpoint, { method: 'GET', headers, signal: controller.signal });
      if (!r.ok) return null;
      return r.json();
    };

    const [liveRes, routeRes, delayRes] = await Promise.allSettled([
      fetchJson(`${baseUrl}/trains/${encodeURIComponent(trainNo)}/live`),
      fetchJson(`${baseUrl}/trains/${encodeURIComponent(trainNo)}/route`),
      fetchJson(`${baseUrl}/trains/${encodeURIComponent(trainNo)}/delay`),
    ]);

    const liveRaw = liveRes.status === 'fulfilled' ? liveRes.value?.data ?? liveRes.value : null;
    const routeRaw = routeRes.status === 'fulfilled' ? routeRes.value?.data ?? routeRes.value : null;
    const delayRaw = delayRes.status === 'fulfilled' ? delayRes.value?.data ?? delayRes.value : null;

    if (!liveRaw && !routeRaw) {
      return jsonResponse(buildFallbackRadar(trainNo, date, 'API_UNAVAILABLE'));
    }

    const lat = Number(liveRaw?.lat ?? liveRaw?.latitude ?? liveRaw?.position?.lat);
    const lng = Number(liveRaw?.lng ?? liveRaw?.lon ?? liveRaw?.longitude ?? liveRaw?.position?.lng);

    const payload = {
      success: true,
      source: 'live',
      cached: false,
      trainNo,
      date,
      live: {
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null,
        currentStation: liveRaw?.currentStation || liveRaw?.current_station || '',
        delayMinutes: Number(liveRaw?.delayMinutes ?? liveRaw?.delay ?? 0),
        statusMessage: liveRaw?.statusMessage || liveRaw?.status || '',
      },
      geojson: routeRaw?.geojson ?? (routeRaw?.type ? routeRaw : null),
      delayReport: delayRaw ?? null,
    };

    if (env?.RAILWAY_CACHE) {
      try {
        await env.RAILWAY_CACHE.put(cacheKey, JSON.stringify(payload), {
          expirationTtl: RADAR_TTL_SECONDS,
        });
      } catch {
        // ignore cache write error
      }
    }

    return jsonResponse(payload);
  } catch {
    return jsonResponse(buildFallbackRadar(trainNo, date, 'API_TIMEOUT'));
  } finally {
    clearTimeout(timer);
  }
}
