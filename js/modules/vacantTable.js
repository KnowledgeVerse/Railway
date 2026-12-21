import { getTranslation } from '../i18n/index.js';
import { railwayStore } from '../state/store.js';
import { escapeHtml } from '../utils/dom.js';
import { ICONS } from '../utils/icons.js';
import { exportFilteredCsv, exportFilteredJson } from './exportService.js';

let tableState = createDefaultTableState();

export function createDefaultTableState() {
  return {
    search: '',
    classFilter: 'ALL',
    coachFilter: 'ALL',
    statusFilter: 'VACANT',
    sortKey: 'coachName',
    sortDir: 'asc',
    page: 1,
    pageSize: 10,
  };
}

export function resetTableState() {
  tableState = createDefaultTableState();
}

export function getTableState() {
  return tableState;
}

export function flattenChartBerths(chartData) {
  const coaches = Array.isArray(chartData?.coaches) ? chartData.coaches : [];
  const rows = [];
  for (const coach of coaches) {
    for (const berth of coach.berths ?? []) {
      rows.push({
        coachName: coach.coachName,
        classCode: coach.classCode,
        berthNo: berth.berthNo,
        type: berth.type,
        cabinLabel: berth.cabinLabel ?? '',
        status: berth.status,
        from: berth.from,
        to: berth.to,
        coachPosition: berth.coachPosition,
      });
    }
  }
  return rows;
}

export function getFilteredAndSortedRecords(chartData, filterState = tableState) {
  const allRows = flattenChartBerths(chartData);
  const q = String(filterState.search ?? '').trim().toLowerCase();

  const filtered = allRows.filter((row) => {
    if (filterState.classFilter !== 'ALL' && row.classCode !== filterState.classFilter) {
      return false;
    }
    if (filterState.coachFilter !== 'ALL' && row.coachName !== filterState.coachFilter) {
      return false;
    }
    if (filterState.statusFilter === 'VACANT') {
      if (row.status !== 'FULL' && row.status !== 'PARTIAL') return false;
    } else if (
      filterState.statusFilter !== 'ALL' &&
      row.status !== filterState.statusFilter
    ) {
      return false;
    }

    if (q) {
      const haystack = [
        row.coachName,
        String(row.berthNo),
        row.type,
        row.classCode,
        row.cabinLabel,
        row.status,
        row.from,
        row.to,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  const dir = filterState.sortDir === 'desc' ? -1 : 1;
  const key = filterState.sortKey;

  filtered.sort((a, b) => {
    const valA = a[key] ?? '';
    const valB = b[key] ?? '';
    if (typeof valA === 'number' && typeof valB === 'number') {
      return (valA - valB) * dir;
    }
    return String(valA).localeCompare(String(valB), undefined, { numeric: true }) * dir;
  });

  return filtered;
}

export function renderVacantTable(container, state) {
  const chart = state.chartData;
  if (!chart || !Array.isArray(chart.coaches) || chart.coaches.length === 0) {
    container.innerHTML = '';
    container.style.display = 'none';
    return;
  }

  container.style.display = '';
  const t = getTranslation(state.language);

  const classes = Array.from(new Set(chart.coaches.map((c) => c.classCode)));
  const coachNames = chart.coaches.map((c) => c.coachName);
  const filtered = getFilteredAndSortedRecords(chart, tableState);

  const totalPages = Math.max(1, Math.ceil(filtered.length / tableState.pageSize));
  if (tableState.page > totalPages) tableState.page = totalPages;

  const startIdx = (tableState.page - 1) * tableState.pageSize;
  const pageRows = filtered.slice(startIdx, startIdx + tableState.pageSize);

  const sortArrow = (key) => {
    if (tableState.sortKey !== key) return '';
    return tableState.sortDir === 'asc' ? ' ▲' : ' ▼';
  };

  container.innerHTML = `
    <div class="export-bar">
      <h3 class="section-heading">
        ${ICONS.layers}
        <span>${escapeHtml(t.nav.vacantTable)} (${filtered.length})</span>
      </h3>

      <div class="export-actions">
        <button type="button" id="btn-export-csv" class="btn btn-secondary" ${filtered.length === 0 ? 'disabled' : ''}>
          ${escapeHtml(t.table.exportCsv)}
        </button>
        <button type="button" id="btn-export-json" class="btn btn-secondary" ${filtered.length === 0 ? 'disabled' : ''}>
          ${escapeHtml(t.table.exportJson)}
        </button>
      </div>
    </div>

    <div class="table-controls">
      <div class="field-group">
        <label class="field-label" for="table-search-input">${escapeHtml(t.nav.search)}</label>
        <input
          id="table-search-input"
          type="text"
          class="table-search-input"
          placeholder="${escapeHtml(t.table.searchPlaceholder)}"
          value="${escapeHtml(tableState.search)}"
        />
      </div>

      <div class="field-group">
        <label class="field-label" for="filter-class">${escapeHtml(t.table.classCode)}</label>
        <select id="filter-class" class="table-select">
          <option value="ALL">${escapeHtml(t.table.allClasses)}</option>
          ${classes
            .map(
              (cls) =>
                `<option value="${escapeHtml(cls)}" ${tableState.classFilter === cls ? 'selected' : ''}>${escapeHtml(cls)}</option>`
            )
            .join('')}
        </select>
      </div>

      <div class="field-group">
        <label class="field-label" for="filter-coach">${escapeHtml(t.table.coach)}</label>
        <select id="filter-coach" class="table-select">
          <option value="ALL">${escapeHtml(t.table.allCoaches)}</option>
          ${coachNames
            .map(
              (name) =>
                `<option value="${escapeHtml(name)}" ${tableState.coachFilter === name ? 'selected' : ''}>${escapeHtml(name)}</option>`
            )
            .join('')}
        </select>
      </div>

      <div class="field-group">
        <label class="field-label" for="filter-status">${escapeHtml(t.table.status)}</label>
        <select id="filter-status" class="table-select">
          <option value="VACANT" ${tableState.statusFilter === 'VACANT' ? 'selected' : ''}>${escapeHtml(t.table.vacantOnly)}</option>
          <option value="ALL" ${tableState.statusFilter === 'ALL' ? 'selected' : ''}>${escapeHtml(t.table.allStatuses)}</option>
          <option value="FULL" ${tableState.statusFilter === 'FULL' ? 'selected' : ''}>${escapeHtml(t.status.FULL)}</option>
          <option value="PARTIAL" ${tableState.statusFilter === 'PARTIAL' ? 'selected' : ''}>${escapeHtml(t.status.PARTIAL)}</option>
          <option value="OCCUPIED" ${tableState.statusFilter === 'OCCUPIED' ? 'selected' : ''}>${escapeHtml(t.status.OCCUPIED)}</option>
          <option value="UNKNOWN" ${tableState.statusFilter === 'UNKNOWN' ? 'selected' : ''}>${escapeHtml(t.status.UNKNOWN)}</option>
        </select>
      </div>

      <button type="button" id="btn-clear-filters" class="btn btn-amber">
        ${escapeHtml(t.table.clearFilters)}
      </button>
    </div>

    <div class="table-scroll">
      ${
        pageRows.length === 0
          ? `<div class="table-empty">${escapeHtml(t.table.noMatchingRecords)}</div>`
          : `
            <table class="berth-table">
              <thead>
                <tr>
                  <th><button type="button" class="sort-btn" data-sort="coachName">${escapeHtml(t.table.coach)}${sortArrow('coachName')}</button></th>
                  <th><button type="button" class="sort-btn" data-sort="berthNo">${escapeHtml(t.table.berthNo)}${sortArrow('berthNo')}</button></th>
                  <th>${escapeHtml(t.table.berthType)}</th>
                  <th><button type="button" class="sort-btn" data-sort="classCode">${escapeHtml(t.table.classCode)}${sortArrow('classCode')}</button></th>
                  <th>${escapeHtml(t.table.cabin)}</th>
                  <th><button type="button" class="sort-btn" data-sort="status">${escapeHtml(t.table.status)}${sortArrow('status')}</button></th>
                  <th><button type="button" class="sort-btn" data-sort="from">${escapeHtml(t.table.vacantFrom)}${sortArrow('from')}</button></th>
                  <th><button type="button" class="sort-btn" data-sort="to">${escapeHtml(t.table.vacantTo)}${sortArrow('to')}</button></th>
                  <th>${escapeHtml(t.table.routeSegment)}</th>
                </tr>
              </thead>
              <tbody>
                ${pageRows
                  .map(
                    (r) => `
                      <tr data-row-coach="${escapeHtml(r.coachName)}" data-row-berth="${escapeHtml(r.berthNo)}">
                        <td class="mono">${escapeHtml(r.coachName)}</td>
                        <td class="mono">${escapeHtml(r.berthNo)}</td>
                        <td>${escapeHtml(t.berthTypes[r.type] ?? r.type)}</td>
                        <td class="mono">${escapeHtml(r.classCode)}</td>
                        <td class="mono">${escapeHtml(r.cabinLabel || '-')}</td>
                        <td><span class="status-pill status-pill--${escapeHtml(r.status)}">${escapeHtml(t.status[r.status] ?? r.status)}</span></td>
                        <td class="mono">${escapeHtml(r.from)}</td>
                        <td class="mono">${escapeHtml(r.to)}</td>
                        <td class="mono">${escapeHtml(r.from)} &rarr; ${escapeHtml(r.to)}</td>
                      </tr>
                    `
                  )
                  .join('')}
              </tbody>
            </table>
          `
      }
    </div>

    <div class="pagination-bar">
      <div>
        ${escapeHtml(t.table.showingCount)}
        <strong class="mono">${filtered.length === 0 ? 0 : startIdx + 1}-${Math.min(startIdx + tableState.pageSize, filtered.length)}</strong>
        ${escapeHtml(t.table.ofCount)}
        <strong class="mono">${filtered.length}</strong>
        ${escapeHtml(t.table.recordsLabel)}
      </div>

      <div class="pagination-controls">
        <label class="field-label" for="page-size-select">${escapeHtml(t.table.rowsPerPage)}</label>
        <select id="page-size-select" class="table-select" style="width: auto;">
          ${[10, 25, 50]
            .map(
              (sz) =>
                `<option value="${sz}" ${tableState.pageSize === sz ? 'selected' : ''}>${sz}</option>`
            )
            .join('')}
        </select>

        <button type="button" id="btn-prev-page" class="zoom-btn" ${tableState.page <= 1 ? 'disabled' : ''}>
          ${escapeHtml(t.table.previous)}
        </button>
        <span class="mono">${tableState.page} / ${totalPages}</span>
        <button type="button" id="btn-next-page" class="zoom-btn" ${tableState.page >= totalPages ? 'disabled' : ''}>
          ${escapeHtml(t.table.next)}
        </button>
      </div>
    </div>
  `;

  const searchInput = container.querySelector('#table-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const val = e.target.value;
      const pos = e.target.selectionStart ?? val.length;
      tableState = { ...tableState, search: val, page: 1 };
      renderVacantTable(container, railwayStore.getState());
      const nextInput = container.querySelector('#table-search-input');
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(pos, pos);
      }
    });
  }

  const classSelect = container.querySelector('#filter-class');
  if (classSelect) {
    classSelect.addEventListener('change', (e) => {
      tableState = { ...tableState, classFilter: e.target.value, page: 1 };
      renderVacantTable(container, railwayStore.getState());
    });
  }

  const coachSelect = container.querySelector('#filter-coach');
  if (coachSelect) {
    coachSelect.addEventListener('change', (e) => {
      tableState = { ...tableState, coachFilter: e.target.value, page: 1 };
      renderVacantTable(container, railwayStore.getState());
    });
  }

  const statusSelect = container.querySelector('#filter-status');
  if (statusSelect) {
    statusSelect.addEventListener('change', (e) => {
      tableState = { ...tableState, statusFilter: e.target.value, page: 1 };
      renderVacantTable(container, railwayStore.getState());
    });
  }

  const clearBtn = container.querySelector('#btn-clear-filters');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      resetTableState();
      renderVacantTable(container, railwayStore.getState());
    });
  }

  container.querySelectorAll('[data-sort]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-sort');
      const nextDir =
        tableState.sortKey === key && tableState.sortDir === 'asc' ? 'desc' : 'asc';
      tableState = { ...tableState, sortKey: key, sortDir: nextDir, page: 1 };
      renderVacantTable(container, railwayStore.getState());
    });
  });

  const pageSizeSelect = container.querySelector('#page-size-select');
  if (pageSizeSelect) {
    pageSizeSelect.addEventListener('change', (e) => {
      tableState = { ...tableState, pageSize: Number(e.target.value), page: 1 };
      renderVacantTable(container, railwayStore.getState());
    });
  }

  const prevBtn = container.querySelector('#btn-prev-page');
  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      if (tableState.page > 1) {
        tableState = { ...tableState, page: tableState.page - 1 };
        renderVacantTable(container, railwayStore.getState());
      }
    });
  }

  const nextBtn = container.querySelector('#btn-next-page');
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      if (tableState.page < totalPages) {
        tableState = { ...tableState, page: tableState.page + 1 };
        renderVacantTable(container, railwayStore.getState());
      }
    });
  }

  const csvBtn = container.querySelector('#btn-export-csv');
  if (csvBtn) {
    csvBtn.addEventListener('click', () => exportFilteredCsv(filtered, chart));
  }

  const jsonBtn = container.querySelector('#btn-export-json');
  if (jsonBtn) {
    jsonBtn.addEventListener('click', () => exportFilteredJson(filtered, chart));
  }

  container.querySelectorAll('tbody tr[data-row-coach]').forEach((rowEl) => {
    rowEl.addEventListener('click', () => {
      const coachName = rowEl.getAttribute('data-row-coach');
      const berthNo = Number(rowEl.getAttribute('data-row-berth'));
      const coach = chart.coaches.find((c) => c.coachName === coachName);
      const berth = coach?.berths.find((b) => b.berthNo === berthNo);
      if (coach && berth) {
        railwayStore.selectCoach(coach.coachName);
        railwayStore.selectBerth({
          ...berth,
          coachName: coach.coachName,
          classCode: coach.classCode,
        });
      }
    });
  });
}
