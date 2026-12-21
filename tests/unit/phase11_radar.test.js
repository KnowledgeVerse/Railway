import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getByText } from '@testing-library/dom';
import worker from '../../worker.js';
import { bootstrapApp } from '../../js/main.js';
import { loadDemoChart } from '../../js/modules/search.js';
import { railwayStore } from '../../js/state/store.js';

describe('Phase 11 Live Geospatial Train Radar & URL Deep Linking', () => {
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
          <section id="radar-map-section" style="display: none;"></section>
          <section id="route-timeline-section" style="display: none;"></section>
          <section id="planned-modules-section"></section>
        </main>
        <footer id="app-footer"></footer>
      </div>
      <div id="berth-drawer-root"></div>
    `;
    railwayStore.resetSession();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches live, route GeoJSON, and delay via /api/radar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.includes('/trains/63234/live')) {
          return new Response(
            JSON.stringify({
              data: { lat: 25.55, lng: 85.1, currentStation: 'PNBE', delayMinutes: 8, statusMessage: '8m late' },
            }),
            { status: 200 }
          );
        }
        if (url.includes('/trains/63234/route')) {
          return new Response(
            JSON.stringify({
              data: {
                type: 'FeatureCollection',
                features: [{ type: 'Feature', geometry: { type: 'LineString', coordinates: [[85.1, 25.5], [84.9, 25.6]] } }],
              },
            }),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify({ data: { avgDelayMinutes: 10 } }), { status: 200 });
      })
    );

    const res = await worker.fetch(
      new Request('https://railway.thekvworld.com/api/radar?train=63234&date=2026-12-21'),
      {
        RAILWAY_API_PROVIDER: 'railradar',
        RAILWAY_API_BASE_URL: 'https://api.railradar.in/v1',
        RAILWAY_API_KEY: 'rr_test',
      },
      {}
    );

    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.source).toBe('live');
    expect(json.live.currentStation).toBe('PNBE');
    expect(json.live.delayMinutes).toBe(8);
    expect(json.geojson.type).toBe('FeatureCollection');
  });

  it('renders Live Geospatial Train Radar section when a chart is loaded', () => {
    bootstrapApp(document);
    loadDemoChart('12393', 'PNBE');

    expect(getByText(document.body, /Live Geospatial Train Radar/i)).toBeInTheDocument();
    expect(document.querySelector('#radar-map-canvas')).not.toBeNull();
  });
});
