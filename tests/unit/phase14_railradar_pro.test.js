import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  BASE_LAYERS,
  GEOJSON_LAYER_CONFIGS,
  SAMPLE_CORRIDOR_TRAINS,
  TRAIN_CATEGORIES,
} from '../../js/config/mapConfig.js';
import { getRailwayStyle } from '../../js/modules/geoJsonManager.js';
import { renderMapCustomizationPanel } from '../../js/modules/mapCustomization.js';
import { renderMapDetailsLegend } from '../../js/modules/radarLegend.js';
import { buildSolarTerminatorGeoJSON } from '../../js/modules/solarTerminator.js';
import { renderTrainInspector } from '../../js/modules/trainInspector.js';
import { bootstrapRailRadarPage } from '../../js/railradarPage.js';

describe('Phase 14 RailRadar Pro + Nowcast MAP CUSTOMIZATION & GeoJSON Layers', () => {
  it('defines all 9 Nowcast base layers and verifies all 6 local Geojson files exist on disk', () => {
    expect(BASE_LAYERS.length).toBe(9);
    const keys = BASE_LAYERS.map((b) => b.key);
    expect(keys).toEqual([
      'solid',
      'street',
      'satellite',
      'hybrid',
      'light',
      'dark',
      'positron',
      'topo',
      'terrain',
    ]);

    expect(Object.keys(GEOJSON_LAYER_CONFIGS).length).toBe(6);
    for (const cfg of Object.values(GEOJSON_LAYER_CONFIGS)) {
      const diskPath = path.resolve(process.cwd(), cfg.url.replace(/^\.\//, ''));
      expect(existsSync(diskPath)).toBe(true);
    }
  });

  it('styles INDIAN_RAILWAYS.geojson features by gauge (FTR_CRY)', () => {
    const bg = getRailwayStyle({ properties: { FTR_CRY: 'BG' } }, { color: '#fff', opacity: 0.8, weight: 1.5 });
    const mg = getRailwayStyle({ properties: { FTR_CRY: 'MG' } }, { color: '#fff', opacity: 0.8, weight: 1.5 });
    const ng = getRailwayStyle({ properties: { FTR_CRY: 'NG' } }, { color: '#fff', opacity: 0.8, weight: 1.5 });
    expect(bg.color).toBe('#38bdf8');
    expect(mg.color).toBe('#f59e0b');
    expect(ng.color).toBe('#ec4899');
  });

  it('generates a valid closed Day/Night solar terminator GeoJSON polygon', () => {
    const poly = buildSolarTerminatorGeoJSON(new Date('2026-12-21T12:00:00Z'));
    expect(poly.type).toBe('Feature');
    expect(poly.geometry.type).toBe('Polygon');
    const ring = poly.geometry.coordinates[0];
    expect(ring.length).toBeGreaterThan(50);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
  });

  it('renders 4-tab MAP CUSTOMIZATION panel (Base, Boundary, Overlays, GeoJSON)', () => {
    const host = document.createElement('div');
    renderMapCustomizationPanel(host, {
      map: null,
      activeBaseKey: 'dark',
      solidBgColor: '#071426',
      onSelectBase: vi.fn(),
      onSolidBgChange: vi.fn(),
      onOverlayChange: vi.fn(),
      onClose: vi.fn(),
      onStatus: vi.fn(),
      onGeoJsonChanged: vi.fn(),
    });

    expect(host.textContent).toContain('MAP CUSTOMIZATION');
    expect(host.textContent).toContain('Dark Matter');
    expect(host.textContent).toContain('Google Terrain');

    host.querySelector('[data-mc-tab="boundary"]').click();
    expect(host.textContent).toContain('Outer Dimming');
    expect(host.textContent).toContain('Outer Glow Effect');

    host.querySelector('[data-mc-tab="overlays"]').click();
    expect(host.textContent).toContain('Solar Terminator');
    expect(host.textContent).toContain('Radar Range Rings');

    host.querySelector('[data-mc-tab="geojson"]').click();
    expect(host.textContent).toContain('Railways (All India)');
    expect(host.textContent).toContain('Bihar Districts');
  });

  it('renders Map Details legend with category counts and Hide All / Show All toggle', () => {
    const host = document.createElement('div');
    const onToggleCategory = vi.fn();
    const onToggleAll = vi.fn();
    const visible = new Set(TRAIN_CATEGORIES.map((c) => c.key));

    renderMapDetailsLegend(host, {
      trains: SAMPLE_CORRIDOR_TRAINS,
      visibleCategories: visible,
      onToggleCategory,
      onToggleAll,
      onClose: vi.fn(),
    });

    expect(host.textContent).toContain('Map Details');
    expect(host.textContent).toContain('Vande Bharat');
    expect(host.textContent).toContain('Suburban / EMU');

    host.querySelector('[data-legend-cat="vande_bharat"]').click();
    expect(onToggleCategory).toHaveBeenCalledWith('vande_bharat');

    host.querySelector('#legend-toggle-all').click();
    expect(onToggleAll).toHaveBeenCalledWith(false);
  });

  it('renders Train Inspector sidebar with RUNS ON, 6-box telemetry, and rail-track ladder timeline', () => {
    const host = document.createElement('div');
    renderTrainInspector(host, {
      trainData: {
        trainNo: '63213',
        source: 'live',
        live: { currentStation: 'PNBE', delayMinutes: 0, statusMessage: 'On Time' },
        schedule: {
          trainName: 'Patna - Ara MEMU',
          runningDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          distanceKm: 49.1,
          duration: '2h 10m',
          avgSpeed: '22.7 km/h',
          maxSpeed: '82 km/h',
          returnTrain: '63214',
          route: [
            { code: 'PNBE', name: 'Patna Jn', arrival: 'Source', departure: '17:10', distanceKm: 0, platform: '6' },
            { code: 'DNR', name: 'Danapur', arrival: '17:26', departure: '17:28', distanceKm: 9.7, platform: '3' },
          ],
        },
        coaches: [],
      },
      date: '2026-12-21',
      onClose: vi.fn(),
      onRefresh: vi.fn(),
      onFlyToStation: vi.fn(),
      onSelectReturnTrain: vi.fn(),
      onOpen3D: vi.fn(),
      onFetchCoaches: vi.fn(),
      onFetchDelay: vi.fn(),
    });

    expect(host.textContent).toContain('63213');
    expect(host.textContent).toContain('Patna - Ara MEMU');
    expect(host.textContent).toContain('RUNS ON');
    expect(host.textContent).toContain('49.1 km');
    expect(host.textContent).toContain('63214');
    expect(host.textContent).toContain('PF 6');
    expect(host.querySelector('.insp-rail-track')).not.toBeNull();
  });

  it('wires GeoJSON Quick Bar, Layers dock button, and Legend dock button in railradar.html', () => {
    const html = readFileSync(path.resolve(process.cwd(), 'railradar.html'), 'utf8');
    document.body.innerHTML = html.match(/<body>([\s\S]*?)<script/i)[1];
    bootstrapRailRadarPage(document);

    expect(document.querySelectorAll('[data-quick-geojson]').length).toBe(6);

    document.getElementById('dock-layers').click();
    expect(document.getElementById('mc-panel-host').style.display).toBe('block');

    document.getElementById('dock-legend').click();
    expect(document.getElementById('legend-panel-host').style.display).toBe('block');
    expect(document.getElementById('mc-panel-host').style.display).toBe('none');
  });
});
