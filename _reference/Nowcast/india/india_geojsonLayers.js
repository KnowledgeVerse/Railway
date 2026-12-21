// india/india_geojsonLayers.js
// Dynamic GeoJSON Layer Management System — India Level
// Used by Indian_maps.html

const geoJsonLayers = {
  states: null,
  districts: null,
  subdistricts: null,
  railways: null,
  nh: null,
  water_areas: null,
  water_lines: null,
  police: null,
  energy: null,
  basin: null,
  parlimentary: null,
};
window.indiaGeoJsonLayers = geoJsonLayers;

// Configuration for each layer
const geoJsonConfigs = {
  states: {
    name: "India States",
    url: ["india/INDIA_STATES.geojson"],
    color: "#2c3e50",
    opacity: 0.85,
    weight: 1.5,
    fillOpacity: 0.08,
  },
  districts: {
    name: "India Districts",
    url: ["india/INDIA_DISTRICTS.geojson"],
    color: "#8e44ad",
    opacity: 0.8,
    weight: 1.0,
    fillOpacity: 0,
  },
  subdistricts: {
    name: "India Sub-Districts",
    url: ["india/INDIAN_SUB_DISTRICTS.geojson"],
    color: "#34495e",
    opacity: 0.8,
    weight: 0.8,
    fillOpacity: 0,
  },
  railways: {
    name: "Indian Railways",
    url: ["india/INDIAN_RAILWAYS.geojson"],
    color: "#616161",
    opacity: 0.85,
    weight: 1.5,
    fillOpacity: 0,
  },
  nh: {
    name: "National Highways",
    url: ["india/INDIA_NATIONAL_HIGHWAY.geojson"],
    color: "#e53935",
    opacity: 0.8,
    weight: 1.8,
    fillOpacity: 0,
  },
  water_areas: {
    name: "Water Areas",
    url: ["india/INDIA_water_areas_dcw.geojson"],
    color: "#3498db",
    opacity: 0.8,
    weight: 1.2,
    fillOpacity: 0.35,
  },
  water_lines: {
    name: "Water Lines / Rivers",
    url: ["india/INDIA_water_lines_dcw.geojson"],
    color: "#2980b9",
    opacity: 0.85,
    weight: 1.2,
    fillOpacity: 0,
  },
  police: {
    name: "Police Stations",
    url: ["india/INDIA_POLICE_STATIONS.geojson"],
    color: "#c0392b",
    opacity: 1.0,
    weight: 2,
    fillOpacity: 0.9,
  },
  energy: {
    name: "Energy Plants",
    url: ["india/INDIA_ENERGY_PLANTS.geojson"],
    color: "#f39c12",
    opacity: 1.0,
    weight: 2,
    fillOpacity: 0.9,
  },
  basin: {
    name: "River Basin",
    url: ["india/INDIA_All_Basin_Map.geojson"],
    color: "#1abc9c",
    opacity: 0.7,
    weight: 1.5,
    fillOpacity: 0.1,
  },
  parlimentary: {
    name: "Parliamentary Boundaries",
    url: ["india/INDIA_PARLIMENTARY_BOUNDARIES.json"],
    color: "#e67e22",
    opacity: 0.8,
    weight: 1.2,
    fillOpacity: 0,
  },
};

// Helper: Generate style for a layer
function getGeoJsonStyle(key) {
  const cfg = geoJsonConfigs[key];
  return {
    color: cfg.color,
    weight: cfg.weight,
    opacity: cfg.opacity,
    fillColor: cfg.color,
    fillOpacity: cfg.fillOpacity !== undefined ? cfg.fillOpacity : 0,
  };
}

// Core Function: Load layer dynamically (Lazy Load)
async function loadGeoJsonLayer(key) {
  if (geoJsonLayers[key]) return geoJsonLayers[key];

  try {
    if (typeof showLoading === "function") showLoading();

    const urls = Array.isArray(geoJsonConfigs[key].url)
      ? geoJsonConfigs[key].url
      : [geoJsonConfigs[key].url];

    let response;
    for (const u of urls) {
      response = await fetch(u);
      if (response.ok) break;
    }

    if (!response || !response.ok)
      throw new Error("HTTP Error: " + (response ? response.status : "Not Found"));

    const data = await response.json();
    if (key === 'states') window.indiaStatesGeoJSON = data;
    if (key === 'districts') window.indiaDistrictsGeoJSON = data;

    const layer = L.geoJSON(data, {
      style: () => getGeoJsonStyle(key),
      pointToLayer: (feature, latlng) => {
        const cfg = geoJsonConfigs[key];
        let radius = 4;
        let iconColor = cfg.color;

        if (key === 'energy') {
          const fuelType = (feature.properties.primary_fu || feature.properties.fuel || '').toLowerCase();
          if (fuelType.includes('solar')) iconColor = '#f39c12';
          else if (fuelType.includes('wind')) iconColor = '#3498db';
          else if (fuelType.includes('hydro')) iconColor = '#1abc9c';
          else if (fuelType.includes('nuclear')) iconColor = '#9b59b6';
          else if (fuelType.includes('coal')) iconColor = '#7f8c8d';
          radius = 5;
        } else if (key === 'police') {
          radius = 3;
        }

        return L.circleMarker(latlng, {
          radius,
          fillColor: iconColor,
          color: "#fff",
          weight: 1,
          opacity: 1,
          fillOpacity: 0.85,
        });
      },
      onEachFeature: (feature, lyr) => {
        const cfg = geoJsonConfigs[key];
        let popupContent = '<div style="font-size:13px; max-height:220px; overflow-y:auto; font-family:Inter,sans-serif;">'
          + '<strong style="color:' + cfg.color + '; border-bottom:1px solid #ccc; display:block; padding-bottom:4px; margin-bottom:6px;">'
          + cfg.name + '</strong>';

        if (feature.properties) {
          for (const prop in feature.properties) {
            if (feature.properties[prop] !== null && feature.properties[prop] !== undefined) {
              popupContent += '<b>' + prop + ':</b> ' + feature.properties[prop] + '<br>';
            }
          }
        }
        popupContent += '</div>';
        lyr.bindPopup(popupContent, { maxWidth: 280 });

        lyr.on({
          mouseover: (e) => {
            const l = e.target;
            if (l.setStyle) {
              l.setStyle({
                weight: cfg.weight + 1.5,
                fillOpacity: Math.min((cfg.fillOpacity || 0) + 0.2, 0.9),
                color: cfg.color,
              });
              if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) l.bringToFront();
            }
          },
          mouseout: (e) => {
            if (geoJsonLayers[key]) geoJsonLayers[key].resetStyle(e.target);
          },
        });
      },
    });

    geoJsonLayers[key] = layer;
    if (typeof hideLoading === "function") hideLoading();
    return layer;
  } catch (err) {
    if (typeof hideLoading === "function") hideLoading();
    console.error("[India GeoJSON] Error loading [" + key + "]:", err);

    const container = document.getElementById("mapNotificationContainer") || (() => {
      const div = document.createElement("div");
      div.id = "mapNotificationContainer";
      div.style.cssText = "position:fixed; top:20px; left:50%; transform:translateX(-50%); z-index:999999; display:flex; flex-direction:column; gap:10px; pointer-events:none;";
      document.body.appendChild(div);
      return div;
    })();
    const toast = document.createElement("div");
    toast.style.cssText = 'background:linear-gradient(135deg,#e74c3c,#c0392b); color:#fff; padding:10px 20px; border-radius:8px;'
      + 'font-family:system-ui,sans-serif; font-size:13px; font-weight:600; box-shadow:0 4px 15px rgba(0,0,0,0.2);'
      + 'display:flex; align-items:center; gap:8px; pointer-events:auto;';
    toast.innerHTML = '<i class="fas fa-exclamation-triangle"></i> Layer "' + geoJsonConfigs[key].name + '" could not be loaded (file may be too large or missing).';
    container.appendChild(toast);
    setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 5000);
    return null;
  }
}

// UI Trigger: Toggle visibility
window.toggleIndiaGeoJson = async function (key, isChecked) {
  if (typeof map === "undefined" || !map) return;

  if (isChecked) {
    const layer = await loadGeoJsonLayer(key);
    if (layer) {
      layer.addTo(map);
      if (['states', 'districts', 'parlimentary', 'basin'].includes(key)) {
        map.fitBounds(layer.getBounds(), { padding: [20, 20] });
      }
    } else {
      const chk = document.getElementById("india_chk_" + key);
      if (chk) chk.checked = false;
      isChecked = false;
      updateIndiaIconBtnState(key, false);
    }
  } else {
    if (geoJsonLayers[key] && map.hasLayer(geoJsonLayers[key])) {
      map.removeLayer(geoJsonLayers[key]);
    }
  }
  updateIndiaIconBtnState(key, isChecked);
};

// Quick Toggle via Icon Button Click
window.toggleIndiaGeoJsonViaIcon = function (key) {
  const chk = document.getElementById("india_chk_" + key);
  let isChecked;
  if (chk) {
    chk.checked = !chk.checked;
    isChecked = chk.checked;
  } else {
    isChecked = !(geoJsonLayers && geoJsonLayers[key] && typeof map !== 'undefined' && map.hasLayer(geoJsonLayers[key]));
  }
  window.toggleIndiaGeoJson(key, isChecked);
};

// Sync Icon Button State
function updateIndiaIconBtnState(key, isChecked) {
  const btn = document.getElementById("india_icon_btn_" + key);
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
}

// Load default States layer on startup
window.loadIndiaDefaultLayer = async function () {
  if (typeof map === "undefined" || !map) {
    setTimeout(window.loadIndiaDefaultLayer, 400);
    return;
  }
  const layer = await loadGeoJsonLayer('states');
  if (layer) {
    layer.addTo(map);
    updateIndiaIconBtnState('states', true);
    const chk = document.getElementById('india_chk_states');
    if (chk) chk.checked = true;
  }
};
