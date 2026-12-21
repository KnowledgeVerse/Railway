import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getByLabelText, getByRole, getByText, getAllByRole, getAllByText } from '@testing-library/dom';
import { bootstrapApp } from '../../js/main.js';
import { getDemoChart } from '../../js/services/demoData.js';
import { railwayStore } from '../../js/state/store.js';
import { computeChartMetrics } from '../../js/utils/metrics.js';
import {
  isValidStationCode,
  isValidTrainNumber,
  validateChartQuery,
} from '../../js/utils/validators.js';

describe('Phase 2 Dashboard & Search UI', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="app-root" class="app-shell">
        <header id="app-header"></header>
        <main id="app-main">
          <section id="search-section"></section>
          <section id="dashboard-section"></section>
          <section id="planned-modules-section"></section>
        </main>
        <footer id="app-footer"></footer>
      </div>
    `;
    railwayStore.resetSession();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates train number, station code, and date accurately', () => {
    expect(isValidTrainNumber('12393')).toBe(true);
    expect(isValidTrainNumber('123')).toBe(false);
    expect(isValidStationCode('pnbe')).toBe(true);
    expect(isValidStationCode('A')).toBe(false);

    const valid = validateChartQuery({
      trainNo: '12393',
      date: '2026-12-21',
      boardingStation: 'pnbe',
    });
    expect(valid.valid).toBe(true);
    expect(valid.normalized.boardingStation).toBe('PNBE');

    const invalid = validateChartQuery({
      trainNo: '12',
      date: '2026-02-30',
      boardingStation: '1',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.trainNo).toBe('INVALID_INPUT');
    expect(invalid.errors.date).toBe('INVALID_INPUT');
    expect(invalid.errors.boardingStation).toBe('INVALID_STATION_CODE');
  });

  it('computes KPI metrics and marks demo data explicitly', () => {
    const demo = getDemoChart({ trainNo: '12393', boardingStation: 'PNBE' });
    expect(demo.success).toBe(true);
    expect(demo.source).toBe('demo');
    expect(demo.coaches.length).toBeGreaterThanOrEqual(5);

    const metrics = computeChartMetrics(demo);
    expect(metrics.totalCoaches).toBe(demo.coaches.length);
    expect(metrics.totalBerths).toBeGreaterThan(0);
    expect(metrics.fullVacant).toBeGreaterThan(0);
    expect(metrics.partialVacant).toBeGreaterThan(0);
  });

  it('loads demo chart on button click and renders KPIs + SVG chart', () => {
    bootstrapApp(document);

    const loadDemoBtns = getAllByRole(document.body, 'button', { name: /Load Demo Chart/i });
    loadDemoBtns[0].click();

    expect(getByText(document.body, /SAMPOORNA KRANTI EXPRESS/i)).toBeInTheDocument();
    expect(getByRole(document.body, 'img', { name: /Class-wise berth distribution/i })).toBeInTheDocument();
    expect(getByText(document.body, /Total Coaches/i)).toBeInTheDocument();
  });

  it('displays validation errors on invalid search submission', () => {
    bootstrapApp(document);

    const trainInput = getByLabelText(document.body, /Train Number/i);
    trainInput.value = '12';
    const submitBtn = getByRole(document.body, 'button', { name: /Fetch Chart/i });
    submitBtn.click();

    expect(
      getAllByText(document.body, /Station code must be 2 to 5 uppercase letters/i).length
    ).toBeGreaterThan(0);
  });

  it('activates FALLBACK mode when LIVE fetch fails and fallback is enabled', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down')));
    bootstrapApp(document);

    railwayStore.setDataMode('LIVE');
    railwayStore.setFallbackEnabled(true);

    getByLabelText(document.body, /Train Number/i).value = '12393';
    getByLabelText(document.body, /Boarding Station Code/i).value = 'PNBE';
    getByRole(document.body, 'button', { name: /Fetch Chart/i }).click();

    await new Promise((r) => setTimeout(r, 20));

    expect(railwayStore.getState().dataMode).toBe('FALLBACK');
    expect(getAllByText(document.body, /FALLBACK DATA/i).length).toBeGreaterThan(0);
  });
});
