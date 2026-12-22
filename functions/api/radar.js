import { buildProviderHeaders } from './_providerAuth.js';

const RADAR_TTL_SECONDS = 60;
const ROUTE_TTL_SECONDS = 3600;
const UPSTREAM_TIMEOUT_MS = 10000;

/**
 * Decodes a standard Google Encoded Polyline string into [[lng, lat], ...] GeoJSON coordinates.
 */
export function decodePolyline(encoded) {
  if (typeof encoded !== 'string' || encoded.length === 0) return [];
  const coords = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte;
    do {
      if (index >= encoded.length) return coords;
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dLat = (result & 1) ? ~(result >> 1) : result >> 1;
    lat += dLat;

    result = 0;
    shift = 0;
    do {
      if (index >= encoded.length) return coords;
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dLng = (result & 1) ? ~(result >> 1) : result >> 1;
    lng += dLng;

    coords.push([Number((lng / 1e5).toFixed(6)), Number((lat / 1e5).toFixed(6))]);
  }
  return coords;
}

function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computeCumulativeDistances(coords) {
  if (!Array.isArray(coords) || coords.length === 0) return [];
  const cum = [0];
  for (let i = 1; i < coords.length; i += 1) {
    cum.push(Number((cum[i - 1] + haversineKm(coords[i - 1], coords[i])).toFixed(3)));
  }
  return cum;
}

function normalizeStopsList(rawStops) {
  if (!Array.isArray(rawStops)) return [];
  return rawStops.map((s, idx) => {
    const lat = Number(s.lat ?? s.latitude ?? s.coordinates?.lat);
    const lng = Number(s.lng ?? s.lon ?? s.longitude ?? s.coordinates?.lng);
    const arrDelay = Number(s.arrivalDelay ?? s.delayArrival ?? s.delayMinutes ?? 0);
    const depDelay = Number(s.departureDelay ?? s.delayDeparture ?? s.delayMinutes ?? 0);
    return {
      code: String(s.stationCode || s.code || s.stnCode || '').toUpperCase(),
      name: String(s.stationName || s.name || s.stnName || s.code || ''),
      sequence: Number(s.sequence ?? idx + 1),
      arrival: String(s.scheduledArrival || s.arrivalTime || s.arrival || (idx === 0 ? 'Source' : '-')),
      departure: String(
        s.scheduledDeparture || s.departureTime || s.departure || (idx === rawStops.length - 1 ? 'Dest' : '-')
      ),
      expectedArrival: s.expectedArrival || s.actualArrival || s.liveArrival || '',
      expectedDeparture: s.expectedDeparture || s.actualDeparture || s.liveDeparture || '',
      arrivalDelay: Number.isFinite(arrDelay) ? arrDelay : 0,
      departureDelay: Number.isFinite(depDelay) ? depDelay : 0,
      haltMinutes: Number.isFinite(Number(s.haltMinutes)) ? Number(s.haltMinutes) : null,
      distanceKm: Number(s.distanceKm ?? s.distance ?? 0),
      day: Number(s.day ?? 1),
      platform: String(s.platform ?? s.pf ?? '-'),
      isHalt: s.isHalt !== false && s.stopType !== 'PASS',
      status: String(s.status || ''),
      lat: Number.isFinite(lat) && lat !== 0 ? lat : null,
      lng: Number.isFinite(lng) && lng !== 0 ? lng : null,
    };
  });
}

function buildGeoJsonFromLiveOrRoute(liveRaw, routeRaw, trainNo) {
  const embeddedGeom = liveRaw?.geometry ?? liveRaw?.routeGeometry ?? null;
  if (typeof embeddedGeom === 'string' && embeddedGeom.length > 4) {
    const coords = decodePolyline(embeddedGeom);
    if (coords.length >= 2) {
      return {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: coords },
        properties: { trainNo, source: 'polyline' },
      };
    }
  } else if (Array.isArray(embeddedGeom?.coordinates) && embeddedGeom.coordinates.length >= 2) {
    return {
      type: 'Feature',
      geometry: embeddedGeom,
      properties: { trainNo, source: 'live-geometry' },
    };
  }
  return routeRaw?.geojson ?? (routeRaw?.type ? routeRaw : null);
}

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

export function normalizeRailRadarLive(liveRaw) {
  if (!liveRaw || typeof liveRaw !== 'object') return null;
  const loc = liveRaw.currentLocation && typeof liveRaw.currentLocation === 'object'
    ? liveRaw.currentLocation
    : liveRaw;

  const lat = Number(loc.lat ?? loc.latitude ?? loc.position?.lat);
  const lng = Number(loc.lng ?? loc.lon ?? loc.longitude ?? loc.position?.lng);
  const delayMinutes = Number(loc.delayMinutes ?? loc.delay ?? liveRaw.delayMinutes ?? 0);
  const statusMessage =
    loc.delayText ||
    liveRaw.statusMessage ||
    liveRaw.status ||
    loc.status ||
    (delayMinutes > 0 ? `${delayMinutes}m late` : 'On Time');

  return {
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    currentStation:
      loc.stationCode ||
      loc.currentStation ||
      liveRaw.currentStation ||
      liveRaw.current_station ||
      '',
    currentStationName: loc.stationName || loc.currentStationName || '',
    delayMinutes: Number.isFinite(delayMinutes) ? delayMinutes : 0,
    statusMessage: String(statusMessage),
    speedKmh: Number.isFinite(Number(loc.speedKmh)) ? Number(loc.speedKmh) : null,
    bearingDegrees: Number.isFinite(Number(loc.bearingDegrees)) ? Number(loc.bearingDegrees) : null,
    segmentProgress: Number.isFinite(Number(loc.segmentProgress)) ? Number(loc.segmentProgress) : null,
    isHalt: Boolean(loc.isHalt),
    status: String(loc.status || liveRaw.status || ''),
    nextStation: liveRaw.nextStation ?? null,
    train: liveRaw.train ?? null,
  };
}

function buildFallbackRadar(trainNo, date, reason = 'API_UNAVAILABLE', message = '') {
  const pts = DEMO_ROUTE_COORDS[trainNo] ?? DEMO_ROUTE_COORDS['12393'];
  const mid = pts[Math.min(1, pts.length - 1)];
  const coords = pts.map(([lat, lng]) => [lng, lat]);
  return {
    success: true,
    source: reason === 'DEMO_MODE' ? 'demo' : 'fallback',
    cached: false,
    trainNo,
    date,
    diagnostic: message || reason,
    isLive: false,
    lastUpdatedAt: new Date().toISOString(),
    dataSource: 'fallback',
    exceptions: [],
    locoType: null,
    live: {
      lat: mid[0],
      lng: mid[1],
      currentStation: trainNo === '12951' ? 'BRC' : 'DDU',
      currentStationName: '',
      delayMinutes: 0,
      statusMessage: 'On Time (Simulated)',
      speedKmh: null,
      bearingDegrees: null,
      segmentProgress: null,
      isHalt: false,
      status: 'SIMULATED',
      nextStation: null,
    },
    geojson: {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: coords,
          },
          properties: { trainNo },
        },
      ],
    },
    cumulativeDistances: computeCumulativeDistances(coords),
    stops: [],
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
  const mode = String(url.searchParams.get('mode') || 'full').trim().toLowerCase();
  const haltsOnlyParam = url.searchParams.get('haltsOnly');
  const haltsOnly = haltsOnlyParam === 'true';

  if (!/^\d{5}$/.test(trainNo)) {
    return jsonResponse(
      { success: false, error: { code: 'INVALID_INPUT', message: 'Invalid 5-digit train number.' } },
      400
    );
  }

  const cacheKey = `radar:${trainNo}:${date || 'today'}:${mode}:${haltsOnly ? 'h1' : 'h0'}`;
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
    return jsonResponse(
      buildFallbackRadar(
        trainNo,
        date,
        'API_UNAVAILABLE',
        'RAILWAY_API_BASE_URL / RAILWAY_API_KEY not configured on server'
      )
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const headers = buildProviderHeaders(env, baseUrl);
    let lastStatus = null;

    const fetchJson = async (endpoint) => {
      const r = await fetch(endpoint, { method: 'GET', headers, signal: controller.signal });
      if (!r.ok) {
        lastStatus = r.status;
        return null;
      }
      return r.json();
    };

    const liveQuery =
      mode === 'poll'
        ? `haltsOnly=${haltsOnly ? 'true' : 'false'}&includeCoordinates=false${date ? `&date=${encodeURIComponent(date)}` : ''}`
        : `geometry=true&format=polyline&includeCoordinates=true&haltsOnly=${haltsOnly ? 'true' : 'false'}${date ? `&date=${encodeURIComponent(date)}` : ''}`;

    const liveEndpoint = `${baseUrl}/trains/${encodeURIComponent(trainNo)}/live?${liveQuery}`;
    const liveEnvelope = await fetchJson(liveEndpoint);
    const liveRaw = liveEnvelope?.data ?? liveEnvelope;

    let routeRaw = null;
    let delayRaw = null;

    const hasEmbeddedGeom =
      Boolean(liveRaw?.geometry) ||
      Boolean(liveRaw?.routeGeometry);
    const rawStopsCandidate =
      liveRaw?.route ?? liveRaw?.stops ?? liveRaw?.stations ?? liveRaw?.timetable ?? null;
    const hasEmbeddedStops = Array.isArray(rawStopsCandidate) && rawStopsCandidate.length > 0;

    // Only call /route?stops=true when not polling and primary /live lacks embedded geometry or stops
    // (Saves 75% API quota on real RailRadar v1 while remaining compatible with minimal endpoints.)
    if (mode !== 'poll' && (!hasEmbeddedGeom || !hasEmbeddedStops)) {
      const routeEndpoint = `${baseUrl}/trains/${encodeURIComponent(trainNo)}/route?stops=true`;
      const routeEnvelope = await fetchJson(routeEndpoint);
      routeRaw = routeEnvelope?.data ?? routeEnvelope;
    }

    if (mode !== 'poll' && url.searchParams.get('includeDelay') === 'true') {
      const delayEnvelope = await fetchJson(`${baseUrl}/trains/${encodeURIComponent(trainNo)}/delay`);
      delayRaw = delayEnvelope?.data ?? delayEnvelope;
    }

    if (!liveRaw && !routeRaw) {
      const diag =
        lastStatus === 401 || lastStatus === 403
          ? 'API key rejected (401/403) — check RAILWAY_API_KEY in Cloudflare Settings'
          : lastStatus === 429
            ? 'RailRadar quota/rate limit reached (429)'
            : lastStatus === 404
              ? `Train ${trainNo} not found on RailRadar (404)`
              : `Upstream returned no data (${lastStatus || 'network'})`;
      return jsonResponse(buildFallbackRadar(trainNo, date, 'API_UNAVAILABLE', diag));
    }

    const normalizedLive = normalizeRailRadarLive(liveRaw) ?? {
      lat: null,
      lng: null,
      currentStation: '',
      currentStationName: '',
      delayMinutes: 0,
      statusMessage: 'Status unavailable',
      speedKmh: null,
      bearingDegrees: null,
      segmentProgress: null,
      isHalt: false,
      status: '',
      nextStation: null,
    };

    const geojson = mode === 'poll' ? null : buildGeoJsonFromLiveOrRoute(liveRaw, routeRaw, trainNo);
    const lineCoords =
      geojson?.geometry?.type === 'LineString'
        ? geojson.geometry.coordinates
        : geojson?.features?.[0]?.geometry?.coordinates ?? [];

    const routeStops =
      Array.isArray(routeRaw?.properties?.stops)
        ? routeRaw.properties.stops
        : Array.isArray(geojson?.properties?.stops)
          ? geojson.properties.stops
          : [];
    const stops = hasEmbeddedStops
      ? normalizeStopsList(rawStopsCandidate)
      : normalizeStopsList(routeStops);

    const exceptions = Array.isArray(liveRaw?.exceptions) ? liveRaw.exceptions : [];
    const payload = {
      success: true,
      source: 'live',
      cached: false,
      mode,
      trainNo,
      date,
      isLive: Boolean(liveRaw?.isLive ?? (normalizedLive.lat !== null)),
      lastUpdatedAt: liveRaw?.lastUpdatedAt || liveRaw?.updatedAt || new Date().toISOString(),
      dataSource: liveRaw?.dataSource || 'railradar-v1',
      locoType: liveRaw?.locoType || liveRaw?.loco?.type || liveRaw?.locomotive || null,
      exceptions,
      live: normalizedLive,
      geojson,
      cumulativeDistances: lineCoords.length >= 2 ? computeCumulativeDistances(lineCoords) : [],
      stops,
      delayReport: delayRaw ?? null,
    };

    if (env?.RAILWAY_CACHE) {
      try {
        await env.RAILWAY_CACHE.put(cacheKey, JSON.stringify(payload), {
          expirationTtl: mode === 'poll' ? RADAR_TTL_SECONDS : Math.min(RADAR_TTL_SECONDS, ROUTE_TTL_SECONDS),
        });
      } catch {
        // ignore cache write error
      }
    }

    return jsonResponse(payload);
  } catch {
    return jsonResponse(
      buildFallbackRadar(trainNo, date, 'API_TIMEOUT', 'Upstream request timed out')
    );
  } finally {
    clearTimeout(timer);
  }
}
