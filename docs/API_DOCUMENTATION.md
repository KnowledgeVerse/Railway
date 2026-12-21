# API DOCUMENTATION — KV RAILWAY

## Frontend-to-Backend Endpoint
`GET /api/chart?trainNo={5-digit}&date={YYYY-MM-DD}&boardingStation={2-5-alpha}`

### Normalized Response Contract (`NormalizedChartResponse`)
```ts
{
  success: boolean;
  source: 'demo' | 'live' | 'fallback';
  cached: boolean;
  trainNo: string;
  trainName: string;
  journeyDate: string;
  boardingStation: string;
  chartStatus: 'PREPARED' | 'NOT_PREPARED' | 'PARTIALLY_PREPARED' | 'UNKNOWN';
  lastUpdated: string;
  coaches: CoachData[];
  meta: Record<string, unknown>;
}
```

### Cloudflare Backend Secrets & Bindings (Phase 6)
- `RAILWAY_API_KEY` (Secret)
- `RAILWAY_API_URL` (Environment variable)
- `RAILWAY_CACHE` (Cloudflare KV Namespace binding, TTL 300–600s)
- Cache Key Format: `chart:{trainNo}:{date}:{boardingStation}`
