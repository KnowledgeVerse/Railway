import {
  BASE_LAYERS,
  DEFAULT_MAP_VIEW,
  OVERLAY_TILE_URLS,
  SAMPLE_CORRIDOR_TRAINS,
  TRAIN_CATEGORIES,
  getCategoryMeta,
} from './config/mapConfig.js';
import {
  renderBoundaryDecorations,
  setGeoJsonLayerVisible,
} from './modules/geoJsonManager.js';
import {
  getOverlayState,
  renderGeoJsonQuickBar,
  renderMapCustomizationPanel,
} from './modules/mapCustomization.js';
import { buildChevronSvg, renderMapDetailsLegend } from './modules/radarLegend.js';
import { mountRide3DScene } from './modules/ride3DScene.js';
import { buildSolarTerminatorGeoJSON } from './modules/solarTerminator.js';
import { renderTrainInspector } from './modules/trainInspector.js';
import { getLocalTodayISO } from './utils/date.js';
import { escapeHtml } from './utils/dom.js';

let map = null;
let baseLayerInstance = null;
let topLabelsLayer = null;
let hillshadeLayer = null;
let graticuleGroup = null;
let terminatorLayer = null;
let radarRingsGroup = null;
let trainMarkersGroup = null;
let routeLayer = null;
let stationLabelsGroup = null;

let activeBaseKey = 'dark';
let solidBgColor = '#071426';
let visibleCategories = new Set(TRAIN_CATEGORIES.map((c) => c.key));
let corridorTrains = [...SAMPLE_CORRIDOR_TRAINS];
let selectedTrainData = null;
let selectedTrainNo = null;
let autoFollow = false;
let showAllHalts = true;
let autoRefresh = false;
let autoRefreshTimer = null;
let uiHidden = false;
let is3DActive = false;
let cameraMode = 'chase';
let cleanup3D = null;
let toastTimer = null;

function showToast(msg, rootDoc = document, persist = false) {
  const el = rootDoc.getElementById('radar-toast');
  if (!el) return;
  clearTimeout(toastTimer);
  el.textContent = msg;
  el.style.display = 'block';
  if (!persist) {
    toastTimer = setTimeout(() => {
      el.style.display = 'none';
    }, 2600);
  }
}

function createMapPanes(m) {
  const panes = [
    ['hillshadePane', 250, 'none'],
    ['geoJsonPane', 350, 'auto'],
    ['maskPane', 390, 'none'],
    ['railwaysPane', 420, 'auto'],
    ['stateGlowPane', 475, 'none'],
    ['stateBorderPane', 480, 'none'],
    ['routePane', 495, 'none'],
    ['terminatorPane', 510, 'none'],
    ['radarRingsPane', 515, 'none'],
    ['graticulePane', 520, 'none'],
    ['labelsPane', 550, 'none'],
    ['trainsPane', 620, 'auto'],
  ];
  for (const [name, z, pe] of panes) {
    if (!m.getPane(name)) {
      m.createPane(name);
    }
    const p = m.getPane(name);
    p.style.zIndex = String(z);
    p.style.pointerEvents = pe;
  }
}

function applyBaseLayer(key) {
  const L = typeof window !== 'undefined' ? window.L : null;
  if (!L || !map) return;
  const spec = BASE_LAYERS.find((b) => b.key === key) ?? BASE_LAYERS[5];
  activeBaseKey = spec.key;

  if (baseLayerInstance) {
    map.removeLayer(baseLayerInstance);
    baseLayerInstance = null;
  }

  const mapEl = map.getContainer?.();
  if (spec.type === 'solid') {
    if (mapEl) mapEl.style.background = solidBgColor;
    baseLayerInstance = L.layerGroup().addTo(map);
  } else if (spec.type === 'group') {
    if (mapEl) mapEl.style.background = '#071426';
    baseLayerInstance = L.layerGroup(
      spec.urls.map((u) =>
        L.tileLayer(u, { attribution: spec.attribution, maxZoom: spec.maxZoom })
      )
    ).addTo(map);
  } else {
    if (mapEl) mapEl.style.background = '#071426';
    baseLayerInstance = L.tileLayer(spec.url, {
      attribution: spec.attribution,
      maxZoom: spec.maxZoom,
      ...(spec.subdomains ? { subdomains: spec.subdomains } : {}),
    }).addTo(map);
  }

  syncOverlays(getOverlayState());
}

function renderGraticule(ov) {
  const L = typeof window !== 'undefined' ? window.L : null;
  if (!L || !graticuleGroup) return;
  graticuleGroup.clearLayers();
  if (!ov.graticule) return;

  const step = Number(ov.graticuleStep) || 2.0;
  for (let lat = 6; lat <= 38; lat = Math.round((lat + step) * 10) / 10) {
    L.polyline(
      [
        [lat, 66],
        [lat, 98],
      ],
      {
        pane: 'graticulePane',
        color: '#64748b',
        weight: 0.7,
        dashArray: '3, 5',
        opacity: 0.5,
        interactive: false,
      }
    ).addTo(graticuleGroup);
  }
  for (let lon = 66; lon <= 98; lon = Math.round((lon + step) * 10) / 10) {
    L.polyline(
      [
        [6, lon],
        [38, lon],
      ],
      {
        pane: 'graticulePane',
        color: '#64748b',
        weight: 0.7,
        dashArray: '3, 5',
        opacity: 0.5,
        interactive: false,
      }
    ).addTo(graticuleGroup);
  }
}

function renderRadarRings(ov) {
  const L = typeof window !== 'undefined' ? window.L : null;
  if (!L || !radarRingsGroup) return;
  radarRingsGroup.clearLayers();
  if (!ov.radarRings) return;

  const center =
    selectedTrainData?.live?.lat && selectedTrainData?.live?.lng
      ? [selectedTrainData.live.lat, selectedTrainData.live.lng]
      : [25.588, 85.088]; // DWR Patna default

  for (const km of [50, 100, 150, 200, 250]) {
    L.circle(center, {
      pane: 'radarRingsPane',
      radius: km * 1000,
      color: '#00e5ff',
      weight: 1,
      dashArray: '4, 6',
      fill: false,
      opacity: 0.6,
      interactive: false,
    }).addTo(radarRingsGroup);
  }
}

function syncOverlays(ov) {
  const L = typeof window !== 'undefined' ? window.L : null;
  if (!L || !map) return;

  // Hillshade
  if (ov.hillshade) {
    if (!hillshadeLayer) {
      hillshadeLayer = L.tileLayer(OVERLAY_TILE_URLS.hillshade, {
        pane: 'hillshadePane',
        maxZoom: 18,
      });
    }
    hillshadeLayer.setOpacity((ov.hillshadeOpacity ?? 40) / 100);
    if (!map.hasLayer(hillshadeLayer)) hillshadeLayer.addTo(map);
  } else if (hillshadeLayer && map.hasLayer(hillshadeLayer)) {
    map.removeLayer(hillshadeLayer);
  }

  // Always-on-Top Labels
  if (topLabelsLayer) {
    map.removeLayer(topLabelsLayer);
    topLabelsLayer = null;
  }
  if (ov.topLabels) {
    const useDark = activeBaseKey === 'dark' || activeBaseKey === 'satellite' || activeBaseKey === 'hybrid';
    topLabelsLayer = L.tileLayer(
      useDark ? OVERLAY_TILE_URLS.darkLabels : OVERLAY_TILE_URLS.lightLabels,
      { pane: 'labelsPane', maxZoom: 20, subdomains: 'abcd', opacity: 0.92 }
    ).addTo(map);
  }

  // Graticule
  renderGraticule(ov);

  // Solar Terminator
  if (terminatorLayer) {
    map.removeLayer(terminatorLayer);
    terminatorLayer = null;
  }
  if (ov.terminator) {
    const poly = buildSolarTerminatorGeoJSON(new Date());
    terminatorLayer = L.geoJSON(poly, {
      pane: 'terminatorPane',
      interactive: false,
      style: {
        color: '#f59e0b',
        weight: 1.5,
        fillColor: '#020617',
        fillOpacity: 0.35,
      },
    }).addTo(map);
  }

  // Radar Range Rings
  renderRadarRings(ov);
}

function renderTrainMarkers(rootDoc = document) {
  const L = typeof window !== 'undefined' ? window.L : null;
  if (!L || !trainMarkersGroup) return;
  trainMarkersGroup.clearLayers();

  for (const tr of corridorTrains) {
    if (!visibleCategories.has(tr.category || 'other')) continue;
    const meta = getCategoryMeta(tr.category);
    const isSel = selectedTrainNo === tr.trainNo;
    const iconHtml = `
      <div class="train-chevron ${isSel ? 'train-chevron--selected' : ''}" style="transform: rotate(${Number(tr.heading || 0)}deg);">
        ${buildChevronSvg(meta.color, isSel ? 22 : 18)}
      </div>
    `;

    const icon = L.divIcon({
      className: 'train-chevron-wrap',
      html: iconHtml,
      iconSize: isSel ? [38, 38] : [22, 22],
      iconAnchor: isSel ? [19, 19] : [11, 11],
    });

    const marker = L.marker([tr.lat, tr.lng], {
      icon,
      pane: 'trainsPane',
    }).bindTooltip(
      `<strong>${escapeHtml(tr.trainNo)}</strong> &middot; ${escapeHtml(tr.name)}<br/>At ${escapeHtml(tr.station || '-')} (${tr.delay > 0 ? `+${tr.delay}m` : 'On Time'})`,
      { direction: 'top' }
    );

    marker.on('click', () => {
      const dateVal = rootDoc.getElementById('radar-date-input')?.value || getLocalTodayISO();
      selectAndLoadTrain(tr.trainNo, dateVal, rootDoc);
    });

    marker.addTo(trainMarkersGroup);
  }
}

function initMap(rootDoc = document) {
  const L = typeof window !== 'undefined' ? window.L : null;
  const mapEl = rootDoc.getElementById('radar-2d-map');
  if (!L || !mapEl || map) return;

  map = L.map(mapEl, {
    zoomControl: false,
    preferCanvas: true,
    center: DEFAULT_MAP_VIEW.india.center,
    zoom: DEFAULT_MAP_VIEW.india.zoom,
  });

  createMapPanes(map);
  graticuleGroup = L.layerGroup().addTo(map);
  radarRingsGroup = L.layerGroup().addTo(map);
  trainMarkersGroup = L.layerGroup().addTo(map);
  stationLabelsGroup = L.layerGroup().addTo(map);

  applyBaseLayer('dark');
  renderTrainMarkers(rootDoc);

  // Load lightweight India states border & spotlight mask by default
  renderBoundaryDecorations(map);
  setGeoJsonLayerVisible(map, 'india_states', true, (msg, busy) => {
    showToast(msg, rootDoc, busy);
    renderQuickBar(rootDoc);
  });
}

function renderQuickBar(rootDoc = document) {
  const bar = rootDoc.getElementById('geojson-quick-bar');
  if (!bar) return;
  renderGeoJsonQuickBar(bar, {
    map,
    onStatus: (msg, busy) => showToast(msg, rootDoc, busy),
    onToggleCallback: () => {
      const mcHost = rootDoc.getElementById('mc-panel-host');
      if (mcHost && mcHost.style.display === 'block') openCustomizationPanel(rootDoc);
    },
  });
}

function openCustomizationPanel(rootDoc = document) {
  const host = rootDoc.getElementById('mc-panel-host');
  const legHost = rootDoc.getElementById('legend-panel-host');
  if (!host) return;
  if (legHost) legHost.style.display = 'none';
  rootDoc.getElementById('dock-legend')?.classList.remove('dock-btn--active');

  host.style.display = 'block';
  rootDoc.getElementById('dock-layers')?.classList.add('dock-btn--active');

  renderMapCustomizationPanel(host, {
    map,
    activeBaseKey,
    solidBgColor,
    onSelectBase: (key) => applyBaseLayer(key),
    onSolidBgChange: (hex) => {
      solidBgColor = hex;
      if (activeBaseKey === 'solid' && map?.getContainer?.()) {
        map.getContainer().style.background = hex;
      }
    },
    onOverlayChange: (ov) => syncOverlays(ov),
    onClose: () => {
      host.style.display = 'none';
      rootDoc.getElementById('dock-layers')?.classList.remove('dock-btn--active');
    },
    onStatus: (msg, busy) => showToast(msg, rootDoc, busy),
    onGeoJsonChanged: () => renderQuickBar(rootDoc),
  });
}

function openLegendPanel(rootDoc = document) {
  const host = rootDoc.getElementById('legend-panel-host');
  const mcHost = rootDoc.getElementById('mc-panel-host');
  if (!host) return;
  if (mcHost) mcHost.style.display = 'none';
  rootDoc.getElementById('dock-layers')?.classList.remove('dock-btn--active');

  host.style.display = 'block';
  rootDoc.getElementById('dock-legend')?.classList.add('dock-btn--active');

  renderMapDetailsLegend(host, {
    trains: corridorTrains,
    visibleCategories,
    onToggleCategory: (catKey) => {
      if (visibleCategories.has(catKey)) visibleCategories.delete(catKey);
      else visibleCategories.add(catKey);
      renderTrainMarkers(rootDoc);
      openLegendPanel(rootDoc);
    },
    onToggleAll: (showAll) => {
      visibleCategories = showAll
        ? new Set(TRAIN_CATEGORIES.map((c) => c.key))
        : new Set();
      renderTrainMarkers(rootDoc);
      openLegendPanel(rootDoc);
    },
    onClose: () => {
      host.style.display = 'none';
      rootDoc.getElementById('dock-legend')?.classList.remove('dock-btn--active');
    },
  });
}

function plotSelectedTrainRoute(data) {
  const L = typeof window !== 'undefined' ? window.L : null;
  if (!L || !map || !data) return;

  if (routeLayer) {
    map.removeLayer(routeLayer);
    routeLayer = null;
  }
  stationLabelsGroup?.clearLayers();

  if (data.geojson) {
    routeLayer = L.geoJSON(data.geojson, {
      pane: 'routePane',
      style: { color: '#00e5ff', weight: 3.5, opacity: 0.92 },
    }).addTo(map);
    try {
      map.fitBounds(routeLayer.getBounds(), { padding: [55, 55] });
    } catch {
      // ignore empty bounds
    }
  }

  const routeStops = Array.isArray(data.schedule?.route) ? data.schedule.route : [];
  for (const s of routeStops) {
    if (Number.isFinite(s.lat) && Number.isFinite(s.lng)) {
      L.circleMarker([s.lat, s.lng], {
        pane: 'routePane',
        radius: 4,
        color: '#ffffff',
        weight: 1.5,
        fillColor: '#0f172a',
        fillOpacity: 1,
      })
        .bindTooltip(`${escapeHtml(s.name || s.code)} (${escapeHtml(s.code)})`, {
          permanent: true,
          direction: 'bottom',
          className: 'radar-stn-tooltip',
        })
        .addTo(stationLabelsGroup);
    }
  }

  const lat = data.live?.lat;
  const lng = data.live?.lng;
  if (Number.isFinite(lat) && Number.isFinite(lng) && autoFollow) {
    map.setView([lat, lng], 10);
  }
  renderRadarRings(getOverlayState());
}

function stopAutoRefreshTimer() {
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
  }
}

function startAutoRefreshTimer(rootDoc = document) {
  stopAutoRefreshTimer();
  if (!autoRefresh || !selectedTrainNo) return;
  autoRefreshTimer = setInterval(async () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (!selectedTrainNo || !selectedTrainData) return;
    const dateVal = rootDoc.getElementById('radar-date-input')?.value || getLocalTodayISO();
    try {
      const res = await fetch(
        `/api/radar?train=${encodeURIComponent(selectedTrainNo)}&date=${encodeURIComponent(dateVal)}&mode=poll&haltsOnly=${showAllHalts ? 'false' : 'true'}`
      );
      if (!res.ok) return;
      const poll = await res.json();
      if (poll?.success && poll?.live) {
        selectedTrainData.live = { ...selectedTrainData.live, ...poll.live };
        selectedTrainData.lastUpdatedAt = poll.lastUpdatedAt || new Date().toISOString();
        selectedTrainData.exceptions = poll.exceptions ?? selectedTrainData.exceptions;
        if (Array.isArray(poll.stops) && poll.stops.length > 0) {
          selectedTrainData.schedule.route = poll.stops;
        }
        renderTrainMarkers(rootDoc);
        renderInspector(rootDoc);
      }
    } catch {
      // silent poll failure — next interval retries
    }
  }, 45000);
}

function renderInspector(rootDoc = document) {
  const host = rootDoc.getElementById('radar-inspector-host');
  if (!host) return;
  const dateVal = rootDoc.getElementById('radar-date-input')?.value || getLocalTodayISO();

  renderTrainInspector(host, {
    trainData: selectedTrainData,
    date: dateVal,
    showAllHalts,
    autoRefresh,
    onClose: () => {
      stopAutoRefreshTimer();
      selectedTrainData = null;
      selectedTrainNo = null;
      if (routeLayer && map) {
        map.removeLayer(routeLayer);
        routeLayer = null;
      }
      stationLabelsGroup?.clearLayers();
      renderTrainMarkers(rootDoc);
      renderInspector(rootDoc);
    },
    onRefresh: () => {
      if (selectedTrainNo) selectAndLoadTrain(selectedTrainNo, dateVal, rootDoc);
    },
    onToggleHalts: () => {
      showAllHalts = !showAllHalts;
      renderInspector(rootDoc);
    },
    onToggleAutoRefresh: () => {
      autoRefresh = !autoRefresh;
      if (autoRefresh) {
        startAutoRefreshTimer(rootDoc);
        showToast('Live Auto-Refresh enabled (45s)', rootDoc);
      } else {
        stopAutoRefreshTimer();
        showToast('Auto-Refresh paused', rootDoc);
      }
      renderInspector(rootDoc);
    },
    onFlyToStation: ({ lat, lng }) => {
      if (map && Number.isFinite(lat) && Number.isFinite(lng)) {
        map.setView([lat, lng], 12);
      }
    },
    onSelectReturnTrain: (retNo) => selectAndLoadTrain(retNo, dateVal, rootDoc),
    onOpen3D: () => toggle3DMode(true, rootDoc),
    onFetchCoaches: async () => {
      if (!selectedTrainNo) return;
      try {
        const res = await fetch(
          `/api/railradar/trainCoaches?number=${encodeURIComponent(selectedTrainNo)}`
        );
        const json = await res.json();
        selectedTrainData.coaches = json?.data?.coaches ?? json?.data ?? [];
        renderInspector(rootDoc);
      } catch {
        showToast('Could not fetch coach layout', rootDoc);
      }
    },
    onFetchDelay: async () => {
      if (!selectedTrainNo) return;
      try {
        const res = await fetch(
          `/api/railradar/trainDelay?number=${encodeURIComponent(selectedTrainNo)}`
        );
        const json = await res.json();
        selectedTrainData.delayReport = json?.data ?? null;
        renderInspector(rootDoc);
      } catch {
        showToast('Could not fetch delay report', rootDoc);
      }
    },
  });
}

function computeDurationAndSpeed(stops, totalDistKm) {
  if (!Array.isArray(stops) || stops.length < 2) return { duration: null, avgSpeed: null };
  const parseMin = (hhmm) => {
    if (!hhmm || !/^\d{1,2}:\d{2}$/.test(String(hhmm).trim())) return null;
    const [h, m] = String(hhmm).trim().split(':').map(Number);
    return h * 60 + m;
  };
  const first = stops[0];
  const last = stops[stops.length - 1];
  const t1 = parseMin(first.departure !== '-' ? first.departure : first.arrival);
  const t2 = parseMin(last.arrival !== '-' ? last.arrival : last.departure);
  if (t1 === null || t2 === null) return { duration: null, avgSpeed: null };
  const dayDiff = Math.max(0, Number(last.day || 1) - Number(first.day || 1));
  let totalMin = dayDiff * 1440 + (t2 - t1);
  if (totalMin <= 0) totalMin += 1440;
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  const avg = totalDistKm > 0 ? `${(totalDistKm / (totalMin / 60)).toFixed(1)} km/h` : null;
  return { duration: `${hrs}h ${String(mins).padStart(2, '0')}m`, avgSpeed: avg };
}

export async function selectAndLoadTrain(trainNo, date, rootDoc = document) {
  const cleanTrain = String(trainNo || '').trim();
  if (!/^\d{5}$/.test(cleanTrain)) return;

  const cleanDate = date || getLocalTodayISO();
  selectedTrainNo = cleanTrain;

  const searchInput = rootDoc.getElementById('radar-search-input');
  if (searchInput) searchInput.value = cleanTrain;

  if (typeof window !== 'undefined' && window.history?.replaceState) {
    const nextUrl = `${window.location.pathname}?train=${encodeURIComponent(cleanTrain)}&date=${encodeURIComponent(cleanDate)}`;
    window.history.replaceState(null, '', nextUrl);
  }

  try {
    // 1-Call Consolidated Request (saves 75% API quota on RailRadar v1!)
    const radarRes = await fetch(
      `/api/radar?train=${encodeURIComponent(cleanTrain)}&date=${encodeURIComponent(cleanDate)}&haltsOnly=false`
    );
    const radarPayload = radarRes.ok
      ? await radarRes.json()
      : { success: true, source: 'fallback', trainNo: cleanTrain, live: {} };

    const embeddedStops = Array.isArray(radarPayload?.stops) ? radarPayload.stops : [];
    const hasRichStops = embeddedStops.some((s) => s.arrival && s.arrival !== '-');

    // Only call /trainSchedule when primary 1-call /api/radar lacks schedule times
    let schedPayload = null;
    if (!hasRichStops) {
      try {
        const sr = await fetch(
          `/api/railradar/trainSchedule?number=${encodeURIComponent(cleanTrain)}`
        );
        if (sr.ok) {
          const sj = await sr.json();
          schedPayload = sj?.data ?? sj;
        }
      } catch {
        schedPayload = null;
      }
    }

    const trainMeta =
      schedPayload?.train && typeof schedPayload.train === 'object'
        ? schedPayload.train
        : radarPayload?.live?.train ?? schedPayload ?? {};

    const matchSample = corridorTrains.find((t) => t.trainNo === cleanTrain);
    const routeRaw = hasRichStops
      ? embeddedStops
      : schedPayload?.route ?? schedPayload?.stations ?? schedPayload?.schedule ?? embeddedStops;
    const geoStopsMap = new Map(
      embeddedStops.map((st) => [String(st.code || st.stationCode || '').toUpperCase(), st])
    );

    const normalizedRoute = Array.isArray(routeRaw)
      ? routeRaw.map((s) => {
          const code = String(s.stationCode || s.code || '').toUpperCase();
          const geoStop = geoStopsMap.get(code);
          const lat = Number(s.lat ?? s.latitude ?? geoStop?.lat);
          const lng = Number(s.lng ?? s.longitude ?? geoStop?.lng);
          return {
            code,
            name: s.stationName || s.name || geoStop?.name || code,
            arrival: s.arrivalTime || s.arrival || 'Source',
            departure: s.departureTime || s.departure || 'Dest',
            expectedArrival: s.expectedArrival || geoStop?.expectedArrival || '',
            expectedDeparture: s.expectedDeparture || geoStop?.expectedDeparture || '',
            arrivalDelay: Number(s.arrivalDelay ?? geoStop?.arrivalDelay ?? 0),
            departureDelay: Number(s.departureDelay ?? geoStop?.departureDelay ?? 0),
            distanceKm: Number(s.distanceKm ?? s.distance ?? 0),
            day: Number(s.day ?? 1),
            platform: String(s.platform ?? geoStop?.platform ?? '-'),
            isHalt: s.isHalt !== false,
            lat: Number.isFinite(lat) ? lat : null,
            lng: Number.isFinite(lng) ? lng : null,
          };
        })
      : [];

    const totalDist =
      Number(trainMeta?.distanceKm ?? trainMeta?.distance) ||
      (normalizedRoute.length > 0 ? normalizedRoute[normalizedRoute.length - 1].distanceKm : null);
    const calc = computeDurationAndSpeed(normalizedRoute, totalDist || 0);

    selectedTrainData = {
      ...radarPayload,
      trainNo: cleanTrain,
      trainName:
        trainMeta?.name ||
        trainMeta?.trainName ||
        radarPayload?.live?.train?.name ||
        matchSample?.name ||
        `Train ${cleanTrain}`,
      date: cleanDate,
      schedule: {
        trainName:
          trainMeta?.name ||
          trainMeta?.trainName ||
          radarPayload?.live?.train?.name ||
          matchSample?.name ||
          `Train ${cleanTrain}`,
        runningDays: Array.isArray(trainMeta?.runDays)
          ? trainMeta.runDays
          : Array.isArray(trainMeta?.runningDays)
            ? trainMeta.runningDays
            : [],
        distanceKm: totalDist ?? '-',
        duration: trainMeta?.duration || calc.duration || '-',
        avgSpeed: trainMeta?.avgSpeed || calc.avgSpeed || '-',
        maxSpeed: trainMeta?.maxSpeed ? `${trainMeta.maxSpeed} km/h` : '-',
        returnTrain: trainMeta?.returnTrain || trainMeta?.returnTrainNumber || '',
        route: normalizedRoute,
      },
      coaches: [],
    };

    renderTrainMarkers(rootDoc);
    renderInspector(rootDoc);
    plotSelectedTrainRoute(selectedTrainData);
    if (autoRefresh) startAutoRefreshTimer(rootDoc);
  } catch {
    showToast(`Unable to load train ${cleanTrain}`, rootDoc);
  }
}

function dispose3DChase() {
  if (typeof cleanup3D === 'function') {
    cleanup3D();
    cleanup3D = null;
  }
}

async function mount3DChaseScene(stageEl) {
  dispose3DChase();
  cleanup3D = await mountRide3DScene(stageEl, {
    trainData: selectedTrainData,
    getCameraMode: () => cameraMode,
  });
}

export function toggle3DMode(enable, rootDoc = document) {
  is3DActive = Boolean(enable);
  const mapEl = rootDoc.getElementById('radar-2d-map');
  const stageEl = rootDoc.getElementById('radar-3d-stage');
  const barEl = rootDoc.getElementById('radar-3d-controls');
  const dockBtn = rootDoc.getElementById('dock-3d');

  if (is3DActive) {
    if (mapEl) mapEl.style.display = 'none';
    if (stageEl) {
      stageEl.style.display = 'block';
      mount3DChaseScene(stageEl);
    }
    if (barEl) barEl.style.display = 'inline-flex';
    dockBtn?.classList.add('dock-btn--active');
  } else {
    dispose3DChase();
    if (stageEl) {
      stageEl.style.display = 'none';
      stageEl.innerHTML = '';
    }
    if (mapEl) mapEl.style.display = 'block';
    if (barEl) barEl.style.display = 'none';
    dockBtn?.classList.remove('dock-btn--active');
    map?.invalidateSize?.();
  }
}

export function bootstrapRailRadarPage(rootDoc = document, searchStr = '') {
  const dateInput = rootDoc.getElementById('radar-date-input');
  const searchInput = rootDoc.getElementById('radar-search-input');
  const searchBtn = rootDoc.getElementById('radar-search-btn');
  const autoBox = rootDoc.getElementById('radar-autocomplete');

  const queryStr = searchStr || (typeof window !== 'undefined' ? window.location.search : '');
  const params = new URLSearchParams(queryStr);
  const urlTrain = params.get('train') || params.get('trainNo') || '';
  const urlDate = params.get('date') || getLocalTodayISO();

  if (dateInput) dateInput.value = urlDate;

  initMap(rootDoc);
  renderQuickBar(rootDoc);

  if (/^\d{5}$/.test(urlTrain)) {
    selectAndLoadTrain(urlTrain, urlDate, rootDoc);
  }

  let debounceTimer = null;
  searchInput?.addEventListener('input', () => {
    const q = searchInput.value.trim();
    clearTimeout(debounceTimer);
    if (q.length < 2) {
      if (autoBox) autoBox.style.display = 'none';
      return;
    }
    debounceTimer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/lookup?type=trains&q=${encodeURIComponent(q)}`);
        const data = await res.json();
        const items = data?.items ?? [];
        if (!autoBox || items.length === 0) {
          if (autoBox) autoBox.style.display = 'none';
          return;
        }
        autoBox.style.display = 'block';
        autoBox.innerHTML = items
          .map(
            (it) => `
              <button type="button" class="radar-auto-item" data-pick-radar="${escapeHtml(it.trainNo)}">
                <span><strong class="mono">${escapeHtml(it.trainNo)}</strong> &mdash; ${escapeHtml(it.trainName)}</span>
                <span class="mono">${escapeHtml(it.defaultStation || '')}</span>
              </button>
            `
          )
          .join('');
        autoBox.querySelectorAll('[data-pick-radar]').forEach((btn) => {
          btn.addEventListener('click', () => {
            autoBox.style.display = 'none';
            selectAndLoadTrain(btn.getAttribute('data-pick-radar'), dateInput?.value, rootDoc);
          });
        });
      } catch {
        if (autoBox) autoBox.style.display = 'none';
      }
    }, 220);
  });

  searchBtn?.addEventListener('click', () => {
    if (autoBox) autoBox.style.display = 'none';
    selectAndLoadTrain(searchInput?.value, dateInput?.value, rootDoc);
  });
  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      if (autoBox) autoBox.style.display = 'none';
      selectAndLoadTrain(searchInput.value, dateInput?.value, rootDoc);
    }
  });

  // Right Vertical Dock bindings
  rootDoc.getElementById('dock-layers')?.addEventListener('click', () => {
    const host = rootDoc.getElementById('mc-panel-host');
    if (host?.style.display === 'block') {
      host.style.display = 'none';
      rootDoc.getElementById('dock-layers')?.classList.remove('dock-btn--active');
    } else {
      openCustomizationPanel(rootDoc);
    }
  });

  rootDoc.getElementById('dock-legend')?.addEventListener('click', () => {
    const host = rootDoc.getElementById('legend-panel-host');
    if (host?.style.display === 'block') {
      host.style.display = 'none';
      rootDoc.getElementById('dock-legend')?.classList.remove('dock-btn--active');
    } else {
      openLegendPanel(rootDoc);
    }
  });

  rootDoc.getElementById('dock-3d')?.addEventListener('click', () => {
    toggle3DMode(!is3DActive, rootDoc);
  });

  rootDoc.getElementById('dock-focus')?.addEventListener('click', () => {
    if (selectedTrainData?.live?.lat && selectedTrainData?.live?.lng && map) {
      map.setView([selectedTrainData.live.lat, selectedTrainData.live.lng], 11);
    } else if (map) {
      map.setView(DEFAULT_MAP_VIEW.india.center, DEFAULT_MAP_VIEW.india.zoom);
    }
  });

  rootDoc.getElementById('dock-hide-ui')?.addEventListener('click', (e) => {
    uiHidden = !uiHidden;
    const hideTargets = ['radar-ui-topbar', 'geojson-quick-bar', 'radar-inspector-host', 'mc-panel-host', 'legend-panel-host'];
    for (const id of hideTargets) {
      const el = rootDoc.getElementById(id);
      if (el) el.style.visibility = uiHidden ? 'hidden' : 'visible';
    }
    e.currentTarget.querySelector('span').textContent = uiHidden ? 'Show' : 'Hide';
  });

  rootDoc.getElementById('dock-follow')?.addEventListener('click', (e) => {
    autoFollow = !autoFollow;
    e.currentTarget.classList.toggle('dock-btn--active', autoFollow);
    showToast(autoFollow ? 'Auto-Follow Enabled' : 'Auto-Follow Disabled', rootDoc);
  });

  rootDoc.getElementById('dock-compass')?.addEventListener('click', () => {
    map?.setView(DEFAULT_MAP_VIEW.india.center, DEFAULT_MAP_VIEW.india.zoom);
  });

  rootDoc.getElementById('dock-refresh')?.addEventListener('click', () => {
    if (selectedTrainNo) selectAndLoadTrain(selectedTrainNo, dateInput?.value, rootDoc);
    else showToast('All-India corridor markers active', rootDoc);
  });

  rootDoc.getElementById('dock-locate')?.addEventListener('click', () => {
    map?.setView(DEFAULT_MAP_VIEW.patna.center, DEFAULT_MAP_VIEW.patna.zoom);
  });

  rootDoc.getElementById('dock-zoom-in')?.addEventListener('click', () => map?.zoomIn?.());
  rootDoc.getElementById('dock-zoom-out')?.addEventListener('click', () => map?.zoomOut?.());

  rootDoc.querySelectorAll('[data-cam-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cameraMode = btn.getAttribute('data-cam-mode') || 'chase';
      rootDoc
        .querySelectorAll('[data-cam-mode]')
        .forEach((b) => b.classList.toggle('cam-btn--active', b === btn));
    });
  });
}

if (typeof document !== 'undefined' && document.getElementById('railradar-root')) {
  bootstrapRailRadarPage(document);
}
