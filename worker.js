import * as betweenFn from './functions/api/between.js';
import * as chartFn from './functions/api/chart.js';
import * as lookupFn from './functions/api/lookup.js';
import * as pnrFn from './functions/api/pnr.js';
import * as radarFn from './functions/api/radar.js';
import { handleRailRadarGateway } from './functions/api/railradar.js';

const API_ROUTES = {
  '/api/chart': chartFn,
  '/api/between': betweenFn,
  '/api/lookup': lookupFn,
  '/api/pnr': pnrFn,
  '/api/radar': radarFn,
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const context = { request, env, ctx };
    const handler = API_ROUTES[url.pathname];

    if (handler) {
      if (request.method === 'OPTIONS') return handler.onRequestOptions(context);
      if (request.method === 'GET') return handler.onRequestGet(context);
      return new Response('Method Not Allowed', { status: 405 });
    }

    if (url.pathname.startsWith('/api/railradar/')) {
      const endpointKey = url.pathname.slice('/api/railradar/'.length).replace(/\/+$/, '');
      return handleRailRadarGateway(context, endpointKey);
    }

    if (env?.ASSETS) {
      if (url.pathname === '/railradar' || url.pathname === '/railradar/') {
        const assetUrl = new URL('/railradar.html', url.origin);
        return env.ASSETS.fetch(
          new Request(assetUrl.toString(), { method: request.method, headers: request.headers })
        );
      }
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
};
