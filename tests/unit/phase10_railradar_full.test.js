import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from '../../worker.js';

describe('Phase 10 Full RailRadar API Integration & Worker Routing', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('aggregates RailRadar schedule, coaches, seats, and live status via /api/chart', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.endsWith('/trains/12393')) {
          return new Response(
            JSON.stringify({
              data: {
                trainNumber: '12393',
                trainName: 'SAMPOORNA KRANTI EXP',
                runningDays: ['SUN', 'MON'],
                route: [
                  { stationCode: 'PNBE', stationName: 'PATNA JN', departureTime: '19:25', distanceKm: 0 },
                  { stationCode: 'NDLS', stationName: 'NEW DELHI', arrivalTime: '07:55', distanceKm: 1002 },
                ],
              },
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/trains/12393/coaches')) {
          return new Response(
            JSON.stringify({
              data: { coaches: [{ coachName: 'B1', classCode: '3A', totalBerths: 72, position: 3 }] },
            }),
            { status: 200 }
          );
        }
        if (url.includes('/trains/12393/seats')) {
          return new Response(
            JSON.stringify({
              data: { availability: [{ date: '2026-12-21', classCode: '3A', status: 'AVL 14' }] },
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/trains/12393/live')) {
          return new Response(
            JSON.stringify({
              data: { currentStation: 'DDU', delayMinutes: 0, statusMessage: 'On Time' },
            }),
            { status: 200 }
          );
        }
        return new Response('Not found', { status: 404 });
      })
    );

    const req = new Request('https://railway.thekvworld.com/api/chart?trainNo=12393&date=2026-12-21&boardingStation=PNBE');
    const res = await worker.fetch(
      req,
      {
        RAILWAY_API_PROVIDER: 'railradar',
        RAILWAY_API_BASE_URL: 'https://api.railradar.in/v1',
        RAILWAY_API_KEY: 'rr_test_key',
      },
      {}
    );

    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.source).toBe('live');
    expect(json.trainName).toBe('SAMPOORNA KRANTI EXP');
    expect(json.coaches.length).toBe(1);
    expect(json.route.length).toBe(2);
    expect(json.liveStatus.currentStation).toBe('DDU');
  });

  it('routes /api/lookup and /api/pnr cleanly with validation', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.includes('/lookup/search/trains')) {
          return new Response(
            JSON.stringify({ data: [{ trainNumber: '12393', trainName: 'SAMPOORNA KRANTI' }] }),
            { status: 200 }
          );
        }
        if (url.includes('/pnr/1234567890')) {
          return new Response(JSON.stringify({ data: { pnr: '1234567890', status: 'CNF' } }), {
            status: 200,
          });
        }
        return new Response('{}', { status: 404 });
      })
    );

    const env = {
      RAILWAY_API_PROVIDER: 'railradar',
      RAILWAY_API_BASE_URL: 'https://api.railradar.in/v1',
      RAILWAY_API_KEY: 'rr_test_key',
    };

    const lookupRes = await worker.fetch(
      new Request('https://railway.thekvworld.com/api/lookup?type=trains&q=12393'),
      env,
      {}
    );
    const lookupJson = await lookupRes.json();
    expect(lookupRes.status).toBe(200);
    expect(lookupJson.items[0].trainNo).toBe('12393');

    const badPnrRes = await worker.fetch(
      new Request('https://railway.thekvworld.com/api/pnr?pnr=123'),
      env,
      {}
    );
    expect(badPnrRes.status).toBe(400);

    const pnrRes = await worker.fetch(
      new Request('https://railway.thekvworld.com/api/pnr?pnr=1234567890'),
      env,
      {}
    );
    const pnrJson = await pnrRes.json();
    expect(pnrRes.status).toBe(200);
    expect(pnrJson.data.status).toBe('CNF');
  });
});
