import { getTranslation } from '../i18n/index.js';
import { escapeHtml } from '../utils/dom.js';
import { ICONS } from '../utils/icons.js';

let radarCacheKey = '';
let radarPayload = null;
let leafletMap = null;
let routeLayer = null;
let trainMarker = null;

const DEMO_FALLBACK_COORDS = {
  '12393': [
    [25.6039, 85.1376],
    [25.2804, 83.1187],
    [25.4358, 81.8463],
    [26.4499, 80.3319],
    [28.6419, 77.2194],
  ],
  '12951': [
    [18.9696, 72.8194],
    [21.1702, 72.8311],
    [22.3072, 73.1812],
    [25.2138, 75.8648],
    [28.6419, 77.2194],
  ],
  '12303': [
    [22.5839, 88.3426],
    [24.4926, 86.6967],
    [25.6039, 85.1376],
    [25.2804, 83.1187],
    [28.6419, 77.2194],
  ],
};

function buildLocalDemoRadar(trainNo, date) {
  const pts = DEMO_FALLBACK_COORDS[trainNo] ?? DEMO_FALLBACK_COORDS['12393'];
  const mid = pts[Math.min(1, pts.length - 1)];
  return {
    success: true,
    source: 'demo',
    trainNo,
    date,
    live: {
      lat: mid[0],
      lng: mid[1],
      currentStation: trainNo === '12951' ? 'BRC' : 'DDU',
      delayMinutes: 0,
      statusMessage: 'On Time (DEMO)',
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
        },
      ],
    },
  };
}

export function disposeRadarMap() {
  if (leafletMap) {
    try {
      leafletMap.remove();
    } catch {
      // ignore cleanup error
    }
    leafletMap = null;
    routeLayer = null;
    trainMarker = null;
  }
}

function mountLeafletRadar(mapEl, payload) {
  if (!mapEl) return;
  const L = typeof window !== 'undefined' ? window.L : null;

  if (!L) {
    const lat = payload?.live?.lat;
    const lng = payload?.live?.lng;
    mapEl.innerHTML = `
      <div class="radar-offline-msg">
        <span>Live Radar Telemetry Ready (${escapeHtml(payload.trainNo)})</span>
        ${Number.isFinite(lat) && Number.isFinite(lng) ? `<span>GPS: ${lat.toFixed(4)}, ${lng.toFixed(4)}</span>` : ''}
      </div>
    `;
    return;
  }

  disposeRadarMap();
  leafletMap = L.map(mapEl, { zoomControl: true }).setView([23.5, 80.5], 5);

  L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    {
      attribution: 'Tiles &copy; Esri &mdash; Dark Gray Canvas',
      maxZoom: 16,
    }
  ).addTo(leafletMap);
  L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    { maxZoom: 16, opacity: 0.9 }
  ).addTo(leafletMap);

  if (payload?.geojson) {
    routeLayer = L.geoJSON(payload.geojson, {
      style: { color: '#00E5FF', weight: 3.5, opacity: 0.85 },
    }).addTo(leafletMap);
    try {
      leafletMap.fitBounds(routeLayer.getBounds(), { padding: [24, 24] });
    } catch {
      // ignore empty bounds
    }
  }

  const lat = payload?.live?.lat;
  const lng = payload?.live?.lng;
  const delay = Number(payload?.live?.delayMinutes ?? 0);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    const color = delay > 30 ? '#FF4D6D' : delay > 5 ? '#F59E0B' : '#10B981';
    trainMarker = L.circleMarker([lat, lng], {
      radius: 9,
      color: '#ffffff',
      weight: 2,
      fillColor: color,
      fillOpacity: 1,
    })
      .bindPopup(
        `<strong>${escapeHtml(payload.trainNo)}</strong><br/>${escapeHtml(
          payload.live.currentStation || 'In Transit'
        )} (${delay}m)`
      )
      .addTo(leafletMap)
      .openPopup();
  }
}

async function loadRadarData(trainNo, date, dataMode, container, state) {
  if (dataMode === 'DEMO') {
    radarPayload = buildLocalDemoRadar(trainNo, date);
    mountLeafletRadar(container.querySelector('#radar-map-canvas'), radarPayload);
    return;
  }

  try {
    const res = await fetch(
      `/api/radar?train=${encodeURIComponent(trainNo)}&date=${encodeURIComponent(date)}`
    );
    if (!res.ok) throw new Error('Radar fetch failed');
    radarPayload = await res.json();
  } catch {
    radarPayload = buildLocalDemoRadar(trainNo, date);
  }

  if (container.querySelector('#radar-map-canvas')) {
    renderRadarMapSection(container, state, true);
  }
}

export function renderRadarMapSection(container, state, skipFetch = false) {
  const chart = state.chartData;
  if (!chart) {
    disposeRadarMap();
    container.innerHTML = '';
    container.style.display = 'none';
    return;
  }

  container.style.display = '';
  const t = getTranslation(state.language);
  const key = `${chart.trainNo}:${chart.journeyDate}:${state.dataMode}`;

  if (key !== radarCacheKey) {
    radarCacheKey = key;
    radarPayload = buildLocalDemoRadar(chart.trainNo, chart.journeyDate);
    if (!skipFetch) {
      loadRadarData(chart.trainNo, chart.journeyDate, state.dataMode, container, state);
    }
  }

  const live = radarPayload?.live ?? {};
  const delay = Number(live.delayMinutes ?? 0);
  const delayClass = delay > 30 ? 'HEAVY' : delay > 5 ? 'MINOR' : 'ONTIME';
  const delayText =
    live.statusMessage || (delay > 0 ? `${delay} min late` : 'On Time');

  container.innerHTML = `
    <div class="panel-header-row">
      <h3 class="section-heading">
        ${ICONS.radio}
        <span>${escapeHtml(t.radar.title)} &mdash; ${escapeHtml(chart.trainNo)}</span>
      </h3>

      <button type="button" id="btn-refresh-radar" class="btn btn-secondary" style="padding: 0.45rem 0.8rem; font-size: 0.75rem;">
        ${ICONS.refresh}
        <span>${escapeHtml(t.radar.refresh)}</span>
      </button>
    </div>

    <div class="radar-telemetry-bar">
      <div class="radar-header-meta">
        <span>${escapeHtml(t.radar.currentStation)}: <strong class="mono">${escapeHtml(live.currentStation || chart.boardingStation)}</strong></span>
        ${
          Number.isFinite(live.lat) && Number.isFinite(live.lng)
            ? `<span>GPS: <strong class="mono">${live.lat.toFixed(3)}, ${live.lng.toFixed(3)}</strong></span>`
            : ''
        }
      </div>
      <span class="radar-delay-pill radar-delay--${delayClass}">${escapeHtml(delayText)}</span>
    </div>

    <div id="radar-map-canvas" class="radar-map-box" role="region" aria-label="${escapeHtml(t.radar.title)}"></div>
  `;

  container.querySelector('#btn-refresh-radar')?.addEventListener('click', () => {
    loadRadarData(chart.trainNo, chart.journeyDate, state.dataMode, container, state);
  });

  mountLeafletRadar(container.querySelector('#radar-map-canvas'), radarPayload);
}
