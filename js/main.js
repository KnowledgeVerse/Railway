import { APP_BRAND, PLANNED_MODULES } from './config/app.js';
import { getTranslation } from './i18n/index.js';
import {
  renderBerthDetailsDrawer,
  renderCoachVisualizer,
} from './modules/coachVisualizer.js';
import { renderDashboard } from './modules/dashboard.js';
import { renderDateAvailability } from './modules/dateAvailability.js';
import { renderExceptionsSummary } from './modules/exceptionsSummary.js';
import { renderHeader } from './modules/header.js';
import { renderRakeComposition } from './modules/rakeComposition.js';
import { renderRadarMapSection } from './modules/radarMap.js';
import { renderRouteTimeline } from './modules/routeTimeline.js';
import { executeChartSearch, renderSearchPanel } from './modules/search.js';
import { renderSmartJourneyPanel } from './modules/smartJourneyPanel.js';
import { renderVacantTable } from './modules/vacantTable.js';
import { railwayStore } from './state/store.js';
import { escapeHtml } from './utils/dom.js';
import { ICONS } from './utils/icons.js';

function renderPlannedModules(container, state) {
  const t = getTranslation(state.language);
  container.innerHTML = `
    <h3 class="section-heading">
      ${ICONS.layers}
      <span>${escapeHtml(t.nav.plannedModules)}</span>
    </h3>
    <div class="planned-grid">
      ${PLANNED_MODULES.map((mod) => {
        const title = t.planned?.[mod.key]?.title ?? mod.id;
        return `
          <div class="planned-card" aria-disabled="true">
            <span class="planned-title">${escapeHtml(title)}</span>
            <span class="planned-badge">${escapeHtml(t.planned.badge)}</span>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderFooter(container) {
  container.innerHTML = `
    <span>
      ${escapeHtml(APP_BRAND.name)} &bull; ${escapeHtml(APP_BRAND.subtitle)} &bull;
      <a href="${APP_BRAND.parentUrl}" target="_blank" rel="noopener noreferrer" class="parent-link">
        ${escapeHtml(APP_BRAND.parentUrl)}
      </a>
    </span>
  `;
}

export function renderApp(rootDoc = document) {
  const state = railwayStore.getState();
  const headerEl = rootDoc.getElementById('app-header');
  const searchEl = rootDoc.getElementById('search-section');
  const dashboardEl = rootDoc.getElementById('dashboard-section');
  const dateAvailEl = rootDoc.getElementById('date-availability-section');
  const smartJourneyEl = rootDoc.getElementById('smart-journey-section');
  const rakeEl = rootDoc.getElementById('rake-section');
  const coachVizEl = rootDoc.getElementById('coach-visualizer-section');
  const vacantTableEl = rootDoc.getElementById('vacant-table-section');
  const radarEl = rootDoc.getElementById('radar-map-section');
  const routeEl = rootDoc.getElementById('route-timeline-section');
  const exceptionsEl = rootDoc.getElementById('exceptions-summary-section');
  const plannedEl = rootDoc.getElementById('planned-modules-section');
  const footerEl = rootDoc.getElementById('app-footer');
  const drawerEl = rootDoc.getElementById('berth-drawer-root');

  if (headerEl) renderHeader(headerEl, state);
  if (searchEl) renderSearchPanel(searchEl, state);
  if (dashboardEl) renderDashboard(dashboardEl, state);
  if (dateAvailEl) renderDateAvailability(dateAvailEl, state);
  if (smartJourneyEl) renderSmartJourneyPanel(smartJourneyEl, state);
  if (rakeEl) renderRakeComposition(rakeEl, state);
  if (coachVizEl) renderCoachVisualizer(coachVizEl, state);
  if (vacantTableEl) renderVacantTable(vacantTableEl, state);
  if (radarEl) renderRadarMapSection(radarEl, state);
  if (routeEl) renderRouteTimeline(routeEl, state);
  if (exceptionsEl) renderExceptionsSummary(exceptionsEl);
  if (plannedEl) renderPlannedModules(plannedEl, state);
  if (footerEl) renderFooter(footerEl);
  if (drawerEl) renderBerthDetailsDrawer(drawerEl, state);
}

let keyListenerBound = false;

export function bootstrapApp(rootDoc = document) {
  renderApp(rootDoc);

  if (typeof window !== 'undefined' && window.location?.search) {
    const params = new URLSearchParams(window.location.search);
    const urlTrain = params.get('train') || params.get('trainNo');
    const urlDate = params.get('date');
    const urlStation = params.get('station') || params.get('boardingStation') || 'PNBE';
    if (urlTrain && /^\d{5}$/.test(urlTrain.trim())) {
      executeChartSearch({
        trainNo: urlTrain.trim(),
        date: urlDate || railwayStore.getState().query.date,
        boardingStation: urlStation.toUpperCase(),
      });
    }
  }

  if (!keyListenerBound && typeof rootDoc.addEventListener === 'function') {
    rootDoc.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && railwayStore.getState().selectedBerth) {
        railwayStore.selectBerth(null);
      }
    });
    keyListenerBound = true;
  }

  return railwayStore.subscribe(() => renderApp(rootDoc));
}

if (typeof document !== 'undefined' && document.getElementById('app-root')) {
  bootstrapApp(document);
}
