import { getLocalTodayISO, isValidISODate } from '../utils/date.js';
import { escapeHtml } from '../utils/dom.js';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/**
 * Renders an interactive Midnight Railway Calendar Popover inside `container`.
 */
export function renderCalendarPopover(container, { selectedDate, t, onSelect, onClose }) {
  const todayIso = getLocalTodayISO();
  const baseIso = isValidISODate(selectedDate) ? selectedDate : todayIso;
  const [initY, initM] = baseIso.split('-').map(Number);

  let viewYear = initY;
  let viewMonth = initM - 1; // 0-indexed

  function draw() {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const blanks = Array.from({ length: firstDay }, () => '<span></span>').join('');
    const days = [];

    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isToday = iso === todayIso;
      const isSelected = iso === selectedDate;
      const cls = [
        'dp-day',
        isToday ? 'dp-day--today' : '',
        isSelected ? 'dp-day--selected' : '',
      ]
        .filter(Boolean)
        .join(' ');

      days.push(
        `<button type="button" class="${cls}" data-dp-date="${iso}" aria-pressed="${isSelected ? 'true' : 'false'}">${day}</button>`
      );
    }

    container.innerHTML = `
      <div class="datepicker-popover" role="dialog" aria-label="Calendar">
        <div class="dp-top-actions">
          <button type="button" class="dp-action-btn" data-dp-action="today">${escapeHtml(t.phase5.calendarToday)}</button>
          <button type="button" class="dp-action-btn" data-dp-action="clear">${escapeHtml(t.phase5.calendarClear)}</button>
          <button type="button" class="dp-action-btn" data-dp-action="close">${escapeHtml(t.phase5.calendarClose)}</button>
        </div>

        <div class="dp-month-bar">
          <button type="button" class="zoom-btn" data-dp-nav="prev" aria-label="Previous Month">&lt;</button>
          <span>${MONTH_NAMES[viewMonth]} ${viewYear}</span>
          <button type="button" class="zoom-btn" data-dp-nav="next" aria-label="Next Month">&gt;</button>
        </div>

        <div class="dp-grid">
          ${WEEKDAYS.map((d) => `<span class="dp-weekday">${d}</span>`).join('')}
          ${blanks}
          ${days.join('')}
        </div>
      </div>
    `;

    container.querySelector('[data-dp-nav="prev"]')?.addEventListener('click', () => {
      if (viewMonth === 0) {
        viewMonth = 11;
        viewYear -= 1;
      } else {
        viewMonth -= 1;
      }
      draw();
    });

    container.querySelector('[data-dp-nav="next"]')?.addEventListener('click', () => {
      if (viewMonth === 11) {
        viewMonth = 0;
        viewYear += 1;
      } else {
        viewMonth += 1;
      }
      draw();
    });

    container.querySelector('[data-dp-action="today"]')?.addEventListener('click', () => {
      onSelect(todayIso);
    });

    container.querySelector('[data-dp-action="clear"]')?.addEventListener('click', () => {
      onSelect('');
    });

    container.querySelector('[data-dp-action="close"]')?.addEventListener('click', () => {
      onClose();
    });

    container.querySelectorAll('[data-dp-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onSelect(btn.getAttribute('data-dp-date'));
      });
    });
  }

  draw();
}
