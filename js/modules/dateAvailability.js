import { getTranslation } from '../i18n/index.js';
import { formatDisplayDate } from '../utils/date.js';
import { escapeHtml } from '../utils/dom.js';
import { ICONS } from '../utils/icons.js';
import { executeChartSearch } from './search.js';

export function renderDateAvailability(container, state) {
  const rows = state.chartData?.dateWiseAvailability;
  if (!Array.isArray(rows) || rows.length === 0) {
    container.innerHTML = '';
    container.style.display = 'none';
    return;
  }

  container.style.display = '';
  const t = getTranslation(state.language);

  container.innerHTML = `
    <div class="panel-header-row">
      <h3 class="section-heading">
        ${ICONS.calendar}
        <span>${escapeHtml(t.phase3.dateAvailabilityTitle)}</span>
      </h3>
    </div>

    <div class="date-avail-grid" role="list" aria-label="${escapeHtml(t.phase3.dateAvailabilityTitle)}">
      ${rows
        .map((row) => {
          const isDeparted = row.statusType === 'DEPARTED';
          const selectedClass = row.isSelected ? 'date-card--selected' : '';
          const departedClass = isDeparted ? 'date-card--departed' : '';
          return `
            <button
              type="button"
              class="date-card ${selectedClass} ${departedClass}"
              data-avail-date="${escapeHtml(row.date)}"
              ${isDeparted ? 'disabled' : ''}
              aria-pressed="${row.isSelected ? 'true' : 'false'}"
            >
              <span class="date-card__date">${escapeHtml(formatDisplayDate(row.date))}</span>
              <span class="date-card__status date-card__status--${escapeHtml(row.statusType)}">${escapeHtml(row.statusText)}</span>
            </button>
          `;
        })
        .join('')}
    </div>
  `;

  container.querySelectorAll('[data-avail-date]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const clickedDate = btn.getAttribute('data-avail-date');
      if (!clickedDate) return;
      executeChartSearch({
        trainNo: state.chartData.trainNo,
        date: clickedDate,
        boardingStation: state.chartData.boardingStation,
      });
    });
  });
}
