import { getLocalTodayISO } from '../utils/date.js';
import { escapeHtml } from '../utils/dom.js';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

let inspectorTab = 'timeline'; // 'timeline' | 'coach' | 'delay'
let inspectorCollapsed = false;

export function setInspectorTab(tab) {
  inspectorTab = tab;
}

export function renderTrainInspector(
  container,
  {
    trainData,
    date,
    onClose,
    onRefresh,
    onFlyToStation,
    onSelectReturnTrain,
    onOpen3D,
    onFetchCoaches,
    onFetchDelay,
  }
) {
  if (!container) return;
  if (!trainData) {
    container.style.display = 'none';
    container.innerHTML = '';
    return;
  }

  container.style.display = '';
  const live = trainData.live ?? {};
  const schedule = trainData.schedule ?? {};
  const routeStops = Array.isArray(schedule.route) ? schedule.route : [];
  const runDays = Array.isArray(schedule.runningDays)
    ? schedule.runningDays.map((d) => String(d).slice(0, 3).toLowerCase())
    : [];

  const totalDist =
    schedule.distanceKm ??
    (routeStops.length > 0 ? routeStops[routeStops.length - 1].distanceKm : '-');
  const duration = schedule.duration || '-';
  const halts = routeStops.length || schedule.halts || '-';
  const avgSpeed = schedule.avgSpeed || '-';
  const maxSpeed = schedule.maxSpeed || '-';
  const returnTrain = schedule.returnTrain || '';
  const currentStn = live.currentStation || schedule.currentStation || 'In Transit';
  const delayMin = Number(live.delayMinutes ?? 0);
  const statusMsg =
    live.statusMessage || (delayMin > 0 ? `Delayed ${delayMin}m` : 'On Time');

  const bodyContent = (() => {
    if (inspectorTab === 'coach') {
      const coaches = Array.isArray(trainData.coaches) ? trainData.coaches : [];
      return `
        <div class="insp-subview">
          ${
            coaches.length > 0
              ? `<div class="insp-coach-grid">
                  ${coaches
                    .map(
                      (c) => `
                        <div class="insp-coach-chip">
                          <strong class="mono">${escapeHtml(c.coachName || c.code)}</strong>
                          <span>${escapeHtml(c.classCode || '')}</span>
                        </div>
                      `
                    )
                    .join('')}
                </div>`
              : `<div class="insp-empty">Click "Load Coaches" or open the Seat Chart Visualizer for full coach layout.</div>`
          }
          <div style="display:flex;gap:0.5rem;margin-top:0.75rem;flex-wrap:wrap;">
            <button type="button" class="telemetry-link" id="insp-load-coaches">Load Coaches</button>
            <a class="telemetry-link" href="/?train=${encodeURIComponent(trainData.trainNo)}&date=${encodeURIComponent(date || getLocalTodayISO())}">
              Open 2D / 3D Seat Chart
            </a>
          </div>
        </div>
      `;
    }

    if (inspectorTab === 'delay') {
      const dr = trainData.delayReport;
      return `
        <div class="insp-subview">
          ${
            dr
              ? `<div class="insp-stats-grid" style="grid-template-columns:1fr 1fr;">
                  <div class="insp-stat"><span class="insp-stat-lbl">AVG DELAY</span><span class="insp-stat-val">${escapeHtml(dr.avgDelayMinutes ?? delayMin)} min</span></div>
                  <div class="insp-stat"><span class="insp-stat-lbl">CURRENT</span><span class="insp-stat-val">${escapeHtml(delayMin)} min</span></div>
                </div>`
              : `<div class="insp-empty">Delay report ready to fetch from RailRadar.</div>`
          }
          <button type="button" class="telemetry-link" id="insp-load-delay" style="margin-top:0.75rem;">Fetch Delay Report</button>
        </div>
      `;
    }

    return `
      <div class="insp-runs-on">
        <span class="insp-runs-lbl">RUNS ON</span>
        <div class="insp-days-row">
          ${WEEKDAYS.map((day) => {
            const active =
              runDays.length === 0 || runDays.includes(day.toLowerCase());
            return `<span class="insp-day ${active ? 'insp-day--active' : ''}">${day}</span>`;
          }).join('')}
        </div>
      </div>

      <div class="insp-stats-grid">
        <div class="insp-stat"><span class="insp-stat-lbl">DISTANCE</span><span class="insp-stat-val">${escapeHtml(totalDist === '-' ? '-' : `${totalDist} km`)}</span></div>
        <div class="insp-stat"><span class="insp-stat-lbl">DURATION</span><span class="insp-stat-val">${escapeHtml(duration)}</span></div>
        <div class="insp-stat"><span class="insp-stat-lbl">HALTS</span><span class="insp-stat-val">${escapeHtml(halts)}</span></div>
        <div class="insp-stat"><span class="insp-stat-lbl">AVG SPEED</span><span class="insp-stat-val">${escapeHtml(avgSpeed)}</span></div>
        <div class="insp-stat"><span class="insp-stat-lbl">MAX SPEED</span><span class="insp-stat-val">${escapeHtml(maxSpeed)}</span></div>
        <button type="button" class="insp-stat insp-stat--btn" id="insp-return-btn" ${returnTrain ? '' : 'disabled'}>
          <span class="insp-stat-lbl">RETURN</span>
          <span class="insp-stat-val">${escapeHtml(returnTrain || '-')}</span>
        </button>
      </div>

      <div class="insp-timeline-hdr">
        <span>ARRIVAL</span>
        <span>DAY 1 &middot; ${escapeHtml(date || getLocalTodayISO())}</span>
        <span>DEPARTURE</span>
      </div>

      <div class="insp-timeline" role="list">
        ${
          routeStops.length === 0
            ? `<div class="insp-empty">Route stops will populate when live schedule data is returned from RailRadar.</div>`
            : routeStops
                .map((stop) => {
                  const isCurrent =
                    stop.code &&
                    currentStn &&
                    stop.code.toUpperCase() === String(currentStn).toUpperCase();
                  return `
                    <button
                      type="button"
                      class="insp-stop ${isCurrent ? 'insp-stop--current' : ''}"
                      data-insp-station="${escapeHtml(stop.code)}"
                      data-insp-lat="${escapeHtml(stop.lat ?? '')}"
                      data-insp-lng="${escapeHtml(stop.lng ?? '')}"
                      role="listitem"
                    >
                      <div class="insp-stop-time">
                        <span class="mono">${escapeHtml(stop.arrival || '-')}</span>
                        ${stop.expectedArrival ? `<span class="mono insp-time-live">${escapeHtml(stop.expectedArrival)}</span>` : ''}
                      </div>

                      <div class="insp-rail-track" aria-hidden="true">
                        <span class="insp-rail-node ${isCurrent ? 'insp-rail-node--current' : ''}"></span>
                      </div>

                      <div class="insp-stop-info">
                        <div class="insp-stop-name">${escapeHtml(stop.name || stop.code)}</div>
                        <div class="insp-stop-meta">
                          <span class="mono">${escapeHtml(stop.code)}</span>
                          <span>&middot; ${escapeHtml(stop.distanceKm ?? 0)} km</span>
                          ${stop.platform && stop.platform !== '-' ? `<span class="insp-pf">PF ${escapeHtml(stop.platform)}</span>` : ''}
                        </div>
                      </div>

                      <div class="insp-stop-time" style="text-align:right;">
                        <span class="mono">${escapeHtml(stop.departure || '-')}</span>
                        ${stop.expectedDeparture ? `<span class="mono insp-time-live">${escapeHtml(stop.expectedDeparture)}</span>` : ''}
                      </div>
                    </button>
                  `;
                })
                .join('')
        }
      </div>
    `;
  })();

  container.innerHTML = `
    <div class="insp-sidebar ${inspectorCollapsed ? 'insp-sidebar--collapsed' : ''}" aria-label="Train Inspector">
      <button type="button" class="insp-collapse-tab" id="insp-collapse-btn" aria-label="Toggle Inspector">
        ${inspectorCollapsed ? '&rsaquo;' : '&lsaquo;'}
      </button>

      <div class="insp-header">
        <div>
          <div class="insp-train-no mono">${escapeHtml(trainData.trainNo)}</div>
          <div class="insp-train-name">${escapeHtml(schedule.trainName || trainData.trainName || `Train ${trainData.trainNo}`)}</div>
        </div>
        <button type="button" class="mc-close-btn" id="insp-close-btn" aria-label="Close Train Inspector">&#10005;</button>
      </div>

      <div class="insp-actions">
        <button type="button" class="insp-action-btn ${inspectorTab === 'timeline' ? 'insp-action-btn--active' : ''}" data-insp-tab="timeline">Route</button>
        <button type="button" class="insp-action-btn ${inspectorTab === 'coach' ? 'insp-action-btn--active' : ''}" data-insp-tab="coach">Coach</button>
        <button type="button" class="insp-action-btn ${inspectorTab === 'delay' ? 'insp-action-btn--active' : ''}" data-insp-tab="delay">Delay</button>
        <button type="button" class="insp-action-btn" id="insp-open-3d">3D</button>
      </div>

      <div class="insp-scroll">${bodyContent}</div>

      <div class="insp-footer">
        <div>
          <div class="insp-footer-status">At ${escapeHtml(currentStn)} &middot; ${escapeHtml(statusMsg)}</div>
          <div class="insp-footer-sub">${escapeHtml(trainData.source === 'live' ? 'Live RailRadar Data' : trainData.diagnostic || 'Sample / Fallback Mode')}</div>
        </div>
        <button type="button" class="insp-refresh-btn" id="insp-refresh-btn" title="Refresh Live Status">&#8635;</button>
      </div>
    </div>
  `;

  container.querySelector('#insp-close-btn')?.addEventListener('click', onClose);
  container.querySelector('#insp-collapse-btn')?.addEventListener('click', () => {
    inspectorCollapsed = !inspectorCollapsed;
    container
      .querySelector('.insp-sidebar')
      ?.classList.toggle('insp-sidebar--collapsed', inspectorCollapsed);
    const btn = container.querySelector('#insp-collapse-btn');
    if (btn) btn.innerHTML = inspectorCollapsed ? '&rsaquo;' : '&lsaquo;';
  });
  container.querySelector('#insp-refresh-btn')?.addEventListener('click', onRefresh);
  container.querySelector('#insp-open-3d')?.addEventListener('click', onOpen3D);
  container.querySelector('#insp-return-btn')?.addEventListener('click', () => {
    if (returnTrain) onSelectReturnTrain(returnTrain);
  });
  container.querySelector('#insp-load-coaches')?.addEventListener('click', onFetchCoaches);
  container.querySelector('#insp-load-delay')?.addEventListener('click', onFetchDelay);

  container.querySelectorAll('[data-insp-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      inspectorTab = btn.getAttribute('data-insp-tab');
      renderTrainInspector(container, {
        trainData,
        date,
        onClose,
        onRefresh,
        onFlyToStation,
        onSelectReturnTrain,
        onOpen3D,
        onFetchCoaches,
        onFetchDelay,
      });
    });
  });

  container.querySelectorAll('[data-insp-station]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const code = btn.getAttribute('data-insp-station');
      const lat = Number(btn.getAttribute('data-insp-lat'));
      const lng = Number(btn.getAttribute('data-insp-lng'));
      onFlyToStation?.({
        code,
        lat: Number.isFinite(lat) && lat !== 0 ? lat : null,
        lng: Number.isFinite(lng) && lng !== 0 ? lng : null,
      });
    });
  });
}
