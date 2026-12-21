import { getTranslation } from '../i18n/index.js';
import { fetchChartWithMode, fetchTrainsBetweenWithMode } from '../services/apiClient.js';
import {
  DEMO_TRAINS,
  getDemoChart,
  searchDemoTrainsByQuery,
} from '../services/demoData.js';
import { railwayStore } from '../state/store.js';
import { escapeHtml } from '../utils/dom.js';
import { ICONS } from '../utils/icons.js';
import { validateChartQuery } from '../utils/validators.js';
import { renderCalendarPopover } from './datePicker.js';

const ALL_WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

let fieldErrors = {};
let activeSearchTab = 'byTrain'; // 'byTrain' | 'betweenStations'
let showTrainAutocomplete = false;
let showCalendarPopover = false;
let betweenState = {
  from: 'PNBE',
  to: 'NDLS',
  quota: 'GN',
  results: [],
  searched: false,
};

export function loadDemoChart(trainNo = '12393', boardingStation = 'PNBE') {
  const current = railwayStore.getState();
  const date = current.query.date;
  fieldErrors = {};
  showTrainAutocomplete = false;
  showCalendarPopover = false;
  railwayStore.setDataMode('DEMO');
  railwayStore.setQuery({ trainNo, boardingStation, date });
  railwayStore.setLoading(false);
  railwayStore.setChartData(getDemoChart({ trainNo, date, boardingStation }));
}

export async function executeChartSearch(rawQuery) {
  const validation = validateChartQuery(rawQuery);
  fieldErrors = validation.errors;
  showTrainAutocomplete = false;
  showCalendarPopover = false;

  if (!validation.valid) {
    railwayStore.setError({
      code: validation.errors.boardingStation ? 'INVALID_STATION_CODE' : 'INVALID_INPUT',
      message: '',
      retryable: false,
    });
    return;
  }

  const state = railwayStore.getState();
  const { trainNo, date, boardingStation } = validation.normalized;
  railwayStore.setQuery({ trainNo, date, boardingStation });
  railwayStore.setError(null);

  if (state.dataMode === 'DEMO') {
    const { data } = await fetchChartWithMode({
      query: { trainNo, date, boardingStation },
      dataMode: 'DEMO',
      fallbackEnabled: state.fallbackEnabled,
    });
    railwayStore.setChartData(data);
    return;
  }

  railwayStore.setLoading(true);
  try {
    const result = await fetchChartWithMode({
      query: { trainNo, date, boardingStation },
      dataMode: state.dataMode,
      fallbackEnabled: state.fallbackEnabled,
    });
    railwayStore.setDataMode(result.mode);
    railwayStore.setChartData(result.data);
  } catch (err) {
    railwayStore.setError({
      code: err?.code ?? 'API_UNAVAILABLE',
      message: '',
      retryable: true,
      statusCode: err?.statusCode,
    });
  } finally {
    railwayStore.setLoading(false);
  }
}

export function renderSearchPanel(container, state) {
  const t = getTranslation(state.language);
  const { query, isLoading } = state;

  const matchedTrain = DEMO_TRAINS.find((tr) => tr.trainNo === query.trainNo);
  const autocompleteMatches = showTrainAutocomplete
    ? searchDemoTrainsByQuery(query.trainNo)
    : [];

  const runningDaysHtml = matchedTrain
    ? `
      <div class="running-days-strip" aria-label="Running days">
        ${ALL_WEEKDAYS.map((day) => {
          const runs = matchedTrain.runningDays.includes(day);
          return `<span class="day-pill ${runs ? 'day-pill--active' : ''}">${day}</span>`;
        }).join('')}
      </div>
    `
    : '';

  const boardingControlHtml = matchedTrain
    ? `
      <select
        id="input-station-code"
        name="boardingStation"
        class="field-input ${fieldErrors.boardingStation ? 'field-input--error' : ''}"
      >
        ${matchedTrain.route
          .filter((s) => s.departure !== 'Dest')
          .map((stop) => {
            const selected =
              (query.boardingStation || matchedTrain.defaultStation) === stop.code
                ? 'selected'
                : '';
            return `<option value="${escapeHtml(stop.code)}" ${selected}>${escapeHtml(stop.code)} - ${escapeHtml(stop.name)} | ${escapeHtml(stop.departure)} Hrs</option>`;
          })
          .join('')}
      </select>
    `
    : `
      <input
        id="input-station-code"
        name="boardingStation"
        type="text"
        maxlength="5"
        placeholder="PNBE"
        value="${escapeHtml(query.boardingStation)}"
        class="field-input ${fieldErrors.boardingStation ? 'field-input--error' : ''}"
        style="text-transform: uppercase;"
        autocomplete="off"
      />
    `;

  container.innerHTML = `
    <div class="panel-header-row" style="margin-bottom: 0.75rem;">
      <h2 class="section-heading">
        ${ICONS.search}
        <span>${escapeHtml(t.nav.search)}</span>
      </h2>

      <div class="search-tabs" role="tablist" aria-label="Search mode">
        <button
          type="button"
          role="tab"
          aria-selected="${activeSearchTab === 'byTrain' ? 'true' : 'false'}"
          class="search-tab-btn ${activeSearchTab === 'byTrain' ? 'search-tab-btn--active' : ''}"
          data-search-tab="byTrain"
        >
          ${escapeHtml(t.phase5.tabByTrain)}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="${activeSearchTab === 'betweenStations' ? 'true' : 'false'}"
          class="search-tab-btn ${activeSearchTab === 'betweenStations' ? 'search-tab-btn--active' : ''}"
          data-search-tab="betweenStations"
        >
          ${escapeHtml(t.phase5.tabBetweenStations)}
        </button>
      </div>
    </div>

    ${
      activeSearchTab === 'byTrain'
        ? `
          <form id="chart-search-form" class="search-form" novalidate>
            <div class="field-group autocomplete-wrap">
              <label class="field-label" for="input-train-no">${escapeHtml(t.search.trainNumber)}</label>
              <input
                id="input-train-no"
                name="trainNo"
                type="text"
                inputmode="numeric"
                maxlength="5"
                placeholder="${escapeHtml(t.phase5.trainSearchPlaceholder)}"
                value="${escapeHtml(query.trainNo)}"
                class="field-input ${fieldErrors.trainNo ? 'field-input--error' : ''}"
                autocomplete="off"
              />
              ${
                showTrainAutocomplete && autocompleteMatches.length > 0
                  ? `
                    <div class="autocomplete-list" role="listbox" aria-label="Train suggestions">
                      ${autocompleteMatches
                        .map(
                          (tr) => `
                            <button
                              type="button"
                              class="autocomplete-item"
                              role="option"
                              data-pick-train="${escapeHtml(tr.trainNo)}"
                              data-pick-station="${escapeHtml(tr.defaultStation)}"
                            >
                              <span><strong class="mono">${escapeHtml(tr.trainNo)}</strong> &mdash; ${escapeHtml(tr.trainName)}</span>
                              <span class="rake-class">${escapeHtml(tr.defaultStation)} &rarr; ${escapeHtml(tr.destination)}</span>
                            </button>
                          `
                        )
                        .join('')}
                    </div>
                  `
                  : ''
              }
              ${runningDaysHtml}
              ${fieldErrors.trainNo ? `<span class="field-error">${escapeHtml(t.errors[fieldErrors.trainNo])}</span>` : ''}
            </div>

            <div class="field-group datepicker-wrap">
              <label class="field-label" for="input-journey-date">${escapeHtml(t.search.journeyDate)}</label>
              <div style="display: flex; gap: 0.35rem;">
                <input
                  id="input-journey-date"
                  name="date"
                  type="date"
                  value="${escapeHtml(query.date)}"
                  class="field-input ${fieldErrors.date ? 'field-input--error' : ''}"
                />
                <button
                  type="button"
                  id="btn-toggle-calendar"
                  class="btn btn-secondary"
                  style="padding: 0.55rem 0.7rem;"
                  aria-label="${escapeHtml(t.phase5.openCalendar)}"
                >
                  ${ICONS.calendar}
                </button>
              </div>
              <div id="calendar-popover-host"></div>
              ${fieldErrors.date ? `<span class="field-error">${escapeHtml(t.errors[fieldErrors.date])}</span>` : ''}
            </div>

            <div class="field-group">
              <label class="field-label" for="input-station-code">${escapeHtml(t.search.boardingStation)}</label>
              ${boardingControlHtml}
              ${fieldErrors.boardingStation ? `<span class="field-error">${escapeHtml(t.errors[fieldErrors.boardingStation])}</span>` : ''}
            </div>

            <div class="search-actions">
              <button type="submit" class="btn btn-primary" ${isLoading ? 'disabled' : ''}>
                ${ICONS.search}
                <span>${escapeHtml(t.search.searchChart)}</span>
              </button>
              <button type="button" id="btn-load-demo" class="btn btn-secondary" ${isLoading ? 'disabled' : ''}>
                ${ICONS.sparkles}
                <span>${escapeHtml(t.search.loadDemo)}</span>
              </button>
            </div>
          </form>
        `
        : `
          <form id="between-stations-form" class="between-form" novalidate>
            <div class="field-group">
              <label class="field-label" for="input-between-from">${escapeHtml(t.phase5.fromStation)}</label>
              <input
                id="input-between-from"
                type="text"
                maxlength="5"
                value="${escapeHtml(betweenState.from)}"
                class="field-input"
                style="text-transform: uppercase;"
              />
            </div>

            <button type="button" id="btn-swap-stations" class="swap-btn" aria-label="${escapeHtml(t.phase5.swapStations)}">&#8645;</button>

            <div class="field-group">
              <label class="field-label" for="input-between-to">${escapeHtml(t.phase5.toStation)}</label>
              <input
                id="input-between-to"
                type="text"
                maxlength="5"
                value="${escapeHtml(betweenState.to)}"
                class="field-input"
                style="text-transform: uppercase;"
              />
            </div>

            <div class="field-group">
              <label class="field-label" for="input-between-date">${escapeHtml(t.search.journeyDate)}</label>
              <input
                id="input-between-date"
                type="date"
                value="${escapeHtml(query.date)}"
                class="field-input"
              />
            </div>

            <div class="field-group">
              <label class="field-label" for="input-between-quota">${escapeHtml(t.phase5.quotaLabel)}</label>
              <select id="input-between-quota" class="field-input">
                ${['GN', 'TQ', 'LD', 'SS']
                  .map(
                    (q) =>
                      `<option value="${q}" ${betweenState.quota === q ? 'selected' : ''}>${q}</option>`
                  )
                  .join('')}
              </select>
            </div>

            <button type="submit" class="btn btn-primary">${escapeHtml(t.phase5.getTrains)}</button>
          </form>

          ${
            betweenState.searched
              ? `
                <div class="between-results">
                  ${
                    betweenState.results.length === 0
                      ? `<div class="table-empty">${escapeHtml(t.phase5.noTrainsFound)}</div>`
                      : betweenState.results
                          .map(
                            (tr) => `
                              <div class="train-result-card">
                                <div>
                                  <div class="train-title-meta">
                                    <span class="train-no-pill">${escapeHtml(tr.trainNo)}</span>
                                    <strong>${escapeHtml(tr.trainName)}</strong>
                                  </div>
                                  <div class="train-submeta">
                                    <span>${escapeHtml(tr.from.code)} (${escapeHtml(tr.from.departure)}) &rarr; ${escapeHtml(tr.to.code)} (${escapeHtml(tr.to.arrival)})</span>
                                    ${tr.travelTime ? `<span>Duration: <strong class="mono">${escapeHtml(tr.travelTime)}h</strong></span>` : ''}
                                    <span>Classes: <strong class="mono">${escapeHtml((tr.classes || []).join(', '))}</strong></span>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  class="btn btn-secondary"
                                  data-select-between-train="${escapeHtml(tr.trainNo)}"
                                  data-select-between-station="${escapeHtml(tr.from.code)}"
                                >
                                  ${escapeHtml(t.phase5.selectTrainHint)}
                                </button>
                              </div>
                            `
                          )
                          .join('')
                  }
                </div>
              `
              : ''
          }
        `
    }

    <div class="quick-demos">
      <span>${escapeHtml(t.dashboard.quickDemoLabel)}</span>
      ${DEMO_TRAINS.map(
        (tr) => `
          <button
            type="button"
            class="chip-btn"
            data-demo-train="${escapeHtml(tr.trainNo)}"
            data-demo-station="${escapeHtml(tr.defaultStation)}"
          >
            ${escapeHtml(tr.trainNo)} &middot; ${escapeHtml(tr.defaultStation)}
          </button>
        `
      ).join('')}
    </div>
  `;

  container.querySelectorAll('[data-search-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      activeSearchTab = tabBtn.getAttribute('data-search-tab');
      renderSearchPanel(container, railwayStore.getState());
    });
  });

  if (activeSearchTab === 'byTrain') {
    const form = container.querySelector('#chart-search-form');
    const trainInput = container.querySelector('#input-train-no');
    const dateInput = container.querySelector('#input-journey-date');
    const stationInput = container.querySelector('#input-station-code');

    if (trainInput) {
      trainInput.addEventListener('focus', () => {
        if (!showTrainAutocomplete) {
          showTrainAutocomplete = true;
          renderSearchPanel(container, railwayStore.getState());
          const next = container.querySelector('#input-train-no');
          next?.focus();
        }
      });

      trainInput.addEventListener('input', (e) => {
        const val = e.target.value;
        const pos = e.target.selectionStart ?? val.length;
        showTrainAutocomplete = true;
        railwayStore.setQuery({ trainNo: val });
        const next = container.querySelector('#input-train-no');
        if (next) {
          next.focus();
          next.setSelectionRange(pos, pos);
        }
      });
    }

    container.querySelectorAll('[data-pick-train]').forEach((item) => {
      item.addEventListener('click', () => {
        const tr = item.getAttribute('data-pick-train');
        const st = item.getAttribute('data-pick-station');
        showTrainAutocomplete = false;
        railwayStore.setQuery({ trainNo: tr, boardingStation: st });
      });
    });

    const calBtn = container.querySelector('#btn-toggle-calendar');
    const calHost = container.querySelector('#calendar-popover-host');
    if (calBtn && calHost) {
      calBtn.addEventListener('click', () => {
        showCalendarPopover = !showCalendarPopover;
        if (showCalendarPopover) {
          renderCalendarPopover(calHost, {
            selectedDate: railwayStore.getState().query.date,
            t,
            onSelect: (pickedDate) => {
              showCalendarPopover = false;
              railwayStore.setQuery({ date: pickedDate });
            },
            onClose: () => {
              showCalendarPopover = false;
              calHost.innerHTML = '';
            },
          });
        } else {
          calHost.innerHTML = '';
        }
      });
    }

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        executeChartSearch({
          trainNo: trainInput?.value ?? '',
          date: dateInput?.value ?? '',
          boardingStation: stationInput?.value ?? '',
        });
      });
    }

    const demoBtn = container.querySelector('#btn-load-demo');
    if (demoBtn) {
      demoBtn.addEventListener('click', () => loadDemoChart('12393', 'PNBE'));
    }
  } else {
    const betweenForm = container.querySelector('#between-stations-form');
    const fromInput = container.querySelector('#input-between-from');
    const toInput = container.querySelector('#input-between-to');
    const dateInput = container.querySelector('#input-between-date');
    const quotaSelect = container.querySelector('#input-between-quota');
    const swapBtn = container.querySelector('#btn-swap-stations');

    if (swapBtn) {
      swapBtn.addEventListener('click', () => {
        const prevFrom = fromInput?.value ?? betweenState.from;
        const prevTo = toInput?.value ?? betweenState.to;
        betweenState = { ...betweenState, from: prevTo, to: prevFrom };
        renderSearchPanel(container, railwayStore.getState());
      });
    }

    if (betweenForm) {
      betweenForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const from = (fromInput?.value ?? '').trim().toUpperCase();
        const to = (toInput?.value ?? '').trim().toUpperCase();
        const quota = quotaSelect?.value ?? 'GN';
        const selectedDate = dateInput?.value || railwayStore.getState().query.date;
        if (dateInput?.value) {
          railwayStore.setQuery({ date: dateInput.value });
        }

        const currentState = railwayStore.getState();
        try {
          const result = await fetchTrainsBetweenWithMode({
            from,
            to,
            date: selectedDate,
            dataMode: currentState.dataMode,
            fallbackEnabled: currentState.fallbackEnabled,
          });
          railwayStore.setDataMode(result.mode);
          betweenState = {
            from,
            to,
            quota,
            results: result.trains,
            searched: true,
          };
          renderSearchPanel(container, railwayStore.getState());
        } catch {
          betweenState = {
            from,
            to,
            quota,
            results: [],
            searched: true,
          };
          renderSearchPanel(container, railwayStore.getState());
        }
      });
    }

    container.querySelectorAll('[data-select-between-train]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tr = btn.getAttribute('data-select-between-train');
        const st = btn.getAttribute('data-select-between-station');
        const current = railwayStore.getState();
        activeSearchTab = 'byTrain';
        if (current.dataMode === 'DEMO') {
          loadDemoChart(tr, st);
        } else {
          executeChartSearch({
            trainNo: tr,
            date: current.query.date,
            boardingStation: st,
          });
        }
      });
    });
  }

  container.querySelectorAll('[data-demo-train]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const tr = chip.getAttribute('data-demo-train');
      const st = chip.getAttribute('data-demo-station');
      activeSearchTab = 'byTrain';
      loadDemoChart(tr, st);
    });
  });
}
