import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  RAILRADAR_ENDPOINTS,
  buildUpstreamEndpoint,
} from '../../functions/api/railradar.js';
import worker from '../../worker.js';

describe('Phase 13 Unified 28-Endpoint RailRadar Gateway', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('registers all 28 RailRadar v1 endpoints', () => {
    expect(Object.keys(RAILRADAR_ENDPOINTS).length).toBe(28);
    expect(RAILRADAR_ENDPOINTS.journeyPlan.method).toBe('POST');
    expect(RAILRADAR_ENDPOINTS.localCities.path).toBe('/lookup/trains/local/cities');
  });

  it('builds upstream path placeholders and forwards query parameters cleanly', () => {
    const url = buildUpstreamEndpoint(
      'https://api.railradar.in/v1',
      RAILRADAR_ENDPOINTS.stationCoachPosition,
      new URLSearchParams({ number: '12393', station: 'PNBE' })
    );
    expect(url).toBe('https://api.railradar.in/v1/trains/12393/coaches/PNBE');

    const seatUrl = buildUpstreamEndpoint(
      'https://api.railradar.in/v1',
      RAILRADAR_ENDPOINTS.seatAvailability,
      new URLSearchParams({ number: '12393', from: 'PNBE', to: 'NDLS', date: '2026-12-21' })
    );
    expect(seatUrl).toBe(
      'https://api.railradar.in/v1/trains/12393/seats?from=PNBE&to=NDLS&date=2026-12-21'
    );
  });

  it('routes GET and POST /api/railradar/* endpoints through worker.js with auth and KV cache', async () => {
    const kvStore = new Map();
    const mockKv = {
      get: vi.fn(async (k) => (kvStore.has(k) ? JSON.parse(kvStore.get(k)) : null)),
      put: vi.fn(async (k, v) => kvStore.set(k, v)),
    };

    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ data: { ok: true } }), { status: 200 })
    );
    vi.stubGlobal('fetch', fetchMock);

    const env = {
      RAILWAY_API_BASE_URL: 'https://api.railradar.in/v1',
      RAILWAY_API_KEY: 'rr_secret_key',
      RAILWAY_CACHE: mockKv,
    };

    // Test GET stationLive
    const res1 = await worker.fetch(
      new Request('https://railway.thekvworld.com/api/railradar/stationLive?code=PNBE'),
      env,
      {}
    );
    expect(res1.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.railradar.in/v1/stations/PNBE/live',
      expect.objectContaining({ method: 'GET' })
    );

    // Test POST journeyPlan
    const res2 = await worker.fetch(
      new Request('https://railway.thekvworld.com/api/railradar/journeyPlan', {
        method: 'POST',
        body: JSON.stringify({ from: 'PNBE', to: 'NDLS' }),
      }),
      env,
      {}
    );
    expect(res2.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.railradar.in/v1/journeys/plan',
      expect.objectContaining({ method: 'POST' })
    );
  });
});
