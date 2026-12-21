import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bootstrapRailRadarPage } from '../../js/railradarPage.js';
import worker from '../../worker.js';

describe('Phase 12 Dedicated /railradar Page & 3D Chase View', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rewrites /railradar to /railradar.html in worker.js', async () => {
    const assetsFetch = vi.fn(
      async (req) => new Response(`served:${new URL(req.url).pathname}`, { status: 200 })
    );
    const res = await worker.fetch(
      new Request('https://railway.thekvworld.com/railradar?train=12273&date=2026-12-21'),
      { ASSETS: { fetch: assetsFetch } },
      {}
    );
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('served:/railradar.html');
  });

  it('loads ?train=12273&date=2026-12-21, renders Train Inspector sidebar, dock, and 3D Chase controls', async () => {
    const html = readFileSync(path.resolve(process.cwd(), 'railradar.html'), 'utf8');
    document.body.innerHTML = html.match(/<body>([\s\S]*?)<script/i)[1];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (String(url).includes('/api/radar')) {
          return new Response(
            JSON.stringify({
              success: true,
              source: 'live',
              trainNo: '12273',
              date: '2026-12-21',
              live: { lat: 25.6, lng: 85.15, currentStation: 'PNBE', delayMinutes: 5, statusMessage: 'On Time' },
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              trainName: 'Howrah - New Delhi Duronto',
              runningDays: ['Mon', 'Fri'],
              distanceKm: 1447,
              duration: '17h 20m',
              route: [
                { stationCode: 'PNBE', stationName: 'Patna Jn', arrivalTime: '17:10', departureTime: '17:20', distanceKm: 544, platform: '4' },
              ],
            },
          }),
          { status: 200 }
        );
      })
    );

    bootstrapRailRadarPage(document, '?train=12273&date=2026-12-21');
    await new Promise((r) => setTimeout(r, 30));

    expect(document.getElementById('radar-search-input').value).toBe('12273');
    expect(document.getElementById('radar-date-input').value).toBe('2026-12-21');
    expect(document.getElementById('radar-inspector-host').style.display).not.toBe('none');
    expect(document.getElementById('radar-inspector-host').textContent).toContain('12273');

    // Toggle 3D Chase View
    document.getElementById('dock-3d').click();
    expect(document.getElementById('radar-3d-stage').style.display).toBe('block');
    expect(document.getElementById('radar-3d-controls').style.display).toBe('inline-flex');

    const frontBtn = document.querySelector('[data-cam-mode="front"]');
    frontBtn.click();
    expect(frontBtn.classList.contains('cam-btn--active')).toBe(true);
  });
});
