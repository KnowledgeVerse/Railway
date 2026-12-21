import { getCoachLayoutConfig } from '../config/coaches.js';
import { getTranslation } from '../i18n/index.js';
import { railwayStore } from '../state/store.js';
import { escapeHtml } from '../utils/dom.js';
import { ICONS } from '../utils/icons.js';
import { dispose3DScene, renderCoach3DView } from './coach3DView.js';

let zoomLevel = 1;
let coachViewMode = '2D'; // '2D' | '3D'

export function setCoachViewMode(mode) {
  coachViewMode = mode === '3D' ? '3D' : '2D';
  if (coachViewMode === '2D') dispose3DScene();
}

function renderBerthCell(berth, selectedBerthNo, t) {
  const isSelected = selectedBerthNo === berth.berthNo;
  const statusLabel = t.status[berth.status] ?? berth.status;
  const typeLabel = t.berthTypes[berth.type] ?? berth.type;
  const ariaLabel = `Berth ${berth.berthNo}, ${typeLabel}, ${statusLabel}, ${berth.from} to ${berth.to}`;

  return `
    <button
      type="button"
      class="berth-cell berth-cell--${escapeHtml(berth.status)} ${isSelected ? 'berth-cell--selected' : ''}"
      data-berth-no="${escapeHtml(berth.berthNo)}"
      aria-label="${escapeHtml(ariaLabel)}"
      aria-pressed="${isSelected ? 'true' : 'false'}"
    >
      <span class="berth-cell__no">${escapeHtml(berth.berthNo)}</span>
      <span class="berth-cell__type">${escapeHtml(berth.type)}</span>
    </button>
  `;
}

function render1ALayout(coach, config, selectedBerthNo, t) {
  const berthMap = new Map(coach.berths.map((b) => [b.berthNo, b]));

  return `
    <div class="cabin-grid">
      ${config.compartments
        .map((comp) => {
          const cells = comp.berths
            .map((num) => berthMap.get(num))
            .filter(Boolean)
            .map((b) => renderBerthCell(b, selectedBerthNo, t))
            .join('');

          return `
            <div class="cabin-box">
              <div class="cabin-title">${escapeHtml(comp.label)} (${comp.berths.length})</div>
              <div class="cabin-berths">${cells}</div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

function renderBayLayout(coach, config, selectedBerthNo, t) {
  const berthMap = new Map(coach.berths.map((b) => [b.berthNo, b]));
  const berthsPerBay = config.mainBerthsPerBay + config.sideBerthsPerBay;
  const totalBays = Math.ceil(coach.berths.length / berthsPerBay);
  const emergencySet = new Set(config.emergencyBays ?? []);
  const mainGridClass = config.mainBerthsPerBay === 4 ? 'bay-main-grid bay-main-grid--2a' : 'bay-main-grid';

  const bays = [];
  for (let bayIdx = 0; bayIdx < totalBays; bayIdx += 1) {
    const startNo = bayIdx * berthsPerBay + 1;
    const mainBerths = [];
    const sideBerths = [];

    for (let m = 0; m < config.mainBerthsPerBay; m += 1) {
      const b = berthMap.get(startNo + m);
      if (b) mainBerths.push(renderBerthCell(b, selectedBerthNo, t));
    }

    for (let s = 0; s < config.sideBerthsPerBay; s += 1) {
      const b = berthMap.get(startNo + config.mainBerthsPerBay + s);
      if (b) sideBerths.push(renderBerthCell(b, selectedBerthNo, t));
    }

    const isEmergency = emergencySet.has(bayIdx + 1);
    bays.push(`
      <div class="bay-row ${isEmergency ? 'bay-row--emergency' : ''}" title="${isEmergency ? escapeHtml(t.phase3.emergencyWindow) : ''}">
        <span class="bay-label">${escapeHtml(t.phase3.bayLabel)} ${bayIdx + 1}</span>
        <div class="${mainGridClass}">${mainBerths.join('')}</div>
        <div class="bay-side-grid">${sideBerths.join('')}</div>
      </div>
    `);
  }

  return `<div class="bays-container">${bays.join('')}</div>`;
}

export function renderCoachVisualizer(container, state) {
  const coaches = state.chartData?.coaches;
  if (!Array.isArray(coaches) || coaches.length === 0) {
    dispose3DScene();
    container.innerHTML = '';
    container.style.display = 'none';
    return;
  }

  container.style.display = '';
  const t = getTranslation(state.language);
  const activeCoach =
    coaches.find((c) => c.coachName === state.selectedCoachName) ?? coaches[0];
  const config = getCoachLayoutConfig(activeCoach.classCode);
  const selectedBerthNo = state.selectedBerth?.berthNo ?? null;

  const headerHtml = `
    <div class="panel-header-row">
      <h3 class="section-heading">
        ${ICONS.layoutGrid}
        <span>${escapeHtml(t.phase3.coachVisualizerTitle)} &mdash; ${escapeHtml(activeCoach.coachName)} (${escapeHtml(config.displayName)})</span>
      </h3>

      <div class="search-tabs" style="margin-bottom: 0;" role="tablist" aria-label="Coach View Mode">
        <button
          type="button"
          role="tab"
          aria-selected="${coachViewMode === '2D' ? 'true' : 'false'}"
          class="search-tab-btn ${coachViewMode === '2D' ? 'search-tab-btn--active' : ''}"
          data-coach-view-mode="2D"
        >
          2D Seat Map
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="${coachViewMode === '3D' ? 'true' : 'false'}"
          class="search-tab-btn ${coachViewMode === '3D' ? 'search-tab-btn--active' : ''}"
          data-coach-view-mode="3D"
        >
          3D Digital Twin View
        </button>
      </div>
    </div>
  `;

  if (coachViewMode === '3D') {
    container.innerHTML = `
      ${headerHtml}
      <div id="coach-3d-host"></div>
    `;

    container.querySelectorAll('[data-coach-view-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setCoachViewMode(btn.getAttribute('data-coach-view-mode'));
        renderCoachVisualizer(container, railwayStore.getState());
      });
    });

    const host3d = container.querySelector('#coach-3d-host');
    renderCoach3DView(host3d, state, {
      onOpen2DCoach: (coachName) => {
        setCoachViewMode('2D');
        railwayStore.selectCoach(coachName);
      },
    });
    return;
  }

  dispose3DScene();

  const interiorHtml =
    config.layoutType === 'CABIN_COUPE'
      ? render1ALayout(activeCoach, config, selectedBerthNo, t)
      : renderBayLayout(activeCoach, config, selectedBerthNo, t);

  container.innerHTML = `
    ${headerHtml}

    <div class="coach-selector-scroll" role="tablist" aria-label="${escapeHtml(t.phase3.selectCoach)}">
      ${coaches
        .map((c) => {
          const isActive = c.coachName === activeCoach.coachName;
          return `
            <button
              type="button"
              role="tab"
              aria-selected="${isActive ? 'true' : 'false'}"
              class="coach-tab ${isActive ? 'coach-tab--active' : ''}"
              data-select-coach="${escapeHtml(c.coachName)}"
            >
              <span class="mono">${escapeHtml(c.coachName)}</span>
              <span>(${escapeHtml(c.classCode)})</span>
              <span class="coach-tab__badge">${escapeHtml(c.vacantCount)}/${escapeHtml(c.totalBerths)}</span>
            </button>
          `;
        })
        .join('')}
    </div>

    <div class="coach-toolbar">
      <div class="coach-legend" aria-label="Berth status legend">
        <span class="legend-item"><span class="legend-swatch swatch--FULL"></span>${escapeHtml(t.status.FULL)}</span>
        <span class="legend-item"><span class="legend-swatch swatch--PARTIAL"></span>${escapeHtml(t.status.PARTIAL)}</span>
        <span class="legend-item"><span class="legend-swatch swatch--OCCUPIED"></span>${escapeHtml(t.status.OCCUPIED)}</span>
        <span class="legend-item"><span class="legend-swatch swatch--UNKNOWN"></span>${escapeHtml(t.status.UNKNOWN)}</span>
      </div>

      <div class="zoom-controls">
        <button type="button" class="zoom-btn" data-zoom="out" aria-label="${escapeHtml(t.phase3.zoomOut)}">${ICONS.zoomOut}</button>
        <button type="button" class="zoom-btn" data-zoom="reset" aria-label="${escapeHtml(t.phase3.zoomReset)}">${Math.round(zoomLevel * 100)}%</button>
        <button type="button" class="zoom-btn" data-zoom="in" aria-label="${escapeHtml(t.phase3.zoomIn)}">${ICONS.zoomIn}</button>
      </div>
    </div>

    <div class="coach-viewport">
      <div class="coach-shell" style="transform: scale(${zoomLevel});">
        <div class="coach-end-strip">
          <span>ENTRY / EXIT</span>
          <span>${escapeHtml((config.facilities?.top ?? []).join(' • '))}</span>
          <span>ENTRY / EXIT</span>
        </div>

        ${interiorHtml}

        <div class="coach-end-strip">
          <span>ENTRY / EXIT</span>
          <span>${escapeHtml((config.facilities?.bottom ?? []).join(' • '))}</span>
          <span>ENTRY / EXIT</span>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-coach-view-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setCoachViewMode(btn.getAttribute('data-coach-view-mode'));
      renderCoachVisualizer(container, railwayStore.getState());
    });
  });

  container.querySelectorAll('[data-select-coach]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const name = tab.getAttribute('data-select-coach');
      if (name) railwayStore.selectCoach(name);
    });
  });

  container.querySelectorAll('[data-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.getAttribute('data-zoom');
      if (action === 'in') zoomLevel = Math.min(1.25, Number((zoomLevel + 0.1).toFixed(2)));
      else if (action === 'out') zoomLevel = Math.max(0.75, Number((zoomLevel - 0.1).toFixed(2)));
      else zoomLevel = 1;
      renderCoachVisualizer(container, railwayStore.getState());
    });
  });

  container.querySelectorAll('[data-berth-no]').forEach((cell) => {
    cell.addEventListener('click', () => {
      const num = Number(cell.getAttribute('data-berth-no'));
      const berth = activeCoach.berths.find((b) => b.berthNo === num) ?? null;
      if (berth) {
        railwayStore.selectBerth({
          ...berth,
          coachName: activeCoach.coachName,
          classCode: activeCoach.classCode,
        });
      }
    });
  });
}

export function renderBerthDetailsDrawer(container, state) {
  const berth = state.selectedBerth;
  if (!berth) {
    container.innerHTML = '';
    return;
  }

  const t = getTranslation(state.language);
  const statusText = t.status[berth.status] ?? berth.status;
  const typeText = t.berthTypes[berth.type] ?? berth.type;

  container.innerHTML = `
    <div class="drawer-backdrop" id="berth-drawer-backdrop" role="dialog" aria-modal="true" aria-labelledby="berth-drawer-title">
      <div class="drawer-panel">
        <div class="drawer-header">
          <div>
            <h3 id="berth-drawer-title" class="section-heading">
              ${escapeHtml(t.phase3.berthDetailsTitle)} &mdash; #${escapeHtml(berth.berthNo)}
            </h3>
            <span class="rake-class">${escapeHtml(berth.coachName ?? '')} (${escapeHtml(berth.classCode ?? '')})</span>
          </div>
          <button type="button" class="drawer-close" id="btn-close-drawer" aria-label="${escapeHtml(t.phase3.closeDrawer)}">
            ${ICONS.close}
          </button>
        </div>

        <div class="drawer-rows">
          <div class="drawer-row">
            <span class="drawer-row__label">${escapeHtml(t.table.berthNo)}</span>
            <span class="drawer-row__value">${escapeHtml(berth.berthNo)}</span>
          </div>
          <div class="drawer-row">
            <span class="drawer-row__label">${escapeHtml(t.table.berthType)}</span>
            <span class="drawer-row__value">${escapeHtml(typeText)}</span>
          </div>
          ${
            berth.cabinLabel
              ? `
                <div class="drawer-row">
                  <span class="drawer-row__label">${escapeHtml(t.phase3.cabinLabel)}</span>
                  <span class="drawer-row__value">${escapeHtml(berth.cabinLabel)}</span>
                </div>
              `
              : ''
          }
          <div class="drawer-row">
            <span class="drawer-row__label">${escapeHtml(t.table.status)}</span>
            <span class="drawer-row__value">${escapeHtml(statusText)}</span>
          </div>
          <div class="drawer-row">
            <span class="drawer-row__label">${escapeHtml(t.table.vacantFrom)}</span>
            <span class="drawer-row__value">${escapeHtml(berth.from)}</span>
          </div>
          <div class="drawer-row">
            <span class="drawer-row__label">${escapeHtml(t.table.vacantTo)}</span>
            <span class="drawer-row__value">${escapeHtml(berth.to)}</span>
          </div>
          <div class="drawer-row">
            <span class="drawer-row__label">${escapeHtml(t.phase3.routeSegmentLabel)}</span>
            <span class="drawer-row__value">${escapeHtml(berth.from)} &rarr; ${escapeHtml(berth.to)}</span>
          </div>
          ${
            berth.coachPosition !== undefined
              ? `
                <div class="drawer-row">
                  <span class="drawer-row__label">${escapeHtml(t.phase3.coachPositionLabel)}</span>
                  <span class="drawer-row__value">#${escapeHtml(berth.coachPosition)}</span>
                </div>
              `
              : ''
          }
        </div>
      </div>
    </div>
  `;

  const closeBtn = container.querySelector('#btn-close-drawer');
  const backdrop = container.querySelector('#berth-drawer-backdrop');

  if (closeBtn) {
    closeBtn.addEventListener('click', () => railwayStore.selectBerth(null));
  }
  if (backdrop) {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        railwayStore.selectBerth(null);
      }
    });
  }
}
