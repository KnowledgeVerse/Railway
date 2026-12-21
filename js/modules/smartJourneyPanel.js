import { getTranslation } from '../i18n/index.js';
import { planSmartBerthOptions } from '../services/journeyPlanner.js';
import { railwayStore } from '../state/store.js';
import { escapeHtml } from '../utils/dom.js';
import { ICONS } from '../utils/icons.js';

let plannerTargetTo = '';

export function renderSmartJourneyPanel(container, state) {
  const chart = state.chartData;
  const route = chart?.route;
  if (!chart || !Array.isArray(route) || route.length < 2) {
    container.innerHTML = '';
    container.style.display = 'none';
    return;
  }

  container.style.display = '';
  const t = getTranslation(state.language);
  const fromCode = chart.boardingStation;
  const fromIdx = Math.max(0, route.findIndex((s) => s.code === fromCode));
  const destOptions = route.slice(fromIdx + 1);

  if (!destOptions.some((s) => s.code === plannerTargetTo)) {
    plannerTargetTo = destOptions[destOptions.length - 1]?.code ?? '';
  }

  const plan = planSmartBerthOptions(chart, fromCode, plannerTargetTo);

  container.innerHTML = `
    <div class="panel-header-row">
      <h3 class="section-heading">
        ${ICONS.sparkles}
        <span>${escapeHtml(t.phase6.smartPlannerTitle)} (${escapeHtml(fromCode)} &rarr; ${escapeHtml(plannerTargetTo)})</span>
      </h3>

      <div style="display: flex; align-items: center; gap: 0.5rem;">
        <label class="field-label" for="planner-to-select">${escapeHtml(t.phase5.toStation)}:</label>
        <select id="planner-to-select" class="table-select" style="width: auto;">
          ${destOptions
            .map(
              (s) =>
                `<option value="${escapeHtml(s.code)}" ${s.code === plannerTargetTo ? 'selected' : ''}>${escapeHtml(s.code)} - ${escapeHtml(s.name)}</option>`
            )
            .join('')}
        </select>
      </div>
    </div>

    <div class="between-results" style="margin-top: 0.5rem;">
      ${
        plan.direct.length > 0
          ? `
            <div class="train-result-card" style="border-color: rgba(0, 229, 255, 0.5);">
              <div>
                <div class="train-title-meta">
                  <span class="status-pill status-pill--FULL">${escapeHtml(t.phase6.tierDirect)}</span>
                  <strong>${plan.direct.length} ${escapeHtml(t.phase6.directSeatsFound)}</strong>
                </div>
                <div class="train-submeta">
                  ${plan.direct
                    .slice(0, 6)
                    .map(
                      (d) =>
                        `<button type="button" class="chip-btn" data-jump-coach="${escapeHtml(d.coachName)}" data-jump-berth="${escapeHtml(d.berthNo)}">${escapeHtml(d.coachName)} #${escapeHtml(d.berthNo)} (${escapeHtml(d.berthType)})</button>`
                    )
                    .join('')}
                </div>
              </div>
              <span class="mono" style="color: #34d399; font-weight: 700;">100% ${escapeHtml(t.phase6.coverage)}</span>
            </div>
          `
          : ''
      }

      ${plan.sameCoachSplit
        .slice(0, 4)
        .map(
          (split) => `
            <div class="train-result-card" style="border-color: rgba(245, 158, 11, 0.45);">
              <div>
                <div class="train-title-meta">
                  <span class="status-pill status-pill--PARTIAL">${escapeHtml(t.phase6.tierSameCoach)}</span>
                  <strong>Coach <span class="mono">${escapeHtml(split.coachName)}</span> (${escapeHtml(split.classCode)})</strong>
                </div>
                <div class="train-submeta">
                  <span>
                    #${escapeHtml(split.firstBerth.berthNo)} (${escapeHtml(split.firstBerth.fromCode)} &rarr; ${escapeHtml(split.firstBerth.toCode)})
                    &nbsp;+&nbsp;
                    #${escapeHtml(split.secondBerth.berthNo)} (${escapeHtml(split.secondBerth.fromCode)} &rarr; ${escapeHtml(split.secondBerth.toCode)})
                  </span>
                  <span>
                    ${
                      split.gapStops === 0
                        ? escapeHtml(t.phase6.zeroGapNote)
                        : `${split.gapStops} ${escapeHtml(t.phase6.gapStopsNote)}`
                    }
                  </span>
                </div>
              </div>
              <button
                type="button"
                class="btn btn-secondary"
                data-jump-coach="${escapeHtml(split.coachName)}"
                data-jump-berth="${escapeHtml(split.firstBerth.berthNo)}"
              >
                ${escapeHtml(split.coveragePercent)}% ${escapeHtml(t.phase6.coverage)}
              </button>
            </div>
          `
        )
        .join('')}

      ${
        plan.direct.length === 0 && plan.sameCoachSplit.length === 0
          ? `<div class="table-empty">${escapeHtml(t.phase6.noContinuityFound)}</div>`
          : ''
      }
    </div>
  `;

  const toSelect = container.querySelector('#planner-to-select');
  if (toSelect) {
    toSelect.addEventListener('change', (e) => {
      plannerTargetTo = e.target.value;
      renderSmartJourneyPanel(container, railwayStore.getState());
    });
  }

  container.querySelectorAll('[data-jump-coach]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const coachName = btn.getAttribute('data-jump-coach');
      const berthNo = Number(btn.getAttribute('data-jump-berth'));
      const coach = chart.coaches.find((c) => c.coachName === coachName);
      const berth = coach?.berths.find((b) => b.berthNo === berthNo);
      if (coach && berth) {
        railwayStore.selectCoach(coach.coachName);
        railwayStore.selectBerth({
          ...berth,
          coachName: coach.coachName,
          classCode: coach.classCode,
        });
      }
    });
  });
}
