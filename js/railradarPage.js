import { getLocalTodayISO } from './utils/date.js';
import { escapeHtml } from './utils/dom.js';

const THREE_CDN_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const TILE_LAYERS = {
  dark: {
    label: 'Dark Radar',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attr: '&copy; OpenStreetMap &copy; CARTO',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attr: '&copy; Esri',
  },
  street: {
    label: 'Street Map',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attr: '&copy; OpenStreetMap',
  },
};

const DEFAULT_CORRIDOR_TRAINS = [
  { trainNo: '12393', name: 'Sampoorna Kranti Exp', lat: 25.595, lng: 85.11, delay: 0 },
  { trainNo: '12303', name: 'Poorva Express', lat: 25.585, lng: 85.02, delay: 14 },
  { trainNo: '12273', name: 'Howrah - New Delhi Duronto', lat: 25.605, lng: 85.18, delay: 42 },
  { trainNo: '12951', name: 'Mumbai Tejas Rajdhani', lat: 22.307, lng: 73.181, delay: 0 },
];

let map = null;
let tileLayer = null;
let routeLayer = null;
let selectedMarker = null;
let corridorLayer = null;
let activeLayerKey = 'dark';
let is3DActive = false;
let cameraMode = 'chase';
let cleanup3D = null;
let currentRadar = null;

function initMap(rootDoc = document) {
  const L = typeof window !== 'undefined' ? window.L : null;
  const mapEl = rootDoc.getElementById('radar-2d-map');
  if (!L || !mapEl || map) return;

  map = L.map(mapEl, { zoomControl: false }).setView([25.595, 85.12], 11);
  tileLayer = L.tileLayer(TILE_LAYERS[activeLayerKey].url, {
    attribution: TILE_LAYERS[activeLayerKey].attr,
    maxZoom: 18,
  }).addTo(map);

  corridorLayer = L.layerGroup().addTo(map);
  DEFAULT_CORRIDOR_TRAINS.forEach((tr) => {
    const color = tr.delay > 30 ? '#FF4D6D' : tr.delay > 5 ? '#F59E0B' : '#10B981';
    const marker = L.circleMarker([tr.lat, tr.lng], {
      radius: 7,
      color: '#ffffff',
      weight: 1.5,
      fillColor: color,
      fillOpacity: 0.95,
    }).bindTooltip(`${tr.trainNo} · ${tr.name}`);

    marker.on('click', () => {
      const dateVal = rootDoc.getElementById('radar-date-input')?.value || getLocalTodayISO();
      selectAndLoadTrain(tr.trainNo, dateVal, rootDoc);
    });
    marker.addTo(corridorLayer);
  });
}

function switchTileLayer(layerKey) {
  const L = typeof window !== 'undefined' ? window.L : null;
  if (!L || !map || !TILE_LAYERS[layerKey]) return;
  activeLayerKey = layerKey;
  if (tileLayer) map.removeLayer(tileLayer);
  tileLayer = L.tileLayer(TILE_LAYERS[layerKey].url, {
    attribution: TILE_LAYERS[layerKey].attr,
    maxZoom: 18,
  }).addTo(map);
}

function renderTelemetryCard(data, rootDoc = document) {
  const card = rootDoc.getElementById('radar-telemetry-card');
  if (!card || !data) return;

  const live = data.live ?? {};
  const delay = Number(live.delayMinutes ?? 0);
  const statusLabel = live.statusMessage || (delay > 0 ? `Delayed ${delay}m` : 'On Time');

  card.style.display = '';
  card.innerHTML = `
    <div class="telemetry-title">Train ${escapeHtml(data.trainNo)}</div>
    <div class="telemetry-meta">
      <span>Station: <strong class="mono">${escapeHtml(live.currentStation || 'In Transit')}</strong></span>
      <span>Status: <strong class="mono">${escapeHtml(statusLabel)}</strong></span>
      <span>Date: <strong class="mono">${escapeHtml(data.date || getLocalTodayISO())}</strong></span>
    </div>
    <div class="telemetry-actions">
      <button type="button" class="telemetry-link" id="card-open-3d">3D Chase View</button>
      <a class="telemetry-link" href="/?train=${encodeURIComponent(data.trainNo)}&date=${encodeURIComponent(data.date || getLocalTodayISO())}">
        Open Coach &amp; Seat Chart
      </a>
    </div>
  `;

  card.querySelector('#card-open-3d')?.addEventListener('click', () => {
    toggle3DMode(true, rootDoc);
  });
}

function plotSelectedTrain(data) {
  const L = typeof window !== 'undefined' ? window.L : null;
  if (!L || !map || !data) return;

  if (routeLayer) map.removeLayer(routeLayer);
  if (selectedMarker) map.removeLayer(selectedMarker);

  if (data.geojson) {
    routeLayer = L.geoJSON(data.geojson, {
      style: { color: '#00E5FF', weight: 3.5, opacity: 0.9 },
    }).addTo(map);
    try {
      map.fitBounds(routeLayer.getBounds(), { padding: [45, 45] });
    } catch {
      // ignore empty bounds
    }
  }

  const lat = data.live?.lat;
  const lng = data.live?.lng;
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    selectedMarker = L.circleMarker([lat, lng], {
      radius: 10,
      color: '#ffffff',
      weight: 2.5,
      fillColor: '#00E5FF',
      fillOpacity: 1,
    })
      .bindPopup(`<strong>Train ${escapeHtml(data.trainNo)}</strong><br/>${escapeHtml(data.live?.currentStation || '')}`)
      .addTo(map)
      .openPopup();
    map.setView([lat, lng], 10);
  }
}

export async function selectAndLoadTrain(trainNo, date, rootDoc = document) {
  const cleanTrain = String(trainNo || '').trim();
  if (!/^\d{5}$/.test(cleanTrain)) return;

  const cleanDate = date || getLocalTodayISO();
  const searchInput = rootDoc.getElementById('radar-search-input');
  if (searchInput) searchInput.value = cleanTrain;

  if (typeof window !== 'undefined' && window.history?.replaceState) {
    const nextUrl = `${window.location.pathname}?train=${encodeURIComponent(cleanTrain)}&date=${encodeURIComponent(cleanDate)}`;
    window.history.replaceState(null, '', nextUrl);
  }

  try {
    const res = await fetch(
      `/api/radar?train=${encodeURIComponent(cleanTrain)}&date=${encodeURIComponent(cleanDate)}`
    );
    const payload = await res.json();
    currentRadar = payload;
    renderTelemetryCard(payload, rootDoc);
    plotSelectedTrain(payload);
  } catch {
    // keep current state safely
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
  if (!stageEl || typeof window === 'undefined') return;

  let THREE;
  try {
    THREE = await import(/* @vite-ignore */ THREE_CDN_URL);
  } catch {
    stageEl.innerHTML = `<div style="display:flex;height:100%;align-items:center;justify-content:center;color:#94a3b8;">3D Chase View requires WebGL &amp; Three.js CDN.</div>`;
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch {
    stageEl.innerHTML = `<div style="display:flex;height:100%;align-items:center;justify-content:center;color:#94a3b8;">WebGL unavailable in this browser.</div>`;
    return;
  }

  const w = stageEl.clientWidth || window.innerWidth || 1280;
  const h = stageEl.clientHeight || window.innerHeight || 720;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  stageEl.innerHTML = '';
  stageEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1f3a);
  scene.fog = new THREE.FogExp2(0x0b1f3a, 0.012);

  const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 300);

  const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 1.1);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xfde68a, 1.2);
  dir.position.set(15, 30, 10);
  scene.add(dir);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(300, 300),
    new THREE.MeshLambertMaterial({ color: 0x16302b })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.1;
  scene.add(ground);

  // Track rails + OHE poles
  const railGeo = new THREE.BoxGeometry(0.12, 0.12, 260);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8 });
  const leftRail = new THREE.Mesh(railGeo, railMat);
  leftRail.position.set(-0.85, 0.06, 0);
  const rightRail = new THREE.Mesh(railGeo, railMat);
  rightRail.position.set(0.85, 0.06, 0);
  scene.add(leftRail, rightRail);

  const sleepers = [];
  const sleeperGeo = new THREE.BoxGeometry(2.6, 0.08, 0.35);
  const sleeperMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
  for (let z = -120; z <= 120; z += 2.5) {
    const sl = new THREE.Mesh(sleeperGeo, sleeperMat);
    sl.position.set(0, 0.02, z);
    scene.add(sl);
    sleepers.push(sl);
  }

  // Locomotive + LHB Coaches
  const trainGroup = new THREE.Group();
  const loco = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.3, 8),
    new THREE.MeshStandardMaterial({ color: 0xdc2626 })
  );
  loco.position.set(0, 1.35, -14);
  trainGroup.add(loco);

  for (let i = 0; i < 6; i += 1) {
    const coach = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 2.2, 9.5),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xb91c1c : 0xe2e8f0 })
    );
    coach.position.set(0, 1.3, -4 + i * 10.2);
    trainGroup.add(coach);
  }
  scene.add(trainGroup);

  let animId = 0;
  let freeAngle = 0.6;

  function onResize() {
    const nw = stageEl.clientWidth || window.innerWidth || 1280;
    const nh = stageEl.clientHeight || window.innerHeight || 720;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
  }
  window.addEventListener('resize', onResize);

  function animate() {
    animId = window.requestAnimationFrame(animate);
    for (const sl of sleepers) {
      sl.position.z += 0.45;
      if (sl.position.z > 120) sl.position.z = -120;
    }

    if (cameraMode === 'chase') {
      camera.position.lerp(new THREE.Vector3(7, 6.5, 22), 0.08);
      camera.lookAt(0, 1.5, -10);
    } else if (cameraMode === 'front') {
      camera.position.lerp(new THREE.Vector3(0, 3.8, -28), 0.08);
      camera.lookAt(0, 1.5, 0);
    } else if (cameraMode === 'side') {
      camera.position.lerp(new THREE.Vector3(24, 5, 4), 0.08);
      camera.lookAt(0, 1.5, 4);
    } else {
      freeAngle += 0.005;
      camera.position.set(Math.sin(freeAngle) * 26, 9, Math.cos(freeAngle) * 26);
      camera.lookAt(0, 1.5, 0);
    }

    renderer.render(scene, camera);
  }
  animate();

  cleanup3D = () => {
    window.cancelAnimationFrame(animId);
    window.removeEventListener('resize', onResize);
    renderer.dispose();
  };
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
  const popover = rootDoc.getElementById('radar-popover');

  const queryStr = searchStr || (typeof window !== 'undefined' ? window.location.search : '');
  const params = new URLSearchParams(queryStr);
  const urlTrain = params.get('train') || params.get('trainNo') || '';
  const urlDate = params.get('date') || getLocalTodayISO();

  if (dateInput) dateInput.value = urlDate;

  initMap(rootDoc);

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

  rootDoc.getElementById('dock-3d')?.addEventListener('click', () => {
    toggle3DMode(!is3DActive, rootDoc);
  });

  rootDoc.getElementById('dock-layers')?.addEventListener('click', () => {
    if (!popover) return;
    const open = popover.style.display === 'block' && popover.dataset.kind === 'layers';
    if (open) {
      popover.style.display = 'none';
      return;
    }
    popover.dataset.kind = 'layers';
    popover.style.display = 'block';
    popover.innerHTML = Object.entries(TILE_LAYERS)
      .map(
        ([k, v]) =>
          `<button type="button" class="popover-option" data-layer-pick="${k}">${escapeHtml(v.label)}</button>`
      )
      .join('');
    popover.querySelectorAll('[data-layer-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        switchTileLayer(b.getAttribute('data-layer-pick'));
        popover.style.display = 'none';
      });
    });
  });

  rootDoc.getElementById('dock-legend')?.addEventListener('click', () => {
    if (!popover) return;
    const open = popover.style.display === 'block' && popover.dataset.kind === 'legend';
    if (open) {
      popover.style.display = 'none';
      return;
    }
    popover.dataset.kind = 'legend';
    popover.style.display = 'block';
    popover.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:0.4rem;">
        <div><span style="color:#10B981;">&#9679;</span> On Time (&le; 5m)</div>
        <div><span style="color:#F59E0B;">&#9679;</span> Minor Delay (6–30m)</div>
        <div><span style="color:#FF4D6D;">&#9679;</span> Heavy Delay (&gt; 30m)</div>
        <div><span style="color:#00E5FF;">&#9679;</span> Selected Train</div>
      </div>
    `;
  });

  rootDoc.getElementById('dock-focus')?.addEventListener('click', () => {
    if (currentRadar?.live?.lat && currentRadar?.live?.lng && map) {
      map.setView([currentRadar.live.lat, currentRadar.live.lng], 11);
    } else if (map) {
      map.setView([25.595, 85.12], 11);
    }
  });

  rootDoc.getElementById('dock-refresh')?.addEventListener('click', () => {
    if (currentRadar?.trainNo) {
      selectAndLoadTrain(currentRadar.trainNo, dateInput?.value, rootDoc);
    }
  });

  rootDoc.getElementById('dock-zoom-in')?.addEventListener('click', () => map?.zoomIn?.());
  rootDoc.getElementById('dock-zoom-out')?.addEventListener('click', () => map?.zoomOut?.());

  rootDoc.querySelectorAll('[data-cam-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cameraMode = btn.getAttribute('data-cam-mode') || 'chase';
      rootDoc.querySelectorAll('[data-cam-mode]').forEach((b) =>
        b.classList.toggle('cam-btn--active', b === btn)
      );
    });
  });
}

if (typeof document !== 'undefined' && document.getElementById('railradar-root')) {
  bootstrapRailRadarPage(document);
}
