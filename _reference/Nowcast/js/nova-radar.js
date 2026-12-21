/**
 * js/nova-radar.js
 * IMD NOVA Thunderstorm and Rain Tracking Engine for SWFC Patna
 * Directly interfaces with https://nova.imd.gov.in/ authenticated backend.
 * Renders Patna DWR Reflectivity Raster, pySTEPS Rainfall Nowcast Cells (mm/h badges),
 * TITAN Storm Objects, and NOVA Range Rings (50-250 km + MAX 250 km).
 */

(function (window, document) {
  'use strict';

  // Station Coordinates
  const PATNA_STATION = {
    name: 'PATNA-RADAR',
    code: 'VEPT',
    lat: 25.5941,
    lon: 85.1376,
    maxRadiusMeters: 249750
  };

  // State
  const state = {
    active: false,
    loading: false,
    liveData: null,
    leadMinute: 0, // 0 (observed), 15, 30, 45, 60
    layers: {
      rings: true,
      raster: true,
      rainfall: true,
      titan: true,
      lightning: false
    },
    opacity: 0.80,
    leafletLayers: {
      ringsGroup: null,
      rasterLayer: null,
      rainfallGroup: null,
      titanGroup: null
    },
    autoRefreshTimer: null
  };

  function getMap() {
    return typeof window.map !== 'undefined' && window.map ? window.map : null;
  }

  function notify(msg) {
    if (typeof window.showToast === 'function') {
      window.showToast(msg);
    } else {
      console.log('[NOVA Radar]', msg);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Data Fetching from Backend Proxy
  // ═══════════════════════════════════════════════════════════════════════

  async function fetchNovaData(force = false) {
    state.loading = true;
    updatePanelStatus('Fetching live IMD NOVA tracking data...');

    try {
      const url = `api/get_nova_radar.php?action=patna_live${force ? '&nocache=1' : ''}`;
      const res = await fetch(url);
      const data = await res.json();

      if (!data || !data.ok) {
        throw new Error(data.error || 'Failed to fetch NOVA radar data');
      }

      state.liveData = data;
      state.loading = false;
      renderAll();
      updatePanelStatus(`Live scan: ${formatScanTime(data.scan?.scan_time || data.server_time)}`);
      notify('📡 IMD NOVA: Live Patna Radar & Thunderstorm tracking loaded');
    } catch (err) {
      console.error('[NOVA Radar] Error:', err);
      state.loading = false;
      updatePanelStatus('⚠️ Could not connect to IMD NOVA server');
      notify('⚠️ IMD NOVA data load failed. Retrying...');
    }
  }

  function formatScanTime(ts) {
    if (!ts) return 'Latest';
    try {
      const d = new Date(ts);
      return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) + ' IST';
    } catch (e) {
      return ts;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Rendering Engine on Leaflet Map
  // ═══════════════════════════════════════════════════════════════════════

  function renderAll() {
    const map = getMap();
    if (!map || !state.active || !state.liveData) return;

    renderRangeRings();
    renderReflectivityRaster();
    renderRainfallCells();
    renderTitanTracks();
  }

  function clearAll() {
    const map = getMap();
    if (!map) return;

    Object.keys(state.leafletLayers).forEach(key => {
      if (state.leafletLayers[key]) {
        try {
          map.removeLayer(state.leafletLayers[key]);
        } catch (e) {}
        state.leafletLayers[key] = null;
      }
    });
  }

  // 1. Range Rings (50, 100, 150, 200, 250 km + MAX 250 km red perimeter)
  function renderRangeRings() {
    const map = getMap();
    if (!map) return;

    if (state.leafletLayers.ringsGroup) {
      map.removeLayer(state.leafletLayers.ringsGroup);
      state.leafletLayers.ringsGroup = null;
    }

    if (!state.layers.rings) return;

    const group = L.layerGroup();
    const center = [PATNA_STATION.lat, PATNA_STATION.lon];

    // Station Center Pin
    const stationIcon = L.divIcon({
      className: 'nova-station-pin',
      html: `
        <div class="nova-pin-box">
          <span class="nova-pin-dot"></span>
          <span class="nova-pin-text">PATNA</span>
        </div>
      `,
      iconSize: [60, 24],
      iconAnchor: [30, 12]
    });
    group.addLayer(L.marker(center, { icon: stationIcon, zIndexOffset: 1200 }));

    // Cyan Concentric Rings (50, 100, 150, 200 km)
    const ringDistances = [50, 100, 150, 200];
    ringDistances.forEach(km => {
      const circle = L.circle(center, {
        radius: km * 1000,
        color: '#38bdf8',
        weight: 1.2,
        dashArray: '3, 4',
        fill: false,
        opacity: 0.65,
        interactive: false
      });
      group.addLayer(circle);

      // Distance tag marker to the North
      const labelLat = center[0] + (km / 111.0);
      const labelMarker = L.marker([labelLat, center[1]], {
        icon: L.divIcon({
          className: 'nova-ring-km-tag',
          html: `<span>${km} km</span>`,
          iconSize: [46, 16],
          iconAnchor: [23, 8]
        }),
        interactive: false
      });
      group.addLayer(labelMarker);
    });

    // Outer Red Dashed Circle: MAX 250 km (as in NOVA tracking screenshot)
    const maxCircle = L.circle(center, {
      radius: PATNA_STATION.maxRadiusMeters,
      color: '#ef4444',
      weight: 1.6,
      dashArray: '6, 6',
      fill: false,
      opacity: 0.85,
      interactive: false
    });
    group.addLayer(maxCircle);

    // Red Perimeter Label "MAX 250 km" at the top
    const maxLabelLat = center[0] + (249.75 / 111.0);
    const maxLabelMarker = L.marker([maxLabelLat, center[1]], {
      icon: L.divIcon({
        className: 'nova-ring-max-tag',
        html: `<span>MAX 250 km</span>`,
        iconSize: [86, 18],
        iconAnchor: [43, 9]
      }),
      interactive: false
    });
    group.addLayer(maxLabelMarker);

    group.addTo(map);
    state.leafletLayers.ringsGroup = group;
  }

  // 2. Reflectivity Raster (Transparent discrete gates from Py-ART volume)
  function renderReflectivityRaster() {
    const map = getMap();
    if (!map) return;

    if (state.leafletLayers.rasterLayer) {
      map.removeLayer(state.leafletLayers.rasterLayer);
      state.leafletLayers.rasterLayer = null;
    }

    if (!state.layers.raster || !state.liveData?.raster?.image) return;

    const bounds = state.liveData.raster.bounds;
    state.leafletLayers.rasterLayer = L.imageOverlay(state.liveData.raster.image, bounds, {
      opacity: state.opacity,
      zIndex: 420,
      interactive: false,
      className: 'nova-radar-raster'
    }).addTo(map);
  }

  // 3. pySTEPS Rainfall Nowcast (Rain cells, mm/h badges, polygons & forecast tracks)
  function renderRainfallCells() {
    const map = getMap();
    if (!map) return;

    if (state.leafletLayers.rainfallGroup) {
      map.removeLayer(state.leafletLayers.rainfallGroup);
      state.leafletLayers.rainfallGroup = null;
    }

    if (!state.layers.rainfall || !state.liveData?.nowcast) return;

    const group = L.layerGroup();
    const cells = state.liveData.nowcast.cells || [];
    const lead = state.leadMinute;

    cells.forEach(cell => {
      let lat = cell.centroid_lat;
      let lon = cell.centroid_lon;
      let rate = cell.observed_max_rate_mm_h || cell.observed_mean_rate_mm_h || 0;

      // If user selected a forecast lead time (e.g. +15m, +30m, etc.)
      if (lead > 0 && Array.isArray(cell.forecasts)) {
        const fc = cell.forecasts.find(f => f.lead_minutes === lead);
        if (fc) {
          lat = fc.centroid_lat;
          lon = fc.centroid_lon;
          rate = fc.expected_max_rate_mm_h || fc.expected_mean_rate_mm_h || rate;
        }
      }

      // Draw cell polygon boundary if available and at lead 0
      if (lead === 0 && Array.isArray(cell.polygon_latlon) && cell.polygon_latlon.length > 2) {
        const poly = L.polygon(cell.polygon_latlon, {
          color: '#5b1235', // Deep wine outline as in IMD NOVA
          weight: 1.5,
          fillColor: getRainfallColor(rate),
          fillOpacity: 0.35,
          dashArray: '2, 3'
        });
        poly.bindPopup(`
          <div class="nova-popup">
            <div class="nova-pop-title">🌧️ Rainfall Cell <b>${cell.cell_id}</b></div>
            <div class="nova-pop-row"><b>Observed Rate:</b> ${Number(cell.observed_max_rate_mm_h || 0).toFixed(1)} mm/h</div>
            <div class="nova-pop-row"><b>Mean Rate:</b> ${Number(cell.observed_mean_rate_mm_h || 0).toFixed(1)} mm/h</div>
            <div class="nova-pop-row"><b>Motion:</b> ${Number(cell.speed_kmh || 0).toFixed(1)} km/h @ ${Number(cell.direction_deg || 0).toFixed(0)}°</div>
            <div class="nova-pop-row"><b>Quality:</b> ${cell.motion_quality || 'Reliable'}</div>
          </div>
        `);
        group.addLayer(poly);
      }

      // Draw forecast propagation vector line
      if (Array.isArray(cell.forecasts) && cell.forecasts.length > 0) {
        const pathCoords = [[cell.centroid_lat, cell.centroid_lon]];
        cell.forecasts.forEach(f => {
          pathCoords.push([f.centroid_lat, f.centroid_lon]);
        });
        const vectorLine = L.polyline(pathCoords, {
          color: '#0284c7',
          weight: 2,
          dashArray: '4, 4',
          opacity: 0.8
        });
        group.addLayer(vectorLine);
      }

      // Centroid Rain Rate Badge (exact style like NOVA screenshot: e.g. "0.2 mm/h", "0.4 mm/h")
      const badgeIcon = L.divIcon({
        className: 'nova-rain-badge-marker',
        html: `
          <div class="nova-rain-badge" style="border-color:${getRainfallColor(rate)}">
            <span class="nova-rb-rate">${Number(rate).toFixed(1)} mm/h</span>
          </div>
        `,
        iconSize: [68, 22],
        iconAnchor: [34, 11]
      });

      const marker = L.marker([lat, lon], { icon: badgeIcon, zIndexOffset: 1000 });
      marker.bindPopup(`
        <div class="nova-popup">
          <div class="nova-pop-title">🌧️ IMD pySTEPS Rain Core — ${cell.cell_id}</div>
          <div class="nova-pop-row"><b>Peak Intensity:</b> ${Number(rate).toFixed(1)} mm/h (${classifyRainRate(rate)})</div>
          <div class="nova-pop-row"><b>Speed:</b> ${Number(cell.speed_kmh || 0).toFixed(1)} km/h</div>
          <div class="nova-pop-row"><b>Direction:</b> ${Number(cell.direction_deg || 0).toFixed(0)}° (${compassDir(cell.direction_deg)})</div>
        </div>
      `);
      group.addLayer(marker);
    });

    group.addTo(map);
    state.leafletLayers.rainfallGroup = group;
  }

  // 4. TITAN Storm Objects (Dixon-Wiener thunderstorm cells & vectors)
  function renderTitanTracks() {
    const map = getMap();
    if (!map) return;

    if (state.leafletLayers.titanGroup) {
      map.removeLayer(state.leafletLayers.titanGroup);
      state.leafletLayers.titanGroup = null;
    }

    if (!state.layers.titan || !state.liveData?.titan?.tracks) return;

    const group = L.layerGroup();
    const tracks = state.liveData.titan.tracks || [];

    tracks.forEach(trk => {
      const lat = trk.latest_centroid_lat || trk.centroid_lat;
      const lon = trk.latest_centroid_lon || trk.centroid_lon;
      if (!lat || !lon) return;

      const titanIcon = L.divIcon({
        className: 'nova-titan-pin',
        html: `
          <div class="nova-titan-marker">
            <i class="fas fa-bolt"></i>
            <span>${trk.track_id}</span>
          </div>
        `,
        iconSize: [50, 20],
        iconAnchor: [25, 10]
      });

      const marker = L.marker([lat, lon], { icon: titanIcon });
      marker.bindPopup(`
        <div class="nova-popup">
          <div class="nova-pop-title">⚡ TITAN Thunderstorm Track ${trk.track_id}</div>
          <div class="nova-pop-row"><b>Status:</b> ${trk.status || 'Active'}</div>
          <div class="nova-pop-row"><b>Cell Count:</b> ${trk.metadata?.cell_count || 1}</div>
          <div class="nova-pop-row"><b>First Scan:</b> ${formatScanTime(trk.first_scan_time)}</div>
          <div class="nova-pop-row"><b>Latest Scan:</b> ${formatScanTime(trk.latest_scan_time)}</div>
        </div>
      `);
      group.addLayer(marker);
    });

    group.addTo(map);
    state.leafletLayers.titanGroup = group;
  }

  // Helper colors as per IMD NOVA legend
  function getRainfallColor(rate) {
    if (rate >= 50) return '#b00020'; // Extreme
    if (rate >= 25) return '#ff7a00'; // Very heavy
    if (rate >= 10) return '#ffd43b'; // Heavy
    if (rate >= 2.5) return '#20b86b'; // Moderate
    if (rate >= 0.5) return '#3db7ff'; // Light
    return '#55c7e8'; // Drizzle
  }

  function classifyRainRate(rate) {
    if (rate >= 50) return 'Extreme (>50 mm/h)';
    if (rate >= 25) return 'Very Heavy (25–50 mm/h)';
    if (rate >= 10) return 'Heavy (10–25 mm/h)';
    if (rate >= 2.5) return 'Moderate (2.5–10 mm/h)';
    if (rate >= 0.5) return 'Light (0.5–2.5 mm/h)';
    return 'Drizzle (0.1–0.5 mm/h)';
  }

  function compassDir(deg) {
    if (deg == null) return 'N/A';
    const val = Math.floor((deg / 22.5) + 0.5);
    const arr = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
    return arr[(val % 16)];
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Control Panel & Floating Dock (Matching IMD NOVA Tracking Sidebar)
  // ═══════════════════════════════════════════════════════════════════════

  function createNovaControlPanel() {
    let panel = document.getElementById('novaControlPanel');
    if (panel) return panel;

    panel = document.createElement('div');
    panel.id = 'novaControlPanel';
    panel.className = 'nova-dock-panel';

    panel.innerHTML = `
      <div class="nova-dock-header">
        <div class="nova-dock-title">
          <i class="fas fa-satellite-dish" style="color:#38bdf8;"></i>
          <span>IMD NOVA — Patna Radar</span>
        </div>
        <div class="nova-dock-actions">
          <button class="nova-dock-btn" onclick="NOVATracking.refresh()" title="Fetch Latest IMD Scan">
            <i class="fas fa-sync-alt"></i>
          </button>
          <button class="nova-dock-btn nova-dock-close" onclick="NOVATracking.toggle(false)" title="Close NOVA Radar">
            <i class="fas fa-times"></i>
          </button>
        </div>
      </div>

      <div class="nova-dock-body">
        <div class="nova-status-pill" id="novaStatusPill">
          <span class="nova-pulse"></span>
          <span id="novaStatusText">Connecting to IMD NOVA...</span>
        </div>

        <!-- Basemap Mode Selector -->
        <div class="nova-section-title">EXCLUSIVE BASEMAP</div>
        <div class="nova-basemap-row">
          <button class="nova-bm-btn active" data-bm="clean-white" onclick="NOVATracking.setBasemap('clean-white')">Clean White</button>
          <button class="nova-bm-btn" data-bm="dark" onclick="NOVATracking.setBasemap('dark')">Dark</button>
          <button class="nova-bm-btn" data-bm="terrain" onclick="NOVATracking.setBasemap('terrain')">Terrain</button>
          <button class="nova-bm-btn" data-bm="satellite" onclick="NOVATracking.setBasemap('satellite')">Satellite</button>
        </div>

        <!-- Layer Toggles -->
        <div class="nova-section-title" style="margin-top:10px;">MAP LAYERS (LOAD ONLY WHAT YOU NEED)</div>
        <div class="nova-layer-toggles">
          <label class="nova-toggle-item">
            <span class="nova-ti-left"><i class="fas fa-cloud-showers-heavy" style="color:#38bdf8;"></i> <b>Rainfall</b> (Estimate & mm/h)</span>
            <input type="checkbox" id="chkNovaRainfall" checked onchange="NOVATracking.toggleLayer('rainfall', this.checked)">
          </label>
          <label class="nova-toggle-item">
            <span class="nova-ti-left"><i class="fas fa-satellite-dish" style="color:#0284c7;"></i> <b>Radar Reflectivity</b> (Raster)</span>
            <input type="checkbox" id="chkNovaRaster" checked onchange="NOVATracking.toggleLayer('raster', this.checked)">
          </label>
          <label class="nova-toggle-item">
            <span class="nova-ti-left"><i class="fas fa-bolt" style="color:#eab308;"></i> <b>TITAN</b> (Storm Objects)</span>
            <input type="checkbox" id="chkNovaTitan" checked onchange="NOVATracking.toggleLayer('titan', this.checked)">
          </label>
          <label class="nova-toggle-item">
            <span class="nova-ti-left"><i class="fas fa-bullseye" style="color:#ef4444;"></i> <b>Radar Coverage</b> (50–250 km)</span>
            <input type="checkbox" id="chkNovaRings" checked onchange="NOVATracking.toggleLayer('rings', this.checked)">
          </label>
        </div>

        <!-- Forecast Lead Time Slider -->
        <div class="nova-section-title" style="margin-top:10px;">PYSTEPS NOWCAST TIMELINE</div>
        <div class="nova-timeline-box">
          <div class="nova-tl-header">
            <span>Observed (Now)</span>
            <span id="novaLeadLabel" style="color:#38bdf8;font-weight:700;">+0 min (Observed)</span>
            <span>+60 min</span>
          </div>
          <input type="range" class="nova-slider" id="novaLeadSlider" min="0" max="60" step="15" value="0" oninput="NOVATracking.setLeadTime(this.value)">
        </div>

        <!-- Opacity Slider -->
        <div class="nova-opacity-row">
          <span>Layer Opacity:</span>
          <input type="range" class="nova-slider" min="0" max="100" value="80" oninput="NOVATracking.setOpacity(this.value)">
        </div>

        <!-- Rain Rate Color Legend -->
        <div class="nova-legend-wrap">
          <div class="nova-leg-title">RAINFALL RATE (MM/H)</div>
          <div class="nova-leg-gradient"></div>
          <div class="nova-leg-labels">
            <span>0.1 (Drizzle)</span>
            <span>2.5 (Mod)</span>
            <span>10 (Heavy)</span>
            <span>25 (Very)</span>
            <span>50+ mm/h</span>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(panel);
    return panel;
  }

  function updatePanelStatus(text) {
    const el = document.getElementById('novaStatusText');
    if (el) el.textContent = text;
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Public Interface Methods
  // ═══════════════════════════════════════════════════════════════════════

  function activate() {
    state.active = true;
    const panel = createNovaControlPanel();
    panel.classList.add('open');

    // Pan map to Patna radar vicinity
    const map = getMap();
    if (map) {
      map.setView([PATNA_STATION.lat, PATNA_STATION.lon], 8, { animate: true });
    }

    // Set Clean White map theme for authentic NOVA look
    setBasemap('clean-white');

    fetchNovaData();

    // Start 3-minute auto refresh
    if (state.autoRefreshTimer) clearInterval(state.autoRefreshTimer);
    state.autoRefreshTimer = setInterval(() => {
      if (state.active) fetchNovaData();
    }, 180000);

    updateGlobalUI(true);
  }

  function deactivate() {
    state.active = false;
    clearAll();
    const panel = document.getElementById('novaControlPanel');
    if (panel) panel.classList.remove('open');
    if (state.autoRefreshTimer) {
      clearInterval(state.autoRefreshTimer);
      state.autoRefreshTimer = null;
    }
    updateGlobalUI(false);
    notify('📡 IMD NOVA Radar Overlay Deactivated');
  }

  function toggle(force) {
    const shouldActivate = (typeof force === 'boolean') ? force : !state.active;
    if (shouldActivate) activate();
    else deactivate();
  }

  function toggleLayer(layerKey, checked) {
    state.layers[layerKey] = checked;
    renderAll();
  }

  function setLeadTime(min) {
    state.leadMinute = parseInt(min, 10) || 0;
    const lbl = document.getElementById('novaLeadLabel');
    if (lbl) {
      lbl.textContent = state.leadMinute === 0 ? '+0 min (Observed)' : `+${state.leadMinute} min (pySTEPS Forecast)`;
    }
    renderRainfallCells();
  }

  function setOpacity(val) {
    state.opacity = Math.max(0, Math.min(1, parseFloat(val) / 100));
    if (state.leafletLayers.rasterLayer) {
      state.leafletLayers.rasterLayer.setOpacity(state.opacity);
    }
  }

  function setBasemap(theme) {
    document.querySelectorAll('.nova-bm-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-bm') === theme);
    });

    const mapEl = document.getElementById('map');
    if (theme === 'clean-white') {
      if (mapEl) mapEl.style.filter = 'contrast(1.05) brightness(1.02)';
      // Switch base layer to clean white/positron if function exists
      if (typeof window.switchBaseLayer === 'function') {
        window.switchBaseLayer('positron');
      }
    } else if (theme === 'dark') {
      if (typeof window.switchBaseLayer === 'function') {
        window.switchBaseLayer('dark');
      }
    } else if (theme === 'terrain') {
      if (typeof window.switchBaseLayer === 'function') {
        window.switchBaseLayer('terrain');
      }
    } else if (theme === 'satellite') {
      if (typeof window.switchBaseLayer === 'function') {
        window.switchBaseLayer('satellite');
      }
    }
  }

  function updateGlobalUI(isActive) {
    const radarBtns = document.querySelectorAll('.quick-radar-btn');
    radarBtns.forEach(btn => {
      const textSpan = btn.querySelector('.btn-text');
      if (isActive) {
        btn.classList.add('active');
        if (textSpan) textSpan.textContent = 'Radar: NOVA Live';
        btn.setAttribute('title', '📡 IMD NOVA Patna Radar (Live pySTEPS & Reflectivity) — Active');
      }
    });

    const radarGroup = document.getElementById('radarBtnGroup');
    if (radarGroup) {
      if (isActive) radarGroup.classList.add('active');
    }
  }

  // Export
  window.NOVATracking = {
    state,
    activate,
    deactivate,
    toggle,
    toggleLayer,
    setLeadTime,
    setOpacity,
    setBasemap,
    refresh: () => fetchNovaData(true)
  };

})(window, document);
