// Nowcast Weather Warning System - Main JavaScript

// Global state
let selectedDistricts = [];
window.selectedDistricts = selectedDistricts;
try {
  Object.defineProperty(window, "selectedDistricts", {
    get: function () {
      return selectedDistricts;
    },
    set: function (val) {
      selectedDistricts = val;
    },
    configurable: true,
  });
} catch (e) {
  window.selectedDistricts = selectedDistricts;
}
let selectedWarningLevel = "yellow";
let selectedPhenomena = [];
let selectedWindSpeed = "30-40";
let selectedIntensity = 0;
let isAutoTimeUpdate = true; // Flag for auto-update
let timeUpdateInterval; // Interval reference
let map = null;
let districtLayers = {};
window.districtLayers = districtLayers;
let globalBiharBounds = null;

// --- Added Missing Data ---
const weatherPhenomena = [
  {
    id: "thunderstorm",
    name: "Thunderstorm",
    hindi: "मेघ गर्जन",
    icon: "⛈️",
    img: "assets/weather-icons/thunderstorm.png",
  },
  {
    id: "lightning",
    name: "Lightning",
    hindi: "वज्रपात",
    icon: "⚡",
    img: null,
  },
  {
    id: "hail",
    name: "Hailstorm",
    hindi: "ओलावृष्टि",
    icon: "🌨️",
    img: "assets/weather-icons/hailstorm.png",
  },
  {
    id: "rain",
    name: "Rain",
    hindi: "वर्षा",
    icon: "🌧️",
    img: "assets/weather-icons/rain.png",
  },
  {
    id: "gusty_wind",
    name: "Gusty Wind",
    hindi: "तेज हवा",
    icon: "🌬️",
    img: "assets/weather-icons/gustywind.png",
  },
  {
    id: "fog",
    name: "Dense Fog",
    hindi: "घना कोहरा / कुहासा",
    icon: "🌫️",
    img: "assets/weather-icons/densefog.png",
    isSpecial: true,
  },
];

const warningConfig = {
  yellow: {
    code: "YELLOW",
    action: "Watch (Be Updated)",
    bgClass: "yellow",
    guideline:
      "इस मौसम को देखते हुए लोगों से आग्रह है कि वे सतर्क और सावधान रहें।",
  },
  orange: {
    code: "ORANGE",
    action: "Alert (Be Prepared)",
    bgClass: "orange",
    guideline:
      "लोगों से आग्रह है कि वे सतर्क रहें। यदि आप खुले में हों तो शीघ्रताशीघ्र किसी पक्के मकान की शरण लें।",
  },
  red: {
    code: "RED",
    action: "Warning (Take Action)",
    bgClass: "red",
    guideline:
      "अत्यंत सतर्क रहें। बिजली के खंभों और ऊँचे पेड़ों से दूर रहें। सुरक्षित स्थानों पर रहें।",
  },
};

const intensityLevels = {
  hi: ["हल्का", "मध्यम", "तीव्र", "अत्यंत तीव्र"],
  en: ["Light", "Moderate", "Severe", "Very Severe"],
};

let defaultEmails =
  "seoc-dmd-bihar@bihar.gov.in, aananda.shanker@gmail.com, NWFC <nowcastdivision@gmail.com>, secy-disastermgmt-bih <secy-disastermgmt-bih@nic.in>, State Eoc Disaster Management Bihar <disasterseocbih@gmail.com>, 9 BN NDRF BIHTA PATNA <ndrfpatna@gmail.com>";
window.defaultEmails = defaultEmails;
// --------------------------

// Initialize on page load
document.addEventListener("DOMContentLoaded", function () {
  initializeMap();
  loadDistricts();
  loadPhenomena();
  setupEventListeners();

  // Start Time Module
  updateDateTime();
  timeUpdateInterval = setInterval(updateDateTime, 300000); // Update every 5 minutes

  // Initialize New Advanced Layer System
  initAdvancedPanel();

  // Set default warning level
  selectWarningLevel("yellow");

  // Footer Load Script
  fetch("footer.html")
    .then((response) => response.text())
    .then((data) => {
      const footerContainer = document.getElementById("footer-container");
      if (footerContainer) {
        footerContainer.innerHTML = data;
        try {
          var storageKey = 'swfc_lightning_visitors';
          var count = localStorage.getItem(storageKey);
          if (!count || isNaN(parseInt(count, 10))) { count = 14984; } else { count = parseInt(count, 10) + 1; }
          localStorage.setItem(storageKey, count);
          var els = footerContainer.querySelectorAll('#visitorCount');
          els.forEach(function(el) { el.textContent = Number(count).toLocaleString('en-IN'); });
        } catch(e) {}
        var btn = footerContainer.querySelector('#backToTop');
        if (btn) {
          btn.addEventListener('click', function() { window.scrollTo({ top: 0, behavior: 'smooth' }); });
        }
      }
    })
    .catch((error) => console.error("Error loading footer:", error));
});

// Helper: Get region color based on global subRegionDistricts
function getDistrictRegionColor(id) {
  if (typeof subRegionDistricts !== "undefined") {
    if (subRegionDistricts.nw && subRegionDistricts.nw.includes(id))
      return "#00897b";
    if (subRegionDistricts.nc && subRegionDistricts.nc.includes(id))
      return "#1976d2";
    if (subRegionDistricts.ne && subRegionDistricts.ne.includes(id))
      return "#673ab7";
    if (subRegionDistricts.sw && subRegionDistricts.sw.includes(id))
      return "#f44336";
    if (subRegionDistricts.sc && subRegionDistricts.sc.includes(id))
      return "#fbc02d";
    if (subRegionDistricts.se && subRegionDistricts.se.includes(id))
      return "#795548";
  }
  return "#3388ff";
}

// Initialize Leaflet Map
function initializeMap() {
  // 1. Define Base Layers (Street, Satellite, Hybrid, Clear)
  const streetLayer = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
      attribution: "© OpenStreetMap contributors",
      maxZoom: 19,
    },
  );

  const satelliteLayer = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
      attribution: "Tiles © Esri",
      maxZoom: 19,
    },
  );

  const hybridLayer = L.layerGroup([
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      { attribution: "Tiles © Esri", maxZoom: 19 },
    ),
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
      { attribution: "Tiles © Esri", maxZoom: 19 },
    ),
  ]);

  const clearLayer = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    {
      attribution: "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ",
      maxZoom: 16,
    },
  );

  // --- ADDED: NEW BASE LAYERS ---
  const topoLayer = L.tileLayer(
    "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    {
      maxZoom: 17,
      attribution:
        "Map data: &copy; OpenStreetMap, SRTM | Map style: &copy; OpenTopoMap",
    },
  );

  const terrainLayer = L.tileLayer(
    "https://{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}",
    {
      maxZoom: 20,
      subdomains: ["mt0", "mt1", "mt2", "mt3"],
      attribution: "Google Terrain",
    },
  );

  // 2. Define "Solid Color" Layer (Empty layer for custom background)
  const solidColorLayer = L.layerGroup();

  // Additional Dark Matter and Positron Layers (from Agromet Value Addition)
  const darkLayer = L.tileLayer(
    "https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png",
    { maxZoom: 20, subdomains: "abcd", attribution: "&copy; <a href='https://carto.com/'>CARTO</a>" }
  );
  const positronLayer = L.tileLayer(
    "https://{s}.basemaps.cartocdn.com/rastertiles/voyager_nolabels/{z}/{x}/{y}{r}.png",
    { maxZoom: 20, subdomains: "abcd", attribution: "&copy; <a href='https://carto.com/'>CARTO</a>" }
  );

  map = L.map("map", {
    center: [25.6, 85.6],
    zoom: 7,
    zoomControl: true,
    zoomSnap: 0.1,
    scrollWheelZoom: false,
    layers: [clearLayer], // Default layer set to Light Theme per Map Customization panel
  });
  window.map = map; // FIX: Expose map globally for Recent Records

  // Dedicated Panes for Crisp Layer Hierarchy & Spotlight Mask (From Agromet Value Addition)
  map.createPane("maskPane");
  map.getPane("maskPane").style.zIndex = 390;
  map.getPane("maskPane").style.pointerEvents = "none";

  map.createPane("hillshadePane");
  map.getPane("hillshadePane").style.zIndex = 250;
  map.getPane("hillshadePane").style.pointerEvents = "none";

  map.createPane("stateGlowPane");
  map.getPane("stateGlowPane").style.zIndex = 475;
  map.getPane("stateGlowPane").style.pointerEvents = "none";

  map.createPane("stateBorderPane");
  map.getPane("stateBorderPane").style.zIndex = 480;
  map.getPane("stateBorderPane").style.pointerEvents = "none";

  map.createPane("terminatorPane");
  map.getPane("terminatorPane").style.zIndex = 510;
  map.getPane("terminatorPane").style.pointerEvents = "none";

  map.createPane("radarRingsPane");
  map.getPane("radarRingsPane").style.zIndex = 515;
  map.getPane("radarRingsPane").style.pointerEvents = "none";

  map.createPane("graticulePane");
  map.getPane("graticulePane").style.zIndex = 520;
  map.getPane("graticulePane").style.pointerEvents = "none";

  map.createPane("labelsPane");
  map.getPane("labelsPane").style.zIndex = 550;
  map.getPane("labelsPane").style.pointerEvents = "none";

  // Dynamic Font Size for Map Labels based on Zoom Level
  map.on("zoomend", function () {
    const zoom = map.getZoom();
    let fontSize = "11px"; // Default
    if (zoom <= 6) fontSize = "9px";
    else if (zoom === 7) fontSize = "11px";
    else if (zoom === 8) fontSize = "14px";
    else if (zoom >= 9) fontSize = "16px";
    document
      .getElementById("map")
      .style.setProperty("--label-font-size", fontSize);
  });

  // Base Layer Definitions (All 9 Options from Agromet Value Addition)
  const baseLayers = {
    solid: solidColorLayer,
    street: streetLayer,
    satellite: satelliteLayer,
    hybrid: hybridLayer,
    light: clearLayer,
    dark: darkLayer,
    positron: positronLayer,
    topo: topoLayer,
    terrain: terrainLayer,
  };
  window.baseLayers = baseLayers;
  window.baseMaps = baseLayers;

  let currentBaseKey = "light";

  // Toast Notification Helper
  window.showToast = function (msg) {
    let t = document.getElementById("liveToast");
    if (!t) {
      t = document.createElement("div");
      t.id = "liveToast";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(window._toastTimeout);
    window._toastTimeout = setTimeout(() => {
      if (t) t.classList.remove("show");
    }, 2400);
  };

  // ══════════════════════════════════════════════════════════════════
  // TAB 1: BASE MAP SELECTION & COLOR LOGIC
  // ══════════════════════════════════════════════════════════════════
  window.selectBaseMap = function (key) {
    Object.values(baseLayers).forEach((l) => {
      if (l && map.hasLayer(l)) map.removeLayer(l);
    });

    currentBaseKey = key;

    const radio = document.querySelector(
      `input[name="baseMapOption"][value="${key}"]`,
    );
    if (radio) radio.checked = true;

    document
      .querySelectorAll(".bmp-item, .bmp-item-solid")
      .forEach((el) => el.classList.remove("active"));
    const activeEl = document.querySelector(`[data-bm-item="${key}"]`);
    if (activeEl) activeEl.classList.add("active");

    const mapEl = document.getElementById("map");

    if (key === "solid") {
      solidColorLayer.addTo(map);
      const colorInput = document.getElementById("mapBgColorInput");
      const color = colorInput ? colorInput.value : "#ffffff";
      if (mapEl) mapEl.style.backgroundColor = color;
      showToast("Base Map: Solid / Clear");
    } else {
      if (mapEl) mapEl.style.backgroundColor = "transparent";
      if (baseLayers[key]) baseLayers[key].addTo(map);
      const titles = {
        street: "Street",
        satellite: "Satellite",
        hybrid: "Hybrid",
        light: "Light Theme",
        dark: "Dark Matter",
        positron: "Positron",
        topo: "OpenTopoMap",
        terrain: "Google Terrain",
      };
      showToast("Base Map: " + (titles[key] || key));
    }
  };

  window.applyCustomBgColor = function (hex) {
    const mapEl = document.getElementById("map");
    if (mapEl) mapEl.style.backgroundColor = hex;
    const dot = document.getElementById("bgCircleIndicator");
    if (dot) dot.style.backgroundColor = hex;
    const input = document.getElementById("mapBgColorInput");
    if (input) input.value = hex;
    window.selectBaseMap("solid");
  };

  window.applyPresetBg = function (hex) {
    window.applyCustomBgColor(hex);
    showToast("Solid BG: " + hex);
  };

  window.toggleBaseMapPanel = function () {
    const p = document.getElementById("baseMapPanel");
    if (p) p.classList.toggle("open");
  };

  window.closeBaseMapPanel = function () {
    const p = document.getElementById("baseMapPanel");
    if (p) p.classList.remove("open");
  };

  // Tab Switcher between Base, Boundary, and Overlays
  window.switchBaseMapTab = function (tabKey) {
    const btnBase = document.getElementById("bmpTabBtnBase");
    const btnBoundary = document.getElementById("bmpTabBtnBoundary");
    const btnOverlays = document.getElementById("bmpTabBtnOverlays");

    const paneBase = document.getElementById("bmpTabPaneBase");
    const paneBoundary = document.getElementById("bmpTabPaneBoundary");
    const paneOverlays = document.getElementById("bmpTabPaneOverlays");

    [btnBase, btnBoundary, btnOverlays].forEach((b) => b && b.classList.remove("active"));
    [paneBase, paneBoundary, paneOverlays].forEach((p) => {
      if (p) p.style.display = "none";
    });

    if (tabKey === "boundary") {
      if (btnBoundary) btnBoundary.classList.add("active");
      if (paneBoundary) paneBoundary.style.display = "block";
    } else if (tabKey === "overlays") {
      if (btnOverlays) btnOverlays.classList.add("active");
      if (paneOverlays) paneOverlays.style.display = "block";
    } else {
      if (btnBase) btnBase.classList.add("active");
      if (paneBase) paneBase.style.display = "block";
    }
  };

  // ══════════════════════════════════════════════════════════════════
  // TAB 2: BOUNDARY STYLES, SPOTLIGHT MASK & NEON GLOW LOGIC
  // ══════════════════════════════════════════════════════════════════
  window.boundarySettings = {
    outerColor: "#0f172a",
    outerWidth: 3.2,
    innerColor: "#334155",
    innerWidth: 1.5,
    glowColor: "#38bdf8",
    glowIntensity: 0.70,
  };
  window.currentSpotlightOpacity = 0.38;
  window.stateOutlineLayerGroup = L.layerGroup().addTo(map);
  window.spotlightMaskLayerGroup = L.layerGroup().addTo(map);
  window.spotlightPolygon = null;
  window.biharStateGeoJSON = null;

  // Render Outer State Outline & Glowing Perimeter
  window.renderStateOutline = function (stateGeoData) {
    if (!window.stateOutlineLayerGroup) {
      window.stateOutlineLayerGroup = L.layerGroup().addTo(map);
    }
    window.stateOutlineLayerGroup.clearLayers();

    const outerColor = window.boundarySettings.outerColor || "#0f172a";
    const outerWidth = window.boundarySettings.outerWidth || 3.2;
    const glowColor = window.boundarySettings.glowColor || "#38bdf8";
    const glowIntensity = window.boundarySettings.glowIntensity !== undefined ? window.boundarySettings.glowIntensity : 0.70;

    const glowPane = map.getPane("stateGlowPane");
    if (glowIntensity > 0) {
      if (glowPane) {
        glowPane.style.filter = `drop-shadow(0 0 6px ${glowColor}) drop-shadow(0 0 14px ${glowColor})`;
      }

      // Tier A: Ambient outer diffusion
      L.geoJSON(stateGeoData, {
        pane: "stateGlowPane",
        style: {
          color: glowColor,
          weight: outerWidth + 14,
          opacity: 0.20 * glowIntensity,
          fill: false,
          interactive: false,
          lineCap: "round",
          lineJoin: "round"
        }
      }).addTo(window.stateOutlineLayerGroup);

      // Tier B: Vivid mid glow
      L.geoJSON(stateGeoData, {
        pane: "stateGlowPane",
        style: {
          color: glowColor,
          weight: outerWidth + 8,
          opacity: 0.38 * glowIntensity,
          fill: false,
          interactive: false,
          lineCap: "round",
          lineJoin: "round"
        }
      }).addTo(window.stateOutlineLayerGroup);

      // Tier C: Intense core glow ring
      L.geoJSON(stateGeoData, {
        pane: "stateGlowPane",
        style: {
          color: glowColor,
          weight: outerWidth + 3,
          opacity: 0.75 * glowIntensity,
          fill: false,
          interactive: false,
          lineCap: "round",
          lineJoin: "round"
        }
      }).addTo(window.stateOutlineLayerGroup);
    } else {
      if (glowPane) {
        glowPane.style.filter = "none";
      }
    }

    // Soft underlying halo stroke
    L.geoJSON(stateGeoData, {
      pane: "stateBorderPane",
      style: {
        color: outerColor,
        weight: outerWidth * 1.5,
        opacity: 0.35,
        fill: false,
        interactive: false,
        lineCap: "round",
        lineJoin: "round"
      }
    }).addTo(window.stateOutlineLayerGroup);

    // Main outer perimeter border
    L.geoJSON(stateGeoData, {
      pane: "stateBorderPane",
      style: {
        color: outerColor,
        weight: outerWidth,
        opacity: 0.98,
        fill: false,
        interactive: false,
        lineCap: "round",
        lineJoin: "round"
      }
    }).addTo(window.stateOutlineLayerGroup);
  };

  // Bihar Spotlight / Non-Bihar Vignette Mask (Dims everything outside Bihar)
  window.renderSpotlightMask = function (stateGeoData) {
    if (!window.spotlightMaskLayerGroup) {
      window.spotlightMaskLayerGroup = L.layerGroup().addTo(map);
    }
    window.spotlightMaskLayerGroup.clearLayers();
    if (!stateGeoData || !stateGeoData.features) return;

    const worldRing = [
      [-85, -180],
      [-85, 180],
      [85, 180],
      [85, -180]
    ];

    const holes = [];
    stateGeoData.features.forEach((f) => {
      if (!f.geometry) return;
      const geom = f.geometry;
      if (geom.type === "Polygon") {
        holes.push(geom.coordinates[0].map((c) => [c[1], c[0]]));
      } else if (geom.type === "MultiPolygon") {
        geom.coordinates.forEach((poly) => {
          holes.push(poly[0].map((c) => [c[1], c[0]]));
        });
      }
    });

    if (holes.length === 0) return;

    const initialOpacity = window.currentSpotlightOpacity !== undefined ? window.currentSpotlightOpacity : 0.38;
    window.spotlightPolygon = L.polygon([worldRing, ...holes], {
      pane: "maskPane",
      fillColor: "#020617",
      fillOpacity: initialOpacity,
      color: "transparent",
      weight: 0,
      interactive: false
    });

    window.spotlightMaskLayerGroup.addLayer(window.spotlightPolygon);
  };

  // Load BIHAR_STATE.geojson for crisp state outline and spotlight vignette
  fetch("geojson/BIHAR_STATE.geojson")
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error("BIHAR_STATE.geojson not found"))))
    .then((data) => {
      window.biharStateGeoJSON = data;
      window.renderStateOutline(data);
      window.renderSpotlightMask(data);
    })
    .catch((err) => {
      console.warn("Notice: BIHAR_STATE.geojson not found or loaded yet:", err);
    });

  // Spotlight Opacity Setter
  window.setSpotlightOpacity = function (val) {
    const num = parseFloat(val);
    const opacity = isNaN(num) ? 0.38 : num / 100;
    window.currentSpotlightOpacity = opacity;

    const pct = `${Math.round(opacity * 100)}%`;
    const label = document.getElementById("spotlightOpacityVal");
    if (label) label.textContent = pct;

    const slider = document.getElementById("sliderSpotlightOpacity");
    if (slider && slider.value != Math.round(opacity * 100)) {
      slider.value = Math.round(opacity * 100);
    }

    if (window.spotlightPolygon) {
      window.spotlightPolygon.setStyle({ fillOpacity: opacity });
    }
  };

  // Outer Border Setters
  window.setOuterBoundaryColor = function (color) {
    window.boundarySettings.outerColor = color;
    const tag = document.getElementById("outerColorTag");
    if (tag) {
      tag.textContent = color.toUpperCase();
      tag.style.backgroundColor = color;
      tag.style.color = (color.toLowerCase() === "#ffffff" || color.toLowerCase() === "#fff") ? "#0f172a" : "#ffffff";
    }
    const picker = document.getElementById("outerBoundaryColorPicker");
    if (picker) picker.value = color;

    if (window.biharStateGeoJSON) {
      window.renderStateOutline(window.biharStateGeoJSON);
    }
  };

  window.setOuterBoundaryWidth = function (width) {
    const w = parseFloat(width);
    window.boundarySettings.outerWidth = isNaN(w) ? 3.2 : w;
    const lbl = document.getElementById("outerWidthVal");
    if (lbl) lbl.textContent = `${window.boundarySettings.outerWidth}px`;
    const slider = document.getElementById("sliderOuterWidth");
    if (slider) slider.value = window.boundarySettings.outerWidth;

    if (window.biharStateGeoJSON) {
      window.renderStateOutline(window.biharStateGeoJSON);
    }
  };

  // Inner District Border Setters
  window.setInnerBoundaryColor = function (color) {
    window.boundarySettings.innerColor = color;
    const tag = document.getElementById("innerColorTag");
    if (tag) {
      tag.textContent = color.toUpperCase();
      tag.style.backgroundColor = color;
      tag.style.color = (color.toLowerCase() === "#ffffff" || color.toLowerCase() === "#fff") ? "#0f172a" : "#ffffff";
    }
    const picker = document.getElementById("innerBoundaryColorPicker");
    if (picker) picker.value = color;

    if (typeof districtLayers !== "undefined") {
      for (let id in districtLayers) {
        if (districtLayers[id] && typeof districtLayers[id].setStyle === "function") {
          districtLayers[id].setStyle({ color: color });
        }
      }
    }
  };

  window.setInnerBoundaryWidth = function (width) {
    const w = parseFloat(width);
    window.boundarySettings.innerWidth = isNaN(w) ? 1.5 : w;
    const lbl = document.getElementById("innerWidthVal");
    if (lbl) lbl.textContent = `${window.boundarySettings.innerWidth}px`;
    const slider = document.getElementById("sliderInnerWidth");
    if (slider) slider.value = window.boundarySettings.innerWidth;

    if (typeof districtLayers !== "undefined") {
      for (let id in districtLayers) {
        if (districtLayers[id] && typeof districtLayers[id].setStyle === "function") {
          districtLayers[id].setStyle({ weight: window.boundarySettings.innerWidth });
        }
      }
    }
  };

  // Outer Neon Glow Setters
  window.setOuterGlowColor = function (color) {
    window.boundarySettings.glowColor = color;
    const tag = document.getElementById("outerGlowColorTag");
    if (tag) {
      tag.textContent = color.toUpperCase();
      tag.style.backgroundColor = color;
      tag.style.color = (color.toLowerCase() === "#ffffff" || color.toLowerCase() === "#fff" || color.toLowerCase() === "#fef9c3" || color.toLowerCase() === "#38bdf8") ? "#0f172a" : "#ffffff";
    }
    const picker = document.getElementById("outerGlowColorPicker");
    if (picker) picker.value = color;

    if (window.biharStateGeoJSON) {
      window.renderStateOutline(window.biharStateGeoJSON);
    }
  };

  window.setOuterGlowIntensity = function (val) {
    const num = parseFloat(val);
    const intensity = isNaN(num) ? 0.70 : num / 100;
    window.boundarySettings.glowIntensity = intensity;

    const lbl = document.getElementById("glowIntensityVal");
    if (lbl) lbl.textContent = `${Math.round(intensity * 100)}%`;
    const slider = document.getElementById("sliderGlowIntensity");
    if (slider) slider.value = Math.round(intensity * 100);

    if (window.biharStateGeoJSON) {
      window.renderStateOutline(window.biharStateGeoJSON);
    }
  };

  window.resetBoundarySettings = function () {
    window.setOuterBoundaryColor("#0f172a");
    window.setOuterBoundaryWidth(3.2);
    window.setInnerBoundaryColor("#334155");
    window.setInnerBoundaryWidth(1.5);
    window.setOuterGlowColor("#38bdf8");
    window.setOuterGlowIntensity(70);
    window.setSpotlightOpacity(38);
    showToast("Boundary & Glow styles reset to defaults!");
  };

  // ══════════════════════════════════════════════════════════════════
  // TAB 3: ADVANCED METEOROLOGICAL OVERLAYS LOGIC
  // ══════════════════════════════════════════════════════════════════
  window.overlaySettings = {
    graticule: false,
    graticuleStep: 1.0,
    hillshade: false,
    hillshadeOpacity: 0.40,
    labels: false,
    terminator: false,
    radarRings: false
  };

  window.hillshadeLayer = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}",
    { pane: "hillshadePane", maxZoom: 18, opacity: 0.40 }
  );

  window.topLabelsLayer = L.tileLayer(
    "https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png",
    { pane: "labelsPane", maxZoom: 20, subdomains: "abcd", opacity: 0.95 }
  );

  window.graticuleLayerGroup = L.layerGroup().addTo(map);
  window.terminatorLayerGroup = L.layerGroup().addTo(map);
  window.radarRingsLayerGroup = L.layerGroup().addTo(map);

  // 1. Lat/Long Graticule Grid
  window.renderGraticule = function () {
    if (!window.graticuleLayerGroup) return;
    window.graticuleLayerGroup.clearLayers();
    if (!window.overlaySettings.graticule) return;

    const step = window.overlaySettings.graticuleStep || 1.0;
    const minLat = 21.0, maxLat = 28.0;
    const minLon = 82.5, maxLon = 89.0;

    for (let lat = minLat; lat <= maxLat + 0.001; lat = Math.round((lat + step) * 10) / 10) {
      const line = L.polyline([[lat, minLon], [lat, maxLon]], {
        pane: "graticulePane",
        color: "#475569",
        weight: 0.9,
        dashArray: "3, 4",
        opacity: 0.60,
        interactive: false
      });
      window.graticuleLayerGroup.addLayer(line);

      const labelIcon = L.divIcon({
        className: "bmp-graticule-label",
        html: `<span>${lat.toFixed(step < 1 ? 1 : 0)}°N</span>`,
        iconSize: [38, 14],
        iconAnchor: [40, 7]
      });
      window.graticuleLayerGroup.addLayer(L.marker([lat, minLon], { icon: labelIcon, pane: "graticulePane", interactive: false }));
    }

    for (let lon = minLon; lon <= maxLon + 0.001; lon = Math.round((lon + step) * 10) / 10) {
      const line = L.polyline([[minLat, lon], [maxLat, lon]], {
        pane: "graticulePane",
        color: "#475569",
        weight: 0.9,
        dashArray: "3, 4",
        opacity: 0.60,
        interactive: false
      });
      window.graticuleLayerGroup.addLayer(line);

      const labelIcon = L.divIcon({
        className: "bmp-graticule-label",
        html: `<span>${lon.toFixed(step < 1 ? 1 : 0)}°E</span>`,
        iconSize: [38, 14],
        iconAnchor: [19, 16]
      });
      window.graticuleLayerGroup.addLayer(L.marker([maxLat, lon], { icon: labelIcon, pane: "graticulePane", interactive: false }));
    }
  };

  window.toggleGraticule = function (enable) {
    window.overlaySettings.graticule = !!enable;
    window.renderGraticule();
    const sw = document.getElementById("toggleGraticuleInput");
    if (sw) sw.checked = window.overlaySettings.graticule;
    showToast(window.overlaySettings.graticule ? "Graticule Grid Enabled" : "Graticule Grid Disabled");
  };

  window.setGraticuleStep = function (step) {
    window.overlaySettings.graticuleStep = parseFloat(step) || 1.0;
    window.renderGraticule();
    document.querySelectorAll(".bmp-grat-pill").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.step == window.overlaySettings.graticuleStep);
    });
  };

  // 2. Topographic Hillshade Relief
  window.toggleHillshade = function (enable) {
    window.overlaySettings.hillshade = !!enable;
    if (window.overlaySettings.hillshade) {
      if (!map.hasLayer(window.hillshadeLayer)) {
        window.hillshadeLayer.addTo(map);
      }
      window.hillshadeLayer.setOpacity(window.overlaySettings.hillshadeOpacity);
    } else {
      if (map.hasLayer(window.hillshadeLayer)) {
        map.removeLayer(window.hillshadeLayer);
      }
    }
    const sw = document.getElementById("toggleHillshadeInput");
    if (sw) sw.checked = window.overlaySettings.hillshade;
    showToast(window.overlaySettings.hillshade ? "Topographic Hillshade Enabled" : "Topographic Hillshade Disabled");
  };

  window.setHillshadeOpacity = function (val) {
    const opacity = parseFloat(val) / 100;
    window.overlaySettings.hillshadeOpacity = opacity;
    const lbl = document.getElementById("hillshadeOpacityVal");
    if (lbl) lbl.textContent = `${Math.round(opacity * 100)}%`;
    if (window.hillshadeLayer && map.hasLayer(window.hillshadeLayer)) {
      window.hillshadeLayer.setOpacity(opacity);
    }
  };

  // 3. Always-on-Top Place Labels
  window.toggleTopLabels = function (enable) {
    window.overlaySettings.labels = !!enable;
    if (window.overlaySettings.labels) {
      if (!map.hasLayer(window.topLabelsLayer)) {
        window.topLabelsLayer.addTo(map);
      }
    } else {
      if (map.hasLayer(window.topLabelsLayer)) {
        map.removeLayer(window.topLabelsLayer);
      }
    }
    const sw = document.getElementById("toggleTopLabelsInput");
    if (sw) sw.checked = window.overlaySettings.labels;
    showToast(window.overlaySettings.labels ? "Top Labels Enabled" : "Top Labels Disabled");
  };

  // 4. Solar Terminator Line
  window.toggleSolarTerminator = function (enable) {
    window.overlaySettings.terminator = !!enable;
    if (!window.terminatorLayerGroup) return;
    window.terminatorLayerGroup.clearLayers();
    const sw = document.getElementById("toggleTerminatorInput");
    if (sw) sw.checked = window.overlaySettings.terminator;
    if (!window.overlaySettings.terminator) {
      showToast("Solar Terminator Disabled");
      return;
    }

    const now = new Date();
    const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / (1000 * 60 * 60 * 24));
    const declination = 23.44 * Math.sin(((dayOfYear - 81) * 360 / 365) * Math.PI / 180);
    const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
    const gha = (utcHours * 15) - 180;

    const terminatorLine = [];
    const decRad = declination * Math.PI / 180;

    for (let lon = -180; lon <= 180; lon += 2) {
      const lonRad = (lon - gha) * Math.PI / 180;
      let latRad = Math.atan(-Math.cos(lonRad) / Math.tan(decRad));
      let lat = latRad * 180 / Math.PI;
      terminatorLine.push([lat, lon]);
    }

    const termPolyline = L.polyline(terminatorLine, {
      pane: "terminatorPane",
      color: "#f59e0b",
      weight: 2,
      dashArray: "6, 4",
      opacity: 0.9,
      interactive: false
    });
    window.terminatorLayerGroup.addLayer(termPolyline);
    showToast("Solar Terminator Enabled (Day/Night Boundary)");
  };

  // 5. Patna DWR Doppler Radar Range Rings
  window.toggleRadarRings = function (enable) {
    window.overlaySettings.radarRings = !!enable;
    if (!window.radarRingsLayerGroup) return;
    window.radarRingsLayerGroup.clearLayers();
    const sw = document.getElementById("toggleRadarRingsInput");
    if (sw) sw.checked = window.overlaySettings.radarRings;
    if (!window.overlaySettings.radarRings) {
      showToast("Patna Radar Rings Disabled");
      return;
    }

    const patnaDWR = [25.5941, 85.0934];
    const rangesKm = [50, 100, 150, 200, 250];

    const centerIcon = L.divIcon({
      className: "bmp-radar-center-icon",
      html: `<i class="fas fa-tower-broadcast" style="color:#0284c7; font-size:14px; filter:drop-shadow(0 0 4px #38bdf8);"></i>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8]
    });
    window.radarRingsLayerGroup.addLayer(L.marker(patnaDWR, { icon: centerIcon, pane: "radarRingsPane" }));

    rangesKm.forEach((km) => {
      const circle = L.circle(patnaDWR, {
        radius: km * 1000,
        pane: "radarRingsPane",
        color: "#0284c7",
        weight: 1.2,
        dashArray: "4, 4",
        opacity: 0.75,
        fill: false,
        interactive: false
      });
      window.radarRingsLayerGroup.addLayer(circle);

      const tagLat = patnaDWR[0] + (km / 111.0);
      const tagIcon = L.divIcon({
        className: "bmp-radar-ring-tag",
        html: `<span>${km} km</span>`,
        iconSize: [44, 14],
        iconAnchor: [22, 7]
      });
      window.radarRingsLayerGroup.addLayer(L.marker([tagLat, patnaDWR[1]], { icon: tagIcon, pane: "radarRingsPane", interactive: false }));
    });
    showToast("DWR Patna Radar Rings (50-250 km) Enabled");
  };

  // Prevent Leaflet click & scroll propagation to interactive Base Map panel & button
  const fbBtn = document.getElementById("btnFloatingBaseMap");
  const bmpPanel = document.getElementById("baseMapPanel");
  if (fbBtn && typeof L !== "undefined" && L.DomEvent) {
    L.DomEvent.disableClickPropagation(fbBtn);
    L.DomEvent.disableScrollPropagation(fbBtn);
  }
  if (bmpPanel && typeof L !== "undefined" && L.DomEvent) {
    L.DomEvent.disableClickPropagation(bmpPanel);
    L.DomEvent.disableScrollPropagation(bmpPanel);
  }

  // Close Base Map Panel on outside click
  document.addEventListener("click", (e) => {
    const p = document.getElementById("baseMapPanel");
    const floatBtn = document.getElementById("btnFloatingBaseMap");
    if (p && p.classList.contains("open")) {
      if (!p.contains(e.target) && (!floatBtn || !floatBtn.contains(e.target))) {
        p.classList.remove("open");
      }
    }
  });

  // Add Distance Measurement Tool using PolylineMeasure (Fix for offset bug)
  if (typeof L.control.polylineMeasure === "function") {
    L.control
      .polylineMeasure({
        position: "topleft",
        unit: "kilometres",
        showBearings: false,
        clearMeasurementsOnStop: false,
        showClearControl: true,
        showUnitControl: false,
      })
      .addTo(map);
  }

  // Define UTM Zone 45N projection (used in your GeoJSON)
  if (typeof proj4 !== "undefined") {
    proj4.defs(
      "EPSG:32645",
      "+proj=utm +zone=45 +datum=WGS84 +units=m +no_defs",
    );
  }

  // Load Bihar Map from GeoJSON
  // Fix for Hostinger/Linux Case Sensitivity: Try multiple filename variations
  const possiblePaths = [
    "geojson/bihar_districts.geojson", // Standard lowercase
    "geojson/Bihar_Districts.geojson", // CamelCase file
    "Geojson/bihar_districts.geojson", // Capitalized Folder
    "Geojson/Bihar_Districts.geojson", // Both Capitalized
    "geojson/bihar_district.geojson", // Singular name check
  ];

  // Recursive function to try loading paths one by one
  const loadGeoJSON = (paths, index) => {
    if (index >= paths.length) {
      return Promise.reject(
        new Error("Map file not found in any common path (404)."),
      );
    }
    return fetch(paths[index]).then((response) => {
      if (!response.ok) return loadGeoJSON(paths, index + 1);
      return response.json();
    });
  };

  // Feature: Load and Parse Bihar Census Data
  window.biharCensusData = {};
  if (typeof Papa !== 'undefined') {
    Papa.parse('data/Bihar_Districts_Census2011.csv', {
      download: true,
      header: true,
      dynamicTyping: false, // Keep as string to preserve formatting
      complete: function(results) {
        // Map CSV District names → GeoJSON/App UPPERCASE names
        const csvToAppName = {
          "Purbi Champaran": "EAST CHAMPARAN",
          "Pashchim Champaran": "WEST CHAMPARAN",
          "Purnia": "PURNEA",
          "Munger": "MONGHYR",
          "Kaimur": "BHABUA",
          "Jehanabad": "JAHANABAD",
        };
        results.data.forEach(row => {
          if (row.District) {
            const csvName = row.District.trim();
            const popStr = row.Population ? String(row.Population).replace(/[,\s]/g, '') : "0";
            const incStr = row['Increase (%)'] ? String(row['Increase (%)']).replace('%','').trim() : "0";
            const litStr = row['Literacy (%)'] ? String(row['Literacy (%)']).replace('%','').trim() : "0";
            const entry = {
              population: parseInt(popStr) || 0,
              increase:   parseFloat(incStr) || 0,
              sexRatio:   parseInt(row['Sex Ratio']) || 0,
              literacy:   parseFloat(litStr) || 0,
              density:    parseInt(row.Density) || 1041
            };
            // Store by CSV name (uppercase)
            window.biharCensusData[csvName.toUpperCase()] = entry;
            // Also store by mapped app name (if different)
            const appName = csvToAppName[csvName];
            if (appName) window.biharCensusData[appName.toUpperCase()] = entry;
          }
        });
        console.log("Bihar Census Data Loaded successfully:", Object.keys(window.biharCensusData).length, "districts");
      }
    });
  }

  loadGeoJSON(possiblePaths, 0)
    .then((data) => {
      // Check and Convert coordinates if they are in UTM (large numbers)
      if (typeof proj4 !== "undefined" && data.features.length > 0) {
        const sample = getSampleCoord(data.features[0].geometry.coordinates);
        // If coordinate > 180, it means it's projected (Meters), not Degrees
        if (sample && sample[0] > 180) {
          console.log("Converting coordinates from UTM to Lat/Lng...");
          data.features.forEach((f) => {
            f.geometry.coordinates = convertCoordinates(f.geometry.coordinates);
          });
        }
      }
      
      // Store globally for spatial impact calculations
      window.biharDistrictsGeoJSON = data;

      const geojsonLayer = L.geoJSON(data, {
        style: function (feature) {
          return {
            fillColor: "#3388ff",
            weight: (window.boundarySettings && window.boundarySettings.innerWidth) || 1.5,
            opacity: 1,
            color: (window.boundarySettings && window.boundarySettings.innerColor) || "#334155",
            dashArray: "",
            fillOpacity: 0.3,
          };
        },
        onEachFeature: function (feature, layer) {
          let districtName = feature.properties.D_NAME;
          let displayName = districtName; // Default to GeoJSON name

          // Name Mapping: Match GeoJSON names to CSV/App names
          const nameMapping = {
            Purnia: "PURNEA",
            Munger: "MONGHYR",
            "Kaimur (Bhabua)": "BHABUA",
            Kaimur: "BHABUA",
            Jehanabad: "JAHANABAD",
            "Purba Champaran": "EAST CHAMPARAN",
            "Pashchim Champaran": "WEST CHAMPARAN",
            "East Champaran": "EAST CHAMPARAN",
            East_Champaran: "EAST CHAMPARAN", // Added underscore support
            "West Champaran": "WEST CHAMPARAN",
            West_Champaran: "WEST CHAMPARAN", // Added underscore support
            Khagaria: "KHAGARIA",
            Lakhisarai: "LAKHISARAI",
            Sheikhpura: "SHEIKHPURA",
            Aurangabad: "AURANGABAD",
            Begusarai: "BEGUSARAI",
            Bhojpur: "BHOJPUR",
            Buxar: "BUXAR",
            Darbhanga: "DARBHANGA",
            Gaya: "GAYA",
            Gopalganj: "GOPALGANJ",
            Jamui: "JAMUI",
            Katihar: "KATIHAR",
            Kishanganj: "KISHANGANJ",
            Madhepura: "MADHEPURA",
            Madhubani: "MADHUBANI",
            Muzaffarpur: "MUZAFFARPUR",
            Nalanda: "NALANDA",
            Nawada: "NAWADA",
            Patna: "PATNA",
            Rohtas: "ROHTAS",
            Saharsa: "SAHARSA",
            Samastipur: "SAMASTIPUR",
            Saran: "SARAN",
            Sitamarhi: "SITAMARHI",
            Siwan: "SIWAN",
            Supaul: "SUPAUL",
            Vaishali: "VAISHALI",
            Araria: "ARARIA",
            Arwal: "ARWAL",
            Banka: "BANKA",
            Bhagalpur: "BHAGALPUR",
            Sheohar: "SHEOHAR",
          };

          if (nameMapping[districtName]) {
            districtName = nameMapping[districtName];
          }

          // Find matching district in global districtsData array
          if (typeof districtsData !== "undefined") {
            const district = districtsData.find(
              (d) => d.name.toLowerCase() === districtName.trim().toLowerCase(),
            );

            if (district) {
              displayName = district.name; // Use App Name (UPPERCASE)
              districtLayers[district.id] = layer;
              layer.bindPopup(`<b>${district.hindi}</b><br>${district.name}`);
              layer.on("click", (e) => {
                L.DomEvent.stopPropagation(e); // Stop click from propagating
                toggleDistrict(district.id);
              });

              // Apply region specific transparent color on load
              layer.setStyle({
                fillColor: getDistrictRegionColor(district.id),
                fillOpacity: 0.3,
              });

              // Add hover effect
              layer.on("mouseover", function () {
                if (!selectedDistricts.includes(district.id)) {
                  this.setStyle({ weight: 3, fillOpacity: 0.6 });
                }
              });
              layer.on("mouseout", function () {
                if (!selectedDistricts.includes(district.id)) {
                  const isFmoOn = typeof geoJsonLayers !== 'undefined' && geoJsonLayers.fmo_patna && typeof map !== 'undefined' && map && map.hasLayer(geoJsonLayers.fmo_patna);
                  this.setStyle({ weight: 1.5, fillOpacity: isFmoOn ? 0.08 : 0.3 });
                }
              });
            }
          }

          // Always Display District Name (Tooltip) - even if match fails
          layer.bindTooltip(displayName, {
            permanent: true,
            direction: "center",
            className: "district-label",
          });
        },
      }).addTo(map);

      globalBiharBounds = geojsonLayer.getBounds();
      window.globalBiharBounds = globalBiharBounds;
      window.biharBounds = globalBiharBounds;

      // Ensure container is fully rendered before fitting bounds
      setTimeout(() => {
        map.invalidateSize();
        map.fitBounds(geojsonLayer.getBounds(), { padding: [5, 5] });
      }, 800); // Increased timeout for Hostinger slower load times

      // Add ResizeObserver to auto-fit map if window or container resizes
      const mapDiv = document.getElementById("map");
      if (mapDiv && window.ResizeObserver) {
        const resizeObserver = new ResizeObserver(() => {
          if (map) map.invalidateSize();
        });
        resizeObserver.observe(mapDiv);
      }
    })
    .catch((error) => {
      console.error("Error loading map data:", error);
      alert(
        "Error: मैप डेटा लोड नहीं हो सका / Map Data could not be loaded.\n\n" +
          "Detail: " +
          error.message +
          "\n\n" +
          "Hostinger Fix: Ensure 'bihar_districts.geojson' exists in 'geojson' folder and matches Case Sensitivity.",
      );
    });
}

// Helper: Get sample coordinate to check projection
function getSampleCoord(coords) {
  if (typeof coords[0] === "number") return coords;
  return getSampleCoord(coords[0]);
}

// Helper: Recursive coordinate conversion
function convertCoordinates(coords) {
  if (typeof coords[0] === "number") {
    // Convert [x, y] from UTM 45N to [lon, lat] WGS84
    return proj4("EPSG:32645", "EPSG:4326", coords);
  } else {
    return coords.map(convertCoordinates);
  }
}

// Load districts into grid
function loadDistricts() {
  const grid = document.getElementById("districtGrid");
  if (!grid) return;
  grid.innerHTML = "";

  districtsData.forEach((district) => {
    const label = document.createElement("label");
    label.className = "district-checkbox";
    label.dataset.id = district.id;
    label.innerHTML = `
            <input type="checkbox" value="${district.id}" onchange="toggleDistrict(${district.id})">
            <span>${district.hindi} (${district.name})</span>
        `;
    grid.appendChild(label);
  });
}

// Load phenomena into grid
function loadPhenomena() {
  const grid = document.getElementById("phenomenaGrid");
  if (!grid) return;
  grid.innerHTML = "";

  weatherPhenomena.forEach((phenom) => {
    const wrapper = document.createElement("div");
    wrapper.style.display = "flex";
    wrapper.style.flexDirection = "column";
    wrapper.style.gap = "5px";

    const label = document.createElement("label"); // Changed from div to label for better clicking
    label.className = "phenomena-item";
    label.dataset.id = phenom.id;

    const iconHtml = phenom.img
      ? `<img src="${phenom.img}" alt="${phenom.name}" id="icon_${phenom.id}" style="width: 24px; height: 24px; object-fit: contain; margin-right: 8px;">`
      : `<span class="phenomena-icon" id="icon_${phenom.id}">${phenom.icon}</span>`;

    label.innerHTML = `
            <input type="checkbox" value="${phenom.id}" onchange="togglePhenomena('${phenom.id}')">
            ${iconHtml}
            <span>${phenom.hindi} / ${phenom.name}</span>
        `;
    wrapper.appendChild(label);

    // Special rendering for Fog (Winter phenomenon)
    if (phenom.id === "fog") {
      wrapper.className = "fog-phenomena-container";
      wrapper.style.gridColumn = "span 2";
      label.className = "phenomena-item fog-phenomena-item";
      label.innerHTML = `
            <input type="checkbox" value="${phenom.id}" onchange="togglePhenomena('${phenom.id}')">
            ${iconHtml}
            <span class="fog-title-text">${phenom.hindi} / ${phenom.name}</span>
        `;
    }

    // Add sub-options for Fog
    if (phenom.id === "fog") {
      const fogWrapper = document.createElement("div");
      fogWrapper.id = "fogIntensityWrapper";
      fogWrapper.className = "fog-intensity-section";
      fogWrapper.style.display = "none";
      fogWrapper.style.maxHeight = "0";
      fogWrapper.style.overflow = "hidden";
      fogWrapper.style.transition = "all 0.35s ease-in-out";
      fogWrapper.style.opacity = "0";
      fogWrapper.style.marginTop = "0";
      fogWrapper.style.padding = "0";
      fogWrapper.style.border = "none";
      fogWrapper.innerHTML = `
        <div class="fog-sub-header">
          <i class="fas fa-layer-group"></i> कोहरा चेतावनी स्तर / Fog Alert Level (Select one):
        </div>
        <div class="fog-options-list">
          <label class="fog-sub-option yellow" onclick="selectFogAlertLevel('yellow', event)">
            <input type="radio" name="fogAlertLevel" value="yellow" checked>
            <div class="fog-opt-content">
              <div class="fog-opt-title"><span class="badge yellow">Yellow Alert</span> Moderate to Dense fog</div>
              <div class="fog-opt-desc">मध्यम से घना कोहरा (एक या दो स्थानों पर / Isolated pockets)</div>
            </div>
          </label>
          <label class="fog-sub-option orange" onclick="selectFogAlertLevel('orange', event)">
            <input type="radio" name="fogAlertLevel" value="orange">
            <div class="fog-opt-content">
              <div class="fog-opt-title"><span class="badge orange">Orange Alert</span> Dense fog to very dense fog</div>
              <div class="fog-opt-desc">घना से बहुत घना कोहरा (कुछ स्थानों में / Few places)</div>
            </div>
          </label>
          <label class="fog-sub-option red" onclick="selectFogAlertLevel('red', event)">
            <input type="radio" name="fogAlertLevel" value="red">
            <div class="fog-opt-content">
              <div class="fog-opt-title"><span class="badge red">Red Alert</span> Dense to Very dense fog</div>
              <div class="fog-opt-desc">घना से बहुत घना कोहरा (अनेक स्थानों में / Many places)</div>
            </div>
          </label>
        </div>
      `;
      wrapper.appendChild(fogWrapper);
    }

    let rainWrapperToAppend = null;
    // Add interactive selector for Rain
    if (phenom.id === "rain") {
      const rainWrapper = document.createElement("div");
      rainWrapper.id = "rainIntensityWrapper";
      rainWrapper.className = "rain-intensity-section";
      rainWrapper.style.gridColumn = "span 2";
      rainWrapper.style.display = "none";
      rainWrapper.style.maxHeight = "0";
      rainWrapper.style.overflow = "hidden";
      rainWrapper.style.transition = "all 0.3s ease-in-out";
      rainWrapper.style.opacity = "0";
      rainWrapper.style.marginTop = "0";
      rainWrapper.style.padding = "0";
      rainWrapper.style.border = "none";

      rainWrapper.innerHTML = `
        <div class="rain-intensity-header">
          <i class="fas fa-cloud-showers-heavy"></i> वर्षा तीव्रता / Rain Intensity (Select One):
        </div>
        <div class="rain-select-container">
          <select id="rainIntensitySelect" class="rain-intensity-select">
            <option value="rain">🌧️ वर्षा / Rain (Light-Mod)</option>
            <option value="heavy_rain">🌧️🌧️ भारी वर्षा / Heavy Rain</option>
            <option value="very_heavy_rain">⛈️🌧️ अत्यधिक भारी / Very Heavy</option>
            <option value="extremely_heavy_rain">🌊⛈️ अत्यंत भारी / Extremely Heavy</option>
          </select>
        </div>
        <div class="rain-chips-row">
          <button type="button" class="rain-chip active" data-val="rain" onclick="setRainIntensityFromChip('rain', event)" title="Light to Moderate Rain">
            🌧️ वर्षा
          </button>
          <button type="button" class="rain-chip" data-val="heavy_rain" onclick="setRainIntensityFromChip('heavy_rain', event)" title="Heavy Rainfall (64.5 - 115.5 mm)">
            🌧️ भारी
          </button>
          <button type="button" class="rain-chip" data-val="very_heavy_rain" onclick="setRainIntensityFromChip('very_heavy_rain', event)" title="Very Heavy Rainfall (115.6 - 204.4 mm)">
            ⛈️ अति भारी
          </button>
          <button type="button" class="rain-chip" data-val="extremely_heavy_rain" onclick="setRainIntensityFromChip('extremely_heavy_rain', event)" title="Extremely Heavy Rainfall (>204.4 mm)">
            🌊 अत्यंत
          </button>
        </div>
      `;

      // Prevent label click when clicking inside rainWrapper
      rainWrapper.addEventListener("click", (e) => e.stopPropagation());

      const select = rainWrapper.querySelector("#rainIntensitySelect");
      if (select) {
        select.addEventListener("change", (e) => {
          const val = e.target.value;
          const iconEl = document.getElementById("icon_rain");
          if (iconEl) {
            if (val === "heavy_rain")
              iconEl.src = "assets/weather-icons/heavyrain.png";
            else if (val === "very_heavy_rain")
              iconEl.src = "assets/weather-icons/veryheavyrain.png";
            else if (val === "extremely_heavy_rain")
              iconEl.src = "assets/weather-icons/extremelyveryheavyrain.png";
            else iconEl.src = "assets/weather-icons/rain.png";
          }
          if (typeof syncRainChipsUI === 'function') {
            syncRainChipsUI(val);
          }
        });
      }
      rainWrapperToAppend = rainWrapper;
    }

    grid.appendChild(wrapper);
    if (rainWrapperToAppend) {
      grid.appendChild(rainWrapperToAppend);
    }
  });
}

// Setup event listeners
function setupEventListeners() {
  // District search
  const districtSearch = document.getElementById("districtSearch");
  if (districtSearch) {
    districtSearch.addEventListener("input", function (e) {
      const searchTerm = e.target.value.toLowerCase();
      document.querySelectorAll(".district-checkbox").forEach((label) => {
        const text = label.textContent.toLowerCase();
        label.style.display = text.includes(searchTerm) ? "flex" : "none";
      });
    });
  }

  // Image Aspect Ratio Selector
  const imageAspectRatio = document.getElementById("imageAspectRatio");
  if (imageAspectRatio) {
    imageAspectRatio.addEventListener("change", function (e) {
      const val = e.target.value;
      const customInputs = document.getElementById("customImageRatioInputs");
      const cardContainer = document.getElementById("warningCardContainer");

      if (val === "custom") {
        customInputs.style.display = "flex";
      } else {
        customInputs.style.display = "none";
        if (cardContainer) {
          cardContainer.style.aspectRatio = val === "auto" ? "auto" : val;
        }
      }
    });
  }
}

// अपडेट: चुने हुए जिलों की संख्या दिखाएं
function updateDistrictCount() {
  const countEl = document.getElementById("selectedDistrictCount");
  if (countEl) {
    countEl.innerText = selectedDistricts.length;
  }
}

// जिले चुनने पर लिस्ट को रिऑर्डर करें (चुने हुए सबसे ऊपर)
function reorderDistrictList() {
  const grid = document.getElementById("districtGrid");
  if (!grid) return;
  const labels = Array.from(grid.querySelectorAll(".district-checkbox"));
  labels.sort((a, b) => {
    const aSelected = a.classList.contains("selected");
    const bSelected = b.classList.contains("selected");
    if (aSelected && !bSelected) return -1;
    if (!aSelected && bSelected) return 1;
    return parseInt(a.dataset.id) - parseInt(b.dataset.id); // बाकी को डिफ़ॉल्ट क्रम में रखें
  });
  labels.forEach((label) => grid.appendChild(label));
}

// Toggle district selection
function toggleDistrict(districtId, skipZoom = false) {
  const index = selectedDistricts.indexOf(districtId);
  const checkbox = document.querySelector(
    `#districtGrid input[value="${districtId}"]`,
  );
  const label = document.querySelector(
    `.district-checkbox[data-id="${districtId}"]`,
  );

  if (index === -1) {
    selectedDistricts.push(districtId);
    if (checkbox) checkbox.checked = true;
    if (label) label.classList.add("selected");

    // Update map marker
    if (districtLayers[districtId]) {
      districtLayers[districtId].setStyle({
        fillColor: getDistrictRegionColor(districtId),
        weight: 3,
        color: "#000000",
        dashArray: "",
        fillOpacity: 0.9,
      });
    }
  } else {
    selectedDistricts.splice(index, 1);
    if (checkbox) checkbox.checked = false;
    if (label) label.classList.remove("selected");

    // Update map marker back to transparent
    if (districtLayers[districtId]) {
      const isFmoOn = typeof geoJsonLayers !== 'undefined' && geoJsonLayers.fmo_patna && typeof map !== 'undefined' && map && map.hasLayer(geoJsonLayers.fmo_patna);
      districtLayers[districtId].setStyle({
        fillColor: getDistrictRegionColor(districtId),
        weight: 1.5,
        color: "#000000",
        dashArray: "",
        fillOpacity: isFmoOn ? 0.08 : 0.3,
      });
    }
  }

  reorderDistrictList(); // लिस्ट अपडेट करें
  updateDistrictCount(); // संख्या अपडेट करें

  // Auto-zoom to selected districts
  const autoZoomEnabled = document.getElementById("autoZoomToggle")?.checked;
  if (!skipZoom && map && autoZoomEnabled) {
    if (selectedDistricts.length > 0) {
      const group = L.featureGroup();
      selectedDistricts.forEach((id) => {
        if (districtLayers[id]) {
          group.addLayer(districtLayers[id]);
        }
      });
      if (group.getLayers().length > 0) {
        map.fitBounds(group.getBounds(), { maxZoom: 9, padding: [5, 5] });
      }
    } else {
      map.setView([25.6, 85.6], 7);
    }
  }

  // Auto-update block report when districts are toggled
  if (typeof updateBlockReport === "function") {
    clearTimeout(window.blockReportTimeout);
    window.blockReportTimeout = setTimeout(updateBlockReport, 300);
  }
}
// Select all districts
function selectAllDistricts() {
  const group = L.featureGroup(); // बाउंड्स (Bounds) कैलकुलेट करने के लिए ग्रुप बनाएं
  districtsData.forEach((d) => {
    if (!selectedDistricts.includes(d.id)) {
      toggleDistrict(d.id, true); // bulk action me zoom skip karein
    }
    if (districtLayers[d.id]) {
      group.addLayer(districtLayers[d.id]);
    }
  });

  // मैप को सभी चुने हुए जिलों के हिसाब से फिट करें
  const autoZoomEnabled = document.getElementById("autoZoomToggle")?.checked;
  if (map && group.getLayers().length > 0 && autoZoomEnabled) {
    map.fitBounds(group.getBounds(), { maxZoom: 9, padding: [5, 5] });
  }
}
function clearDistricts() {
  [...selectedDistricts].forEach((id) => toggleDistrict(id, true)); // bulk action me zoom skip karein

  const autoZoomEnabled = document.getElementById("autoZoomToggle")?.checked;
  if (map && autoZoomEnabled) {
    map.setView([25.6, 85.6], 7); // मैप को डिफ़ॉल्ट ज़ूम पर सेट करें
  }
}

// Toggle phenomena selection
function togglePhenomena(phenomId) {
  const index = selectedPhenomena.indexOf(phenomId);
  const item = document.querySelector(`.phenomena-item[data-id="${phenomId}"]`);

  if (index === -1) {
    selectedPhenomena.push(phenomId);
    if (item) item.classList.add("selected");
  } else {
    selectedPhenomena.splice(index, 1);
    if (item) item.classList.remove("selected");
  }

  // Toggle Fog intensity section visibility smoothly
  if (phenomId === "fog") {
    const fogWrapper = document.getElementById("fogIntensityWrapper");
    const fogContainer = document.querySelector(".fog-phenomena-container");
    if (fogWrapper) {
      if (selectedPhenomena.includes("fog")) {
        fogWrapper.style.display = "block";
        fogWrapper.style.maxHeight = "360px";
        fogWrapper.style.opacity = "1";
        fogWrapper.style.padding = "10px 12px";
        fogWrapper.style.border = "1px solid #cbd5e1";
        fogWrapper.style.marginTop = "8px";
        if (fogContainer) fogContainer.classList.add("selected");

        // Auto-sync fog sub-option with current warning level
        const currentWarnLevel = selectedWarningLevel || "yellow";
        const targetRadio = document.querySelector(`input[name="fogAlertLevel"][value="${currentWarnLevel}"]`);
        if (targetRadio) {
          targetRadio.checked = true;
          document.querySelectorAll(".fog-sub-option").forEach((opt) => opt.classList.remove("active"));
          targetRadio.closest(".fog-sub-option")?.classList.add("active");
        }
      } else {
        fogWrapper.style.maxHeight = "0";
        fogWrapper.style.opacity = "0";
        fogWrapper.style.padding = "0";
        fogWrapper.style.border = "none";
        fogWrapper.style.marginTop = "0";
        setTimeout(() => {
          if (!selectedPhenomena.includes("fog")) {
            fogWrapper.style.display = "none";
          }
        }, 350);
        if (fogContainer) fogContainer.classList.remove("selected");
      }
    }
  }

  // Toggle Rain intensity dropdown visibility smoothly
  if (phenomId === "rain") {
    const rainWrapper = document.getElementById("rainIntensityWrapper");
    if (rainWrapper) {
      if (selectedPhenomena.includes("rain")) {
        rainWrapper.style.display = "block";
        setTimeout(() => {
          rainWrapper.style.maxHeight = "150px";
          rainWrapper.style.opacity = "1";
          rainWrapper.style.marginTop = "4px";
          rainWrapper.style.padding = "8px 10px";
          rainWrapper.style.border = "1px solid #bae6fd";
        }, 10);
      } else {
        rainWrapper.style.maxHeight = "0";
        rainWrapper.style.opacity = "0";
        rainWrapper.style.marginTop = "0";
        rainWrapper.style.padding = "0";
        rainWrapper.style.border = "none";
        setTimeout(() => {
          if (!selectedPhenomena.includes("rain")) {
            rainWrapper.style.display = "none";
          }
        }, 300);
      }
    }
  }

  // Toggle Wind Speed Section visibility smoothly
  if (phenomId === "gusty_wind") {
    const windSection = document.getElementById("windSpeedSection");
    if (windSection) {
      const isSelected = selectedPhenomena.includes("gusty_wind");
      if (isSelected) {
        windSection.style.maxHeight = "500px";
        windSection.style.opacity = "1";
        windSection.style.marginBottom = "15px";
        windSection.style.padding = "15px";
      } else {
        windSection.style.maxHeight = "0";
        windSection.style.opacity = "0";
        windSection.style.marginBottom = "0";
        windSection.style.padding = "0 15px";
        selectWindSpeed(null); // Clear selection if hidden
      }
    }
  }
}

// Select Fog Alert Level and sync with Warning Level
function selectFogAlertLevel(level, event) {
  if (event) event.stopPropagation();
  const radio = document.querySelector(`input[name="fogAlertLevel"][value="${level}"]`);
  if (radio) radio.checked = true;

  document.querySelectorAll(".fog-sub-option").forEach((opt) => opt.classList.remove("active"));
  const activeOpt = document.querySelector(`.fog-sub-option.${level}`);
  if (activeOpt) activeOpt.classList.add("active");

  // Keep the main warning level synchronized
  selectWarningLevel(level);

  // If nowcast output card is currently visible, refresh text dynamically
  if (document.getElementById("nowcastOutput")?.classList.contains("active")) {
    generateWarning(true);
  }
}
window.selectFogAlertLevel = selectFogAlertLevel;

// Select warning level
function selectWarningLevel(level) {
  selectedWarningLevel = level;
  document.querySelectorAll(".warning-option").forEach((opt) => {
    opt.classList.remove("selected");
    opt.querySelector("input").checked = false;
  });

  const selectedOption = document.querySelector(`.warning-option.${level}`);
  if (selectedOption) {
    selectedOption.classList.add("selected");
    selectedOption.querySelector("input").checked = true;
  }

  // --- Dynamic Body Theme Glow (For CSS Variables) ---
  document.body.classList.remove(
    "warning-yellow",
    "warning-orange",
    "warning-red",
    "warning-green",
  );
  document.body.classList.add(`warning-${level}`);

  // --- Sync Fog alert sub-option if present ---
  const fogRadio = document.querySelector(`input[name="fogAlertLevel"][value="${level}"]`);
  if (fogRadio) {
    fogRadio.checked = true;
    document.querySelectorAll(".fog-sub-option").forEach((opt) => opt.classList.remove("active"));
    fogRadio.closest(".fog-sub-option")?.classList.add("active");
  }

  // --- Screen Edge Glow Effect ---
  const glowDiv = document.getElementById("screenEdgeGlow");
  if (glowDiv) {
    glowDiv.className = ""; // Reset old glow
    void glowDiv.offsetWidth; // Trigger DOM reflow to restart animation
    if (level === "yellow" || level === "orange" || level === "red") {
      glowDiv.classList.add(`glow-${level}`);
      setTimeout(() => {
        glowDiv.classList.remove(`glow-${level}`);
      }, 800); // 800ms के बाद ग्लो इफ़ेक्ट हट जाएगा
    }
  }
}

// Select wind speed
function selectWindSpeed(speed) {
  selectedWindSpeed = speed;
  document.querySelectorAll(".wind-option").forEach((opt) => {
    opt.classList.remove("selected");
    opt.querySelector("input").checked = false;
  });

  // Find the clicked option
  const options = document.querySelectorAll(".wind-option");
  options.forEach((opt) => {
    if (opt.querySelector("input").value === speed) {
      opt.classList.add("selected");
      opt.querySelector("input").checked = true;
    }
  });

  // Show or Hide Custom Wind Speed Input if it exists in HTML
  const customContainer = document.getElementById("customWindSpeedContainer");
  if (customContainer) {
    customContainer.style.display = speed === "custom" ? "block" : "none";
  }
}

// Toggle multiple districts automatically by Region checkbox
function toggleRegion(region, isChecked) {
  if (typeof subRegionDistricts !== "undefined" && subRegionDistricts[region]) {
    const districts = subRegionDistricts[region];
    districts.forEach((districtId) => {
      const isSelected = selectedDistricts.includes(districtId);
      if (isChecked && !isSelected) {
        toggleDistrict(districtId, true); // bulk action me zoom skip karein
      } else if (!isChecked && isSelected) {
        toggleDistrict(districtId, true); // bulk action me zoom skip karein
      }
    });

    // Auto-zoom to selected districts
    const autoZoomEnabled = document.getElementById("autoZoomToggle")?.checked;
    if (map && autoZoomEnabled) {
      if (selectedDistricts.length > 0) {
        const group = L.featureGroup();
        selectedDistricts.forEach((id) => {
          if (districtLayers[id]) {
            group.addLayer(districtLayers[id]);
          }
        });
        if (group.getLayers().length > 0) {
          map.fitBounds(group.getBounds(), { maxZoom: 9, padding: [5, 5] });
        }
      } else {
        map.setView([25.6, 85.6], 7);
      }
    }
  }
}

// Update date and time
function updateDateTime() {
  if (!isAutoTimeUpdate) return;
  const now = new Date();
  // समय को निकटतम 5 मिनट के गुणज में राउंड करें (Round to nearest 5 minutes)
  const coeff = 1000 * 60 * 5;
  const roundedDate = new Date(Math.round(now.getTime() / coeff) * coeff);
  updateTimeDisplay(roundedDate);
}

function updateTimeDisplay(dateObj) {
  const formatCustomDate = (d) => {
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const month = months[d.getMonth()];
    const day = String(d.getDate()).padStart(2, "0");
    const year = d.getFullYear();
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12; // 0 बजे को 12 दिखाएं
    const strHours = String(hours).padStart(2, "0");
    return `${month} ${day},${year} ; ${strHours}:${minutes} ${ampm}`;
  };
  const timeStr = formatCustomDate(dateObj);
  const issueEl = document.getElementById("issueDateTime");
  if (issueEl) issueEl.innerText = timeStr;

  const validDate = new Date(dateObj.getTime() + 3 * 60 * 60 * 1000); // +3 hours
  const validStr = formatCustomDate(validDate);
  const validEl = document.getElementById("validityTime");
  if (validEl) validEl.innerText = validStr;
}

function toggleTimeManualMode() {
  isAutoTimeUpdate = !isAutoTimeUpdate;
  const btn = document.querySelector(".btn-time-edit");
  const inputs = document.getElementById("manualTimeInputs");

  if (isAutoTimeUpdate) {
    if (btn) {
      btn.classList.remove("active");
      btn.innerHTML = '<i class="fas fa-edit"></i> Edit Time';
    }
    if (inputs) inputs.style.display = "none";
    updateDateTime();
  } else {
    if (btn) {
      btn.classList.add("active");
      btn.innerHTML = '<i class="fas fa-times"></i> Cancel Edit';
    }
    if (inputs) inputs.style.display = "block";
    const now = new Date();
    const coeff = 1000 * 60 * 5;
    const roundedDate = new Date(Math.round(now.getTime() / coeff) * coeff);
    roundedDate.setMinutes(
      roundedDate.getMinutes() - roundedDate.getTimezoneOffset(),
    );
    const manualInput = document.getElementById("manualIssueInput");
    if (manualInput) manualInput.value = roundedDate.toISOString().slice(0, 16);
  }
}

function applyManualTime() {
  const inputVal = document.getElementById("manualIssueInput").value;
  if (inputVal) {
    const manualDate = new Date(inputVal);
    updateTimeDisplay(manualDate);
  }
}

// Apply Custom Image Aspect Ratio
function applyCustomImageRatio() {
  const w = document.getElementById("customImageRatioW").value;
  const h = document.getElementById("customImageRatioH").value;
  const cardContainer = document.getElementById("warningCardContainer");

  if (w > 0 && h > 0 && cardContainer) {
    cardContainer.style.aspectRatio = `${w} / ${h}`;
  } else {
    alert(
      "कृपया चौड़ाई (Width) और ऊंचाई (Height) के लिए सही संख्या दर्ज करें।\nPlease enter valid positive numbers for Width and Height.",
    );
  }
}

// Generate Nowcast (Updated Logic from index.html)
function generateNowcast(isDynamicUpdate = false) {
  // 1. Get Selected Districts
  const selectedDistrictsList = [];
  const districtCheckboxes = document.querySelectorAll(
    ".district-checkbox.selected",
  ); // Assuming class 'selected' is toggled
  // Also check for checked inputs just in case class isn't used alone
  document
    .querySelectorAll(".district-checkbox input:checked")
    .forEach((input) => {
      const parent = input.closest(".district-checkbox");
      if (!parent.classList.contains("selected")) {
        // Add if not already processed via class
        const label = parent.innerText.trim();
        processDistrictLabel(label, selectedDistrictsList);
      }
    });

  // Use class based selection primary
  districtCheckboxes.forEach((cb) => {
    const label = cb.innerText.trim();
    processDistrictLabel(label, selectedDistrictsList);
  });

  // Deduplicate logic just in case
  const uniqueDistricts = [
    ...new Map(
      selectedDistrictsList.map((item) => [item["en"], item]),
    ).values(),
  ];

  // Validation
  if (uniqueDistricts.length === 0) {
    if (!isDynamicUpdate) {
      alert(
        "कृपया कम से कम एक जिला चुनें!\nPlease select at least one district!",
      );
    }
    return;
  }

  // 2. Format District Lists
  let districtTextEn = "";
  let districtTextHi = "";

  if (uniqueDistricts.length > 0) {
    // English Formatting
    const enNames = uniqueDistricts.map((d) => d.en.toUpperCase());
    if (enNames.length === 1) {
      districtTextEn = enNames[0] + " district";
    } else if (enNames.length === 2) {
      districtTextEn = enNames.join(" and ") + " districts";
    } else {
      const last = enNames.pop();
      districtTextEn = enNames.join(", ") + " and " + last + " districts";
    }

    // Hindi Formatting
    const hiNames = uniqueDistricts.map((d) => d.hi);
    if (hiNames.length === 1) {
      districtTextHi = hiNames[0] + " जिले";
    } else if (hiNames.length === 2) {
      districtTextHi = hiNames.join(" और ") + " जिले";
    } else {
      const last = hiNames.pop();
      districtTextHi = hiNames.join(", ") + " और " + last + " जिले";
    }
  } else {
    districtTextEn = "[SELECT DISTRICT]";
    districtTextHi = "[जिला चुनें]";
  }

  // 3. Get Warning Level
  const warningLevelInput = document.querySelector(
    'input[name="warningLevel"]:checked',
  );
  const warningLevel = warningLevelInput ? warningLevelInput.value : "green";

  // 4. Get Selected Phenomena & Select Template
  // Get all selected items
  const phenomenaItems = document.querySelectorAll(".phenomena-item.selected");

  // Map selected DOM elements back to data objects to maintain fixed order
  let selectedPhenomData = [];

  // We look for the ID stored in the input value within the label
  phenomenaItems.forEach((item) => {
    const input = item.querySelector("input");
    if (input) {
      const pData = weatherPhenomena.find((p) => p.id === input.value);
      if (pData) selectedPhenomData.push(pData);
    }
  });

  if (selectedPhenomData.length === 0) {
    if (!isDynamicUpdate) {
      alert(
        "कृपया कम से कम एक मौसम घटना चुनें!\nPlease select at least one weather phenomenon!",
      );
    }
    return;
  }

  // Sort selected phenomena based on index in global weatherPhenomena array (Fixed Order)
  selectedPhenomData.sort((a, b) => {
    return weatherPhenomena.indexOf(a) - weatherPhenomena.indexOf(b);
  });

  // Check for specific conditions
  const hasWind = selectedPhenomData.some((p) => p.id === "gusty_wind");
  const hasHail = selectedPhenomData.some((p) => p.id === "hail");
  const hasRain = selectedPhenomData.some((p) => p.id === "rain");

  // Filter out Wind from the main list (handled separately in text generation)
  const mainPhenomena = selectedPhenomData.filter((p) => p.id !== "gusty_wind");

  // Determine Wind Speed Text based on Alert Level
  let windSpeedHi = "";
  let windSpeedEn = "";

  if (hasWind) {
    // Use selected wind speed if available, otherwise fallback to auto
    const windInput = document.querySelector('input[name="windSpeed"]:checked');
    let speedRange = windInput ? windInput.value : null;

    if (speedRange === "custom") {
      const customInput = document.getElementById("customWindSpeedInput");
      speedRange =
        customInput && customInput.value.trim() !== ""
          ? customInput.value.trim()
          : "40-50";
    } else if (!speedRange) {
      speedRange = "30-40"; // Default
      if (warningLevel === "orange") speedRange = "40-50";
      if (warningLevel === "red") speedRange = "50-60";
      if (warningLevel === "red" && hasHail) speedRange = "60-70";
    }

    windSpeedHi = `(हवा की गति ${speedRange} कि.मी. प्रति घंटे तक)`;
    windSpeedEn = `(wind speed upto ${speedRange} Kmph)`;
  }

  // 5. Generate Warning Text
  let warningEn = "";
  let warningHi = "";

  // Construct Phenomena List String (Hindi)
  let phenomStrHi = "";
  if (mainPhenomena.length > 0) {
    let names = mainPhenomena.map((p) => {
      if (p.id === "rain") {
        const rainVal =
          document.getElementById("rainIntensitySelect")?.value || "rain";
        if (rainVal === "heavy_rain") return "भारी वर्षा";
        if (rainVal === "very_heavy_rain") return "अत्यधिक भारी वर्षा";
        if (rainVal === "extremely_heavy_rain") return "अत्यंत भारी वर्षा";
        return p.hindi;
      }
      return p.hindi;
    });

    if (names.length === 1) {
      phenomStrHi = names[0];
    } else {
      const last = names.pop();
      phenomStrHi = names.join(", ") + " तथा " + last;
    }
  }

  // Construct Phenomena List String (English)
  let phenomStrEn = "";
  if (mainPhenomena.length > 0) {
    let names = mainPhenomena.map((p) => {
      if (p.id === "rain") {
        const rainVal =
          document.getElementById("rainIntensitySelect")?.value || "rain";
        if (rainVal === "heavy_rain") return "heavy rainfall";
        if (rainVal === "very_heavy_rain") return "very heavy rainfall";
        if (rainVal === "extremely_heavy_rain")
          return "extremely heavy rainfall";
        return p.name.toLowerCase();
      }
      return p.name.toLowerCase();
    });

    if (names.length === 1) {
      phenomStrEn = names[0];
    } else {
      const last = names.pop();
      phenomStrEn = names.join(", ") + " and " + last;
    }
  }

  // Attach Wind to Phenomena String
  let fullPhenomHi = phenomStrHi;
  let fullPhenomEn = phenomStrEn;

  if (hasWind) {
    if (fullPhenomHi) fullPhenomHi += " के साथ तेज हवा " + windSpeedHi;
    else fullPhenomHi = "तेज हवा " + windSpeedHi;

    if (fullPhenomEn)
      fullPhenomEn += " accompanied with Gusty wind " + windSpeedEn;
    else fullPhenomEn = "Gusty wind " + windSpeedEn;
  }

  // Check if Fog phenomenon is selected
  const isFogSelected = selectedPhenomData.some((p) => p.id === "fog");

  // GENERATE SENTENCES BASED ON WARNING LEVEL & PHENOMENA TYPE
  const isUpdate =
    document.getElementById("updateWarningToggle")?.checked || false;
  const language =
    document.getElementById("localLanguageSelect")?.value || "hindi";
  const actionVerbHi = isUpdate ? "जारी रहने" : "होने";

  if (isFogSelected) {
    // Format districts for Fog as in IMD Fog standard (comma-separated list)
    const fogEnNames = uniqueDistricts.map((d) => d.en.toUpperCase()).join(", ") + " district";
    const fogHiNames = uniqueDistricts.map((d) => d.hi).join(", ") + " जिले";

    if (warningLevel === "red") {
      if (language === "bhojpuri") {
        warningHi = `${fogHiNames} के अनेकन जगहन में अगिला तीन घंटा के दौरान घना से बहुते घना कोहरा / कुहासा छाए रहे के प्रबल संभावना बा।`;
      } else if (language === "maithili") {
        warningHi = `${fogHiNames} के अनेक स्थान सभ में अगिला तीन घंटा के दौरान घना सँ बहुत घना कोहरा / कुहासा छाएल रहबाक प्रबल सम्भावना अछि।`;
      } else {
        warningHi = `${fogHiNames} के अनेक स्थानों में अगले तीन घंटे के दौरान घना से बहुत घना कोहरा / कुहासा छाए रहने की प्रबल संभावना है।`;
      }
      warningEn = `Some parts of ${fogEnNames} would experience dense to very dense fog at many places during the next three hours.`;
    } else if (warningLevel === "orange") {
      if (language === "bhojpuri") {
        warningHi = `${fogHiNames} के कुछ जगहन में अगिला तीन घंटा के दौरान घना से बहुते घना कोहरा / कुहासा छाए रहे के प्रबल संभावना बा।`;
      } else if (language === "maithili") {
        warningHi = `${fogHiNames} के किछु स्थान सभ में अगिला तीन घंटा के दौरान घना सँ बहुत घना कोहरा / कुहासा छाएल रहबाक प्रबल सम्भावना अछि।`;
      } else {
        warningHi = `${fogHiNames} के कुछ स्थानों में अगले तीन घंटे के दौरान घना से बहुत घना कोहरा / कुहासा छाए रहने की प्रबल संभावना है।`;
      }
      warningEn = `Some parts of ${fogEnNames} would experience dense to very dense fog during the next three hours.`;
    } else if (warningLevel === "yellow") {
      if (language === "bhojpuri") {
        warningHi = `${fogHiNames} में अगिला तीन घंटा के दौरान घना कोहरा / कुहासा छाए रहे के प्रबल संभावना बा।`;
      } else if (language === "maithili") {
        warningHi = `${fogHiNames} में अगिला तीन घंटा के दौरान घना कोहरा / कुहासा छाएल रहबाक प्रबल सम्भावना अछि।`;
      } else {
        warningHi = `${fogHiNames} में अगले तीन घंटे के दौरान घना कोहरा / कुहासा छाए रहने की प्रबल संभावना है।`;
      }
      warningEn = `Some parts of ${fogEnNames} would experience dense fog at one or two places during the next three hours.`;
    } else {
      warningHi = "कोई चेतावनी नहीं।";
      warningEn = "No Warning.";
    }
  } else if (warningLevel === "yellow") {
    if (language === "bhojpuri") {
      warningHi = `${districtTextHi} के कुछ भागन में अगिला 1-3 घंटा में हल्का से मध्यम ${fullPhenomHi} ${isUpdate ? "जारी रहे" : "होखे"} के संभावना बा।`;
    } else if (language === "maithili") {
      warningHi = `${districtTextHi} के किछु भागमे अगिला 1-3 घन्टामे हल्का सँ मध्यम ${fullPhenomHi} ${isUpdate ? "जारी रहबाक" : "हेबाक"} सम्भावना अछि।`;
    } else {
      warningHi = `${districtTextHi} के कुछ भागों में अगले एक से तीन घंटे में हल्के से मध्यम दर्जे की ${fullPhenomHi} ${actionVerbHi} की संभावना है।`;
    }
    warningEn = `Some parts of ${districtTextEn} ${isUpdate ? "are likely to continue experiencing" : "are likely to experience"} light to moderate ${fullPhenomEn} within next one to three hours.`;
  } else if (warningLevel === "orange") {
    if (language === "bhojpuri") {
      warningHi = `${districtTextHi} के कुछ भागन में अगिला 2-3 घंटा में मध्यम ${fullPhenomHi} ${isUpdate ? "लगातार रहे" : "होखे"} के प्रबल संभावना बा। सतर्क रहीं।`;
    } else if (language === "maithili") {
      warningHi = `${districtTextHi} के किछु भागमे अगिला 2-3 घन्टामे मध्यम ${fullPhenomHi} ${isUpdate ? "लगातार रहबाक" : "हेबाक"} प्रबल सम्भावना अछि। सतर्क रहू।`;
    } else {
      warningHi = `${districtTextHi} के कुछ भागों में अगले दो से तीन घंटे में मध्यम दर्जे की ${fullPhenomHi} ${actionVerbHi} की प्रबल संभावना है।`;
    }
    warningEn = `Some parts of ${districtTextEn} ${isUpdate ? "are very likely to continue experiencing" : "are very likely to experience"} moderate ${fullPhenomEn} within next two to three hours.`;
  } else if (warningLevel === "red") {
    if (language === "bhojpuri") {
      warningHi = `${districtTextHi} के कुछ भागन में अगिला 2-3 घंटा में भारी ${fullPhenomHi} ${isUpdate ? "प्रचंड रूप से जारी रहे" : "होखे"} के भारी संभावना बा। तुरंत बचाव करीं।`;
    } else if (language === "maithili") {
      warningHi = `${districtTextHi} के किछु भागमे अगिला 2-3 घन्टामे भारी ${fullPhenomHi} ${isUpdate ? "प्रचण्ड रूप सँ जारी रहबाक" : "हेबाक"} भारी सम्भावना अछि। तुरुन्त बचाव करू।`;
    } else {
      warningHi = `${districtTextHi} के कुछ भागों में अगले दो से तीन घंटे में तीव्र दर्जे की ${fullPhenomHi} ${actionVerbHi} की प्रबल संभावना है।`;
    }
    warningEn = `Some parts of ${districtTextEn} ${isUpdate ? "are very likely to continue experiencing" : "are very likely to experience"} severe ${fullPhenomEn} within next two to three hours.`;
  } else {
    warningHi = "कोई चेतावनी नहीं। / कवनो चेतावनी नईखे। / कोनो चेतावनी नहि।";
    warningEn = "No Warning.";
  }

  // Cleanup double spaces if any
  warningHi = warningHi.replace(/\s+/g, " ").trim();
  warningEn = warningEn.replace(/\s+/g, " ").trim();
  warningHi = warningHi.replace(/"/g, "");
  warningEn = warningEn.replace(/"/g, "");

  // 6. Update UI
  document.getElementById("warningTextHindi").innerText = warningHi;
  document.getElementById("warningTextEnglish").innerText = warningEn;

  // Update Warning Code Box
  const codeBox = document.getElementById("warningCodeBox");
  codeBox.className = `warning-code-box ${warningLevel}`;

  // Update IMD Header color based on warning Level
  const imdHeader = document.querySelector(".imd-header");
  if (imdHeader) {
    imdHeader.className = `imd-header ${warningLevel}`;
  }

  // Update Premium Box Borders
  document.querySelectorAll(".dyn-border").forEach(box => {
    // Preserve base classes and just append the new warning level
    box.className = `premium-warning-box dyn-border ${warningLevel}`;
  });

  let codeTitle = "NO WARNING";
  if (isFogSelected) {
    if (warningLevel === "yellow") codeTitle = "Yellow: Watch (be updated)";
    if (warningLevel === "orange") codeTitle = "Orange: Alert(be prepared)";
    if (warningLevel === "red") codeTitle = "RED: Alert(Take action)";
  } else {
    if (warningLevel === "yellow") codeTitle = "YELLOW: Watch (be updated)";
    if (warningLevel === "orange") codeTitle = "ORANGE: Alert(be prepared)";
    if (warningLevel === "red") codeTitle = "RED: Warning (Take action)";
  }
  codeBox.innerText = codeTitle;

  // Update Guidelines
  updateGuidelinesView();

  // If dynamic update triggered by a toggle, skip loading and scrolling
  if (isDynamicUpdate === true) {
    document.getElementById("nowcastOutput").style.display = "block";
    document.getElementById("nowcastOutput").classList.add("active");
    return;
  }

  // Show Loading Animation & Display output
  showLoading();
  setTimeout(() => {
    hideLoading();
    document.getElementById("nowcastOutput").style.display = "block";
    document.getElementById("nowcastOutput").classList.add("active");
    document
      .getElementById("nowcastOutput")
      .scrollIntoView({ behavior: "smooth" });
  }, 500);
}

// Helper to process label "Name / नाम"
function processDistrictLabel(label, list) {
  let en = label;
  let hi = label;

  const match = label.match(/^(.+?)\s*\((.+?)\)$/);
  if (match) {
    hi = match[1].trim();
    en = match[2].trim();
  } else if (label.includes("/")) {
    const parts = label.split("/");
    en = parts[0].trim();
    hi = parts.length > 1 ? parts[1].trim() : en;
  }

  const exists = list.find((d) => d.en === en);
  if (!exists) {
    list.push({ en, hi });
  }
}

// Preview nowcast
function previewNowcast() {
  generateNowcast();
}

// Clear all selections
function clearAll() {
  clearDistricts();
  selectedPhenomena = [];
  document.querySelectorAll(".phenomena-item").forEach((item) => {
    item.classList.remove("selected");
    item.querySelector("input").checked = false;
  });

  // Clear Rain Dropdown selection
  const rainSelect = document.getElementById("rainIntensitySelect");
  if (rainSelect) {
    rainSelect.value = "rain";
    rainSelect.dispatchEvent(new Event("change")); // Reset to default rain icon
  }
  const rainWrapper = document.getElementById("rainIntensityWrapper");
  if (rainWrapper) {
    rainWrapper.style.maxHeight = "0";
    rainWrapper.style.opacity = "0";
    rainWrapper.style.marginTop = "0";
    rainWrapper.style.padding = "0";
    rainWrapper.style.border = "none";
    rainWrapper.style.display = "none";
  }

  // Clear Wind Section visual smoothly
  const windSection = document.getElementById("windSpeedSection");
  if (windSection) {
    windSection.style.maxHeight = "0";
    windSection.style.opacity = "0";
    windSection.style.marginBottom = "0";
    windSection.style.padding = "0 15px";
  }

  // Custom wind speed container reset
  const customContainer = document.getElementById("customWindSpeedContainer");
  if (customContainer) {
    customContainer.style.display = "none";
    const customInput = document.getElementById("customWindSpeedInput");
    if (customInput) customInput.value = "";
  }

  // Clear region highlights map reset
  document
    .querySelectorAll('#regionSelector input[type="checkbox"]')
    .forEach((cb) => {
      cb.checked = false;
    });

  // Reset email modal if needed, though strictly not necessary as it regenerates on open
  if (document.getElementById("emailModal").style.display !== "none") {
    openEmailModal(); // Refresh if open
  }

  document.getElementById("nowcastOutput").classList.remove("active");

  // Reset map view to default center and zoom
  if (map) {
    map.setView([25.6, 85.6], 7);
  }
}

// --- Email Generation Logic (Updated per request) ---
function openEmailModal() {
  const modal = document.getElementById("emailModal");
  const textarea = document.getElementById("emailListText");
  const listView = document.getElementById("emailListView");

  // Helper to extract only email addresses
  const extractPureEmails = (str) => {
    if (!str) return "";
    const matches = str.match(/([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/gi);
    return matches ? matches.join(", ") : str;
  };

  const pureDefaultEmails = extractPureEmails(defaultEmails);

  let html = `<div style="margin-bottom: 15px; padding: 12px 15px; background: linear-gradient(135deg, #f0f4ff, #e6eeff); border-radius: 8px; border: 1px solid #c3d9ff; box-shadow: 0 4px 6px rgba(0,0,0,0.03);">
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
      <strong style="color: #1e3a8a; font-size: 14px;"><i class="fas fa-users" style="color:#3b82f6; margin-right:6px;"></i> डिफ़ॉल्ट ईमेल (Default Emails)</strong>
    </div>
    <div style="font-size: 13px; color: #334155; word-break: break-all; background: rgba(255,255,255,0.7); padding: 10px 12px; border-radius: 6px; border: 1px dashed #93c5fd;">${pureDefaultEmails}</div>
  </div>`;

  // Get selected district emails
  const selectedDistrictEmails = [];
  
  if (selectedDistricts.length > 0) {
    html += `<div style="margin-top: 15px; background: #ffffff; border-radius: 10px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.06);">
      <div style="background: linear-gradient(90deg, #f0fdf4, #dcfce7); padding: 12px 15px; border-bottom: 1px solid #bbf7d0; display:flex; align-items:center; gap:8px;">
        <i class="fas fa-map-marker-alt" style="color:#16a34a; font-size: 16px;"></i>
        <strong style="color: #166534; font-size: 14px;">चयनित जिलों के ईमेल (Selected Districts)</strong>
        <span style="background: #22c55e; color: white; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: bold; margin-left:auto;">${selectedDistricts.length}</span>
      </div>
      <div style="max-height: 250px; overflow-y: auto;">
      <table style="width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13px; text-align: left;">
        <thead style="position: sticky; top: 0; background: #f8fafc; z-index: 10;">
          <tr style="color: #475569; text-transform: uppercase; font-size: 11px; letter-spacing: 0.5px;">
            <th style="padding: 10px 15px; border-bottom: 2px solid #e2e8f0; width: 40px; text-align: center;">#</th>
            <th style="padding: 10px 15px; border-bottom: 2px solid #e2e8f0; width: 30%;">District Name (Eng)</th>
            <th style="padding: 10px 15px; border-bottom: 2px solid #e2e8f0; width: 25%;">जिला (Hindi)</th>
            <th style="padding: 10px 15px; border-bottom: 2px solid #e2e8f0;">Email ID</th>
          </tr>
        </thead>
        <tbody>`;
      
    let rowIdx = 1;
    selectedDistricts.forEach((id) => {
      const dist = districtsData.find((d) => d.id === id);
      if (dist && dist.email) {
        const pureDistEmail = extractPureEmails(dist.email);
        selectedDistrictEmails.push(pureDistEmail);
        const bg = rowIdx % 2 === 0 ? '#f8fafc' : '#ffffff';
        html += `<tr style="background: ${bg}; transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1); cursor: default;" onmouseover="this.style.background='#f0fdf4'; this.style.transform='scale(1.002)'; this.style.boxShadow='0 2px 8px rgba(0,0,0,0.05)'" onmouseout="this.style.background='${bg}'; this.style.transform='none'; this.style.boxShadow='none'">
          <td style="padding: 10px 15px; color: #94a3b8; font-weight: 500; text-align: center; border-bottom: 1px solid #f1f5f9;">${rowIdx}</td>
          <td style="padding: 10px 15px; font-weight: 600; color: #334155; border-bottom: 1px solid #f1f5f9;">${dist.name}</td>
          <td style="padding: 10px 15px; color: #64748b; border-bottom: 1px solid #f1f5f9;">
            <span style="background: #e2e8f0; padding: 2px 8px; border-radius: 4px; font-size: 12px;">${dist.hindi}</span>
          </td>
          <td style="padding: 10px 15px; color: #0f172a; word-break: break-all; font-family: monospace; font-size: 12px; border-bottom: 1px solid #f1f5f9;">
            ${pureDistEmail}
          </td>
        </tr>`;
        rowIdx++;
      }
    });
    
    html += `</tbody></table></div></div>`;
  } else {
    html += `<div style="margin-top: 15px; padding: 15px; background: linear-gradient(135deg, #fffbeb, #fef3c7); border-radius: 8px; border: 1px dashed #fbbf24; font-size: 13px; color: #b45309; text-align: center; box-shadow: 0 4px 6px rgba(0,0,0,0.02);">
      <div style="font-size: 24px; margin-bottom: 8px;"><i class="fas fa-exclamation-circle text-yellow-500"></i></div>
      <strong style="display: block; margin-bottom: 4px;">कोई जिला नहीं चुना गया है</strong>
      No district selected. Emails will only contain default addresses.
    </div>`;
  }

  if (listView) listView.innerHTML = html;

  // Combine default and selected
  let allEmails = pureDefaultEmails;
  if (selectedDistrictEmails.length > 0) {
    // Join with comma and space
    allEmails += ", " + selectedDistrictEmails.join(", ");
  }

  if (textarea) textarea.value = allEmails;
  if (modal) modal.style.display = "flex";
}

function closeEmailModal() {
  document.getElementById("emailModal").style.display = "none";
}

function copyEmailToClipboard() {
  const textarea = document.getElementById("emailListText");
  textarea.select();
  textarea.setSelectionRange(0, 99999); // For mobile devices

  // Use clipboard API if available, else execCommand fallback
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard
      .writeText(textarea.value)
      .then(() => {
        alert("Emails copied to clipboard! \nईमेल कॉपी कर लिए गए हैं!");
      })
      .catch((err) => {
        console.error("Async: Could not copy text: ", err);
        document.execCommand("copy");
        alert("Emails copied to clipboard! \nईमेल कॉपी कर लिए गए हैं!");
      });
  } else {
    document.execCommand("copy");
    alert("Emails copied to clipboard! \nईमेल कॉपी कर लिए गए हैं!");
  }
}

// Share emails on WhatsApp
function shareOnWhatsApp() {
  const textarea = document.getElementById("emailListText");
  const text = textarea.value;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent("यहाँ चयनित ईमेल पते हैं:\n\n" + text)}`;
  window.open(whatsappUrl, "_blank");
}

// Show loading overlay
function showLoading() {
  const el = document.getElementById("loadingOverlay");
  if (el) el.classList.add("active");
}

// Hide loading overlay
function hideLoading() {
  const el = document.getElementById("loadingOverlay");
  if (el) el.classList.remove("active");
}

// Helper: Get formatted filename with timestamp
function getNowcastFilename(extension) {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, "0");
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const y = now.getFullYear();
  const h = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  const s = String(now.getSeconds()).padStart(2, "0");
  return `Nowcast_${d}-${m}-${y}_${h}-${min}-${s}.${extension}`;
}

// Download as PDF
function downloadNowcastPDF() {
  const element = document.getElementById("warningCardContainer");

  html2canvas(element, {
    scale: 3,
    useCORS: true,
    allowTaint: true,
    backgroundColor: "#ffffff",
    scrollX: 0,
    scrollY: -window.scrollY,
  }).then((canvas) => {
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jspdf.jsPDF("p", "mm", "a4");

    const imgWidth = 210;
    const pageHeight = 297;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft >= 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    pdf.save(getNowcastFilename("pdf"));
  });
}

// Download as Image
function downloadNowcastImage() {
  const element = document.getElementById("warningCardContainer");

  html2canvas(element, {
    scale: 3,
    useCORS: true,
    allowTaint: true,
    backgroundColor: "#ffffff",
    scrollX: 0,
    scrollY: -window.scrollY,
  }).then((canvas) => {
    const link = document.createElement("a");
    link.download = getNowcastFilename("png");
    link.href = canvas.toDataURL();
    link.click();
  });
}

// Copy Nowcast Image to Clipboard
function copyNowcastImage() {
  const element = document.getElementById("warningCardContainer");
  showLoading();

  html2canvas(element, {
    scale: 3,
    useCORS: true,
    allowTaint: true,
    backgroundColor: "#ffffff",
    scrollX: 0,
    scrollY: -window.scrollY,
  }).then((canvas) => {
    canvas.toBlob((blob) => {
      if (!navigator.clipboard || !window.ClipboardItem) {
        hideLoading();
        alert(
          "आपका ब्राउज़र इमेज कॉपी करने का समर्थन नहीं करता है। कृपया डाउनलोड विकल्प का उपयोग करें।\nYour browser does not support image copying. Please use download.",
        );
        return;
      }

      const item = new ClipboardItem({ "image/png": blob });
      navigator.clipboard
        .write([item])
        .then(() => {
          hideLoading();

          // Success Animation on Button
          const copyBtn = document.getElementById("copyImageBtn");
          if (copyBtn) {
            if (copyBtn.classList.contains("copy-anim-btn")) {
              copyBtn.classList.add("is-copied");
              setTimeout(() => {
                copyBtn.classList.remove("is-copied");
              }, 3000);
            } else {
              // Backward compatibility for fog.html / Nowcast.html
              const originalHtml = copyBtn.innerHTML;
              copyBtn.innerHTML =
                '<i class="fas fa-check-circle" style="transform: scale(1.2);"></i> Copied!';
              copyBtn.style.background = "#28a745";

              setTimeout(() => {
                copyBtn.innerHTML = originalHtml;
                copyBtn.style.background = "#ff9800";
              }, 3000);
            }
          }

          // Show alert after a slight delay so button updates first
          setTimeout(() => {
            alert(
              "चेतावनी की इमेज सफलतापूर्वक कॉपी हो गई है! अब आप इसे कहीं भी (Ctrl+V) पेस्ट कर सकते हैं।\nWarning image copied to clipboard successfully!",
            );
          }, 100);
        })
        .catch((err) => {
          hideLoading();
          console.error("Clipboard copy failed:", err);
          alert("कॉपी करने में त्रुटि आई।\nError copying image.");
        });
    }, "image/png");
  });
}

// --- Advanced Custom Download and Copy Logic ---
function executeCustomDownload() {
  const dpiScale = parseFloat(document.getElementById("customDpiSelect").value) || 3;
  const format = document.getElementById("customFormatSelect").value || "png";
  const element = document.getElementById("warningCardContainer");

  showLoading();

  html2canvas(element, {
    scale: dpiScale,
    useCORS: true,
    allowTaint: true,
    backgroundColor: "#ffffff",
    scrollX: 0,
    scrollY: -window.scrollY,
  }).then((canvas) => {
    hideLoading();
    if (format === 'pdf') {
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jspdf.jsPDF("p", "mm", "a4");

      const imgWidth = 210;
      const pageHeight = 297;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(getNowcastFilename("pdf"));
    } else {
      const link = document.createElement("a");
      link.download = getNowcastFilename(format);
      link.href = canvas.toDataURL(format === 'jpg' ? "image/jpeg" : "image/png", 1.0);
      link.click();
    }
  }).catch((err) => {
    hideLoading();
    console.error("Custom download failed:", err);
    alert("डाउनलोड करने में त्रुटि आई।\nError downloading.");
  });
}

function executeCustomCopy() {
  const dpiScale = parseFloat(document.getElementById("customDpiSelect").value) || 3;
  const element = document.getElementById("warningCardContainer");
  
  showLoading();

  html2canvas(element, {
    scale: dpiScale,
    useCORS: true,
    allowTaint: true,
    backgroundColor: "#ffffff",
    scrollX: 0,
    scrollY: -window.scrollY,
  }).then((canvas) => {
    canvas.toBlob((blob) => {
      if (!navigator.clipboard || !window.ClipboardItem) {
        hideLoading();
        alert(
          "आपका ब्राउज़र इमेज कॉपी करने का समर्थन नहीं करता है। कृपया डाउनलोड विकल्प का उपयोग करें।\nYour browser does not support image copying. Please use download.",
        );
        return;
      }

      const item = new ClipboardItem({ "image/png": blob });
      navigator.clipboard
        .write([item])
        .then(() => {
          hideLoading();
          
          // Success Animation on Button
          const copyBtn = document.getElementById("customCopyBtn");
          if (copyBtn) {
            if (copyBtn.classList.contains("copy-anim-btn")) {
              copyBtn.classList.add("is-copied");
              setTimeout(() => {
                copyBtn.classList.remove("is-copied");
              }, 3000);
            }
          }
          
          setTimeout(() => {
            alert(
              "चेतावनी की इमेज सफलतापूर्वक कॉपी हो गई है! अब आप इसे कहीं भी (Ctrl+V) पेस्ट कर सकते हैं।\nWarning image copied to clipboard successfully!",
            );
          }, 100);
        })
        .catch((err) => {
          hideLoading();
          console.error("Clipboard copy failed:", err);
          alert("कॉपी करने में त्रुटि आई।\nError copying image.");
        });
    }, "image/png");
  }).catch((err) => {
    hideLoading();
    console.error("Custom copy failed:", err);
    alert("कॉपी करने में त्रुटि आई।\nError copying.");
  });
}


function getNowcastShareText() {
  const hindiText = document.getElementById("warningTextHindi").innerText;
  const englishText = document.getElementById("warningTextEnglish").innerText;
  const level = document.getElementById("warningCodeBox").innerText;
  return `*Bihar Weather Nowcast*\n\n*Warning Level:* ${level}\n\n*Hindi:*\n${hindiText}\n\n*English:*\n${englishText}\n\nMore details: https://biharmausam.com/`;
}

// --- Unified Advanced Share Logic ---
async function processAndShare(platform) {
  showLoading();
  try {
    const element = document.getElementById("warningCardContainer");

    // 1. Image Capture and Processing
    const canvas = await html2canvas(element, {
      scale: 3,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#ffffff",
      scrollX: 0,
      scrollY: -window.scrollY,
    });

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    const filename = getNowcastFilename("png");
    const file = new File([blob], filename, { type: "image/png" });
    const shareText = getNowcastShareText();

    // 2. Try Web Share API (Direct Attachment on Mobile & Edge)
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: "Bihar Weather Warning",
          text:
            platform === "twitter"
              ? "मेघगर्जन / बिजली / सतही हवा के साथ बारिश की चेतावनी\n"
              : shareText,
        });
        hideLoading();
        return; // Success (Image directly attached to App)
      } catch (err) {
        console.log(
          "Web Share cancelled/failed, falling back to Clipboard",
          err,
        );
      }
    }

    // 3. Fallback for Desktop (Clipboard)
    let copiedToClipboard = false;
    try {
      if (navigator.clipboard && window.ClipboardItem) {
        const item = new ClipboardItem({ "image/png": blob });
        await navigator.clipboard.write([item]);
        copiedToClipboard = true;
      } else {
        throw new Error("Clipboard API not supported");
      }
    } catch (err) {
      console.warn("Clipboard blocked, triggering auto-download", err);
      // 4. Ultimate Fallback (Auto-Download)
      const link = document.createElement("a");
      link.download = filename;
      link.href = canvas.toDataURL("image/png");
      link.click();
    }

    hideLoading();

    // 5. Open Share Window with clear instructions
    const instructionMsg = copiedToClipboard
      ? "इमेज क्लिपबोर्ड पर कॉपी हो गई है! कृपया शेयर बॉक्स में जाकर 'Paste (Ctrl+V / Long Press)' करें।\nImage copied! Please 'Paste' it in the message box."
      : "इमेज डाउनलोड हो गई है! कृपया मैसेज के साथ इसे अटैच करें।\nImage downloaded! Please attach it to your message.";

    // Delay to let browser UI catch up before alerting
    setTimeout(() => {
      alert(instructionMsg);
      openPlatformWindow(platform, shareText);
    }, 100);
  } catch (error) {
    hideLoading();
    console.error("Share error:", error);
    alert("शेयर करने में त्रुटि आई / Error generating share image.");
  }
}

// 6. Handle Specific Platform URLs
function openPlatformWindow(platform, shareText) {
  if (platform === "whatsapp") {
    const text = encodeURIComponent(shareText);
    window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank");
  } else if (platform === "facebook") {
    // Open IMD Patna FB page to paste directly as admin
    window.open("https://www.facebook.com/IMDpatna/", "_blank");
  } else if (platform === "twitter") {
    // Open IMD Patna Twitter profile to paste directly
    window.open("https://x.com/imd_patna", "_blank");
  } else if (platform === "email") {
    const emailListEl = document.getElementById("emailListText");
    let emails = "";

    if (emailListEl && emailListEl.value.trim() !== "") {
      emails = emailListEl.value;
    } else {
      // Auto-generate if modal wasn't opened
      const selectedDistrictEmails = selectedDistricts
        .map((id) => {
          const dist = districtsData.find((d) => d.id === id);
          return dist && dist.email ? dist.email : null;
        })
        .filter((email) => email !== null);

      emails = defaultEmails;
      if (selectedDistrictEmails.length > 0) {
        emails += ", " + selectedDistrictEmails.join(", ");
      }
    }

    const subject = "मेघगर्जन /बिजली/ सतही हवा के साथ बारिश की चेतावनी";
    const body =
      "Bihar Weather Nowcast Warning\n\n(कृपया चेतावनी की इमेज यहाँ अटैच/पेस्ट करें / Please attach or paste the image here)";

    window.location.href = `mailto:${emails}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
}

// 7. Link to HTML Buttons
function shareNowcastWhatsApp() {
  processAndShare("whatsapp");
}
function shareNowcastFacebook() {
  processAndShare("facebook");
}
function shareNowcastTwitter() {
  processAndShare("twitter");
}
function shareNowcastEmail() {
  processAndShare("email");
}

// Print nowcast
function printNowcast() {
  const printWindow = window.open("", "_blank");
  const content = document.getElementById("warningCardContainer").outerHTML;

  printWindow.document.write(`
        <html>
        <head>
            <title>Nowcast Weather Warning</title>
            <style>
                body { margin: 0; padding: 20px; font-family: Arial, sans-serif; }
                .warning-card-wrapper { 
                    border: 3px solid #000; 
                    padding: 10px;
                    background: #ffffff;
                    max-width: 800px; 
                    margin: 0 auto;
                }
                .imd-warning-container { border: none; }
                .imd-header { 
                display: grid; 
                grid-template-columns: 1fr auto 1fr;
                gap: 15px;
                align-items: center;
                    padding: 15px; 
                    border-bottom: 2px solid #000;
                }
            .imd-logo-section { display: flex; align-items: center; gap: 15px; justify-self: start; }
                .imd-emblem { width: auto; height: 140px; object-fit: contain; }
                .imd-emblem { width: auto; height: 180px; object-fit: contain; }
            .imd-title-section { text-align: center; justify-self: center; }
                .imd-title-section h2 { color: #d32f2f; font-size: 20px; margin: 0; }
                .imd-title-section h3 { font-size: 14px; margin: 0 0 5px 0; }
                .nowcast-main-heading { color: #d32f2f; font-size: 20px; margin: 0 0 20px 0; text-align: center; text-transform: uppercase; font-weight: bold; }
            .imd-anniversary { width: auto; height: 140px; object-fit: contain; justify-self: end; }
                .imd-contact-bar { 
                    display: flex; 
                    justify-content: space-between; 
                    padding: 8px 15px; 
                    background: #f5f5f5; 
                    border-bottom: 1px solid #000;
                    font-size: 12px;
                }
            .imd-anniversary { width: auto; height: 180px; object-fit: contain; justify-self: end; }
                .imd-warning-content { padding: 20px; }
                .warning-code-section { 
                    display: flex; 
                    align-items: center; 
                    gap: 20px; 
                    margin-bottom: 20px;
                }
                .warning-code-box { 
                    padding: 10px 30px; 
                    font-weight: bold; 
                    border: 2px solid #000;
                }
                .warning-validity { margin-left: auto; text-align: right; font-size: 14px; }
                .warning-text-hindi { font-size: 16px; margin-bottom: 15px; }
                .warning-text-english { font-size: 15px; margin-bottom: 20px; }
                .guidelines-section { border-top: 2px solid #000; padding-top: 15px; }
                .guidelines-text { 
                    background: #fff3cd; 
                    padding: 15px; 
                    border-left: 5px solid #ffc107;
                }
                .imd-footer { 
                    display: flex; 
                    flex-direction: column;
                    align-items: stretch;
                    padding: 15px; 
                    border-top: 2px solid #000;
                    background: #f5f5f5;
                    gap: 15px;
                }
                .warning-legend { 
                    display: flex; 
                    gap: 10px; 
                    align-items: center;
                    width: 100%;
                }
                .warning-legend b, .warning-legend strong, .warning-legend span {
                    white-space: nowrap;
                    flex-shrink: 0;
                }
                .legend-item { 
                    padding: 8px 10px; 
                    font-size: 12px; 
                    font-weight: bold;
                    border: 1px solid #000;
                    flex: 1;
                    text-align: center;
                }
                .legend-item.green { background: #4caf50; color: white; }
                .legend-item.yellow { background: #ffeb3b; color: black; }
                .legend-item.orange { background: #ff9800; color: white; }
                .legend-item.red { background: #f44336; color: white; }
                .forecasting-officer { text-align: right; font-size: 14px; order: -1; width: 100%; }
                @media print {
                    body { padding: 0; }
                }
            </style>
        </head>
        <body>
            ${content}
            <script>
                window.onload = function() { 
                    setTimeout(function() { 
                        window.print(); 
                        window.close(); 
                    }, 500);
                };
            <\/script>
        </body>
        </html>
    `);
  printWindow.document.close();
}

// Update Guidelines dynamically without full regeneration
function updateGuidelinesView() {
  const warningLevelInput = document.querySelector(
    'input[name="warningLevel"]:checked',
  );
  const warningLevel = warningLevelInput ? warningLevelInput.value : "green";

  const guidelinesDiv = document.getElementById("guidelinesText");
  const guidelinesSection = document.querySelector(".guidelines-section");

  if (!guidelinesDiv || !guidelinesSection) return;

  guidelinesDiv.className = `guidelines-text ${warningLevel}`;

  const isBilingual =
    document.getElementById("includeGuidelinesToggle")?.checked || false;

  const isFog =
    typeof selectedPhenomena !== "undefined" &&
    selectedPhenomena.includes("fog");

  let guidelineHTML = "";

  if (isFog) {
    if (
      warningLevel === "yellow" ||
      warningLevel === "orange" ||
      warningLevel === "red"
    ) {
      guidelinesSection.style.display = "block";

      if (warningLevel === "yellow") {
        guidelineHTML = `
          <div style="font-weight: 700; font-size: 14px; margin-bottom: 8px; color: #d32f2f; display: flex; align-items: center; gap: 6px;">
            <i class="fas fa-shield-alt"></i> सुझाव एवं आवश्यक कार्रवाई / Advice and Suggested Action:
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; font-size: 12px; color: #333; line-height: 1.35; text-align: left;">
            <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>फॉग लाइट का प्रयोग:</strong> गाड़ी चलाते समय फॉग लाइट का अनिवार्य उपयोग करें एवं सतर्क रहें।</div>
            <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>यात्रा से पूर्व जानकारी:</strong> एयरलाइन, रेलवे और राज्य परिवहन से यात्रा समय सारिणी की पुष्टि करें।</div>
            <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>धीमी गति रखें:</strong> किसी भी वाहन से यात्रा करते समय गति धीमी रखें व अत्यधिक सावधानी बरतें।</div>
            <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>नौका सेवा (Ferry):</strong> नदी एवं तटीय नौका सेवा ऑपरेटरों के निरंतर संपर्क में रहें।</div>
          </div>
          ${isBilingual ? `
          <hr style="border: 0; border-top: 1px dashed #ccc; margin: 8px 0;">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; font-size: 11.5px; color: #555; line-height: 1.3; text-align: left;">
            <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> <strong>Use Fog Lights:</strong> Use fog lights while driving and stay extremely cautious.</div>
            <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> <strong>Travel Updates:</strong> Be in touch with airlines, Railway and State transport for schedules.</div>
            <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> <strong>Drive Slow:</strong> Careful while driving or outing through any transport.</div>
            <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> <strong>Ferry Services:</strong> Be in touch with River and coastal Ferry service Operators.</div>
          </div>` : ""}
        `;
      } else if (warningLevel === "orange") {
        guidelineHTML = `
          <div style="font-weight: 700; font-size: 14px; margin-bottom: 8px; color: #d32f2f; display: flex; align-items: center; gap: 6px;">
            <i class="fas fa-shield-alt"></i> सुझाव एवं आवश्यक कार्रवाई / Advice and Suggested Action:
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; font-size: 12px; color: #333; line-height: 1.35; text-align: left;">
            <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>सावधानीपूर्वक ड्राइविंग:</strong> ड्राइविंग में फॉग लाइट का अनिवार्य उपयोग करें एवं गति बहुत धीमी रखें।</div>
            <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>परिवहन समय-सारिणी:</strong> उड़ान, ट्रेन व बस यात्रा से पहले संबंधित ऑपरेटरों से संपर्क में रहें।</div>
            <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>विद्युत क्षेत्र (Power):</strong> पावर लाइन ट्रिपिंग की संभावना को देखते हुए मेंटेनेंस टीम को तैयार रखें।</div>
            <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>स्वास्थ्य सुरक्षा (Health):</strong> अति-आवश्यक न होने पर बाहर न निकलें, चेहरा/नाक ढकें (मास्क पहनें)।</div>
          </div>
          ${isBilingual ? `
          <hr style="border: 0; border-top: 1px dashed #ccc; margin: 8px 0;">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; font-size: 11.5px; color: #555; line-height: 1.3; text-align: left;">
            <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> <strong>Careful Driving:</strong> Careful while driving; use fog lights and keep very slow speed.</div>
            <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> <strong>Transport Updates:</strong> Be in touch with airlines, Railway & State transport for travel schedules.</div>
            <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> <strong>Power Sector:</strong> Keep Maintenance Teams ready to handle power line tripping.</div>
            <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> <strong>Health Advisory:</strong> Avoid outings unless emergency; cover face to avoid lung/eye irritation.</div>
          </div>` : ""}
        `;
      } else if (warningLevel === "red") {
        guidelineHTML = `
          <div style="font-weight: 700; font-size: 14px; margin-bottom: 8px; color: #d32f2f; display: flex; align-items: center; gap: 6px;">
            <i class="fas fa-shield-alt"></i> सुझाव एवं आवश्यक कार्रवाई / Advice and Suggested Action:
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; font-size: 12px; color: #333; line-height: 1.35; text-align: left;">
            <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>यात्रा से बचें:</strong> अत्यंत आवश्यक न होने पर वाहन बिल्कुल न चलाएं, गति बहुत धीमी रखें।</div>
            <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>जरूरी सामान साथ रखें:</strong> ट्रेन/उड़ान में देरी व टर्मिनलों पर फंसने की आशंका हेतु जरूरी सामान रखें।</div>
            <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>पावर ट्रिपिंग अलर्ट:</strong> विद्युत ट्रिपिंग से निपटने हेतु पावर मेंटेनेंस टीम पूर्णतः मुस्तैद रहे।</div>
            <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>स्वास्थ्य सावधानी:</strong> घर से बाहर न निकलें, मास्क लगाएं (अस्थमा व ब्रोंकाइटिस रोगी ध्यान दें)।</div>
          </div>
          ${isBilingual ? `
          <hr style="border: 0; border-top: 1px dashed #ccc; margin: 8px 0;">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; font-size: 11.5px; color: #555; line-height: 1.3; text-align: left;">
            <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> <strong>Avoid Driving:</strong> Do not drive unless very urgent. Drive very slowly; use fog lights.</div>
            <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> <strong>Carry Essentials:</strong> Carry essential items in view of flights/trains/buses likely to be delayed/stranded.</div>
            <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> <strong>Power Alert:</strong> Keep Maintenance Teams ready on standby for power line tripping.</div>
            <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> <strong>Health Advisory:</strong> Avoid outings unless emergency; cover face/wear mask for respiratory safety.</div>
          </div>` : ""}
        `;
      }
    } else {
      guidelinesSection.style.display = "none";
      guidelineHTML = "No specific guidelines.";
    }
  } else if (
    warningLevel === "yellow" ||
    warningLevel === "orange" ||
    warningLevel === "red"
  ) {
    guidelinesSection.style.display = "block";
    guidelineHTML = `
      <div style="font-weight: 700; font-size: 14px; margin-bottom: 8px; color: #d32f2f; display: flex; align-items: center; gap: 6px;">
        <i class="fas fa-shield-alt"></i> सुझाव एवं आवश्यक कार्रवाई / Advice and Suggested Action:
      </div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; font-size: 12px; color: #333; line-height: 1.35; text-align: left;">
        <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>सतर्क रहें:</strong> इस मौसम को देखते हुए लोगों से आग्रह है कि वे सतर्क और सावधान रहें।</div>
        <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>सुरक्षित स्थान:</strong> यदि आप खुले में हों तो शीघ्रताशीघ्र किसी पक्के मकान की शरण लें।</div>
        <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>दूरी बनाए रखें:</strong> ऊँचे पेड़ और बिजली के खंभों से दूर रहें।</div>
        <div><i class="fas fa-check-circle" style="color: #f57c00; font-size: 12px;"></i> <strong>किसानों के लिए:</strong> किसान अपने खेतों में न जाएं एवं मौसम सामान्य होने की प्रतीक्षा करें।</div>
      </div>
      ${isBilingual ? `
      <hr style="border: 0; border-top: 1px dashed #ccc; margin: 8px 0;">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; font-size: 11.5px; color: #555; line-height: 1.3; text-align: left;">
        <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> In view of this weather, people are requested to be alert and cautious.</div>
        <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> If you are in the open, take shelter in a concrete house as soon as possible.</div>
        <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> Stay away from tall trees and electric poles.</div>
        <div><i class="fas fa-angle-double-right" style="color: #78909c; font-size: 10px;"></i> Farmers should not go to their fields and wait for the weather to become normal.</div>
      </div>` : ""}
    `;
  } else {
    guidelinesSection.style.display = "none";
    guidelineHTML = "No specific guidelines.";
  }
  guidelinesDiv.innerHTML = guidelineHTML;
}

// --- Auto Fit Map Function ---
window.fitMapToBounds = function () {
  if (!map) return;
  const group = L.featureGroup();

  // Check for selected districts
  if (
    typeof selectedDistricts !== "undefined" &&
    selectedDistricts.length > 0
  ) {
    selectedDistricts.forEach((id) => {
      if (districtLayers[id]) group.addLayer(districtLayers[id]);
    });
  }

  // Check for drawn polygons
  if (typeof drawnItems !== "undefined" && drawnItems.getLayers().length > 0) {
    drawnItems.eachLayer((layer) => group.addLayer(layer));
  }

  if (group.getLayers().length > 0) {
    map.fitBounds(group.getBounds(), { padding: [5, 5], maxZoom: 9 });
  } else if (globalBiharBounds) {
    map.fitBounds(globalBiharBounds, { padding: [5, 5] });
  } else {
    map.setView([25.6, 85.6], 7);
  }
};

// --- Interactive Map Clear Function (Silent Clear per user request) ---
window.handleInteractiveMapClear = function () {
  if (typeof clearAllPolygons === "function") {
    try { clearAllPolygons(); } catch (e) { console.warn(e); }
  }
  if (typeof clearDistricts === "function") {
    try { clearDistricts(); } catch (e) { console.warn(e); }
  }
  if (typeof clearAll === "function") {
    try { clearAll(); } catch (e) { console.warn(e); }
  }
  if (typeof window.todaysSelectedWarningsLayerGroup !== "undefined" && window.todaysSelectedWarningsLayerGroup) {
    try { window.todaysSelectedWarningsLayerGroup.clearLayers(); } catch (e) {}
  }
  if (typeof fitMapToBounds === "function") {
    try { fitMapToBounds(); } catch (e) {}
  }
  // Completely silent clear - no notification toast shown as requested
};

// --- Workstation Fullscreen Mode (Map + Right Nowcast Sidebar) ---
window.toggleNowcastWorkstationFullscreen = function () {
  const container = document.querySelector('.main-content');
  const btn = document.getElementById('btnNowcastFullscreen');
  if (!container) return;

  const isFs = container.classList.contains('workstation-fullscreen') || (document.fullscreenElement && document.fullscreenElement === container);

  if (!isFs) {
    if (container.requestFullscreen) {
      container.requestFullscreen().catch(() => {});
    }
    container.classList.add('workstation-fullscreen');
    if (btn) {
      btn.innerHTML = '<i class="fas fa-compress-arrows-alt" style="color: #6366f1; font-size: 13px;"></i> <span>Exit Fullscreen</span>';
      btn.style.background = '#eef2ff';
      btn.style.borderColor = '#6366f1';
      btn.style.color = '#4338ca';
    }
  } else {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    container.classList.remove('workstation-fullscreen');
    if (btn) {
      btn.innerHTML = '<i class="fas fa-expand" style="color: #8b5cf6; font-size: 13px;"></i> <span>Fullscreen</span>';
      btn.style.background = '#f5f3ff';
      btn.style.borderColor = '#8b5cf6';
      btn.style.color = '#6d28d9';
    }
  }

  setTimeout(() => {
    if (typeof map !== 'undefined' && map && typeof map.invalidateSize === 'function') {
      map.invalidateSize();
    }
  }, 220);
};

// Listen for Esc key or browser fullscreen exit to keep button state synchronized
document.addEventListener('fullscreenchange', () => {
  const container = document.querySelector('.main-content');
  const btn = document.getElementById('btnNowcastFullscreen');
  if (!container) return;
  if (!document.fullscreenElement && container.classList.contains('workstation-fullscreen')) {
    container.classList.remove('workstation-fullscreen');
    if (btn) {
      btn.innerHTML = '<i class="fas fa-expand" style="color: #8b5cf6; font-size: 13px;"></i> <span>Fullscreen</span>';
      btn.style.background = '#f5f3ff';
      btn.style.borderColor = '#8b5cf6';
      btn.style.color = '#6d28d9';
    }
    setTimeout(() => {
      if (typeof map !== 'undefined' && map) map.invalidateSize();
    }, 200);
  }
});

// --- Interactive Auto-Clip Visual Toggle ---
window.updateAutoClipVisual = function (isChecked) {
  const lbl = document.getElementById("lblAutoClip");
  const icon = document.getElementById("autoClipIcon");
  if (!lbl) return;
  if (isChecked) {
    lbl.style.background = "#ecfdf5";
    lbl.style.borderColor = "#10b981";
    lbl.style.color = "#047857";
    lbl.style.boxShadow = "0 1px 4px rgba(16, 185, 129, 0.18)";
    if (icon) icon.style.color = "#10b981";
    if (typeof showToast === "function") showToast("✂️ Auto-Clip Active (Bihar Boundary Mask)");
  } else {
    lbl.style.background = "#f8fafc";
    lbl.style.borderColor = "#cbd5e1";
    lbl.style.color = "#64748b";
    lbl.style.boxShadow = "none";
    if (icon) icon.style.color = "#94a3b8";
    if (typeof showToast === "function") showToast("Auto-Clip Disabled");
  }
};

// ============================================================================
// ================== ADVANCED WEATHER LAYERS SYSTEM ==========================
// ============================================================================

const advancedOverlays = {
  weather: [
    {
      id: "light",
      name: "Lightning Strikes (Live)",
      icon: "⚡",
      layer: null,
      opacity: 1,
    },
    {
      id: "radar",
      name: "RainViewer Radar",
      icon: "🌧️",
      layer: null,
      opacity: 0.6,
    },
    {
      id: "sat",
      name: "NASA Satellite TrueColor",
      icon: "☁️",
      layer: null,
      opacity: 0.7,
    },
    {
      id: "storm",
      name: "Storm Motion Vectors",
      icon: "🌪️",
      isIframe: true,
      url: "https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=%C2%B0C&metricWind=km/h&zoom=7&overlay=wind&product=ecmwf&level=surface&lat=25.6&lon=85.6",
      opacity: 0.8,
    },
    {
      id: "aws",
      name: "Live AWS Stations",
      icon: "📡",
      layer: null,
      opacity: 1,
    },
  ],
  convective: [
    {
      id: "cape",
      name: "CAPE Heatmap",
      icon: "🌩️",
      isIframe: true,
      url: "https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=%C2%B0C&metricWind=km/h&zoom=7&overlay=cape&product=ecmwf&level=surface&lat=25.6&lon=85.6",
      opacity: 0.8,
    },
    {
      id: "lifted",
      name: "Lifted Index",
      icon: "🌩️",
      isIframe: true,
      url: "https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=%C2%B0C&metricWind=km/h&zoom=7&overlay=thunder&product=ecmwf&level=surface&lat=25.6&lon=85.6",
      opacity: 0.8,
    },
    {
      id: "kindex",
      name: "K Index",
      icon: "🌩️",
      isIframe: true,
      url: "https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=%C2%B0C&metricWind=km/h&zoom=7&overlay=rainAccu&product=ecmwf&level=surface&lat=25.6&lon=85.6",
      opacity: 0.8,
    },
  ],
  external: [
    {
      id: "ildn",
      name: "ILDN External Map",
      icon: "🗺️",
      isIframe: true,
      url: "https://ildn.in/imap.php",
      opacity: 0.8,
    },
  ],
};

const activeAdvancedLayers = {};
let rvHost = "https://tilecache.rainviewer.com";
let rvRadarPath = null;
let rvSatPath = null;
let lightningInterval = null;

function initAdvancedPanel() {
  fetch("https://api.rainviewer.com/public/weather-maps.json")
    .then((res) => res.json())
    .then((data) => {
      if (data && data.host) rvHost = data.host;
      if (data && data.radar && data.radar.past && data.radar.past.length > 0) {
        rvRadarPath = data.radar.past[data.radar.past.length - 1].path;
      }
      if (
        data &&
        data.satellite &&
        data.satellite.infrared &&
        data.satellite.infrared.length > 0
      ) {
        rvSatPath =
          data.satellite.infrared[data.satellite.infrared.length - 1].path;
      }
    })
    .catch((e) => console.log("Rainviewer fetch failed", e));

  buildAdvancedPanel();
}

function buildAdvancedPanel() {
  const container = document.getElementById("advancedLayersContainer");
  if (!container) return;
  let html = "";

  const buildSection = (title, layers) => {
    let secHtml = `<div class="adv-layer-section"><h5>${title}</h5>`;
    layers.forEach((l) => {
      secHtml += `
            <div class="adv-layer-item">
                <label class="adv-layer-label">
                    <input type="checkbox" id="chk_${l.id}" onchange="handleAdvancedLayerToggle('${l.id}', this.checked)">
                    <span>${l.icon} ${l.name}</span>
                </label>
                <input type="range" id="op_${l.id}" min="0" max="1" step="0.1" value="${l.opacity}" oninput="handleAdvancedLayerOpacity('${l.id}', this.value)" class="adv-opacity-slider" title="Opacity Control">
            </div>`;
    });
    secHtml += `</div>`;
    return secHtml;
  };

  html += buildSection("🌦️ Operational Weather Data", advancedOverlays.weather);
  html += buildSection("🌩️ Convective Indices", advancedOverlays.convective);
  html += buildSection("🌐 External Data Sources", advancedOverlays.external);

  container.innerHTML = html;
}

function toggleAdvancedPanel() {
  const panel = document.getElementById("advancedPanel");
  if (panel) panel.classList.toggle("open");
}

function createMockLightningLayer() {
  const layer = L.layerGroup();
  // Simulate lightning strikes within map bounds for demo. Replace with real Websocket later.
  lightningInterval = setInterval(() => {
    if (map && map.hasLayer(layer)) {
      const bounds = map.getBounds();
      const lat =
        bounds.getSouth() +
        Math.random() * (bounds.getNorth() - bounds.getSouth());
      const lng =
        bounds.getWest() +
        Math.random() * (bounds.getEast() - bounds.getWest());
      const icon = L.divIcon({
        html: '<div style="font-size:24px; color:#f1c40f; text-shadow: 0 0 10px #f1c40f;">⚡</div>',
        className: "lightning-icon",
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      const marker = L.marker([lat, lng], { icon }).addTo(layer);
      setTimeout(() => {
        if (layer.hasLayer(marker)) layer.removeLayer(marker);
      }, 600);
    }
  }, 1200);
  return layer;
}

function fetchRealTimeAWSData(layerGroup) {
  // यहाँ अपने सर्वर का असली API URL डालें (Replace with your actual API endpoint)
  const apiUrl = "https://your-server.com/api/aws-live-data";

  fetch(apiUrl)
    .then((res) => {
      if (!res.ok) throw new Error("Failed to fetch AWS data");
      return res.json();
    })
    .then((data) => {
      // API से डेटा मिलने के बाद हर स्टेशन के लिए मार्कर बनाएँ
      data.forEach((station) => {
        const popupContent = `<div style='font-size:14px;'>
          <b>${station.name || "Unknown AWS"} (Live)</b><br>
          Temp: ${station.temp !== undefined ? station.temp : "--"}°C<br>
          Rain (Last 1hr): ${station.rain !== undefined ? station.rain : "0.0"}mm<br>
          Wind: ${station.wind !== undefined ? station.wind : "--"} km/h
        </div>`;

        L.marker([station.lat, station.lng])
          .bindPopup(popupContent)
          .addTo(layerGroup);
      });
    })
    .catch((err) => {
      console.error("Error fetching live AWS data:", err);
      // यदि API फेल हो जाता है, तो एरर मैसेज दिखाएँ
      L.marker([25.6, 85.1])
        .bindPopup(
          "<div style='font-size:14px; color:red;'><b>AWS API Failed</b><br>Could not load real-time data.</div>",
        )
        .addTo(layerGroup);
    });
}

function getAdvancedLayerInstance(id) {
  switch (id) {
    case "light":
      return createMockLightningLayer();
    case "radar":
      if (rvRadarPath) {
        return L.tileLayer(
          `${rvHost}${rvRadarPath}/256/{z}/{x}/{y}/2/1_1.png`,
          { zIndex: 400, maxNativeZoom: 7, maxZoom: 18 },
        );
      }
      return L.tileLayer(
        `https://tilecache.rainviewer.com/v2/radar/${Math.floor(Date.now() / 1000)}/256/{z}/{x}/{y}/2/1_1.png`,
        { zIndex: 400, maxNativeZoom: 7, maxZoom: 18 },
      );
    case "sat":
      if (rvSatPath) {
        return L.tileLayer(`${rvHost}${rvSatPath}/256/{z}/{x}/{y}/0/1_1.png`, {
          zIndex: 200,
          maxNativeZoom: 7,
          maxZoom: 18,
        });
      }
      return L.tileLayer.wms(
        "https://mesonet.agron.iastate.edu/cgi-bin/wms/goes/global.cgi",
        {
          layers: "goes_global_ir",
          format: "image/png",
          transparent: true,
          zIndex: 200,
        },
      );
    case "aws":
      const awsGroup = L.layerGroup();

      // सर्वर से लाइव डेटा मंगाने के लिए फ़ंक्शन कॉल करें
      fetchRealTimeAWSData(awsGroup);

      return awsGroup;
    default:
      return L.layerGroup();
  }
}

function handleAdvancedLayerToggle(id, isChecked) {
  let layerObj = null;
  for (let cat in advancedOverlays) {
    let found = advancedOverlays[cat].find((l) => l.id === id);
    if (found) {
      layerObj = found;
      break;
    }
  }
  if (!layerObj) return;

  const opVal = document.getElementById(`op_${id}`).value;

  // Handle Iframe overlay natively outside Leaflet stack
  if (layerObj.isIframe) {
    const iframe = document.getElementById("externalIframeOverlay");
    if (iframe) {
      if (isChecked) {
        // Uncheck all other iframe checkboxes to prevent confusion
        for (let cat in advancedOverlays) {
          advancedOverlays[cat].forEach((l) => {
            if (l.isIframe && l.id !== id) {
              const chk = document.getElementById(`chk_${l.id}`);
              if (chk && chk.checked) {
                chk.checked = false;
              }
            }
          });
        }
        let finalUrl = layerObj.url;
        if (finalUrl.includes("windy.com")) {
          let center = map.getCenter();
          let zoom = map.getZoom();
          finalUrl = finalUrl
            .replace(/lat=[0-9.-]+/, "lat=" + center.lat.toFixed(4))
            .replace(/lon=[0-9.-]+/, "lon=" + center.lng.toFixed(4))
            .replace(/zoom=[0-9]+/, "zoom=" + zoom);
        }
        iframe.src = finalUrl;
        iframe.style.display = "block";
        iframe.style.opacity = opVal;
        iframe.style.pointerEvents = "auto";
      } else {
        iframe.style.display = "none";
        iframe.src = "";
      }
    }
  } else {
    if (isChecked) {
      if (!layerObj.layer) layerObj.layer = getAdvancedLayerInstance(id);
      if (layerObj.layer.setOpacity) layerObj.layer.setOpacity(opVal);
      layerObj.layer.addTo(map);
      activeAdvancedLayers[id] = layerObj.layer;
    } else {
      if (activeAdvancedLayers[id]) {
        map.removeLayer(activeAdvancedLayers[id]);
        delete activeAdvancedLayers[id];
      }
      if (id === "light") {
        clearInterval(lightningInterval);
        layerObj.layer = null; // force recreation next time
      }
    }
  }

  // 9. Auto Resize Requirement (Ensures external renders load tile paths appropriately)
  setTimeout(() => {
    if (map) map.invalidateSize();
  }, 200);
}

function handleAdvancedLayerOpacity(id, val) {
  let layerObj = null;
  for (let cat in advancedOverlays) {
    let found = advancedOverlays[cat].find((l) => l.id === id);
    if (found) {
      layerObj = found;
      break;
    }
  }
  if (!layerObj) return;

  if (layerObj.isIframe) {
    document.getElementById("externalIframeOverlay").style.opacity = val;
  } else if (activeAdvancedLayers[id] && activeAdvancedLayers[id].setOpacity) {
    activeAdvancedLayers[id].setOpacity(val);
  }
}

// ============================================================================
// ================== ADVANCED RISK MATRIX & TRANSLATION LOGIC ================
// ============================================================================

window.updateRiskMatrix = function () {
  const prob = document.getElementById("matrixProbability")?.value || "2";
  const imp = document.getElementById("matrixImpact")?.value || "2";

  document.querySelectorAll(".rm-cell").forEach((c) => {
    c.style.opacity = "0.2";
    c.style.border = "none";
    c.style.transform = "scale(1)";
    c.style.boxShadow = "none";
  });

  const selectedCell = document.getElementById(`rm-${prob}-${imp}`);
  if (selectedCell) {
    selectedCell.style.opacity = "1";
    selectedCell.style.border = "2px solid #000";
    selectedCell.style.transform = "scale(1.3)";
    selectedCell.style.boxShadow = "0 0 8px rgba(0,0,0,0.5)";
    selectedCell.style.zIndex = "2";
  }
};

// Listen for Warning Level Change to Auto-Update Matrix
const originalWarningSelect = window.selectWarningLevel;
window.selectWarningLevel = function (level) {
  if (originalWarningSelect) originalWarningSelect(level);
  const probDrop = document.getElementById("matrixProbability");
  const impDrop = document.getElementById("matrixImpact");
  if (probDrop && impDrop) {
    if (level === "yellow") {
      probDrop.value = "2";
      impDrop.value = "1";
    } else if (level === "orange") {
      probDrop.value = "2";
      impDrop.value = "2";
    } else if (level === "red") {
      probDrop.value = "3";
      impDrop.value = "3";
    } else {
      probDrop.value = "1";
      impDrop.value = "1";
    }
    updateRiskMatrix();
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// saveWarningToDatabase — WARNING DATABASE SAVE FUNCTION
// Called by: doSaveWarning() in index.html, generateNowcastWithMapAndSave() in polygonWarningExport.js
// ROOT CAUSE FIX: This function was missing, causing all "Save Warning" button clicks to silently fail.
// ══════════════════════════════════════════════════════════════════════════════
function saveWarningToDatabase() {
  // ── 1. Collect Warning Text from DOM ──────────────────────────────────────
  const warningTextHi = document.getElementById("warningTextHindi")?.innerText?.trim() || "";
  const warningTextEn = document.getElementById("warningTextEnglish")?.innerText?.trim() || "";

  if (!warningTextHi && !warningTextEn) {
    alert("⚠️ कृपया पहले Nowcast Generate करें!\nPlease generate the Nowcast first before saving.");
    return;
  }

  // ── 2. Collect District Data ───────────────────────────────────────────────
  const distNamesEn = [];
  const distNamesHi = [];

  if (typeof selectedDistricts !== "undefined" && selectedDistricts.length > 0 && typeof districtsData !== "undefined") {
    selectedDistricts.forEach((id) => {
      const d = districtsData.find((x) => x.id === id);
      if (d) {
        distNamesEn.push(d.name);
        distNamesHi.push(d.hindi);
      }
    });
  }

  // Fallback: try reading from DOM checkboxes
  if (distNamesEn.length === 0) {
    document.querySelectorAll(".district-checkbox.selected").forEach((cb) => {
      const label = cb.innerText.trim();
      const match = label.match(/^(.+?)\s*\((.+?)\)$/);
      if (match) {
        distNamesHi.push(match[1].trim());
        distNamesEn.push(match[2].trim());
      } else {
        distNamesEn.push(label);
        distNamesHi.push(label);
      }
    });
  }

  // ── 3. Collect Phenomena Data ──────────────────────────────────────────────
  const phenomNamesEn = [];
  const phenomNamesHi = [];

  if (typeof selectedPhenomena !== "undefined" && selectedPhenomena.length > 0 && typeof weatherPhenomena !== "undefined") {
    selectedPhenomena.forEach((pid) => {
      const p = weatherPhenomena.find((x) => x.id === pid);
      if (p) {
        phenomNamesEn.push(p.name);
        phenomNamesHi.push(p.hindi);
      }
    });
  }

  // Fallback: from DOM
  if (phenomNamesEn.length === 0) {
    document.querySelectorAll(".phenomena-item.selected input").forEach((inp) => {
      const p = typeof weatherPhenomena !== "undefined" ? weatherPhenomena.find((x) => x.id === inp.value) : null;
      if (p) {
        phenomNamesEn.push(p.name);
        phenomNamesHi.push(p.hindi);
      } else {
        phenomNamesEn.push(inp.value);
        phenomNamesHi.push(inp.value);
      }
    });
  }

  // ── 4. Warning Level ───────────────────────────────────────────────────────
  const warningLevel = (typeof selectedWarningLevel !== "undefined" && selectedWarningLevel)
    ? selectedWarningLevel
    : (document.querySelector('input[name="warningLevel"]:checked')?.value || "yellow");

  // ── 5. Issue Time & Valid Time ─────────────────────────────────────────────
  // Try manual input first, then round to nearest 5 min
  let issueDate = new Date();
  const manualInput = document.getElementById("manualIssueInput");
  if (manualInput && manualInput.value) {
    const parsed = new Date(manualInput.value);
    if (!isNaN(parsed)) issueDate = parsed;
  } else {
    // Round to nearest 5 minutes (same as updateDateTime)
    const coeff = 1000 * 60 * 5;
    issueDate = new Date(Math.round(issueDate.getTime() / coeff) * coeff);
  }

  const validDate = new Date(issueDate.getTime() + 3 * 60 * 60 * 1000); // +3 hours

  // Format as "YYYY-MM-DD HH:MM:SS" for SQLite
  const toSQLiteDateTime = (d) => {
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
  };

  const issueTimeStr = toSQLiteDateTime(issueDate);
  const validTimeStr = toSQLiteDateTime(validDate);

  // ── 6. Wind Speed & Rain Intensity ────────────────────────────────────────
  const windInput = document.querySelector('input[name="windSpeed"]:checked');
  let windSpeed = windInput ? windInput.value : null;
  if (windSpeed === "custom") {
    windSpeed = document.getElementById("customWindSpeedInput")?.value?.trim() || null;
  }

  const rainIntensityEl = document.getElementById("rainIntensitySelect");
  const rainIntensity = rainIntensityEl ? rainIntensityEl.value : null;

  // ── 7. Polygon GeoJSON (if available) ────────────────────────────────────
  let polygonGeoJSON = null;
  if (typeof drawnItems !== "undefined" && drawnItems.getLayers().length > 0) {
    polygonGeoJSON = JSON.stringify(drawnItems.toGeoJSON());
  } else if (typeof window.currentPolygonGeoJSON !== "undefined" && window.currentPolygonGeoJSON) {
    polygonGeoJSON = typeof window.currentPolygonGeoJSON === "string"
      ? window.currentPolygonGeoJSON
      : JSON.stringify(window.currentPolygonGeoJSON);
  }

  // ── 8. Validate Required Fields ───────────────────────────────────────────
  if (!warningLevel) {
    alert("⚠️ Warning level not selected. Please select Yellow/Orange/Red.");
    return;
  }

  // ── 9. Build Payload ───────────────────────────────────────────────────────
  const payload = {
    issue_time:      issueTimeStr,
    valid_time:      validTimeStr,
    warning_level:   warningLevel,
    districts_en:    distNamesEn.join(", "),
    districts_hi:    distNamesHi.join(", "),
    phenomena_en:    phenomNamesEn.join(", "),
    phenomena_hi:    phenomNamesHi.join(", "),
    warning_text_hi: warningTextHi,
    warning_text_en: warningTextEn,
    wind_speed:      windSpeed,
    rain_intensity:  rainIntensity,
    polygon_geojson: polygonGeoJSON,
  };

  // ── 10. Show Saving Indicator ──────────────────────────────────────────────
  const saveBtn = document.querySelector('button[onclick="confirmSaveWarning()"]');
  const origBtnHTML = saveBtn ? saveBtn.innerHTML : null;
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
  }

  // ── 11. POST to API ────────────────────────────────────────────────────────
  // Check if running on Live Server (port 5500/5502 etc.) without PHP
  const port = window.location.port;
  const hn = window.location.hostname;
  const isLiveServer = (port === "5500" || port === "5501" || port === "5502" || port === "5503" || port === "8080") || hn === "localhost" || hn === "127.0.0.1" || hn.startsWith("192.168.");

  if (isLiveServer) {
    try {
      let localData = JSON.parse(localStorage.getItem("local_warnings") || "[]");
      const newRecord = { 
        ...payload, 
        id: "LOCAL-" + Date.now(),
        issue_time: payload.issue_time.replace("T", " "),
        valid_time: payload.valid_time ? payload.valid_time.replace("T", " ") : null
      };
      localData.unshift(newRecord);
      localStorage.setItem("local_warnings", JSON.stringify(localData));
      
      alert("✅ Local Save: Data has been saved to your browser cache (localStorage) successfully!");
      
      if (typeof clearDraft === "function") clearDraft();
      if (typeof loadQuickStats === "function") loadQuickStats();
      if (typeof loadTodaysWarnings === "function") loadTodaysWarnings();
    } catch(e) {
      console.error("localStorage save failed", e);
    }
    
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.innerHTML = origBtnHTML || '<i class="fas fa-save"></i> सुरक्षित करें / Save Warning';
    }
    return;
  }

  // Production: Use relative path (works on Hostinger)
  const apiUrl = "api/save_warning.php";

  const apiPayload = { ...payload };
  if (apiPayload.polygon_geojson) {
    apiPayload.polygon_geojson = btoa(unescape(encodeURIComponent(apiPayload.polygon_geojson)));
  }

  fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(apiPayload),
  })
    .then((response) => {
      if (!response.ok) {
        return response.json().then((errData) => {
          throw new Error(errData.message || `HTTP ${response.status}`);
        }).catch(() => {
          throw new Error(`HTTP Error: ${response.status} ${response.statusText}`);
        });
      }
      return response.json();
    })
    .then((data) => {
      if (data.id || data.message === "Warning saved successfully.") {
        // Success notification
        const successMsg = `✅ Warning saved successfully!\n\n📋 Record ID: ${data.id || "—"}\n📍 Districts: ${payload.districts_en || "—"}\n⚠️ Level: ${warningLevel.toUpperCase()}`;
        alert(successMsg);

        // Clear draft if one was saved
        if (typeof clearDraft === "function") clearDraft();

        // Refresh quick stats bar if available
        if (typeof loadQuickStats === "function") loadQuickStats();

        // Refresh today's warnings sidebar if open
        if (typeof loadTodaysWarnings === "function") loadTodaysWarnings();

      } else {
        alert("⚠️ Unexpected response:\n" + (data.message || JSON.stringify(data)));
      }
    })
    .catch((err) => {
      console.error("saveWarningToDatabase error:", err);
      alert(
        "❌ Warning save failed!\n\n" +
        "Error: " + err.message + "\n\n" +
        "Please check:\n" +
        "• Aap logged in hain?\n" +
        "• Internet connection theek hai?\n" +
        "• Hostinger server chal raha hai?\n\n" +
        "Technical: " + err.message
      );
    })
    .finally(() => {
      // Restore button
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = origBtnHTML || '<i class="fas fa-save"></i> डेटाबेस में सेव करें / Save Warning';
      }
    });
}

// ============================================================================
// RECREATE WARNING FEATURE
// ============================================================================

document.addEventListener("DOMContentLoaded", function () {
  if (window.location.search.includes("recreate=1")) {
    const rawData = localStorage.getItem("nowcast_recreate");
    if (rawData) {
      try {
        const data = JSON.parse(rawData);
        localStorage.removeItem("nowcast_recreate"); // Clear it so it doesn't run again

        // Wait for districtsData and grid to be populated
        let checks = 0;
        const iv = setInterval(() => {
          if (checks > 20 || document.querySelector(".district-checkbox")) {
            clearInterval(iv);
            applyRecreateData(data);
          }
          checks++;
        }, 500);
      } catch (e) {
        console.error("Failed to parse recreate data", e);
      }
    }
  }
});

function applyRecreateData(data) {
  // Show Notification Banner
  const banner = document.createElement("div");
  banner.style.position = "fixed";
  banner.style.top = "20px";
  banner.style.left = "50%";
  banner.style.transform = "translateX(-50%)";
  banner.style.background = "#3498db";
  banner.style.color = "#fff";
  banner.style.padding = "10px 20px";
  banner.style.borderRadius = "8px";
  banner.style.boxShadow = "0 4px 12px rgba(0,0,0,0.2)";
  banner.style.zIndex = "9999";
  banner.style.fontWeight = "bold";
  banner.innerHTML = "<i class='fas fa-sync fa-spin'></i> Warning Recreate हो रही है...";
  document.body.appendChild(banner);

  // 1. Reset UI
  if (typeof clearAll === "function") clearAll();

  // 2. Warning Level
  if (data.warning_level && typeof selectWarningLevel === "function") {
    selectWarningLevel(data.warning_level);
  }

  // 3. Districts
  if (data.districts_en) {
    const dList = data.districts_en.split(",").map(s => s.trim().toUpperCase());
    const districtSpans = document.querySelectorAll('.district-checkbox span');
    districtSpans.forEach(span => {
      const text = span.textContent.toUpperCase();
      // Check if any of the target district names are in the span text (e.g. PATNA)
      if (dList.some(dName => text.includes(dName))) {
        const input = span.parentElement.querySelector("input");
        if (input && !input.checked) {
           input.click(); // Trigger toggleDistrict
        }
      }
    });
  }

  // 4. Phenomena
  if (data.phenomena_en) {
    const pList = data.phenomena_en.split(",").map(s => s.trim().toLowerCase());
    const phenomSpans = document.querySelectorAll('.phenomena-item span');
    phenomSpans.forEach(span => {
      const label = span.textContent.trim().toLowerCase();
      // If the label contains the phenomenon name or vice versa
      if (pList.some(pName => label.includes(pName) || pName.includes(label))) {
         const input = span.parentElement.querySelector("input[type='checkbox']");
         if (input && !input.checked) input.click();
      }
    });
  }

  // 5. Rain Intensity
  if (data.rain_intensity) {
    const rs = document.getElementById("rainIntensitySelect");
    if (rs) {
      rs.value = data.rain_intensity;
      rs.dispatchEvent(new Event('change'));
    }
  }

  // 6. Wind Speed
  if (data.wind_speed) {
    const speed = String(data.wind_speed).replace(/[^0-9-]/g, ""); // extract numbers/range like 40-50
    let found = false;
    document.querySelectorAll('input[name="windSpeed"]').forEach(r => {
      if (r.value.includes(speed) && speed.length > 0) {
        r.click();
        found = true;
      }
    });
    if (!found) {
      const cw = document.getElementById("customWindSpeed");
      if (cw) {
        cw.value = data.wind_speed;
        cw.dispatchEvent(new Event('input'));
        const cr = document.getElementById("windCustom");
        if (cr) cr.click();
      }
    }
  }

  // 7. Polygon GeoJSON
  if (data.polygon_geojson && data.polygon_geojson !== "null") {
    try {
      let geo = data.polygon_geojson;
      if (typeof geo === "string") geo = JSON.parse(geo);
      if (geo && geo.features && typeof drawnItems !== "undefined") {
        const gjLayer = L.geoJSON(geo, {
          style: function(feature) {
             return {
                color: (feature.properties && feature.properties.warningColor) ? feature.properties.warningColor : (selectedWarningLevel === 'orange' ? '#ff9800' : '#ffeb3b'),
                weight: 3,
                fillOpacity: 0.5
             };
          }
        });
        gjLayer.eachLayer(l => {
           drawnItems.addLayer(l);
           // Also make sure feature props are preserved
           if (!l.feature) l.feature = {};
           if (!l.feature.properties) l.feature.properties = {};
           l.feature.properties.warningColor = selectedWarningLevel === 'orange' ? '#ff9800' : (selectedWarningLevel === 'red' ? '#f44336' : '#ffeb3b');
        });
        if (drawnItems.getLayers().length > 0) {
           map.fitBounds(drawnItems.getBounds());
           if (typeof updateDistrictIntersections === "function") {
              updateDistrictIntersections(drawnItems);
           }
           // Fix: ensure drawn polygons stay on top of toggled districts
           drawnItems.eachLayer(l => {
              if (typeof l.bringToFront === 'function') l.bringToFront();
           });
           drawnItems.eachLayer(l => {
              if (l.feature && (!l.feature.properties || !l.feature.properties.generatedRing)) {
                 if (typeof l.bringToFront === 'function') l.bringToFront();
              }
           });
        }
      }
    } catch (e) {
       console.error("Error loading polygon:", e);
    }
  }

  // 8. Generate Nowcast & Finish
  setTimeout(() => {
    if (typeof generateNowcast === "function") generateNowcast(false);
    
    // Finalize Notification
    banner.style.background = "#2ecc71";
    banner.innerHTML = "<i class='fas fa-check'></i> Warning Recreate हो गई!";
    setTimeout(() => {
      banner.remove();
    }, 3000);
  }, 800);
}



// ── Interactive Rain Intensity Controller Helpers ──
function setRainIntensityFromChip(val, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  const select = document.getElementById("rainIntensitySelect");
  if (select) {
    select.value = val;
    select.dispatchEvent(new Event("change"));
  }
  syncRainChipsUI(val);
}
window.setRainIntensityFromChip = setRainIntensityFromChip;

function syncRainChipsUI(val) {
  document.querySelectorAll(".rain-chip").forEach((chip) => {
    if (chip.getAttribute("data-val") === val) {
      chip.classList.add("active");
    } else {
      chip.classList.remove("active");
    }
  });
}
window.syncRainChipsUI = syncRainChipsUI;
