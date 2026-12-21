// lightningRecords.js — Frontend Controller for Lightning Intelligence Dashboard
let currentPage = 1;
const pageSize = 50;
let totalPages = 1;
let selectedDistricts = new Set();
let biharDistrictsGeoJSON = null;
let miniMap = null;
let miniMapMarker = null;
let miniMapPolyLayer = null;

let districtChart = null;
let hourlyChart = null;
let tierChart = null;
let autoRefreshTimer = null;

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  initThemeAndLayout();
  initPresetDates('today');
  loadDistrictCheckboxes();
  fetchBiharGeoJSON();
  fetchStats();
  fetchRecords(1);
  setupAutoRefresh();

  // Close dropdown on outside click
  document.addEventListener('click', (e) => {
    const wrap = document.querySelector('.multi-select-wrap');
    if (wrap && !wrap.contains(e.target)) {
      document.getElementById('districtDropdown').classList.remove('open');
    }
  });
});

// ── Theme & Layout ──
function initThemeAndLayout() {
  const isDark = localStorage.getItem('swfc_lightning_dark') === 'true';
  if (isDark) {
    document.body.classList.add('dark-mode');
    const icon = document.getElementById('themeIcon');
    if (icon) icon.className = 'fas fa-sun';
  }

  const isWide = localStorage.getItem('swfc_lightning_wide') === 'true';
  if (isWide) {
    document.getElementById('mainContainer').classList.add('wide-layout');
    const btn = document.getElementById('wideViewBtn');
    if (btn) btn.innerHTML = '<i class="fas fa-compress-alt"></i> Normal View';
  }
}

window.toggleDarkMode = function () {
  document.body.classList.toggle('dark-mode');
  const isDark = document.body.classList.contains('dark-mode');
  localStorage.setItem('swfc_lightning_dark', isDark);
  const icon = document.getElementById('themeIcon');
  if (icon) icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
  if (districtChart) districtChart.update();
  if (hourlyChart) hourlyChart.update();
  if (tierChart) tierChart.update();
};

window.toggleWideView = function () {
  const main = document.getElementById('mainContainer');
  main.classList.toggle('wide-layout');
  const isWide = main.classList.contains('wide-layout');
  localStorage.setItem('swfc_lightning_wide', isWide);
  const btn = document.getElementById('wideViewBtn');
  if (btn) btn.innerHTML = isWide ? '<i class="fas fa-compress-alt"></i> Normal View' : '<i class="fas fa-expand-alt"></i> Wide View';
};

// ── Fetch Bihar GeoJSON ──
async function fetchBiharGeoJSON() {
  try {
    const res = await fetch('data/bihar_districts_wgs84.json');
    if (res.ok) {
      biharDistrictsGeoJSON = await res.json();
    }
  } catch (err) {
    console.warn("Could not load bihar_districts_wgs84.json", err);
  }
}

// ── Presets & Dates ──
window.applyTimePreset = function (preset, el) {
  document.querySelectorAll('.preset-pill').forEach(p => p.classList.remove('active'));
  if (el) el.classList.add('active');
  initPresetDates(preset);
  applyFilters();
};

function initPresetDates(preset) {
  const fromEl = document.getElementById('dateFromInput');
  const toEl = document.getElementById('dateToInput');
  const now = new Date();

  function formatLocal(dt) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
  }

  toEl.value = formatLocal(now);

  if (preset === '1h') {
    const d = new Date(now.getTime() - 60 * 60 * 1000);
    fromEl.value = formatLocal(d);
  } else if (preset === '6h') {
    const d = new Date(now.getTime() - 6 * 60 * 60 * 1000);
    fromEl.value = formatLocal(d);
  } else if (preset === 'today') {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    fromEl.value = formatLocal(d);
  } else if (preset === 'yesterday') {
    const yFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0);
    const yTo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59);
    fromEl.value = formatLocal(yFrom);
    toEl.value = formatLocal(yTo);
  } else if (preset === '7d') {
    const d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    fromEl.value = formatLocal(d);
  } else if (preset === 'all') {
    fromEl.value = '';
    toEl.value = '';
  }
}

// ── District Multi-Select Dropdown ──
const biharDistrictNames = [
  "ARARIA", "ARWAL", "AURANGABAD", "BANKA", "BEGUSARAI", "BHABUA", "BHAGALPUR", "BHOJPUR", "BUXAR",
  "DARBHANGA", "EAST CHAMPARAN", "GAYA", "GOPALGANJ", "JAHANABAD", "JAMUI", "KATIHAR", "KHAGARIA",
  "KISHANGANJ", "LAKHISARAI", "MADHEPURA", "MADHUBANI", "MONGHYR", "MUZAFFARPUR", "NALANDA",
  "NAWADA", "PATNA", "PURNEA", "ROHTAS", "SAHARSA", "SAMASTIPUR", "SARAN", "SHEIKHPURA", "SHEOHAR",
  "SITAMARHI", "SIWAN", "SUPAUL", "VAISHALI", "WEST CHAMPARAN"
];

function loadDistrictCheckboxes() {
  const container = document.getElementById('districtListContainer');
  if (!container) return;
  container.innerHTML = '';

  biharDistrictNames.forEach(dist => {
    const label = document.createElement('label');
    label.className = 'dist-row';
    label.dataset.name = dist;
    label.innerHTML = `
      <input type="checkbox" value="${dist}" onchange="handleDistrictChange(this)">
      <span>${dist}</span>
    `;
    container.appendChild(label);
  });
}

window.toggleDistrictDropdown = function () {
  document.getElementById('districtDropdown').classList.toggle('open');
};

window.filterDistrictList = function (query) {
  const q = query.toUpperCase();
  document.querySelectorAll('.dist-row').forEach(row => {
    const text = row.dataset.name.toUpperCase();
    row.style.display = text.includes(q) ? 'flex' : 'none';
  });
};

window.handleDistrictChange = function (checkbox) {
  if (checkbox.checked) {
    selectedDistricts.add(checkbox.value);
  } else {
    selectedDistricts.delete(checkbox.value);
  }
  updateSelectedDistrictsLabel();
};

window.selectAllDistricts = function (select) {
  document.querySelectorAll('#districtListContainer input[type="checkbox"]').forEach(cb => {
    cb.checked = select;
    if (select) selectedDistricts.add(cb.value);
  });
  if (!select) selectedDistricts.clear();
  updateSelectedDistrictsLabel();
};

function updateSelectedDistrictsLabel() {
  const lbl = document.getElementById('selectedDistrictsLabel');
  if (selectedDistricts.size === 0) {
    lbl.textContent = 'All Districts';
  } else if (selectedDistricts.size === 1) {
    lbl.textContent = Array.from(selectedDistricts)[0];
  } else if (selectedDistricts.size === biharDistrictNames.length) {
    lbl.textContent = 'All 38 Districts';
  } else {
    lbl.textContent = `${selectedDistricts.size} Districts Selected`;
  }
}

// ── Search & Filter Controls ──
window.handleSearchKey = function (e) {
  if (e.key === 'Enter') {
    applyFilters();
  }
};

window.applyFilters = function () {
  currentPage = 1;
  fetchStats();
  fetchRecords(1);
};

window.resetFilters = function () {
  document.getElementById('searchInput').value = '';
  document.getElementById('tierSelect').value = 'all';
  selectAllDistricts(false);
  initPresetDates('today');
  document.querySelectorAll('.preset-pill').forEach(p => p.classList.remove('active'));
  document.querySelector('.preset-pill')?.classList.add('active');
  applyFilters();
};

function getFilterParams() {
  const params = new URLSearchParams();
  const search = document.getElementById('searchInput').value.trim();
  const from = document.getElementById('dateFromInput').value;
  const to = document.getElementById('dateToInput').value;
  const tier = document.getElementById('tierSelect').value;

  if (search) params.append('search', search);
  if (from) params.append('date_from', from.replace('T', ' ') + ':00');
  if (to) params.append('date_to', to.replace('T', ' ') + ':59');
  if (tier && tier !== 'all') params.append('tier', tier);

  if (selectedDistricts.size > 0 && selectedDistricts.size < biharDistrictNames.length) {
    params.append('district', Array.from(selectedDistricts).join(','));
  }

  params.append('state', 'Bihar');
  return params;
}

// ── Fetch & Render Stats ──
async function fetchStats() {
  const params = getFilterParams();
  try {
    const res = await fetch(`api/get_lightning_stats.php?${params.toString()}`);
    if (!res.ok) throw new Error("Stats API returned " + res.status);
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (parseErr) {
      if (text.trim().startsWith('<?php')) {
        console.warn("PHP server required for live database access. Running on static server.");
        return;
      }
      throw parseErr;
    }
    if (data.status === 'success') {
      renderStatsCards(data.summary);
      renderCharts(data);
    }
  } catch (err) {
    console.error("fetchStats error:", err);
  }
}

function renderStatsCards(summary) {
  document.getElementById('statTotal').textContent = summary.total.toLocaleString();
  document.getElementById('statRed').textContent = summary.red_tier.toLocaleString();
  document.getElementById('statYellow').textContent = summary.yellow_tier.toLocaleString();
  document.getElementById('statGreen').textContent = summary.green_tier.toLocaleString();

  const topDist = summary.top_district;
  document.getElementById('statTopDist').textContent = topDist && topDist.district !== 'None' ? topDist.district : 'No strikes';
  document.getElementById('statTopDistCount').textContent = topDist && topDist.count > 0 ? `${topDist.count} strikes recorded` : '';
}

// ── Chart.js Visualizations ──
function renderCharts(data) {
  const isDark = document.body.classList.contains('dark-mode');
  const textColor = isDark ? '#94a3b8' : '#475569';
  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';

  // 1. District Distribution Chart (Horizontal Bar)
  const distItems = (data.district_chart || []).slice(0, 10);
  const distLabels = distItems.map(d => d.district);
  const distCounts = distItems.map(d => d.count);

  const ctxDist = document.getElementById('districtChart')?.getContext('2d');
  if (ctxDist) {
    if (districtChart) districtChart.destroy();
    districtChart = new Chart(ctxDist, {
      type: 'bar',
      data: {
        labels: distLabels.length > 0 ? distLabels : ['No Data'],
        datasets: [{
          label: 'Strikes Recorded',
          data: distCounts.length > 0 ? distCounts : [0],
          backgroundColor: '#f59e0b',
          borderRadius: 6,
          borderSkipped: false
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (item) => ` ${item.raw.toLocaleString()} strikes`
            }
          }
        },
        scales: {
          x: {
            grid: { color: gridColor },
            ticks: { color: textColor, font: { family: 'Inter', size: 11 } }
          },
          y: {
            grid: { display: false },
            ticks: { color: textColor, font: { family: 'Inter', weight: '600', size: 11 } }
          }
        }
      }
    });
  }

  // 2. Hourly Diurnal Timeline Chart
  const hourlyItems = data.hourly_chart || [];
  const hourlyLabels = hourlyItems.map(h => h.hour_slot);
  const hourlyCounts = hourlyItems.map(h => h.count);

  const ctxHourly = document.getElementById('hourlyChart')?.getContext('2d');
  if (ctxHourly) {
    if (hourlyChart) hourlyChart.destroy();
    hourlyChart = new Chart(ctxHourly, {
      type: 'line',
      data: {
        labels: hourlyLabels.length > 0 ? hourlyLabels : ['00:00', '06:00', '12:00', '18:00'],
        datasets: [{
          label: 'Activity',
          data: hourlyCounts.length > 0 ? hourlyCounts : [0, 0, 0, 0],
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.15)',
          fill: true,
          tension: 0.35,
          pointRadius: 4,
          pointBackgroundColor: '#3b82f6'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: textColor, font: { family: 'Inter', size: 10 } }
          },
          y: {
            grid: { color: gridColor },
            ticks: { color: textColor, font: { family: 'Inter', size: 10 } }
          }
        }
      }
    });
  }

  // 3. Strike Tier Breakdown (Donut)
  const tierData = data.tier_chart || { red: 0, yellow: 0, green: 0, archived: 0 };
  const ctxTier = document.getElementById('tierChart')?.getContext('2d');
  if (ctxTier) {
    if (tierChart) tierChart.destroy();
    tierChart = new Chart(ctxTier, {
      type: 'doughnut',
      data: {
        labels: ['High Alert (<30m)', 'Active (30-60m)', 'Clearing (60-90m)', 'Archived (>90m)'],
        datasets: [{
          data: [tierData.red, tierData.yellow, tierData.green, tierData.archived],
          backgroundColor: ['#ef4444', '#f59e0b', '#10b981', '#94a3b8'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: textColor, boxWidth: 10, font: { family: 'Inter', size: 10 } }
          }
        },
        cutout: '70%'
      }
    });
  }
}

// ── Fetch & Render Table Records ──
async function fetchRecords(page = 1) {
  currentPage = page;
  const tbody = document.getElementById('lightningTableBody');
  tbody.innerHTML = `
    <tr>
      <td colspan="9" style="text-align:center; padding:30px; color:#94a3b8;">
        <i class="fas fa-spinner fa-spin" style="color:#f59e0b; font-size:20px; margin-bottom:8px; display:block;"></i>
        Updating records...
      </td>
    </tr>
  `;

  const params = getFilterParams();
  params.append('page', page);
  params.append('limit', pageSize);

  try {
    const res = await fetch(`api/get_lightning.php?${params.toString()}`);
    if (!res.ok) throw new Error("API status " + res.status);
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (parseErr) {
      if (text.trim().startsWith('<?php')) {
        throw new Error("PHP Environment Required: This dashboard queries the local SQLite database via PHP. Please access through your local PHP/Apache server (e.g. XAMPP or run 'php -S localhost:8092' in terminal).");
      }
      throw parseErr;
    }

    if (data.status === 'success') {
      totalPages = data.total_pages || 1;
      document.getElementById('recordCountLabel').textContent = data.total.toLocaleString();
      document.getElementById('currentPageLabel').textContent = data.page;
      document.getElementById('totalPagesLabel').textContent = totalPages;
      renderTableRows(data.records);
      renderPagination(data.page, totalPages);
    }
  } catch (err) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align:center; padding:30px; color:#ef4444;">
          <i class="fas fa-exclamation-triangle" style="font-size:20px; margin-bottom:6px; display:block;"></i>
          ${err.message}
        </td>
      </tr>
    `;
  }
}

function renderTableRows(records) {
  const tbody = document.getElementById('lightningTableBody');
  if (!records || records.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align:center; padding:40px; color:#94a3b8;">
          <i class="fas fa-bolt-slash" style="font-size:28px; opacity:0.4; margin-bottom:8px; display:block;"></i>
          No lightning strikes found matching the selected filter criteria.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = '';
  records.forEach(r => {
    const tr = document.createElement('tr');
    const tierClass = r.age_category || 'red';
    const tierLabels = { red: '🔴 <30m', yellow: '🟡 30-60m', green: '🟢 60-90m', archived: '⚪ >90m' };

    tr.innerHTML = `
      <td><input type="checkbox" class="row-select-cb" value="${r.id}"></td>
      <td style="font-weight:700; color:#64748b;">#${r.id}</td>
      <td style="font-weight:600; white-space:nowrap;">${r.stroke_time} IST</td>
      <td><b style="color:#f59e0b;">${r.district}</b></td>
      <td><span style="font-size:12px; color:#64748b;">${r.state}</span></td>
      <td style="font-family:monospace; font-size:12px;">${Number(r.latitude).toFixed(3)}°N, ${Number(r.longitude).toFixed(3)}°E</td>
      <td><span class="badge-tier ${tierClass}">${tierLabels[tierClass] || tierClass}</span></td>
      <td><span style="font-size:11px; background:rgba(0,0,0,0.06); padding:2px 6px; border-radius:4px; font-weight:600;">${r.source}</span></td>
      <td>
        <button type="button" class="btn-map-preview" onclick="openMapModal(${r.latitude}, ${r.longitude}, '${r.district}', '${r.stroke_time}', '${tierClass}')">
          <i class="fas fa-crosshairs"></i> View
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function renderPagination(current, total) {
  const container = document.getElementById('paginationBtns');
  container.innerHTML = '';
  if (total <= 1) return;

  const prev = document.createElement('button');
  prev.className = 'page-btn';
  prev.innerHTML = '&laquo; Prev';
  prev.disabled = current <= 1;
  prev.onclick = () => fetchRecords(current - 1);
  container.appendChild(prev);

  const start = Math.max(1, current - 2);
  const end = Math.min(total, current + 2);

  for (let p = start; p <= end; p++) {
    const btn = document.createElement('button');
    btn.className = 'page-btn' + (p === current ? ' active' : '');
    btn.textContent = p;
    btn.onclick = () => fetchRecords(p);
    container.appendChild(btn);
  }

  const next = document.createElement('button');
  next.className = 'page-btn';
  next.innerHTML = 'Next &raquo;';
  next.disabled = current >= total;
  next.onclick = () => fetchRecords(current + 1);
  container.appendChild(next);
}

// ── Checkbox Row Selection ──
window.toggleSelectAllRows = function (checked) {
  document.querySelectorAll('.row-select-cb').forEach(cb => cb.checked = checked);
};

// ── Auto Refresh ──
window.toggleAutoRefresh = function (enabled) {
  if (enabled) {
    setupAutoRefresh();
  } else {
    clearInterval(autoRefreshTimer);
  }
};

function setupAutoRefresh() {
  clearInterval(autoRefreshTimer);
  autoRefreshTimer = setInterval(() => {
    fetchStats();
    fetchRecords(currentPage);
  }, 30000); // 30 seconds
}

// ── Export CSV ──
window.exportData = function (format = 'csv') {
  const params = getFilterParams();
  params.append('export', '1');
  window.location.href = `api/get_lightning.php?${params.toString()}`;
};

// ── Leaflet Mini-Map Modal ──
window.openMapModal = function (lat, lng, districtName, strokeTime, tier) {
  document.getElementById('modalDistTitle').textContent = `${districtName} (${lat.toFixed(3)}°N, ${lng.toFixed(3)}°E)`;
  document.getElementById('modalMetaContent').innerHTML = `
    <div><b>Time:</b> ${strokeTime} IST</div>
    <div><b>Coordinates:</b> ${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E</div>
    <div><b>District:</b> ${districtName}</div>
    <div><b>Status:</b> ${tier.toUpperCase()} Strike</div>
  `;

  document.getElementById('mapModal').classList.add('open');

  setTimeout(() => {
    if (!miniMap) {
      miniMap = L.map('miniMap', { zoomControl: true }).setView([lat, lng], 10);
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; CartoDB &copy; OpenStreetMap',
        maxZoom: 18
      }).addTo(miniMap);
    } else {
      miniMap.invalidateSize();
      miniMap.setView([lat, lng], 10);
    }

    // Clear old marker & polygon
    if (miniMapMarker) miniMap.removeLayer(miniMapMarker);
    if (miniMapPolyLayer) miniMap.removeLayer(miniMapPolyLayer);

    // Draw District Polygon
    if (biharDistrictsGeoJSON && biharDistrictsGeoJSON.features) {
      const targetFeat = biharDistrictsGeoJSON.features.find(f => {
        const d = (f.properties.district || '').toUpperCase();
        return d === districtName.toUpperCase();
      });

      if (targetFeat) {
        miniMapPolyLayer = L.geoJSON(targetFeat, {
          style: {
            color: '#f59e0b',
            weight: 3,
            fillColor: '#f59e0b',
            fillOpacity: 0.15,
            dashArray: '4'
          }
        }).addTo(miniMap);
        miniMap.fitBounds(miniMapPolyLayer.getBounds(), { padding: [30, 30] });
      }
    }

    // Add Pulsing Pin Marker
    const icon = L.divIcon({
      className: '',
      html: `<div class="lightning-pulse-pin" title="${districtName}"></div>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });

    miniMapMarker = L.marker([lat, lng], { icon: icon }).addTo(miniMap);
    miniMapMarker.bindPopup(`
      <div style="font-family:'Inter',sans-serif; font-size:12px;">
        <b style="color:#f59e0b;"><i class="fas fa-bolt"></i> Lightning Strike</b><br>
        <b>District:</b> ${districtName}<br>
        <b>Time:</b> ${strokeTime}<br>
        <b>Location:</b> ${lat.toFixed(3)}°N, ${lng.toFixed(3)}°E
      </div>
    `).openPopup();
  }, 200);
};

window.closeMapModal = function () {
  document.getElementById('mapModal').classList.remove('open');
};
