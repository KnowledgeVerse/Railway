import { escapeHtml } from '../utils/dom.js';

let loadedOnce = false;
let cachedSummary = null;
let loadError = null;

/**
 * Renders the live Indian Railways Train Exception Info bar (Cancelled / Diverted / Rescheduled / Part Cancel),
 * backed by the existing /api/railradar/exceptionsSummary Cloudflare Worker gateway.
 * Never fabricates live counts when offline or unauthorized.
 */
export function renderExceptionsSummary(container) {
  if (!container) return;

  const renderState = () => {
    if (cachedSummary) {
      const c = Number(cachedSummary.cancelled ?? cachedSummary.totalCancelled ?? 0);
      const d = Number(cachedSummary.diverted ?? cachedSummary.totalDiverted ?? 0);
      const r = Number(cachedSummary.rescheduled ?? cachedSummary.totalRescheduled ?? 0);
      const p = Number(
        cachedSummary.partCancelled ??
          cachedSummary.partialCancelled ??
          cachedSummary.totalPartCancelled ??
          0
      );
      container.style.display = '';
      container.innerHTML = `
        <div class="exc-bar-head">
          <span class="exc-bar-title">TRAIN EXCEPTION INFO</span>
          <a href="/railradar" class="exc-bar-link">Open Live Radar &rarr;</a>
        </div>
        <div class="exc-grid">
          <div class="exc-card"><span class="exc-val exc-val--red">${escapeHtml(c)}</span><span class="exc-lbl">Cancelled</span></div>
          <div class="exc-card"><span class="exc-val exc-val--amber">${escapeHtml(d)}</span><span class="exc-lbl">Diverted</span></div>
          <div class="exc-card"><span class="exc-val exc-val--blue">${escapeHtml(r)}</span><span class="exc-lbl">Rescheduled</span></div>
          <div class="exc-card"><span class="exc-val exc-val--orange">${escapeHtml(p)}</span><span class="exc-lbl">Part Cancel</span></div>
        </div>
      `;
      return;
    }

    container.style.display = '';
    container.innerHTML = `
      <div class="exc-bar-head">
        <span class="exc-bar-title">TRAIN EXCEPTION INFO</span>
        <a href="/railradar" class="exc-bar-link">Open Live Radar &rarr;</a>
      </div>
      <div class="exc-grid">
        <div class="exc-card"><span class="exc-val exc-val--muted">&mdash;</span><span class="exc-lbl">Cancelled</span></div>
        <div class="exc-card"><span class="exc-val exc-val--muted">&mdash;</span><span class="exc-lbl">Diverted</span></div>
        <div class="exc-card"><span class="exc-val exc-val--muted">&mdash;</span><span class="exc-lbl">Rescheduled</span></div>
        <div class="exc-card"><span class="exc-val exc-val--muted">&mdash;</span><span class="exc-lbl">Part Cancel</span></div>
      </div>
      ${loadError ? `<div class="exc-note">${escapeHtml(loadError)}</div>` : ''}
    `;
  };

  renderState();

  if (loadedOnce || typeof fetch !== 'function') return;
  loadedOnce = true;

  fetch('/api/railradar/exceptionsSummary')
    .then(async (res) => {
      if (!res.ok) {
        loadError =
          res.status === 401 || res.status === 403
            ? 'Configure a valid RAILWAY_API_KEY in Cloudflare to load live exception counts.'
            : 'Live exception summary unavailable right now.';
        renderState();
        return;
      }
      const json = await res.json();
      const data = json?.data ?? json;
      if (data && typeof data === 'object') {
        cachedSummary = data;
        loadError = null;
      }
      renderState();
    })
    .catch(() => {
      loadError = 'Live exception summary unavailable offline.';
      renderState();
    });
}
