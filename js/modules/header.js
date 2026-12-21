import { APP_BRAND } from '../config/app.js';
import { getTranslation } from '../i18n/index.js';
import { railwayStore } from '../state/store.js';
import { escapeHtml } from '../utils/dom.js';
import { ICONS } from '../utils/icons.js';

export function renderHeader(container, state) {
  const t = getTranslation(state.language);
  const modeLabel = t.modes[state.dataMode] ?? state.dataMode;

  container.innerHTML = `
    <div class="header-inner">
      <div class="brand-group">
        <div class="brand-logo">${ICONS.train}</div>
        <div>
          <div class="brand-title-row">
            <h1 class="brand-title">${escapeHtml(t.brand.title)}</h1>
            <span class="mode-badge mode-badge--${escapeHtml(state.dataMode)}">
              ${ICONS.radio}
              <span>${escapeHtml(modeLabel)}</span>
            </span>
          </div>
          <p class="brand-subtitle">
            ${escapeHtml(t.brand.subtitle)}
            <a
              href="${APP_BRAND.parentUrl}"
              target="_blank"
              rel="noopener noreferrer"
              class="parent-link"
            >
              ${escapeHtml(t.brand.visitParent)}
              ${ICONS.externalLink}
            </a>
          </p>
        </div>
      </div>

      <div class="header-controls">
        <a href="/railradar" class="lang-btn" style="text-decoration: none;">
          ${ICONS.radio}
          <span>Live Radar</span>
        </a>

        <div class="segmented-control" role="group" aria-label="${escapeHtml(t.phase1.activeMode)}">
          ${['DEMO', 'LIVE']
            .map((mode) => {
              const activeClass = state.dataMode === mode ? 'segmented-btn--active' : '';
              return `<button type="button" class="segmented-btn ${activeClass}" data-action="set-mode" data-mode="${mode}">${mode}</button>`;
            })
            .join('')}
        </div>

        <button
          type="button"
          class="lang-btn"
          data-action="toggle-language"
          aria-label="${escapeHtml(t.nav.language)}"
        >
          ${ICONS.languages}
          <span>${state.language === 'en' ? 'EN / हिं' : 'हिं / EN'}</span>
        </button>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-action="set-mode"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-mode');
      if (mode === 'DEMO' || mode === 'LIVE') {
        railwayStore.setDataMode(mode);
      }
    });
  });

  const langBtn = container.querySelector('[data-action="toggle-language"]');
  if (langBtn) {
    langBtn.addEventListener('click', () => {
      railwayStore.toggleLanguage();
    });
  }
}
