import { getTranslation } from '../i18n/index.js';
import { escapeHtml } from '../utils/dom.js';
import { ICONS } from '../utils/icons.js';
import { executeChartSearch } from './search.js';

export function renderRouteTimeline(container, state) {
  const chart = state.chartData;
  const route = chart?.route;

  if (!Array.isArray(route) || route.length === 0) {
    container.innerHTML = '';
    container.style.display = 'none';
    return;
  }

  container.style.display = '';
  const t = getTranslation(state.language);

  container.innerHTML = `
    <div class="panel-header-row">
      <h3 class="section-heading">
        ${ICONS.train}
        <span>${escapeHtml(t.phase5.routeTimelineTitle)}</span>
      </h3>
      <span class="pill-status" style="margin-bottom: 0;">
        ${escapeHtml(t.phase5.chartingStationLabel)}: <strong class="mono">${escapeHtml(chart.chartingStation || chart.boardingStation)}</strong>
      </span>
    </div>

    <div class="route-timeline" role="list" aria-label="${escapeHtml(t.phase5.routeTimelineTitle)}">
      ${route
        .map((stop) => {
          const isCurrent = stop.code === chart.boardingStation;
          const isDest = stop.departure === 'Dest';
          return `
            <div class="route-stop ${isCurrent ? 'route-stop--active' : ''}" role="listitem">
              <span class="route-dot" aria-hidden="true"></span>
              <div class="route-stop-main">
                <div class="route-stop-title">
                  <span class="train-no-pill" style="font-size: 0.75rem;">${escapeHtml(stop.code)}</span>
                  <span>${escapeHtml(stop.name)}</span>
                  ${isCurrent ? `<span class="planned-badge">${escapeHtml(t.phase5.activeBoarding)}</span>` : ''}
                </div>
                <div class="route-stop-meta">
                  <span>Arr: <strong class="mono">${escapeHtml(stop.arrival)}</strong></span>
                  <span>Dep: <strong class="mono">${escapeHtml(stop.departure)}</strong></span>
                  <span>Halt: <strong class="mono">${escapeHtml(stop.halt)}</strong></span>
                  <span>Dist: <strong class="mono">${escapeHtml(stop.distanceKm)} km</strong></span>
                  <span>PF: <strong class="mono">${escapeHtml(stop.platform || '-')}</strong></span>
                </div>
              </div>
              <div>
                ${
                  !isCurrent && !isDest
                    ? `<button type="button" class="btn btn-secondary" data-route-station="${escapeHtml(stop.code)}" style="padding: 0.4rem 0.7rem; font-size: 0.72rem;">${escapeHtml(t.phase5.checkVacancyHere)}</button>`
                    : ''
                }
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  container.querySelectorAll('[data-route-station]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const stationCode = btn.getAttribute('data-route-station');
      if (!stationCode) return;
      executeChartSearch({
        trainNo: chart.trainNo,
        date: chart.journeyDate,
        boardingStation: stationCode,
      });
    });
  });
}
