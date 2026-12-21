import {
  DEFAULT_BOUNDARY_SETTINGS,
  GEOJSON_LAYER_CONFIGS,
  RAILWAY_GAUGE_COLORS,
} from '../config/mapConfig.js';
import { escapeHtml } from '../utils/dom.js';

const rawCache = new Map();
const activeLayers = new Map();
const loadingState = new Set();

const layerStyles = {};
for (const [k, cfg] of Object.entries(GEOJSON_LAYER_CONFIGS)) {
  layerStyles[k] = {
    visible: Boolean(cfg.defaultVisible),
    color: cfg.color,
    opacity: cfg.opacity,
    weight: cfg.weight,
    fillOpacity: cfg.fillOpacity,
  };
}

let railwayFilterState = {
  stateFilter: 'ALL', // 'ALL' | 'Bihar' | any STT_NME
  gaugeColorsEnabled: true,
  allowedGauges: new Set(['BG', 'MG', 'MTG', 'NG']),
};

let boundaryState = { ...DEFAULT_BOUNDARY_SETTINGS };
let spotlightMaskLayer = null;
let glowLayer = null;
let outerBorderLayer = null;
let canvasRenderer = null;

function ensureCanvasRenderer(L) {
  if (!canvasRenderer && L?.canvas) {
    canvasRenderer = L.canvas({ padding: 0.5 });
  }
  return canvasRenderer;
}

export function getLayerStyles() {
  return layerStyles;
}

export function getRailwayFilterState() {
  return railwayFilterState;
}

export function getBoundaryState() {
  return boundaryState;
}

export function getRailwayStyle(feature, overrideStyle) {
  const ftr = feature?.properties?.FTR_CRY || 'BG';
  const baseColor = railwayFilterState.gaugeColorsEnabled
    ? RAILWAY_GAUGE_COLORS[ftr]?.color || overrideStyle.color
    : overrideStyle.color;

  const weightBoost = ftr === 'BG' ? 0 : -0.2;
  return {
    color: baseColor,
    opacity: overrideStyle.opacity,
    weight: Math.max(0.5, overrideStyle.weight + weightBoost),
    interactive: true,
  };
}

export async function fetchGeoJsonCached(key) {
  if (rawCache.has(key)) return rawCache.get(key);
  const cfg = GEOJSON_LAYER_CONFIGS[key];
  if (!cfg) throw new Error(`Unknown GeoJSON layer: ${key}`);

  const res = await fetch(cfg.url);
  if (!res.ok) throw new Error(`Failed to load ${cfg.url} (${res.status})`);
  const data = await res.json();
  rawCache.set(key, data);
  return data;
}

export function getAvailableRailwayStates() {
  const data = rawCache.get('railways');
  if (!data?.features) return ['Bihar', 'Uttar Pradesh', 'West Bengal', 'Delhi', 'Maharashtra'];
  const set = new Set();
  for (const f of data.features) {
    const st = f?.properties?.STT_NME;
    if (st) set.add(st);
  }
  return Array.from(set).sort();
}

function buildFeaturePopup(key, props = {}) {
  if (key === 'railways') {
    const gauge = props.FTR_CRY || 'BG';
    const gaugeLabel = RAILWAY_GAUGE_COLORS[gauge]?.label || gauge;
    const len = props.SHAPE_Leng ? Number(props.SHAPE_Leng).toFixed(4) : '-';
    return `
      <div style="font-size:12px;line-height:1.45;">
        <strong>Indian Railway Track</strong><br/>
        <b>Gauge:</b> ${escapeHtml(gaugeLabel)}<br/>
        <b>State:</b> ${escapeHtml(props.STT_NME || '-')}<br/>
        <b>Track ID:</b> ${escapeHtml(props.ID || '-')}<br/>
        <b>Length (deg):</b> ${escapeHtml(len)}
      </div>
    `;
  }
  const name =
    props.STNAME ||
    props.ST_NAME ||
    props.D_NAME ||
    props.district ||
    props.dtname ||
    props.NAME ||
    'Boundary';
  const parent = props.state || props.stname || '';
  return `<div style="font-size:12px;"><strong>${escapeHtml(name)}</strong>${parent ? `<br/>${escapeHtml(parent)}` : ''}</div>`;
}

function extractOuterRings(geojson) {
  const holes = [];
  for (const feat of geojson?.features ?? []) {
    const geom = feat?.geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon' && geom.coordinates?.[0]) {
      holes.push(geom.coordinates[0].map(([lng, lat]) => [lat, lng]));
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates ?? []) {
        if (poly?.[0]) {
          holes.push(poly[0].map(([lng, lat]) => [lat, lng]));
        }
      }
    }
  }
  return holes;
}

export async function renderBoundaryDecorations(map) {
  const L = typeof window !== 'undefined' ? window.L : null;
  if (!L || !map) return;

  if (spotlightMaskLayer) {
    map.removeLayer(spotlightMaskLayer);
    spotlightMaskLayer = null;
  }
  if (glowLayer) {
    map.removeLayer(glowLayer);
    glowLayer = null;
  }
  if (outerBorderLayer) {
    map.removeLayer(outerBorderLayer);
    outerBorderLayer = null;
  }

  const scopeKey = boundaryState.focusScope === 'bihar' ? 'bihar_districts' : 'india_states';
  let data = rawCache.get(scopeKey);
  if (!data) {
    try {
      data = await fetchGeoJsonCached(scopeKey);
    } catch {
      return;
    }
  }

  const renderer = ensureCanvasRenderer(L);

  // Outer Dimming inverted spotlight mask
  if (boundaryState.outerDimming > 0) {
    const worldRing = [
      [-85, -180],
      [-85, 180],
      [85, 180],
      [85, -180],
      [-85, -180],
    ];
    const holes = extractOuterRings(data);
    spotlightMaskLayer = L.polygon([worldRing, ...holes], {
      pane: 'maskPane',
      renderer,
      stroke: false,
      fillColor: '#020617',
      fillOpacity: boundaryState.outerDimming / 100,
      interactive: false,
    }).addTo(map);
  }

  // Neon Outer Glow layers
  if (boundaryState.glowIntensity > 0) {
    const ratio = boundaryState.glowIntensity / 100;
    glowLayer = L.layerGroup().addTo(map);
    const passes = [
      { weight: boundaryState.outerBorderWidth + 10, opacity: ratio * 0.16 },
      { weight: boundaryState.outerBorderWidth + 5, opacity: ratio * 0.28 },
    ];
    for (const pass of passes) {
      L.geoJSON(data, {
        pane: 'stateGlowPane',
        renderer,
        interactive: false,
        style: {
          color: boundaryState.glowColor,
          weight: pass.weight,
          opacity: pass.opacity,
          fill: false,
        },
      }).addTo(glowLayer);
    }
  }

  // Crisp Outer Border
  outerBorderLayer = L.geoJSON(data, {
    pane: 'stateBorderPane',
    renderer,
    interactive: false,
    style: {
      color: boundaryState.outerBorderColor,
      weight: boundaryState.outerBorderWidth,
      opacity: 0.92,
      fill: false,
    },
  }).addTo(map);

  // Sync inner border style onto district layers if visible
  for (const distKey of ['india_districts', 'bihar_districts']) {
    const layer = activeLayers.get(distKey);
    if (layer?.setStyle) {
      layer.setStyle({
        color: boundaryState.innerBorderColor,
        weight: boundaryState.innerBorderWidth,
      });
    }
  }
}

export async function setGeoJsonLayerVisible(map, key, visible, onStatus) {
  const L = typeof window !== 'undefined' ? window.L : null;
  const styleCfg = layerStyles[key];
  const cfg = GEOJSON_LAYER_CONFIGS[key];
  if (!styleCfg || !cfg) return;

  styleCfg.visible = Boolean(visible);

  if (!L || !map) return;

  if (!visible) {
    const existing = activeLayers.get(key);
    if (existing) {
      map.removeLayer(existing);
      activeLayers.delete(key);
    }
    return;
  }

  if (loadingState.has(key)) return;
  loadingState.add(key);
  onStatus?.(`Loading ${cfg.label} (${cfg.sizeLabel})...`, true);

  try {
    const raw = await fetchGeoJsonCached(key);
    const existing = activeLayers.get(key);
    if (existing) map.removeLayer(existing);

    const isRail = key === 'railways';
    const pane = isRail ? 'railwaysPane' : 'geoJsonPane';
    const renderer = ensureCanvasRenderer(L);

    const filteredData =
      isRail && railwayFilterState.stateFilter !== 'ALL'
        ? {
            type: 'FeatureCollection',
            features: (raw.features ?? []).filter(
              (f) => f?.properties?.STT_NME === railwayFilterState.stateFilter
            ),
          }
        : raw;

    const layer = L.geoJSON(filteredData, {
      pane,
      renderer,
      filter: (feature) => {
        if (!isRail) return true;
        const ftr = feature?.properties?.FTR_CRY || 'BG';
        return railwayFilterState.allowedGauges.has(ftr);
      },
      style: (feature) =>
        isRail
          ? getRailwayStyle(feature, styleCfg)
          : {
              color:
                key.includes('districts') && !key.includes('sub')
                  ? boundaryState.innerBorderColor
                  : styleCfg.color,
              opacity: styleCfg.opacity,
              weight:
                key.includes('districts') && !key.includes('sub')
                  ? boundaryState.innerBorderWidth
                  : styleCfg.weight,
              fillColor: styleCfg.color,
              fillOpacity: styleCfg.fillOpacity,
            },
      onEachFeature: (feature, fLayer) => {
        fLayer.bindPopup(buildFeaturePopup(key, feature.properties));
      },
    }).addTo(map);

    activeLayers.set(key, layer);
    onStatus?.(`${cfg.label} loaded`, false);
  } catch (err) {
    styleCfg.visible = false;
    onStatus?.(`Error loading ${cfg.label}: ${err.message}`, false);
  } finally {
    loadingState.delete(key);
  }
}

export function updateGeoJsonLayerStyle(map, key, patch) {
  const styleCfg = layerStyles[key];
  if (!styleCfg) return;
  Object.assign(styleCfg, patch);

  const layer = activeLayers.get(key);
  if (!layer || !layer.setStyle) return;

  if (key === 'railways') {
    layer.setStyle((feature) => getRailwayStyle(feature, styleCfg));
  } else {
    layer.setStyle({
      color: styleCfg.color,
      opacity: styleCfg.opacity,
      weight: styleCfg.weight,
      fillColor: styleCfg.color,
      fillOpacity: styleCfg.fillOpacity,
    });
  }
}

export async function updateRailwayFilter(map, patch, onStatus) {
  Object.assign(railwayFilterState, patch);
  if (layerStyles.railways.visible) {
    await setGeoJsonLayerVisible(map, 'railways', true, onStatus);
  }
}

export async function updateBoundarySettings(map, patch) {
  Object.assign(boundaryState, patch);
  await renderBoundaryDecorations(map);
}

export async function resetBoundarySettings(map) {
  boundaryState = { ...DEFAULT_BOUNDARY_SETTINGS };
  await renderBoundaryDecorations(map);
  return boundaryState;
}
