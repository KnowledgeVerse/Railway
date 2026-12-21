import { getTranslation } from '../i18n/index.js';
import { railwayStore } from '../state/store.js';
import { escapeHtml } from '../utils/dom.js';
import { ICONS } from '../utils/icons.js';

export function renderRakeComposition(container, state) {
  const rake = state.chartData?.rakeComposition;
  if (!Array.isArray(rake) || rake.length === 0) {
    container.innerHTML = '';
    container.style.display = 'none';
    return;
  }

  container.style.display = '';
  const t = getTranslation(state.language);
  const passengerCount = rake.filter((u) => u.isPassengerCoach).length;

  container.innerHTML = `
    <div class="panel-header-row">
      <h3 class="section-heading">
        ${ICONS.train}
        <span>${escapeHtml(t.phase3.rakeTitle)}</span>
      </h3>
      <div class="coach-legend">
        <span>${escapeHtml(t.phase3.totalRakeUnits)}: <strong class="mono">${rake.length}</strong></span>
        <span>${escapeHtml(t.phase3.passengerCoaches)}: <strong class="mono">${passengerCount}</strong></span>
      </div>
    </div>

    <div class="rake-scroll" role="list" aria-label="${escapeHtml(t.phase3.rakeTitle)}">
      ${rake
        .map((unit) => {
          const isCoach = Boolean(unit.isPassengerCoach);
          const isActive = isCoach && state.selectedCoachName === unit.code;
          const classes = [
            'rake-unit',
            isCoach ? 'rake-unit--coach' : 'rake-unit--non-passenger',
            isActive ? 'rake-unit--active' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return `
            <button
              type="button"
              class="${classes}"
              ${isCoach ? `data-rake-coach="${escapeHtml(unit.code)}"` : 'disabled'}
              aria-pressed="${isActive ? 'true' : 'false'}"
            >
              <span class="rake-pos">#${escapeHtml(unit.position)}</span>
              <span class="rake-code">${escapeHtml(unit.code)}</span>
              <span class="rake-class">${escapeHtml(unit.classCode)}</span>
              ${
                isCoach
                  ? `<span class="rake-vacant">${escapeHtml(unit.vacantCount ?? 0)} ${escapeHtml(t.phase3.vacantLabel)}</span>`
                  : ''
              }
            </button>
          `;
        })
        .join('')}
    </div>
  `;

  container.querySelectorAll('[data-rake-coach]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const coachName = btn.getAttribute('data-rake-coach');
      if (coachName) {
        railwayStore.selectCoach(coachName);
      }
    });
  });
}
