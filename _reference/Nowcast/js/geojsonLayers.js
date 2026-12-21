// js/geojsonLayers.js
// Dynamic GeoJSON Layer Management System

const geoJsonLayers = {
  state: null,
  district_hq: null,
  sub_district_hq: null,
  subdistricts: null,
  fmo_patna: null,
  nh_bihar: null,
  railway: null,
  water_areas: null,
  water_lines: null,
};

// Configuration for each layer (path, default color, default opacity)
const geoJsonConfigs = {
  state: {
    name: "Bihar Census Map",
    url: [
      "data/bihar_districts.geojson",
      "geojson/bihar_districts.geojson",
      "geojson/Bihar_Districts.geojson",
    ],
    color: "#2c3e50",
    opacity: 0.8,
    weight: 1,
  },
  district_hq: {
    name: "District HQ",
    url: [
      "geojson/BIHAR_District_Hq.geojson",
      "geojson/Bihar_District_Hq.geojson",
      "geojson/bihar_district_hq.geojson",
    ],
    color: "#e74c3c",
    opacity: 1.0,
    weight: 2,
  },
  sub_district_hq: {
    name: "Sub-District HQ",
    url: [
      "geojson/BIHAR_Sub_District_Hq.geojson",
      "geojson/BIHAR_Sub_District Hq.geojson",
      "geojson/bihar_sub_district_hq.geojson",
    ],
    color: "#e67e22",
    opacity: 1.0,
    weight: 2,
  },
  subdistricts: {
    name: "Sub-Districts",
    url: [
      "geojson/BIHAR_SUBDISTRICTS.geojson",
      "geojson/Bihar_Subdistricts.geojson",
      "geojson/bihar_subdistricts.geojson",
    ],
    color: "#000000",
    opacity: 0.8,
    weight: 1.5,
  },
  fmo_patna: {
    name: "FMO Patna",
    url: [
      "geojson/FMO_Patna_Bihar.geojson",
      "geojson/FMO_Patna.geojson",
      "geojson/fmo_patna_bihar.geojson",
      "geojson/fmo_patna.geojson",
    ],
    color: "#3498db",
    opacity: 0.65,
    weight: 1.5,
  },
  nh_bihar: {
    name: "National Highways",
    url: [
      "geojson/NH_Bihar.geojson",
      "geojson/nh_bihar.geojson",
      "geojson/Nh_Bihar.geojson",
    ],
    color: "#e53935",
    opacity: 0.8,
    weight: 2,
  },
  railway: {
    name: "Railways",
    url: [
      "geojson/Railway_Bihar.geojson",
      "geojson/railway_bihar.geojson",
      "geojson/Railway_bihar.geojson",
    ],
    color: "#616161",
    opacity: 0.8,
    weight: 2,
  },
  water_areas: {
    name: "Water Areas",
    url: [
      "geojson/water_areas_dcw_Bihar.geojson",
      "geojson/water_areas_dcw_bihar.geojson",
      "geojson/Water_Areas_Dcw_Bihar.geojson",
    ],
    color: "#3498db",
    opacity: 0.8,
    weight: 2,
  },
  water_lines: {
    name: "Water Lines",
    url: [
      "geojson/Water_Lines_Bihar.geojson",
      "geojson/water_lines_bihar.geojson",
      "geojson/Water_lines_bihar.geojson",
    ],
    color: "#2980b9",
    opacity: 0.8,
    weight: 2,
  },
};

// QGIS Categorical Colors mapping for FMO Patna river subbasins
const FMO_SUBBASIN_COLORS = {
  "gandak": "#65c4e3",
  "gandak nepal": "#65c4e3",
  "burhi gandak nepal": "#65c4e3",
  "bagmati adhwara": "#d5e735",
  "bagmati adhwara nepal": "#d5e735",
  "kosi": "#93db53",
  "kosi nepal": "#93db53",
  "mahananda": "#64deca",
  "mahananda nepal": "#64deca",
  "chandan": "#34cf6f",
  "kiul": "#cd0d80",
  "punpun/dhab nadi": "#8478e0",
  "punpun": "#8478e0",
  "sone": "#ba68c8"
};

function getFmoSubbasinColor(name) {
  if (!name) return "#65c4e3";
  const clean = String(name).trim().toLowerCase();
  for (const [k, col] of Object.entries(FMO_SUBBASIN_COLORS)) {
    if (clean === k || clean.includes(k) || k.includes(clean)) {
      return col;
    }
  }
  return "#65c4e3";
}

// Leaflet panes for FMO background layering
function ensureFmoPanes(mapInstance) {
  if (!mapInstance) return;
  // Pane for subbasin polygons (zIndex 350 sits underneath default overlayPane at 400)
  if (!mapInstance.getPane('fmoSubbasinPane')) {
    const p = mapInstance.createPane('fmoSubbasinPane');
    p.style.zIndex = 350;
    p.style.pointerEvents = 'auto';
  }
  // Pane for subbasin permanent labels (zIndex 360 sits below district polygons at 400 & district labels at 650)
  if (!mapInstance.getPane('fmoLabelPane')) {
    const lp = mapInstance.createPane('fmoLabelPane');
    lp.style.zIndex = 360;
    lp.style.pointerEvents = 'none';
  }
}

// Helper: Generate style for a layer dynamically
function getGeoJsonStyle(key, feature) {
  if (key === 'fmo_patna') {
    const subbasin = feature && feature.properties ? (feature.properties.SUBBASIN || feature.properties.subbasin || '') : '';
    const color = getFmoSubbasinColor(subbasin);
    const op = (geoJsonConfigs.fmo_patna && typeof geoJsonConfigs.fmo_patna.opacity === 'number') ? geoJsonConfigs.fmo_patna.opacity : 0.65;
    const wt = (geoJsonConfigs.fmo_patna && typeof geoJsonConfigs.fmo_patna.weight === 'number') ? geoJsonConfigs.fmo_patna.weight : 1.5;
    return {
      fillColor: color,
      fillOpacity: op,
      color: '#2c3e50',
      weight: wt,
      opacity: 0.85
    };
  }
  return {
    color: geoJsonConfigs[key].color,
    weight: geoJsonConfigs[key].weight,
    opacity: geoJsonConfigs[key].opacity,
    fillColor: geoJsonConfigs[key].color,
    fillOpacity: 0, // 0 means completely transparent inside polygons
  };
}

// Core Function: Load layer dynamically (Lazy Load)
async function loadGeoJsonLayer(key) {
  // If already loaded, return cached instance
  if (geoJsonLayers[key]) {
    return geoJsonLayers[key];
  }

  try {
    if (typeof showLoading === "function") showLoading(); // Use existing loading overlay

    let data = null;
    if (key === 'state' && window.biharDistrictsGeoJSON) {
      data = window.biharDistrictsGeoJSON; // Use pre-converted GeoJSON! Fixes the disappearing map bug.
    } else {
      const urls = Array.isArray(geoJsonConfigs[key].url)
        ? geoJsonConfigs[key].url
        : [geoJsonConfigs[key].url];
      let response;
      for (const u of urls) {
        response = await fetch(u);
        if (response.ok) break;
      }

      if (!response || !response.ok)
        throw new Error(
          `HTTP Error: ${response ? response.status : "Not Found"}`,
        );

      data = await response.json();
    }

    // Auto-detect and reproject if coordinates are in UTM/Projected CRS
    if (data && data.features && data.features.length > 0) {
      let isProjected = false;
      let crsCode = null;

      if (data.crs && data.crs.properties && data.crs.properties.name) {
        const crsName = String(data.crs.properties.name);
        if (crsName.includes('32644')) { isProjected = true; crsCode = '+proj=utm +zone=44 +datum=WGS84 +units=m +no_defs'; }
        else if (crsName.includes('32645')) { isProjected = true; crsCode = '+proj=utm +zone=45 +datum=WGS84 +units=m +no_defs'; }
        else if (crsName.includes('3857')) { isProjected = true; crsCode = 'EPSG:3857'; }
      }

      if (!isProjected) {
        let testCoord = null;
        function findTestCoord(c) {
          if (!c || testCoord) return;
          if (typeof c[0] === 'number') { testCoord = c; return; }
          findTestCoord(c[0]);
        }
        findTestCoord(data.features[0].geometry.coordinates);
        if (testCoord && (Math.abs(testCoord[0]) > 180 || Math.abs(testCoord[1]) > 90)) {
          isProjected = true;
          if (testCoord[0] > 600000 && testCoord[0] < 1500000) {
            crsCode = '+proj=utm +zone=44 +datum=WGS84 +units=m +no_defs';
          } else if (testCoord[0] > 1500000) {
            crsCode = 'EPSG:3857';
          }
        }
      }

      if (isProjected && typeof proj4 !== 'undefined' && crsCode) {
        function reprojectRecursive(c) {
          if (typeof c[0] === 'number') {
            const pt = proj4(crsCode, 'EPSG:4326', [c[0], c[1]]);
            return [Number(pt[0].toFixed(6)), Number(pt[1].toFixed(6))];
          }
          return c.map(reprojectRecursive);
        }
        data.features.forEach(f => {
          if (f.geometry && f.geometry.coordinates) {
            f.geometry.coordinates = reprojectRecursive(f.geometry.coordinates);
          }
        });
      }
    }

    if (key === 'fmo_patna' && typeof map !== 'undefined' && map) {
      ensureFmoPanes(map);
    }

    const layer = L.geoJSON(data, {
      pane: (key === 'fmo_patna' ? 'fmoSubbasinPane' : undefined),
      style: (feature) => {
        if (key === 'state' && window.biharCensusData) {
          let distName = feature.properties.D_NAME || feature.properties.dtname || "";
          // Name Mapping logic
          const nameMapping = {
            Purnia: "PURNEA", Munger: "MONGHYR", "Kaimur (Bhabua)": "BHABUA", Kaimur: "BHABUA", Jehanabad: "JAHANABAD", "Purba Champaran": "EAST CHAMPARAN", "Pashchim Champaran": "WEST CHAMPARAN", "East Champaran": "EAST CHAMPARAN", East_Champaran: "EAST CHAMPARAN", "West Champaran": "WEST CHAMPARAN", West_Champaran: "WEST CHAMPARAN", Khagaria: "KHAGARIA", Lakhisarai: "LAKHISARAI", Sheikhpura: "SHEIKHPURA", Aurangabad: "AURANGABAD", Begusarai: "BEGUSARAI", Bhojpur: "BHOJPUR", Buxar: "BUXAR", Darbhanga: "DARBHANGA", Gaya: "GAYA", Gopalganj: "GOPALGANJ", Jamui: "JAMUI", Katihar: "KATIHAR", Kishanganj: "KISHANGANJ", Madhepura: "MADHEPURA", Madhubani: "MADHUBANI", Muzaffarpur: "MUZAFFARPUR", Nalanda: "NALANDA", Nawada: "NAWADA", Patna: "PATNA", Rohtas: "ROHTAS", Saharsa: "SAHARSA", Samastipur: "SAMASTIPUR", Saran: "SARAN", Sitamarhi: "SITAMARHI", Siwan: "SIWAN", Supaul: "SUPAUL", Vaishali: "VAISHALI", Araria: "ARARIA", Arwal: "ARWAL", Banka: "BANKA", Bhagalpur: "BHAGALPUR", Sheohar: "SHEOHAR",
          };
          if (nameMapping[distName]) distName = nameMapping[distName];
          
          const districtData = window.biharCensusData[distName.trim().toUpperCase()];
          if (districtData) {
            const d = districtData.density;
            const fillColor = d > 1500 ? '#800026' :
                              d > 1200 ? '#BD0026' :
                              d > 1000 ? '#E31A1C' :
                              d > 800  ? '#FC4E2A' :
                              d > 600  ? '#FD8D3C' : '#FEB24C';
            return { fillColor: fillColor, weight: 1, opacity: 1, color: 'white', fillOpacity: 0.7 };
          }
        }
        return getGeoJsonStyle(key, feature);
      },
      pointToLayer: (feature, latlng) => {
        // Custom style for Point Features (Like HQ markers)
        return L.circleMarker(latlng, {
          radius: 3 + geoJsonConfigs[key].weight,
          fillColor: geoJsonConfigs[key].color,
          color: "#fff",
          weight: 1,
          opacity: 1,
          fillOpacity: 0.8, // keep points (HQ markers) slightly filled so they are visible
        });
      },
      onEachFeature: (feature, layer) => {
        // 1. Dynamic Popups mapping all properties
        let popupContent = `<div style="font-size: 13px; max-height: 200px; overflow-y: auto;">
          <strong style="color: ${geoJsonConfigs[key].color}; border-bottom: 1px solid #ccc; display:block; padding-bottom: 4px; margin-bottom: 5px;">
            ${geoJsonConfigs[key].name} Data
          </strong>`;
          
        if (key === 'fmo_patna' && feature.properties) {
          const subName = feature.properties.SUBBASIN || 'FMO Subbasin';
          const area = feature.properties.AREA_SQKM ? Math.round(Number(feature.properties.AREA_SQKM)).toLocaleString() + ' sq km' : 'N/A';
          const basin = feature.properties.BASIN || 'Ganga';
          const uin = feature.properties.UIN || '';
          const color = getFmoSubbasinColor(subName);

          popupContent = `
            <div style="font-family:'Inter',sans-serif; min-width:180px;">
              <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px; border-bottom:2px solid ${color}; padding-bottom:5px;">
                <span style="display:inline-block; width:14px; height:14px; border-radius:3px; background:${color}; border:1px solid rgba(0,0,0,0.25);"></span>
                <strong style="font-size:14px; color:#1e293b;">${subName}</strong>
              </div>
              <div style="font-size:12px; color:#475569; line-height:1.6;">
                <div><b>Basin:</b> ${basin}</div>
                <div><b>Area:</b> ${area}</div>
                ${uin ? `<div><b>UIN:</b> ${uin}</div>` : ''}
                <div><b>FMO Unit:</b> Patna</div>
              </div>
            </div>
          `;
          layer.bindPopup(popupContent);

          // Subbasin Permanent Label (matches QGIS screenshot layout)
          layer.bindTooltip(subName, {
            permanent: true,
            direction: 'center',
            className: 'fmo-subbasin-label',
            pane: 'fmoLabelPane'
          });
        } else if (key === 'state' && window.biharCensusData) {
          let distName = feature.properties.D_NAME || feature.properties.dtname || "";
          const nameMapping = {
            Purnia: "PURNEA", Munger: "MONGHYR", "Kaimur (Bhabua)": "BHABUA", Kaimur: "BHABUA", Jehanabad: "JAHANABAD", "Purba Champaran": "EAST CHAMPARAN", "Pashchim Champaran": "WEST CHAMPARAN", "East Champaran": "EAST CHAMPARAN", East_Champaran: "EAST CHAMPARAN", "West Champaran": "WEST CHAMPARAN", West_Champaran: "WEST CHAMPARAN", Khagaria: "KHAGARIA", Lakhisarai: "LAKHISARAI", Sheikhpura: "SHEIKHPURA", Aurangabad: "AURANGABAD", Begusarai: "BEGUSARAI", Bhojpur: "BHOJPUR", Buxar: "BUXAR", Darbhanga: "DARBHANGA", Gaya: "GAYA", Gopalganj: "GOPALGANJ", Jamui: "JAMUI", Katihar: "KATIHAR", Kishanganj: "KISHANGANJ", Madhepura: "MADHEPURA", Madhubani: "MADHUBANI", Muzaffarpur: "MUZAFFARPUR", Nalanda: "NALANDA", Nawada: "NAWADA", Patna: "PATNA", Rohtas: "ROHTAS", Saharsa: "SAHARSA", Samastipur: "SAMASTIPUR", Saran: "SARAN", Sitamarhi: "SITAMARHI", Siwan: "SIWAN", Supaul: "SUPAUL", Vaishali: "VAISHALI", Araria: "ARARIA", Arwal: "ARWAL", Banka: "BANKA", Bhagalpur: "BHAGALPUR", Sheohar: "SHEOHAR",
          };
          if (nameMapping[distName]) distName = nameMapping[distName];
          const cData = window.biharCensusData[distName.trim().toUpperCase()];
          
          if (cData) {
            popupContent += `<b>District:</b> ${distName.toUpperCase()}<br>`;
            popupContent += `<b>Population:</b> ${cData.population.toLocaleString()}<br>`;
            popupContent += `<b>Density:</b> ${cData.density} per sq km<br>`;
            popupContent += `<b>Sex Ratio:</b> ${cData.sexRatio}<br>`;
            popupContent += `<b>Literacy:</b> ${cData.literacy}<br>`;
            popupContent += `<b>Growth:</b> ${cData.increase}<br>`;
          }
          popupContent += `</div>`;
          layer.bindPopup(popupContent);
        } else if (feature.properties) {
          for (const prop in feature.properties) {
            const val = feature.properties[prop];
            if (val !== null && val !== undefined && val !== '' && !prop.startsWith('MME_') && !prop.startsWith('GFS_') && !prop.startsWith('GEFS_')) {
              popupContent += `<b>${prop}:</b> ${val}<br>`;
            }
          }
          popupContent += `</div>`;
          layer.bindPopup(popupContent);
        }

        // 2. Hover Highlight Effect
        layer.on({
          mouseover: (e) => {
            const l = e.target;
            if (key === 'fmo_patna') {
              l.setStyle({ weight: 2.5, color: '#0f172a', fillOpacity: 0.85 });
            } else {
              l.setStyle({ weight: 3, fillOpacity: (key === 'state' ? 0.9 : 0.15), color: (key === 'state' ? '#000' : geoJsonConfigs[key].color) });
              if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) {
                l.bringToFront();
              }
            }
          },
          mouseout: (e) => {
            geoJsonLayers[key].resetStyle(e.target);
          },
        });
      },
    });

    geoJsonLayers[key] = layer;

    if (typeof hideLoading === "function") hideLoading();
    return layer;
  } catch (err) {
    if (typeof hideLoading === "function") hideLoading();
    console.error(`Error loading GeoJSON for [${key}]:`, err);
    
    // Display a non-blocking toast warning at top center
    const container = document.getElementById("mapNotificationContainer") || (() => {
      const div = document.createElement("div");
      div.id = "mapNotificationContainer";
      div.style.cssText = "position: fixed; top: 20px; left: 50%; transform: translateX(-50%); z-index: 999999; display: flex; flex-direction: column; gap: 10px; pointer-events: none;";
      document.body.appendChild(div);
      return div;
    })();
    const toast = document.createElement("div");
    toast.style.cssText = `
      background: linear-gradient(135deg, #e74c3c, #c0392b);
      color: #fff; padding: 10px 20px; border-radius: 8px; font-family: system-ui, -apple-system, sans-serif;
      font-size: 13px; font-weight: 600; box-shadow: 0 4px 15px rgba(0,0,0,0.2);
      display: flex; align-items: center; gap: 8px; pointer-events: auto;
      animation: slideInDown 0.3s ease-out;
    `;
    toast.innerHTML = `<i class="fas fa-exclamation-triangle"></i> Sub-Districts layer not found on server (14.8 MB file might not be uploaded).`;
    container.appendChild(toast);
    setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 4000);

    return null;
  }
}

// --- Dynamic Legend Control (reads from censusConfig in index.html) ---
let censusLegendControl = null;

function addCensusLegend() {
  // This is a shortcut for density - real dynamic legend is addDynamicCensusLegend
  addDynamicCensusLegend('density');
}

window.addDynamicCensusLegend = function(tabKey) {
  if (censusLegendControl && map) {
    map.removeControl(censusLegendControl);
    censusLegendControl = null;
  }
  if (!map) return;
  
  // censusConfig is defined in the inline script in index.html
  const cfg = (typeof censusConfig !== 'undefined') ? censusConfig[tabKey] : null;
  if (!cfg) return;
  
  censusLegendControl = L.control({ position: 'bottomright' });
  censusLegendControl.onAdd = function () {
    const div = L.DomUtil.create('div', 'info legend census-legend');
    div.style.cssText = "background: white; padding: 12px 14px; border-radius: 10px; box-shadow: 0 4px 20px rgba(0,0,0,0.25); line-height: 1.7; font-size: 12px; color: #333; font-family: 'Inter',sans-serif; min-width: 160px; border-top: 3px solid " + cfg.tabColor + ";";
    div.innerHTML = '<div style="font-weight:700; font-size:13px; margin-bottom:4px; color:' + cfg.tabColor + '"><i class="' + cfg.icon + '"></i> ' + cfg.label.split('(')[0].trim() + '</div>';
    div.innerHTML += '<div style="font-size:10px; color:#888; margin-bottom:8px;">' + (cfg.unit ? 'Unit: ' + cfg.unit : 'Census 2011') + '</div>';
    
    const { grades, labels, colors } = cfg;
    for (let i = 0; i < grades.length; i++) {
      div.innerHTML +=
        '<div style="display:flex; align-items:center; margin-bottom:4px;">' +
        '<i style="background:' + colors[i] + '; width:16px; height:16px; border-radius:3px; display:inline-block; margin-right:7px; border:1px solid rgba(0,0,0,0.15); flex-shrink:0;"></i>' +
        '<span>' + labels[i] + '</span></div>';
    }
    
    // Prevent map click events on the legend
    L.DomEvent.disableClickPropagation(div);
    return div;
  };
  censusLegendControl.addTo(map);
};

function removeCensusLegend() {
  if (censusLegendControl && map) {
    map.removeControl(censusLegendControl);
    censusLegendControl = null;
  }
}
// Export for use in modal script
window.removeCensusLegend = removeCensusLegend;

// --- FMO Patna Floating Legend Control ---
let fmoLegendControl = null;

function addFmoLegend() {
  if (fmoLegendControl && map) {
    map.removeControl(fmoLegendControl);
    fmoLegendControl = null;
  }
  if (!map) return;

  fmoLegendControl = L.control({ position: 'bottomleft' });
  fmoLegendControl.onAdd = function () {
    const div = L.DomUtil.create('div', 'info legend fmo-legend');
    div.style.cssText = `
      background: rgba(255, 255, 255, 0.96);
      backdrop-filter: blur(8px);
      padding: 10px 14px;
      border-radius: 10px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.2);
      font-size: 11px;
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
      color: #1e293b;
      min-width: 170px;
      max-width: 220px;
      border-left: 4px solid #3498db;
      line-height: 1.4;
      margin-bottom: 25px;
    `;

    const subbasins = [
      { name: "Gandak / Nepal", color: "#65c4e3" },
      { name: "Bagmati Adhwara", color: "#d5e735" },
      { name: "Kosi / Nepal", color: "#93db53" },
      { name: "Mahananda", color: "#64deca" },
      { name: "Chandan", color: "#34cf6f" },
      { name: "Kiul", color: "#cd0d80" },
      { name: "Punpun / Dhab Nadi", color: "#8478e0" },
      { name: "Sone", color: "#ba68c8" }
    ];

    let html = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; border-bottom:1px solid #e2e8f0; padding-bottom:4px;">
        <span style="font-weight:700; font-size:12px; color:#0f172a;"><i class="fas fa-water" style="color:#3498db; margin-right:5px;"></i>FMO Basins</span>
        <button onclick="removeFmoLegend()" style="border:none; background:transparent; cursor:pointer; color:#94a3b8; font-size:14px; line-height:1; padding:0 2px;" title="Close Legend">&times;</button>
      </div>
      <div style="display:grid; grid-template-columns:1fr; gap:4px; max-height:160px; overflow-y:auto;">
    `;

    subbasins.forEach(sb => {
      html += `
        <div style="display:flex; align-items:center; gap:7px;">
          <span style="width:13px; height:13px; border-radius:3px; background:${sb.color}; border:1px solid rgba(0,0,0,0.25); flex-shrink:0;"></span>
          <span style="font-weight:600; font-size:11px; color:#334155;">${sb.name}</span>
        </div>
      `;
    });

    html += `</div>`;
    div.innerHTML = html;
    L.DomEvent.disableClickPropagation(div);
    return div;
  };
  fmoLegendControl.addTo(map);
}

function removeFmoLegend() {
  if (fmoLegendControl && map) {
    map.removeControl(fmoLegendControl);
    fmoLegendControl = null;
  }
}
window.removeFmoLegend = removeFmoLegend;

// Synchronize Bihar district display so FMO background colors shine through while keeping borders & labels crisp on top
function setDistrictsFmoDisplay(enable) {
  if (typeof districtLayers !== 'undefined' && districtLayers) {
    for (const id in districtLayers) {
      const dLayer = districtLayers[id];
      if (!dLayer) continue;
      const isSelected = (typeof selectedDistricts !== 'undefined' && Array.isArray(selectedDistricts) && selectedDistricts.includes(id));
      if (!isSelected) {
        if (enable) {
          dLayer.setStyle({
            fillOpacity: 0.08,
            weight: 1.6,
            color: '#000000',
          });
        } else {
          dLayer.setStyle({
            fillColor: (typeof getDistrictRegionColor === 'function' ? getDistrictRegionColor(id) : '#3388ff'),
            fillOpacity: 0.3,
            weight: 1.5,
            color: '#000000',
          });
        }
      }
      if (enable && dLayer.bringToFront) {
        dLayer.bringToFront();
      }
    }
  }
}
window.setDistrictsFmoDisplay = setDistrictsFmoDisplay;

// UI Trigger: Toggle visibility and trigger fetch if needed
window.toggleCustomGeoJson = async function (key, isChecked) {
  if (typeof map === "undefined" || !map) return;

  if (isChecked) {
    const layer = await loadGeoJsonLayer(key);
    if (layer) {
      layer.addTo(map);

      // Keep map view perfectly stable — do NOT fitBounds to individual layer extents!
      // All layers (District HQ, Sub-District HQ, Sub-Districts, FMO Patna, NH, Railways, Water)
      // are overlays that naturally fit inside the Bihar state boundary.
      // Calling fitBounds on each layer caused the map to abruptly jump and change sizes.
      try {
        if (!map.getCenter() && (window.globalBiharBounds || window.biharBounds)) {
          map.fitBounds(window.globalBiharBounds || window.biharBounds, { padding: [5, 5] });
        } else if (typeof map.invalidateSize === "function") {
          map.invalidateSize();
        }
      } catch (bErr) {
        console.warn("Map view sync error for layer:", key, bErr);
      }

      if (key === 'state') addCensusLegend(); // Show Legend
      if (key === 'fmo_patna') {
        addFmoLegend();
        setDistrictsFmoDisplay(true);
      }
      
    } else {
      const chk = document.getElementById(`gj_chk_${key}`);
      if (chk) chk.checked = false; // reset UI if failed
      isChecked = false;
      if (typeof window.updateIconButtonState === "function") {
        window.updateIconButtonState(key, false);
      }
    }
  } else {
    if (geoJsonLayers[key] && map.hasLayer(geoJsonLayers[key])) {
      map.removeLayer(geoJsonLayers[key]);
      
      if (key === 'state') removeCensusLegend(); // Hide Legend
      if (key === 'fmo_patna') {
        removeFmoLegend();
        setDistrictsFmoDisplay(false);
      }
    }
  }

  if (typeof window.updateIconButtonState === "function") {
    window.updateIconButtonState(key, isChecked);
  }
};

// UI Trigger: Live update of color and opacity
window.updateGeoJsonStyle = function (key) {
  geoJsonConfigs[key].color = document.getElementById(`gj_col_${key}`).value;
  geoJsonConfigs[key].opacity = parseFloat(
    document.getElementById(`gj_op_${key}`).value,
  );

  const wtEl = document.getElementById(`gj_wt_${key}`);
  if (wtEl) {
    geoJsonConfigs[key].weight = parseFloat(wtEl.value);
  }

  if (geoJsonLayers[key]) {
    geoJsonLayers[key].eachLayer((layer) => {
      if (layer instanceof L.CircleMarker) {
        layer.setRadius(3 + geoJsonConfigs[key].weight);
        layer.setStyle({
          fillColor: geoJsonConfigs[key].color,
          fillOpacity: 0.8,
        });
      } else if (layer.setStyle) {
        if (key === 'fmo_patna') {
          const subName = layer.feature && layer.feature.properties ? (layer.feature.properties.SUBBASIN || '') : '';
          layer.setStyle({
            fillColor: getFmoSubbasinColor(subName),
            fillOpacity: geoJsonConfigs[key].opacity,
            weight: geoJsonConfigs[key].weight,
            color: '#2c3e50'
          });
        } else {
          layer.setStyle(getGeoJsonStyle(key, layer.feature));
        }
      }
    });
  }

  // Also update the icon button's text/color to match the new color configuration
  const chk = document.getElementById(`gj_chk_${key}`);
  if (chk && typeof window.updateIconButtonState === "function") {
    window.updateIconButtonState(key, chk.checked);
  }
};

// Quick Toggle via Icon Button Click
window.toggleGeoJsonViaIcon = function (key) {
  const chk = document.getElementById(`gj_chk_${key}`);
  let isChecked;
  if (chk) {
    chk.checked = !chk.checked;
    isChecked = chk.checked;
  } else {
    // Fallback for pages without checkboxes (like maps.html)
    isChecked = !(geoJsonLayers && geoJsonLayers[key] && typeof map !== 'undefined' && map.hasLayer(geoJsonLayers[key]));
  }
  
  if (typeof window.toggleCustomGeoJson === "function") {
    window.toggleCustomGeoJson(key, isChecked);
  }
};

// Sync Icon Button State (color, border, active style)
window.updateIconButtonState = function (key, isChecked) {
  const btn = document.getElementById(`gj_icon_btn_${key}`);
  if (btn) {
    const configColor = geoJsonConfigs[key].color;
    if (isChecked) {
      btn.style.background = configColor;
      btn.style.color = "#ffffff";
      btn.style.borderColor = configColor;
      btn.style.boxShadow = "0 2px 6px rgba(0,0,0,0.15)";
    } else {
      btn.style.background = "#ffffff";
      btn.style.color = configColor;
      btn.style.borderColor = "#cccccc";
      btn.style.boxShadow = "none";
    }
  }
};

// Toggle GeoJSON Quick Action Toolbar visibility
window.toggleGeoJsonQuickBar = function (show) {
  const bar = document.getElementById("geojsonQuickBar");
  if (bar) {
    bar.style.display = show ? "flex" : "none";
  }
};
