import { getLocalTodayISO } from '../utils/date.js';
import { escapeHtml } from '../utils/dom.js';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

let inspectorTab = 'timeline'; // 'timeline' | 'coach' | 'delay'
let inspectorCollapsed = false;

export function setInspectorTab(tab) {
  inspectorTab = tab;
}

export function formatDelayPill(delayMinutes) {
  const m = Number(delayMinutes ?? 0);
  if (!Number.isFinite(m) || m <= 0) return { label: 'ON TIME', cls: 'insp-delay-pill--ontime' };
  if (m < 60) return { label: `${Math.round(m)}M LATE`, cls: 'insp-delay-pill--late' };
  const h = Math.floor(m / 60);
  const rem = Math.round(m % 60);
  return {
    label: rem > 0 ? `${h}H ${rem}M LATE` : `${h}H LATE`,
    cls: 'insp-delay-pill--late',
  };
}

export function formatRelativeUpdated(iso) {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'Updated just now';
  if (diffSec < 3600) return `Updated ${Math.floor(diffSec / 60)}m ago`;
  return `Updated ${Math.floor(diffSec / 3600)}h ago`;
}

export function renderTrainInspector(
  container,
  {
    trainData,
    date,
    showAllHalts = true,
    autoRefresh = false,
    onClose,
    onRefresh,
    onToggleHalts,
    onToggleAutoRefresh,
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
  const allStops = Array.isArray(schedule.route) ? schedule.route : [];
  const routeStops = showAllHalts
    ? allStops
    : allStops.filter((s, i) => i === 0 || i === allStops.length - 1 || s.isHalt !== false);

  const runDays = Array.isArray(schedule.runningDays)
    ? schedule.runningDays.map((d) => String(d).slice(0, 3).toLowerCase())
    : [];

  const totalDist =
    schedule.distanceKm ??
    (allStops.length > 0 ? allStops[allStops.length - 1].distanceKm : '-');
  const duration = schedule.duration || '-';
  const halts = allStops.length || schedule.halts || '-';
  const avgSpeed = schedule.avgSpeed || (live.speedKmh ? `${live.speedKmh} km/h` : '-');
  const maxSpeed = schedule.maxSpeed || '-';
  const returnTrain = schedule.returnTrain || '';
  const currentStn = live.currentStation || schedule.currentStation || 'In Transit';
  const currentStnLabel = live.currentStationName || currentStn;
  const delayMin = Number(live.delayMinutes ?? 0);
  const delayPill = formatDelayPill(delayMin);
  const statusVerb = live.isHalt ? 'At' : live.status === 'DEPARTED' ? 'Departed' : 'At';
  const relUpdated = formatRelativeUpdated(trainData.lastUpdatedAt);
  const exceptions = Array.isArray(trainData.exceptions) ? trainData.exceptions : [];

  const exceptionBanner =
    exceptions.length > 0
      ? `<div class="insp-exception-banner" role="alert">
          ${exceptions
            .map((ex) => {
              const type = String(ex.type || 'ALERT').replace(/_/g, ' ');
              const msg = ex.message || ex.description || ex.reason || '';
              return `<div class="insp-exception-item"><strong>${escapeHtml(type)}</strong>${msg ? ` &mdash; ${escapeHtml(msg)}` : ''}</div>`;
            })
            .join('')}
        </div>`
      : '';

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
      ${exceptionBanner}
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
        <button type="button" class="insp-halts-toggle" id="insp-halts-toggle" title="Toggle all intermediate halts vs major halts">
          ${showAllHalts ? 'ALL HALTS' : 'MAJOR HALTS'} &middot; ${escapeHtml(date || getLocalTodayISO())}
        </button>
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
                  const arrLate = Number(stop.arrivalDelay ?? 0) > 0;
                  const depLate = Number(stop.departureDelay ?? 0) > 0;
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
                        ${
                          stop.expectedArrival
                            ? `<span class="mono ${arrLate ? 'insp-time-live' : 'insp-time-ontime'}">${escapeHtml(stop.expectedArrival)}</span>`
                            : ''
                        }
                      </div>

                      <div class="insp-rail-track" aria-hidden="true">
                        ${
                          isCurrent
                            ? `<span class="insp-rail-train" title="Current Train Position">&#128646;</span>`
                            : `<span class="insp-rail-node ${stop.isHalt === false ? 'insp-rail-node--pass' : ''}"></span>`
                        }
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
                        ${
                          stop.expectedDeparture
                            ? `<span class="mono ${depLate ? 'insp-time-live' : 'insp-time-ontime'}">${escapeHtml(stop.expectedDeparture)}</span>`
                            : ''
                        }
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
        <div class="insp-footer-meta">
          <div class="insp-footer-status">${escapeHtml(statusVerb)} ${escapeHtml(currentStnLabel)}</div>
          <div class="insp-footer-sub">
            <span class="insp-delay-pill ${delayPill.cls}">${escapeHtml(delayPill.label)}</span>
            <span>${escapeHtml(trainData.source === 'live' ? (relUpdated || 'Live RailRadar Data') : trainData.diagnostic || 'Sample / Fallback Mode')}</span>
            ${trainData.locoType ? `<span class="insp-loco-chip mono">${escapeHtml(trainData.locoType)}</span>` : ''}
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:0.35rem;">
          <button type="button" class="insp-auto-btn ${autoRefresh ? 'insp-auto-btn--active' : ''}" id="insp-auto-btn" title="Auto-refresh every 45s (pauses when tab is hidden)">
            ${autoRefresh ? 'AUTO' : 'OFF'}
          </button>
          <button type="button" class="insp-refresh-btn" id="insp-refresh-btn" title="Refresh Live Status">&#8635;</button>
        </div>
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
  container.querySelector('#insp-auto-btn')?.addEventListener('click', onToggleAutoRefresh);
  container.querySelector('#insp-halts-toggle')?.addEventListener('click', onToggleHalts);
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
        showAllHalts,
        autoRefresh,
        onClose,
        onRefresh,
        onToggleHalts,
        onToggleAutoRefresh,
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
