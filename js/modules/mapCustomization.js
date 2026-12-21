import {
  BASE_LAYERS,
  BORDER_SWATCHES,
  DEFAULT_MAP_VIEW,
  DEFAULT_OVERLAY_SETTINGS,
  GEOJSON_LAYER_CONFIGS,
  GLOW_SWATCHES,
  RAILWAY_GAUGE_COLORS,
  SOLID_BG_SWATCHES,
} from '../config/mapConfig.js';
import { escapeHtml } from '../utils/dom.js';
import {
  getAvailableRailwayStates,
  getBoundaryState,
  getLayerStyles,
  getRailwayFilterState,
  resetBoundarySettings,
  setGeoJsonLayerVisible,
  updateBoundarySettings,
  updateGeoJsonLayerStyle,
  updateRailwayFilter,
} from './geoJsonManager.js';

let activeTab = 'base'; // 'base' | 'boundary' | 'overlays' | 'geojson'
let overlayState = { ...DEFAULT_OVERLAY_SETTINGS };

export function getOverlayState() {
  return overlayState;
}

export function renderGeoJsonQuickBar(container, { map, onStatus, onToggleCallback }) {
  if (!container) return;
  const styles = getLayerStyles();

  container.innerHTML = Object.values(GEOJSON_LAYER_CONFIGS)
    .map((cfg) => {
      const isOn = Boolean(styles[cfg.key]?.visible);
      return `
        <button
          type="button"
          class="quick-layer-chip ${isOn ? 'quick-layer-chip--active' : ''}"
          data-quick-geojson="${cfg.key}"
          aria-pressed="${isOn ? 'true' : 'false'}"
          title="Toggle ${escapeHtml(cfg.label)} (${escapeHtml(cfg.sizeLabel)})"
        >
          <span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${escapeHtml(styles[cfg.key]?.color || cfg.color)};"></span>
          <span>${escapeHtml(cfg.shortLabel)}</span>
        </button>
      `;
    })
    .join('');

  container.querySelectorAll('[data-quick-geojson]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const key = btn.getAttribute('data-quick-geojson');
      const next = !getLayerStyles()[key]?.visible;
      await setGeoJsonLayerVisible(map, key, next, onStatus);
      renderGeoJsonQuickBar(container, { map, onStatus, onToggleCallback });
      onToggleCallback?.();
    });
  });
}

export function renderMapCustomizationPanel(
  container,
  {
    map,
    activeBaseKey,
    solidBgColor,
    onSelectBase,
    onSolidBgChange,
    onOverlayChange,
    onClose,
    onStatus,
    onGeoJsonChanged,
  }
) {
  if (!container) return;
  const bState = getBoundaryState();
  const styles = getLayerStyles();
  const railFilter = getRailwayFilterState();

  let tabBodyHtml = '';

  if (activeTab === 'base') {
    tabBodyHtml = BASE_LAYERS.map((layer) => {
      const isActive = layer.key === activeBaseKey;
      if (layer.key === 'solid') {
        return `
          <div class="mc-card">
            <div class="mc-card-head">
              <label style="display:flex;align-items:center;gap:0.45rem;cursor:pointer;">
                <input type="radio" name="mcBaseLayer" value="solid" ${isActive ? 'checked' : ''} />
                <span>${escapeHtml(layer.label)}</span>
              </label>
              <label style="display:inline-flex;align-items:center;gap:0.35rem;font-size:0.68rem;color:#00e5ff;cursor:pointer;">
                <span>Map BG</span>
                <input type="color" id="mc-solid-color" value="${escapeHtml(solidBgColor)}" style="width:1.4rem;height:1.2rem;border:none;background:none;cursor:pointer;" />
              </label>
            </div>
            <div class="mc-swatches">
              ${SOLID_BG_SWATCHES.map(
                (hex) =>
                  `<button type="button" class="mc-swatch" style="background:${hex};" data-solid-swatch="${hex}" title="${hex}"></button>`
              ).join('')}
            </div>
          </div>
        `;
      }
      return `
        <label class="mc-base-item ${isActive ? 'mc-base-item--active' : ''}">
          <span style="display:flex;align-items:center;gap:0.45rem;">
            <input type="radio" name="mcBaseLayer" value="${layer.key}" ${isActive ? 'checked' : ''} />
            <span>${escapeHtml(layer.label)}</span>
          </span>
        </label>
      `;
    }).join('');
  } else if (activeTab === 'boundary') {
    tabBodyHtml = `
      <div class="mc-card">
        <div class="mc-card-head"><span>Focus Boundary</span></div>
        <div class="mc-pills">
          <button type="button" class="mc-pill ${bState.focusScope === 'india' ? 'mc-pill--active' : ''}" data-focus-scope="india">India</button>
          <button type="button" class="mc-pill ${bState.focusScope === 'bihar' ? 'mc-pill--active' : ''}" data-focus-scope="bihar">Bihar</button>
        </div>
      </div>

      <div class="mc-card">
        <div class="mc-card-head"><span>Outer Dimming</span><span class="mc-val" id="mc-dim-val">${bState.outerDimming}%</span></div>
        <div class="mc-slider-row">
          <input type="range" id="mc-dim-slider" min="0" max="85" value="${bState.outerDimming}" />
        </div>
      </div>

      <div class="mc-card">
        <div class="mc-card-head"><span>Outer Glow Effect</span><span class="mc-val" id="mc-glow-val">${bState.glowIntensity}%</span></div>
        <div class="mc-slider-row">
          <input type="range" id="mc-glow-slider" min="0" max="100" step="5" value="${bState.glowIntensity}" />
        </div>
        <div class="mc-swatches">
          ${GLOW_SWATCHES.map(
            (hex) =>
              `<button type="button" class="mc-swatch" style="background:${hex};" data-glow-swatch="${hex}" title="${hex}"></button>`
          ).join('')}
          <input type="color" id="mc-glow-picker" value="${escapeHtml(bState.glowColor)}" style="width:1.4rem;height:1.2rem;border:none;background:none;cursor:pointer;" />
        </div>
      </div>

      <div class="mc-card">
        <div class="mc-card-head"><span>Outer State Border</span><span class="mc-val" id="mc-outer-w-val">${bState.outerBorderWidth}px</span></div>
        <div class="mc-swatches">
          ${BORDER_SWATCHES.map(
            (hex) =>
              `<button type="button" class="mc-swatch" style="background:${hex};" data-outer-swatch="${hex}" title="${hex}"></button>`
          ).join('')}
          <input type="color" id="mc-outer-picker" value="${escapeHtml(bState.outerBorderColor)}" style="width:1.4rem;height:1.2rem;border:none;background:none;cursor:pointer;" />
        </div>
        <div class="mc-slider-row">
          <span>Thickness:</span>
          <input type="range" id="mc-outer-w-slider" min="1" max="8" step="0.5" value="${bState.outerBorderWidth}" />
        </div>
      </div>

      <div class="mc-card">
        <div class="mc-card-head"><span>Inner District Border</span><span class="mc-val" id="mc-inner-w-val">${bState.innerBorderWidth}px</span></div>
        <div class="mc-swatches">
          ${BORDER_SWATCHES.map(
            (hex) =>
              `<button type="button" class="mc-swatch" style="background:${hex};" data-inner-swatch="${hex}" title="${hex}"></button>`
          ).join('')}
          <input type="color" id="mc-inner-picker" value="${escapeHtml(bState.innerBorderColor)}" style="width:1.4rem;height:1.2rem;border:none;background:none;cursor:pointer;" />
        </div>
        <div class="mc-slider-row">
          <span>Thickness:</span>
          <input type="range" id="mc-inner-w-slider" min="0.5" max="5" step="0.5" value="${bState.innerBorderWidth}" />
        </div>
      </div>

      <button type="button" class="mc-reset-btn" id="mc-reset-boundary">Reset Defaults</button>
    `;
  } else if (activeTab === 'overlays') {
    tabBodyHtml = `
      <div class="mc-card">
        <div class="mc-card-head">
          <span>Lat/Long Graticule Grid</span>
          <input type="checkbox" class="mc-toggle" id="mc-ov-graticule" ${overlayState.graticule ? 'checked' : ''} />
        </div>
        <div class="mc-pills">
          ${[0.5, 1.0, 2.0, 5.0]
            .map(
              (st) =>
                `<button type="button" class="mc-pill ${overlayState.graticuleStep === st ? 'mc-pill--active' : ''}" data-grat-step="${st}">${st}°</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="mc-card">
        <div class="mc-card-head">
          <span>Topographic Hillshade</span>
          <input type="checkbox" class="mc-toggle" id="mc-ov-hillshade" ${overlayState.hillshade ? 'checked' : ''} />
        </div>
        <div class="mc-slider-row">
          <span>Opacity:</span>
          <input type="range" id="mc-ov-hs-opacity" min="10" max="100" step="5" value="${overlayState.hillshadeOpacity}" />
          <span class="mc-val" id="mc-ov-hs-val">${overlayState.hillshadeOpacity}%</span>
        </div>
      </div>

      <div class="mc-card">
        <div class="mc-card-head">
          <span>Always-on-Top Labels</span>
          <input type="checkbox" class="mc-toggle" id="mc-ov-labels" ${overlayState.topLabels ? 'checked' : ''} />
        </div>
        <span class="mc-card-desc">Keeps town/station labels clearly visible above fills</span>
      </div>

      <div class="mc-card">
        <div class="mc-card-head">
          <span>Solar Terminator (Day/Night)</span>
          <input type="checkbox" class="mc-toggle" id="mc-ov-terminator" ${overlayState.terminator ? 'checked' : ''} />
        </div>
        <span class="mc-card-desc">Astronomical dynamic sunrise/sunset twilight boundary</span>
      </div>

      <div class="mc-card">
        <div class="mc-card-head">
          <span>Radar Range Rings (50–250 km)</span>
          <input type="checkbox" class="mc-toggle" id="mc-ov-rings" ${overlayState.radarRings ? 'checked' : ''} />
        </div>
        <span class="mc-card-desc">Concentric distance rings around Patna DWR / selected train</span>
      </div>
    `;
  } else {
    const statesList = getAvailableRailwayStates();
    tabBodyHtml = Object.values(GEOJSON_LAYER_CONFIGS)
      .map((cfg) => {
        const s = styles[cfg.key];
        const railExtra =
          cfg.key === 'railways'
            ? `
              <div style="margin-top:0.35rem;display:flex;flex-direction:column;gap:0.35rem;border-top:1px dashed rgba(148,163,184,0.2);padding-top:0.35rem;">
                <select id="mc-rail-state" class="mc-select" aria-label="Filter railway tracks by state">
                  <option value="ALL" ${railFilter.stateFilter === 'ALL' ? 'selected' : ''}>All India (29,947 tracks)</option>
                  ${statesList
                    .map(
                      (st) =>
                        `<option value="${escapeHtml(st)}" ${railFilter.stateFilter === st ? 'selected' : ''}>${escapeHtml(st)}</option>`
                    )
                    .join('')}
                </select>
                <label style="display:flex;align-items:center;gap:0.4rem;font-size:0.68rem;color:#cbd5e1;">
                  <input type="checkbox" id="mc-rail-gauge-mode" ${railFilter.gaugeColorsEnabled ? 'checked' : ''} />
                  <span>Color by Gauge (BG / MG / MTG / NG)</span>
                </label>
                <div class="mc-pills">
                  ${Object.entries(RAILWAY_GAUGE_COLORS)
                    .map(
                      ([gKey, gVal]) => `
                        <button
                          type="button"
                          class="mc-pill ${railFilter.allowedGauges.has(gKey) ? 'mc-pill--active' : ''}"
                          data-rail-gauge="${gKey}"
                          style="border-color:${gVal.color};"
                        >${gKey}</button>
                      `
                    )
                    .join('')}
                </div>
              </div>
            `
            : '';

        return `
          <div class="mc-card">
            <div class="mc-card-head">
              <label style="display:flex;align-items:center;gap:0.45rem;cursor:pointer;">
                <input type="checkbox" class="mc-toggle" data-gj-toggle="${cfg.key}" ${s.visible ? 'checked' : ''} />
                <span>${escapeHtml(cfg.label)}</span>
              </label>
              <span class="mc-card-desc">${escapeHtml(cfg.sizeLabel)}</span>
            </div>
            <div class="mc-slider-row">
              <input type="color" data-gj-color="${cfg.key}" value="${escapeHtml(s.color)}" style="width:1.4rem;height:1.15rem;border:none;background:none;cursor:pointer;" />
              <span>Op:</span>
              <input type="range" data-gj-opacity="${cfg.key}" min="0.1" max="1" step="0.05" value="${s.opacity}" />
              <span>W:</span>
              <input type="range" data-gj-weight="${cfg.key}" min="0.5" max="4" step="0.2" value="${s.weight}" />
            </div>
            ${railExtra}
          </div>
        `;
      })
      .join('');
  }

  container.innerHTML = `
    <div class="mc-panel" role="dialog" aria-label="MAP CUSTOMIZATION">
      <div class="mc-header">
        <span class="mc-title">MAP CUSTOMIZATION</span>
        <button type="button" class="mc-close-btn" id="mc-close" aria-label="Close Map Customization">&#10005;</button>
      </div>

      <div class="mc-tabs" role="tablist">
        ${[
          ['base', 'Base'],
          ['boundary', 'Boundary'],
          ['overlays', 'Overlays'],
          ['geojson', 'GeoJSON'],
        ]
          .map(
            ([k, label]) =>
              `<button type="button" role="tab" aria-selected="${activeTab === k}" class="mc-tab-btn ${activeTab === k ? 'mc-tab-btn--active' : ''}" data-mc-tab="${k}">${label}</button>`
          )
          .join('')}
      </div>

      <div class="mc-body">${tabBodyHtml}</div>
    </div>
  `;

  const reRender = () =>
    renderMapCustomizationPanel(container, {
      map,
      activeBaseKey,
      solidBgColor,
      onSelectBase,
      onSolidBgChange,
      onOverlayChange,
      onClose,
      onStatus,
      onGeoJsonChanged,
    });

  container.querySelector('#mc-close')?.addEventListener('click', onClose);
  container.querySelectorAll('[data-mc-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.getAttribute('data-mc-tab');
      reRender();
    });
  });

  if (activeTab === 'base') {
    container.querySelectorAll('input[name="mcBaseLayer"]').forEach((r) => {
      r.addEventListener('change', () => {
        activeBaseKey = r.value;
        onSelectBase(r.value);
        reRender();
      });
    });
    container.querySelector('#mc-solid-color')?.addEventListener('input', (e) => {
      solidBgColor = e.target.value;
      activeBaseKey = 'solid';
      onSelectBase('solid');
      onSolidBgChange(e.target.value);
    });
    container.querySelectorAll('[data-solid-swatch]').forEach((sw) => {
      sw.addEventListener('click', () => {
        const hex = sw.getAttribute('data-solid-swatch');
        solidBgColor = hex;
        activeBaseKey = 'solid';
        onSelectBase('solid');
        onSolidBgChange(hex);
        reRender();
      });
    });
  } else if (activeTab === 'boundary') {
    container.querySelectorAll('[data-focus-scope]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const scope = btn.getAttribute('data-focus-scope');
        await updateBoundarySettings(map, { focusScope: scope });
        const v = DEFAULT_MAP_VIEW[scope];
        if (v && map) map.setView(v.center, v.zoom);
        reRender();
      });
    });
    container.querySelector('#mc-dim-slider')?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      container.querySelector('#mc-dim-val').textContent = `${val}%`;
      updateBoundarySettings(map, { outerDimming: val });
    });
    container.querySelector('#mc-glow-slider')?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      container.querySelector('#mc-glow-val').textContent = `${val}%`;
      updateBoundarySettings(map, { glowIntensity: val });
    });
    container.querySelectorAll('[data-glow-swatch]').forEach((sw) =>
      sw.addEventListener('click', () => {
        updateBoundarySettings(map, { glowColor: sw.getAttribute('data-glow-swatch') });
        reRender();
      })
    );
    container.querySelector('#mc-glow-picker')?.addEventListener('input', (e) =>
      updateBoundarySettings(map, { glowColor: e.target.value })
    );
    container.querySelectorAll('[data-outer-swatch]').forEach((sw) =>
      sw.addEventListener('click', () => {
        updateBoundarySettings(map, { outerBorderColor: sw.getAttribute('data-outer-swatch') });
        reRender();
      })
    );
    container.querySelector('#mc-outer-picker')?.addEventListener('input', (e) =>
      updateBoundarySettings(map, { outerBorderColor: e.target.value })
    );
    container.querySelector('#mc-outer-w-slider')?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      container.querySelector('#mc-outer-w-val').textContent = `${val}px`;
      updateBoundarySettings(map, { outerBorderWidth: val });
    });
    container.querySelectorAll('[data-inner-swatch]').forEach((sw) =>
      sw.addEventListener('click', () => {
        updateBoundarySettings(map, { innerBorderColor: sw.getAttribute('data-inner-swatch') });
        reRender();
      })
    );
    container.querySelector('#mc-inner-picker')?.addEventListener('input', (e) =>
      updateBoundarySettings(map, { innerBorderColor: e.target.value })
    );
    container.querySelector('#mc-inner-w-slider')?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      container.querySelector('#mc-inner-w-val').textContent = `${val}px`;
      updateBoundarySettings(map, { innerBorderWidth: val });
    });
    container.querySelector('#mc-reset-boundary')?.addEventListener('click', async () => {
      await resetBoundarySettings(map);
      reRender();
    });
  } else if (activeTab === 'overlays') {
    const syncOverlay = (patch) => {
      overlayState = { ...overlayState, ...patch };
      onOverlayChange(overlayState);
    };
    container.querySelector('#mc-ov-graticule')?.addEventListener('change', (e) =>
      syncOverlay({ graticule: e.target.checked })
    );
    container.querySelectorAll('[data-grat-step]').forEach((btn) =>
      btn.addEventListener('click', () => {
        syncOverlay({ graticuleStep: Number(btn.getAttribute('data-grat-step')) });
        reRender();
      })
    );
    container.querySelector('#mc-ov-hillshade')?.addEventListener('change', (e) =>
      syncOverlay({ hillshade: e.target.checked })
    );
    container.querySelector('#mc-ov-hs-opacity')?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      container.querySelector('#mc-ov-hs-val').textContent = `${val}%`;
      syncOverlay({ hillshadeOpacity: val });
    });
    container.querySelector('#mc-ov-labels')?.addEventListener('change', (e) =>
      syncOverlay({ topLabels: e.target.checked })
    );
    container.querySelector('#mc-ov-terminator')?.addEventListener('change', (e) =>
      syncOverlay({ terminator: e.target.checked })
    );
    container.querySelector('#mc-ov-rings')?.addEventListener('change', (e) =>
      syncOverlay({ radarRings: e.target.checked })
    );
  } else {
    container.querySelectorAll('[data-gj-toggle]').forEach((chk) => {
      chk.addEventListener('change', async () => {
        const key = chk.getAttribute('data-gj-toggle');
        await setGeoJsonLayerVisible(map, key, chk.checked, onStatus);
        onGeoJsonChanged?.();
        reRender();
      });
    });
    container.querySelectorAll('[data-gj-color]').forEach((inp) => {
      inp.addEventListener('input', () =>
        updateGeoJsonLayerStyle(map, inp.getAttribute('data-gj-color'), { color: inp.value })
      );
    });
    container.querySelectorAll('[data-gj-opacity]').forEach((inp) => {
      inp.addEventListener('input', () =>
        updateGeoJsonLayerStyle(map, inp.getAttribute('data-gj-opacity'), {
          opacity: Number(inp.value),
        })
      );
    });
    container.querySelectorAll('[data-gj-weight]').forEach((inp) => {
      inp.addEventListener('input', () =>
        updateGeoJsonLayerStyle(map, inp.getAttribute('data-gj-weight'), {
          weight: Number(inp.value),
        })
      );
    });
    container.querySelector('#mc-rail-state')?.addEventListener('change', async (e) => {
      await updateRailwayFilter(map, { stateFilter: e.target.value }, onStatus);
      onGeoJsonChanged?.();
    });
    container.querySelector('#mc-rail-gauge-mode')?.addEventListener('change', async (e) => {
      await updateRailwayFilter(map, { gaugeColorsEnabled: e.target.checked }, onStatus);
    });
    container.querySelectorAll('[data-rail-gauge]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const gKey = btn.getAttribute('data-rail-gauge');
        const nextSet = new Set(getRailwayFilterState().allowedGauges);
        if (nextSet.has(gKey)) nextSet.delete(gKey);
        else nextSet.add(gKey);
        await updateRailwayFilter(map, { allowedGauges: nextSet }, onStatus);
        reRender();
      });
    });
  }
}
