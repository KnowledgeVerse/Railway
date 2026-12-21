// js/advancedDraw.js
// 1️⃣ ADVANCED POLYGON WARNING SYSTEM

const drawnItems = new L.FeatureGroup();
window.drawnItems = drawnItems;
let drawControlInstance = null;
let currentlySelectedPolygon = null;

// ============================================================================
// CRITICAL ARCHITECTURAL FIX: LEAFLET.DRAW POLYGON EDIT REVERT RESOLUTION
// ============================================================================
// Leaflet.Draw initializes layer.editing (L.Edit.Poly) when a polygon is constructed.
// In L.Edit.Poly, it stores an internal reference to the initial coordinate array:
// this.latlngs = [poly._latlngs]. When polygon coordinates are later updated
// via setLatLngs() (e.g. boundary clipping upon creation, smoothing, boolean operations,
// or programmatic modification), Leaflet sets poly._latlngs to a new array.
// Leaflet.Draw's editing.latlngs is NOT notified, remaining bound to the orphaned array.
// Consequently, vertex dragging mutates the orphaned array while poly._latlngs remains
// unchanged. Upon Save, poly.getLatLngs() / poly.toGeoJSON() read poly._latlngs and
// revert to the old shape.
// This hook ensures that whenever setLatLngs() is invoked on any Polyline/Polygon,
// its editing handler's internal latlngs reference is immediately re-synchronized.
(function () {
  if (typeof L !== "undefined" && L.Polyline && L.Polyline.prototype) {
    const origSetLatLngs = L.Polyline.prototype.setLatLngs;
    L.Polyline.prototype.setLatLngs = function (latlngs) {
      const result = origSetLatLngs.call(this, latlngs);
      if (this.editing) {
        this.editing.latlngs = [this._latlngs];
        if (this._holes) {
          this.editing.latlngs = this.editing.latlngs.concat(this._holes);
        }
        if (typeof this.editing.enabled === "function" && this.editing.enabled()) {
          this.editing.removeHooks();
          this.editing.addHooks();
        }
      }
      return result;
    };
  }

  // Prevent Leaflet Draw from attaching vertex edit handles to generated buffer rings.
  // Warning rings are calculated buffer zones; only the parent warning polygon should be editable.
  if (typeof L !== "undefined" && L.EditToolbar && L.EditToolbar.Edit) {
    const origEnableLayerEdit = L.EditToolbar.Edit.prototype._enableLayerEdit;
    L.EditToolbar.Edit.prototype._enableLayerEdit = function (e) {
      const layer = e.layer || e.target || e;
      if (layer && layer.feature && layer.feature.properties && layer.feature.properties.generatedRing) {
        return; // Skip attaching edit handles to generated rings
      }
      // Re-sync layer's editing.latlngs right before enabling edit
      if (layer && layer.editing) {
        layer.editing.latlngs = [layer._latlngs];
        if (layer._holes) {
          layer.editing.latlngs = layer.editing.latlngs.concat(layer._holes);
        }
      }
      return origEnableLayerEdit.call(this, e);
    };
  }
})();

// --- NEW ADVANCED FEATURES STATE ---
let drawHistory = [];
let historyIndex = -1;
let biharStateBoundaryMask = null;
let isFreehandMode = false;
let freehandPath = [];
let freehandLayer = null;

// ─── COMPLETE WEATHER ICONS & PHENOMENA LIST (PRIORITY ORDERED) ───
const ALL_WEATHER_ICONS = [
  // ── Priority Items ──
  {
    id: "thunderstorm",
    name: "Thunderstorm",
    hindi: "मेघ गर्जन / Thunderstorm",
    img: "assets/weather-icons/thunderstorm.png",
  },
  {
    id: "lightning",
    name: "Lightning",
    hindi: "वज्रपात / Lightning",
    icon: "⚡",
    img: null,
  },
  {
    id: "hailstorm",
    name: "Hailstorm",
    hindi: "ओलावृष्टि / Hailstorm",
    img: "assets/weather-icons/hailstorm.png",
  },
  {
    id: "rain",
    name: "Rain",
    hindi: "वर्षा / Rain",
    img: "assets/weather-icons/rain.png",
  },
  {
    id: "gustywind",
    name: "Gusty Wind",
    hindi: "तेज हवा / Gusty Wind",
    img: "assets/weather-icons/gustywind.png",
  },
  {
    id: "densefog",
    name: "Dense Fog",
    hindi: "घना कोहरा / Dense Fog",
    img: "assets/weather-icons/densefog.png",
  },

  // ── Remaining Weather Icons ──
  {
    id: "heavyrain",
    name: "Heavy Rainfall",
    hindi: "भारी वर्षा / Heavy Rainfall",
    img: "assets/weather-icons/heavyrain.png",
  },
  {
    id: "veryheavyrain",
    name: "Very Heavy Rainfall",
    hindi: "बहुत भारी वर्षा / Very Heavy Rainfall",
    img: "assets/weather-icons/veryheavyrain.png",
  },
  {
    id: "extremelyveryheavyrain",
    name: "Extremely Heavy Rainfall",
    hindi: "अत्यधिक भारी वर्षा / Extremely Heavy Rainfall",
    img: "assets/weather-icons/extremelyveryheavyrain.png",
  },
  {
    id: "squall",
    name: "Squall",
    hindi: "झक्कड़ / Squall",
    img: "assets/weather-icons/squall.png",
  },
  {
    id: "strongsurfacewind",
    name: "Strong Surface Wind",
    hindi: "सशक्त सतही हवा / Strong Surface Wind",
    img: "assets/weather-icons/strongsurfacewind.png",
  },
  {
    id: "dust",
    name: "Dust",
    hindi: "धूल / Dust",
    img: "assets/weather-icons/dust.png",
  },
  {
    id: "DustRaisingWinds",
    name: "Dust Raising Winds",
    hindi: "धूल भरी आंधी / Dust Raising Winds",
    img: "assets/weather-icons/DustRaisingWinds.png",
  },
  {
    id: "heatwave",
    name: "Heat Wave",
    hindi: "लू / Heat Wave",
    img: "assets/weather-icons/heatwave.png",
  },
  {
    id: "hotday",
    name: "Hot Day",
    hindi: "गर्म दिन / Hot Day",
    img: "assets/weather-icons/hotday.png",
  },
  {
    id: "hotandhumid",
    name: "Hot and Humid",
    hindi: "उमस भरा मौसम / Hot & Humid",
    img: "assets/weather-icons/hotandhumid.png",
  },
  {
    id: "warmnight",
    name: "Warm Night",
    hindi: "गर्म रात / Warm Night",
    img: "assets/weather-icons/warmnight.png",
  },
  {
    id: "coldday",
    name: "Cold Day",
    hindi: "शीत दिवस / Cold Day",
    img: "assets/weather-icons/coldday.png",
  },
  {
    id: "coldwave",
    name: "Cold Wave",
    hindi: "शीत लहर / Cold Wave",
    img: "assets/weather-icons/coldwave.png",
  },
  {
    id: "frost",
    name: "Frost",
    hindi: "पाला / Frost",
    img: "assets/weather-icons/frost.png",
  },
  {
    id: "snow",
    name: "Snow",
    hindi: "बर्फबारी / Snow",
    img: "assets/weather-icons/snow.png",
  },
  {
    id: "cyclone",
    name: "Cyclone",
    hindi: "चक्रवात / Cyclone",
    img: "assets/weather-icons/cyclone.png",
  },
  {
    id: "sea",
    name: "Rough Sea",
    hindi: "अशांत समुद्र / Rough Sea",
    img: "assets/weather-icons/sea.png",
  },
  {
    id: "dry",
    name: "Dry Weather",
    hindi: "शुष्क मौसम / Dry Weather",
    img: "assets/weather-icons/dry.png",
  },
];
window.ALL_WEATHER_ICONS = ALL_WEATHER_ICONS;

// ─── POLYGON / STORM PATH STYLE PANEL CONTROLLER ───
let currentEditingPolygon = null;

function populatePspPhenomDropdown() {
  const container = document.getElementById("pspPhenomList");
  if (!container || container.children.length > 0) return;
  container.innerHTML = "";

  ALL_WEATHER_ICONS.forEach((item, index) => {
    // Add visual divider after the 6th item (densefog)
    if (index === 6) {
      const sep = document.createElement("div");
      sep.className = "psp-phenom-sep";
      container.appendChild(sep);
    }

    const div = document.createElement("div");
    div.className = "psp-phenom-item";
    div.dataset.id = item.id;
    div.onclick = function (e) {
      e.stopPropagation();
      const cb = div.querySelector('input[type="checkbox"]');
      if (cb) {
        cb.checked = !cb.checked;
        window.onPspPhenomToggle(item.id, cb.checked);
      }
    };

    const iconHtml = item.img
      ? `<img src="${item.img}" alt="${item.name}" />`
      : `<span style="font-size:16px;width:22px;display:inline-block;text-align:center;">${item.icon || '⚡'}</span>`;

    div.innerHTML = `
      <input type="checkbox" value="${item.id}" onchange="window.onPspPhenomToggle('${item.id}', this.checked)" onclick="event.stopPropagation()" />
      ${iconHtml}
      <span>${item.hindi || item.name}</span>
    `;
    container.appendChild(div);
  });
}

window.showPolygonStylePanel = function (layer) {
  if (!layer) return;
  const props = layer.feature ? layer.feature.properties : {};
  // ONLY show panel if the layer is a Storm Path Prediction!
  if (!props.isStormPath) {
    window.hidePolygonStylePanel();
    return;
  }
  currentEditingPolygon = layer;
  populatePspPhenomDropdown();

  const cs = props.customStyle || {};

  // 1. Fill Color
  const fillColor = cs.fillColor || props.warningColor || layer.options.fillColor || "#ffeb3b";
  window.setPspFillColor(fillColor, false);

  // 2. Fill Opacity
  const fillOpacity = cs.fillOpacity !== undefined ? cs.fillOpacity : (layer.options.fillOpacity !== undefined ? layer.options.fillOpacity : 0.5);
  const opacitySlider = document.getElementById("pspFillOpacitySlider");
  const opacityVal = document.getElementById("pspFillOpacityVal");
  if (opacitySlider) opacitySlider.value = fillOpacity;
  if (opacityVal) opacityVal.textContent = Math.round(fillOpacity * 100) + "%";

  // 3. Border Style
  const borderStyle = cs.borderStyle || (layer.options.dashArray ? "dashed" : "solid");
  window.setPspBorderStyle(borderStyle, false);

  // 4. Border Color
  const borderColor = cs.borderColor || layer.options.color || "#d32f2f";
  window.setPspBorderColor(borderColor, false);

  // 5. Border Width
  const borderWidth = cs.borderWidth || layer.options.weight || 3;
  const widthSlider = document.getElementById("pspBorderWidthSlider");
  const widthVal = document.getElementById("pspBorderWidthVal");
  if (widthSlider) widthSlider.value = borderWidth;
  if (widthVal) widthVal.textContent = borderWidth + "px";

  // 6. Phenomena
  const phenoms = props.phenomena || [];
  document.querySelectorAll("#pspPhenomList .psp-phenom-item").forEach(item => {
    const cb = item.querySelector('input[type="checkbox"]');
    const checked = phenoms.includes(item.dataset.id);
    if (cb) cb.checked = checked;
    item.classList.toggle("checked", checked);
  });
  updatePspPhenomTriggerText(phenoms);

  // 7. Label
  const labelInput = document.getElementById("pspCustomLabelInput");
  if (labelInput) labelInput.value = props.customText || "";

  // Show panel
  const panel = document.getElementById("polygonStylePanel");
  if (panel) {
    panel.classList.add("visible");
  }
};

window.hidePolygonStylePanel = function () {
  const panel = document.getElementById("polygonStylePanel");
  if (panel) panel.classList.remove("visible");
  const list = document.getElementById("pspPhenomList");
  if (list) list.classList.remove("open");
  currentEditingPolygon = null;
};

window.setPspFillColor = function (color, liveApply = true) {
  document.querySelectorAll("#pspFillSwatches .psp-swatch").forEach(s => {
    s.classList.toggle("active", s.dataset.color && s.dataset.color.toLowerCase() === color.toLowerCase());
  });
  const custom = document.getElementById("pspCustomFillColor");
  if (custom) custom.value = color;
  if (liveApply && currentEditingPolygon) {
    currentEditingPolygon.setStyle({ fillColor: color });
    if (currentEditingPolygon.feature && currentEditingPolygon.feature.properties) {
      currentEditingPolygon.feature.properties.warningColor = color;
    }
    window.applyCurrentPolygonStyle(false);
  }
};

window.onPspFillOpacityChange = function (val) {
  const valEl = document.getElementById("pspFillOpacityVal");
  if (valEl) valEl.textContent = Math.round(val * 100) + "%";
  if (currentEditingPolygon) {
    currentEditingPolygon.setStyle({ fillOpacity: parseFloat(val) });
    window.applyCurrentPolygonStyle(false);
  }
};

window.setPspBorderStyle = function (style, liveApply = true) {
  document.querySelectorAll("#pspBorderStyles .psp-border-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.style === style);
  });
  if (liveApply && currentEditingPolygon) {
    let dash = null;
    if (style === "dashed") dash = "8, 8";
    else if (style === "dotted") dash = "3, 6";
    else if (style === "dashdot") dash = "8, 4, 2, 4";
    currentEditingPolygon.setStyle({ dashArray: dash });
    window.applyCurrentPolygonStyle(false);
  }
};

window.setPspBorderColor = function (color, liveApply = true) {
  document.querySelectorAll("#pspBorderSwatches .psp-swatch").forEach(s => {
    s.classList.toggle("active", s.dataset.color && s.dataset.color.toLowerCase() === color.toLowerCase());
  });
  const custom = document.getElementById("pspCustomBorderColor");
  if (custom) custom.value = color;
  if (liveApply && currentEditingPolygon) {
    currentEditingPolygon.setStyle({ color: color });
    window.applyCurrentPolygonStyle(false);
  }
};

window.onPspBorderWidthChange = function (val) {
  const valEl = document.getElementById("pspBorderWidthVal");
  if (valEl) valEl.textContent = val + "px";
  if (currentEditingPolygon) {
    currentEditingPolygon.setStyle({ weight: parseInt(val, 10) });
    window.applyCurrentPolygonStyle(false);
  }
};

window.togglePspPhenomDropdown = function () {
  const list = document.getElementById("pspPhenomList");
  if (list) list.classList.toggle("open");
};

window.onPspPhenomToggle = function (id, checked) {
  const item = document.querySelector(`#pspPhenomList .psp-phenom-item[data-id="${id}"]`);
  if (item) item.classList.toggle("checked", checked);

  const selected = [];
  document.querySelectorAll('#pspPhenomList input[type="checkbox"]:checked').forEach(cb => {
    selected.push(cb.value);
  });
  updatePspPhenomTriggerText(selected);

  if (currentEditingPolygon && currentEditingPolygon.feature) {
    currentEditingPolygon.feature.properties.phenomena = selected;
    updatePolygonPopup(currentEditingPolygon);
  }
};

function updatePspPhenomTriggerText(selected) {
  const textEl = document.getElementById("pspPhenomTriggerText");
  if (!textEl) return;
  if (!selected || selected.length === 0) {
    textEl.textContent = "Select Phenomena (0 chosen)...";
  } else if (selected.length === 1) {
    const match = ALL_WEATHER_ICONS.find(i => i.id === selected[0]);
    textEl.textContent = match ? (match.hindi || match.name) : selected[0];
  } else {
    textEl.textContent = `${selected.length} Phenomena Selected`;
  }
}

window.onPspLabelChange = function (text) {
  if (currentEditingPolygon && currentEditingPolygon.feature) {
    currentEditingPolygon.feature.properties.customText = text;
    if (text && text.trim() !== "") {
      currentEditingPolygon.bindTooltip(text, { permanent: true, direction: "center", className: "map-label" });
    } else {
      currentEditingPolygon.unbindTooltip();
    }
  }
};

window.applyCurrentPolygonStyle = function (saveHistory = true) {
  if (!currentEditingPolygon) return;

  const activeFillSwatch = document.querySelector("#pspFillSwatches .psp-swatch.active");
  const customFill = document.getElementById("pspCustomFillColor");
  const fillColor = activeFillSwatch ? (activeFillSwatch.dataset.color || activeFillSwatch.style.background) : (customFill ? customFill.value : "#ffeb3b");

  const fillOpacity = parseFloat(document.getElementById("pspFillOpacitySlider")?.value || 0.5);

  const activeBorderBtn = document.querySelector("#pspBorderStyles .psp-border-btn.active");
  const borderStyle = activeBorderBtn ? activeBorderBtn.dataset.style : "solid";

  let dashArray = null;
  if (borderStyle === "dashed") dashArray = "8, 8";
  else if (borderStyle === "dotted") dashArray = "3, 6";
  else if (borderStyle === "dashdot") dashArray = "8, 4, 2, 4";

  const activeBorderSwatch = document.querySelector("#pspBorderSwatches .psp-swatch.active");
  const customBorder = document.getElementById("pspCustomBorderColor");
  const borderColor = activeBorderSwatch ? (activeBorderSwatch.dataset.color || activeBorderSwatch.style.background) : (customBorder ? customBorder.value : "#d32f2f");

  const borderWidth = parseInt(document.getElementById("pspBorderWidthSlider")?.value || 3, 10);

  const selectedPhenoms = [];
  document.querySelectorAll('#pspPhenomList input[type="checkbox"]:checked').forEach(cb => {
    selectedPhenoms.push(cb.value);
  });

  const customText = document.getElementById("pspCustomLabelInput")?.value || "";

  // Apply style to current polygon
  currentEditingPolygon.setStyle({
    fillColor: fillColor,
    fillOpacity: fillOpacity,
    color: borderColor,
    weight: borderWidth,
    dashArray: dashArray
  });

  // Store metadata
  currentEditingPolygon.feature = currentEditingPolygon.feature || { type: "Feature", properties: {} };
  currentEditingPolygon.feature.properties.isCustomStyled = true;
  currentEditingPolygon.feature.properties.warningColor = fillColor;
  currentEditingPolygon.feature.properties.customStyle = {
    fillColor,
    fillOpacity,
    borderStyle,
    borderColor,
    borderWidth,
    dashArray
  };
  currentEditingPolygon.feature.properties.phenomena = selectedPhenoms;
  currentEditingPolygon.feature.properties.customText = customText;

  if (customText && customText.trim() !== "") {
    currentEditingPolygon.bindTooltip(customText, { permanent: true, direction: "center", className: "map-label" });
  } else {
    currentEditingPolygon.unbindTooltip();
  }

  if (currentEditingPolygon.clippedGeoJSON) {
    currentEditingPolygon.clippedGeoJSON.properties = Object.assign({}, currentEditingPolygon.clippedGeoJSON.properties || {}, currentEditingPolygon.feature.properties);
  }

  let level = "yellow";
  if (fillColor === "#ff9800") level = "orange";
  if (fillColor === "#f44336") level = "red";
  createWarningRings(currentEditingPolygon, level);

  updatePolygonPopup(currentEditingPolygon);
  if (typeof drawnItems !== 'undefined') {
    window.currentPolygonGeoJSON = drawnItems.toGeoJSON();
  }
  if (typeof updateBlockReport === 'function') {
    updateBlockReport();
  }
  if (saveHistory && typeof saveDrawHistory === "function") {
    saveDrawHistory();
  }
};

window.applyAndClosePsp = function () {
  window.applyCurrentPolygonStyle(true);
  window.hidePolygonStylePanel();
};

function initPolygonStylePanel() {
  populatePspPhenomDropdown();

  const fillContainer = document.getElementById("pspFillSwatches");
  if (fillContainer) {
    fillContainer.addEventListener("click", function (e) {
      const swatch = e.target.closest(".psp-swatch");
      if (swatch && swatch.dataset.color) {
        window.setPspFillColor(swatch.dataset.color);
      }
    });
  }

  const borderContainer = document.getElementById("pspBorderSwatches");
  if (borderContainer) {
    borderContainer.addEventListener("click", function (e) {
      const swatch = e.target.closest(".psp-swatch");
      if (swatch && swatch.dataset.color) {
        window.setPspBorderColor(swatch.dataset.color);
      }
    });
  }

  document.addEventListener("click", function (e) {
    const dropdown = document.querySelector(".psp-phenom-dropdown");
    if (dropdown && !dropdown.contains(e.target)) {
      const list = document.getElementById("pspPhenomList");
      if (list) list.classList.remove("open");
    }
  });
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initPolygonStylePanel);
} else {
  initPolygonStylePanel();
}

// Fetch Bihar Boundary for Masking (with multiple fallback paths)
function loadBiharBoundary() {
  const paths = [
    'geojson/BIHAR_STATE.geojson',
    'geojson/bihar_state.geojson',
    'geojson/Bihar_State.geojson'
  ];
  const tryFetch = (index) => {
    if (index >= paths.length) return;
    fetch(paths[index])
      .then(res => {
        if (!res.ok) throw new Error("Status " + res.status);
        return res.json();
      })
      .then(data => {
        biharStateBoundaryMask = data;
        window.biharStateBoundaryMask = data;
      })
      .catch(() => tryFetch(index + 1));
  };
  tryFetch(0);
}
loadBiharBoundary();

// Helper to reliably get the Bihar state boundary polygon feature
function getBiharBoundaryPolygon() {
  if (biharStateBoundaryMask && biharStateBoundaryMask.features && biharStateBoundaryMask.features[0]) {
    return biharStateBoundaryMask.features[0];
  }
  if (window.biharStateBoundaryMask && window.biharStateBoundaryMask.features && window.biharStateBoundaryMask.features[0]) {
    return window.biharStateBoundaryMask.features[0];
  }
  if (window.biharDistrictsGeoJSON && window.biharDistrictsGeoJSON.features && typeof turf !== 'undefined') {
    try {
      let combined = window.biharDistrictsGeoJSON.features[0];
      for (let i = 1; i < window.biharDistrictsGeoJSON.features.length; i++) {
        combined = turf.union(combined, window.biharDistrictsGeoJSON.features[i]);
      }
      return combined;
    } catch(e) {
      console.warn("Districts union fallback failed:", e);
    }
  }
  return null;
}

// Save history helper
function saveDrawHistory() {
  const state = [];
  drawnItems.eachLayer(l => {
    if (!l.feature?.properties?.generatedRing) {
      state.push(l.toGeoJSON());
    }
  });
  if (historyIndex < drawHistory.length - 1) {
    drawHistory = drawHistory.slice(0, historyIndex + 1);
  }
  drawHistory.push(state);
  historyIndex++;
}

window.undoPolygonDraw = function() {
  if (historyIndex > 0) {
    historyIndex--;
    restoreDrawHistory(drawHistory[historyIndex]);
  } else if (historyIndex === 0) {
    historyIndex = -1;
    drawnItems.clearLayers();
    currentlySelectedPolygon = null;
  } else {
    alert("Nothing to undo!");
  }
};

function restoreDrawHistory(stateArray) {
  drawnItems.clearLayers();
  currentlySelectedPolygon = null;
  stateArray.forEach(geo => {
    const l = L.geoJSON(geo).getLayers()[0];
    l.feature = l.feature || {type: "Feature", properties: {}};
    l.feature.properties = geo.properties;
    const color = geo.properties.warningColor || "#ffeb3b";
    l.setStyle({ fillColor: color, color: color, weight: 3, fillOpacity: 0.8 });
    updatePolygonPopup(l);
    l.on("click", function (ev) { L.DomEvent.stopPropagation(ev); selectPolygon(l); });
    drawnItems.addLayer(l);
    let level = "yellow";
    if (color === "#ff9800") level = "orange";
    if (color === "#f44336") level = "red";
    createWarningRings(l, level);
    l.bringToFront();
  });
  if (typeof updateBlockReport === 'function') updateBlockReport();
}

// Bind Undo shortcut
document.addEventListener('keydown', function(e) {
  if (e.ctrlKey && e.key === 'z') {
    e.preventDefault();
    window.undoPolygonDraw();
  }
});
// ------------------------------------


// Buffer Rings Handlers
window.toggleWarningRings = function (enabled) {
  if (!enabled) {
    // Remove all generated rings
    const layersToRemove = [];
    drawnItems.eachLayer((layer) => {
      if (layer.feature?.properties?.generatedRing) {
        layersToRemove.push(layer);
      }
    });
    layersToRemove.forEach((l) => drawnItems.removeLayer(l));
  } else {
    // Regenerate for all base polygons
    drawnItems.eachLayer((layer) => {
      if (
        layer.feature?.properties?.id &&
        !layer.feature.properties.generatedRing
      ) {
        let level = "yellow";
        if (layer.feature.properties.warningColor === "#ff9800")
          level = "orange";
        if (layer.feature.properties.warningColor === "#f44336") level = "red";
        createWarningRings(layer, level);
        layer.bringToFront();
      }
    });
  }
};

// Keep old alias for safety
window.updateAllRings = function () {
  if (typeof applyRingSettingsFromUI === "function") {
    applyRingSettingsFromUI();
  }
};

// --- NEW: Dynamic Ring Sync & Settings Application ---
window.syncStretchSliderWithDirection = function () {
  if (!currentlySelectedPolygon) return;
  const props = currentlySelectedPolygon.feature.properties;
  let config = null;

  if (props.generatedRing) {
    let parentLayer = null;
    drawnItems.eachLayer((l) => {
      if (l.feature?.properties?.id === props.parentPolygonId) parentLayer = l;
    });
    if (parentLayer && parentLayer.feature.properties.ringConfigs) {
      config = parentLayer.feature.properties.ringConfigs[props.ringType];
    }
  } else if (props.ringConfigs) {
    config = props.ringConfigs["ring_yellow_outer"]; // Fallback for parent
  }

  const dir = document.getElementById("ringDirectionSelect").value;
  const stretchSlider = document.getElementById("ringStretchSlider");

  if (
    config &&
    dir !== "center" &&
    config.stretches &&
    config.stretches[dir] !== undefined
  ) {
    stretchSlider.value = config.stretches[dir];
  } else {
    stretchSlider.value = 0;
  }
  document.getElementById("ringStretchVal").innerText =
    stretchSlider.value + "x";
};

window.updateRingControlsUI = function (layer) {
  if (!layer) return;
  let config = null;
  const props = layer.feature.properties;

  if (props.generatedRing) {
    let parentLayer = null;
    drawnItems.eachLayer((l) => {
      if (l.feature?.properties?.id === props.parentPolygonId) parentLayer = l;
    });
    if (parentLayer && parentLayer.feature.properties.ringConfigs) {
      config = parentLayer.feature.properties.ringConfigs[props.ringType];
    }
  } else if (props.ringConfigs) {
    config = props.ringConfigs["ring_yellow_outer"];
  }

  if (config) {
    const sizeSlider = document.getElementById("ringSizeSlider");
    const smoothSlider = document.getElementById("ringSmoothnessSlider");
    if (sizeSlider) {
      sizeSlider.value = config.size;
      document.getElementById("ringSizeVal").innerText = config.size + "x";
    }
    if (smoothSlider) {
      smoothSlider.value = config.smoothness;
    }
    if (typeof syncStretchSliderWithDirection === "function")
      syncStretchSliderWithDirection();
  }
};

window.applyRingSettingsFromUI = function () {
  const size = parseFloat(
    document.getElementById("ringSizeSlider")?.value || 1.0,
  );
  const dir = document.getElementById("ringDirectionSelect")?.value || "center";
  const stretch = parseFloat(
    document.getElementById("ringStretchSlider")?.value || 0.6,
  );
  const smoothness = parseInt(
    document.getElementById("ringSmoothnessSlider")?.value || 32,
  );
  const isMulti = document.getElementById("multiStretchToggle")?.checked;

  const updateConfig = (config) => {
    config.size = size;
    config.smoothness = smoothness;
    if (!isMulti) {
      config.stretches = {}; // clear others if not multi
    }
    if (dir !== "center") {
      if (stretch > 0) config.stretches[dir] = stretch;
      else delete config.stretches[dir];
    }
  };

  if (currentlySelectedPolygon) {
    const props = currentlySelectedPolygon.feature.properties;
    if (props.generatedRing) {
      // Update ONLY the individual ring selected
      const parentId = props.parentPolygonId;
      let parentLayer = null;
      drawnItems.eachLayer((l) => {
        if (l.feature?.properties?.id === parentId) parentLayer = l;
      });
      if (parentLayer) {
        if (!parentLayer.feature.properties.ringConfigs)
          parentLayer.feature.properties.ringConfigs = {};
        if (!parentLayer.feature.properties.ringConfigs[props.ringType]) {
          parentLayer.feature.properties.ringConfigs[props.ringType] = {
            size: 1.0,
            smoothness: 32,
            stretches: {},
          };
        }
        updateConfig(
          parentLayer.feature.properties.ringConfigs[props.ringType],
        );

        let level = "yellow";
        if (parentLayer.feature.properties.warningColor === "#ff9800")
          level = "orange";
        if (parentLayer.feature.properties.warningColor === "#f44336")
          level = "red";
        createWarningRings(parentLayer, level);
      }
    } else {
      // Update all rings of selected parent
      if (!props.ringConfigs) props.ringConfigs = {};
      ["ring_yellow_outer", "ring_orange_middle"].forEach((rt) => {
        if (!props.ringConfigs[rt])
          props.ringConfigs[rt] = { size: 1.0, smoothness: 32, stretches: {} };
        updateConfig(props.ringConfigs[rt]);
      });
      let level = "yellow";
      if (props.warningColor === "#ff9800") level = "orange";
      if (props.warningColor === "#f44336") level = "red";
      createWarningRings(currentlySelectedPolygon, level);
    }
  } else {
    // Global update
    drawnItems.eachLayer((layer) => {
      if (
        layer.feature?.properties?.id &&
        !layer.feature.properties.generatedRing
      ) {
        const props = layer.feature.properties;
        if (!props.ringConfigs) props.ringConfigs = {};
        ["ring_yellow_outer", "ring_orange_middle"].forEach((rt) => {
          if (!props.ringConfigs[rt])
            props.ringConfigs[rt] = {
              size: 1.0,
              smoothness: 32,
              stretches: {},
            };
          updateConfig(props.ringConfigs[rt]);
        });
        let level = "yellow";
        if (props.warningColor === "#ff9800") level = "orange";
        if (props.warningColor === "#f44336") level = "red";
        createWarningRings(layer, level);
      }
    });
  }
};

function createWarningRings(parentLayer, warningLevel) {
  const toggle = document.getElementById("enableWarningRingsToggle");
  const isEnabled = toggle ? toggle.checked : true;

  const parentId = parentLayer.feature.properties.id;

  // 1. Remove existing rings for this parent to avoid duplicates
  const layersToRemove = [];
  drawnItems.eachLayer((layer) => {
    if (
      layer.feature?.properties?.generatedRing &&
      layer.feature.properties.parentPolygonId === parentId
    ) {
      layersToRemove.push(layer);
    }
  });
  layersToRemove.forEach((l) => drawnItems.removeLayer(l));

  if (!isEnabled || (warningLevel !== "orange" && warningLevel !== "red"))
    return;
  if (typeof turf === "undefined")
    return console.warn("Turf.js not found. Cannot generate warning rings.");

  try {
    const geojson = parentLayer.toGeoJSON();
    const bounds = parentLayer.getBounds();
    const diagonalKm =
      map.distance(bounds.getSouthWest(), bounds.getNorthEast()) / 1000;

    // Initialize blank config storage if not present
    if (!parentLayer.feature.properties.ringConfigs) {
      parentLayer.feature.properties.ringConfigs = {
        ring_yellow_outer: { size: 1.0, smoothness: 32, stretches: {} },
        ring_orange_middle: { size: 1.0, smoothness: 32, stretches: {} },
      };
    }

    // Helper to generate and attach a specific ring type
    const addRingToMap = (baseRadius, colorHex, opacity, ringType) => {
      let config = parentLayer.feature.properties.ringConfigs[ringType];
      if (!config) {
        config = { size: 1.0, smoothness: 32, stretches: {} };
        parentLayer.feature.properties.ringConfigs[ringType] = config;
      }

      const actualRadius = baseRadius * config.size;

      let bufferedGeoJSON = turf.buffer(geojson, actualRadius, {
        units: "kilometers",
        steps: config.smoothness,
      });

      if (!bufferedGeoJSON) return;

      // Apply ALL saved stretches for this specific ring
      for (let dir in config.stretches) {
        const angle = parseInt(dir);
        const stretchMultiplier = config.stretches[dir];
        const distance = actualRadius * stretchMultiplier;
        if (distance > 0) {
          const shiftedBuffer = turf.transformTranslate(
            bufferedGeoJSON,
            distance,
            angle,
            { units: "kilometers" },
          );
          try {
            bufferedGeoJSON = turf.union(bufferedGeoJSON, shiftedBuffer);
          } catch (e) {
            console.warn("Turf union failed:", e);
            bufferedGeoJSON = shiftedBuffer;
          }
        }
      }

      // Clip buffer ring to Bihar boundary if auto-clip is enabled
      const biharPoly = getBiharBoundaryPolygon();
      const autoClipCb = document.getElementById("autoClipToggle");
      const shouldClip = !autoClipCb || autoClipCb.checked;
      if (shouldClip && biharPoly && typeof turf !== "undefined") {
        try {
          const clippedRing = turf.intersect(bufferedGeoJSON, biharPoly);
          if (clippedRing) {
            bufferedGeoJSON = clippedRing;
          }
        } catch(err) {
          console.warn("Ring boundary clip failed:", err);
        }
      }

      const tempLayer = L.geoJSON(bufferedGeoJSON);
      tempLayer.eachLayer((layer) => {
        layer.setStyle({
          color: colorHex,
          fillColor: colorHex,
          weight: 3,
          fillOpacity: opacity,
          dashArray: null,
        });
        layer.clippedGeoJSON = JSON.parse(JSON.stringify(bufferedGeoJSON));
        layer.feature = layer.feature || { type: "Feature", properties: {} };
        layer.feature.geometry = JSON.parse(JSON.stringify(bufferedGeoJSON.geometry || bufferedGeoJSON));
        layer.feature.properties = {
          warningColor: colorHex,
          generatedRing: true,
          parentPolygonId: parentId,
          ringType: ringType,
          phenomena: [...(parentLayer.feature.properties.phenomena || [])],
          id: "ring_poly_" + new Date().getTime() + Math.random(),
        };

        const origRingToGeoJSON = layer.toGeoJSON;
        layer.toGeoJSON = function(precision) {
          if (layer.clippedGeoJSON && layer.clippedGeoJSON.geometry) {
            const feat = JSON.parse(JSON.stringify(layer.clippedGeoJSON));
            feat.properties = Object.assign({}, layer.feature ? layer.feature.properties : {}, feat.properties || {});
            return feat;
          }
          return origRingToGeoJSON.call(layer, precision);
        };

        // Re-apply selection style automatically if this ring was previously selected
        if (
          currentlySelectedPolygon &&
          currentlySelectedPolygon.feature?.properties?.ringType === ringType &&
          currentlySelectedPolygon.feature?.properties?.parentPolygonId ===
            parentId
        ) {
          layer.setStyle({ weight: 5, color: "#000", dashArray: "5, 5" });
          currentlySelectedPolygon = layer;
        }

        layer.on("click", function (ev) {
          L.DomEvent.stopPropagation(ev);
          selectPolygon(layer);
        });
        updatePolygonPopup(layer);
        drawnItems.addLayer(layer);
      });
    };

    if (warningLevel === "orange") {
      addRingToMap(diagonalKm * 0.1, "#ffeb3b", 0.45, "ring_yellow_outer");
    } else if (warningLevel === "red") {
      addRingToMap(diagonalKm * 0.2, "#ffeb3b", 0.45, "ring_yellow_outer");
      addRingToMap(diagonalKm * 0.1, "#ff9800", 0.6, "ring_orange_middle");
    }

    // Ensure parent stays on top of the newly generated rings
    parentLayer.bringToFront();
  } catch (e) {
    console.error("Error generating warning rings:", e);
  }
}

function initAdvancedDraw() {
  if (typeof map === "undefined" || map === null) {
    setTimeout(initAdvancedDraw, 500);
    return;
  }

  map.addLayer(drawnItems);
  
  // NEW: Global Snap Group for District Snapping
  window.snapGroup = window.snapGroup || new L.FeatureGroup();
  map.addLayer(window.snapGroup);

  drawControlInstance = new L.Control.Draw({
    edit: {
      featureGroup: drawnItems,
      remove: true,
    },
    draw: {
      polygon: {
        allowIntersection: false,
        showArea: true,
        showLength: true,
        guideLayers: [window.snapGroup],
        drawError: {
          color: "#e1e100",
          message: "<strong>Error:</strong> shape edges cannot cross!",
        },
        shapeOptions: { color: "#ffeb3b", weight: 3 },
      },
      rectangle: { showArea: true, showLength: true, shapeOptions: { color: "#ffeb3b", weight: 3 } },
      circle: false,
      marker: false,
      circlemarker: false,
      polyline: false,
    },
  });

  // map.addControl(drawControlInstance) moved below FreehandDrawControl

  // --- NEW: Custom Map Control for Freehand Draw (Smooth) ---
  const FreehandDrawControl = L.Control.extend({
    options: { position: 'topleft' }, // aligns with draw toolbar
    onAdd: function (map) {
      const container = L.DomUtil.create('div', 'leaflet-bar leaflet-control');
      const a = L.DomUtil.create('a', '', container);
      a.innerHTML = '<i class="fas fa-pen" style="color: #007bff; font-size: 16px;"></i>';
      a.href = '#';
      a.title = 'Smooth Draw (Freehand Polygon)';
      a.style.display = 'flex';
      a.style.alignItems = 'center';
      a.style.justifyContent = 'center';
      a.style.width = '30px';
      a.style.height = '30px';
      a.id = 'freehandBtnMap';
      
      L.DomEvent.on(a, 'click', function (e) {
        L.DomEvent.preventDefault(e);
        L.DomEvent.stopPropagation(e);
        if(typeof window.toggleDedicatedFreehandMode === 'function') window.toggleDedicatedFreehandMode();
      });
      return container;
    }
  });
  map.addControl(new FreehandDrawControl());
  
  // Add draw control after freehand so freehand appears above it
  map.addControl(drawControlInstance);
  window.drawControlInstance = drawControlInstance;
  // ----------------------------------------------

  // --- NEW: Custom Map Control for Storm Path ---
  const StormPathControl = L.Control.extend({
    options: { position: 'topleft' }, // aligns with draw toolbar
    onAdd: function (map) {
      const container = L.DomUtil.create('div', 'leaflet-bar leaflet-control');
      const a = L.DomUtil.create('a', '', container);
      a.innerHTML = '<i class="fas fa-route" style="color: #6f42c1; font-size: 16px;"></i>';
      a.href = '#';
      a.title = 'Draw Storm Path Prediction';
      a.style.display = 'flex';
      a.style.alignItems = 'center';
      a.style.justifyContent = 'center';
      a.style.width = '30px';
      a.style.height = '30px';
      a.id = 'stormPathBtnMap';
      
      L.DomEvent.on(a, 'click', function (e) {
        L.DomEvent.preventDefault(e);
        L.DomEvent.stopPropagation(e);
        if(typeof toggleStormPathMode === 'function') toggleStormPathMode();
      });
      return container;
    }
  });
  map.addControl(new StormPathControl());
  // ----------------------------------------------

  // Handle Polygon Creation
  map.on(L.Draw.Event.CREATED, function (e) {
    let type = e.layerType;
    let layer = e.layer;
    
    // Feature 1: Storm Path Buffered Arrow
    if (type === 'polyline' && typeof isStormPathMode !== 'undefined' && isStormPathMode && typeof turf !== 'undefined') {
       isStormPathMode = false;
       const btn = document.getElementById('stormPathBtnMap');
       if (btn) {
           btn.style.background = '';
           btn.innerHTML = '<i class="fas fa-route" style="color: #6f42c1; font-size: 16px;"></i>';
       }
       
       const latlngs = layer.getLatLngs();
       if (latlngs.length >= 2) {
           const coords = latlngs.map(ll => [ll.lng, ll.lat]);
           const lineGeoJSON = turf.lineString(coords);
           
           // 1. Create a 5km radius buffer (10km total width) around the path
           let bufferedPath = turf.buffer(lineGeoJSON, 5, {units: 'kilometers'});
           
           // 2. Calculate Bearing at the end of the path
           const startPt = coords[coords.length - 2];
           const endPt = coords[coords.length - 1];
           const bearing = turf.bearing(startPt, endPt);
           
           // 3. Create Arrow Head Triangle at the end
           const tip = turf.destination(endPt, 15, bearing, {units: 'kilometers'}).geometry.coordinates;
           const left = turf.destination(endPt, 12, bearing - 90, {units: 'kilometers'}).geometry.coordinates;
           const right = turf.destination(endPt, 12, bearing + 90, {units: 'kilometers'}).geometry.coordinates;
           
           const arrowHead = turf.polygon([[left, tip, right, left]]);
           
           // 4. Union the buffer and arrow head into one polygon
           let arrowGeoJSON;
           try {
               arrowGeoJSON = turf.union(bufferedPath, arrowHead);
           } catch(e) {
               console.warn("Turf union failed, using feature collection", e);
               arrowGeoJSON = turf.featureCollection([bufferedPath, arrowHead]);
           }
           
           // Swap layer to be the new polygon and mark as custom styled storm path
           layer = L.geoJSON(arrowGeoJSON, {
               style: { color: '#d32f2f', weight: 3, fillColor: '#ffeb3b', fillOpacity: 0.5 }
           }).getLayers()[0];
           
           // Ensure it is treated as a polygon for clicking/selection
           layer.feature = layer.feature || arrowGeoJSON.features?.[0] || arrowGeoJSON;
           layer.feature.properties = layer.feature.properties || {};
           layer.feature.properties.isStormPath = true;
           layer.feature.properties.isCustomStyled = true;
           layer.feature.properties.warningColor = '#ffeb3b';
           layer.feature.properties.customStyle = {
               fillColor: '#ffeb3b',
               fillOpacity: 0.5,
               borderStyle: 'solid',
               borderColor: '#d32f2f',
               borderWidth: 3,
               dashArray: null
           };
           
           
           type = 'polygon';
       }
    }

    // --- NEW: State Boundary Masking (Cookie-Cutter) ---
    const autoClipCb = document.getElementById("autoClipToggle");
    const shouldClip = !autoClipCb || autoClipCb.checked;
    const biharPolygon = getBiharBoundaryPolygon();

    if ((type === 'polygon' || type === 'rectangle') && biharPolygon && typeof turf !== 'undefined' && shouldClip) {
      try {
        let drawnGeoJSON = layer.toGeoJSON();
        const intersectedGeoJSON = turf.intersect(drawnGeoJSON, biharPolygon);
        if (intersectedGeoJSON) {
          const maskedLayer = L.geoJSON(intersectedGeoJSON).getLayers()[0];
          if (maskedLayer && typeof maskedLayer.getLatLngs === 'function') {
            layer.setLatLngs(maskedLayer.getLatLngs());
          }
          layer.clippedGeoJSON = JSON.parse(JSON.stringify(intersectedGeoJSON));
          layer.feature = layer.feature || { type: "Feature", properties: {} };
          layer.feature.geometry = JSON.parse(JSON.stringify(intersectedGeoJSON.geometry));
        } else {
          alert("Polygon is completely outside Bihar border! It will not be added.");
          return;
        }
      } catch (err) {
        console.warn("Boundary masking failed:", err);
      }
    }
    // ----------------------------------------------------

    const colorMap = {
      yellow: "#ffeb3b",
      orange: "#ff9800",
      red: "#f44336",
      green: "#4caf50",
    };
    let sLevel = typeof selectedWarningLevel !== "undefined" ? selectedWarningLevel : "yellow";
    const selectedColor = colorMap[sLevel] || "#ffeb3b";
    const phenomena = typeof selectedPhenomena !== "undefined" ? [...selectedPhenomena] : [];

    if (layer.feature && layer.feature.properties && layer.feature.properties.isCustomStyled) {
      const cs = layer.feature.properties.customStyle || {};
      layer.setStyle({ fillColor: cs.fillColor || '#ffeb3b', color: cs.borderColor || '#d32f2f', weight: cs.borderWidth || 3, fillOpacity: cs.fillOpacity !== undefined ? cs.fillOpacity : 0.5, dashArray: cs.dashArray || null });
      layer.feature.properties.warningColor = cs.fillColor || '#ffeb3b';
    } else {
      layer.setStyle({ fillColor: selectedColor, color: selectedColor, weight: 3, fillOpacity: 0.8 });
      layer.feature = layer.feature || { type: "Feature", properties: {} };
      layer.feature.properties.warningColor = selectedColor;
    }

    layer.feature = layer.feature || { type: "Feature", properties: {} };
    if (!layer.feature.properties.warningColor) layer.feature.properties.warningColor = selectedColor;
    if (!layer.feature.properties.phenomena) layer.feature.properties.phenomena = phenomena;
    layer.feature.properties.id = layer.feature.properties.id || ("warning_poly_" + new Date().getTime());

    if (!layer.feature.geometry) {
      try {
        const nG = L.Polygon.prototype.toGeoJSON.call(layer);
        layer.feature.geometry = JSON.parse(JSON.stringify(nG.geometry));
        if (!layer.clippedGeoJSON) layer.clippedGeoJSON = JSON.parse(JSON.stringify(nG));
      } catch(ex) {}
    }

    // EDIT FIX: toGeoJSON always reads live vertex geometry so edits are never lost
    const origToGeoJSON = layer.toGeoJSON;
    layer.toGeoJSON = function(precision) {
      try {
        const freshFeat = L.Polygon.prototype.toGeoJSON.call(this, precision);
        if (freshFeat && freshFeat.geometry) {
          freshFeat.properties = Object.assign({}, (this.feature && this.feature.properties) ? this.feature.properties : {});
          if (this.feature) {
            this.feature.geometry = JSON.parse(JSON.stringify(freshFeat.geometry));
          }
          this.clippedGeoJSON = JSON.parse(JSON.stringify(freshFeat));
          return freshFeat;
        }
      } catch (err) {}
      return origToGeoJSON.call(this, precision);
    };

    updatePolygonPopup(layer);

    layer.on("click", function (ev) {
      if (ev.originalEvent && ev.originalEvent.ctrlKey) {
          if (typeof turf !== "undefined" && typeof districtLayers !== "undefined") {
              const pt = turf.point([ev.latlng.lng, ev.latlng.lat]);
              for (const districtId in districtLayers) {
                  const dL = districtLayers[districtId];
                  if (dL.feature && turf.booleanPointInPolygon(pt, dL.feature)) {
                      if (typeof toggleDistrict === 'function') toggleDistrict(parseInt(districtId));
                      if (typeof updateBlockReport === 'function') updateBlockReport();
                      break;
                  }
              }
          }
          L.DomEvent.stopPropagation(ev);
          return;
      }
      L.DomEvent.stopPropagation(ev);
      selectPolygon(layer);
    });

    drawnItems.addLayer(layer);
    createWarningRings(layer, sLevel);
    layer.bringToFront();
    selectPolygon(layer);
    drawnItems.eachLayer((l) => { if (typeof l.bringToFront === "function") l.bringToFront(); });
    drawnItems.eachLayer((l) => { if (l.feature && (!l.feature.properties || !l.feature.properties.generatedRing)) { if (typeof l.bringToFront === "function") l.bringToFront(); } });
    saveDrawHistory();
  });

  // ROOT CAUSE FIX: polygon edit revert bug — sync feature.geometry after every vertex edit
  map.on(L.Draw.Event.EDITED, function (e) {
    if (!e.layers) { saveDrawHistory(); return; }
    const aCb = document.getElementById("autoClipToggle");
    const sCl = !aCb || aCb.checked;
    const bPoly = getBiharBoundaryPolygon();
    const updatedLayers = [];

    e.layers.eachLayer(layer => {
      if (layer.feature && layer.feature.properties && layer.feature.properties.generatedRing) return;

      // Boundary clipping: ONLY clip if vertices were dragged outside Bihar
      if (sCl && bPoly && typeof turf !== 'undefined') {
        try {
          const liveGeo = layer.toGeoJSON();
          let isFullyInside = false;
          try {
            isFullyInside = turf.booleanWithin(liveGeo, bPoly);
          } catch(bErr) {
            isFullyInside = false;
          }

          if (!isFullyInside) {
            const cl = turf.intersect(liveGeo, bPoly);
            if (cl && cl.geometry) {
              const mL = L.geoJSON(cl).getLayers()[0];
              if (mL && typeof mL.getLatLngs === 'function') {
                layer.setLatLngs(mL.getLatLngs());
              }
            }
          }
        } catch(err) {
          console.warn('Boundary clipping check failed:', err);
        }
      }

      // Always sync live geometry to layer.feature and layer.clippedGeoJSON
      syncLayerGeometry(layer);

      // Refresh popup with latest coordinates / area
      updatePolygonPopup(layer);

      // Re-evaluate covered districts
      if (typeof autoSelectDistrictsForPolygon === 'function') {
        autoSelectDistrictsForPolygon(layer);
      }

      updatedLayers.push(layer);
    });

    // Defer ring regeneration so Leaflet Draw's edit toolbar completes internal save & disable without group mutation
    setTimeout(() => {
      updatedLayers.forEach(layer => {
        if (layer.feature && layer.feature.properties && layer.feature.properties.warningColor) {
          const color = layer.feature.properties.warningColor;
          let level = "yellow";
          if (color === "#ff9800") level = "orange";
          if (color === "#f44336") level = "red";
          createWarningRings(layer, level);
        }
      });

      if (typeof drawnItems !== 'undefined') {
        window.currentPolygonGeoJSON = drawnItems.toGeoJSON();
      }
      if (typeof updateBlockReport === 'function') updateBlockReport();
      saveDrawHistory();
    }, 50);
  });

  function syncLayerGeometry(layer) {
    try {
      const feat = layer.toGeoJSON();
      layer.feature = layer.feature || { type: 'Feature', properties: {} };
      layer.feature.geometry = JSON.parse(JSON.stringify(feat.geometry));
      layer.clippedGeoJSON = JSON.parse(JSON.stringify(feat));
      if (!layer.clippedGeoJSON.properties) {
        layer.clippedGeoJSON.properties = Object.assign({}, layer.feature.properties);
      }
    } catch(ex) {
      console.warn('syncLayerGeometry failed:', ex);
    }
  }
}


// Automatically select and tick districts covered by the selected/drawn polygon
function autoSelectDistrictsForPolygon(layer) {
  if (!layer || typeof turf === "undefined" || typeof districtLayers === "undefined") return;
  try {
    const drawnGeoJSON = typeof layer.toGeoJSON === "function" ? layer.toGeoJSON() : null;
    if (!drawnGeoJSON) return;

    const intersectingIds = [];
    for (const districtId in districtLayers) {
      const distLayer = districtLayers[districtId];
      if (distLayer && distLayer.feature) {
        try {
          const intersects = turf.booleanIntersects(drawnGeoJSON, distLayer.feature);
          if (intersects) {
            intersectingIds.push(parseInt(districtId));
          }
        } catch (e) {
          // ignore geometry errors
        }
      }
    }

    if (intersectingIds.length > 0) {
      const curSelected = (typeof selectedDistricts !== "undefined" && Array.isArray(selectedDistricts))
        ? selectedDistricts
        : (window.selectedDistricts || []);

      // Auto-select all intersecting districts (like original behavior)
      intersectingIds.forEach((id) => {
        if (!curSelected.includes(id)) {
          if (typeof toggleDistrict === "function") toggleDistrict(id, true);
        }
      });

      // Switch to By District view so user immediately sees the ticked list with data!
      const chkMode = document.getElementById("chkByDistrictMode");
      if (chkMode && !chkMode.checked) {
        chkMode.checked = true;
      }
      if (typeof toggleByDistrictMode === "function") {
        toggleByDistrictMode(true);
      }

      if (typeof reorderDistrictList === "function") {
        reorderDistrictList();
      }
      if (typeof updateDistrictCount === "function") {
        updateDistrictCount();
      }

      const distGrid = document.getElementById("districtGrid");
      if (distGrid && distGrid.parentElement) {
        distGrid.parentElement.scrollTop = 0;
      }
    }
  } catch (err) {
    console.warn("Auto-select districts error for polygon:", err);
  }
}

function selectPolygon(layer) {
  deselectPolygon();
  currentlySelectedPolygon = layer;
  // Highlight Selection
  layer.setStyle({ weight: 5, color: "#000", dashArray: "5, 5" });
  updatePolygonPopup(layer);
  if (typeof layer.openPopup === 'function') layer.openPopup();
  if (typeof updateRingControlsUI === "function") updateRingControlsUI(layer);

  // Auto-select and tick intersecting districts for the selected polygon
  autoSelectDistrictsForPolygon(layer);

  if (layer && layer.feature && layer.feature.properties && layer.feature.properties.isStormPath) {
    if (typeof window.showPolygonStylePanel === 'function') {
      window.showPolygonStylePanel(layer);
    }
  } else {
    if (typeof window.hidePolygonStylePanel === 'function') {
      window.hidePolygonStylePanel();
    }
  }
}

function deselectPolygon() {
  if (currentlySelectedPolygon) {
    if (currentlySelectedPolygon.feature && currentlySelectedPolygon.feature.properties && currentlySelectedPolygon.feature.properties.isCustomStyled && currentlySelectedPolygon.feature.properties.customStyle) {
      const cs = currentlySelectedPolygon.feature.properties.customStyle;
      currentlySelectedPolygon.setStyle({
        fillColor: cs.fillColor,
        fillOpacity: cs.fillOpacity,
        color: cs.borderColor,
        weight: cs.borderWidth,
        dashArray: cs.dashArray || null,
      });
    } else {
      const color = currentlySelectedPolygon.feature.properties.warningColor || "#ffeb3b";
      currentlySelectedPolygon.setStyle({
        weight: 3,
        color: color,
        dashArray: null,
      });
    }
    currentlySelectedPolygon = null;
    if (typeof window.hidePolygonStylePanel === 'function') {
      window.hidePolygonStylePanel();
    }
    // Recalculate block report
    if (typeof updateBlockReport === "function") updateBlockReport();
  }
}

function updatePolygonPopup(layer) {
  const props = layer.feature.properties;
  let levelName = props.isStormPath ? "🌪️ Storm Path Prediction" : "Yellow Warning";
  if (props.warningColor === "#ff9800") levelName = props.isStormPath ? "🌪️ Storm Path (Orange)" : "Orange Warning";
  if (props.warningColor === "#f44336") levelName = props.isStormPath ? "🌪️ Storm Path (Red)" : "Red Warning";
  else if (props.isCustomStyled && !props.isStormPath) levelName = "🎨 Custom Styled Polygon";

  let phenomenaText = "None Selected";
  if (props.phenomena && props.phenomena.length > 0) {
    // map raw ids to readable names for the popup
    phenomenaText = props.phenomena
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1).replace("_", " "))
      .join(", ");
  }

  const customText = props.customText || "";

  // Feature 4: Population Impact Calculator & Dynamic Border
  let impactHTML = "";
  if (typeof turf !== 'undefined') {
    const areaSqMeters = turf.area(layer.toGeoJSON());
    const areaSqKm = areaSqMeters / 1000000;
    
    // Exact calculation using Census Data
    let estPop = 0;
    const drawnPolygon = layer.toGeoJSON();
    
    if (window.biharDistrictsGeoJSON && window.biharCensusData) {
      window.biharDistrictsGeoJSON.features.forEach(districtFeature => {
        try {
          const intersection = turf.intersect(drawnPolygon, districtFeature);
          if (intersection) {
            const intAreaKm = turf.area(intersection) / 1000000;
            if (intAreaKm > 0) {
              let distName = districtFeature.properties.D_NAME;
              
              const nameMapping = {
                Purnia: "PURNEA", Munger: "MONGHYR", "Kaimur (Bhabua)": "BHABUA", Kaimur: "BHABUA", Jehanabad: "JAHANABAD", "Purba Champaran": "EAST CHAMPARAN", "Pashchim Champaran": "WEST CHAMPARAN", "East Champaran": "EAST CHAMPARAN", East_Champaran: "EAST CHAMPARAN", "West Champaran": "WEST CHAMPARAN", West_Champaran: "WEST CHAMPARAN", Khagaria: "KHAGARIA", Lakhisarai: "LAKHISARAI", Sheikhpura: "SHEIKHPURA", Aurangabad: "AURANGABAD", Begusarai: "BEGUSARAI", Bhojpur: "BHOJPUR", Buxar: "BUXAR", Darbhanga: "DARBHANGA", Gaya: "GAYA", Gopalganj: "GOPALGANJ", Jamui: "JAMUI", Katihar: "KATIHAR", Kishanganj: "KISHANGANJ", Madhepura: "MADHEPURA", Madhubani: "MADHUBANI", Muzaffarpur: "MUZAFFARPUR", Nalanda: "NALANDA", Nawada: "NAWADA", Patna: "PATNA", Rohtas: "ROHTAS", Saharsa: "SAHARSA", Samastipur: "SAMASTIPUR", Saran: "SARAN", Sitamarhi: "SITAMARHI", Siwan: "SIWAN", Supaul: "SUPAUL", Vaishali: "VAISHALI", Araria: "ARARIA", Arwal: "ARWAL", Banka: "BANKA", Bhagalpur: "BHAGALPUR", Sheohar: "SHEOHAR",
              };
              if (nameMapping[distName]) distName = nameMapping[distName];
              
              const districtData = window.biharCensusData[distName.trim().toUpperCase()];
              if (districtData && districtData.density) {
                estPop += intAreaKm * districtData.density;
              } else {
                estPop += intAreaKm * 1041; // Fallback to avg density
              }
            }
          }
        } catch(e) {
           console.error("Intersection Error:", e);
        }
      });
      estPop = Math.round(estPop);
    } else {
      estPop = Math.round(areaSqKm * 1041); // Average Bihar density fallback
    }

    props.estPop = estPop;
    props.areaSqKm = areaSqKm;

    // Add UI Border Logic
    const cardContainer = document.getElementById("warningCardContainer");
    if(cardContainer) {
      cardContainer.classList.remove('border-red', 'border-orange', 'border-yellow');
      if (props.warningColor === "#f44336") cardContainer.classList.add('border-red');
      else if (props.warningColor === "#ff9800") cardContainer.classList.add('border-orange');
      else cardContainer.classList.add('border-yellow');
    }

    impactHTML = `<div style="font-size:11px; margin-top:5px; padding:4px; background:#e8f0fe; border-radius:4px; border:1px solid #c5d0f5; color:#2c3e50;">
                    <i class="fas fa-users" style="color:#3498db;"></i> <strong>Est. Impact:</strong> ~${estPop.toLocaleString()} people (${areaSqKm.toFixed(1)} km&sup2;)
                  </div>`;
  }

  const popupContent = `
      <div style="font-size:14px; min-width: 200px;">
          <h4 style="margin:0 0 5px 0; color:${props.warningColor}; text-shadow:1px 1px 1px #000;">${levelName}</h4>
          <strong>Phenomena:</strong><br>
          ${phenomenaText}<br>
          ${impactHTML}
          <div style="margin-top: 10px; margin-bottom: 10px;">
              <label style="font-size: 12px; font-weight: bold;">Name/Text (नाम):</label>
              <input type="text" value="${customText}" oninput="if(typeof updatePolygonText === 'function') updatePolygonText(this.value)" style="width: 100%; padding: 4px; border: 1px solid #ccc; border-radius: 4px; margin-top: 2px; font-size: 12px;" placeholder="Enter custom name...">
          </div>
          <div style="display: flex; gap: 5px; margin-bottom: 10px;">
              <button onclick="if(typeof mergeSelectedPolygon === 'function') mergeSelectedPolygon()" style="background: #3498db; color: white; border: none; padding: 4px 6px; border-radius: 4px; cursor: pointer; font-size: 11px; flex: 1;" title="Merge with intersecting polygons"><i class="fas fa-object-group"></i> Merge</button>
              <button onclick="if(typeof subtractSelectedPolygon === 'function') subtractSelectedPolygon()" style="background: #e67e22; color: white; border: none; padding: 4px 6px; border-radius: 4px; cursor: pointer; font-size: 11px; flex: 1;" title="Subtract intersecting polygons"><i class="fas fa-cut"></i> Subtract</button>
              <button onclick="if(typeof smoothSelectedPolygon === 'function') smoothSelectedPolygon()" style="background: #9b59b6; color: white; border: none; padding: 4px 6px; border-radius: 4px; cursor: pointer; font-size: 11px; flex: 1;" title="Smooth edges"><i class="fas fa-wave-square"></i> Smooth</button>
          </div>
          <button onclick="if(typeof deleteSelectedPolygon === 'function') deleteSelectedPolygon()" style="background: #dc3545; color: white; border: none; padding: 6px 10px; border-radius: 4px; cursor: pointer; font-size: 12px; width: 100%; font-weight: bold; margin-top: 10px;"><i class="fas fa-trash"></i> Delete Polygon</button>
      </div>
  `;
  layer.bindPopup(popupContent);
}

// Update Custom Text dynamically
window.updatePolygonText = function (text) {
  if (currentlySelectedPolygon && currentlySelectedPolygon.feature) {
    currentlySelectedPolygon.feature.properties.customText = text;
    if (text.trim() !== "") {
      currentlySelectedPolygon.bindTooltip(text, {
        permanent: true,
        direction: "center",
        className: "map-label",
      });
    } else {
      currentlySelectedPolygon.unbindTooltip();
    }
  }
};

// Delete currently selected polygon and its rings
window.deleteSelectedPolygon = function () {
  if (currentlySelectedPolygon) {
    // Ensure if we delete a ring, it deletes the parent base and all sibling rings too
    const parentId =
      currentlySelectedPolygon.feature.properties.parentPolygonId ||
      currentlySelectedPolygon.feature.properties.id;
    const layersToRemove = [];
    drawnItems.eachLayer((layer) => {
      if (
        layer.feature?.properties?.id === parentId ||
        layer.feature?.properties?.parentPolygonId === parentId
      ) {
        layersToRemove.push(layer);
      }
    });
    layersToRemove.forEach((l) => drawnItems.removeLayer(l));
    currentlySelectedPolygon = null;
    map.closePopup();
    // Recalculate block report
    if (typeof updateBlockReport === "function") updateBlockReport();
  }
};

// --- NEW ADVANCED BOOLEAN AND EDITING FEATURES ---

window.mergeSelectedPolygon = function () {
  if (!currentlySelectedPolygon || typeof turf === 'undefined') return;
  const p1 = currentlySelectedPolygon.toGeoJSON();
  let merged = p1;
  let didMerge = false;
  
  const layersToRemove = [];
  drawnItems.eachLayer(layer => {
    if (layer !== currentlySelectedPolygon && !layer.feature?.properties?.generatedRing) {
      if (turf.booleanIntersects(merged, layer.toGeoJSON())) {
        merged = turf.union(merged, layer.toGeoJSON());
        layersToRemove.push(layer);
        didMerge = true;
      }
    }
  });
  
  if (didMerge) {
    saveDrawHistory();
    layersToRemove.forEach(l => window.deleteTargetPolygon(l));
    const newLayer = L.geoJSON(merged).getLayers()[0];
    currentlySelectedPolygon.setLatLngs(newLayer.getLatLngs());
    map.closePopup();
    saveDrawHistory();
    alert("Polygons merged successfully!");
  } else {
    alert("No intersecting polygons found to merge.");
  }
};

window.subtractSelectedPolygon = function () {
  if (!currentlySelectedPolygon || typeof turf === 'undefined') return;
  const p1 = currentlySelectedPolygon.toGeoJSON();
  let subtracted = p1;
  let didSubtract = false;
  
  drawnItems.eachLayer(layer => {
    if (layer !== currentlySelectedPolygon && !layer.feature?.properties?.generatedRing) {
      if (turf.booleanIntersects(subtracted, layer.toGeoJSON())) {
        try {
           let diff = turf.difference(subtracted, layer.toGeoJSON());
           if (diff) {
               subtracted = diff;
               didSubtract = true;
           }
        } catch(e) { console.warn(e); }
      }
    }
  });
  
  if (didSubtract) {
    saveDrawHistory();
    const newLayer = L.geoJSON(subtracted).getLayers()[0];
    currentlySelectedPolygon.setLatLngs(newLayer.getLatLngs());
    map.closePopup();
    saveDrawHistory();
    alert("Polygon subtracted successfully!");
  } else {
    alert("No intersecting polygons found to subtract.");
  }
};

window.subtractSpecificDistrict = function() {
    const select = document.getElementById("districtSubtractSelect");
    if(!select || !currentlySelectedPolygon || typeof turf === 'undefined' || typeof districtLayers === 'undefined') return;
    
    const districtId = select.value;
    const distLayer = districtLayers[districtId];
    if(!distLayer || !distLayer.feature) {
        alert("Could not find district geometry.");
        return;
    }
    
    try {
        const polyGeoJSON = currentlySelectedPolygon.toGeoJSON();
        const distGeoJSON = distLayer.feature;
        const diff = turf.difference(polyGeoJSON, distGeoJSON);
        
        if (diff) {
            saveDrawHistory();
            const newLayer = L.geoJSON(diff).getLayers()[0];
            currentlySelectedPolygon.setLatLngs(newLayer.getLatLngs());
            
            // Delete child rings and regenerate them based on the new shape
            const parentId = currentlySelectedPolygon.feature.properties.parentPolygonId || currentlySelectedPolygon.feature.properties.id;
            const ringsToRemove = [];
            drawnItems.eachLayer((l) => {
                if (l !== currentlySelectedPolygon && l.feature?.properties?.parentPolygonId === parentId) {
                    ringsToRemove.push(l);
                }
            });
            ringsToRemove.forEach((l) => drawnItems.removeLayer(l));
            
            // Explicitly uncheck the district from the side panel checklist
            const idNum = parseInt(districtId);
            if (typeof selectedDistricts !== 'undefined' && selectedDistricts.includes(idNum)) {
                if (typeof toggleDistrict === 'function') toggleDistrict(idNum, true);
            }
            
            // Trigger edit event to regenerate rings
            if(typeof currentlySelectedPolygon.fire === 'function') currentlySelectedPolygon.fire('edit');
            map.fire(L.Draw.Event.EDITED, { layers: L.layerGroup([currentlySelectedPolygon]) });
            
            map.closePopup();
            saveDrawHistory();
            if(typeof updateBlockReport === 'function') updateBlockReport();
            alert("District subtracted successfully.");
        } else {
            alert("Subtraction resulted in an empty polygon.");
        }
    } catch (e) {
        console.error(e);
        alert("Failed to subtract district.");
    }
};

window.smoothSelectedPolygon = function () {
  if (!currentlySelectedPolygon || typeof turf === 'undefined') return;
  saveDrawHistory();
  try {
      const smoothed = turf.bezierSpline(currentlySelectedPolygon.toGeoJSON(), {resolution: 10000, sharpness: 0.85});
      const newLayer = L.geoJSON(smoothed).getLayers()[0];
      currentlySelectedPolygon.setLatLngs(newLayer.getLatLngs());
      map.closePopup();
      saveDrawHistory();
  } catch(e) {
      console.warn("Could not smooth polygon", e);
      alert("Could not smooth polygon. It might be too complex or not a standard polygon.");
  }
};

// Helper for programmatic delete without UI triggers
window.deleteTargetPolygon = function (targetLayer) {
    if(!targetLayer) return;
    const parentId = targetLayer.feature?.properties?.parentPolygonId || targetLayer.feature?.properties?.id;
    const layersToRemove = [];
    drawnItems.eachLayer((layer) => {
      if (
        layer.feature?.properties?.id === parentId ||
        layer.feature?.properties?.parentPolygonId === parentId
      ) {
        layersToRemove.push(layer);
      }
    });
    layersToRemove.forEach((l) => drawnItems.removeLayer(l));
};
// --------------------------------------------------

// Clear all polygons
window.clearAllPolygons = function () {
  if (
    confirm(
      "Are you sure you want to clear all drawn polygons? / क्या आप सभी पॉलीगॉन हटाना चाहते हैं?",
    )
  ) {
    drawnItems.clearLayers();
    currentlySelectedPolygon = null;
    // Recalculate block report
    if (typeof updateBlockReport === "function") updateBlockReport();
  }
};

// Hook into Global UI actions to auto-update the Selected Polygon
const origSelectWarningLevel = window.selectWarningLevel;
window.selectWarningLevel = function (level) {
  if (origSelectWarningLevel) origSelectWarningLevel(level);

  const colorMap = {
    yellow: "#ffeb3b",
    orange: "#ff9800",
    red: "#f44336",
    green: "#4caf50",
  };
  const newColor = colorMap[level];

  if (currentlySelectedPolygon) {
    // If polygon is custom styled (like storm path), do not let sidebar Warning Level override it!
    if (currentlySelectedPolygon.feature && currentlySelectedPolygon.feature.properties && currentlySelectedPolygon.feature.properties.isCustomStyled) {
      return;
    }
    // ── Case 1: A standard polygon IS selected — update only that one ──
    currentlySelectedPolygon.feature.properties.warningColor = newColor;
    currentlySelectedPolygon.setStyle({ fillColor: newColor });
    updatePolygonPopup(currentlySelectedPolygon);
    createWarningRings(currentlySelectedPolygon, level);
    currentlySelectedPolygon.bringToFront();
  } else {
    // ── Case 2: No polygon selected — update ALL base polygons (excluding custom styled ones) ──
    // This is the common case when user clicks Warning Level from the sidebar
    // without first clicking a polygon on the map.
    drawnItems.eachLayer((layer) => {
      if (layer.feature && !layer.feature.properties.generatedRing && !layer.feature.properties.isCustomStyled) {
        layer.feature.properties.warningColor = newColor;
        layer.setStyle({ fillColor: newColor, color: newColor });
        updatePolygonPopup(layer);
        createWarningRings(layer, level);
        layer.bringToFront();
      }
    });
  }
};

const origTogglePhenomena = window.togglePhenomena;
window.togglePhenomena = function (id) {
  if (origTogglePhenomena) origTogglePhenomena(id);
  if (currentlySelectedPolygon) {
    if (currentlySelectedPolygon.feature && currentlySelectedPolygon.feature.properties && currentlySelectedPolygon.feature.properties.isCustomStyled) {
      return;
    }
    currentlySelectedPolygon.feature.properties.phenomena = [
      ...selectedPhenomena,
    ];
    updatePolygonPopup(currentlySelectedPolygon);
  }
};

window.exportPolygonsToGeoJSON = function () {
  if (
    typeof drawnItems === "undefined" ||
    drawnItems.getLayers().length === 0
  ) {
    alert(
      "No polygons drawn on the map to export. Please draw polygons first.",
    );
    return;
  }

  // Checkbox state: default unchecked = without outer rings
  const withRings = document.getElementById("exportWithRingsToggle")?.checked || false;
  const biharPolygon = getBiharBoundaryPolygon();
  const autoClipCb = document.getElementById("autoClipToggle");
  const shouldClip = !autoClipCb || autoClipCb.checked;

  const geojson = {
    type: "FeatureCollection",
    features: [],
  };

  drawnItems.eachLayer((layer) => {
    // If withRings is false (default unchecked), skip generated buffer rings
    if (!withRings && layer.feature?.properties?.generatedRing) {
      return;
    }

    if (!layer.feature) return;

    let feat = null;
    if (layer.clippedGeoJSON && layer.clippedGeoJSON.geometry) {
      feat = JSON.parse(JSON.stringify(layer.clippedGeoJSON));
      feat.properties = Object.assign({}, layer.feature.properties || {}, feat.properties || {});
    } else {
      feat = layer.toGeoJSON();
    }

    // Strict boundary clipping verification at export time
    if (shouldClip && biharPolygon && typeof turf !== 'undefined') {
      try {
        const clipped = turf.intersect(feat, biharPolygon);
        if (clipped && clipped.geometry) {
          feat.geometry = clipped.geometry;
        }
      } catch (err) {
        console.warn("Export GeoJSON boundary clipping failed:", err);
      }
    }

    // Ensure metadata properties for Sachet / Nowcast
    feat.properties = feat.properties || {};
    if (!feat.properties.warningLevel) {
      const color = feat.properties.warningColor;
      feat.properties.warningLevel = color === '#f44336' ? 'Red' : color === '#ff9800' ? 'Orange' : 'Yellow';
    }
    feat.properties.source = "IMD Patna / SWFC Sachet Warning Tool";
    feat.properties.exportedAt = new Date().toISOString();

    geojson.features.push(feat);
  });

  if (geojson.features.length === 0) {
    alert(
      "No base polygons found to export. / एक्सपोर्ट करने के लिए कोई पॉलीगॉन नहीं है।",
    );
    return;
  }

  const dataStr =
    "data:text/json;charset=utf-8," +
    encodeURIComponent(JSON.stringify(geojson, null, 2));
  const downloadAnchorNode = document.createElement("a");
  downloadAnchorNode.setAttribute("href", dataStr);
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const timeStamp = String(now.getHours()).padStart(2, '0') + String(now.getMinutes()).padStart(2, '0') + String(now.getSeconds()).padStart(2, '0');
  const ringSuffix = withRings ? "_with_rings" : "";
  downloadAnchorNode.setAttribute(
    "download",
    `${yyyy}_${mm}_${dd}_${timeStamp}_warning_polygons${ringSuffix}.geojson`
  );
  document.body.appendChild(downloadAnchorNode);
  downloadAnchorNode.click();
  downloadAnchorNode.remove();
};

window.importPolygonsFromGeoJSON = function (event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const geojson = JSON.parse(e.target.result);

      L.geoJSON(geojson, {
        style: function (feature) {
          const props = feature.properties || {};
          const color = props.warningColor || "#ffeb3b";
          const isRing = props.generatedRing;
          const opacity = isRing ? (color === "#ffeb3b" ? 0.45 : 0.6) : 0.8;

          return {
            fillColor: color,
            color: color,
            weight: 3,
            fillOpacity: opacity,
            dashArray: null,
          };
        },
        onEachFeature: function (feature, layer) {
          layer.feature = feature;
          layer.on("click", function (ev) {
            L.DomEvent.stopPropagation(ev);
            selectPolygon(layer);
          });
          updatePolygonPopup(layer);
          drawnItems.addLayer(layer);

          // यदि इसमें पहले से कस्टम नाम/टेक्स्ट था तो उसे भी वापस दिखाएँ
          if (feature.properties.customText) {
            layer.bindTooltip(feature.properties.customText, {
              permanent: true,
              direction: "center",
              className: "map-label",
            });
          }

          // यदि रिंग्स टॉगल ऑन है, तो इम्पोर्ट किये गए पॉलीगॉन्स पर भी अपने आप रिंग्स बन जाएँगी
          const toggle = document.getElementById("enableWarningRingsToggle");
          if (toggle && toggle.checked && !feature.properties.generatedRing) {
            let level = "yellow";
            if (feature.properties.warningColor === "#ff9800") level = "orange";
            if (feature.properties.warningColor === "#f44336") level = "red";
            createWarningRings(layer, level);
          }

          // Turf.js Intersection Check: Automatically select districts covered by the imported polygon
          if (!feature.properties.generatedRing && typeof turf !== "undefined" && typeof districtLayers !== "undefined") {
            try {
              // Get standard GeoJSON feature
              const geojsonFeat = layer.toGeoJSON();
              for (const districtId in districtLayers) {
                const distLayer = districtLayers[districtId];
                if (distLayer.feature) {
                  // Check if polygon intersects with district geometry
                  const intersects = turf.booleanIntersects(
                    geojsonFeat,
                    distLayer.feature,
                  );
                  if (intersects) {
                    const idNum = parseInt(districtId);
                    if (typeof selectedDistricts !== "undefined" && !selectedDistricts.includes(idNum)) {
                      if (typeof toggleDistrict === "function") toggleDistrict(idNum, true); // true = skip individual zoom
                    }
                  }
                }
              }
            } catch (err) {
              console.warn("Intersection error during import:", err);
            }
          }
        },
      });

      // Fix: Re-bring drawn items to the front because toggleDistrict modifies district layers and can bring them above drawn items.
      drawnItems.eachLayer((l) => {
        if (typeof l.bringToFront === "function") l.bringToFront();
      });
      drawnItems.eachLayer((l) => {
        if (l.feature && (!l.feature.properties || !l.feature.properties.generatedRing)) {
          if (typeof l.bringToFront === "function") l.bringToFront();
        }
      });

      if (drawnItems.getLayers().length > 0) {
        map.fitBounds(drawnItems.getBounds(), { padding: [30, 30] });
      }
    } catch (err) {
      console.error("Error importing GeoJSON:", err);
      alert("Invalid GeoJSON file. / गलत GeoJSON फ़ाइल।");
    }
  };
  reader.readAsText(file);
  event.target.value = ""; // Reset input so the same file can be loaded again if needed
};

// ============================================================================
// ================== ADVANCED BLOCK DETECTION & REPORTING ====================
// ============================================================================

// Feature 10 & 11: Smart Field Detection
window.blockHindiMap = {
  // Legacy Aliases & Variations
  Phulwari: "फुलवारी",
  Phulwarisharif: "फुलवारी शरीफ",
  BodHgaya: "बोधगया",
  Sadar: "सदर",
  "Akorhi Gola": "अकोढ़ी गोला",
  Bhabua: "भभुआ",
  Karghar: "करगहर",

  // Missing / Extra Variations from GeoJSON Data
  Darbhanga: "दरभंगा",
  "Chanan*": "चानन",
  "Gaya Town C.D. Block": "गया नगर प्रखंड",
  "Gaya Town C.D.Block": "गया नगर प्रखंड",
  Warisaliganj: "वारिसलीगंज",
  "Kashi Chak": "काशीचक",
  Kawakol: "कौवाकोल",
  Sidhaw: "सिधाव",
  Mainatanr: "मैनाटांड़",
  Bagaha: "बगहा",
  Thakrahan: "ठकराहाँ",
  Narkatia: "नरकटिया",
  Chiraia: "चिरैया",
  "Chakia (Pipra)": "चकिया (पिपरा)",
  "Chakia(Pipra)": "चकिया (पिपरा)",
  "Pakri Dayal": "पकड़ी दयाल",
  Piprarhi: "पिपराही",
  "Tariani Chowk": "तरियानी चौक",
  Runisaidpur: "रून्नीसैदपुर",
  Charaut: "चरौत",
  Laukaha: "लौकाहा",
  Bisfi: "बिस्फी",
  Ghoghardiha: "घोघरडीहा",
  Tribeniganj: "त्रिवेणीगंज",
  Kursakatta: "कुर्साकांटा",
  Kochadhamin: "कोचाधामन",
  "Krityanand Nagar": "कृत्यानंद नगर",
  Baisi: "बैसी",
  Ghailarh: "घैलाढ़",
  Shankarpur: "शंकरपुर",
  "Satar Kataiya": "सत्तर कटैया",
  Kahara: "कहरा",
  Keotiranway: "केवटी रणवे",
  Hanumannagar: "हनुमाननगर",
  "Kusheshwar Asthan Purbi": "कुशेश्वरस्थान पूर्वी",
  "Baruraj (Motipur)": "बरूराज (मोतिपुर)",
  Bochaha: "बोचहां",
  "Dholi (Moraul)": "ढोली (मोरौल)",
  Musahri: "मुशहरी",
  Katiya: "कटेया",
  Bijaipur: "विजयीपुर",
  "Pach Deuri": "पचदेवरी",
  Phulwaria: "फुलवरिया",
  Siwan: "सिवान",
  Goriakothi: "गोरेयाकोठी",
  Daraundha: "दरौंधा",
  Ishupur: "ईशुपुर",
  Dariapur: "दरियापुर",
  "Paterhi Belsar": "पातेढ़ी बेलसर",
  "Raja Pakar": "राजापाकर",
  "Sahdai Buzurg": "सहदई बुजुर्ग",
  Samastipur: "समस्तीपुर",
  Mohiuddinagar: "मोहिउद्दीननगर",
  Bibhutpur: "विभूतिपुर",
  Khudabandpur: "खुदावंदपुर",
  Chhorahi: "छौराही",
  Colgong: "कहलगांव",
  Sonhaula: "सोनहौला",
  Dhuraiya: "धोरैया",
  Phulidumar: "फुलीडुमर",
  Bausi: "बौंसी",
  Munger: "मुंगेर",
  "Tetiha Bambor": "टेटिया बंबोर",
  Barahiya: "बरहिया",
  Chanan: "चानन",
  "Ghat Kusumbha": "घट कुसुम्भा",
  "Nagar Nausa": "नगर नौसा",
  Bihar: "बिहार (बिहारशरीफ)",
  Parbalpur: "परबलपुर",
  Giriak: "गिरियक",
  "Dinapur-Cum-Khagaul": "दानापुर-खगौल",
  "Patna Rural": "पटना ग्रामीण",
  Daniawan: "दनियावां",
  Bakhtiarpur: "बख्तियारपुर",
  Mokameh: "मोकामा",
  "Udwant Nagar": "उदवंत नगर",
  Behea: "बिहिया",
  Barhampur: "बरहमपुर",
  Konch: "कोंच",
  Khizirsarai: "खिजरसराय",
  "Neem Chak Bathani": "नीमचक बथानी",
  Muhra: "मोहड़ा",
  "Banke Bazar": "बांके बाजार",
  "Tan Kuppa": "टंकुप्पा",
  "Islamnagar Aliganj": "इस्लामनगर अलीगंज",
  Lakshmipur: "लक्ष्मीपुर",
  Ghoshi: "घोसी",

  // 1. Patna (पटना)
  "Patna Sadar": "पटना सदर",
  "Phulwari Sharif": "फुलवारी शरीफ",
  Danapur: "दानापुर",
  Bihta: "बिहटा",
  Maner: "मनेर",
  Naubatpur: "नौबतपुर",
  Bikram: "बिक्रम",
  Paliganj: "पालीगंज",
  "Dulhin Bazar": "दुल्हिन बाजार",
  Masaurhi: "मसौढ़ी",
  Punpun: "पुनपुन",
  Dhanarua: "धनरुआ",
  Fatwah: "फतुहा",
  Daniyawan: "दनियावां",
  Khusrupur: "खुसरूपुर",
  Bakhtiyarpur: "बख्तियारपुर",
  Athmalgola: "अथमलगोला",
  Mokama: "मोकामा",
  Belchhi: "बेलछी",
  Ghoswari: "घोसवरी",
  Pandarak: "पंडारक",
  Barh: "बाढ़",
  Sampatchak: "संपतचक",

  // 2. Bhojpur (भोजपुर)
  Arrah: "आरा",
  Udwantnagar: "उदवंतनगर",
  Jagdishpur: "जगदीशपुर",
  Koilwar: "कोईलवर",
  Sahar: "सहार",
  Barhara: "बड़हरा",
  Sandesh: "संदेश",
  Shahpur: "शाहपुर",
  Charpokhari: "चरपोखरी",
  Piro: "पीरो",
  Tarari: "तरारी",
  Bihiya: "बिहिया",
  Agiaon: "अगियांव",
  Garhani: "गड़हनी",

  // 3. Buxar (बक्सर)
  Buxar: "बक्सर",
  Itarhi: "इटढ़ी",
  Chausa: "चौसा",
  Rajpur: "राजपुर",
  Dumraon: "डुमरांव",
  Nawanagar: "नवानगर",
  Brahampur: "ब्रह्मपुर",
  Kesath: "केसठ",
  Chakki: "चक्की",
  Chaugain: "चौगाईं",
  Simri: "सिमरी",

  // 4. Rohtas (रोहतास)
  Sasaram: "सासाराम",
  Sheosagar: "शिवसागर",
  Chenari: "चेनारी",
  Kargahar: "करगहर",
  Kochas: "कोचस",
  Dinara: "दिनारा",
  Dawath: "दावथ",
  Suryapura: "सूर्यपुरा",
  Bikramganj: "बिक्रमगंज",
  Karakat: "काराकाट",
  Nasriganj: "नासरीगंज",
  Sanjhauli: "संझौली",
  Nokha: "नोखा",
  Akhorigola: "अकोढ़ीगोला",
  Dehri: "डेहरी",
  Tilauthu: "तिलौथू",
  Rohtas: "रोहतास",
  Nauhatta: "नौहट्टा",

  // 5. Kaimur (कैमूर)
  Bhabhua: "भभुआ",
  Ramgarh: "रामगढ़",
  Mohania: "मोहनिया",
  Durgawati: "दुर्गावती",
  Adhaura: "अधौरा",
  Bhagwanpur: "भगवानपुर",
  Chand: "चाँद",
  Chainpur: "चैनपुर",
  Kudra: "कुदरा",
  Rampur: "रामपुर",
  Nuaon: "नुआंव",

  // 6. Nalanda (नालंदा)
  Biharsharif: "बिहारशरीफ",
  Giriyak: "गिरियक",
  Rahui: "रहुई",
  Noorsarai: "नूरसराय",
  Harnaut: "हरनौत",
  Chandi: "चंडी",
  Islampur: "इस्लामपुर",
  Rajgir: "राजगीर",
  Asthawan: "अस्थावां",
  Sarmera: "सरमेरा",
  Hilsa: "हिलसा",
  Ekangarsarai: "एकंगरसराय",
  Ben: "बेन",
  Nagarnausa: "नगरनौसा",
  "Karai Parsurai": "करायपरसुराय",
  Silao: "सिलाव",
  Parwalpur: "परवलपुर",
  Katrisarai: "कतरीसराय",
  Bind: "बिंद",
  Tharthari: "थरथरी",

  // 7. Muzaffarpur (मुजफ्फरपुर)
  Mushahari: "मुशहरी",
  Kanti: "कांटी",
  Motipur: "मोतीपुर",
  Sahebganj: "साहेबगंज",
  Paroo: "पारू",
  Saraiya: "सरैया",
  Marwan: "मड़वन",
  Minapur: "मीनापुर",
  Bochahan: "बोचहाँ",
  Gaighat: "गायघाट",
  Katra: "कटरा",
  Aurai: "औराई",
  Bandra: "बंदरा",
  Sakra: "सकरा",
  Muraul: "मुरौल",
  Kurhani: "कुढ़नी",

  // 8. East Champaran (पूर्वी चम्पारण)
  Motihari: "मोतिहारी",
  Turkaulia: "तुरकौलिया",
  Harsidhi: "हरसिद्धि",
  Paharpur: "पहाड़पुर",
  Areraj: "अरेराज",
  Sangrampur: "संग्रामपुर",
  Kesaria: "केसरिया",
  Kalyanpur: "कल्याणपुर",
  Kotwa: "कोटवा",
  Piprakothi: "पिपराकोठी",
  Chakia: "चकिया",
  Madhuban: "मधुबन",
  Phenhara: "फेनहारा",
  Tetaria: "तेतरिया",
  Pakridayal: "पकड़ीदयाल",
  Patahi: "पताही",
  Dhaka: "ढाका",
  Ghorasahan: "घोड़ासहन",
  Bankatwa: "बनकटवा",
  Adapur: "आदापुर",
  Raxaul: "रक्सौल",
  Ramgarhwa: "रामगढ़वा",
  Sugauli: "सुगौली",
  Banjaria: "बंजरिया",
  Chiraiya: "चिरैया",
  Mehsi: "मेहसी",
  Chauradano: "छौड़ादानो",

  // 9. West Champaran (पश्चिमी चम्पारण)
  Bettiah: "बेतिया",
  Nautan: "नौतन",
  Bairia: "बैरिया",
  Majhaulia: "मझौलिया",
  Chanpatia: "चनपटिया",
  Sikta: "सिकटा",
  Mainatand: "मैनाटांड़",
  Narkatiaganj: "नरकटियागंज",
  Gaunaha: "गौनाहा",
  Lauriya: "लौरिया",
  "Bagaha-1": "बगहा-1",
  "Bagaha-2": "बगहा-2",
  Madhubani: "मधुबनी",
  Bhitaha: "भितहां",
  Piprasi: "पिपरासी",
  Thakraha: "ठकराहा",
  Jogapatti: "जोगापट्टी",
  Ramnagar: "रामनगर",

  // 10. Sitamarhi (सीतामढ़ी)
  Dumra: "डुमरा",
  Bathnaha: "बथनाहा",
  Parihar: "परिहार",
  Bajpatti: "बाजपट्टी",
  Pupri: "पुपरी",
  Nanpur: "नानपुर",
  Runnisaidpur: "रुन्नीसैदपुर",
  Belsand: "बेलसंड",
  Parsauni: "परसौनी",
  Bairgania: "बैरगनिया",
  Riga: "रीगा",
  Suppi: "सुप्पी",
  Majorganj: "मेजरगंज",
  Sonbarsa: "सोनबरसा",
  Choraut: "चोरौत",
  Bokhara: "बोखड़ा",
  Sursand: "सुरसंड",

  // 11. Vaishali (वैशाली)
  Hajipur: "हाजीपुर",
  Bidupur: "बिदुपुर",
  Rajapakar: "राजापाकर",
  Mahnar: "महनार",
  "Sahdei Buzurg": "सहदेई बुजुर्ग",
  Desri: "देसरी",
  Patepur: "पातेपुर",
  Mahua: "महुआ",
  "Chehra Kalan": "चेहराकलां",
  Vaishali: "वैशाली",
  "Patedhi Belsar": "पटेढ़ी बेलसर",
  Lalganj: "लालगंज",
  Goraul: "गोरौल",
  Jandaha: "जंदाहा",
  Raghopur: "राघोपुर",

  // 12. Sheohar (शिवहर)
  Sheohar: "शिवहर",
  Tariyani: "तरीयानी",
  Piprahi: "पिपराही",
  "Dumri Katsari": "डूमरी कटसरी",
  Purnahiya: "पुरनहिया",

  // 13. Gaya (गया)
  "Gaya Sadar": "गया सदर",
  "Bodh Gaya": "बोधगया",
  Tankuppa: "टनकुप्पा",
  Manpur: "मानपुर",
  Belaganj: "बेलागंज",
  Wazirganj: "वजीरगंज",
  Khizarsarai: "खिजरसराय",
  Atri: "अतरी",
  "Neemchak Bathani": "नीमचक बथानी",
  Mohra: "मोहरा",
  Fatehpur: "फतेहपुर",
  Amas: "आमस",
  Sherghati: "शेरघाती",
  Dobhi: "डोभी",
  Imamganj: "इमामगंज",
  Dumaria: "डुमरिया",
  Bankebazar: "बांकेबाजार",
  Gurua: "गुरुआ",
  Guraru: "गुरारू",
  Paraiya: "परैया",
  Koch: "कोच",
  Tikari: "टिकारी",
  Barachatti: "बाराचट्टी",
  Mohanpur: "मोहनपुर",

  // 14. Jehanabad (जहानाबाद)
  Jehanabad: "जहानाबाद",
  Makhdumpur: "मखदुमपुर",
  Kako: "काको",
  Ghosi: "घोसी",
  Modanganj: "मोदनगंज",
  Hulasganj: "हुलासगंज",
  "Ratni Faridpur": "रतनी फरीदपुर",

  // 15. Arwal (अरवल)
  Arwal: "अरवल",
  Kaler: "कलेर",
  Karpi: "करपी",
  Kurtha: "कुर्ता",
  "Sonbhadra Banshi Suryapur": "सोनभद्र वंशी सूर्यपुर",

  // 16. Nawada (नवादा)
  Nawada: "नवादा",
  Rajauli: "रजौली",
  Akbarpur: "अकबरपुर",
  Gobindpur: "गोविंदपुर",
  Warisliganj: "वारिसलीगंज",
  Kashichak: "काशीचक",
  Pakribarawan: "पकरीबरावां",
  Kauakol: "कौआकोल",
  Roh: "रोह",
  Hisua: "हिसुआ",
  Narhat: "नरहट",
  Meskaur: "मेसकौर",
  Sirdala: "सिरदला",
  Nardiganj: "नारदीगंज",

  // 17. Aurangabad (औरंगाबाद)
  Aurangabad: "औरंगाबाद",
  Barun: "बारुण",
  Nabinagar: "नबीनगर",
  Kutumba: "कुटुंबा",
  Madanpur: "मदनपुर",
  Deo: "देव",
  Rafiganj: "रफीगंज",
  Obra: "ओबरा",
  Daudnagar: "दाउदनगर",
  Goh: "गोह",
  Haspura: "हसपुरा",

  // 18. Saran (सारण)
  Chapra: "छपरा",
  Revelganj: "रिविलगंज",
  Manjhi: "मांझी",
  Ekma: "एकमा",
  Baniapur: "बनियापुर",
  Jalalpur: "जलालपुर",
  Garkha: "गड़खा",
  Dighwara: "दिघवारा",
  Sonepur: "सोनपुर",
  Dariyapur: "दरियापुर",
  Parsa: "परसा",
  Marhaura: "मढ़ौरा",
  Mashrakh: "मशरक",
  Isuapur: "इसुआपुर",
  Taraiya: "तरैया",
  Panapur: "पानापुर",
  Nagra: "नगरा",
  Lahladpur: "लहलादपुर",
  Amnour: "अमनौर",
  Maker: "मकेर",

  // 19. Siwan (सिवान)
  "Siwan Sadar": "सिवान सदर",
  Mairwa: "मैरवा",
  Darauli: "दरौली",
  Guthani: "गुठनी",
  Hussainganj: "हुसैनगंज",
  Andar: "आंदर",
  Raghunathpur: "रघुनाथपुर",
  Siswan: "सिसवन",
  "Lakri Nabiganj": "लकड़ी नबीगंज",
  Maharajganj: "महाराजगंज",
  Pachrukhi: "पचरुखी",
  Basantpur: "बसंतपुर",
  "Bhagwanpur Hat": "भगवानपुर हाट",
  Goreyakothi: "गोरेयाकोठी",
  Barharia: "बड़हरिया",
  Ziradei: "जीरादेई",
  Hasanpura: "हसनपुरा",
  Daraunda: "दरौंदा",

  // 20. Gopalganj (गोपालगंज)
  Gopalganj: "गोपालगंज",
  Thawe: "थावे",
  Kuchaikote: "कुचायकोट",
  Barauli: "बरौली",
  Sidhwalia: "सिधवलिया",
  Baikunthpur: "बैकुंठपुर",
  Manjha: "मांझा",
  Kateya: "कटेया",
  Panchdeori: "पंचदेवरी",
  Phulwariya: "फुलवरिया",
  Uchkagaon: "उचकागांव",
  Hathua: "हथुआ",
  Vijaypur: "विजयपुर",
  Bhorey: "भोरे",

  // 21. Darbhanga (दरभंगा)
  "Darbhanga Sadar": "दरभंगा सदर",
  Jale: "जाले",
  Singhwara: "सिंहवाड़ा",
  Keoti: "केवटी",
  Baheri: "बहेड़ी",
  Bahadurpur: "बहादुरपुर",
  "Hanuman Nagar": "हनुमाननगर",
  Hayaghat: "हायाघाट",
  Benipur: "बेनीपुर",
  Alinagar: "अलीनगर",
  Manigachhi: "मनीगाछी",
  Tardih: "तारडीह",
  Kiratpur: "किरतपुर",
  "Gora Bauram": "गौड़ाबौराम",
  Ghanshyampur: "घनश्यामपुर",
  Biraul: "बिरौल",
  "Kusheshwar Asthan": "कुशेश्वरस्थान",
  "Kusheshwar Asthan East": "कुशेश्वरस्थान पूर्वी",

  // 22. Madhubani (मधुबनी)
  Rahika: "रहिका",
  Pandaul: "पंडौल",
  Jhanjharpur: "झंझारपुर",
  Babubarhi: "बाबूबरही",
  Lakhnaur: "लखनौर",
  Madhepur: "मधेपुर",
  Andhratharhi: "अंधराठाढ़ी",
  Khutauna: "खुटौना",
  Laukahi: "लौकही",
  Jainagar: "जयनगर",
  Ladania: "लदनिया",
  Basopatti: "बासोपट्टी",
  Benipatti: "बेनीपट्टी",
  Bisphee: "बिस्फी",
  Harlakhi: "हरलाखी",
  Madhwapur: "मदवापुर",
  Kaluahi: "कलुआही",
  Khajauli: "खजौली",
  Rajnagar: "राजनगर",
  Phulparas: "फुलपरास",

  // 23. Samastipur (समस्तीपुर)
  "Samastipur Sadar": "समस्तीपुर सदर",
  Kalyanpur: "कल्याणपुर",
  Warisnagar: "वारिसनगर",
  Khanpur: "खानपुर",
  "Shivaji Nagar": "शिवाजीनगर",
  Sarairanjan: "सरायरंजन",
  Morwa: "मोरवा",
  Patori: "पटोरी",
  "Vidyapati Nagar": "विद्यापतिनगर",
  Dalsinghsarai: "दलसिंहसराय",
  Ujiarpur: "उजियारपुर",
  Bibhutipur: "विभूतिपुर",
  Rosera: "रोसड़ा",
  Hasanpur: "हसनपुर",
  Bithan: "बिथान",
  Singhia: "सिंघिया",
  Pusa: "पूसा",
  Tajpur: "ताजपुर",

  // 24. Purnia (पूर्णिया)
  "Purnia East": "पूर्णिया पूर्व",
  Kasba: "कसबा",
  Jalalgarh: "जलालगढ़",
  Srinagar: "श्रीनगर",
  Kenagar: "केनगर",
  Banmankhi: "बनमनखी",
  Dhamdaha: "धमदाहा",
  "Barhara Kothi": "बड़हरा कोठी",
  Bhawanipur: "भवानीपुर",
  Rupauli: "रूपौली",
  "B. Kothi": "बीकोठी",
  Dagarua: "डगरुआ",
  Baisa: "बैसा",
  Amour: "अमौर",

  // 25. Katihar (कटिहार)
  Katihar: "कटिहार",
  Korha: "कोढ़ा",
  Falka: "फलका",
  Sameli: "समेली",
  Kursela: "कुर्सेला",
  Barari: "बरारी",
  Mansahi: "मनसाही",
  Pranpur: "प्राणपुर",
  Dandkhora: "डंडखोरा",
  Hasanganj: "हसनगंज",
  Kadwa: "कदवा",
  Balrampur: "बलरामपुर",
  Barsoi: "बारसोई",
  Azamnagar: "आजमनगर",
  Manihari: "मनिहारी",
  Amdabad: "अमदाबाद",

  // 26. Araria (अररिया)
  Araria: "अररिया",
  Jokihat: "जोकीहाट",
  Kursakanta: "कुर्साकांटा",
  Raniganj: "रानीगंज",
  Bhargama: "भरगामा",
  Narpatganj: "नरपतगंज",
  Forbesganj: "फारबिसगंज",
  Palasi: "पलासी",
  Sikti: "सिकटी",

  // 27. Kishanganj (किशनगंज)
  Kishanganj: "किशनगंज",
  Pothia: "पोठिया",
  Kochadhaman: "कोचाधामन",
  Thakurganj: "ठाकुरगंज",
  Bahadurganj: "बहादुरगंज",
  Dighalbank: "दिघलबैंक",
  Terhagachh: "टेढ़ागाछ",

  // 28. Munger (मुंगेर)
  "Munger Sadar": "मुंगेर सदर",
  Jamalpur: "जमालपुर",
  Bariarpur: "बरियारपुर",
  Dharhara: "धरहरा",
  Kharagpur: "खड़गपुर",
  Asarganj: "असरगंज",
  Tarapur: "तारापुर",
  Tetiabamber: "टेटिया बम्बर",
  Sangrampur: "संग्रामपुर",

  // 29. Lakhisarai (लखीसराय)
  Lakhisarai: "लखीसराय",
  Surajgarha: "सूर्यगढ़ा",
  Barhiya: "बड़हिया",
  Halsi: "हलसी",
  "Ramgarh Chowk": "रामगढ़ चौक",
  Pipariya: "पिपरिया",
  Chanan: "चानन",

  // 30. Sheikhpura (शेखपुरा)
  Sheikhpura: "शेखपुरा",
  Barbigha: "बरबीघा",
  Ariari: "अरियरी",
  Chewara: "चेवाड़ा",
  Ghatkusumbha: "घाटकुसुम्भा",
  "Shekhopur Sarai": "शेखोपुर सराय",

  // 31. Jamui (जमुई)
  Jamui: "जमुई",
  Khaira: "खैरा",
  Sono: "सोनो",
  Jhajha: "झाझा",
  Gidhaur: "गिद्धौर",
  Laxmipur: "लक्ष्मीपुर",
  Barhat: "बरहट",
  Sikandra: "सिकंदरा",
  Aliganj: "अलीगंज",
  Chakai: "चकाई",

  // 32. Khagaria (खगड़िया)
  Khagaria: "खगड़िया",
  Alauli: "अलौली",
  Mansi: "मानसी",
  Chautham: "चौथम",
  Gogri: "गोगरी",
  Beldaur: "बेलदौर",
  Parbatta: "परबत्ता",

  // 33. Begusarai (बेगूसराय)
  Begusarai: "बेगूसराय",
  Barauni: "बरौनी",
  Teghra: "तेघड़ा",
  Bachhwara: "बछवाड़ा",
  Mansurchak: "मंसूरचक",
  "Cheria Bariarpur": "चेरिया बरियारपुर",
  Khodawandpur: "खोदावंदपुर",
  Bakhri: "बखरी",
  Garhpura: "गढ़पुरा",
  Naokothi: "नावकोठी",
  Birpur: "वीरपुर",
  Matihani: "मटीहानी",
  "Shamho Akha Kurha": "शाम्हो अकहा कुरहा",
  "Sahebpur Kamal": "साहेबपुर कमाल",
  Balia: "बलिया",
  Dandari: "डंडारी",
  Chaurahi: "छोराही",

  // 34. Saharsa (सहरसा)
  "Saharsa Sadar": "सहरसा सदर",
  Kahra: "कहरा",
  "Saur Bazar": "सौर बाजार",
  Patarghat: "पतरघट",
  "Simri Bakhtiarpur": "सिमरी बख्तियारपुर",
  Salkhua: "सलखुआ",
  "Banma Itahri": "बनमा ईटहरी",
  Sonbarsa: "सोनवर्षा",
  Nauhatta: "नवहट्टा",
  Mahishi: "महिषी",

  // 35. Madhepura (मधेपुरा)
  Madhepura: "मधेपुरा",
  Gamharia: "गम्हरिया",
  Singheshwar: "सिंहेश्वर",
  Kumarkhand: "कुमारखंड",
  Murliganj: "मुरलीगंज",
  Bihariganj: "बिहारीगंज",
  Udakishunganj: "उदाकिशुनगंज",
  Alamnagar: "आलमनगर",
  Chausa: "चौसा",
  Puraini: "पुरैनी",
  Gwalpara: "ग्वालपाड़ा",

  // 36. Supaul (सुपौल)
  Supaul: "सुपौल",
  Kishanpur: "किसनपुर",
  "Saraigarh Bhaptiyahi": "सरायगढ़ भपटियाही",
  Nirmali: "निर्मली",
  Marauna: "मरौना",
  Basantpur: "बसंतपुर",
  Raghopur: "राघोपुर",
  Pipra: "पिपरा",
  Triveniganj: "त्रिवेणीगंज",
  Chhatapur: "छातापुर",
  Pratapganj: "प्रतापगंज",

  // 37. Bhagalpur (भागलपुर)
  Jagdishpur: "जगदीशपुर",
  Nathnagar: "नाथनगर",
  Sabour: "सबौर",
  Sultanganj: "सुल्तानगंज",
  Shahkund: "शाहकुंड",
  Goradih: "गोराडीह",
  Kahalgaon: "कहलगांव",
  Sanhaula: "सन्हौला",
  Pirpainti: "पीरपैंती",
  Naugachhia: "नवगछिया",
  Ismailpur: "इस्माइलपुर",
  "Rangra Chowk": "रंगरा चौक",
  Gopalpur: "गोपालपुर",
  Kharik: "खरीक",
  Bihpur: "बिहपुर",
  Narayanpur: "नारायणपुर",

  // 38. Banka (बांका)
  Banka: "बांका",
  Amarpur: "अमरपुर",
  Rajaun: "रजौन",
  Barahat: "बाराहाट",
  Dhoraiya: "धोरैया",
  Shambhuganj: "शंभुगंज",
  Belhar: "बेलहर",
  Fullidumar: "फुलीडूमर",
  Katoria: "कटोरिया",
  Chandan: "चांदन",
  Bansi: "बौंसी",
};

window.blockTableLanguage = "hi"; // डिफ़ॉल्ट भाषा को हिंदी (Hindi) सेट किया गया है

window.toggleBlockTableLang = function () {
  window.blockTableLanguage = window.blockTableLanguage === "hi" ? "en" : "hi";
  // Re-calculate and render with new language instantly
  if (typeof updateBlockReport === "function") updateBlockReport();
};

window.getBlockName = function (props) {
  let engName =
    props.sdtname ||
    props.subdistrict ||
    props.block ||
    props.name ||
    props.SDTNAME ||
    props.SUBDISTRICT ||
    props.BLOCK ||
    "Unknown Block";

  engName = engName.trim();

  // Default to English if language is not set to Hindi
  if (window.blockTableLanguage !== "hi") return engName;

  // Check if GeoJSON already has a Hindi property
  let hindiName =
    props.sdtname_hi ||
    props.sdtname_hn ||
    props.sdtname_hindi ||
    props.hindi ||
    props.HINDI;
  if (hindiName) return hindiName;

  // Try exact match in dictionary
  if (window.blockHindiMap[engName]) return window.blockHindiMap[engName];

  // Try case-insensitive match in dictionary
  const lowerEngName = engName.toLowerCase();
  for (const key in window.blockHindiMap) {
    if (key.toLowerCase() === lowerEngName) {
      return window.blockHindiMap[key];
    }
  }

  // Return English name if translation not found
  return engName;
};

window.getDistrictName = function (props) {
  let dName =
    props.district ||
    props.dtname ||
    props.district_name ||
    props.dist ||
    props.DISTRICT ||
    props.DTNAME ||
    "Unknown District";

  // Sanitize district name to match districtsData mapping
  const nameMapping = {
    Purnia: "PURNEA",
    Munger: "MONGHYR",
    "Kaimur (Bhabua)": "BHABUA",
    Kaimur: "BHABUA",
    Jehanabad: "JAHANABAD",
    "Purba Champaran": "EAST CHAMPARAN",
    "Pashchim Champaran": "WEST CHAMPARAN",
    "East Champaran": "EAST CHAMPARAN",
    "West Champaran": "WEST CHAMPARAN",
    East_Champaran: "EAST CHAMPARAN",
    West_Champaran: "WEST CHAMPARAN",
  };

  let cleanName = dName;
  if (nameMapping[dName]) cleanName = nameMapping[dName];

  // Default to English if language is not set to Hindi
  if (window.blockTableLanguage !== "hi") return cleanName;

  // Fetch Hindi name from global districtsData (defined in districts.js)
  if (typeof districtsData !== "undefined") {
    const dist = districtsData.find(
      (d) => d.name.toLowerCase() === cleanName.trim().toLowerCase(),
    );
    if (dist && dist.hindi) return dist.hindi;
  }

  return dName; // Fallback to English if not found
};

// Feature 6 & 2: Intersection Engine
window.updateBlockReport = async function () {
  // If we have restored/recreated blocks text from database, show it directly without loading GeoJSON
  if (window.recreatedBlocksCovered) {
    const panel = document.getElementById("blockReportPanel");
    if (panel) {
      panel.innerHTML = `
        <div style="background: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); width: 100%; border: 2px solid #667eea; margin-top: 15px;">
            <h3 style="color: #1e3c72; margin: 0 0 12px 0; font-size: 16px; display: flex; align-items: center; gap: 8px; border-bottom: 2px solid #eee; padding-bottom: 8px;">
                <i class="fas fa-map-marked-alt"></i> प्रभावित क्षेत्र (रिकॉर्ड से बहाल) / Restored Blocks Report
            </h3>
            <div style="font-size: 14px; line-height: 1.6; color: #2c3e50; font-weight: 500;">
                ${window.recreatedBlocksCovered}
            </div>
            <div style="font-size: 11px; color: #7f8c8d; margin-top: 10px; border-top: 1px dashed #ddd; padding-top: 5px;">
                * Restored directly from record database.
            </div>
        </div>
      `;
      panel.style.display = "block";
    }
    return;
  }

  // Ensure subdistricts layer is loaded
  if (typeof geoJsonLayers === "undefined") {
    clearNowcastReport();
    return;
  }

  let subDistLayerGroup = geoJsonLayers["subdistricts"];

  // Background silent load if layer was disabled by default
  if (!subDistLayerGroup) {
    if (typeof loadGeoJsonLayer === "function") {
      subDistLayerGroup = await loadGeoJsonLayer("subdistricts");
    }
    if (!subDistLayerGroup) {
      clearNowcastReport();
      return;
    }
  }

  const drawnFeatures = [];
  let totalEstPop = 0;
  let totalAreaSqKm = 0;

  drawnItems.eachLayer((layer) => {
    // Only use the base polygon, ignore auto-generated buffer rings for exact detection
    if (
      layer.feature &&
      !layer.feature.properties.generatedRing &&
      typeof layer.toGeoJSON === "function"
    ) {
      drawnFeatures.push(layer.toGeoJSON());
      if (layer.feature.properties.estPop) totalEstPop += layer.feature.properties.estPop;
      if (layer.feature.properties.areaSqKm) totalAreaSqKm += layer.feature.properties.areaSqKm;
    }
  });

  if (
    drawnFeatures.length === 0 &&
    (typeof selectedDistricts === "undefined" || selectedDistricts.length === 0)
  ) {
    clearNowcastReport(
      "No District or Polygon selected. (कोई जिला या पॉलीगॉन चयनित नहीं)",
    );
    return;
  }

  const intersectedBlocks = [];
  const addedBlockIds = new Set(); // Prevent duplicates if multiple polygons overlap the same block
  const totalBlocksPerDistrict = {}; // ज़िले के कुल प्रखंडों को ट्रैक करने के लिए

  // Iterate over Sub-District GeoJSON features
  subDistLayerGroup.eachLayer((sdLayer) => {
    if (!sdLayer.feature) return;
    let intersects = false;

    const props = sdLayer.feature.properties;
    const distName = getDistrictName(props);
    const blockName = getBlockName(props);

    // पूरे ज़िले के प्रखंडों की कुल संख्या की गणना (Calculate total blocks per district)
    if (!totalBlocksPerDistrict[distName]) {
      totalBlocksPerDistrict[distName] = new Set();
    }
    if (blockName && blockName !== "Unknown Block") {
      totalBlocksPerDistrict[distName].add(blockName);
    }

    let dName =
      props.district ||
      props.dtname ||
      props.district_name ||
      props.dist ||
      props.DISTRICT ||
      props.DTNAME ||
      "Unknown District";

    const nameMapping = {
      Purnia: "PURNEA",
      Munger: "MONGHYR",
      "Kaimur (Bhabua)": "BHABUA",
      Kaimur: "BHABUA",
      Jehanabad: "JAHANABAD",
      "Purba Champaran": "EAST CHAMPARAN",
      "Pashchim Champaran": "WEST CHAMPARAN",
      "East Champaran": "EAST CHAMPARAN",
      "West Champaran": "WEST CHAMPARAN",
      East_Champaran: "EAST CHAMPARAN",
      West_Champaran: "WEST CHAMPARAN",
    };
    if (nameMapping[dName]) dName = nameMapping[dName];

    if (drawnFeatures.length > 0) {
      // 1. Polygon Mode: Strict Intersection
      for (const drawn of drawnFeatures) {
        try {
          if (turf.booleanIntersects(drawn, sdLayer.feature)) {
            intersects = true;
            break;
          }
        } catch (e) {
          console.warn("Turf.js Intersection error (skipping bad geometry):", e);
        }
      }
    } else if (
      typeof selectedDistricts !== "undefined" &&
      selectedDistricts.length > 0
    ) {
      // 2. District Mode: Show all blocks in selected districts
      if (typeof districtsData !== "undefined") {
        const distObj = districtsData.find(
          (d) => d.name.toLowerCase() === dName.trim().toLowerCase(),
        );
        if (
          distObj &&
          selectedDistricts.some((id) => String(id) === String(distObj.id))
        ) {
          intersects = true;
        }
      }
    }

    if (intersects) {
      // Strictly enforce that the district MUST be in selectedDistricts to be included in the report
      if (typeof districtsData !== "undefined" && typeof selectedDistricts !== "undefined") {
         const distObj = districtsData.find(d => d.name.toLowerCase() === dName.trim().toLowerCase());
         if (!distObj || !selectedDistricts.some((id) => String(id) === String(distObj.id))) {
             intersects = false;
         }
      }
    }

    if (intersects) {
      const uniqueId = distName + "_" + blockName; // Composite key

      if (!addedBlockIds.has(uniqueId)) {
        addedBlockIds.add(uniqueId);
        intersectedBlocks.push({
          district: distName,
          block: blockName,
          props: props,
        });
      }
    }
  });

  if (intersectedBlocks.length > 0) {
    const grouped = groupByDistrict(intersectedBlocks);

    const totalBlocksCount = {};
    for (const d in totalBlocksPerDistrict) {
      totalBlocksCount[d] = totalBlocksPerDistrict[d].size;
    }

    renderNowcastTable(grouped, totalBlocksCount, { totalEstPop, totalAreaSqKm });
  } else {
    clearNowcastReport("No Sub-District selected. (कोई प्रखंड चयनित नहीं)");
  }
};

window.groupByDistrict = function (blocks) {
  const grouped = {};
  blocks.forEach((b) => {
    if (!grouped[b.district]) grouped[b.district] = [];
    grouped[b.district].push(b.block);
  });
  return grouped;
};

// Toggle function to hide/show block table
window.toggleBlockReportTable = function (isVisible) {
  window.isBlockTableVisible = isVisible;
  const cont = document.getElementById("blockTableContainer");
  if (cont) {
    cont.style.display = isVisible ? "block" : "none";
  }
};

window.renderNowcastTable = function (groupedData, totalBlocksCount = {}, impactStats = {}) {
  const panel = document.getElementById("blockReportPanel");
  if (!panel) return;

  let totalDistricts = Object.keys(groupedData).length;
  let totalBlocks = 0;

  // पहले कुल प्रखंडों की संख्या निकाल लें ताकि हेडिंग में दिखाया जा सके
  for (const blocks of Object.values(groupedData)) {
    totalBlocks += blocks.length;
  }

  let isChecked = window.isBlockTableVisible !== false ? "checked" : "";
  let displayStyle = window.isBlockTableVisible !== false ? "block" : "none";

  let isHi = window.blockTableLanguage === "hi";
  let titleText = isHi
    ? "प्रभावित क्षेत्र (जिला एवं प्रखंडवार विवरण)"
    : "Affected Areas (District & Block-wise)";
  let langBtnText = isHi
    ? "View in English"
    : "हिंदी में देखें (View in Hindi)";
  let totalDistText = isHi ? "कुल जिले प्रभावित" : "Total Districts Affected";
  let totalBlockText = isHi ? "कुल प्रखंड प्रभावित" : "Total Blocks Affected";

  let estImpactText = "";
  if (impactStats && impactStats.totalEstPop !== undefined) {
    const popFormat = impactStats.totalEstPop.toLocaleString();
    const areaFormat = (impactStats.totalAreaSqKm || 0).toFixed(1);
    estImpactText = isHi 
      ? `अनुमानित प्रभाव: ~${popFormat} लोग (${areaFormat} किमी&sup2;)` 
      : `Est. Impact: ~${popFormat} people (${areaFormat} km&sup2;)`;
  }

  let thSr = isHi ? "क्रम संख्या" : "Sr. No.";
  let thDist = isHi ? "जिला" : "District";
  let thBlock = isHi ? "चयनित प्रखंड" : "Selected Blocks";
  let thTotal = isHi ? "कुल प्रखंड" : "Total Blocks (Affected / Total)";

  // Sorting State Initialization
  if (!window.blockTableSort) {
    window.blockTableSort = { col: "district", dir: "asc" };
  }
  const sort = window.blockTableSort;
  const getSortIcon = (colName) => {
    if (sort.col !== colName)
      return '<i class="fas fa-sort" style="color:#aaa; margin-left:5px; font-size:12px;"></i>';
    return sort.dir === "asc"
      ? '<i class="fas fa-sort-up" style="margin-left:5px; font-size:12px;"></i>'
      : '<i class="fas fa-sort-down" style="margin-left:5px; font-size:12px;"></i>';
  };

  let tableHtml = `
    <div style="background: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); width: 100%; border: 2px solid #667eea;">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; margin-bottom: 5px; border-bottom: 2px solid #eee; padding-bottom: 10px; gap: 10px;">
            <h3 style="color: #d32f2f; margin: 0; font-size: 30px; display: flex; align-items: center; flex-wrap: wrap; gap: 10px;">
                <i class="fas fa-map-marked-alt"></i> ${titleText}
                ${(estImpactText && window.showEstImpact) ? `
                <span id="estImpactSpan" style="font-size: 16px; color: #2c3e50; font-weight: bold; background: #fdf2f2; border-left: 4px solid #d32f2f; padding: 4px 8px; border-radius: 4px; display: inline-flex; align-items: center;">
                    <i class="fas fa-users" style="color: #d32f2f; margin-right: 5px;"></i> ${estImpactText}
                </span>
                ` : ''}
                <button onclick="toggleBlockTableLang()" data-html2canvas-ignore="true" style="background: #17a2b8; color: white; border: none; border-radius: 4px; padding: 3px 8px; font-size: 14px; cursor: pointer; display: flex; align-items: center; gap: 4px;"><i class="fas fa-language"></i> ${langBtnText}</button>
                <input type="checkbox" onchange="toggleBlockReportTable(this.checked)" ${isChecked} data-html2canvas-ignore="true" style="transform: scale(1.3); margin: 0; cursor: pointer; accent-color: #d32f2f;" title="Toggle Table Visibility">
            </h3>
            <div style="display: flex; gap: 15px; align-items: center; flex-wrap: wrap;">
                <span style="font-size: 16px; font-weight: bold; background: #e8f0fe; padding: 5px 12px; border-radius: 6px; color: #1e3c72; border: 1px solid #b6d4fe;">
                    ${totalDistText}: ${totalDistricts} &nbsp;|&nbsp; ${totalBlockText}: ${totalBlocks}
                </span>
            </div>
        </div>
        <div id="blockTableContainer" style="overflow-x: auto; display: ${displayStyle};">
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px; text-align: left; font-size: 22px;">
                <thead>
                    <tr style="background: #f8f9fa; border-bottom: 2px solid #667eea;">
                        <th style="padding: 10px; border: 1px solid #dee2e6; cursor: pointer; white-space: nowrap; text-align: center;" onclick="handleTableSort('sr')" title="${isHi ? 'क्रम संख्या अनुसार सॉर्ट करें' : 'Sort by Sr. No.'}">${thSr} ${getSortIcon("sr")}</th>
                        <th style="padding: 10px; border: 1px solid #dee2e6; cursor: pointer; white-space: nowrap;" onclick="handleTableSort('district')" title="${isHi ? 'ज़िला अनुसार सॉर्ट करें' : 'Sort by District'}">${thDist} ${getSortIcon("district")}</th>
                        <th style="padding: 10px; border: 1px solid #dee2e6; cursor: pointer;" onclick="handleTableSort('blocks')" title="${isHi ? 'प्रखंड अनुसार सॉर्ट करें' : 'Sort by Blocks'}">${thBlock} ${getSortIcon("blocks")}</th>
                        <th style="padding: 10px; border: 1px solid #dee2e6; text-align: center; cursor: pointer; white-space: nowrap;" onclick="handleTableSort('total')" title="${isHi ? 'कुल प्रखंड अनुसार सॉर्ट करें' : 'Sort by Total Blocks'}">${thTotal} ${getSortIcon("total")}</th>
                    </tr>
                </thead>
                <tbody>
    `;

  let srNo = 1;

  // टेबल डेटा को Array में बदलें ताकि उसे सॉर्ट किया जा सके
  let rows = Object.keys(groupedData).map((dist, idx) => ({
    originalIndex: idx + 1,
    district: dist,
    blocks: groupedData[dist].sort((a, b) =>
      a.localeCompare(b, isHi ? "hi" : "en"),
    ),
    affectedCount: groupedData[dist].length,
    totalInDist: totalBlocksCount[dist] || groupedData[dist].length,
  }));

  // चुने गए कॉलम के आधार पर डेटा सॉर्ट करें
  rows.sort((a, b) => {
    let comparison = 0;
    if (sort.col === "sr") {
      comparison = a.originalIndex - b.originalIndex;
    } else if (sort.col === "district") {
      comparison = a.district.localeCompare(b.district, isHi ? "hi" : "en");
    } else if (sort.col === "blocks") {
      comparison = a.affectedCount - b.affectedCount;
      if (comparison === 0) {
        comparison = a.blocks.join(", ").localeCompare(b.blocks.join(", "), isHi ? "hi" : "en");
      }
    } else if (sort.col === "total") {
      comparison = a.affectedCount - b.affectedCount;
      if (comparison === 0) comparison = a.totalInDist - b.totalInDist;
    }
    return sort.dir === "asc" ? comparison : -comparison;
  });

  for (const row of rows) {
    const blocksStr = row.blocks.join(", ");
    tableHtml += `
            <tr style="background: ${srNo % 2 === 0 ? "#f8f9fa" : "#ffffff"};">
                <td style="padding: 10px; border: 1px solid #dee2e6; text-align: center;">${srNo}</td>
                <td style="padding: 10px; border: 1px solid #dee2e6; font-weight: bold; color: #2c3e50;">${row.district}</td>
                <td style="padding: 10px; border: 1px solid #dee2e6; line-height: 1.6;">${blocksStr}</td>
                <td style="padding: 10px; border: 1px solid #dee2e6; text-align: center; font-weight: bold; color: #d32f2f; white-space: nowrap;">${row.affectedCount} / ${row.totalInDist}</td>
            </tr>
        `;
    srNo++;
  }

  tableHtml += `
                </tbody>
            </table>
        </div>
    </div>
    `;

  panel.innerHTML = tableHtml;
  panel.style.display = "block";
  window.currentBlockReportData = {
    groupedData,
    totalBlocksCount,
    totalDistricts,
    totalBlocks,
  };
  if (typeof window.updateSelectionSummary === "function") {
    window.updateSelectionSummary();
  }
};

// क्लिक करने पर टेबल सॉर्ट करने का फंक्शन
window.handleTableSort = function (colName) {
  if (!window.blockTableSort)
    window.blockTableSort = { col: "district", dir: "asc" };

  if (window.blockTableSort.col === colName) {
    window.blockTableSort.dir =
      window.blockTableSort.dir === "asc" ? "desc" : "asc";
  } else {
    window.blockTableSort.col = colName;
    window.blockTableSort.dir = "asc";
  }

  if (
    window.currentBlockReportData &&
    window.currentBlockReportData.groupedData
  ) {
    renderNowcastTable(
      window.currentBlockReportData.groupedData,
      window.currentBlockReportData.totalBlocksCount || {},
    );
  }
};

window.clearNowcastReport = function (msg = "") {
  const panel = document.getElementById("blockReportPanel");
  if (panel) {
    if (msg) {
      panel.innerHTML = `<div style="background: #f8d7da; color: #721c24; padding: 15px; border-radius: 8px; border: 1px solid #f5c6cb; font-weight: bold;"><i class="fas fa-exclamation-circle"></i> ${msg}</div>`;
      panel.style.display = "block";
    } else {
      let isChecked = window.isBlockTableVisible !== false ? "checked" : "";
      let displayStyle =
        window.isBlockTableVisible !== false ? "block" : "none";

      let isHi = window.blockTableLanguage === "hi";
      let titleText = isHi
        ? "प्रभावित क्षेत्र (जिला एवं प्रखंडवार विवरण)"
        : "Affected Areas (District & Block-wise)";
      let langBtnText = isHi ? "View in English" : "हिंदी में देखें";
      let totalDistText = isHi
        ? "कुल जिले प्रभावित"
        : "Total Districts Affected";
      let totalBlockText = isHi
        ? "कुल प्रखंड प्रभावित"
        : "Total Blocks Affected";
      let thSr = isHi ? "क्रम संख्या" : "Sr. No.";
      let thDist = isHi ? "जिला" : "District";
      let thBlock = isHi ? "चयनित प्रखंड" : "Selected Blocks";
      let thTotal = isHi ? "कुल प्रखंड" : "Total Blocks (Affected / Total)";
      let noBlockText = isHi ? "कोई प्रखंड चयनित नहीं" : "No Block Selected";

      // Default empty table structure instead of hiding
      panel.innerHTML = `
        <div style="background: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); width: 100%; border: 2px solid #667eea;">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; margin-bottom: 15px; border-bottom: 2px solid #eee; padding-bottom: 10px; gap: 10px;">
                <h3 style="color: #d32f2f; margin: 0; font-size: 22px; display: flex; align-items: center; flex-wrap: wrap; gap: 10px;">
                    <i class="fas fa-map-marked-alt"></i> ${titleText}
                    <button onclick="toggleBlockTableLang()" data-html2canvas-ignore="true" style="background: #17a2b8; color: white; border: none; border-radius: 4px; padding: 3px 8px; font-size: 12px; cursor: pointer; display: flex; align-items: center; gap: 4px;"><i class="fas fa-language"></i> ${langBtnText}</button>
                    <input type="checkbox" onchange="toggleBlockReportTable(this.checked)" ${isChecked} data-html2canvas-ignore="true" style="transform: scale(1.3); margin: 0; cursor: pointer; accent-color: #d32f2f;" title="Toggle Table Visibility">
                </h3>
                <div style="display: flex; gap: 15px; align-items: center; flex-wrap: wrap;">
                    <span style="font-size: 14px; font-weight: bold; background: #e8f0fe; padding: 5px 12px; border-radius: 6px; color: #1e3c72; border: 1px solid #b6d4fe;">
                        ${totalDistText}: 0 &nbsp;|&nbsp; ${totalBlockText}: 0
                    </span>
                </div>
            </div>
            <div id="blockTableContainer" style="overflow-x: auto; display: ${displayStyle};">
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px; text-align: left; font-size: 18px;">
                    <thead>
                        <tr style="background: #f8f9fa; border-bottom: 2px solid #667eea;">
                            <th style="padding: 10px; border: 1px solid #dee2e6;">${thSr}</th>
                            <th style="padding: 10px; border: 1px solid #dee2e6; cursor: pointer; white-space: nowrap;" onclick="handleTableSort('district')">${thDist} <i class="fas fa-sort" style="color:#aaa; margin-left:5px; font-size:12px;"></i></th>
                            <th style="padding: 10px; border: 1px solid #dee2e6;">${thBlock}</th>
                            <th style="padding: 10px; border: 1px solid #dee2e6; text-align: center; cursor: pointer; white-space: nowrap;" onclick="handleTableSort('total')">${thTotal} <i class="fas fa-sort" style="color:#aaa; margin-left:5px; font-size:12px;"></i></th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td colspan="4" style="padding: 15px; text-align: center; color: #7f8c8d; font-weight: bold;">${noBlockText}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
      `;
      panel.style.display = "block";
    }
  }
  window.currentBlockReportData = null;
};

// ============================================================================
// INIT & HOOKS
// ============================================================================
document.addEventListener("DOMContentLoaded", function () {
  initAdvancedDraw();

  // Show default empty table on load
  clearNowcastReport();

  // Feature 7: Live Update Hooks
  if (typeof map !== "undefined" && map) {
    map.on("draw:created", function () {
      setTimeout(updateBlockReport, 150);
    });
    map.on("draw:edited", function () {
      setTimeout(updateBlockReport, 150);
    });
    map.on("draw:deleted", function () {
      setTimeout(updateBlockReport, 150);
    });
  }
});

// ============================================================================
// NEW ADVANCED FEATURES (FREEHAND, STORM PATH, EXPORT)
// ============================================================================

window.exportPolygonsToKML = function() {
  if (typeof tokml === 'undefined') {
    alert("KML export library not loaded.");
    return;
  }
  if (typeof drawnItems === 'undefined' || drawnItems.getLayers().length === 0) {
    alert("No polygons to export!");
    return;
  }

  // Checkbox state: default unchecked = without outer rings
  const withRings = document.getElementById("exportWithRingsToggle")?.checked || false;
  const biharPolygon = getBiharBoundaryPolygon();
  const autoClipCb = document.getElementById("autoClipToggle");
  const shouldClip = !autoClipCb || autoClipCb.checked;

  const geojson = {
    type: "FeatureCollection",
    features: []
  };

  drawnItems.eachLayer((layer) => {
    // If withRings is false (default unchecked), skip generated buffer rings
    if (!withRings && layer.feature?.properties?.generatedRing) {
      return;
    }

    if (!layer.feature) return;

    let feat = null;
    if (layer.clippedGeoJSON && layer.clippedGeoJSON.geometry) {
      feat = JSON.parse(JSON.stringify(layer.clippedGeoJSON));
      feat.properties = Object.assign({}, layer.feature.properties || {}, feat.properties || {});
    } else {
      feat = layer.toGeoJSON();
    }

    // Strict boundary clipping verification at export time
    if (shouldClip && biharPolygon && typeof turf !== 'undefined') {
      try {
        const clipped = turf.intersect(feat, biharPolygon);
        if (clipped && clipped.geometry) {
          feat.geometry = clipped.geometry;
        }
      } catch (err) {
        console.warn("KML export boundary clipping failed:", err);
      }
    }

    // KML styling and naming properties
    feat.properties = feat.properties || {};
    const color = feat.properties.warningColor || '#ffeb3b';
    const isRing = !!feat.properties.generatedRing;
    const levelName = color === '#f44336' ? 'Red Warning' : color === '#ff9800' ? 'Orange Warning' : 'Yellow Warning';
    
    feat.properties.name = feat.properties.customText || (isRing ? `${levelName} (Outer Ring)` : levelName);
    feat.properties.description = `Level: ${levelName}\nEst. Pop: ${feat.properties.estPop || 'N/A'}\nArea: ${(feat.properties.areaSqKm || 0).toFixed(1)} km²`;
    feat.properties.stroke = color;
    feat.properties['stroke-width'] = 2;
    feat.properties.fill = color;
    feat.properties['fill-opacity'] = isRing ? 0.45 : 0.8;

    geojson.features.push(feat);
  });

  if (geojson.features.length === 0) {
    alert("No polygons found to export. / एक्सपोर्ट करने के लिए कोई पॉलीगॉन नहीं है।");
    return;
  }

  try {
    const kml = tokml(geojson, {
      name: 'name',
      description: 'description',
      documentName: 'Nowcast Warning Polygons',
      documentDescription: 'Bihar Weather Nowcast Warning Polygons for Sachet'
    });
    const blob = new Blob([kml], { type: "application/vnd.google-earth.kml+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const timeStamp = String(now.getHours()).padStart(2, '0') + String(now.getMinutes()).padStart(2, '0') + String(now.getSeconds()).padStart(2, '0');
    const ringSuffix = withRings ? "_with_rings" : "";
    a.download = `${yyyy}_${mm}_${dd}_${timeStamp}_warning_polygons${ringSuffix}.kml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch(e) {
    console.error(e);
    alert("Error exporting KML");
  }
};

window.toggleFreehandMode = function() {
    isFreehandMode = !isFreehandMode;
    const btn = document.getElementById('freehandModeBtn');
    if (isFreehandMode) {
        btn.style.background = '#28a745';
        btn.innerHTML = '<i class="fas fa-pencil-alt"></i> Drawing...';
        map.dragging.disable();
        alert("Freehand Mode ON: Click and drag on the map to draw a shape.");
    } else {
        btn.style.background = '#fd7e14';
        btn.innerHTML = '<i class="fas fa-pencil-alt"></i> Freehand Mode';
        map.dragging.enable();
        if(freehandLayer) {
           map.removeLayer(freehandLayer);
           freehandLayer = null;
        }
        freehandPath = [];
    }
};

let isStormPathMode = false;
window.toggleStormPathMode = function() {
    if (!currentlySelectedPolygon) {
        alert("Please select a storm polygon first to draw its path.");
        return;
    }
    isStormPathMode = true;
    const btn = document.getElementById('stormPathBtnMap');
    if (btn) {
        btn.style.background = '#28a745';
        btn.innerHTML = '<i class="fas fa-route" style="color: white; font-size: 16px;"></i>';
    }
    new L.Draw.Polyline(map, {
        shapeOptions: { color: '#6f42c1', weight: 4, dashArray: '5, 10' }
    }).enable();
};

let isDedicatedFreehandMode = false;
let isDedicatedFreehandDrawing = false;
let dedicatedFreehandPath = [];
let dedicatedFreehandLayer = null;
let dedicatedCloseBtn = null;
let dedicatedSnapMarker = null;

window.toggleDedicatedFreehandMode = function() {
    isDedicatedFreehandMode = !isDedicatedFreehandMode;
    const btn = document.getElementById('freehandBtnMap');
    if (btn) {
        btn.style.background = isDedicatedFreehandMode ? '#007bff' : '';
        btn.innerHTML = `<i class="fas fa-pen" style="color: ${isDedicatedFreehandMode ? 'white' : '#007bff'}; font-size: 16px;"></i>`;
    }
    if(isDedicatedFreehandMode) {
        map.dragging.disable();
    } else {
        map.dragging.enable();
        if(dedicatedFreehandLayer) map.removeLayer(dedicatedFreehandLayer);
        dedicatedFreehandPath = [];
        isDedicatedFreehandDrawing = false;
        if(dedicatedCloseBtn) map.removeLayer(dedicatedCloseBtn);
        if(dedicatedSnapMarker) map.removeLayer(dedicatedSnapMarker);
    }
};

window.finishDedicatedFreehand = function() {
    if(!dedicatedFreehandPath || dedicatedFreehandPath.length < 3) return;
    dedicatedFreehandPath.push(dedicatedFreehandPath[0]); // close loop
    const newPolygon = L.polygon(dedicatedFreehandPath);
    if(dedicatedFreehandLayer) map.removeLayer(dedicatedFreehandLayer);
    if(dedicatedCloseBtn) map.removeLayer(dedicatedCloseBtn);
    if(dedicatedSnapMarker) map.removeLayer(dedicatedSnapMarker);
    dedicatedFreehandPath = [];
    dedicatedFreehandLayer = null;
    dedicatedSnapMarker = null;
    isDedicatedFreehandDrawing = false;
    window.toggleDedicatedFreehandMode(); // turn off mode
    map.fire(L.Draw.Event.CREATED, { layerType: 'polygon', layer: newPolygon });
};

// Handlers for Freehand
document.addEventListener("DOMContentLoaded", function () {
    if(typeof map === 'undefined') return;
    setTimeout(() => {
        if(!map) return;
        let isDrawingPolygon = false;
        map.on('draw:drawstart', function(e) {
           if (e.layerType === 'polygon') {
               isDrawingPolygon = true;
           }
        });
        map.on('draw:drawstop', function(e) {
           isDrawingPolygon = false;
        });

        map.on('mousedown', function(e) {
            if (isDedicatedFreehandMode) {
                if(dedicatedCloseBtn) map.removeLayer(dedicatedCloseBtn);
                if (dedicatedFreehandPath.length === 0) {
                    dedicatedFreehandPath = [e.latlng];
                    if (dedicatedFreehandLayer) map.removeLayer(dedicatedFreehandLayer);
                    dedicatedFreehandLayer = L.polyline(dedicatedFreehandPath, {color: 'red', weight: 3}).addTo(map);
                }
                isDedicatedFreehandDrawing = true;
            } else if (isDrawingPolygon && e.originalEvent.shiftKey) {
                isFreehandMode = true;
                freehandPath = [e.latlng];
                if (freehandLayer) map.removeLayer(freehandLayer);
                freehandLayer = L.polyline(freehandPath, {color: 'red', weight: 3}).addTo(map);
                map.dragging.disable();
            }
        });
        map.on('mousemove', function(e) {
            if (isDedicatedFreehandMode && isDedicatedFreehandDrawing && dedicatedFreehandPath.length > 0) {
                const lastPt = map.latLngToContainerPoint(dedicatedFreehandPath[dedicatedFreehandPath.length - 1]);
                const currPtMap = map.latLngToContainerPoint(e.latlng);
                // Throttle: only add point if moved more than 8 pixels
                if (lastPt.distanceTo(currPtMap) > 8) {
                    dedicatedFreehandPath.push(e.latlng);
                    dedicatedFreehandLayer.setLatLngs(dedicatedFreehandPath);
                }
                
                const firstPt = map.latLngToContainerPoint(dedicatedFreehandPath[0]);
                const currPt = map.latLngToContainerPoint(e.latlng);
                if (firstPt.distanceTo(currPt) < 40 && dedicatedFreehandPath.length > 5) {
                    if (!dedicatedSnapMarker) {
                        dedicatedSnapMarker = L.circleMarker(dedicatedFreehandPath[0], {radius: 8, color: '#28a745', fillColor: '#28a745', fillOpacity: 0.8}).addTo(map);
                    }
                    dedicatedFreehandLayer.setStyle({color: '#28a745'});
                } else {
                    if (dedicatedSnapMarker) {
                        map.removeLayer(dedicatedSnapMarker);
                        dedicatedSnapMarker = null;
                    }
                    dedicatedFreehandLayer.setStyle({color: 'red'});
                }
            } else if (isFreehandMode && freehandPath.length > 0) {
                freehandPath.push(e.latlng);
                freehandLayer.setLatLngs(freehandPath);
            }
        });
        map.on('mouseup', function(e) {
            if (isDedicatedFreehandMode && isDedicatedFreehandDrawing && dedicatedFreehandPath.length > 2) {
                isDedicatedFreehandDrawing = false;
                const firstPt = map.latLngToContainerPoint(dedicatedFreehandPath[0]);
                const lastPt = map.latLngToContainerPoint(dedicatedFreehandPath[dedicatedFreehandPath.length-1]);
                const distance = firstPt.distanceTo(lastPt);
                
                if (distance < 40) {
                    window.finishDedicatedFreehand();
                } else {
                    const btnHtml = `<button onclick="window.finishDedicatedFreehand()" style="background:#28a745; color:white; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-weight:bold;">Close Polygon</button>`;
                    dedicatedCloseBtn = L.popup({closeButton: false, autoClose: false, closeOnClick: false})
                        .setLatLng(dedicatedFreehandPath[dedicatedFreehandPath.length-1])
                        .setContent(btnHtml)
                        .addTo(map);
                }
            } else if (isFreehandMode && freehandPath.length > 2) {
                freehandPath.push(freehandPath[0]); // close
                const newPolygon = L.polygon(freehandPath);
                map.removeLayer(freehandLayer);
                freehandPath = [];
                isFreehandMode = false;
                map.dragging.enable();
                map.fire(L.Draw.Event.CREATED, { layerType: 'polygon', layer: newPolygon });
            } else {
                if(isFreehandMode) {
                    isFreehandMode = false;
                    freehandPath = [];
                    map.dragging.enable();
                }
            }
            
            // Cancel current Leaflet.Draw polygon
            if (window.drawControlInstance) {
                // Actually, an easier way is to simulate 'Esc' to cancel draw, or simply call draw stop.
                // We'll let the user cancel or continue normally.
            }
        });
        
        // Handler for Storm Path polyline completion
        map.on(L.Draw.Event.CREATED, function (e) {
            if (e.layerType === 'polyline' && isStormPathMode) {
                isStormPathMode = false;
                const btn = document.getElementById('stormPathBtnMap');
                if(btn) {
                   btn.style.background = '';
                   btn.innerHTML = '<i class="fas fa-route" style="color: #6f42c1; font-size: 16px;"></i>';
                }
                const polyCoords = e.layer.getLatLngs();
                if (polyCoords.length < 2 || !currentlySelectedPolygon || typeof turf === 'undefined') return;
                
                const startPt = turf.point([polyCoords[0].lng, polyCoords[0].lat]);
                const endPt = turf.point([polyCoords[polyCoords.length-1].lng, polyCoords[polyCoords.length-1].lat]);
                const distance = turf.distance(startPt, endPt, {units: 'kilometers'});
                const bearing = turf.bearing(startPt, endPt);
                
                const baseGeo = currentlySelectedPolygon.toGeoJSON();
                for(let i=1; i<=3; i++) {
                   let stepDist = (distance / 3) * i;
                   let shifted = turf.transformTranslate(baseGeo, stepDist, bearing, {units: 'kilometers'});
                   let ghost = L.geoJSON(shifted).getLayers()[0];
                   ghost.setStyle({
                      color: currentlySelectedPolygon.options.color,
                      weight: 2,
                      dashArray: '4,4',
                      fillColor: currentlySelectedPolygon.options.fillColor,
                      fillOpacity: 0.3 - (i*0.05)
                   });
                   ghost.bindTooltip("+" + i + " Hr", {permanent: true, direction: "center", className: "map-label"});
                   drawnItems.addLayer(ghost);
                }
                e.layer.setStyle({color: '#6f42c1', weight: 4, dashArray: '5, 10'});
                drawnItems.addLayer(e.layer);
                saveDrawHistory();
            }
        });
    }, 1000);
});

// Populate snapGroup with district layers for Auto-Snapping
setInterval(() => {
   if (typeof window.districtLayers !== 'undefined' && window.snapGroup) {
      for (let id in window.districtLayers) {
         let layer = window.districtLayers[id];
         if (!window.snapGroup.hasLayer(layer)) {
             window.snapGroup.addLayer(layer);
         }
      }
   }
}, 2000);
