import { getTranslation } from '../i18n/index.js';
import { formatDisplayDate } from '../utils/date.js';
import { escapeHtml } from '../utils/dom.js';
import { ICONS } from '../utils/icons.js';
import { computeChartMetrics } from '../utils/metrics.js';
import { executeChartSearch, loadDemoChart } from './search.js';

function renderModeBanner(state, t) {
  const mode = state.dataMode;
  const noticeKey =
    mode === 'LIVE'
      ? 'liveNotice'
      : mode === 'FALLBACK'
        ? 'fallbackNotice'
        : 'demoNotice';

  return `
    <div class="banner banner--${escapeHtml(mode)}" role="status">
      <div class="banner-left">
        ${mode === 'FALLBACK' ? ICONS.alertTriangle : ICONS.info}
        <span><strong>${escapeHtml(t.modes[mode])}:</strong> ${escapeHtml(t.modes[noticeKey])}</span>
      </div>
    </div>
  `;
}

function renderClassDistributionSvg(classBreakdown) {
  if (!classBreakdown.length) return '';

  const width = 640;
  const rowHeight = 36;
  const paddingTop = 12;
  const height = paddingTop + classBreakdown.length * rowHeight + 16;
  const labelWidth = 68;
  const barMaxWidth = width - labelWidth - 110;
  const maxBerths = Math.max(...classBreakdown.map((c) => c.totalBerths), 1);

  const rows = classBreakdown
    .map((cls, idx) => {
      const y = paddingTop + idx * rowHeight;
      const fullW = (cls.fullVacant / maxBerths) * barMaxWidth;
      const partW = (cls.partialVacant / maxBerths) * barMaxWidth;
      const occW = (cls.occupied / maxBerths) * barMaxWidth;
      const vacantTotal = cls.fullVacant + cls.partialVacant;

      return `
        <g transform="translate(0, ${y})">
          <text x="0" y="18" fill="#e2e8f0" font-family="JetBrains Mono, monospace" font-size="13" font-weight="600">${escapeHtml(cls.classCode)}</text>
          <rect x="${labelWidth}" y="5" width="${barMaxWidth}" height="18" rx="4" fill="rgba(15, 23, 42, 0.75)" />
          <rect x="${labelWidth}" y="5" width="${fullW}" height="18" rx="3" fill="#00E5FF" />
          <rect x="${labelWidth + fullW}" y="5" width="${partW}" height="18" fill="#F59E0B" />
          <rect x="${labelWidth + fullW + partW}" y="5" width="${occW}" height="18" rx="2" fill="#334155" />
          <text x="${labelWidth + barMaxWidth + 12}" y="18" fill="#cbd5e1" font-family="JetBrains Mono, monospace" font-size="12">${vacantTotal}/${cls.totalBerths}</text>
        </g>
      `;
    })
    .join('');

  return `
    <div class="svg-chart-wrap">
      <svg viewBox="0 0 ${width} ${height}" width="100%" style="max-width: 640px; height: auto;" role="img" aria-label="Class-wise berth distribution">
        ${rows}
      </svg>
    </div>
  `;
}

export function renderDashboard(container, state) {
  const t = getTranslation(state.language);
  const bannerHtml = renderModeBanner(state, t);

  if (state.isLoading) {
    container.innerHTML = `
      ${bannerHtml}
      <div class="glass-panel state-card" aria-busy="true">
        <div class="spinner" aria-hidden="true"></div>
        <p>${escapeHtml(t.search.loading)}</p>
      </div>
    `;
    return;
  }

  if (state.error) {
    const errMsg = t.errors[state.error.code] ?? t.errors.API_UNAVAILABLE;
    container.innerHTML = `
      ${bannerHtml}
      <div class="banner banner--ERROR" role="alert">
        <div class="banner-left">
          ${ICONS.alertTriangle}
          <span>${escapeHtml(errMsg)}</span>
        </div>
        ${
          state.error.retryable
            ? `<button type="button" id="btn-retry-search" class="btn btn-amber">${ICONS.refresh}<span>${escapeHtml(t.search.retry)}</span></button>`
            : ''
        }
      </div>
    `;

    const retryBtn = container.querySelector('#btn-retry-search');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        executeChartSearch(state.query);
      });
    }
    return;
  }

  if (!state.chartData) {
    container.innerHTML = `
      ${bannerHtml}
      <div class="glass-panel state-card">
        <div class="brand-logo">${ICONS.train}</div>
        <h3 class="section-heading">${escapeHtml(t.search.emptyTitle)}</h3>
        <p class="hero-desc" style="margin-top: 0;">${escapeHtml(t.search.emptyDescription)}</p>
        <button type="button" id="btn-empty-demo" class="btn btn-primary">
          ${ICONS.sparkles}
          <span>${escapeHtml(t.search.loadDemo)}</span>
        </button>
      </div>
    `;

    const emptyDemoBtn = container.querySelector('#btn-empty-demo');
    if (emptyDemoBtn) {
      emptyDemoBtn.addEventListener('click', () => loadDemoChart('12393', 'PNBE'));
    }
    return;
  }

  const chart = state.chartData;
  const metrics = computeChartMetrics(chart);
  const chartStatusText =
    chart.chartStatus === 'PREPARED'
      ? t.dashboard.chartPrepared
      : t.dashboard.chartNotPrepared;

  container.innerHTML = `
    ${bannerHtml}

    <div class="glass-panel train-header-card">
      <div>
        <div class="train-title-meta">
          <span class="train-no-pill">${escapeHtml(chart.trainNo)}</span>
          <h2 class="train-name">${escapeHtml(chart.trainName)}</h2>
        </div>
        <div class="train-submeta">
          <span>${escapeHtml(t.dashboard.boardingAt)}: <strong class="mono">${escapeHtml(chart.boardingStation)}</strong></span>
          <span>${escapeHtml(t.dashboard.journeyOn)}: <strong class="mono">${escapeHtml(formatDisplayDate(chart.journeyDate))}</strong></span>
          <span>${escapeHtml(t.dashboard.lastUpdated)}: <strong class="mono">${escapeHtml(new Date(chart.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}</strong></span>
        </div>
      </div>

      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem;">
        ${
          chart.liveStatus
            ? `<span class="mode-badge mode-badge--LIVE">${escapeHtml(chart.liveStatus.statusMessage || (chart.liveStatus.delayMinutes > 0 ? `Delayed ${chart.liveStatus.delayMinutes}m` : 'On Time'))}${chart.liveStatus.currentStation ? ` · ${escapeHtml(chart.liveStatus.currentStation)}` : ''}</span>`
            : ''
        }
        <span class="pill-status" style="margin-bottom: 0;">
          ${ICONS.checkCircle}
          <span>${escapeHtml(chartStatusText)}</span>
        </span>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="glass-panel kpi-card">
        <span class="kpi-title">${escapeHtml(t.dashboard.totalCoaches)}</span>
        <span class="kpi-number">${metrics.totalCoaches}</span>
      </div>
      <div class="glass-panel kpi-card">
        <span class="kpi-title">${escapeHtml(t.dashboard.totalBerths)}</span>
        <span class="kpi-number">${metrics.totalBerths}</span>
      </div>
      <div class="glass-panel kpi-card">
        <span class="kpi-title">${escapeHtml(t.dashboard.fullVacant)}</span>
        <span class="kpi-number kpi-number--cyan">${metrics.fullVacant}</span>
      </div>
      <div class="glass-panel kpi-card">
        <span class="kpi-title">${escapeHtml(t.dashboard.partialVacant)}</span>
        <span class="kpi-number kpi-number--amber">${metrics.partialVacant}</span>
      </div>
      <div class="glass-panel kpi-card">
        <span class="kpi-title">${escapeHtml(t.dashboard.occupancy)}</span>
        <span class="kpi-number kpi-number--emerald">${metrics.occupancyPercent}%</span>
      </div>
    </div>

    <div class="glass-panel chart-card">
      <h3 class="section-heading">
        ${ICONS.barChart}
        <span>${escapeHtml(t.dashboard.classDistributionTitle)}</span>
      </h3>
      <div class="chart-legend">
        <span class="legend-item"><span class="legend-dot" style="background: #00E5FF;"></span>${escapeHtml(t.status.FULL)}</span>
        <span class="legend-item"><span class="legend-dot" style="background: #F59E0B;"></span>${escapeHtml(t.status.PARTIAL)}</span>
        <span class="legend-item"><span class="legend-dot" style="background: #334155;"></span>${escapeHtml(t.status.OCCUPIED)}</span>
      </div>
      ${renderClassDistributionSvg(metrics.classBreakdown)}
    </div>
  `;
}
