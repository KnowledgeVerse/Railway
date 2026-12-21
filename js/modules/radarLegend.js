import { TRAIN_CATEGORIES } from '../config/mapConfig.js';
import { escapeHtml } from '../utils/dom.js';

export function buildChevronSvg(color, size = 14) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${escapeHtml(color)}" stroke="#ffffff" stroke-width="1.5" aria-hidden="true"><path d="M12 2L20 21L12 16.5L4 21L12 2Z"/></svg>`;
}

export function renderMapDetailsLegend(
  container,
  { trains, visibleCategories, onToggleCategory, onToggleAll, onClose }
) {
  if (!container) return;

  const counts = {};
  for (const cat of TRAIN_CATEGORIES) counts[cat.key] = 0;
  for (const tr of trains ?? []) {
    const key = tr.category || 'other';
    counts[key] = (counts[key] ?? 0) + 1;
  }

  const allHidden = visibleCategories.size === 0;

  container.innerHTML = `
    <div class="legend-panel" role="dialog" aria-label="Map Details">
      <div class="legend-header">
        <span class="legend-title">Map Details</span>
        <div style="display:flex;align-items:center;gap:0.6rem;">
          <button type="button" class="legend-action-link" id="legend-toggle-all">
            ${allHidden ? 'Show All' : 'Hide All'}
          </button>
          <button type="button" class="mc-close-btn" id="legend-close" aria-label="Close Legend">&#10005;</button>
        </div>
      </div>

      <div class="legend-list">
        ${TRAIN_CATEGORIES.map((cat) => {
          const active = visibleCategories.has(cat.key);
          return `
            <button
              type="button"
              class="legend-row ${active ? '' : 'legend-row--hidden'}"
              data-legend-cat="${cat.key}"
              aria-pressed="${active ? 'true' : 'false'}"
            >
              <span class="legend-row-left">
                <span class="legend-dot" style="background:${cat.color};"></span>
                <span style="display:inline-flex;transform:rotate(45deg);">${buildChevronSvg(cat.color, 12)}</span>
                <span>${escapeHtml(cat.label)}</span>
              </span>
              <span class="legend-count">${counts[cat.key] ?? 0}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;

  container.querySelector('#legend-close')?.addEventListener('click', onClose);
  container.querySelector('#legend-toggle-all')?.addEventListener('click', () => {
    onToggleAll(allHidden);
  });
  container.querySelectorAll('[data-legend-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onToggleCategory(btn.getAttribute('data-legend-cat'));
    });
  });
}
