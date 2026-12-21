import { beforeEach, describe, expect, it } from 'vitest';
import { getByRole, getByText, getAllByRole } from '@testing-library/dom';
import { COACH_LAYOUT_CONFIGS, getCoachLayoutConfig } from '../../js/config/coaches.js';
import { bootstrapApp } from '../../js/main.js';
import { loadDemoChart } from '../../js/modules/search.js';
import { railwayStore } from '../../js/state/store.js';

describe('Phase 3 Coach Visualization, Rake & Date-Wise Availability', () => {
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
          <section id="planned-modules-section"></section>
        </main>
        <footer id="app-footer"></footer>
      </div>
      <div id="berth-drawer-root"></div>
    `;
    railwayStore.resetSession();
  });

  it('defines distinct coach layout configs for 1A, 2A, 3A, 3E, and SL', () => {
    expect(COACH_LAYOUT_CONFIGS['1A'].layoutType).toBe('CABIN_COUPE');
    expect(COACH_LAYOUT_CONFIGS['2A'].mainBerthsPerBay).toBe(4);
    expect(COACH_LAYOUT_CONFIGS['3A'].mainBerthsPerBay).toBe(6);
    expect(COACH_LAYOUT_CONFIGS['3E'].defaultCapacity).toBe(80);
    expect(getCoachLayoutConfig('SL').defaultCapacity).toBe(72);
  });

  it('renders 14-day date-wise availability and updates coaches when a date is clicked', async () => {
    bootstrapApp(document);
    loadDemoChart('12393', 'PNBE');

    const dateButtons = document.querySelectorAll('[data-avail-date]:not([disabled])');
    expect(dateButtons.length).toBeGreaterThan(5);

    const targetBtn = dateButtons[2];
    const targetDate = targetBtn.getAttribute('data-avail-date');
    targetBtn.click();

    await new Promise((r) => setTimeout(r, 20));

    expect(railwayStore.getState().chartData.journeyDate).toBe(targetDate);
    expect(railwayStore.getState().query.date).toBe(targetDate);
  });

  it('renders train rake composition and switches coach on rake unit click', () => {
    bootstrapApp(document);
    loadDemoChart('12393', 'PNBE');

    expect(getByText(document.body, 'ENG')).toBeInTheDocument();
    expect(getByText(document.body, 'PWR')).toBeInTheDocument();

    const rakeB1 = document.querySelector('[data-rake-coach="B1"]');
    expect(rakeB1).not.toBeNull();
    rakeB1.click();

    expect(railwayStore.getState().selectedCoachName).toBe('B1');
    expect(getByText(document.body, /B1 \(AC 3 Tier \(3A\)\)/i)).toBeInTheDocument();
  });

  it('renders 1A Cabin/Coupe layout and opens/closes Berth Details Drawer on berth click', () => {
    bootstrapApp(document);
    loadDemoChart('12393', 'PNBE');

    // H1 (1A) is first coach by default
    expect(getByText(document.body, /Cabin A \(4\)/i)).toBeInTheDocument();
    expect(getByText(document.body, /Coupe C \(2\)/i)).toBeInTheDocument();

    const berth3 = document.querySelector('[data-berth-no="3"]');
    expect(berth3).not.toBeNull();
    berth3.click();

    const dialog = getByRole(document.body, 'dialog');
    expect(dialog).toBeInTheDocument();
    expect(getByText(dialog, /Berth Details/i)).toBeInTheDocument();
    expect(getByText(dialog, 'Cabin A')).toBeInTheDocument();

    const closeBtn = getByRole(dialog, 'button', { name: /Close Details/i });
    closeBtn.click();

    expect(railwayStore.getState().selectedBerth).toBeNull();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('switches to Sleeper (SL) tab and renders 6+2 bays with FULL/PARTIAL/OCCUPIED/UNKNOWN berths', () => {
    bootstrapApp(document);
    loadDemoChart('12393', 'PNBE');

    const tabs = getAllByRole(document.body, 'tab');
    const s1Tab = tabs.find((t) => t.getAttribute('data-select-coach') === 'S1');
    expect(s1Tab).toBeDefined();
    s1Tab.click();

    expect(document.querySelectorAll('.berth-cell').length).toBe(72);
    expect(document.querySelectorAll('.berth-cell--FULL').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('.berth-cell--PARTIAL').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('.berth-cell--UNKNOWN').length).toBeGreaterThan(0);
  });
});
