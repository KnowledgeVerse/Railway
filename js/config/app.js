export const APP_BRAND = {
  name: 'KV RAILWAY',
  subtitle: 'A Knowledge Verse Initiative | Part of THE KV WORLD',
  parentBrand: 'THE KV WORLD',
  parentUrl: 'https://thekvworld.com',
  productionUrl: 'https://railway.thekvworld.com',
  version: '0.1.0-phase1',
};

export const API_CONFIG = {
  chartEndpoint: '/api/chart',
  defaultTimeoutMs: 12000,
  cacheTtlSeconds: 300,
};

export const PLANNED_MODULES = [
  { id: 'pnr-status', key: 'pnrStatus', status: 'PLANNED' },
  { id: 'train-running-status', key: 'runningStatus', status: 'PLANNED' },
  { id: 'seat-availability', key: 'seatAvailability', status: 'PLANNED' },
  { id: 'train-schedule', key: 'trainSchedule', status: 'PLANNED' },
  { id: 'coach-position', key: 'coachPosition', status: 'PLANNED' },
  { id: 'railway-analytics', key: 'railwayAnalytics', status: 'PLANNED' },
];
