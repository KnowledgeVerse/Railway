import { beforeEach, describe, expect, it } from 'vitest';
import { getByLabelText, getByRole, getByText } from '@testing-library/dom';
import { bootstrapApp } from '../../js/main.js';
import { loadDemoChart } from '../../js/modules/search.js';
import { getDemoChart } from '../../js/services/demoData.js';
import { validateAndNormalizeChartResponse } from '../../js/services/normalizer.js';
import { railwayStore } from '../../js/state/store.js';

describe('Phase 5 Advanced Search Hub, Calendar, Route Timeline & Normalizer', () => {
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
          <section id="route-timeline-section" style="display: none;"></section>
          <section id="planned-modules-section"></section>
        </main>
        <footer id="app-footer"></footer>
      </div>
      <div id="berth-drawer-root"></div>
    `;
    railwayStore.resetSession();
  });

  it('rejects malformed payloads and normalizes valid chart responses', () => {
    expect(() => validateAndNormalizeChartResponse(null)).toThrow();
    expect(() => validateAndNormalizeChartResponse({ success: false })).toThrow();
    expect(() =>
      validateAndNormalizeChartResponse({ success: true, trainNo: '12393', coaches: 'bad' })
    ).toThrow();

    const demo = getDemoChart({ trainNo: '12393', boardingStation: 'PNBE' });
    const normalized = validateAndNormalizeChartResponse(demo);
    expect(normalized.success).toBe(true);
    expect(normalized.coaches.length).toBe(demo.coaches.length);
  });

  it('shows train autocomplete, running days, and route boarding station dropdown', () => {
    bootstrapApp(document);

    const trainInput = getByLabelText(document.body, /Train Number/i);
    trainInput.dispatchEvent(new Event('focus'));

    const option12393 = document.querySelector('[data-pick-train="12393"]');
    expect(option12393).not.toBeNull();
    option12393.click();

    expect(railwayStore.getState().query.trainNo).toBe('12393');
    expect(document.querySelector('.running-days-strip')).not.toBeNull();
    expect(document.querySelector('select#input-station-code')).not.toBeNull();
  });

  it('opens custom calendar date picker and selects Today', () => {
    bootstrapApp(document);

    const calBtn = getByRole(document.body, 'button', { name: /Open Calendar/i });
    calBtn.click();

    const todayBtn = getByRole(document.body, 'button', { name: /Today/i });
    expect(todayBtn).toBeInTheDocument();
    todayBtn.click();

    expect(document.querySelector('.datepicker-popover')).toBeNull();
  });

  it('supports Between Stations search with Swap and Get Trains', async () => {
    bootstrapApp(document);

    const betweenTab = getByRole(document.body, 'tab', { name: /Trains Between Stations/i });
    betweenTab.click();

    const swapBtn = getByRole(document.body, 'button', { name: /Swap Stations/i });
    swapBtn.click();
    expect(document.querySelector('#input-between-from').value).toBe('NDLS');
    expect(document.querySelector('#input-between-to').value).toBe('PNBE');

    // Swap back to PNBE -> NDLS and search
    getByRole(document.body, 'button', { name: /Swap Stations/i }).click();
    getByRole(document.body, 'button', { name: /Get Trains/i }).click();

    await new Promise((r) => setTimeout(r, 20));

    expect(getByText(document.body, /SAMPOORNA KRANTI EXPRESS/i)).toBeInTheDocument();
  });

  it('renders Train Route Timeline and switches boarding station on Check Vacancy click', async () => {
    bootstrapApp(document);
    loadDemoChart('12393', 'PNBE');

    expect(getByText(document.body, /Train Route & Station-Wise Vacancy/i)).toBeInTheDocument();

    const dduBtn = document.querySelector('[data-route-station="DDU"]');
    expect(dduBtn).not.toBeNull();
    dduBtn.click();

    await new Promise((r) => setTimeout(r, 20));

    expect(railwayStore.getState().chartData.boardingStation).toBe('DDU');
  });
});
