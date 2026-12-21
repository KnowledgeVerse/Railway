import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestGet } from '../../functions/api/chart.js';
import { planSmartBerthOptions } from '../../js/services/journeyPlanner.js';

function createMockKV() {
  const store = new Map();
  return {
    get: vi.fn(async (key) => {
      const val = store.get(key);
      return val ? JSON.parse(val) : null;
    }),
    put: vi.fn(async (key, val) => {
      store.set(key, val);
    }),
  };
}

describe('Phase 6 Cloudflare Backend & Smart Journey Planner', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects invalid query params with 400 and never leaks secrets', async () => {
    const req = new Request('https://railway.thekvworld.com/api/chart?trainNo=12&date=bad&boardingStation=1', {
      headers: { Origin: 'https://railway.thekvworld.com' },
    });
    const res = await onRequestGet({
      request: req,
      env: { RAILWAY_API_KEY: 'SUPER_SECRET_KEY', RAILWAY_API_URL: 'https://api.example/chart' },
    });

    expect(res.status).toBe(400);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://railway.thekvworld.com');
    const bodyText = await res.text();
    expect(bodyText).not.toContain('SUPER_SECRET_KEY');
  });

  it('returns cached response from RAILWAY_CACHE on cache hit', async () => {
    const kv = createMockKV();
    await kv.put(
      'chart:12393:2026-12-21:PNBE',
      JSON.stringify({ success: true, source: 'live', trainNo: '12393', coaches: [] })
    );

    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const req = new Request('https://railway.thekvworld.com/api/chart?trainNo=12393&date=2026-12-21&boardingStation=PNBE');
    const res = await onRequestGet({
      request: req,
      env: { RAILWAY_CACHE: kv, RAILWAY_API_KEY: 'SECRET', RAILWAY_API_URL: 'https://api.example/chart' },
    });

    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.cached).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('fetches upstream provider on cache miss, normalizes, caches in KV, and handles 429 fallback', async () => {
    const kv = createMockKV();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            trainNo: '12393',
            trainName: 'SAMPOORNA KRANTI',
            coaches: [{ coachName: 'B1', classCode: '3A', totalBerths: 72, vacantCount: 1, berths: [] }],
          }),
          { status: 200 }
        )
      )
    );

    const req = new Request('https://railway.thekvworld.com/api/chart?trainNo=12393&date=2026-12-21&boardingStation=PNBE');
    const res = await onRequestGet({
      request: req,
      env: { RAILWAY_CACHE: kv, RAILWAY_API_KEY: 'SECRET', RAILWAY_API_URL: 'https://api.example/chart' },
    });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.source).toBe('live');
    expect(json.cached).toBe(false);
    expect(kv.put).toHaveBeenCalledTimes(1);

    // Now test 429 rate-limit fallback
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('Rate limit', { status: 429 })));
    const req2 = new Request('https://railway.thekvworld.com/api/chart?trainNo=12951&date=2026-12-21&boardingStation=MMCT');
    const res2 = await onRequestGet({
      request: req2,
      env: { RAILWAY_CACHE: kv, RAILWAY_API_KEY: 'SECRET', RAILWAY_API_URL: 'https://api.example/chart', ENABLE_DEMO_FALLBACK: 'true' },
    });
    const json2 = await res2.json();
    expect(res2.status).toBe(200);
    expect(json2.source).toBe('fallback');
    expect(json2.meta.fallbackReason).toBe('API_RATE_LIMIT');
  });

  it('plans Direct and Same-Coach Split continuity prioritizing zero-gap then minimal-gap coverage', () => {
    const mockChart = {
      route: [
        { code: 'NDLS' },
        { code: 'CNB' },
        { code: 'PRYJ' },
        { code: 'PNBE' },
        { code: 'HWH' },
      ],
      coaches: [
        {
          coachName: 'B1',
          classCode: '3A',
          berths: [
            { berthNo: 10, type: 'LB', status: 'PARTIAL', from: 'NDLS', to: 'CNB' },
            { berthNo: 22, type: 'UB', status: 'PARTIAL', from: 'CNB', to: 'HWH' },
          ],
        },
        {
          coachName: 'B2',
          classCode: '3A',
          berths: [
            { berthNo: 5, type: 'LB', status: 'PARTIAL', from: 'NDLS', to: 'CNB' },
            { berthNo: 18, type: 'MB', status: 'PARTIAL', from: 'PRYJ', to: 'HWH' },
          ],
        },
        {
          coachName: 'A1',
          classCode: '2A',
          berths: [
            { berthNo: 4, type: 'LB', status: 'FULL', from: 'NDLS', to: 'HWH' },
          ],
        },
      ],
    };

    const plan = planSmartBerthOptions(mockChart, 'NDLS', 'HWH');
    expect(plan.direct.length).toBe(1);
    expect(plan.direct[0].coachName).toBe('A1');
    expect(plan.direct[0].berthNo).toBe(4);

    // B1 has 0-gap (100% covered) and must rank ahead of B2 (1-stop gap, 75% covered)
    expect(plan.sameCoachSplit.length).toBe(2);
    expect(plan.sameCoachSplit[0].coachName).toBe('B1');
    expect(plan.sameCoachSplit[0].gapStops).toBe(0);
    expect(plan.sameCoachSplit[0].coveragePercent).toBe(100);

    expect(plan.sameCoachSplit[1].coachName).toBe('B2');
    expect(plan.sameCoachSplit[1].gapStops).toBe(1);
    expect(plan.sameCoachSplit[1].coveragePercent).toBe(75);
  });
});
