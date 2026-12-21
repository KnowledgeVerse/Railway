/**
 * js/imd-radar.js
 * Met Centre Patna — Doppler Weather Radar (DWR) & Multi-Source Radar Studio
 * Handles IMD Patna Radar products, georeferenced Leaflet overlay, range rings,
 * auto-refresh, and dual-source switching (IMD Patna vs Others/RainViewer).
 */

(function (window, document) {
  'use strict';

  // Station metadata & radar calibration
  const PATNA_COORDS = [25.5941, 85.0877]; // Met Centre Patna / VEPT
  
  // Georeferenced bounding boxes: [SouthWest, NorthEast]
  const BOUNDS_250KM = [
    [23.342, 82.595], // SW [lat, lon]
    [27.846, 87.581]  // NE [lat, lon]
  ];

  const BOUNDS_150KM = [
    [24.243, 83.592],
    [26.945, 86.584]
  ];

  // Radar Products Definition
  const PRODUCTS = {
    MAXZ: {
      code: 'MAXZ',
      title: 'MAX (Z) — Maximum Reflectivity',
      shortTitle: 'MAX (Z)',
      desc: 'Composite dBZ showing storm cores, hail potential, and deep convection across Bihar.',
      rangeKm: 250,
      bounds: BOUNDS_250KM,
      isSpatial: true,
      isAnim: false,
      proxyUrl: 'api/get_imd_radar.php?product=MAXZ',
      directUrl: 'https://mausam.imd.gov.in/Radar/caz_ptn.gif',
      unit: 'dBZ',
      type: 'Reflectivity'
    },
    PPI: {
      code: 'PPI',
      title: 'PPI (Z) — Close Range (150 km)',
      shortTitle: 'PPI 150km',
      desc: 'High-resolution reflectivity focused on Patna and adjoining central districts.',
      rangeKm: 150,
      bounds: BOUNDS_150KM,
      isSpatial: true,
      isAnim: false,
      proxyUrl: 'api/get_imd_radar.php?product=PPI',
      directUrl: 'https://mausam.imd.gov.in/Radar/ppi_ptn.gif',
      unit: 'dBZ',
      type: 'Reflectivity'
    },
    SRI: {
      code: 'SRI',
      title: 'SRI — Surface Rainfall Intensity',
      shortTitle: 'Rain Rate (SRI)',
      desc: 'Calibrated surface rain rate (mm/hr) instantaneous observation.',
      rangeKm: 250,
      bounds: BOUNDS_250KM,
      isSpatial: true,
      isAnim: false,
      proxyUrl: 'api/get_imd_radar.php?product=SRI',
      directUrl: 'https://mausam.imd.gov.in/Radar/sri_ptn.gif',
      unit: 'mm/h',
      type: 'Rainfall Rate'
    },
    PPZ: {
      code: 'PPZ',
      title: 'PPI (Z) — Standard Range Surveillance (250/500 km)',
      shortTitle: 'Surveillance (PPZ)',
      desc: 'Wide-area surveillance scan of cloud and precipitation systems.',
      rangeKm: 250,
      bounds: BOUNDS_250KM,
      isSpatial: true,
      isAnim: false,
      proxyUrl: 'api/get_imd_radar.php?product=PPZ',
      directUrl: 'https://mausam.imd.gov.in/Radar/ppz_ptn.gif',
      unit: 'dBZ',
      type: 'Reflectivity'
    },
    PAC: {
      code: 'PAC',
      title: 'PAC — Precipitation Accumulation',
      shortTitle: 'Accumulation (PAC)',
      desc: 'Accumulated rainfall depth (mm) over radar scanning cycle.',
      rangeKm: 250,
      bounds: BOUNDS_250KM,
      isSpatial: true,
      isAnim: false,
      proxyUrl: 'api/get_imd_radar.php?product=PAC',
      directUrl: 'https://mausam.imd.gov.in/Radar/pac_ptn.gif',
      unit: 'mm',
      type: 'Accumulation'
    },
    PPV: {
      code: 'PPV',
      title: 'PPI (V) — Radial Velocity (Doppler Wind)',
      shortTitle: 'Velocity (PPV)',
      desc: 'Doppler wind motion towards/away from radar. Detects wind shear & gusts.',
      rangeKm: 250,
      bounds: BOUNDS_250KM,
      isSpatial: true,
      isAnim: false,
      proxyUrl: 'api/get_imd_radar.php?product=PPV',
      directUrl: 'https://mausam.imd.gov.in/Radar/ppv_ptn.gif',
      unit: 'm/s',
      type: 'Doppler Velocity'
    },
    VVP2: {
      code: 'VVP2',
      title: 'VVP-2 — Volume Velocity Processing (Vertical Wind Profile)',
      shortTitle: 'Wind Profile (VVP-2)',
      desc: 'Vertical profile showing wind speed and direction with altitude above Patna.',
      rangeKm: 0,
      bounds: null,
      isSpatial: false,
      isAnim: false,
      proxyUrl: 'api/get_imd_radar.php?product=VVP2',
      directUrl: 'https://mausam.imd.gov.in/Radar/vp2_ptn.gif',
      unit: 'knots/km',
      type: 'Profile Graph'
    },
    ANIM_MAXZ: {
      code: 'ANIM_MAXZ',
      title: '3-Hour Loop — MAX (Z) Dynamic Animation',
      shortTitle: '3-Hr Loop MAX(Z)',
      desc: 'Dynamic 3-hour animation loop showing thunderstorm evolution and propagation.',
      rangeKm: 250,
      bounds: BOUNDS_250KM,
      isSpatial: true,
      isAnim: true,
      proxyUrl: 'api/get_imd_radar.php?product=ANIM_MAXZ',
      directUrl: 'https://mausam.imd.gov.in/Radar/animation/Converted/PTN_MAXZ.gif',
      unit: 'dBZ Loop',
      type: 'Dynamic Loop'
    },
    ANIM_SRI: {
      code: 'ANIM_SRI',
      title: '3-Hour Loop — SRI Rain Intensity Dynamic Animation',
      shortTitle: '3-Hr Loop SRI',
      desc: 'Dynamic 3-hour animation loop showing rainfall intensity progression across Bihar.',
      rangeKm: 250,
      bounds: BOUNDS_250KM,
      isSpatial: true,
      isAnim: true,
      proxyUrl: 'api/get_imd_radar.php?product=ANIM_SRI',
      directUrl: 'https://mausam.imd.gov.in/Radar/animation/Converted/PTN_SRI.gif',
      unit: 'mm/h Loop',
      type: 'Dynamic Loop'
    }
  };

  // State Management
  const state = {
    source: 'imd',            // 'imd' (default) or 'others' (RainViewer)
    activeProduct: 'MAXZ',    // Current IMD product
    overlayEnabled: false,    // Is map overlay active?
    opacity: 0.70,            // Layer opacity (0 to 1)
    showRangeRings: true,     // Are distance rings shown?
    autoRefresh: true,        // Auto refresh every 5 min
    refreshIntervalMs: 300000,
    timerId: null,
    overlayLayer: null,
    rangeRingsLayer: null,
    centerMarker: null,
    studioModalOpen: false,
    lastUpdate: null
  };

  // Safe accessor to Leaflet map
  function getMap() {
    return typeof window.map !== 'undefined' && window.map ? window.map : null;
  }

  function notify(msg) {
    if (typeof window.showToast === 'function') {
      window.showToast(msg);
    } else {
      console.log('[IMDRadar]', msg);
    }
  }

  // Generate Image URL (prefer local caching proxy with fallback)
  function getProductUrl(prodCode) {
    const prod = PRODUCTS[prodCode] || PRODUCTS.MAXZ;
    const cacheBuster = `t=${Date.now()}`;
    return `${prod.proxyUrl}&${cacheBuster}`;
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Leaflet Map Overlay Logic
  // ═══════════════════════════════════════════════════════════════════════

  function renderOverlay() {
    // When IMD source is selected for map overlay, activate the live IMD NOVA tracking engine
    if (window.NOVATracking && typeof window.NOVATracking.activate === 'function') {
      window.NOVATracking.activate();
    }
    updateUI();
  }

  function removeOverlay() {
    // Deactivate IMD NOVA tracking overlay if active
    if (window.NOVATracking && typeof window.NOVATracking.deactivate === 'function') {
      window.NOVATracking.deactivate();
    }
    const map = getMap();
    if (state.overlayLayer && map) {
      try {
        map.removeLayer(state.overlayLayer);
      } catch (e) {}
      state.overlayLayer = null;
    }
    removeRangeRings();
    updateUI();
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Range Rings (50km, 100km, 150km, 200km, 250km)
  // ═══════════════════════════════════════════════════════════════════════

  function updateRangeRings() {
    const map = getMap();
    if (!map) return;

    removeRangeRings();

    if (!state.overlayEnabled || state.source !== 'imd' || !state.showRangeRings) {
      return;
    }

    state.rangeRingsLayer = L.layerGroup();

    // Patna radar center marker
    state.centerMarker = L.circleMarker(PATNA_COORDS, {
      radius: 6,
      fillColor: '#ef4444',
      color: '#ffffff',
      weight: 2,
      opacity: 1,
      fillOpacity: 0.9,
      zIndexOffset: 1000
    }).bindTooltip('📡 <b>IMD Met Centre Patna DWR</b><br>Lat: 25.594° N, Lon: 85.088° E', {
      permanent: false,
      direction: 'top',
      className: 'radar-station-tooltip'
    });
    state.rangeRingsLayer.addLayer(state.centerMarker);

    // Concentric range rings
    const rings = [
      { km: 50,  color: '#38bdf8', dash: '3, 4' },
      { km: 100, color: '#38bdf8', dash: '4, 5' },
      { km: 150, color: '#f59e0b', dash: '5, 5' },
      { km: 200, color: '#f97316', dash: '4, 6' },
      { km: 250, color: '#ef4444', dash: '6, 6' }
    ];

    rings.forEach(r => {
      const circle = L.circle(PATNA_COORDS, {
        radius: r.km * 1000,
        color: r.color,
        weight: 1.2,
        opacity: 0.7,
        fill: false,
        dashArray: r.dash,
        interactive: false
      });
      state.rangeRingsLayer.addLayer(circle);

      // Distance tag marker to the North
      const labelLat = PATNA_COORDS[0] + (r.km / 111.0);
      const labelMarker = L.marker([labelLat, PATNA_COORDS[1]], {
        icon: L.divIcon({
          className: 'radar-ring-label',
          html: `<span>${r.km} km</span>`,
          iconSize: [46, 16],
          iconAnchor: [23, 8]
        }),
        interactive: false
      });
      state.rangeRingsLayer.addLayer(labelMarker);
    });

    state.rangeRingsLayer.addTo(map);
  }

  function removeRangeRings() {
    const map = getMap();
    if (state.rangeRingsLayer && map) {
      try {
        map.removeLayer(state.rangeRingsLayer);
      } catch (e) {}
      state.rangeRingsLayer = null;
    }
    state.centerMarker = null;
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Source & Product Controllers
  // ═══════════════════════════════════════════════════════════════════════

  function setSource(src) {
    if (src !== 'imd' && src !== 'others') return;
    state.source = src;

    if (src === 'imd') {
      // Deactivate RainViewer if active
      if (typeof window.lcpToggle === 'function' && window._lcpActive && window._lcpActive['radar']) {
        window.lcpToggle('radar');
      }
      if (typeof window.toggleMapOverlay === 'function' && window.activeOverlayLayers && window.activeOverlayLayers['radarOverlay']) {
        window.toggleMapOverlay('radarOverlay', false);
      }
      if (state.overlayEnabled) {
        renderOverlay();
      }
      notify('🇮🇳 Switched to IMD Patna Doppler Weather Radar (Default)');
    } else {
      // Switched to 'others' (RainViewer)
      removeOverlay();
      if (state.overlayEnabled) {
        if (typeof window.lcpToggle === 'function') {
          if (!window._lcpActive || !window._lcpActive['radar']) {
            window.lcpToggle('radar');
          }
        }
      }
      notify('🌐 Switched to Others (RainViewer Global Mosaic)');
    }

    updateUI();
  }

  function setProduct(code) {
    if (!PRODUCTS[code]) return;
    state.activeProduct = code;
    state.source = 'imd';

    // Directly open in high-definition Radar Studio window (no map overlay)
    openStudio(code);
    updateUI();
  }

  function toggleOverlay(forceState) {
    const newState = (typeof forceState === 'boolean') ? forceState : !state.overlayEnabled;
    state.overlayEnabled = newState;

    if (state.source === 'imd') {
      if (newState) {
        renderOverlay();
        notify(`📡 IMD Patna Radar (${PRODUCTS[state.activeProduct].shortTitle}) Activated`);
      } else {
        removeOverlay();
        notify('📡 IMD Patna Radar Deactivated');
      }
    } else {
      // Others (RainViewer)
      if (typeof window.lcpToggle === 'function') {
        window.lcpToggle('radar');
      } else if (typeof window.toggleMapOverlay === 'function') {
        window.toggleMapOverlay('radarOverlay', newState);
      }
    }

    updateUI();
  }

  function setOpacity(val) {
    const num = parseFloat(val);
    if (isNaN(num)) return;
    state.opacity = Math.max(0, Math.min(1, num));
    if (state.overlayLayer) {
      state.overlayLayer.setOpacity(state.opacity);
    }
  }

  function toggleRangeRings(forceState) {
    state.showRangeRings = (typeof forceState === 'boolean') ? forceState : !state.showRangeRings;
    updateRangeRings();
    updateUI();
  }

  // Auto Refresh Cycle
  function startAutoRefresh() {
    if (state.timerId) clearInterval(state.timerId);
    state.timerId = setInterval(() => {
      if (state.overlayEnabled && state.source === 'imd') {
        renderOverlay();
        console.log('[IMDRadar] Auto-refreshed Patna radar at', new Date().toLocaleTimeString());
      }
    }, state.refreshIntervalMs);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Radar Studio / Inspector Modal Logic
  // ═══════════════════════════════════════════════════════════════════════

  function openStudio(initialProduct) {
    if (initialProduct && PRODUCTS[initialProduct]) {
      state.activeProduct = initialProduct;
    }

    let modal = document.getElementById('imdRadarStudioModal');
    if (!modal) {
      modal = createStudioModalElement();
      document.body.appendChild(modal);
    }

    updateStudioContent();
    modal.classList.add('open');
    state.studioModalOpen = true;
  }

  function closeStudio() {
    const modal = document.getElementById('imdRadarStudioModal');
    if (modal) {
      modal.classList.remove('open');
    }
    state.studioModalOpen = false;
  }

  function createStudioModalElement() {
    const el = document.createElement('div');
    el.id = 'imdRadarStudioModal';
    el.className = 'imd-radar-studio-modal';

    el.innerHTML = `
      <div class="rsm-backdrop" onclick="IMDRadar.closeStudio()"></div>
      <div class="rsm-window">
        <!-- Header -->
        <div class="rsm-header">
          <div class="rsm-header-left">
            <div class="rsm-badge"><span class="rsm-pulse"></span>LIVE DWR</div>
            <div class="rsm-title-group">
              <h3 class="rsm-title">Met Centre Patna — Doppler Weather Radar Studio</h3>
              <p class="rsm-subtitle">Official IMD Weather Surveillance & Convective Nowcasting (VEPT)</p>
            </div>
          </div>
          <div class="rsm-header-right">
            <button class="rsm-head-btn" onclick="IMDRadar.refreshNow()" title="Fetch Latest IMD Scan">
              <i class="fas fa-sync-alt"></i> Refresh
            </button>
            <button class="rsm-head-btn rsm-close-btn" onclick="IMDRadar.closeStudio()" title="Close Studio">
              <i class="fas fa-times"></i>
            </button>
          </div>
        </div>

        <!-- Body -->
        <div class="rsm-body">
          <!-- Sidebar: Product List -->
          <div class="rsm-sidebar">
            <div class="rsm-side-section-title">STATIC PRODUCTS (LATEST SCAN)</div>
            <div class="rsm-prod-list" id="rsmStaticProdList"></div>

            <div class="rsm-side-section-title" style="margin-top:14px;">3-HOUR DYNAMIC ANIMATIONS</div>
            <div class="rsm-prod-list" id="rsmAnimProdList"></div>

            <div class="rsm-side-info-card">
              <div class="rsm-info-row"><b>Radar Site:</b> Patna Airport (VEPT)</div>
              <div class="rsm-info-row"><b>Center:</b> 25.594°N, 85.088°E</div>
              <div class="rsm-info-row"><b>Max Range:</b> 250 / 500 km</div>
              <div class="rsm-info-row"><b>Update Cycle:</b> ~10 Minutes</div>
              <a href="https://mausam.imd.gov.in/patna/index_radar.php?id=Patna" target="_blank" class="rsm-link-out">
                <i class="fas fa-external-link-alt"></i> IMD Patna Radar Portal
              </a>
            </div>
          </div>

          <!-- Main Viewport -->
          <div class="rsm-viewport">
            <div class="rsm-view-toolbar">
              <div class="rsm-active-label" id="rsmActiveLabel">MAX (Z) — Maximum Reflectivity</div>
              <div class="rsm-tools">
                <a href="https://mausam.imd.gov.in/patna/index_radar.php?id=Patna" target="_blank" class="rsm-tool-btn" title="Open Official IMD Patna Radar Portal">
                  <i class="fas fa-external-link-alt"></i> IMD Portal
                </a>
                <button class="rsm-tool-btn" onclick="IMDRadar.zoomStudioImage(1.2)" title="Zoom In">
                  <i class="fas fa-search-plus"></i>
                </button>
                <button class="rsm-tool-btn" onclick="IMDRadar.zoomStudioImage(0.8)" title="Zoom Out">
                  <i class="fas fa-search-minus"></i>
                </button>
                <button class="rsm-tool-btn" onclick="IMDRadar.resetStudioZoom()" title="Reset Zoom">
                  <i class="fas fa-compress-arrows-alt"></i>
                </button>
                <a id="rsmDownloadBtn" class="rsm-tool-btn" href="#" target="_blank" download="imd_patna_radar.gif" title="Download Full Res GIF">
                  <i class="fas fa-download"></i>
                </a>
              </div>
            </div>

            <!-- Image Stage -->
            <div class="rsm-img-stage" id="rsmImgStage">
              <div class="rsm-spinner" id="rsmSpinner"><i class="fas fa-circle-notch fa-spin"></i> Loading radar product...</div>
              <img id="rsmMainImage" src="" alt="IMD Patna Radar" onload="IMDRadar.onStudioImageLoad()" onerror="IMDRadar.onStudioImageError()" />
            </div>

            <!-- Meteorological Color Scales Legend -->
            <div class="rsm-legend-bar" id="rsmLegendBar">
              <div class="rsm-legend-title" id="rsmLegendTitle">Reflectivity Scale (dBZ)</div>
              <div class="rsm-legend-gradient" id="rsmLegendGrad"></div>
              <div class="rsm-legend-labels" id="rsmLegendLabels">
                <span>0 dBZ</span>
                <span>15 (Light Rain)</span>
                <span>30 (Moderate)</span>
                <span>45 (Heavy Convective)</span>
                <span>55 (Hail / Severe)</span>
                <span>65+ dBZ</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    return el;
  }

  let _studioZoom = 1;

  function updateStudioContent() {
    const prod = PRODUCTS[state.activeProduct] || PRODUCTS.MAXZ;

    // Update active label
    const labelEl = document.getElementById('rsmActiveLabel');
    if (labelEl) {
      labelEl.innerHTML = `<b>${prod.title}</b> <span class="rsm-type-tag">${prod.type}</span>`;
    }

    // Populate Sidebar Lists
    const staticContainer = document.getElementById('rsmStaticProdList');
    const animContainer = document.getElementById('rsmAnimProdList');

    if (staticContainer && animContainer) {
      staticContainer.innerHTML = '';
      animContainer.innerHTML = '';

      Object.values(PRODUCTS).forEach(p => {
        const item = document.createElement('button');
        item.className = `rsm-prod-item ${p.code === state.activeProduct ? 'active' : ''}`;
        item.onclick = () => {
          state.activeProduct = p.code;
          updateStudioContent();
          if (state.overlayEnabled && state.source === 'imd') {
            renderOverlay();
          }
        };

        item.innerHTML = `
          <div class="rsm-pi-icon"><i class="${p.isAnim ? 'fas fa-film' : (p.isSpatial ? 'fas fa-satellite-dish' : 'fas fa-chart-line')}"></i></div>
          <div class="rsm-pi-info">
            <div class="rsm-pi-title">${p.shortTitle}</div>
            <div class="rsm-pi-desc">${p.desc}</div>
          </div>
          ${p.code === state.activeProduct ? '<i class="fas fa-check rsm-pi-chk"></i>' : ''}
        `;

        if (p.isAnim) {
          animContainer.appendChild(item);
        } else {
          staticContainer.appendChild(item);
        }
      });
    }

    // Update Image in stage
    const imgEl = document.getElementById('rsmMainImage');
    const spinEl = document.getElementById('rsmSpinner');
    const dlBtn = document.getElementById('rsmDownloadBtn');

    if (imgEl) {
      if (spinEl) spinEl.style.display = 'flex';
      imgEl.style.display = 'none';
      const url = getProductUrl(prod.code);
      imgEl.src = url;
      if (dlBtn) dlBtn.href = url;
    }

    // Update Legend based on product type
    updateStudioLegend(prod);
  }

  function updateStudioLegend(prod) {
    const titleEl = document.getElementById('rsmLegendTitle');
    const gradEl = document.getElementById('rsmLegendGrad');
    const labelsEl = document.getElementById('rsmLegendLabels');
    if (!gradEl || !titleEl || !labelsEl) return;

    if (prod.unit.includes('dBZ')) {
      titleEl.textContent = 'Radar Reflectivity (dBZ) — Convective Storm Classification';
      gradEl.style.background = 'linear-gradient(to right, #00ffff, #0080ff, #00ff00, #ffff00, #ff8000, #ff0000, #ff00ff, #ffffff)';
      labelsEl.innerHTML = `
        <span><10 dBZ (Clouds)</span>
        <span>20 (Drizzle)</span>
        <span>35 (Moderate Rain)</span>
        <span>45 (Heavy Storm)</span>
        <span>55 (Hail Core)</span>
        <span>65+ dBZ (Severe)</span>
      `;
    } else if (prod.unit.includes('mm/h') || prod.code === 'PAC') {
      titleEl.textContent = 'Surface Rain Intensity & Accumulation (mm/hr)';
      gradEl.style.background = 'linear-gradient(to right, #e0f2fe, #7dd3fc, #38bdf8, #0284c7, #16a34a, #ca8a04, #dc2626, #7f1d1d)';
      labelsEl.innerHTML = `
        <span>0.1 mm/h</span>
        <span>2.5 (Light)</span>
        <span>7.5 (Moderate)</span>
        <span>15 (Heavy)</span>
        <span>35 (Very Heavy)</span>
        <span>60+ mm/h</span>
      `;
    } else if (prod.code === 'PPV') {
      titleEl.textContent = 'Doppler Radial Velocity (Towards / Away from Radar in m/s)';
      gradEl.style.background = 'linear-gradient(to right, #2563eb, #60a5fa, #93c5fd, #ffffff, #fca5a5, #ef4444, #991b1b)';
      labelsEl.innerHTML = `
        <span>-32 m/s (Towards Radar)</span>
        <span>-16 m/s</span>
        <span>0 (Zero Wind)</span>
        <span>+16 m/s</span>
        <span>+32 m/s (Away)</span>
      `;
    } else {
      titleEl.textContent = 'Vertical Wind Profile / Sounding Metric';
      gradEl.style.background = 'linear-gradient(to right, #38bdf8, #22c55e, #eab308, #ef4444)';
      labelsEl.innerHTML = `
        <span>0 km AGL</span>
        <span>3 km (Low Level)</span>
        <span>6 km (Mid Level)</span>
        <span>9 km</span>
        <span>12 km (Tropopause)</span>
      `;
    }
  }

  function onStudioImageLoad() {
    const spinEl = document.getElementById('rsmSpinner');
    const imgEl = document.getElementById('rsmMainImage');
    if (spinEl) spinEl.style.display = 'none';
    if (imgEl) {
      imgEl.style.display = 'block';
      resetStudioZoom();
    }
  }

  function onStudioImageError() {
    const spinEl = document.getElementById('rsmSpinner');
    if (spinEl) {
      spinEl.innerHTML = '⚠️ Image temporarily unavailable. Click Refresh or try another product.';
    }
  }

  function zoomStudioImage(factor) {
    const imgEl = document.getElementById('rsmMainImage');
    if (!imgEl) return;
    _studioZoom = Math.max(0.5, Math.min(3.5, _studioZoom * factor));
    imgEl.style.transform = `scale(${_studioZoom})`;
  }

  function resetStudioZoom() {
    _studioZoom = 1;
    const imgEl = document.getElementById('rsmMainImage');
    if (imgEl) imgEl.style.transform = 'scale(1)';
  }

  function applyActiveToMap() {
    closeStudio();
    setProduct(state.activeProduct);
    if (!state.overlayEnabled) {
      toggleOverlay(true);
    }
  }

  function refreshNow() {
    notify('🔄 Refreshing latest scan from IMD Met Centre Patna...');
    if (state.studioModalOpen) {
      updateStudioContent();
    }
    if (state.overlayEnabled && state.source === 'imd') {
      renderOverlay();
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // UI Synchronizer
  // ═══════════════════════════════════════════════════════════════════════

  function updateUI() {
    const isRadarActive = state.overlayEnabled;

    // Update Quick Radar Buttons across DOM
    const radarBtns = document.querySelectorAll('.quick-radar-btn');
    radarBtns.forEach(btn => {
      const textSpan = btn.querySelector('.btn-text');
      if (isRadarActive) {
        btn.classList.add('active');
        const prod = PRODUCTS[state.activeProduct];
        const srcLabel = state.source === 'imd' ? (prod ? prod.shortTitle : 'IMD') : 'Global';
        if (textSpan) textSpan.textContent = `Radar: ${srcLabel}`;
        btn.setAttribute('title', `📡 Radar Active: ${state.source.toUpperCase()} (${srcLabel}) — Click to Toggle or Configure`);
      } else {
        btn.classList.remove('active');
        if (textSpan) textSpan.textContent = 'Radar';
        btn.setAttribute('title', '📡 Live Doppler Radar (IMD Patna Default) — Click to Toggle');
      }
    });

    // Update Overlays Checkbox
    document.querySelectorAll('input[type="checkbox"]').forEach(cb => {
      const oc = cb.getAttribute('onchange') || '';
      if (oc.includes("'radarOverlay'") && cb.checked !== isRadarActive) {
        cb.checked = isRadarActive;
      }
    });

    // Update Dropdown Menu if present
    const imdTab = document.getElementById('radTabIMD');
    const othersTab = document.getElementById('radTabOthers');
    const imdPanel = document.getElementById('radPanelIMD');
    const othersPanel = document.getElementById('radPanelOthers');

    if (imdTab && othersTab && imdPanel && othersPanel) {
      if (state.source === 'imd') {
        imdTab.classList.add('active');
        othersTab.classList.remove('active');
        imdPanel.style.display = 'block';
        othersPanel.style.display = 'none';
      } else {
        imdTab.classList.remove('active');
        othersTab.classList.add('active');
        imdPanel.style.display = 'none';
        othersPanel.style.display = 'block';
      }
    }

    // Update Product Pill selection in dropdown
    document.querySelectorAll('.imd-prod-pill').forEach(pill => {
      const pcode = pill.getAttribute('data-prod');
      if (pcode === state.activeProduct) {
        pill.classList.add('active');
      } else {
        pill.classList.remove('active');
      }
    });

    // Update Range Rings Toggle
    const ringsCb = document.getElementById('radarRangeRingsChk');
    if (ringsCb) ringsCb.checked = state.showRangeRings;

    // Update Master Radar Toggle switch
    const masterToggle = document.getElementById('radarMasterSwitch');
    if (masterToggle) masterToggle.checked = state.overlayEnabled;

    // Update NOVA Launch Card state in dropdown
    const novaCard = document.getElementById('novaLaunchCard');
    const isNovaActive = !!(window.NOVATracking && window.NOVATracking.state && window.NOVATracking.state.active);
    if (novaCard) {
      novaCard.classList.toggle('active', isNovaActive);
    }
  }

  function toggleNovaRadarOverlay() {
    if (window.NOVATracking) {
      const willBeActive = !window.NOVATracking.state.active;
      window.NOVATracking.toggle(willBeActive);
      state.overlayEnabled = willBeActive;
      state.source = 'imd';
      updateUI();
    }
  }
  window.toggleNovaRadarOverlay = toggleNovaRadarOverlay;

  // ═══════════════════════════════════════════════════════════════════════
  // Initialize on Page Load
  // ═══════════════════════════════════════════════════════════════════════

  function init() {
    startAutoRefresh();
    console.log('[IMDRadar] Met Centre Patna Radar Module Initialized.');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Export Global API
  window.IMDRadar = {
    PRODUCTS,
    PATNA_COORDS,
    BOUNDS_250KM,
    BOUNDS_150KM,
    state,
    setSource,
    setProduct,
    toggleOverlay,
    setOpacity,
    toggleRangeRings,
    openStudio,
    closeStudio,
    zoomStudioImage,
    resetStudioZoom,
    applyActiveToMap,
    refreshNow,
    updateUI,
    onStudioImageLoad,
    onStudioImageError
  };

})(window, document);
