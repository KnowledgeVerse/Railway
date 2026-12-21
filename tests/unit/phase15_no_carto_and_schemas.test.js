import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BASE_LAYERS,
  DEFAULT_BOUNDARY_SETTINGS,
  GEOJSON_LAYER_CONFIGS,
  OVERLAY_TILE_URLS,
  SAMPLE_CORRIDOR_TRAINS,
  TRAIN_CATEGORIES,
} from '../../js/config/mapConfig.js';
import { normalizeRailRadarLive, onRequestGet as radarGet } from '../../functions/api/radar.js';
import { onRequestGet as chartGet } from '../../functions/api/chart.js';
import { renderTrainInspector } from '../../js/modules/trainInspector.js';
import { selectAndLoadTrain } from '../../js/railradarPage.js';

describe('Phase 15 Zero CARTO Watermarks, RailRadar v1 Schemas & Dense Corridor', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('removes all CARTO tile references from mapConfig.js and radarMap.js', () => {
    const mapConfigSrc = readFileSync(path.resolve(process.cwd(), 'js/config/mapConfig.js'), 'utf8');
    const radarMapSrc = readFileSync(path.resolve(process.cwd(), 'js/modules/radarMap.js'), 'utf8');

    expect(mapConfigSrc.toLowerCase()).not.toContain('cartocdn');
    expect(radarMapSrc.toLowerCase()).not.toContain('cartocdn');

    const dark = BASE_LAYERS.find((b) => b.key === 'dark');
    const positron = BASE_LAYERS.find((b) => b.key === 'positron');
    expect(dark?.url).toContain('arcgisonline.com');
    expect(positron?.url).toContain('arcgisonline.com');
    expect(OVERLAY_TILE_URLS.darkLabels).toContain('arcgisonline.com');
    expect(OVERLAY_TILE_URLS.lightLabels).toContain('arcgisonline.com');
  });

  it('uses balanced default boundary/glow/railway styling so chevrons stay prominent', () => {
    expect(DEFAULT_BOUNDARY_SETTINGS.glowIntensity).toBeLessThanOrEqual(30);
    expect(DEFAULT_BOUNDARY_SETTINGS.outerBorderColor).toBe('#94a3b8');
    expect(GEOJSON_LAYER_CONFIGS.railways.opacity).toBeLessThanOrEqual(0.5);
    expect(GEOJSON_LAYER_CONFIGS.railways.weight).toBeLessThanOrEqual(1.0);
  });

  it('expands SAMPLE_CORRIDOR_TRAINS to >= 50 trains covering all 10 categories', () => {
    expect(SAMPLE_CORRIDOR_TRAINS.length).toBeGreaterThanOrEqual(50);
    const presentCats = new Set(SAMPLE_CORRIDOR_TRAINS.map((t) => t.category));
    for (const cat of TRAIN_CATEGORIES) {
      expect(presentCats.has(cat.key)).toBe(true);
    }
  });

  it('normalizeRailRadarLive parses nested currentLocation and flat fallback', () => {
    const nested = normalizeRailRadarLive({
      train: { number: '12368', name: 'Vikramshila SF Express' },
      currentLocation: {
        lat: 25.521,
        lng: 85.482,
        stationCode: 'BKP',
        stationName: 'Bakhtiyarpur Jn',
        delayMinutes: 14,
        delayText: '14 min late',
        speedKmh: 92,
        bearingDegrees: 102,
      },
      nextStation: { code: 'BARH', name: 'Barh' },
    });

    expect(nested.lat).toBeCloseTo(25.521);
    expect(nested.lng).toBeCloseTo(85.482);
    expect(nested.currentStation).toBe('BKP');
    expect(nested.currentStationName).toBe('Bakhtiyarpur Jn');
    expect(nested.delayMinutes).toBe(14);
    expect(nested.statusMessage).toBe('14 min late');
    expect(nested.speedKmh).toBe(92);
    expect(nested.bearingDegrees).toBe(102);
    expect(nested.nextStation?.code).toBe('BARH');
    expect(nested.train?.name).toBe('Vikramshila SF Express');

    const flat = normalizeRailRadarLive({
      latitude: 25.60,
      longitude: 85.13,
      current_station: 'PNBE',
      delay: 0,
      status: 'On Time',
    });
    expect(flat.lat).toBeCloseTo(25.60);
    expect(flat.lng).toBeCloseTo(85.13);
    expect(flat.currentStation).toBe('PNBE');
    expect(flat.delayMinutes).toBe(0);
    expect(flat.statusMessage).toBe('On Time');
  });

  it('/api/radar fetches /route?stops=true and returns stops[] + normalized live object', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/route?stops=true')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              type: 'Feature',
              geometry: {
                type: 'LineString',
                coordinates: [
                  [85.1376, 25.6039],
                  [85.482, 25.521],
                ],
              },
              properties: {
                stops: [
                  { code: 'PNBE', name: 'Patna Jn', lat: 25.6039, lng: 85.1376, sequence: 1 },
                  { code: 'BKP', name: 'Bakhtiyarpur Jn', lat: 25.521, lng: 85.482, sequence: 2 },
                ],
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/live')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              currentLocation: {
                lat: 25.521,
                lng: 85.482,
                stationCode: 'BKP',
                delayMinutes: 9,
                delayText: '9 min late',
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ success: true, data: null }), { status: 200 });
    });

    const req = new Request('https://railway.thekvworld.com/api/radar?train=12368&date=2026-12-21');
    const res = await radarGet({
      request: req,
      env: {
        RAILWAY_API_PROVIDER: 'railradar',
        RAILWAY_API_BASE_URL: 'https://api.railradar.in/v1',
        RAILWAY_API_KEY: 'test-key-not-real',
      },
    });
    const body = await res.json();

    expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('/route?stops=true'))).toBe(true);
    expect(body.source).toBe('live');
    expect(body.stops.length).toBe(2);
    expect(body.stops[0].code).toBe('PNBE');
    expect(body.live.currentStation).toBe('BKP');
    expect(body.live.delayMinutes).toBe(9);
  });

  it('/api/chart normalizes nested RailRadar train metadata & live currentLocation', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/trains/12368/coaches')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: { coaches: [{ code: 'B1', classCode: '3A', totalBerths: 72 }] },
          }),
          { status: 200 }
        );
      }
      if (u.includes('/trains/12368/live')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              currentLocation: {
                stationCode: 'BKP',
                delayMinutes: 12,
                delayText: '12 min late',
              },
            },
          }),
          { status: 200 }
        );
      }
      if (u.includes('/trains/12368/seats')) {
        return new Response(JSON.stringify({ success: true, data: {} }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            train: {
              number: '12368',
              name: 'Vikramshila SF Express',
              runDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            },
            route: [
              { stationCode: 'ANVT', stationName: 'Anand Vihar Trm', departure: '13:15', distance: 0, day: 1 },
              { stationCode: 'PNBE', stationName: 'Patna Jn', arrival: '08:10', distance: 993, day: 2 },
            ],
          },
        }),
        { status: 200 }
      );
    });

    const req = new Request(
      'https://railway.thekvworld.com/api/chart?trainNo=12368&date=2026-12-21&boardingStation=PNBE'
    );
    const res = await chartGet({
      request: req,
      env: {
        RAILWAY_API_PROVIDER: 'railradar',
        RAILWAY_API_BASE_URL: 'https://api.railradar.in/v1',
        RAILWAY_API_KEY: 'test-key-not-real',
        ENABLE_DEMO_FALLBACK: 'true',
      },
    });
    const body = await res.json();

    expect(body.source).toBe('live');
    expect(body.trainName).toBe('Vikramshila SF Express');
    expect(body.runningDays.length).toBe(7);
    expect(body.route.length).toBe(2);
  });

  it('selectAndLoadTrain merges route stops with radar stops[] coords and shows diagnostic on fallback', async () => {
    document.body.innerHTML = `
      <input id="radar-search-input" />
      <input id="radar-date-input" value="2026-12-21" />
      <div id="radar-inspector-host"></div>
      <div id="radar-toast"></div>
    `;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/api/radar')) {
        return new Response(
          JSON.stringify({
            success: true,
            source: 'live',
            trainNo: '12368',
            live: { currentStation: 'PNBE', delayMinutes: 0, statusMessage: 'On Time' },
            stops: [
              { code: 'PNBE', name: 'Patna Jn', lat: 25.6039, lng: 85.1376 },
              { code: 'BKP', name: 'Bakhtiyarpur Jn', lat: 25.521, lng: 85.482 },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            train: {
              number: '12368',
              name: 'Vikramshila SF Express',
              runDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            },
            route: [
              { stationCode: 'PNBE', stationName: 'Patna Jn', departure: '08:15', distance: 0, day: 1 },
              { stationCode: 'BKP', stationName: 'Bakhtiyarpur Jn', arrival: '09:05', distance: 46, day: 1 },
            ],
          },
        }),
        { status: 200 }
      );
    });

    await selectAndLoadTrain('12368', '2026-12-21', document);
    const insp = document.getElementById('radar-inspector-host');
    expect(insp.textContent).toContain('Vikramshila SF Express');
    expect(insp.textContent).toContain('Bakhtiyarpur Jn');
    expect(insp.querySelector('[data-insp-station="BKP"]')?.getAttribute('data-insp-lat')).toBe('25.521');

    // Verify diagnostic message renders on fallback
    const diagHost = document.createElement('div');
    renderTrainInspector(diagHost, {
      trainData: {
        trainNo: '12368',
        source: 'fallback',
        diagnostic: 'API key rejected (401/403) — check RAILWAY_API_KEY in Cloudflare Settings',
        live: { currentStation: 'DDU', delayMinutes: 0, statusMessage: 'On Time (Simulated)' },
        schedule: { trainName: 'Train 12368', route: [] },
      },
      date: '2026-12-21',
    });
    expect(diagHost.textContent).toContain('API key rejected (401/403)');
  });
});
