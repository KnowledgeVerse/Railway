/**
 * Builds provider-specific authentication headers based on RAILWAY_API_PROVIDER.
 * Supported providers: railradar | irctc_dev | railcore | rapidapi | custom
 */
export function buildProviderHeaders(env, targetUrl = '') {
  const provider = String(env?.RAILWAY_API_PROVIDER || 'custom').trim().toLowerCase();
  const apiKey = String(env?.RAILWAY_API_KEY || '').trim();

  const headers = {
    Accept: 'application/json',
  };

  if (!apiKey) {
    return headers;
  }

  switch (provider) {
    case 'railradar':
      headers['Authorization'] = `Bearer ${apiKey}`;
      break;
    case 'irctc_dev':
      headers['x-api-key'] = apiKey;
      break;
    case 'railcore':
      headers['X-RailCore-Key'] = apiKey;
      break;
    case 'rapidapi': {
      headers['X-RapidAPI-Key'] = apiKey;
      if (targetUrl) {
        try {
          headers['X-RapidAPI-Host'] = new URL(targetUrl).host;
        } catch {
          // ignore invalid URL host extraction
        }
      }
      break;
    }
    case 'custom':
    default:
      headers['Authorization'] = `Bearer ${apiKey}`;
      headers['X-API-Key'] = apiKey;
      break;
  }

  return headers;
}
