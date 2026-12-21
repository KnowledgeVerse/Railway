import { API_CONFIG } from '../config/app.js';
import { findDemoTrainsBetweenStations, getDemoChart } from './demoData.js';
import { validateAndNormalizeChartResponse } from './normalizer.js';

export const DemoAdapter = {
  name: 'demo',
  async fetchChart(query) {
    return validateAndNormalizeChartResponse(getDemoChart(query));
  },
};

export const CloudflareApiAdapter = {
  name: 'cloudflare-api',
  async fetchChart({ trainNo, date, boardingStation }, timeoutMs = API_CONFIG.defaultTimeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const url = `${API_CONFIG.chartEndpoint}?trainNo=${encodeURIComponent(
        trainNo
      )}&date=${encodeURIComponent(date)}&boardingStation=${encodeURIComponent(
        boardingStation
      )}`;

      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) {
        const code =
          response.status === 429
            ? 'API_RATE_LIMIT'
            : response.status === 404
              ? 'TRAIN_NOT_FOUND'
              : 'API_UNAVAILABLE';
        throw { code, statusCode: response.status };
      }

      const raw = await response.json();
      return validateAndNormalizeChartResponse(raw);
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw { code: 'API_TIMEOUT' };
      }
      if (err?.code) {
        throw err;
      }
      throw { code: 'API_UNAVAILABLE' };
    } finally {
      clearTimeout(timer);
    }
  },
};

export async function fetchChartWithMode({ query, dataMode, fallbackEnabled }) {
  if (dataMode === 'DEMO') {
    const data = await DemoAdapter.fetchChart(query);
    return { mode: 'DEMO', data };
  }

  try {
    const data = await CloudflareApiAdapter.fetchChart(query);
    return { mode: 'LIVE', data };
  } catch (err) {
    if (fallbackEnabled) {
      const fallbackRaw = getDemoChart(query);
      fallbackRaw.source = 'fallback';
      fallbackRaw.meta = {
        ...fallbackRaw.meta,
        fallbackReason: err?.code ?? 'API_UNAVAILABLE',
      };
      return {
        mode: 'FALLBACK',
        data: validateAndNormalizeChartResponse(fallbackRaw),
      };
    }
    throw err;
  }
}

export async function fetchTrainsBetweenWithMode({ from, to, date, dataMode, fallbackEnabled }) {
  if (dataMode === 'DEMO') {
    return { mode: 'DEMO', trains: findDemoTrainsBetweenStations(from, to) };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_CONFIG.defaultTimeoutMs);

  try {
    const url = `/api/between?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${
      date ? `&date=${encodeURIComponent(date)}` : ''
    }`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw { code: res.status === 429 ? 'API_RATE_LIMIT' : 'API_UNAVAILABLE' };
    }
    const payload = await res.json();
    if (!payload || payload.success !== true || !Array.isArray(payload.trains)) {
      throw { code: 'INVALID_PROVIDER_RESPONSE' };
    }
    return {
      mode: payload.source === 'fallback' ? 'FALLBACK' : 'LIVE',
      trains: payload.trains,
    };
  } catch (err) {
    if (fallbackEnabled) {
      return {
        mode: 'FALLBACK',
        trains: findDemoTrainsBetweenStations(from, to),
      };
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
