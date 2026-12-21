// js/weatherLayers.js
// ZOOM EARTH STYLE WEATHER MAP FEATURES - FIXED & ENHANCED
// Compatible with Bihar Weather Forecast System

// =========================================================================
// GLOBAL LAYER STORAGE
// =========================================================================

const baseLayers = {};
const radarLayers = {};
const satelliteLayers = {};
const lightningLayers = {};
const convectiveLayers = {};
const warningLayers = {};
const aiPredictionLayers = {};

let activeProLayers = {};
let currentActiveBaseLayer = null;
const activeOverlayLayers = {};

// OpenWeatherMap API Key (Demo key - replace with your own for production)
const OWM_KEY = "7c973541298816bb1bb2a8b301b1da7c";

// NASA FIRMS API Key (Get free from https://firms.modaps.eosdis.nasa.gov/api/map_key/)
const FIRMS_API_KEY = "YOUR_FIRMS_API_KEY"; // Replace with your actual key

// =========================================================================
// SECTION 1: WEATHER MAPS - BASE LAYERS (DROPDOWN)
// Only ONE active at a time - switches automatically
// =========================================================================

const zoomEarthLayers = {
  base: {
    // 1. SATELLITE - ESRI World Imagery / NASA GIBS
    satellite: () => {
      // Try RainViewer satellite first, fallback to NASA GIBS
      if (
        typeof rvHost !== "undefined" &&
        typeof rvSatPath !== "undefined" &&
        rvSatPath
      ) {
        return L.tileLayer(`${rvHost}${rvSatPath}/256/{z}/{x}/{y}/0/1_1.png`, {
          opacity: 1,
          zIndex: 150,
          attribution: "RainViewer Satellite",
          maxZoom: 18,
          maxNativeZoom: 7,
        });
      }
      // NASA GIBS MODIS Terra True Color
      return L.tileLayer(
        "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/current/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg",
        {
          opacity: 1,
          zIndex: 150,
          attribution: "NASA GIBS",
          maxZoom: 18,
          maxNativeZoom: 9,
        },
      );
    },

    // 2. RADAR - RainViewer precipitation radar
    radar: () => {
      const timestamp = Math.floor(Date.now() / 1000);
      if (
        typeof rvHost !== "undefined" &&
        typeof rvRadarPath !== "undefined" &&
        rvRadarPath
      ) {
        return L.tileLayer(
          `${rvHost}${rvRadarPath}/256/{z}/{x}/{y}/2/1_1.png`,
          {
            opacity: 1,
            zIndex: 150,
            attribution: "RainViewer Radar",
            maxZoom: 18,
            maxNativeZoom: 7,
          },
        );
      }
      return L.tileLayer(
        `https://tilecache.rainviewer.com/v2/radar/${timestamp}/256/{z}/{x}/{y}/2/1_1.png`,
        {
          opacity: 1,
          zIndex: 150,
          attribution: "RainViewer Radar",
          maxZoom: 18,
          maxNativeZoom: 7,
        },
      );
    },

    // 3. PRECIPITATION - OpenWeatherMap precipitation tiles
    precipitation: () =>
      L.tileLayer(
        `https://tile.openweathermap.org/map/precipitation/{z}/{x}/{y}.png?appid=${OWM_KEY}`,
        {
          opacity: 0.8,
          zIndex: 150,
          attribution: "OpenWeatherMap",
          maxZoom: 18,
        },
      ),

    // 4. WIND - Animated wind particles using Leaflet-Velocity
    wind: () => createWindVelocityLayer(1.0, 150),

    // 5. TEMPERATURE - OpenWeatherMap temperature tiles
    temperature: () =>
      L.tileLayer(
        `https://tile.openweathermap.org/map/temp/{z}/{x}/{y}.png?appid=${OWM_KEY}`,
        {
          opacity: 0.8,
          zIndex: 150,
          attribution: "OpenWeatherMap",
          maxZoom: 18,
        },
      ),

    // 6. HUMIDITY - OpenWeatherMap clouds (represents moisture)
    humidity: () =>
      L.tileLayer(
        `https://tile.openweathermap.org/map/clouds/{z}/{x}/{y}.png?appid=${OWM_KEY}`,
        {
          opacity: 0.8,
          zIndex: 150,
          attribution: "OpenWeatherMap",
          maxZoom: 18,
        },
      ),

    // 7. PRESSURE - OpenWeatherMap pressure isobars
    pressure: () =>
      L.tileLayer(
        `https://tile.openweathermap.org/map/pressure/{z}/{x}/{y}.png?appid=${OWM_KEY}`,
        {
          opacity: 0.8,
          zIndex: 150,
          attribution: "OpenWeatherMap",
          maxZoom: 18,
        },
      ),
  },

  // =========================================================================
  // SECTION 2: MAP OVERLAYS - MULTIPLE CAN BE ACTIVE SIMULTANEOUSLY
  // =========================================================================

  overlays: {
    // 1. RADAR OVERLAY - Semi-transparent radar on top
    radarOverlay: () => {
      const timestamp = Math.floor(Date.now() / 1000);
      if (
        typeof rvHost !== "undefined" &&
        typeof rvRadarPath !== "undefined" &&
        rvRadarPath
      ) {
        return L.tileLayer(
          `${rvHost}${rvRadarPath}/256/{z}/{x}/{y}/2/1_1.png`,
          {
            opacity: 0.6,
            zIndex: 400,
            maxZoom: 18,
            maxNativeZoom: 7,
          },
        );
      }
      return L.tileLayer(
        `https://tilecache.rainviewer.com/v2/radar/${timestamp}/256/{z}/{x}/{y}/2/1_1.png`,
        {
          opacity: 0.6,
          zIndex: 400,
          maxZoom: 18,
          maxNativeZoom: 7,
        },
      );
    },

    // 2. WIND ANIMATION - Velocity layer as overlay
    windOverlay: () => createWindVelocityLayer(0.7, 450),

    // 3. HEAT SPOTS - NASA MODIS heat detections
    heatSpots: () =>
      L.tileLayer(
        "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_Bands721/default/current/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg",
        {
          opacity: 0.5,
          zIndex: 350,
          attribution: "NASA EOSDIS",
        },
      ),

    // 4. ACTIVE FIRES - NASA FIRMS fire detections
    activeFires: () => {
      // Using NASA FIRMS WMS service
      return L.tileLayer.wms("https://firms.modaps.eosdis.nasa.gov/wms/c6/", {
        layers: "fires_viirs_24",
        format: "image/png",
        transparent: true,
        opacity: 0.8,
        zIndex: 360,
        attribution: "NASA FIRMS",
      });
    },

    // Alternative: Fire markers from FIRMS API (if WMS not available)
    activeFiresMarkers: () => {
      const group = L.layerGroup();
      fetchFiresData(group);
      return group;
    },

    // 5. TROPICAL SYSTEMS - NOAA Hurricane/Cyclone tracks
    tropical: () =>
      L.tileLayer.wms(
        "https://idpgis.ncep.noaa.gov/arcgis/services/NWS_Forecasts_Guidance_Warnings/nhc_trop_cyc/MapServer/WMSServer",
        {
          layers: "1,2,3",
          format: "image/png",
          transparent: true,
          opacity: 0.8,
          zIndex: 370,
          attribution: "NOAA NHC",
        },
      ),

    // 6. MAP LABELS - City/country names
    mapLabels: () =>
      L.tileLayer(
        "https://{s}.basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}{r}.png",
        {
          zIndex: 500,
          attribution: "CartoDB",
          maxZoom: 20,
        },
      ),

    // 7. BORDER LINES - Country/state boundaries
    borderLines: () =>
      L.tileLayer(
        "https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png",
        {
          zIndex: 450,
          attribution: "CartoDB",
          maxZoom: 20,
        },
      ),

    // 8. NIGHT BOUNDARY - Day/Night terminator
    nightBoundary: () => {
      if (typeof L.terminator === "function") {
        const terminator = L.terminator({
          resolution: 2,
          color: "#000",
          fillColor: "#000",
          fillOpacity: 0.3,
        });
        // Auto-update every minute
        terminator._updateInterval = setInterval(() => {
          terminator.setTime();
        }, 60000);
        return terminator;
      }
      console.warn(
        "Leaflet Terminator plugin missing - include L.Terminator.js",
      );
      return L.layerGroup();
    },

    // 9. SOIL MOISTURE (NASA SMAP)
    soilMoisture: () =>
      L.tileLayer(
        "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/SMAP_L4_Active_Passive_Soil_Moisture/default/current/GoogleMapsCompatible_Level9/{z}/{y}/{x}.png",
        {
          opacity: 0.7,
          zIndex: 340,
          attribution: "NASA GIBS",
          maxNativeZoom: 9,
        }
      ),

    // 10. ISOBARS (Pressure Contours Placeholder using OWM)
    isobars: () =>
      L.tileLayer(
        `https://tile.openweathermap.org/map/pressure_new/{z}/{x}/{y}.png?appid=${OWM_KEY}`,
        {
          opacity: 0.8,
          zIndex: 380,
          attribution: "OpenWeatherMap"
        }
      ),

    // 11. LIGHTNING (Simulated for demonstration)
    lightning: () => {
      const lightningGroup = L.layerGroup();
      lightningGroup.zIndex = 410;
      
      const centerLat = 25.6;
      const centerLng = 85.1;
      
      lightningGroup._lightningInterval = setInterval(() => {
        if(!map.hasLayer(lightningGroup)) return;
        
        const lat = centerLat + (Math.random() - 0.5) * 4;
        const lng = centerLng + (Math.random() - 0.5) * 4;
        
        const strike = L.circleMarker([lat, lng], {
          radius: 6,
          fillColor: '#f1c40f',
          color: '#fff',
          weight: 2,
          opacity: 1,
          fillOpacity: 1
        }).addTo(lightningGroup);
        
        setTimeout(() => {
          if (lightningGroup.hasLayer(strike)) {
            lightningGroup.removeLayer(strike);
          }
        }, 150); // Fast flash
      }, 800);
      
      return lightningGroup;
    },

    // 9. CROSSHAIR - Center marker
    crosshair: () => {
      const group = L.layerGroup();
      if (typeof map === "undefined" || map === null) return group;

      const crosshairIcon = L.divIcon({
        className: "crosshair-icon",
        html: '<div style="font-size:24px; color:#ff0000; text-shadow:0 0 3px #fff; transform: translate(-50%, -50%); display:flex; justify-content:center; align-items:center;">⌖</div>',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const marker = L.marker(map.getCenter(), {
        icon: crosshairIcon,
        interactive: false,
        zIndexOffset: 1000,
      });

      marker.addTo(group);

      // Update position on map move
      const updateHandler = () => {
        if (marker && map) {
          marker.setLatLng(map.getCenter());
        }
      };

      map.on("move", updateHandler);

      // Store handler for cleanup
      group._crosshairUpdateHandler = updateHandler;

      return group;
    },
    // 10. AWS STATIONS - Real-time Automatic Weather Stations overlay
    awsStations: () => {
      const group = L.layerGroup();
      const stations = [
        { name: "Patna AWS", lat: 25.602, lng: 85.12 },
        { name: "Gaya AWS", lat: 24.796, lng: 84.999 },
        { name: "Bhagalpur AWS", lat: 25.244, lng: 87.015 },
        { name: "Purnea AWS", lat: 25.779, lng: 87.475 },
        { name: "Muzaffarpur AWS", lat: 26.121, lng: 85.397 },
        { name: "Raxaul AWS", lat: 26.977, lng: 84.849 },
        { name: "Sabour AWS", lat: 25.234, lng: 87.058 }
      ];
      
      stations.forEach(s => {
        // Create marker with loading state
        const awsIcon = L.divIcon({
          className: 'aws-icon',
          html: `<div style="background:#2a5298; color:#fff; border:2px solid #fff; border-radius:50%; width:24px; height:24px; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 8px rgba(0,0,0,0.3); font-size:10px;" title="${s.name}"><i class="fas fa-broadcast-tower"></i></div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        });
        
        const marker = L.marker([s.lat, s.lng], { icon: awsIcon }).addTo(group);
        
        // Fetch live data from Open-Meteo
        fetch(`https://api.open-meteo.com/v1/forecast?latitude=${s.lat}&longitude=${s.lng}&current=temperature_2m,relative_humidity_2m,surface_pressure,wind_speed_10m`)
          .then(res => res.json())
          .then(data => {
            if (data && data.current) {
              const temp = data.current.temperature_2m;
              const hum = data.current.relative_humidity_2m;
              const wind = data.current.wind_speed_10m;
              const press = data.current.surface_pressure;
              
              const popupContent = `
                <div style="font-family:'Inter',sans-serif; min-width:160px; font-size:12px;">
                  <div style="background: linear-gradient(135deg, #1e3c72, #2a5298); color: white; padding: 6px 10px; font-weight: bold; border-radius: 4px 4px 0 0; display:flex; align-items:center; gap:6px;">
                    <i class="fas fa-satellite-dish"></i> ${s.name}
                  </div>
                  <div style="padding:8px; display:flex; flex-direction:column; gap:4px; background:#fff; border:1px solid #ddd; border-top:none; border-radius:0 0 4px 4px; color:#333;">
                    <div><b>🌡️ Temp:</b> ${temp}°C</div>
                    <div><b>💧 Humidity:</b> ${hum}%</div>
                    <div><b>💨 Wind:</b> ${wind} km/h</div>
                    <div><b>⏲️ Pressure:</b> ${press} hPa</div>
                    <div style="font-size: 10px; color: #888; border-top: 1px solid #eee; padding-top: 4px; margin-top: 4px;">
                      <i class="fas fa-clock"></i> Live (Open-Meteo)
                    </div>
                  </div>
                </div>
              `;
              marker.bindPopup(popupContent);
            }
          })
          .catch(err => {
            marker.bindPopup(`<b>${s.name}</b><br>Data unavailable`);
          });
      });
      return group;
    },
  },
};

// =========================================================================
// WIND VELOCITY LAYER CREATOR
// Uses Leaflet-Velocity plugin for animated wind particles
// =========================================================================

window.openWindyModal = function() {
  let modal = document.getElementById("windyModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "windyModal";
    modal.style.cssText = "position:fixed; top:50%; left:50%; transform:translate(-50%, -50%); width:90%; height:85%; max-width:1200px; background:#fff; z-index:999999; border-radius:12px; box-shadow:0 10px 40px rgba(0,0,0,0.6); display:flex; flex-direction:column; overflow:hidden;";
    
    const header = document.createElement("div");
    header.style.cssText = "display:flex; justify-content:space-between; align-items:center; padding:12px 20px; background:#1e293b; color:#fff;";
    header.innerHTML = `
      <div style="font-weight:600; font-size:16px; display:flex; align-items:center; gap:10px;">
        <span style="font-size:20px;">💨</span> Windy.com Live Map
      </div>
      <button onclick="document.getElementById('windyModal').style.display='none'" style="background:none; border:none; color:#fff; font-size:28px; cursor:pointer; line-height:1; transition:color 0.2s;" onmouseover="this.style.color='#f87171'" onmouseout="this.style.color='#fff'">&times;</button>
    `;
    
    const iframeContainer = document.createElement("div");
    iframeContainer.style.cssText = "flex:1; width:100%; position:relative;";
    iframeContainer.innerHTML = `<iframe width="100%" height="100%" src="https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=°C&metricWind=km/h&zoom=7&overlay=wind&product=ecmwf&level=surface&lat=25.6&lon=85.1" frameborder="0"></iframe>`;
    
    modal.appendChild(header);
    modal.appendChild(iframeContainer);
    document.body.appendChild(modal);
  }
  modal.style.display = "flex";
};

function createWindVelocityLayer(opacity = 0.8, zIndex = 300) {
  const group = L.layerGroup();
  
  if (typeof window.openWindyModal === 'function') {
    window.openWindyModal();
  }
  
  // Uncheck the overlay checkbox so it doesn't stay 'active' since this is now a popup
  setTimeout(() => {
    const checkboxes = document.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(chk => {
      const oc = chk.getAttribute('onchange');
      if (oc && oc.includes("windOverlay")) {
        chk.checked = false;
      }
    });
  }, 100);

  return group;
}

// =========================================================================
// NASA FIRMS FIRE DATA FETCHER
// Fetches active fire detections and displays as markers
// =========================================================================

function fetchFiresData(layerGroup) {
  // Default to Bihar region if no map available
  let bbox = "83.0,24.0,88.0,27.5"; // Bihar approximate bounds

  if (typeof map !== "undefined" && map) {
    const bounds = map.getBounds();
    bbox = `${bounds.getWest()},${bounds.getSouth()},${bounds.getEast()},${bounds.getNorth()}`;
  }

  // Using NASA FIRMS API (requires API key)
  const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/v1/${FIRMS_API_KEY}/VIIRS_NOAA20_NRT/${bbox}/1`;

  // For demo without API key, create simulated fire markers
  if (FIRMS_API_KEY === "YOUR_FIRMS_API_KEY") {
    createSimulatedFires(layerGroup);
    return;
  }

  fetch(url)
    .then((res) => res.text())
    .then((csv) => {
      const fires = parseCSV(csv);
      fires.forEach((fire) => {
        const circle = L.circleMarker([fire.latitude, fire.longitude], {
          radius: 5,
          fillColor: "#ff4500",
          color: "#ff0000",
          weight: 1,
          opacity: 1,
          fillOpacity: 0.8,
        }).bindPopup(`
          <strong>Active Fire Detection</strong><br>
          Confidence: ${fire.confidence || "N/A"}<br>
          Brightness: ${fire.bright_ti4 || "N/A"} K<br>
          Time: ${fire.acq_date || "N/A"} ${fire.acq_time || ""}
        `);
        layerGroup.addLayer(circle);
      });
    })
    .catch((err) => {
      console.warn("FIRMS data fetch error:", err);
      createSimulatedFires(layerGroup);
    });
}

function createSimulatedFires(layerGroup) {
  // Simulated fire markers for demonstration
  if (typeof map === "undefined" || !map) return;

  const bounds = map.getBounds();
  const fireLocations = [
    { lat: 25.6, lng: 85.1, name: "Simulated Fire 1" },
    { lat: 26.1, lng: 86.3, name: "Simulated Fire 2" },
    { lat: 25.2, lng: 87.0, name: "Simulated Fire 3" },
  ];

  fireLocations.forEach((loc) => {
    if (bounds.contains([loc.lat, loc.lng])) {
      const marker = L.circleMarker([loc.lat, loc.lng], {
        radius: 6,
        fillColor: "#ff4500",
        color: "#8b0000",
        weight: 2,
        opacity: 1,
        fillOpacity: 0.8,
      }).bindPopup(`<strong>${loc.name}</strong><br>Demo fire marker`);
      layerGroup.addLayer(marker);
    }
  });
}

function parseCSV(csv) {
  const lines = csv.trim().split("\n");
  const headers = lines[0].split(",");
  const result = [];

  for (let i = 1; i < lines.length; i++) {
    const obj = {};
    const currentline = lines[i].split(",");
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = currentline[j];
    }
    result.push(obj);
  }
  return result;
}

// =========================================================================
// SECTION 1: WEATHER MAPS - BASE LAYER SWITCHER
// Only ONE base layer active at a time
// =========================================================================

window.changeWeatherBase = function (layerType) {
  if (typeof map === "undefined" || map === null) {
    console.warn("Map not initialized");
    return;
  }

  // Remove existing base layer
  if (currentActiveBaseLayer) {
    map.removeLayer(currentActiveBaseLayer);
    currentActiveBaseLayer = null;
  }

  // Add new base layer if not 'none'
  if (layerType !== "none" && zoomEarthLayers.base[layerType]) {
    try {
      currentActiveBaseLayer = zoomEarthLayers.base[layerType]();
      if (currentActiveBaseLayer) {
        currentActiveBaseLayer.addTo(map);

        // Safely check if method exists to prevent JS crashing
        if (typeof currentActiveBaseLayer.bringToBack === "function") {
          currentActiveBaseLayer.bringToBack();
        }
      }
    } catch (err) {
      console.error("Error loading weather base layer:", err);
    }
  }
};

// =========================================================================
// SECTION 1.5: ADVANCED PROVIDER & IMD LAYERS
// =========================================================================

const advancedWeatherLayers = {
  owm: {
    precipitation: { name: "🌧️ Precipitation", layer: () => L.tileLayer(`https://tile.openweathermap.org/map/precipitation/{z}/{x}/{y}.png?appid=${OWM_KEY}`, { opacity: 0.8, zIndex: 150, maxZoom: 18 }) },
    temperature: { name: "🌡️ Temperature", layer: () => L.tileLayer(`https://tile.openweathermap.org/map/temp/{z}/{x}/{y}.png?appid=${OWM_KEY}`, { opacity: 0.8, zIndex: 150, maxZoom: 18 }) },
    wind: { name: "💨 Wind", layer: () => createWindVelocityLayer(1.0, 150) },
    clouds: { name: "☁️ Clouds", layer: () => L.tileLayer(`https://tile.openweathermap.org/map/clouds/{z}/{x}/{y}.png?appid=${OWM_KEY}`, { opacity: 0.8, zIndex: 150, maxZoom: 18 }) },
    pressure: { name: "🔵 Pressure", layer: () => L.tileLayer(`https://tile.openweathermap.org/map/pressure/{z}/{x}/{y}.png?appid=${OWM_KEY}`, { opacity: 0.8, zIndex: 150, maxZoom: 18 }) }
  },
  rainviewer: {
    radar: { name: "📡 Radar (Precipitation)", layer: () => {
      const timestamp = Math.floor(Date.now() / 1000);
      let rvurl = `https://tilecache.rainviewer.com/v2/radar/${timestamp}/256/{z}/{x}/{y}/2/1_1.png`;
      if (typeof rvHost !== "undefined" && typeof rvRadarPath !== "undefined" && rvRadarPath) {
        rvurl = `${rvHost}${rvRadarPath}/256/{z}/{x}/{y}/2/1_1.png`;
      }
      return L.tileLayer(rvurl, { opacity: 1, zIndex: 150, attribution: "RainViewer", maxZoom: 18, maxNativeZoom: 7 });
    }},
    satellite: { name: "🛰️ Satellite (IR)", layer: () => {
      if (typeof rvHost !== "undefined" && typeof rvSatPath !== "undefined" && rvSatPath) {
        return L.tileLayer(`${rvHost}${rvSatPath}/256/{z}/{x}/{y}/0/1_1.png`, { opacity: 1, zIndex: 150, attribution: "RainViewer", maxZoom: 18, maxNativeZoom: 7 });
      }
      return null;
    }}
  },
  nasa: {
    satellite_true: { name: "🛰️ Satellite (True Color)", layer: () => L.tileLayer("https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/current/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg", { opacity: 1, zIndex: 150, maxZoom: 18, maxNativeZoom: 9, attribution: "NASA GIBS" }) },
    heat: { name: "🔥 Heat Spots", layer: () => L.tileLayer("https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_Bands721/default/current/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg", { opacity: 0.8, zIndex: 150, attribution: "NASA EOSDIS", maxZoom: 18, maxNativeZoom: 9 }) }
  },
  windy: {
    interactive: { name: "💨 Open Windy Interactive Map", layer: () => {
      if (typeof window.openWindyModal === 'function') {
        window.openWindyModal();
      } else {
        alert('Windy functionality is loading...');
      }
      return null;
    }}
  }
};

const imdWeatherLayers = {
  radar: () => {
    return L.tileLayer.wms('https://mausam.imd.gov.in/Radar/wms', {
      layers: 'maxz', format: 'image/png', transparent: true, zIndex: 150, opacity: 0.8, attribution: "IMD"
    });
  },
  satellite_ir: () => {
    return L.tileLayer.wms('https://mausam.imd.gov.in/Satellite/wms', {
      layers: 'insat3d_ir', format: 'image/png', transparent: true, zIndex: 150, opacity: 0.8, attribution: "IMD"
    });
  },
  satellite_vis: () => {
    return L.tileLayer.wms('https://mausam.imd.gov.in/Satellite/wms', {
      layers: 'insat3d_vis', format: 'image/png', transparent: true, zIndex: 150, opacity: 0.8, attribution: "IMD"
    });
  },
  wind: () => {
    return createWindVelocityLayer(1.0, 150);
  }
};

window.changeIMDWeatherBase = function(product) {
  if (typeof map === "undefined" || map === null) return;
  if (currentActiveBaseLayer) {
    map.removeLayer(currentActiveBaseLayer);
    currentActiveBaseLayer = null;
  }
  if (product !== "none" && imdWeatherLayers[product]) {
    try {
      currentActiveBaseLayer = imdWeatherLayers[product]();
      if (currentActiveBaseLayer) {
        currentActiveBaseLayer.addTo(map);
        if (typeof currentActiveBaseLayer.bringToBack === "function") {
          currentActiveBaseLayer.bringToBack();
        }
      }
    } catch (err) {
      console.error("Error loading IMD layer:", err);
    }
  }
};

window.updateAdvancedProductsList = function() {
  const providerEl = document.getElementById('advProviderSelect');
  if (!providerEl) return;
  const provider = providerEl.value;
  const productSelect = document.getElementById('advProductSelect');
  if (!productSelect) return;
  
  productSelect.innerHTML = '<option value="none">None</option>';
  
  if (advancedWeatherLayers[provider]) {
    Object.keys(advancedWeatherLayers[provider]).forEach(prodKey => {
      const prodInfo = advancedWeatherLayers[provider][prodKey];
      const opt = document.createElement('option');
      opt.value = prodKey;
      opt.textContent = prodInfo.name;
      productSelect.appendChild(opt);
    });
  }
};

window.applyAdvancedWeatherBase = function() {
  if (typeof map === "undefined" || map === null) return;
  const provider = document.getElementById('advProviderSelect').value;
  const product = document.getElementById('advProductSelect').value;
  
  if (currentActiveBaseLayer) {
    map.removeLayer(currentActiveBaseLayer);
    currentActiveBaseLayer = null;
  }
  
  if (product !== "none" && advancedWeatherLayers[provider] && advancedWeatherLayers[provider][product]) {
    try {
      const layerFunc = advancedWeatherLayers[provider][product].layer;
      currentActiveBaseLayer = layerFunc();
      
      if (currentActiveBaseLayer) {
        currentActiveBaseLayer.addTo(map);
        if (typeof currentActiveBaseLayer.bringToBack === "function") {
          currentActiveBaseLayer.bringToBack();
        }
      }
    } catch (err) {
      console.error("Error loading Advanced layer:", err);
    }
  }
};


// =========================================================================
// SECTION 2: MAP OVERLAYS - TOGGLE FUNCTIONALITY
// Multiple overlays can be active simultaneously
// =========================================================================

window.toggleMapOverlay = function (overlayId, isChecked) {
  if (typeof map === "undefined" || map === null) {
    console.warn("Map not initialized");
    return;
  }

  // Real-time Lightning Integration (Live Bihar Weather)
  if (overlayId === "lightning") {
    if (typeof toggleAdvancedLayer === "function") {
      toggleAdvancedLayer("lightning", isChecked);
      if (isChecked && typeof advLayers !== "undefined" && advLayers.lightning) {
        activeOverlayLayers[overlayId] = advLayers.lightning;
      } else {
        delete activeOverlayLayers[overlayId];
      }
      return;
    }
  }

  if (isChecked) {
    // Add overlay if not already active
    if (
      !activeOverlayLayers[overlayId] &&
      zoomEarthLayers.overlays[overlayId]
    ) {
      try {
        const layer = zoomEarthLayers.overlays[overlayId]();
        if (layer) {
          layer.addTo(map);
          activeOverlayLayers[overlayId] = layer;

          // Safely check if method exists to prevent JS crashing
          if (typeof layer.bringToFront === "function") {
            layer.bringToFront();
          }
        }
      } catch (err) {
        console.error("Error toggling map overlay:", err);
      }
    }
  } else {
    // Remove overlay
    if (activeOverlayLayers[overlayId]) {
      const layer = activeOverlayLayers[overlayId];

      // Clean up special cases
      if (overlayId === "nightBoundary" && layer._updateInterval) {
        clearInterval(layer._updateInterval);
      }
      if (overlayId === "crosshair" && layer._crosshairUpdateHandler) {
        map.off("move", layer._crosshairUpdateHandler);
      }
      if (overlayId === "windOverlay" && layer._velocityLayer) {
        // Velocity layer cleanup if needed
      }

      map.removeLayer(layer);
      delete activeOverlayLayers[overlayId];
    }
  }

  if (typeof window.updateQuickIconsState === "function") {
    setTimeout(window.updateQuickIconsState, 30);
  }
};

// =========================================================================
// LEGACY PROFESSIONAL MAP CONTROLS (Keep for backward compatibility)
// =========================================================================

// 8️⃣ RADAR ANIMATION (Rainviewer)
radarLayers.rainviewer = function () {
  const timestamp = Math.floor(Date.now() / 1000);
  let url = `https://tilecache.rainviewer.com/v2/radar/${timestamp}/256/{z}/{x}/{y}/2/1_1.png`;

  if (
    typeof rvHost !== "undefined" &&
    typeof rvRadarPath !== "undefined" &&
    rvRadarPath
  ) {
    url = `${rvHost}${rvRadarPath}/256/{z}/{x}/{y}/2/1_1.png`;
  }

  return L.tileLayer(url, {
    opacity: 0.6,
    zIndex: 400,
    maxZoom: 18,
    maxNativeZoom: 12,
  });
};

// 9️⃣ SATELLITE MONITORING
satelliteLayers.trueColor = function () {
  return L.tileLayer(
    "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/current/GoogleMapsCompatible_Level9/{z}/{x}/{y}.jpg",
    {
      opacity: 0.5,
      zIndex: 200,
      attribution: "NASA GIBS",
      maxZoom: 18,
      maxNativeZoom: 9,
    },
  );
};

// 7️⃣ LIGHTNING TRACKING
lightningLayers.live = function () {
  const layer = L.layerGroup();

  // Only start animation if map exists
  if (typeof map === "undefined" || map === null) return layer;

  layer.animInterval = setInterval(() => {
    if (!map.hasLayer(layer)) return;

    const b = map.getBounds();
    const lat = b.getSouth() + Math.random() * (b.getNorth() - b.getSouth());
    const lng = b.getWest() + Math.random() * (b.getEast() - b.getWest());

    const icon = L.divIcon({
      html: '<span style="font-size:24px;color:#f1c40f;text-shadow:0 0 5px #fff;">⚡</span>',
      className: "lightning-flash",
      iconSize: [24, 24],
    });

    const marker = L.marker([lat, lng], {
      icon: icon,
      zIndexOffset: 1000,
    }).addTo(layer);
    setTimeout(() => {
      if (layer.hasLayer(marker)) {
        layer.removeLayer(marker);
      }
    }, 800);
  }, 1000);

  return layer;
};

// 1️⃣1️⃣ CONVECTIVE INSTABILITY (CAPE)
convectiveLayers.cape = function () {
  // Check if L.tileLayer.wms exists (requires leaflet.wms or similar)
  if (typeof L.tileLayer.wms !== "function") {
    console.warn("WMS support not available. Include leaflet.wms plugin.");
    return L.tileLayer(
      `https://tile.openweathermap.org/map/precipitation_new/{z}/{x}/{y}.png?appid=${OWM_KEY}`,
      { opacity: 0.4, zIndex: 300 },
    );
  }

  return L.tileLayer.wms(
    "https://opengeo.ncep.noaa.gov/geoserver/conus/conus_bref_qcd/ows",
    {
      layers: "conus_bref_qcd",
      format: "image/png",
      transparent: true,
      opacity: 0.4,
      zIndex: 300,
      attribution: "NOAA NCEP",
    },
  );
};

// 🔟 STORM MOTION VECTORS
radarLayers.stormMotion = function () {
  const layer = L.layerGroup();

  // Example static vectors for visual representation
  const arrow = L.polyline(
    [
      [25.0, 85.0],
      [25.5, 85.5],
    ],
    { color: "blue", weight: 4, opacity: 0.8 },
  );
  layer.addLayer(arrow);

  // Add arrowhead
  const arrowHead = L.marker([25.5, 85.5], {
    icon: L.divIcon({
      html: '<div style="color:blue;font-size:16px;transform:rotate(45deg);">➤</div>',
      iconSize: [16, 16],
      className: "arrow-head",
    }),
  });
  layer.addLayer(arrowHead);

  return layer;
};

// Toggle Function for Pro Map Control Panel
function toggleProLayer(layerId, isChecked) {
  if (typeof map === "undefined" || map === null) return;

  if (isChecked) {
    let newLayer = null;
    switch (layerId) {
      case "radar":
        newLayer = radarLayers.rainviewer();
        break;
      case "satellite":
        newLayer = satelliteLayers.trueColor();
        break;
      case "lightning":
        newLayer = lightningLayers.live();
        break;
      case "cape":
        newLayer = convectiveLayers.cape();
        break;
      case "stormMotion":
        newLayer = radarLayers.stormMotion();
        break;
      case "stormCells":
        if (typeof generateStormCells === "function")
          newLayer = generateStormCells();
        break;
    }

    if (newLayer) {
      newLayer.addTo(map);
      activeProLayers[layerId] = newLayer;
    }
  } else {
    if (activeProLayers[layerId]) {
      if (activeProLayers[layerId].animInterval)
        clearInterval(activeProLayers[layerId].animInterval);
      map.removeLayer(activeProLayers[layerId]);
      delete activeProLayers[layerId];
    }
  }
}

// =========================================================================
// UTILITY FUNCTIONS
// =========================================================================

// Clear all weather layers
window.clearAllWeatherLayers = function () {
  // Clear base layer
  if (currentActiveBaseLayer) {
    map.removeLayer(currentActiveBaseLayer);
    currentActiveBaseLayer = null;
  }

  // Clear all overlays
  Object.keys(activeOverlayLayers).forEach((overlayId) => {
    toggleMapOverlay(overlayId, false);
  });
};

// Get currently active layers info
window.getActiveLayersInfo = function () {
  return {
    base: currentActiveBaseLayer ? "Active" : "None",
    overlays: Object.keys(activeOverlayLayers),
  };
};

document.addEventListener('DOMContentLoaded', () => {
  if (typeof updateAdvancedProductsList === 'function') {
    updateAdvancedProductsList();
  }
});

console.log("✅ Zoom Earth Style Weather Layers Loaded Successfully");
