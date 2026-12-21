import * as betweenFn from './functions/api/between.js';
import * as chartFn from './functions/api/chart.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const context = { request, env, ctx };

    if (url.pathname === '/api/chart') {
      if (request.method === 'OPTIONS') return chartFn.onRequestOptions(context);
      if (request.method === 'GET') return chartFn.onRequestGet(context);
      return new Response('Method Not Allowed', { status: 405 });
    }

    if (url.pathname === '/api/between') {
      if (request.method === 'OPTIONS') return betweenFn.onRequestOptions(context);
      if (request.method === 'GET') return betweenFn.onRequestGet(context);
      return new Response('Method Not Allowed', { status: 405 });
    }

    if (env?.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
};
