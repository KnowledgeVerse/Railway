import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  computeCumulativeDistances,
  decodePolyline,
  onRequestGet as radarGet,
} from '../../functions/api/radar.js';
import {
  classifyTrainLivery,
  computeTrackCurveX,
  getISTTimePhase,
} from '../../js/modules/ride3DScene.js';
import {
  formatDelayPill,
  renderTrainInspector,
} from '../../js/modules/trainInspector.js';
import { renderExceptionsSummary } from '../../js/modules/exceptionsSummary.js';

describe('Phase 16–19 REA Upgrades: 1-Call Polyline Backend, Rich Inspector, 3D Helpers & Exceptions Bar', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('decodes standard Google Encoded Polyline and computes cumulative distances', () => {
    // Encodes [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]
    const coords = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
    expect(coords.length).toBe(3);
    expect(coords[0][1]).toBeCloseTo(38.5, 4);
    expect(coords[0][0]).toBeCloseTo(-120.2, 4);
    expect(coords[2][1]).toBeCloseTo(43.252, 4);
    expect(coords[2][0]).toBeCloseTo(-126.453, 4);

    const cum = computeCumulativeDistances(coords);
    expect(cum.length).toBe(3);
    expect(cum[0]).toBe(0);
    expect(cum[1]).toBeGreaterThan(200);
    expect(cum[2]).toBeGreaterThan(cum[1]);
  });

  it('/api/radar uses a SINGLE upstream call when /live embeds polyline geometry and stops', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            isLive: true,
            lastUpdatedAt: '2026-12-23T00:10:00Z',
            locoType: 'WAP-7',
            geometry: '_p~iF~ps|U_ulLnnqC_mqNvxq`@',
            exceptions: [{ type: 'DIVERTED', message: 'Diverted via Gaya' }],
            currentLocation: {
              lat: 25.55,
              lng: 84.3,
              stationCode: 'RPR',
              stationName: 'Raghunathpur',
              delayMinutes: 65,
              status: 'DEPARTED',
            },
            stops: [
              { stationCode: 'PNBE', stationName: 'Patna Jn', scheduledDeparture: '22:00', distanceKm: 0, isHalt: true },
              { stationCode: 'RPR', stationName: 'Raghunathpur', scheduledArrival: '23:25', expectedArrival: '00:30', arrivalDelay: 65, distanceKm: 1692, isHalt: false },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const res = await radarGet({
      request: new Request('https://railway.thekvworld.com/api/radar?train=20501&date=2026-12-21'),
      env: {
        RAILWAY_API_PROVIDER: 'railradar',
        RAILWAY_API_BASE_URL: 'https://api.railradar.in/v1',
        RAILWAY_API_KEY: 'test-key',
      },
    });
    const body = await res.json();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0][0])).toContain('geometry=true');
    expect(String(fetchSpy.mock.calls[0][0])).toContain('format=polyline');
    expect(body.source).toBe('live');
    expect(body.isLive).toBe(true);
    expect(body.locoType).toBe('WAP-7');
    expect(body.exceptions.length).toBe(1);
    expect(body.stops.length).toBe(2);
    expect(body.geojson.geometry.type).toBe('LineString');
    expect(body.geojson.geometry.coordinates.length).toBe(3);
    expect(body.cumulativeDistances.length).toBe(3);
  });

  it('/api/radar poll mode calls haltsOnly + includeCoordinates=false only once', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            currentLocation: { stationCode: 'BXR', delayMinutes: 12 },
            stops: [{ stationCode: 'BXR', stationName: 'Buxar', isHalt: true }],
          },
        }),
        { status: 200 }
      )
    );

    const res = await radarGet({
      request: new Request('https://railway.thekvworld.com/api/radar?train=20501&date=2026-12-21&mode=poll&haltsOnly=true'),
      env: {
        RAILWAY_API_PROVIDER: 'railradar',
        RAILWAY_API_BASE_URL: 'https://api.railradar.in/v1',
        RAILWAY_API_KEY: 'test-key',
      },
    });
    const body = await res.json();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0][0])).toContain('includeCoordinates=false');
    expect(body.mode).toBe('poll');
    expect(body.geojson).toBeNull();
  });

  it('classifies all 4 RailRadar 3D rolling stock liveries and IST sky phases', () => {
    expect(classifyTrainLivery({ trainName: 'Patna - Howrah Vande Bharat' })).toBe('vande');
    expect(classifyTrainLivery({ trainName: 'Agartala Tejas Rajdhani Exp' })).toBe('premium');
    expect(classifyTrainLivery({ trainName: 'Patna - Ara MEMU' })).toBe('local');
    expect(classifyTrainLivery({ trainName: 'Poorva SF Express' })).toBe('express');

    // 12:00 UTC = 17:30 IST (Golden Hour sunset)
    expect(getISTTimePhase(new Date('2026-12-22T12:00:00Z')).phase).toBe('sunset');
    // 06:00 UTC = 11:30 IST (Daylight)
    expect(getISTTimePhase(new Date('2026-12-22T06:00:00Z')).phase).toBe('day');
    // 19:00 UTC = 00:30 IST (Night)
    expect(getISTTimePhase(new Date('2026-12-22T19:00:00Z')).phase).toBe('night');

    expect(computeTrackCurveX(20)).toBe(0);
    expect(computeTrackCurveX(-100)).toBeLessThan(0);
  });

  it('renders rich Train Inspector with delay pill, exceptions banner, all-halts toggle, and loco chip', () => {
    expect(formatDelayPill(0).label).toBe('ON TIME');
    expect(formatDelayPill(65).label).toBe('1H 5M LATE');

    const host = document.createElement('div');
    const onToggleHalts = vi.fn();
    const onToggleAutoRefresh = vi.fn();

    renderTrainInspector(host, {
      trainData: {
        trainNo: '20501',
        source: 'live',
        locoType: 'WAP-7',
        exceptions: [{ type: 'DIVERTED', message: 'Via Gaya' }],
        live: {
          currentStation: 'RPR',
          currentStationName: 'Raghunathpur',
          delayMinutes: 65,
          status: 'DEPARTED',
        },
        schedule: {
          trainName: 'Tejas Rajdhani Express',
          route: [
            { code: 'PNBE', name: 'Patna Jn', arrival: 'Source', departure: '22:00', isHalt: true },
            { code: 'RPR', name: 'Raghunathpur', arrival: '23:25', expectedArrival: '00:30', arrivalDelay: 65, isHalt: false },
          ],
        },
      },
      date: '2026-12-21',
      showAllHalts: true,
      autoRefresh: true,
      onToggleHalts,
      onToggleAutoRefresh,
    });

    expect(host.textContent).toContain('DIVERTED');
    expect(host.textContent).toContain('1H 5M LATE');
    expect(host.textContent).toContain('WAP-7');
    expect(host.textContent).toContain('Departed Raghunathpur');
    expect(host.textContent).toContain('00:30');
    expect(host.querySelector('.insp-rail-train')).not.toBeNull();

    host.querySelector('#insp-halts-toggle').click();
    expect(onToggleHalts).toHaveBeenCalledTimes(1);
    host.querySelector('#insp-auto-btn').click();
    expect(onToggleAutoRefresh).toHaveBeenCalledTimes(1);
  });

  it('renders Train Exception Info summary bar gracefully without fabricating counts', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: { cancelled: 240, diverted: 92, rescheduled: 152, partCancelled: 122 },
        }),
        { status: 200 }
      )
    );

    const el = document.createElement('section');
    renderExceptionsSummary(el);
    await new Promise((r) => setTimeout(r, 25));

    expect(el.textContent).toContain('TRAIN EXCEPTION INFO');
    expect(el.textContent).toContain('240');
    expect(el.textContent).toContain('92');
    expect(el.textContent).toContain('152');
    expect(el.textContent).toContain('122');
  });
});
