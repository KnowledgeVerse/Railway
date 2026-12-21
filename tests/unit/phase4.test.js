import { beforeEach, describe, expect, it } from 'vitest';
import { getByLabelText, getByRole, getByText } from '@testing-library/dom';
import { bootstrapApp } from '../../js/main.js';
import {
  buildVacantBerthsCsv,
  buildVacantBerthsJson,
  escapeCsvCell,
} from '../../js/modules/exportService.js';
import { loadDemoChart } from '../../js/modules/search.js';
import {
  getFilteredAndSortedRecords,
  resetTableState,
} from '../../js/modules/vacantTable.js';
import { railwayStore } from '../../js/state/store.js';

describe('Phase 4 Vacant Berth Table & Filtered Export', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="app-root" class="app-shell">
        <header id="app-header"></header>
        <main id="app-main">
          <section id="search-section"></section>
          <section id="dashboard-section"></section>
          <section id="date-availability-section" style="display: none;"></section>
          <section id="rake-section" style="display: none;"></section>
          <section id="coach-visualizer-section" style="display: none;"></section>
          <section id="vacant-table-section" style="display: none;"></section>
          <section id="planned-modules-section"></section>
        </main>
        <footer id="app-footer"></footer>
      </div>
      <div id="berth-drawer-root"></div>
    `;
    railwayStore.resetSession();
    resetTableState();
  });

  it('filters by class, coach, status, and search query', () => {
    bootstrapApp(document);
    loadDemoChart('12393', 'PNBE');

    const chart = railwayStore.getState().chartData;
    const vacantRecords = getFilteredAndSortedRecords(chart);
    expect(vacantRecords.every((r) => r.status === 'FULL' || r.status === 'PARTIAL')).toBe(true);

    const classSelect = getByLabelText(document.body, /^Class$/i);
    classSelect.value = '1A';
    classSelect.dispatchEvent(new Event('change'));

    const filtered1A = getFilteredAndSortedRecords(chart);
    expect(filtered1A.length).toBeGreaterThan(0);
    expect(filtered1A.every((r) => r.classCode === '1A')).toBe(true);

    const clearBtn = getByRole(document.body, 'button', { name: /Clear Filters/i });
    clearBtn.click();

    expect(getFilteredAndSortedRecords(chart).length).toBe(vacantRecords.length);
  });

  it('exports only filtered records to RFC 4180 CSV and structured JSON', () => {
    expect(escapeCsvCell('PNBE, NDLS')).toBe('"PNBE, NDLS"');
    expect(escapeCsvCell('Say "Hi"')).toBe('"Say ""Hi"""');

    bootstrapApp(document);
    loadDemoChart('12393', 'PNBE');

    const chart = railwayStore.getState().chartData;
    const filtered = getFilteredAndSortedRecords(chart, {
      search: '',
      classFilter: '2A',
      coachFilter: 'ALL',
      statusFilter: 'PARTIAL',
      sortKey: 'berthNo',
      sortDir: 'asc',
    });

    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.every((r) => r.classCode === '2A' && r.status === 'PARTIAL')).toBe(true);

    const csv = buildVacantBerthsCsv(filtered);
    const lines = csv.replace(/^\uFEFF/, '').split('\r\n');
    expect(lines.length).toBe(filtered.length + 1);
    expect(lines[0]).toContain('Coach,Berth Number,Berth Type,Class');

    const json = JSON.parse(buildVacantBerthsJson(filtered, chart));
    expect(json.totalRecords).toBe(filtered.length);
    expect(json.trainNo).toBe('12393');
    expect(json.records.every((r) => r.classCode === '2A' && r.status === 'PARTIAL')).toBe(true);
  });

  it('opens Berth Details Drawer when clicking a table row', () => {
    bootstrapApp(document);
    loadDemoChart('12393', 'PNBE');

    const firstRow = document.querySelector('#vacant-table-section tbody tr');
    expect(firstRow).not.toBeNull();
    firstRow.click();

    const dialog = getByRole(document.body, 'dialog');
    expect(dialog).toBeInTheDocument();
    expect(getByText(dialog, /Berth Details/i)).toBeInTheDocument();
  });
});
