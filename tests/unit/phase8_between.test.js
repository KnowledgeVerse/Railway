import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  normalizeBetweenResponse,
  onRequestGet,
  toDDMMYYYY,
} from '../../functions/api/between.js';

describe('/api/between Upstream Adapter & Caching', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('converts ISO YYYY-MM-DD to DD-MM-YYYY', () => {
    expect(toDDMMYYYY('2026-12-21')).toBe('21-12-2026');
    expect(toDDMMYYYY('')).toBe('');
  });

  it('normalizes exact upstream /between/{from}/{to} payload', () => {
    const sample = {
      success: true,
      data: {
        from: 'HWH',
        to: 'NDLS',
        date: null,
        count: 1,
        trains: [
          {
            train_no: '22857',
            train_name: 'SRC ANVT SF EXP',
            from_stn_code: 'SRC',
            to_stn_code: 'ANVT',
            from_time: '10.00',
            to_time: '08.50',
            travel_time: '22.50',
            running_days: '1000000',
            runs_on: ['Mon'],
          },
        ],
      },
      generatedTimeStamp: 1783840492000,
    };

    const normalized = normalizeBetweenResponse(sample, {
      from: 'HWH',
      to: 'NDLS',
      date: '2026-12-21',
    });

    expect(normalized.success).toBe(true);
    expect(normalized.count).toBe(1);
    expect(normalized.trains[0].trainNo).toBe('22857');
    expect(normalized.trains[0].trainName).toBe('SRC ANVT SF EXP');
    expect(normalized.trains[0].from.code).toBe('SRC');
    expect(normalized.trains[0].from.departure).toBe('10.00');
    expect(normalized.trains[0].to.arrival).toBe('08.50');
    expect(normalized.trains[0].travelTime).toBe('22.50');
    expect(normalized.trains[0].runningDays).toEqual(['MON']);
  });

  it('normalizes RailRadar nested train, fromStation, and toStation objects', () => {
    const railRadarSample = {
      success: true,
      data: {
        from: { code: 'NDLS', name: 'New Delhi' },
        to: { code: 'PNBE', name: 'Patna Jn' },
        trains: [
          {
            train: {
              number: '12394',
              name: 'SAMPOORNA KRANTI EXP',
              runDays: ['sun', 'mon', 'tue'],
            },
            fromStation: { code: 'NDLS', departure: '17:30' },
            toStation: { code: 'PNBE', arrival: '06:35' },
            duration: 785,
          },
        ],
      },
    };

    const res = normalizeBetweenResponse(
      railRadarSample,
      { from: 'NDLS', to: 'PNBE', date: '2026-12-22' },
      { RAILWAY_API_PROVIDER: 'railradar' }
    );
    expect(res.from).toBe('NDLS');
    expect(res.to).toBe('PNBE');
    expect(res.trains[0].trainNo).toBe('12394');
    expect(res.trains[0].trainName).toBe('SAMPOORNA KRANTI EXP');
    expect(res.trains[0].from.code).toBe('NDLS');
    expect(res.trains[0].from.departure).toBe('17:30');
    expect(res.trains[0].to.code).toBe('PNBE');
    expect(res.trains[0].to.arrival).toBe('06:35');
    expect(res.trains[0].travelTime).toBe('13h 05m');
    expect(res.trains[0].runningDays).toEqual(['SUN', 'MON', 'TUE']);
  });

  it('calls upstream /between/{from}/{to}?date=DD-MM-YYYY and caches result', async () => {
    const kvStore = new Map();
    const mockKv = {
      get: vi.fn(async (k) => (kvStore.has(k) ? JSON.parse(kvStore.get(k)) : null)),
      put: vi.fn(async (k, v) => kvStore.set(k, v)),
    };

    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            from: 'HWH',
            to: 'NDLS',
            count: 1,
            trains: [
              {
                train_no: '22857',
                train_name: 'SRC ANVT SF EXP',
                from_stn_code: 'SRC',
                to_stn_code: 'ANVT',
                from_time: '10.00',
                to_time: '08.50',
                travel_time: '22.50',
                running_days: '1000000',
                runs_on: ['Mon'],
              },
            ],
          },
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const req = new Request('http://localhost:8040/api/between?from=HWH&to=NDLS&date=2026-12-21');
    const res = await onRequestGet({
      request: req,
      env: {
        RAILWAY_API_BASE_URL: 'https://railway-api.example',
        RAILWAY_CACHE: mockKv,
      },
    });

    const json = await res.json();
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://railway-api.example/between/HWH/NDLS?date=21-12-2026',
      expect.any(Object)
    );
    expect(json.trains[0].trainNo).toBe('22857');
    expect(mockKv.put).toHaveBeenCalledTimes(1);
  });
});
