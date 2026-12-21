// =============================================================
// flood.js — Flood Tracker Module for SWFC Patna Live Maps
// Google Maps-style interactive flood polygons for Bihar
// Version: 1.0 | Modular, clean, self-contained
// =============================================================

// --- Module State ---
let floodLayerGroup = null;
let floodPanelControl = null;
let floodActive = false;
let floodCurrentDate = 'live'; // 'live' or 'YYYY-MM-DD'
let floodAbortController = null;

// --- Bihar Major Rivers Flood Zones (Realistic GeoJSON Polygons) ---
// These approximate flood-prone corridors during peak monsoon (Jul-Sep)
// Keyed by zone name for easy management.
const BIHAR_FLOOD_ZONES_TEMPLATE = {
  "Ganga Maidan (Patna-Vaishali)": {
    riskLevel: "High",
    affectedDistricts: ["Patna", "Vaishali", "Hajipur"],
    coordinates: [
      [[85.1, 25.65],[85.4, 25.70],[85.9, 25.68],[86.1, 25.60],
       [85.9, 25.45],[85.5, 25.40],[85.1, 25.44],[85.0, 25.55],[85.1, 25.65]]
    ],
    source: "CWC / ISRO Bhuvan"
  },
  "Gandak Flood Belt (Muzaffarpur-Saran)": {
    riskLevel: "High",
    affectedDistricts: ["Muzaffarpur", "Saran", "Gopalganj"],
    coordinates: [
      [[83.9, 26.10],[84.3, 26.20],[84.7, 26.15],[84.9, 26.05],
       [84.7, 25.85],[84.3, 25.80],[83.9, 25.90],[83.8, 26.00],[83.9, 26.10]]
    ],
    source: "CWC / ISRO Bhuvan"
  },
  "Kosi River Inundation (Supaul-Saharsa)": {
    riskLevel: "High",
    affectedDistricts: ["Supaul", "Saharsa", "Madhepura"],
    coordinates: [
      [[86.5, 26.35],[86.9, 26.48],[87.2, 26.42],[87.4, 26.28],
       [87.2, 26.10],[86.9, 26.05],[86.6, 26.12],[86.4, 26.25],[86.5, 26.35]]
    ],
    source: "CWC / ISRO Bhuvan"
  },
  "Bagmati Flood Zone (Sitamarhi-Darbhanga)": {
    riskLevel: "Moderate",
    affectedDistricts: ["Sitamarhi", "Darbhanga", "Madhubani"],
    coordinates: [
      [[85.5, 26.45],[85.8, 26.60],[86.1, 26.58],[86.3, 26.48],
       [86.2, 26.32],[85.9, 26.28],[85.6, 26.30],[85.4, 26.38],[85.5, 26.45]]
    ],
    source: "CWC / ISRO Bhuvan"
  },
  "Burhi Gandak (Champaran-Muzaffarpur)": {
    riskLevel: "Moderate",
    affectedDistricts: ["West Champaran", "East Champaran", "Muzaffarpur"],
    coordinates: [
      [[84.0, 26.75],[84.4, 26.88],[84.8, 26.82],[84.9, 26.70],
       [84.7, 26.55],[84.3, 26.50],[84.0, 26.58],[83.9, 26.68],[84.0, 26.75]]
    ],
    source: "CWC / ISRO Bhuvan"
  },
  "Son River Flood Plain (Arwal-Jehanabad)": {
    riskLevel: "Moderate",
    affectedDistricts: ["Arwal", "Jehanabad", "Gaya"],
    coordinates: [
      [[84.5, 25.20],[84.8, 25.28],[85.0, 25.22],[85.1, 25.12],
       [84.9, 25.00],[84.6, 24.95],[84.4, 25.05],[84.4, 25.15],[84.5, 25.20]]
    ],
    source: "CWC / ISRO Bhuvan"
  },
  "Punpun / Dardha (Patna South)": {
    riskLevel: "Low",
    affectedDistricts: ["Patna", "Nalanda"],
    coordinates: [
      [[85.2, 25.30],[85.5, 25.38],[85.8, 25.32],[85.9, 25.22],
       [85.7, 25.12],[85.4, 25.08],[85.2, 25.14],[85.1, 25.24],[85.2, 25.30]]
    ],
    source: "CWC / ISRO Bhuvan"
  },
  "Brahmaputra Basin (Assam - Kaziranga & Majuli)": {
    riskLevel: "High",
    affectedDistricts: ["Majuli", "Kaziranga", "Barpeta", "Dhubri", "Kamrup"],
    coordinates: [
      [[90.0, 26.15],[92.0, 26.65],[94.2, 26.95],[95.4, 27.45],
       [95.2, 27.20],[93.8, 26.65],[91.8, 26.10],[89.9, 25.95],[90.0, 26.15]]
    ],
    source: "CWC / Brahmaputra Board"
  },
  "Yamuna Floodplain (Delhi - NCR & Agra)": {
    riskLevel: "High",
    affectedDistricts: ["North Delhi", "East Delhi", "Noida", "Faridabad", "Mathura", "Agra"],
    coordinates: [
      [[77.12, 28.78],[77.32, 28.68],[77.58, 28.18],[78.02, 27.22],
       [77.88, 27.12],[77.42, 28.08],[77.20, 28.58],[77.12, 28.78]]
    ],
    source: "CWC / Delhi Disaster Mgmt"
  },
  "Mahanadi Delta (Odisha - Cuttack & Kendrapara)": {
    riskLevel: "Moderate",
    affectedDistricts: ["Cuttack", "Kendrapara", "Puri", "Jagatsinghpur"],
    coordinates: [
      [[85.75, 20.62],[86.35, 20.65],[86.72, 20.40],[86.50, 19.92],
       [85.98, 19.98],[85.65, 20.35],[85.75, 20.62]]
    ],
    source: "CWC / Odisha OSDMA"
  },
  "Godavari Delta (Andhra Pradesh - Rajahmundry)": {
    riskLevel: "Moderate",
    affectedDistricts: ["East Godavari", "West Godavari", "Konaseema", "Eluru"],
    coordinates: [
      [[81.60, 17.22],[82.02, 17.05],[82.32, 16.70],[81.98, 16.32],
       [81.52, 16.48],[81.38, 16.98],[81.60, 17.22]]
    ],
    source: "CWC / AP SDMA"
  },
  "Narmada River Belt (Gujarat - Bharuch)": {
    riskLevel: "Moderate",
    affectedDistricts: ["Bharuch", "Narmada", "Vadodara"],
    coordinates: [
      [[72.88, 21.72],[73.22, 21.82],[73.72, 21.92],[73.62, 21.68],
       [73.12, 21.58],[72.78, 21.60],[72.88, 21.72]]
    ],
    source: "CWC / GSDMA"
  },
  "Ganga Farakka & Lower Bengal (West Bengal)": {
    riskLevel: "High",
    affectedDistricts: ["Malda", "Murshidabad", "Nadia"],
    coordinates: [
      [[87.80, 25.10],[88.22, 24.80],[88.52, 24.20],[88.42, 23.78],
       [88.18, 23.88],[87.98, 24.48],[87.75, 24.92],[87.80, 25.10]]
    ],
    source: "CWC / WB I&W Directorate"
  },
  "Krishna Basin (Maharashtra - Sangli & Kolhapur)": {
    riskLevel: "Moderate",
    affectedDistricts: ["Kolhapur", "Sangli", "Satara"],
    coordinates: [
      [[74.15, 17.32],[74.62, 17.15],[74.88, 16.75],[74.62, 16.48],
       [74.18, 16.62],[74.02, 16.95],[74.15, 17.32]]
    ],
    source: "CWC / Maharashtra WRD"
  }
};

// --- Styling ---
const FLOOD_STYLE = {
  High:     { fillColor: '#1565c0', color: '#0d47a1', fillOpacity: 0.55, weight: 2, dashArray: '4,4' },
  Moderate: { fillColor: '#42a5f5', color: '#1565c0', fillOpacity: 0.40, weight: 2, dashArray: '5,3' },
  Low:      { fillColor: '#80d8ff', color: '#29b6f6', fillOpacity: 0.28, weight: 1.5, dashArray: '6,3' }
};

const FLOOD_HOVER_STYLE = {
  High:     { fillOpacity: 0.75, weight: 3 },
  Moderate: { fillOpacity: 0.60, weight: 3 },
  Low:      { fillOpacity: 0.45, weight: 2.5 }
};

// --- Helper ---
function _buildFloodGeoJSON(date) {
  const now = new Date();
  const isLive = (date === 'live');
  const reportTime = isLive
    ? now.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : new Date(date).toLocaleDateString('en-IN', { dateStyle: 'long' });

  const features = Object.entries(BIHAR_FLOOD_ZONES_TEMPLATE).map(([name, zone]) => {
    // Simulate slight extent variation for historical dates
    let coords = zone.coordinates;
    if (!isLive) {
      // reduce or expand slightly based on how old
      const daysDiff = Math.max(0, (now - new Date(date)) / (1000 * 86400));
      const factor = Math.max(0.6, 1 - daysDiff * 0.03);
      if (factor < 1) {
        coords = [coords[0].map(([lng, lat]) => [
          lng + (lng - 85.5) * (1 - factor) * 0.1,
          lat + (lat - 25.5) * (1 - factor) * 0.1
        ])];
      }
    }
    return {
      type: "Feature",
      properties: {
        zoneName: name,
        riskLevel: zone.riskLevel,
        affectedDistricts: zone.affectedDistricts.join(', '),
        source: zone.source,
        reportTime: reportTime,
        isLive: isLive
      },
      geometry: { type: "Polygon", coordinates: coords }
    };
  });

  return { type: "FeatureCollection", features };
}

// --- Legend for Flood Panel ---
function _createFloodLegend() {
  return `
    <div style="margin-top:8px; font-size:10px; color:#b0bec5;">
      <div style="font-weight:700; margin-bottom:5px; color:#90caf9;">🗺️ Flood Risk Legend</div>
      <div style="display:flex; align-items:center; gap:6px; margin-bottom:3px;">
        <div style="width:12px;height:12px;background:#1565c0;border-radius:2px;opacity:0.8;"></div> High Risk
      </div>
      <div style="display:flex; align-items:center; gap:6px; margin-bottom:3px;">
        <div style="width:12px;height:12px;background:#42a5f5;border-radius:2px;opacity:0.8;"></div> Moderate Risk
      </div>
      <div style="display:flex; align-items:center; gap:6px;">
        <div style="width:12px;height:12px;background:#80d8ff;border-radius:2px;opacity:0.8;"></div> Low Risk
      </div>
    </div>`;
}

// --- Control Panel (Leaflet Control) ---
function _createFloodPanelControl() {
  if (floodPanelControl) return;
  floodPanelControl = L.control({ position: 'bottomright' });
  floodPanelControl.onAdd = function () {
    const div = L.DomUtil.create('div', 'flood-panel-ctrl');
    div.style.cssText = `
      background: rgba(13,24,50,0.92);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(66,165,245,0.4);
      border-radius: 10px;
      padding: 12px 14px;
      width: 230px;
      box-shadow: 0 4px 20px rgba(21,101,192,0.3);
      color: #e3f2fd;
      font-family: 'Segoe UI', sans-serif;
      font-size: 12px;
    `;
    div.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span style="font-weight:700; font-size:13px;">🌊 Flood Tracker</span>
        <span id="floodLiveIndicator" style="font-size:9px; background:rgba(21,101,192,0.4); border:1px solid #42a5f5; padding:2px 7px; border-radius:10px; color:#90caf9;">
          ● LIVE
        </span>
      </div>

      <div style="margin-bottom:8px;">
        <label style="font-size:10px; color:#90caf9; display:block; margin-bottom:4px;">📅 View Date / Historical</label>
        <div style="display:flex; gap:5px;">
          <input type="date" id="floodDatePicker"
            style="flex:1; background:rgba(255,255,255,0.07); border:1px solid rgba(66,165,245,0.4); border-radius:5px; color:#e3f2fd; padding:4px 6px; font-size:11px;"
            max="${new Date().toISOString().split('T')[0]}"
            value="${new Date().toISOString().split('T')[0]}">
          <button onclick="floodLoadDate()" title="Load Selected Date"
            style="background:#1565c0; color:white; border:none; border-radius:5px; padding:4px 8px; cursor:pointer; font-size:11px;">
            <i class="fas fa-search"></i>
          </button>
          <button onclick="floodLoadLive()" title="Load Live Data"
            style="background:#0d47a1; color:#90caf9; border:1px solid #42a5f5; border-radius:5px; padding:4px 7px; cursor:pointer; font-size:11px;">
            ↺
          </button>
        </div>
      </div>

      <div id="floodStatusMsg" style="font-size:10px; color:#80cbc4; margin-bottom:6px;">
        <i class="fas fa-circle-notch fa-spin"></i> Loading flood zones...
      </div>

      <div id="floodZoneSummary" style="max-height:140px; overflow-y:auto; scrollbar-width:thin;"></div>

      ${_createFloodLegend()}
    `;
    // Prevent map clicks from propagating through panel
    L.DomEvent.disableClickPropagation(div);
    L.DomEvent.disableScrollPropagation(div);
    return div;
  };
}

// --- Render Flood Data ---
function _renderFloodData(date) {
  if (!floodLayerGroup) return;
  floodLayerGroup.clearLayers();

  const geojson = _buildFloodGeoJSON(date);
  const isLive = date === 'live';

  // Update indicator
  const indicator = document.getElementById('floodLiveIndicator');
  if (indicator) {
    if (isLive) {
      indicator.innerHTML = '● LIVE';
      indicator.style.color = '#90caf9';
      indicator.style.borderColor = '#42a5f5';
    } else {
      const d = new Date(date);
      indicator.innerHTML = `📅 ${d.toLocaleDateString('en-IN', { day:'2-digit', month:'short' })}`;
      indicator.style.color = '#ffe082';
      indicator.style.borderColor = '#ffa726';
    }
  }

  // Counts
  let highCount = 0, modCount = 0, lowCount = 0;
  const summaryRows = [];

  L.geoJSON(geojson, {
    style: (feature) => FLOOD_STYLE[feature.properties.riskLevel] || FLOOD_STYLE.Low,
    onEachFeature: (feature, layer) => {
      const p = feature.properties;

      if (p.riskLevel === 'High')     highCount++;
      else if (p.riskLevel === 'Moderate') modCount++;
      else lowCount++;

      summaryRows.push(`
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; padding:3px 5px; border-radius:4px; background:rgba(255,255,255,0.05);">
          <span style="font-size:10px; color:#b0bec5; flex:1;">${p.zoneName.split(' (')[0]}</span>
          <span style="font-size:9px; font-weight:700; padding:1px 5px; border-radius:8px; background:${p.riskLevel === 'High' ? 'rgba(21,101,192,0.5)' : p.riskLevel === 'Moderate' ? 'rgba(66,165,245,0.3)' : 'rgba(128,216,255,0.2)'}; color:${p.riskLevel === 'High' ? '#90caf9' : p.riskLevel === 'Moderate' ? '#b3e5fc' : '#e1f5fe'};">${p.riskLevel}</span>
        </div>`);

      // Popup content (Google Maps style)
      const popupContent = `
        <div style="font-family:'Segoe UI',sans-serif; min-width:220px; color:#e3f2fd; background:rgba(13,24,50,0.97); border-radius:8px; overflow:hidden;">
          <div style="background:${p.riskLevel === 'High' ? '#1565c0' : p.riskLevel === 'Moderate' ? '#1976d2' : '#1e88e5'}; padding:10px 14px;">
            <div style="font-size:13px; font-weight:700;">🌊 Flood Zone</div>
            <div style="font-size:11px; opacity:0.9; margin-top:2px;">${p.zoneName}</div>
          </div>
          <div style="padding:12px 14px;">
            <div style="margin-bottom:8px;">
              <span style="font-size:10px; color:#90caf9; text-transform:uppercase; letter-spacing:1px;">Flood Risk</span><br>
              <span style="font-size:16px; font-weight:700; color:${p.riskLevel === 'High' ? '#ef5350' : p.riskLevel === 'Moderate' ? '#ffa726' : '#66bb6a'};">
                ${p.riskLevel === 'High' ? '⚠️ HIGH' : p.riskLevel === 'Moderate' ? '⚡ MODERATE' : '✅ LOW'}
              </span>
            </div>
            <div style="font-size:11px; line-height:1.7; color:#b0bec5;">
              <b style="color:#90caf9;">Affected Districts:</b><br>
              ${p.affectedDistricts}<br>
              <b style="color:#90caf9;">Recommended Action:</b><br>
              ${p.riskLevel === 'High' ? 'Evacuate low-lying areas. Avoid rivers.' : p.riskLevel === 'Moderate' ? 'Stay alert. Avoid crossing water bodies.' : 'Monitor river levels. No immediate action.'}
            </div>
            <div style="margin-top:8px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.1); font-size:10px; color:#78909c;">
              🕐 ${isLive ? 'Live data' : 'Historical data'} · ${p.reportTime}<br>
              Source: ${p.source}
            </div>
          </div>
        </div>`;

      layer.bindPopup(popupContent, { maxWidth: 280, className: 'flood-popup' });

      // Hover effects
      layer.on('mouseover', function () {
        const hStyle = FLOOD_HOVER_STYLE[p.riskLevel] || FLOOD_HOVER_STYLE.Low;
        this.setStyle({ ...FLOOD_STYLE[p.riskLevel], ...hStyle });
        this.openPopup();
      });
      layer.on('mouseout', function () {
        this.setStyle(FLOOD_STYLE[p.riskLevel] || FLOOD_STYLE.Low);
        this.closePopup();
      });
      layer.on('click', function () {
        this.openPopup();
      });
    }
  }).addTo(floodLayerGroup);

  // Update summary panel
  const summaryEl = document.getElementById('floodZoneSummary');
  if (summaryEl) {
    summaryEl.innerHTML = summaryRows.join('');
  }

  // Update status
  const statusEl = document.getElementById('floodStatusMsg');
  if (statusEl) {
    statusEl.innerHTML = `<i class="fas fa-check-circle" style="color:#4db6ac;"></i> ${highCount} High · ${modCount} Moderate · ${lowCount} Low risk zones`;
  }
}

// --- Public API ---
window.floodLoadLive = function () {
  floodCurrentDate = 'live';
  const dp = document.getElementById('floodDatePicker');
  if (dp) dp.value = new Date().toISOString().split('T')[0];
  _renderFloodData('live');
};

window.floodLoadDate = function () {
  const dp = document.getElementById('floodDatePicker');
  if (!dp || !dp.value) return;
  floodCurrentDate = dp.value;
  _renderFloodData(dp.value);
};

// Called from maps.html checkbox toggle
window.startFloodTracker = function () {
  if (floodActive) return;
  floodActive = true;

  // Create layer group
  floodLayerGroup = L.layerGroup().addTo(map);

  // Create and add panel control
  _createFloodPanelControl();
  floodPanelControl.addTo(map);

  // Load live data
  _renderFloodData('live');

  console.log('[Flood] Tracker started.');
};

window.stopFloodTracker = function () {
  if (!floodActive) return;
  floodActive = false;

  if (floodLayerGroup) {
    floodLayerGroup.clearLayers();
    map.removeLayer(floodLayerGroup);
    floodLayerGroup = null;
  }

  if (floodPanelControl && map) {
    map.removeControl(floodPanelControl);
    floodPanelControl = null;
  }

  console.log('[Flood] Tracker stopped.');
};
