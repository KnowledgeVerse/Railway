import { beforeEach, describe, expect, it } from 'vitest';
import { getByRole, getByText } from '@testing-library/dom';
import { buildProviderHeaders } from '../../functions/api/_providerAuth.js';
import { bootstrapApp } from '../../js/main.js';
import { getCoachDensityInfo } from '../../js/modules/coach3DView.js';
import { setCoachViewMode } from '../../js/modules/coachVisualizer.js';
import { loadDemoChart } from '../../js/modules/search.js';
import { railwayStore } from '../../js/state/store.js';

describe('Multi-Provider Auth Adapter & 3D Digital Twin View', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="app-root" class="app-shell">
        <header id="app-header"></header>
        <main id="app-main">
          <section id="search-section"></section>
          <section id="dashboard-section"></section>
          <section id="date-availability-section" style="display: none;"></section>
          <section id="smart-journey-section" style="display: none;"></section>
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
    setCoachViewMode('2D');
  });

  it('maps auth headers accurately for railradar, irctc_dev, railcore, rapidapi, and custom', () => {
    expect(
      buildProviderHeaders({ RAILWAY_API_PROVIDER: 'railradar', RAILWAY_API_KEY: 'k1' })
    ).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer k1',
    });

    expect(
      buildProviderHeaders({ RAILWAY_API_PROVIDER: 'irctc_dev', RAILWAY_API_KEY: 'k2' })
    ).toEqual({
      Accept: 'application/json',
      'x-api-key': 'k2',
    });

    expect(
      buildProviderHeaders({ RAILWAY_API_PROVIDER: 'railcore', RAILWAY_API_KEY: 'k3' })
    ).toEqual({
      Accept: 'application/json',
      'X-RailCore-Key': 'k3',
    });

    expect(
      buildProviderHeaders(
        { RAILWAY_API_PROVIDER: 'rapidapi', RAILWAY_API_KEY: 'k4' },
        'https://irctc1.p.rapidapi.com/api/v1/chart'
      )
    ).toEqual({
      Accept: 'application/json',
      'X-RapidAPI-Key': 'k4',
      'X-RapidAPI-Host': 'irctc1.p.rapidapi.com',
    });

    expect(
      buildProviderHeaders({ RAILWAY_API_PROVIDER: 'custom', RAILWAY_API_KEY: 'k5' })
    ).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer k5',
      'X-API-Key': 'k5',
    });
  });

  it('computes 3D coach density tiers (HIGH cyan, MODERATE amber, CROWDED coral)', () => {
    expect(getCoachDensityInfo({ totalBerths: 72, vacantCount: 20 }).tier).toBe('HIGH');
    expect(getCoachDensityInfo({ totalBerths: 72, vacantCount: 4 }).tier).toBe('MODERATE');
    expect(getCoachDensityInfo({ totalBerths: 72, vacantCount: 0 }).tier).toBe('CROWDED');
  });

  it('toggles to 3D Digital Twin View, renders floating overlay & heatmap, and jumps back to 2D Seat Map', () => {
    bootstrapApp(document);
    loadDemoChart('12393', 'PNBE');

    const tab3d = getByRole(document.body, 'tab', { name: /3D Digital Twin View/i });
    tab3d.click();

    expect(document.querySelector('[data-testid="twin3d-stage"]')).not.toBeNull();
    expect(document.querySelector('.twin3d-overlay')).not.toBeNull();
    expect(document.querySelectorAll('.heatmap-dot').length).toBeGreaterThan(0);

    const b1Pill = document.querySelector('[data-3d-coach="B1"]');
    expect(b1Pill).not.toBeNull();
    b1Pill.click();
    expect(railwayStore.getState().selectedCoachName).toBe('B1');

    const open2dBtn = getByRole(document.body, 'button', { name: /Open 2D Seat Map \(B1\)/i });
    open2dBtn.click();

    expect(document.querySelector('[data-testid="twin3d-stage"]')).toBeNull();
    expect(getByText(document.body, /B1 \(AC 3 Tier \(3A\)\)/i)).toBeInTheDocument();
  });
});
