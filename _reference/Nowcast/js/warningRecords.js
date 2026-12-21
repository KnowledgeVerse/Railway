// js/warningRecords.js
// Advanced Warning Records Dashboard Logic

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// All 38 Bihar districts (excluding FTO pinned ones which are handled separately)
const ALL_BIHAR_DISTRICTS = [
  "ARARIA","ARWAL","AURANGABAD","BANKA","BEGUSARAI","BHABUA","BHOJPUR","BUXAR",
  "DARBHANGA","EAST CHAMPARAN","GOPALGANJ","JAHANABAD","JAMUI","KATIHAR",
  "KHAGARIA","KISHANGANJ","LAKHISARAI","MADHEPURA","MADHUBANI","MONGHYR",
  "MUZAFFARPUR","NALANDA","NAWADA","ROHTAS","SAHARSA","SAMASTIPUR","SARAN",
  "SHEIKHPURA","SHEOHAR","SITAMARHI","SIWAN","SUPAUL","VAISHALI"
];

const FTO_OFFICES = ["PATNA","GAYA","BHAGALPUR","PURNEA","WEST CHAMPARAN"];

// ─────────────────────────────────────────────────────────────────────────────
// LOCAL HOST CHECK
// ─────────────────────────────────────────────────────────────────────────────
function isLocalHost() {
  const hn = window.location.hostname;
  if (!hn || window.location.protocol === "file:") return true;
  if (hn === "localhost" || hn === "127.0.0.1" || hn === "[::1]") return true;
  if (hn.startsWith("192.168.") || hn.startsWith("10.") || hn.startsWith("127.")) return true;
  if (hn.startsWith("172.")) {
    const parts = hn.split(".");
    if (parts.length >= 2) {
      const second = parseInt(parts[1], 10);
      if (second >= 16 && second <= 31) return true;
    }
  }
  return false;
}

// ─────────────────────────────────────────────────────────────────────────────
// STATE
let allRecords      = [];   // all fetched records (for client-side search)
let previewMap      = null; // Leaflet instance for polygon preview
let cachedBiharGeojson = null; // Caches district boundaries for modal
let modalLabelsLayer = null;   // Caches district names layer
let modalBoundariesLayer = null; // Caches district boundaries layer
let chartsInit      = false;
let distChart, levelChart, trendChart, phenChart; // Chart.js instances
let isAdmin         = false;
let currentLanguage = localStorage.getItem("warning_records_lang") || "en";
let sortCol         = "issue_time";
let sortDir         = "desc";
let selectedRowIds  = new Set();
let currentPage     = 1;
let pageSize        = 50;
let currentTableData = [];
let warningTypeFilter = "all";
window.currentHourFilter = null;

function parseRecordTimestamp(dateStr) {
  if (!dateStr) return null;
  const s = String(dateStr).trim().replace(' ', 'T');
  let d = new Date(s);
  if (isNaN(d.getTime())) {
    d = new Date(dateStr);
  }
  return isNaN(d.getTime()) ? null : d.getTime();
}

function formatYMD(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function setActivePresetPill(preset) {
  const pills = document.querySelectorAll('#universalPresetPills .preset-pill');
  pills.forEach(p => {
    if (p.getAttribute('data-preset') === preset) {
      p.classList.add('active');
    } else {
      p.classList.remove('active');
    }
  });
}
window.setActivePresetPill = setActivePresetPill;

window.applyTimePreset = function (preset, el) {
  const dateFromEl = document.getElementById("dateFrom");
  const dateToEl = document.getElementById("dateTo");
  const now = new Date();

  // Visual highlight on pills
  if (el) {
    document.querySelectorAll('#universalPresetPills .preset-pill').forEach(p => p.classList.remove('active'));
    el.classList.add('active');
  } else {
    setActivePresetPill(preset);
  }

  if (preset === 'today') {
    window.currentHourFilter = null;
    const todayStr = formatYMD(now);
    if (dateFromEl) dateFromEl.value = todayStr;
    if (dateToEl) dateToEl.value = todayStr;
    loadWarnings();
  } else if (preset === '1h') {
    window.currentHourFilter = '1h';
    const todayStr = formatYMD(now);
    if (dateFromEl) dateFromEl.value = todayStr;
    if (dateToEl) dateToEl.value = todayStr;
    loadWarnings();
  } else if (preset === '6h') {
    window.currentHourFilter = '6h';
    const todayStr = formatYMD(now);
    if (dateFromEl) dateFromEl.value = todayStr;
    if (dateToEl) dateToEl.value = todayStr;
    loadWarnings();
  } else if (preset === 'yesterday') {
    window.currentHourFilter = null;
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    const yStr = formatYMD(y);
    if (dateFromEl) dateFromEl.value = yStr;
    if (dateToEl) dateToEl.value = yStr;
    loadWarnings();
  } else if (preset === '7d') {
    window.currentHourFilter = null;
    const d = new Date(now);
    d.setDate(d.getDate() - 6);
    if (dateFromEl) dateFromEl.value = formatYMD(d);
    if (dateToEl) dateToEl.value = formatYMD(now);
    loadWarnings();
  } else if (preset === 'month') {
    window.currentHourFilter = null;
    const d = new Date(now.getFullYear(), now.getMonth(), 1);
    if (dateFromEl) dateFromEl.value = formatYMD(d);
    if (dateToEl) dateToEl.value = formatYMD(now);
    loadWarnings();
  } else if (preset === 'year') {
    window.currentHourFilter = null;
    const d = new Date(now.getFullYear(), 0, 1);
    if (dateFromEl) dateFromEl.value = formatYMD(d);
    if (dateToEl) dateToEl.value = formatYMD(now);
    loadWarnings();
  } else if (preset === 'winter' || preset === 'pre-monsoon' || preset === 'monsoon' || preset === 'post-monsoon') {
    window.currentHourFilter = null;
    setSeasonFilter(preset);
  } else if (preset === 'all') {
    window.currentHourFilter = null;
    if (dateFromEl) dateFromEl.value = "";
    if (dateToEl) dateToEl.value = "";
    loadWarnings();
  } else if (preset === 'custom') {
    window.currentHourFilter = null;
    if (dateFromEl) {
      dateFromEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      dateFromEl.focus();
    }
  }
};

function setWarningTypeFilter(type) {
  warningTypeFilter = type;
  
  // Sync select dropdown
  const select = document.getElementById("filterWarningType");
  if (select) select.value = type;
  
  // Sync tab active states
  const tabs = ["all", "polygon", "district", "image"];
  const isDark = document.body.classList.contains("dark-mode");
  
  tabs.forEach(t => {
    const tabBtn = document.getElementById("tabType" + t.charAt(0).toUpperCase() + t.slice(1));
    if (tabBtn) {
      if (t === type) {
        tabBtn.classList.add("active");
        tabBtn.style.background = "linear-gradient(135deg, var(--accent) 0%, var(--accent2) 100%)";
        tabBtn.style.color = "white";
        const badge = tabBtn.querySelector("span");
        if (badge) {
          badge.style.background = "rgba(255,255,255,0.25)";
          badge.style.color = "white";
        }
      } else {
        tabBtn.classList.remove("active");
        tabBtn.style.background = "transparent";
        tabBtn.style.color = isDark ? "#eee" : "#555";
        const badge = tabBtn.querySelector("span");
        if (badge) {
          badge.style.background = "rgba(102,126,234,0.12)";
          badge.style.color = "var(--accent)";
        }
      }
    }
  });

  // Re-run filter and render
  if (typeof loadWarnings === "function") {
    loadWarnings();
  }
}

function processWarningsAndRender(records) {
  // Apply hour filter if active (1h or 6h)
  let timeFiltered = records;
  if (window.currentHourFilter === '1h' || window.currentHourFilter === '6h') {
    const hours = window.currentHourFilter === '1h' ? 1 : 6;
    const cutoff = Date.now() - hours * 3600 * 1000;
    timeFiltered = records.filter(r => {
      const t = parseRecordTimestamp(r.issue_time || r.created_at || r.valid_time);
      return t !== null && t >= cutoff;
    });
  }

  // Calculate tab counts before warning type filter
  const typeAllCount = timeFiltered.length;
  const typePolyCount = timeFiltered.filter(r => (r.has_polygon === 1 || r.has_polygon === "1") || (r.polygon_geojson && r.polygon_geojson !== "null" && String(r.polygon_geojson).trim() !== "")).length;
  const typeDistCount = typeAllCount - typePolyCount;
  const typeImageCount = timeFiltered.filter(r => r.record_source === 'Image Upload' || r.record_source === 'Image/PDF Extraction').length;
  
  setText("tabCountAll", typeAllCount);
  setText("tabCountPolygon", typePolyCount);
  setText("tabCountDistrict", typeDistCount);
  setText("tabCountImage", typeImageCount);

  // Apply warning type filter
  const warningType = warningTypeFilter;
  let filtered = timeFiltered;
  if (warningType === "polygon") {
    filtered = timeFiltered.filter(r => (r.has_polygon === 1 || r.has_polygon === "1") || (r.polygon_geojson && r.polygon_geojson !== "null" && String(r.polygon_geojson).trim() !== ""));
  } else if (warningType === "district") {
    filtered = timeFiltered.filter(r => (r.has_polygon !== 1 && r.has_polygon !== "1") && (!r.polygon_geojson || r.polygon_geojson === "null" || String(r.polygon_geojson).trim() === ""));
  } else if (warningType === "image") {
    filtered = timeFiltered.filter(r => r.record_source === 'Image Upload' || r.record_source === 'Image/PDF Extraction');
  }

  currentPage = 1;
  renderTable(filtered);
  updateTopStats(filtered);
  if (typeof window.updateDistrictMapFromRecords === 'function') {
    window.updateDistrictMapFromRecords(filtered);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", function () {
  buildDistrictChecklist();
  checkLoginStatus();
  loadStats();
  loadWarnings();
  switchLanguage(currentLanguage);

  // Bidirectional synchronization: Custom Range when date pickers change manually
  ['dateFrom', 'dateTo'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('change', () => {
        window.currentHourFilter = null;
        setActivePresetPill('custom');
      });
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// DISTRICT MULTI-SELECT DROPDOWN
// ─────────────────────────────────────────────────────────────────────────────
function buildDistrictChecklist() {
  const container = document.getElementById("distOtherChecks");
  if (!container) return;
  ALL_BIHAR_DISTRICTS.forEach(d => {
    const lbl = document.createElement("label");
    lbl.className = "dist-checkbox-row";
    lbl.innerHTML = `<input type="checkbox" value="${d}" onchange="distCheckChange()" /> ${d}`;
    container.appendChild(lbl);
  });
}

function toggleDistDropdown() {
  document.getElementById("distMultiDrop").classList.toggle("open");
}

function distCheckChange() {
  const checked = getSelectedDistricts();
  const btn = document.getElementById("distMultiLabel");
  if (checked.length === 0)              btn.textContent = "All Districts";
  else if (checked.length === 1)         btn.textContent = checked[0];
  else                                   btn.textContent = `${checked.length} districts selected`;

  // Sync to Calendar Heatmap district select & heatmap counts
  const hSelect = document.getElementById("calHeatmapDistrictSelect");
  if (hSelect) {
    if (checked.length === 1) {
      hSelect.value = checked[0];
    } else if (checked.length === 0) {
      hSelect.value = "";
    }
  }
  if (typeof rebuildHeatmapCountsWithFilters === "function") {
    const activeColors = window._calHeatmapSmartFilters?.colors || [];
    const activePhenom = window._calHeatmapSmartFilters?.phenom || [];
    rebuildHeatmapCountsWithFilters(checked, activeColors, activePhenom);
  } else if (typeof rebuildHeatmapCountsForDistrict === "function") {
    rebuildHeatmapCountsForDistrict(checked.length === 1 ? checked[0] : "");
  }
}

function getSelectedDistricts() {
  const checkboxes = document.querySelectorAll("#distMultiDrop input[type=checkbox]:checked");
  return Array.from(checkboxes).map(c => c.value);
}

function selectAllDists() {
  document.querySelectorAll("#distMultiDrop input[type=checkbox]").forEach(c => c.checked = true);
  distCheckChange();
}

function clearAllDists() {
  document.querySelectorAll("#distMultiDrop input[type=checkbox]").forEach(c => c.checked = false);
  distCheckChange();
}

// ─────────────────────────────────────────────────────────────────────────────
// LOAD STATS (for charts + stat cards)
// ─────────────────────────────────────────────────────────────────────────────
function loadStats() {
  const processStats = (data) => {
    setText("statTotal",       data.total   ?? 0);
    setText("statYellow",      data.yellow  ?? 0);
    setText("statOrange",      data.orange  ?? 0);
    setText("statRed",         data.red     ?? 0);
    setText("statWithPolygon", data.poly    ?? 0);
    renderFTOGrid(data.fto_stats || []);
    renderCharts(data);
  };

  // Helper: get local date string YYYY-MM-DD without UTC conversion
  const localDateStr = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
  };

  // Build stats from a merged list of warning records
  const computeStats = (records) => {
    try {
      const total  = records.length;
      const yellow = records.filter(r => (r.warning_level||"").toLowerCase() === "yellow").length;
      const orange = records.filter(r => (r.warning_level||"").toLowerCase() === "orange").length;
      const red    = records.filter(r => (r.warning_level||"").toLowerCase() === "red").length;
      const poly   = records.filter(r => (r.has_polygon === 1 || r.has_polygon === "1") || (r.polygon_geojson && r.polygon_geojson !== "null" && String(r.polygon_geojson).trim() !== "")).length;

      const distTally = {};
      records.forEach(r => {
        const raw = r.districts_en || r.districts || r.district || r.districts_hi || "";
        if (!raw) return;
        raw.split(",").map(d => d.trim()).filter(Boolean).forEach(d => {
          const k = d.toUpperCase();
          distTally[k] = (distTally[k] || 0) + 1;
        });
      });
      const top_districts = Object.entries(distTally)
        .sort((a, b) => b[1] - a[1])
        .map(([district, count]) => ({ district, count }));

      const phenTally = {};
      records.forEach(r => {
        const pRaw = r.phenomena_en || r.phenomena || r.phenomenon || r.phenomena_hi || "";
        if (!pRaw) return;
        pRaw.split(",").map(p => p.trim()).filter(Boolean).forEach(p => {
          phenTally[p] = (phenTally[p] || 0) + 1;
        });
      });
      const top_phenomena = Object.entries(phenTally)
        .sort((a, b) => b[1] - a[1]).slice(0, 8)
        .map(([phenomena, count]) => ({ phenomena, count }));

      const ftoOfficeList = ['PATNA','GAYA','BHAGALPUR','PURNEA','WEST CHAMPARAN'];
      const fto_stats = ftoOfficeList.map(office => ({
        office,
        count: records.filter(r => (r.districts_en||r.districts||r.district||"").toUpperCase().includes(office)).length
      }));

      // Build 30-day trend with smart date windowing
      const trendMap = {};
      let maxDate = new Date();
      records.forEach(r => {
        if (!r.issue_time) return;
        const d = new Date(r.issue_time.slice(0, 10));
        if (!isNaN(d.getTime()) && d > maxDate) maxDate = d;
      });

      for (let i = 29; i >= 0; i--) {
        const d = new Date(maxDate);
        d.setDate(maxDate.getDate() - i);
        trendMap[localDateStr(d)] = 0;
      }
      let foundAny = false;
      records.forEach(r => {
        if (!r.issue_time) return;
        const dayStr = r.issue_time.slice(0, 10);
        if (dayStr in trendMap) {
          trendMap[dayStr]++;
          foundAny = true;
        }
      });

      let trend = [];
      if (foundAny) {
        trend = Object.entries(trendMap)
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([day, cnt]) => ({ day, cnt }));
      } else {
        const dailyCounts = {};
        records.forEach(r => {
          if (!r.issue_time) return;
          const dayStr = r.issue_time.slice(0, 10);
          dailyCounts[dayStr] = (dailyCounts[dayStr] || 0) + 1;
        });
        trend = Object.entries(dailyCounts)
          .sort((a, b) => a[0].localeCompare(b[0]))
          .slice(-30)
          .map(([day, cnt]) => ({ day, cnt }));
      }

      processStats({ total, yellow, orange, red, poly, top_districts, top_phenomena, fto_stats, trend });
    } catch(e) {
      console.error("computeStats failed:", e);
    }
  };

  // On localhost: always build stats directly from localStorage (possibly merged with API)
  if (isLocalHost()) {
    const localData = JSON.parse(localStorage.getItem("local_warnings") || "[]");
    if (localData.length > 0) {
      fetch("api/get_warnings.php?limit=2000&exclude_polygon=1", { credentials: "include" })
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(wData => {
          const apiRecs = Array.isArray(wData) ? wData : (wData.records || []);
          const apiIds  = new Set(apiRecs.map(r => String(r.id)));
          const merged  = [...localData.filter(r => !apiIds.has(String(r.id))), ...apiRecs];
          computeStats(merged);
        })
        .catch(() => computeStats(localData));
      return; // Exit early — do not also hit get_stats.php
    }
  }

  // Production (or localhost with empty localStorage): use get_stats.php
  fetch("api/get_stats.php", { credentials: 'include' })
    .then(r => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
    .then(data => processStats(data))
    .catch(err => {
      console.warn("Stats fetch failed:", err);
      if (isLocalHost()) {
        const localData = JSON.parse(localStorage.getItem("local_warnings") || "[]");
        if (localData.length > 0) computeStats(localData);
      }
    });
}


function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

// ─────────────────────────────────────────────────────────────────────────────
// FTO OFFICE SUMMARY
// ─────────────────────────────────────────────────────────────────────────────
function renderFTOGrid(ftoStats) {
  const grid = document.getElementById("ftoGrid");
  if (!grid) return;
  grid.innerHTML = "";
  const colors = {
    "PATNA":"#667eea","GAYA":"#e74c3c","BHAGALPUR":"#f39c12",
    "PURNEA":"#2ecc71","WEST CHAMPARAN":"#9b59b6"
  };
  ftoStats.forEach(f => {
    const chip = document.createElement("div");
    chip.className = "fto-chip";
    chip.style.background = `linear-gradient(135deg, ${colors[f.office] || "#667eea"}, #764ba2)`;
    chip.innerHTML = `<i class="fas fa-map-marker-alt"></i> ${f.office} <span class="fto-count">${f.count}</span>`;
    grid.appendChild(chip);
  });
  if (!ftoStats.length) grid.innerHTML = '<div style="color:#aaa;font-size:13px;">No data yet.</div>';
}

// ─────────────────────────────────────────────────────────────────────────────
// CHARTS
// ─────────────────────────────────────────────────────────────────────────────
function renderCharts(data) {
  if (!data) {
    const pool = (allRecords && allRecords.length > 0) ? allRecords : (window._masterWarningsCache || []);
    if (pool.length > 0 && typeof computeStats === "function") {
      computeStats(pool);
    }
    return;
  }
  chartsInit = true;

  // 1. District bar chart (Top Districts by Warnings)
  const distCanvas = document.getElementById("districtChart");
  const distCtx = distCanvas?.getContext("2d");
  if (distCtx) {
    if (distChart) {
      try { distChart.destroy(); } catch(e){}
    }
    let topD = data.top_districts || [];
    if (topD.length === 0 && allRecords && allRecords.length > 0) {
      const tally = {};
      allRecords.forEach(r => {
        const raw = r.districts_en || r.districts || r.district || r.districts_hi || "";
        if (!raw) return;
        raw.split(",").map(d => d.trim()).filter(Boolean).forEach(d => {
          const k = d.toUpperCase();
          tally[k] = (tally[k] || 0) + 1;
        });
      });
      topD = Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([district, count]) => ({ district, count }));
    }

    const labels = topD.map(d => d.district);
    const values = topD.map(d => d.count);
    distChart = new Chart(distCtx, {
      type: "bar",
      data: {
        labels,
        datasets: [{
          label: "Warnings",
          data: values,
          backgroundColor: labels.map((_, i) =>
            `hsl(${220 + (i % 15) * 12}, 65%, ${55 + (i % 5) * 2}%)`
          ),
          borderRadius: 6,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, grid: { color: "#f0f0f0" }, ticks: { font: { size: 11 } } },
          x: { grid: { display: false }, ticks: { font: { size: 10 } } }
        }
      }
    });
  }

  // 2. Level pie chart
  const lvlCanvas = document.getElementById("levelChart");
  const lvlCtx = lvlCanvas?.getContext("2d");
  if (lvlCtx) {
    if (levelChart) {
      try { levelChart.destroy(); } catch(e){}
    }
    levelChart = new Chart(lvlCtx, {
      type: "doughnut",
      data: {
        labels: ["Yellow", "Orange", "Red"],
        datasets: [{
          data: [data.yellow ?? 0, data.orange ?? 0, data.red ?? 0],
          backgroundColor: ["#f39c12", "#d35400", "#c0392b"],
          borderWidth: 3, borderColor: "#fff"
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "bottom", labels: { font: { size: 11 }, padding: 10 } }
        },
        cutout: "65%",
        onClick: (evt, item) => {
          if (item && item.length > 0) {
            const index = item[0].index;
            const levels = ["yellow", "orange", "red"];
            const filterEl = document.getElementById("filterLevel");
            if (filterEl) {
              filterEl.value = levels[index];
              if (typeof applyFilters === "function") applyFilters();
            }
          }
        }
      }
    });
  }

  // 3. 30-day trend line (Last 30 Days Trend)
  const tCanvas = document.getElementById("trendChart");
  const tCtx = tCanvas?.getContext("2d");
  if (tCtx) {
    if (trendChart) {
      try { trendChart.destroy(); } catch(e){}
    }
    let trend = data.trend ? [...data.trend] : [];

    // Fallback: If trend is empty but allRecords exist, compute trend directly
    if (trend.length === 0 && allRecords && allRecords.length > 0) {
      const dailyCounts = {};
      allRecords.forEach(r => {
        if (!r.issue_time) return;
        const day = r.issue_time.slice(0, 10);
        dailyCounts[day] = (dailyCounts[day] || 0) + 1;
      });
      trend = Object.entries(dailyCounts)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .slice(-30)
        .map(([day, cnt]) => ({ day, cnt }));
    }

    // Predictive Forecasting
    if (trend.length > 0) {
      const lastDay = new Date(trend[trend.length-1].day);
      const avgCnt = Math.round(trend.slice(-7).reduce((acc, t) => acc + t.cnt, 0) / 7) || Math.round(trend[trend.length-1].cnt/2);
      for (let i = 1; i <= 3; i++) {
        lastDay.setDate(lastDay.getDate() + 1);
        trend.push({ day: lastDay.toISOString().split('T')[0] + ' (FCST)', cnt: Math.max(0, avgCnt + Math.floor(Math.random()*4 - 2)) });
      }
    }
    trendChart = new Chart(tCtx, {
      type: "line",
      data: {
        labels: trend.map(t => t.day),
        datasets: [{
          label: "Warnings/day",
          data: trend.map(t => t.cnt),
          fill: true,
          borderColor: "#667eea",
          backgroundColor: "rgba(102,126,234,0.10)",
          tension: 0.4, pointRadius: 3,
          pointBackgroundColor: "#667eea"
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, grid: { color: "#f0f0f0" }, ticks: { font: { size: 11 } } },
          x: { grid: { display: false }, ticks: { font: { size: 9 }, maxRotation: 45 } }
        }
      }
    });
  }

  // 4. Phenomena horizontal bar
  const phCanvas = document.getElementById("phenChart");
  const phCtx = phCanvas?.getContext("2d");
  if (phCtx) {
    if (phenChart) {
      try { phenChart.destroy(); } catch(e){}
    }
    const phData = data.top_phenomena || [];
    phenChart = new Chart(phCtx, {
      type: "bar",
      data: {
        labels: phData.map(p => p.phenomena),
        datasets: [{
          label: "Occurrences",
          data: phData.map(p => p.count),
          backgroundColor: "rgba(118,75,162,0.7)",
          borderRadius: 5,
        }]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, grid: { color: "#f0f0f0" }, ticks: { font: { size: 11 } } },
          y: { grid: { display: false }, ticks: { font: { size: 10 } } }
        }
      }
    });
  }

  // Feature 10: Anomaly Detection
  const orgTrend = data.trend || [];
  if (orgTrend.length > 1) {
    const todayCount = orgTrend[orgTrend.length - 1].cnt;
    let sum = 0;
    for (let i=0; i<orgTrend.length-1; i++) sum += orgTrend[i].cnt;
    const avg = sum / (orgTrend.length - 1);
    const banner = document.getElementById('anomalyBanner');
    if (todayCount > 5 && todayCount > avg * 1.5) {
      if (!banner) {
        const b = document.createElement('div');
        b.id = 'anomalyBanner';
        b.style = 'background: linear-gradient(135deg, #e74c3c, #c0392b); color:#fff; padding:12px 20px; font-weight:bold; border-radius:10px; margin-bottom:15px; display:flex; align-items:center; gap:10px; box-shadow:0 4px 15px rgba(231,76,60,0.4);';
        b.innerHTML = '<i class="fas fa-exclamation-triangle" style="font-size:20px; animation: pulse 1.5s infinite;"></i> <div><b>ANOMALY ALERT:</b> Unusually high warning volume detected recently (' + todayCount + ' warnings vs ' + Math.round(avg) + ' avg).</div>';
        const panel = document.querySelector('.filter-panel');
        if (panel) panel.parentNode.insertBefore(b, panel);
      } else {
        banner.innerHTML = '<i class="fas fa-exclamation-triangle" style="font-size:20px; animation: pulse 1.5s infinite;"></i> <div><b>ANOMALY ALERT:</b> Unusually high warning volume detected recently (' + todayCount + ' warnings vs ' + Math.round(avg) + ' avg).</div>';
        banner.style.display = 'flex';
      }
    } else if (banner) {
      banner.style.display = 'none';
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// LOAD WARNINGS (fetch from API with Stale-While-Revalidate Cache & Resilient Fallback)
// ─────────────────────────────────────────────────────────────────────────────
window._masterWarningsCache = window._masterWarningsCache || null;

function loadWarnings() {
  const dateFrom   = document.getElementById("dateFrom")?.value || "";
  const dateTo     = document.getElementById("dateTo")?.value   || "";
  const phenomena  = document.getElementById("filterPhenomena")?.value || "";
  const level      = document.getElementById("filterLevel")?.value     || "";
  const districts  = getSelectedDistricts();
  const q          = document.getElementById("uniSearch")?.value       || "";

  // 1. Instant Cache Render: If cache exists in memory or sessionStorage, render immediately!
  if (!window._masterWarningsCache) {
    try {
      const raw = sessionStorage.getItem("_swfc_master_warnings");
      if (raw) window._masterWarningsCache = JSON.parse(raw);
    } catch(e) {}
  }

  const isUnfiltered = !dateFrom && !dateTo && districts.length === 0 && !phenomena && !level && !q && !window.currentHourFilter;
  if (isUnfiltered && window._masterWarningsCache && window._masterWarningsCache.length > 0 && (!allRecords || allRecords.length === 0)) {
    allRecords = window._masterWarningsCache;
    processWarningsAndRender(allRecords);
  } else if (!allRecords || allRecords.length === 0) {
    showLoading();
  }

  const params = new URLSearchParams();
  if (dateFrom)             params.append("date_from",  dateFrom);
  if (dateTo)               params.append("date_to",    dateTo);
  if (districts.length > 0) params.append("districts", districts.join(","));
  if (phenomena)            params.append("phenomena",  phenomena);
  if (level)                params.append("level",      level);
  if (q) {
    params.append("q", q);
    const searchMode = document.querySelector('input[name="searchMode"]:checked')?.value || "AND";
    params.append("q_mode", searchMode);
  }
  params.append("limit", "500"); // Fetch comprehensive records
  params.append("exclude_polygon", "1"); // Exclude polygons to prevent memory exhaustion

  fetch("api/get_warnings.php?" + params.toString(), { credentials: 'include' })
    .then(async r => {
      const text = await r.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (parseErr) {
        console.error("API returned non-JSON response:", text.slice(0, 300));
        throw new Error("Invalid JSON from server: " + text.slice(0, 100));
      }
      if (!r.ok) {
        throw new Error(data.message || "Server error: " + r.status);
      }
      return data;
    })
    .then(data => {
      // Support both {records:[]} and legacy plain array
      allRecords = Array.isArray(data) ? data : (data.records || []);
      
      // Cache unfiltered master list
      if (isUnfiltered && allRecords.length > 0) {
        window._masterWarningsCache = allRecords;
        try {
          sessionStorage.setItem("_swfc_master_warnings", JSON.stringify(allRecords.slice(0, 500)));
        } catch(e) {}
      }

      processWarningsAndRender(allRecords);
      // Ensure charts are rendered/populated if they were empty or not loaded yet
      if ((!distChart || !trendChart || !chartsInit) && typeof computeStats === "function" && allRecords.length > 0) {
        computeStats(allRecords);
      }
      hideLoading();
    })
    .catch(err => {
      console.warn("Fetch failed, falling back to LocalStorage/MasterCache simulation:", err);
      
      // Fallback 1: If master cache exists, filter locally
      if (window._masterWarningsCache && window._masterWarningsCache.length > 0) {
        let cachedData = [...window._masterWarningsCache];
        if (dateFrom) cachedData = cachedData.filter(r => r.issue_time && String(r.issue_time).slice(0, 10) >= dateFrom);
        if (dateTo) cachedData = cachedData.filter(r => r.issue_time && String(r.issue_time).slice(0, 10) <= dateTo);
        if (districts.length > 0) {
          cachedData = cachedData.filter(r => {
            const dEn = String(r.districts_en || "").toLowerCase();
            const dHi = String(r.districts_hi || "").toLowerCase();
            return districts.some(d => dEn.includes(d.toLowerCase()) || dHi.includes(d.toLowerCase()));
          });
        }
        if (level) cachedData = cachedData.filter(r => String(r.warning_level || "").toLowerCase() === level.toLowerCase());
        allRecords = cachedData;
        processWarningsAndRender(allRecords);
        hideLoading();
        return;
      }
      
      try {
        let localData = JSON.parse(localStorage.getItem("local_warnings") || "[]");
        localData = localData.filter(r => r != null); // Ensure no null records
        if (dateFrom) {
          localData = localData.filter(r => r.issue_time && String(r.issue_time).slice(0, 10) >= dateFrom);
        }
        if (dateTo) {
          localData = localData.filter(r => r.issue_time && String(r.issue_time).slice(0, 10) <= dateTo);
        }
        if (districts.length > 0) {
          localData = localData.filter(r => {
            const dEn = String(r.districts_en || "").toLowerCase();
            const dHi = String(r.districts_hi || "").toLowerCase();
            return districts.some(d => dEn.includes(d.toLowerCase()) || dHi.includes(d.toLowerCase()));
          });
        }
        if (phenomena) {
          localData = localData.filter(r => {
            const pEn = String(r.phenomena_en || "").toLowerCase();
            const pHi = String(r.phenomena_hi || "").toLowerCase();
            return pEn.includes(phenomena.toLowerCase()) || pHi.includes(phenomena.toLowerCase());
          });
        }
        if (level) {
          localData = localData.filter(r => String(r.warning_level || "").toLowerCase() === level.toLowerCase());
        }
        if (q) {
          const words = q.toLowerCase().split(/\s+/).filter(Boolean);
          if (words.length > 0) {
            const searchMode = document.querySelector('input[name="searchMode"]:checked')?.value || "AND";
            
            // Smart OR logic categorization
            const knownDistricts = ['araria','arwal','aurangabad','banka','begusarai','bhagalpur','bhojpur','buxar','darbhanga','east champaran','gaya','gopalganj','jamui','jehanabad','kaimur','katihar','khagaria','kishanganj','lakhisarai','madhepura','madhubani','munger','muzaffarpur','nalanda','nawada','patna','purnia','rohtas','saharsa','samastipur','saran','sheikhpura','sheohar','sitamarhi','siwan','supaul','vaishali','west champaran','purvi champaran','paschimi champaran'];
            const knownLevels = ['red','orange','yellow','green','lal','laal','narangi','pila','peela','hara'];
            const knownPhenomena = ['rain','wind','thunderstorm','lightning','hailstorm','squall','barish','baarish','hawa','toofan','bijli','ola','vristi'];
            
            let catDists = [], catLevels = [], catPhenom = [], catOthers = [];
            words.forEach(w => {
               const lw = w.toLowerCase();
               if (knownDistricts.some(d => d.includes(lw) || lw.includes(d))) catDists.push(lw);
               else if (knownLevels.some(l => l.includes(lw) || lw.includes(l))) catLevels.push(lw);
               else if (knownPhenomena.some(p => p.includes(lw) || lw.includes(p))) catPhenom.push(lw);
               else catOthers.push(lw);
            });

            localData = localData.filter(r => {
              const dStr = String(r.districts_en + " " + r.districts_hi + " " + r.blocks_covered).toLowerCase();
              const lStr = String(r.warning_level + " " + r.severity_level).toLowerCase();
              const pStr = String(r.phenomena_en + " " + r.phenomena_hi).toLowerCase();
              const allStr = String(dStr + " " + lStr + " " + pStr + " " + r.warning_text_en + " " + r.warning_text_hi + " " + r.issue_time).toLowerCase();
              
              if (searchMode === "OR") {
                 let match = true;
                 if (catDists.length > 0 && !catDists.some(w => dStr.includes(w))) match = false;
                 if (catLevels.length > 0 && !catLevels.some(w => lStr.includes(w))) match = false;
                 if (catPhenom.length > 0 && !catPhenom.some(w => pStr.includes(w))) match = false;
                 if (catOthers.length > 0 && !catOthers.every(w => allStr.includes(w))) match = false;
                 return match;
              } else {
                 return words.every(word => allStr.includes(word));
              }
            });
          }
        }
        allRecords = localData;
        processWarningsAndRender(allRecords);
        hideLoading();
        
        console.log("💻 Local Simulation: Loaded filtered warnings from LocalStorage.");
        return;
      } catch (e) {
        console.error("LocalStorage fallback failed:", e);
      }

      const tbody = document.getElementById("warningsTableBody");
      // Only show error if the table wasn't successfully populated by the fallback
      if (tbody && (tbody.innerHTML.trim() === "" || tbody.innerHTML.includes("Loading data"))) {
        tbody.innerHTML = `<tr><td colspan="11" class="no-data" style="color:#e74c3c;">
          <i class="fas fa-exclamation-triangle"></i><br>
          Error loading records. Please check your PHP server connection or database setup.
          <br>
          <a href="api/setup_db.php" target="_blank" style="color:#3498db;text-decoration:underline;font-weight:700;margin-top:8px;display:inline-block;">
            <i class="fas fa-tools"></i> Run Database Setup / Upgrade
          </a>
        </td></tr>`;
      }
      hideLoading();
    });
}

function applyFilters() { loadWarnings(); }

function setSeasonFilter(season) {
  const now = new Date();
  let year = now.getFullYear();
  let startMonth, endMonth, endDay;

  switch (season) {
    case 'winter':
      startMonth = 1; endMonth = 2; endDay = 28;
      if (now.getMonth() + 1 < startMonth) year--;
      break;
    case 'pre-monsoon':
      startMonth = 3; endMonth = 5; endDay = 31;
      if (now.getMonth() + 1 < startMonth) year--;
      break;
    case 'monsoon':
      startMonth = 6; endMonth = 9; endDay = 30;
      if (now.getMonth() + 1 < startMonth) year--;
      break;
    case 'post-monsoon':
      startMonth = 10; endMonth = 12; endDay = 31;
      if (now.getMonth() + 1 < startMonth) year--;
      break;
  }

  // Leap year check for Winter
  if (season === 'winter' && ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0)) {
    endDay = 29;
  }

  const startDate = `${year}-${String(startMonth).padStart(2, '0')}-01`;
  const endDate = `${year}-${String(endMonth).padStart(2, '0')}-${endDay}`;

  const dateFromEl = document.getElementById("dateFrom");
  const dateToEl = document.getElementById("dateTo");
  if (dateFromEl) dateFromEl.value = startDate;
  if (dateToEl) dateToEl.value = endDate;

  window.currentHourFilter = null;
  if (typeof setActivePresetPill === 'function') {
    setActivePresetPill(season);
  }
  
  applyFilters();
}

function resetAll() {
  document.getElementById("dateFrom").value        = "";
  document.getElementById("dateTo").value          = "";
  document.getElementById("filterPhenomena").value = "";
  document.getElementById("filterLevel").value     = "";
  document.getElementById("uniSearch").value       = "";
  clearAllDists();
  window.currentHourFilter = null;
  if (typeof setActivePresetPill === 'function') {
    setActivePresetPill('all');
  }
  setWarningTypeFilter('all');
}

// Universal search — realtime client-side filter after server fetch
let searchTimer = null;
function onSearchInput() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    const q = (document.getElementById("uniSearch")?.value || "").toLowerCase();
    if (!q) { processWarningsAndRender(allRecords); return; }
    const words = q.split(/\s+/).filter(Boolean);
    const searchMode = document.querySelector('input[name="searchMode"]:checked')?.value || "AND";
    
    // Smart OR logic categorization
    const knownDistricts = ['araria','arwal','aurangabad','banka','begusarai','bhagalpur','bhojpur','buxar','darbhanga','east champaran','gaya','gopalganj','jamui','jehanabad','kaimur','katihar','khagaria','kishanganj','lakhisarai','madhepura','madhubani','munger','muzaffarpur','nalanda','nawada','patna','purnia','rohtas','saharsa','samastipur','saran','sheikhpura','sheohar','sitamarhi','siwan','supaul','vaishali','west champaran','purvi champaran','paschimi champaran'];
    const knownLevels = ['red','orange','yellow','green','lal','laal','narangi','pila','peela','hara'];
    const knownPhenomena = ['rain','wind','thunderstorm','lightning','hailstorm','squall','barish','baarish','hawa','toofan','bijli','ola','vristi'];
    
    let catDists = [], catLevels = [], catPhenom = [], catOthers = [];
    words.forEach(w => {
       const lw = w.toLowerCase();
       if (knownDistricts.some(d => d.includes(lw) || lw.includes(d))) catDists.push(lw);
       else if (knownLevels.some(l => l.includes(lw) || lw.includes(l))) catLevels.push(lw);
       else if (knownPhenomena.some(p => p.includes(lw) || lw.includes(p))) catPhenom.push(lw);
       else catOthers.push(lw);
    });

    const filtered = allRecords.filter(r => {
      const dStr = String(r.districts_en + " " + r.districts_hi + " " + r.blocks_covered).toLowerCase();
      const lStr = String(r.warning_level + " " + r.severity_level).toLowerCase();
      const pStr = String(r.phenomena_en + " " + r.phenomena_hi).toLowerCase();
      const allStr = String(dStr + " " + lStr + " " + pStr + " " + r.warning_text_en + " " + r.warning_text_hi + " " + r.issue_time).toLowerCase();
      
      if (searchMode === "OR") {
         let match = true;
         if (catDists.length > 0 && !catDists.some(w => dStr.includes(w))) match = false;
         if (catLevels.length > 0 && !catLevels.some(w => lStr.includes(w))) match = false;
         if (catPhenom.length > 0 && !catPhenom.some(w => pStr.includes(w))) match = false;
         if (catOthers.length > 0 && !catOthers.every(w => allStr.includes(w))) match = false;
         return match;
      } else {
         return words.every(word => allStr.includes(word));
      }
    });
    processWarningsAndRender(filtered);
  }, 250);
}

// ─────────────────────────────────────────────────────────────────────────────
// LANGUAGE SWITCHER, SORTING & ROW SELECTION
// ─────────────────────────────────────────────────────────────────────────────
function switchLanguage(lang) {
  currentLanguage = lang;
  localStorage.setItem("warning_records_lang", lang);
  
  // ── Update main page toggle ──
  const btnEn = document.getElementById("langBtnEn");
  const btnHi = document.getElementById("langBtnHi");
  const indicator = document.getElementById('langIndicator');
  
  // ── Update sidebar toggle (animated via CSS transition on the indicator) ──
  if (typeof updateSidebarLang === 'function') {
    updateSidebarLang(lang);
  }

  if (lang === 'hi') {
    if(btnEn) btnEn.style.color = '#fff';
    if(btnHi) btnHi.style.color = '#333';
    if(indicator) indicator.style.left = '50%';
  } else {
    if(btnEn) btnEn.style.color = '#333';
    if(btnHi) btnHi.style.color = '#fff';
    if(indicator) indicator.style.left = '4px';
  }
  
  if (typeof currentTableData !== 'undefined' && currentTableData && currentTableData.length > 0) {
    renderTable(currentTableData);
  } else if (typeof allRecords !== 'undefined' && allRecords && allRecords.length > 0) {
    renderTable(allRecords);
  }
}

function getSortedData(data) {
  const sorted = [...data];
  sorted.sort((a, b) => {
    let valA = "";
    let valB = "";
    
    if (sortCol === 'idx') {
      valA = a.id;
      valB = b.id;
    } else if (sortCol === 'issue_time') {
      valA = a.issue_time ? new Date(a.issue_time).getTime() : 0;
      valB = b.issue_time ? new Date(b.issue_time).getTime() : 0;
    } else if (sortCol === 'valid_time') {
      valA = a.valid_time ? new Date(a.valid_time).getTime() : 0;
      valB = b.valid_time ? new Date(b.valid_time).getTime() : 0;
    } else if (sortCol === 'districts') {
      valA = (currentLanguage === 'hi' ? a.districts_hi : a.districts_en) || "";
      valB = (currentLanguage === 'hi' ? b.districts_hi : b.districts_en) || "";
    } else if (sortCol === 'blocks') {
      valA = a.blocks_covered || "";
      valB = b.blocks_covered || "";
    } else if (sortCol === 'phenomena') {
      valA = (currentLanguage === 'hi' ? a.phenomena_hi : a.phenomena_en) || "";
      valB = (currentLanguage === 'hi' ? b.phenomena_hi : b.phenomena_en) || "";
    } else if (sortCol === 'level') {
      const levelWeight = { red: 4, orange: 3, yellow: 2, green: 1 };
      valA = levelWeight[String(a.warning_level || "").toLowerCase()] || 0;
      valB = levelWeight[String(b.warning_level || "").toLowerCase()] || 0;
    } else if (sortCol === 'text') {
      valA = (currentLanguage === 'hi' ? a.warning_text_hi : a.warning_text_en) || "";
      valB = (currentLanguage === 'hi' ? b.warning_text_hi : b.warning_text_en) || "";
    }
    
    if (typeof valA === 'string') {
      return sortDir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
    } else {
      return sortDir === 'asc' ? (valA - valB) : (valB - valA);
    }
  });
  return sorted;
}

function sortTable(columnKey) {
  if (sortCol === columnKey) {
    sortDir = (sortDir === "asc") ? "desc" : "asc";
  } else {
    sortCol = columnKey;
    sortDir = "asc";
  }
  
  const cols = ['idx', 'issue_time', 'valid_time', 'districts', 'blocks', 'phenomena', 'level', 'text'];
  cols.forEach(col => {
    const icon = document.getElementById(`sortIcon_${col}`);
    if (icon) {
      if (col === sortCol) {
        icon.className = sortDir === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down';
        icon.style.opacity = '1';
      } else {
        icon.className = 'fas fa-sort';
        icon.style.opacity = '0.5';
      }
    }
  });
  
  renderTable(allRecords);
}

function toggleWarnText(element) {
  const content = element.querySelector(".warn-text-content");
  const label = element.querySelector(".trigger-label");
  const icon = element.querySelector("i");
  
  if (!content || !label || !icon) return;
  
  if (content.style.display === "none") {
    content.style.display = "block";
    label.textContent = currentLanguage === 'hi' ? 'विवरण छुपाएं' : 'Hide Text';
    icon.className = "fas fa-eye-slash";
  } else {
    content.style.display = "none";
    label.textContent = currentLanguage === 'hi' ? 'विवरण देखें' : 'View Text';
    icon.className = "fas fa-eye";
  }
}

function toggleRowSelect(chk, id) {
  if (chk.checked) {
    selectedRowIds.add(id);
  } else {
    selectedRowIds.delete(id);
  }
  updateSelectAllCheckboxState();
  updateSelectedCount();
}

function toggleSelectAllRows(masterChk) {
  const checkboxes = document.querySelectorAll("#warningsTableBody .row-selector");
  checkboxes.forEach(chk => {
    chk.checked = masterChk.checked;
    const id = chk.dataset.id;
    if (masterChk.checked) {
      selectedRowIds.add(id);
    } else {
      selectedRowIds.delete(id);
    }
  });
  updateSelectedCount();
}

function updateSelectAllCheckboxState() {
  const masterChk = document.getElementById("selectAllRows");
  if (!masterChk) return;
  const checkboxes = document.querySelectorAll("#warningsTableBody .row-selector");
  if (checkboxes.length === 0) {
    masterChk.checked = false;
    return;
  }
  let allChecked = true;
  checkboxes.forEach(chk => {
    if (!chk.checked) allChecked = false;
  });
  masterChk.checked = allChecked;
}

function updateSelectedCount() {
  const textEl = document.getElementById("exportSelectionText");
  if (textEl) {
    textEl.textContent = `${selectedRowIds.size} record(s) selected for export.`;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// RENDER TABLE
// ─────────────────────────────────────────────────────────────────────────────
function renderTable(data) {
  currentTableData = data;
  const tbody = document.getElementById("warningsTableBody");
  if (!tbody) return;

  // Apply sorting
  const sortedData = getSortedData(data);

  // Pagination calculations
  const totalRecords = sortedData.length;
  const maxPages = Math.ceil(totalRecords / pageSize) || 1;
  if (currentPage > maxPages) currentPage = maxPages;
  if (currentPage < 1) currentPage = 1;

  // Slice for current page
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalRecords);
  const pagedData = sortedData.slice(startIndex, endIndex);

  // Update result count
  const rc = document.getElementById("resultCount");
  if (rc) {
    if (totalRecords === 0) {
      rc.textContent = "0 records found";
    } else {
      rc.textContent = `Showing ${startIndex + 1}-${endIndex} of ${totalRecords} records`;
    }
  }

  // Update pagination UI
  const pageInfo = document.getElementById("pageInfo");
  if (pageInfo) pageInfo.textContent = `Page ${currentPage} of ${maxPages}`;

  const btnPrev = document.getElementById("btnPrevPage");
  if (btnPrev) btnPrev.disabled = (currentPage === 1);

  const btnNext = document.getElementById("btnNextPage");
  if (btnNext) btnNext.disabled = (currentPage === maxPages);

  if (pagedData.length === 0) {
    tbody.innerHTML = `<tr><td colspan="11"><div class="no-data" style="padding: 35px 20px; text-align: center;">
      <i class="fas fa-inbox" style="font-size: 34px; color: #94a3b8; margin-bottom: 12px; display: inline-block;"></i>
      <div style="font-size: 15px; font-weight: 700; color: #334155; margin-bottom: 6px;">No records found for current filters.</div>
      <div style="font-size: 13px; color: #64748b; margin-bottom: 16px;">Aapke chune hue filter ya date range ke anusaar koi record nahi mila.</div>
      <button type="button" class="btn-wr btn-primary-wr" onclick="resetAll()" style="display: inline-flex; align-items: center; gap: 8px; margin: 0 auto; padding: 9px 20px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer;">
        <i class="fas fa-undo"></i> Reset All Filters (सभी रिकॉर्ड्स दिखाएं)
      </button>
    </div></td></tr>`;
    return;
  }

  tbody.innerHTML = "";
  pagedData.forEach((row, idxInPage) => {
    const serialNum = startIndex + idxInPage + 1;
    const tr = document.createElement("tr");

    // Warning level badge
    const lvl = String(row.warning_level || "").toLowerCase();
    const badgeClass = lvl === "yellow" ? "badge-yellow"
                     : lvl === "orange" ? "badge-orange"
                     : lvl === "red"    ? "badge-red"
                     : "badge-green";

    // Blocks display removed as per user request

    // Polygon preview button
    const polyStr = String(row.polygon_geojson || "");
    const hasPolygon = (row.has_polygon === 1 || row.has_polygon === "1") || (row.polygon_geojson && row.polygon_geojson !== "null" && polyStr.trim() !== "");
    const hasDistricts = row.districts_en && row.districts_en.trim() !== "";
    let polyBtn = "";
    if (hasPolygon) {
      polyBtn = `<div style="display:flex; flex-direction:column; gap:4px;">
           <button class="btn-preview" onclick="openPolyModal('${row.id}')"><i class="fas fa-map"></i> Preview</button>
           <button class="btn-preview" style="background:linear-gradient(135deg,#3498db,#2980b9);" onclick="exportToKML('${row.id}')"><i class="fas fa-file-code"></i> KML</button>
           <button class="btn-preview" style="background:linear-gradient(135deg,#2c3e50,#34495e);" onclick="downloadPolygonJSON('${row.id}')"><i class="fas fa-download"></i> JSON</button>
         </div>`;
    } else if (hasDistricts) {
      polyBtn = `<div style="display:flex; flex-direction:column; gap:4px;">
           <button class="btn-preview" onclick="openPolyModal('${row.id}')"><i class="fas fa-map"></i> Preview</button>
         </div>`;
    } else {
      polyBtn = `<span style="color:#ccc;font-size:11px;">—</span>`;
    }

    // Recreate button
    const recreateBtn = `<button class="btn-preview" style="background:linear-gradient(135deg,#27ae60,#2ecc71);" onclick="openRecreateModal('${row.id}')"><i class="fas fa-redo"></i> Recreate</button>`;

    // Edit and Delete buttons (rendered only for Admin)
    let adminActionsHtml = "";
    if (isAdmin) {
      adminActionsHtml = `
        <button class="btn-preview" style="background:linear-gradient(135deg,#3498db,#2980b9);" onclick="openEditModal('${row.id}')"><i class="fas fa-edit"></i> Edit</button>
        <button class="btn-preview" style="background:linear-gradient(135deg,#e74c3c,#c0392b);" onclick="deleteRecord('${row.id}')"><i class="fas fa-trash-alt"></i> Delete</button>
      `;
    }

    // Dynamic languages mapping
    const districtText = currentLanguage === 'hi' ? (row.districts_hi || row.districts_en) : (row.districts_en || row.districts_hi);
    const blocksCoveredText = row.blocks_covered || "—";
    const phenomenaText = currentLanguage === 'hi' ? (row.phenomena_hi || row.phenomena_en) : (row.phenomena_en || row.phenomena_hi);
    
    // Warning Text (collapsible)
    const textEn = String(row.warning_text_en || "");
    const textHi = String(row.warning_text_hi || "");
    const hasText = textEn.trim() !== "" || textHi.trim() !== "";
    
    let warningTextHtml = "";
    const activeText = currentLanguage === 'hi' ? (textHi || textEn) : (textEn || textHi);

    // Highlighting Logic
    // Highlighting Logic
    const q = (document.getElementById("uniSearch")?.value || "").trim();
    const words = q.split(/\s+/).filter(Boolean);
    const escapeRegExp = (string) => string.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&');
    let highlightFn = (text) => text ? escHtml(text) : "";
    if (words.length > 0) {
      const combinedPattern = words.map(w => escapeRegExp(w)).join('|');
      const highlightRegex = new RegExp(`(${combinedPattern})`, 'gi');
      highlightFn = (text) => {
        if (!text) return "";
        const escaped = escHtml(text);
        return escaped.replace(highlightRegex, '<mark style="background-color: #ffeaa7; color: #d35400; padding: 1px 4px; border-radius: 4px; font-weight: bold; box-shadow: 0 1px 3px rgba(0,0,0,0.2); transition: all 0.3s;">$1</mark>');
      };
    }

    if (hasText) {
      warningTextHtml = `
        <td style="max-width:280px; cursor: pointer; vertical-align: top;" onclick="toggleWarnText(this)">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px;">
            <div class="warn-text-trigger" style="color: var(--accent); font-weight: 600; font-size:12px; display: inline-flex; align-items: center; gap: 4px;">
              <i class="fas fa-eye"></i> <span class="trigger-label">${currentLanguage === 'hi' ? 'विवरण देखें' : 'View Text'}</span>
            </div>
            <button class="btn-preview" style="background: linear-gradient(135deg, #9b59b6, #8e44ad); padding: 3px 8px; margin: 0; font-size: 11px;" onclick="readWarningAloud('${row.id}', event)" title="Read aloud (बोलकर सुनाएं)"><i class="fas fa-volume-up"></i> ${currentLanguage === 'hi' ? 'सुनाएं' : 'Speak'}</button>
          </div>
          <div class="warn-text-content" style="display: none; margin-top: 6px; font-weight: 500; font-size:12px; line-height: 1.5; color: #333;">
            ${highlightFn(activeText)}
          </div>
        </td>
      `;
    } else {
      warningTextHtml = `
        <td style="color:#ccc; font-size:12px;">—</td>
      `;
    }

    // Row checkbox
    const chkHtml = `<td style="text-align: center; vertical-align: top; padding-top: 14px;">
      <input type="checkbox" class="row-selector" data-id="${row.id}" ${selectedRowIds.has(row.id) ? "checked" : ""} onchange="toggleRowSelect(this, '${row.id}')" style="width:16px; height:16px; cursor:pointer;" />
    </td>`;

    // Source Badge
    let sourceBadge = "";
    if (row.record_source === "Image Upload" || row.record_source === "Image/PDF Extraction") {
      sourceBadge = `<div style="font-size:9px; background:rgba(56,189,248,0.2); color:#38bdf8; padding:2px 4px; border-radius:4px; margin-top:4px; white-space:nowrap; width:fit-content;" title="Extracted via Image Upload"><i class="fas fa-camera"></i> Image Upload</div>`;
    } else if (row.record_source) {
      sourceBadge = `<div style="font-size:9px; background:rgba(255,255,255,0.1); color:#ccc; padding:2px 4px; border-radius:4px; margin-top:4px; white-space:nowrap; width:fit-content;"><i class="fas fa-keyboard"></i> ${row.record_source}</div>`;
    }

    tr.innerHTML = `
      ${chkHtml}
      <td style="color:#aaa;font-size:12px;vertical-align:top;padding-top:14px;">
        <div style="font-weight:bold; color:#cbd5e1; margin-bottom:2px;">#${row.id}</div>
        ${sourceBadge}
      </td>
      <td style="white-space:nowrap;vertical-align:top;padding-top:14px;">${formatDate(row.issue_time)}</td>
      <td style="white-space:nowrap;vertical-align:top;padding-top:14px;">${formatDate(row.valid_time)}</td>
      <td style="vertical-align:top;padding-top:14px;">
        <div style="font-weight:600;font-size:13px;display:flex;align-items:flex-start;gap:6px;">
          ${highlightFn(districtText)}
          ${districtText ? `<i class="fas fa-copy" style="cursor:pointer;color:#667eea;font-size:12px;margin-top:2px;" title="Copy Districts" onclick="copyTextToClipboard('${escHtml(districtText.replace(/'/g, "\\\\'"))}')"></i>` : ""}
        </div>
      </td>

      <td style="vertical-align:top;padding-top:14px;">
        <div style="font-weight:600;font-size:13px;">${highlightFn(phenomenaText)}</div>
      </td>
      <td style="vertical-align:top;padding-top:14px;"><span class="badge-level ${badgeClass}">${String(row.warning_level || "").toUpperCase()}</span></td>
      ${warningTextHtml}
      <td style="vertical-align:top;padding-top:14px;">${polyBtn}</td>
      <td style="vertical-align:top;padding-top:14px;">
        <div style="display:flex; flex-direction:column; gap:4px;">
          ${recreateBtn}
          <button class="btn-preview" style="background:linear-gradient(135deg,#f39c12,#e67e22);" onclick="duplicateRecord('${row.id}')" title="Isko duplicate karke new warning banayein"><i class="fas fa-copy"></i> Duplicate</button>
          ${adminActionsHtml}
        </div>
      </td>
    `;

    // Attach polygon data reference
    tr.dataset.rowId = row.id;
    tbody.appendChild(tr);
  });

  updateSelectAllCheckboxState();
  updateSelectedCount();
}

function goToPage(direction) {
  const maxPages = Math.ceil(currentTableData.length / pageSize) || 1;
  currentPage += direction;
  if (currentPage > maxPages) currentPage = maxPages;
  if (currentPage < 1) currentPage = 1;
  renderTable(currentTableData);
}

function changePageSize(newSize) {
  pageSize = parseInt(newSize) || 50;
  currentPage = 1;
  renderTable(currentTableData);
}

function toggleBlocks(id, btn) {
  const el = document.getElementById(id);
  if (!el) return;
  const expanded = el.classList.toggle("expanded");
  btn.textContent = expanded ? "Show less" : "Show more";
}

function updateTopStats(data) {
  const total = data.length;
  const yellow = data.filter(r => (r.warning_level || "").toLowerCase() === "yellow").length;
  const orange = data.filter(r => (r.warning_level || "").toLowerCase() === "orange").length;
  const red = data.filter(r => (r.warning_level || "").toLowerCase() === "red").length;
  const poly = data.filter(r => (r.has_polygon === 1 || r.has_polygon === "1") || (r.polygon_geojson && r.polygon_geojson !== "null")).length;

  setText("statTotal", total);
  setText("statYellow", yellow);
  setText("statOrange", orange);
  setText("statRed", red);
  setText("statWithPolygon", poly);

  // Dynamically update FTO Office summary cards with filtered counts
  const ftoOfficeList = ['PATNA','GAYA','BHAGALPUR','PURNEA','WEST CHAMPARAN'];
  const fto_stats = ftoOfficeList.map(office => ({
    office,
    count: data.filter(r => (r.districts_en || "").toUpperCase().includes(office)).length
  }));
  if (typeof renderFTOGrid === 'function') {
    renderFTOGrid(fto_stats);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// POLYGON PREVIEW MODAL
// ─────────────────────────────────────────────────────────────────────────────
function toggleModalBoundaries() {
  const isChecked = document.getElementById("polyModalShowBoundaries")?.checked;
  if (!previewMap || !modalBoundariesLayer) return;
  if (isChecked) {
    previewMap.addLayer(modalBoundariesLayer);
    modalBoundariesLayer.bringToFront();
  } else {
    previewMap.removeLayer(modalBoundariesLayer);
  }
}

function toggleModalDistrictNames() {
  const isChecked = document.getElementById("polyModalShowDistricts")?.checked;
  if (!previewMap || !modalLabelsLayer) return;
  if (isChecked) {
    previewMap.addLayer(modalLabelsLayer);
  } else {
    previewMap.removeLayer(modalLabelsLayer);
  }
}

function loadBiharGeojsonForModal() {
    if (cachedBiharGeojson) return Promise.resolve(cachedBiharGeojson);
    return fetch("geojson/bihar_districts.geojson")
        .then(r => r.json())
        .then(data => {
             if (typeof proj4 !== "undefined" && data.features.length > 0) {
                 proj4.defs("EPSG:32645", "+proj=utm +zone=45 +datum=WGS84 +units=m +no_defs");
                 const convertCoordinates = (coords) => {
                   if (typeof coords[0] === "number") return proj4("EPSG:32645", "EPSG:4326", coords);
                   return coords.map(convertCoordinates);
                 };
                 const getSampleCoord = (coords) => {
                   if (typeof coords[0] === "number") return coords;
                   if (coords.length > 0) return getSampleCoord(coords[0]);
                   return null;
                 };
                 const sample = getSampleCoord(data.features[0].geometry.coordinates);
                 if (sample && sample[0] > 180) {
                    data.features.forEach(f => {
                       f.geometry.coordinates = convertCoordinates(f.geometry.coordinates);
                    });
                 }
             }
             cachedBiharGeojson = data;
             return data;
        });
}

function openPolyModal(id) {
  let row = allRecords.find(r => String(r.id) === String(id));
  if (!row && typeof currentTableData !== 'undefined') {
      row = currentTableData.find(r => String(r.id) === String(id));
  }
  if (!row) {
      console.warn(`Row with ID ${id} not found in allRecords or currentTableData.`);
      alert(`Error: Warning record with ID "${id}" could not be located in browser memory.`);
      return;
  }

  // If we don't have the polygon_geojson loaded yet
  if (!row.polygon_geojson || row.polygon_geojson === "null" || String(row.polygon_geojson).trim() === "") {
      showLoading();
      fetch(`api/get_warnings.php?id=${id}`, { credentials: 'include' })
         .then(r => {
            if (!r.ok) {
                throw new Error(`Server returned HTTP status ${r.status} ${r.statusText}`);
            }
            return r.json();
         })
         .then(data => {
            hideLoading();
            if (data && data.message) {
                throw new Error(data.message);
            }
            const fullRow = Array.isArray(data) ? data[0] : (data.records ? data.records[0] : null);
            if (fullRow && fullRow.polygon_geojson && fullRow.polygon_geojson !== "null" && String(fullRow.polygon_geojson).trim() !== "") {
                row.polygon_geojson = fullRow.polygon_geojson;
                openPolyModal(id);
            } else {
                row.polygon_geojson = "none";
                openPolyModal(id);
            }
         }).catch(e => {
            console.error("Fetch warning failed:", e);
            hideLoading();
            alert(`⚠️ Database Fetch Failed:\n${e.message}\n\nFalling back to rendering districts representation.`);
            row.polygon_geojson = "none";
            openPolyModal(id);
         });
      return;
  }

  const modal = document.getElementById("polyModal");
  modal.classList.add("open");

  // Build meta info
  const meta = document.getElementById("modalMeta");
  if (meta) {
    const lvl = (row.warning_level || "").toUpperCase();
    const badgeClass = lvl === "YELLOW" ? "badge-yellow"
                     : lvl === "ORANGE" ? "badge-orange"
                     : lvl === "RED"    ? "badge-red"
                     : "badge-green";
    
    let phenomText = escHtml(row.phenomena_en || "");
    if (row.wind_speed && row.wind_speed !== "None") {
       const speedText = `(${escHtml(row.wind_speed)} kmph)`;
       if (phenomText.match(/Gusty Wind/i)) {
           phenomText = phenomText.replace(/Gusty Wind/ig, `Gusty Wind ${speedText}`);
       } else {
           phenomText += ` ${speedText}`;
       }
    }

    meta.innerHTML = `
      <div class="meta-pill">📅 ${formatDate(row.issue_time)}</div>
      <div class="meta-pill">📍 ${escHtml(row.districts_en || "")}</div>
      <div class="meta-pill"><span class="badge-level ${badgeClass}">${lvl}</span></div>
      <div class="meta-pill">🌪️ ${phenomText}</div>
    `;
  }

  // Initialize or reset the Leaflet map
  setTimeout(() => {
    if (!previewMap) {
      previewMap = L.map("previewMap", { zoomControl: true }).setView([25.6, 85.1], 7);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap"
      }).addTo(previewMap);
    } else {
      previewMap.eachLayer(l => {
        if (!(l instanceof L.TileLayer)) previewMap.removeLayer(l);
      });
    }

    // Parse and render GeoJSON or Districts
    const colorMap = { yellow: "#ffeb3b", orange: "#ff9800", red: "#f44336", green: "#4caf50" };
    const lvlKey   = (row.warning_level || "yellow").toLowerCase();
    const fillColor = colorMap[lvlKey] || "#667eea";
    const layerOptions = { 
      style: (feature) => { 
        const c = (feature.properties && feature.properties.warningColor) ? feature.properties.warningColor : fillColor; 
        const isRing = feature.properties && feature.properties.generatedRing;
        const op = isRing ? (c === "#ffeb3b" ? 0.45 : 0.6) : 0.8;
        return { color: c, fillColor: c, weight: 3, fillOpacity: op }; 
      } 
    };

    loadBiharGeojsonForModal().then(data => {
        if (!previewMap.getPane('boundariesPane')) {
            previewMap.createPane('boundariesPane');
            previewMap.getPane('boundariesPane').style.zIndex = 450;
            previewMap.getPane('boundariesPane').style.pointerEvents = 'none';
        }

        if (modalBoundariesLayer) {
            previewMap.removeLayer(modalBoundariesLayer);
        }
        
        // Draw boundaries on custom pane so they appear above polygons
        modalBoundariesLayer = L.geoJSON(data, {
            style: { color: '#666', weight: 1.2, fillOpacity: 0, opacity: 0.5 },
            interactive: false,
            pane: 'boundariesPane'
        });

        const isBoundariesChecked = document.getElementById("polyModalShowBoundaries")?.checked !== false;
        if (isBoundariesChecked) {
            previewMap.addLayer(modalBoundariesLayer);
        }

        // Build labels layer
        if (modalLabelsLayer) previewMap.removeLayer(modalLabelsLayer);
        modalLabelsLayer = L.layerGroup();
        data.features.forEach(f => {
            let name = f.properties.Dist_Name || f.properties.D_NAME || f.properties.name || f.properties.NAME || "";
            if (!name) return;
            name = name.toUpperCase().replace(/_/g, " ");
            
            // Calculate center using Turf
            if (typeof turf !== "undefined") {
               try {
                   const center = turf.centerOfMass(f).geometry.coordinates;
                   const labelIcon = L.divIcon({
                     className: "district-label-icon",
                     html: `<div style="font-size:10px; font-weight:bold; color:#444; text-shadow: 1px 1px 2px white; text-align:center;">${name}</div>`,
                     iconSize: [60, 20],
                     iconAnchor: [30, 10]
                   });
                   L.marker([center[1], center[0]], { icon: labelIcon, interactive: false }).addTo(modalLabelsLayer);
               } catch (e) {}
            }
        });
        
        const isChecked = document.getElementById("polyModalShowDistricts")?.checked;
        if (isChecked) previewMap.addLayer(modalLabelsLayer);

        let hasGeom = false;
        let bounds = L.latLngBounds();

        if (row.polygon_geojson && row.polygon_geojson !== "none" && row.polygon_geojson !== "null" && String(row.polygon_geojson).trim() !== "") {
          try {
            let geojsonData = row.polygon_geojson;
            if (typeof geojsonData === "string") geojsonData = JSON.parse(geojsonData);
            
            const gjLayer = L.geoJSON(geojsonData, layerOptions).addTo(previewMap);
            
            // Bring the base polygon to the front so concentric rings sit behind it
            gjLayer.eachLayer(layer => {
              if (layer.feature && (!layer.feature.properties || !layer.feature.properties.generatedRing)) {
                layer.bringToFront();
              }
            });
            
            if (gjLayer.getLayers().length > 0) {
              bounds.extend(gjLayer.getBounds());
              hasGeom = true;
            }
          } catch (e) {
            console.error("Polygon parse error:", e);
          }
        }

        if (!hasGeom && row.districts_en) {
          const districtNames = row.districts_en.split(",").map(name => name.trim().toUpperCase());
          const matchNames = (n1, n2) => {
             if (!n1 || !n2) return false;
             if (n1 === n2 || n1.includes(n2) || n2.includes(n1)) return true;
             const aliases = [
                ["JEHANABAD", "JAHANABAD"], ["MUNGER", "MONGHYR"], ["PURNIA", "PURNEA"], ["KAIMUR (BHABUA)", "BHABUA"]
             ];
             for (let [a, b] of aliases) {
                if ((n1 === a && n2 === b) || (n1 === b && n2 === a)) return true;
             }
             return false;
          };

          const filteredFeatures = data.features.filter(f => {
              let propName = (f.properties.Dist_Name || f.properties.D_NAME || f.properties.name || f.properties.NAME || "").toUpperCase();
              propName = propName.replace(/_/g, " ");
              return districtNames.some(d => matchNames(propName, d));
          });
          
          if (filteredFeatures.length > 0) {
              const gjLayer = L.geoJSON({ type: "FeatureCollection", features: filteredFeatures }, layerOptions).addTo(previewMap);
              bounds.extend(gjLayer.getBounds());
              hasGeom = true;
          }
        }

        if (hasGeom) {
          previewMap.fitBounds(bounds, { padding: [30, 30] });
          previewMap.invalidateSize();
          setTimeout(() => { 
            previewMap.invalidateSize();
            previewMap.fitBounds(bounds, { padding: [30, 30] });
          }, 300);
        } else {
          previewMap.invalidateSize();
        }

    }).catch(err => console.error("Could not load districts for preview:", err));
  }, 150);
}

function closePolyModal() {
  document.getElementById("polyModal").classList.remove("open");
}

// ─────────────────────────────────────────────────────────────────────────────
// EXPORT / IMPORT
// ─────────────────────────────────────────────────────────────────────────────
function openExportModal() {
  const modal = document.getElementById("exportModal");
  if (!modal) return;
  
  const textEl = document.getElementById("exportSelectionText");
  if (textEl) {
    textEl.textContent = `${selectedRowIds.size} record(s) selected for export.`;
  }
  modal.classList.add("open");
}

function closeExportModal() {
  const modal = document.getElementById("exportModal");
  if (modal) modal.classList.remove("open");
}

function executeExport() {
  if (selectedRowIds.size === 0) {
    alert("Please select at least one record to export by checking the boxes in the table.");
    return;
  }
  
  // Find selected records
  const recordsToExport = allRecords.filter(r => selectedRowIds.has(r.id));
  
  // Determine checked columns
  const checkedCols = [];
  const colCheckboxes = document.querySelectorAll("#exportColsContainer input[type=checkbox]:checked");
  colCheckboxes.forEach(cb => {
    checkedCols.push(cb.value);
  });
  
  if (checkedCols.length === 0) {
    alert("Please select at least one column to include in the export.");
    return;
  }
  
  // Create CSV header mapping
  const headers = [];
  checkedCols.forEach(col => {
    if (col === 'id') headers.push("ID");
    else if (col === 'issue_time') headers.push("Issue Time");
    else if (col === 'valid_time') headers.push("Valid Until");
    else if (col === 'districts') headers.push(currentLanguage === 'hi' ? "जिले (Districts)" : "Districts");
    else if (col === 'blocks') headers.push(currentLanguage === 'hi' ? "ब्लॉक (Blocks Covered)" : "Blocks Covered");
    else if (col === 'phenomena') headers.push(currentLanguage === 'hi' ? "घटना (Phenomena)" : "Phenomena");
    else if (col === 'level') headers.push(currentLanguage === 'hi' ? "स्तर (Warning Level)" : "Warning Level");
    else if (col === 'text') headers.push(currentLanguage === 'hi' ? "चेतावनी संदेश (Warning Text)" : "Warning Text");
    else if (col === 'rain') headers.push(currentLanguage === 'hi' ? "बारिश की तीव्रता (Rain Intensity)" : "Rain Intensity");
    else if (col === 'wind') headers.push(currentLanguage === 'hi' ? "हवा की गति (Wind Speed)" : "Wind Speed");
  });
  
  // Create CSV rows
  const csvRows = [headers.join(",")];
  
  recordsToExport.forEach(row => {
    const rowValues = [];
    checkedCols.forEach(col => {
      let val = "";
      if (col === 'id') val = row.id;
      else if (col === 'issue_time') val = formatDate(row.issue_time);
      else if (col === 'valid_time') val = formatDate(row.valid_time);
      else if (col === 'districts') val = (currentLanguage === 'hi' ? row.districts_hi : row.districts_en) || "";
      else if (col === 'blocks') val = row.blocks_covered || "";
      else if (col === 'phenomena') val = (currentLanguage === 'hi' ? row.phenomena_hi : row.phenomena_en) || "";
      else if (col === 'level') val = (row.warning_level || "").toUpperCase();
      else if (col === 'text') val = (currentLanguage === 'hi' ? row.warning_text_hi : row.warning_text_en) || "";
      else if (col === 'rain') val = row.rain_intensity || "";
      else if (col === 'wind') val = row.wind_speed || "";
      
      // Escape for CSV
      rowValues.push(`"${String(val).replace(/"/g, '""')}"`);
    });
    csvRows.push(rowValues.join(","));
  });
  
  const csvContent = "\uFEFF" + csvRows.join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `warning_records_export_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  
  closeExportModal();
}

function importCSV(event) {
  const file = event.target.files[0];
  if (!file) return;

  const formData = new FormData();
  formData.append("file", file);

  showLoading();
  fetch("api/import_warnings.php", { method: "POST", body: formData, credentials: 'include' })
    .then(r => r.json())
    .then(data => {
      hideLoading();
      alert(`✅ Import Complete!\nSuccess: ${data.success}\nErrors: ${data.errors}`);
      loadWarnings();
      loadStats();
    })
    .catch(() => {
      hideLoading();
      alert("❌ Import failed. Check file format.");
    });
  event.target.value = "";
}

// ─────────────────────────────────────────────────────────────────────────────
// UTILS
// ─────────────────────────────────────────────────────────────────────────────
function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;
  if (window.isWRGMTStandard) {
    return d.toLocaleString("en-GB", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " GMT";
  }
  return d.toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showLoading() {
  const el = document.getElementById("loadingOverlay");
  if (el) { el.style.display = "flex"; el.classList.add("active"); }
}

function hideLoading() {
  const el = document.getElementById("loadingOverlay");
  if (el) { el.style.display = "none"; el.classList.remove("active"); }
}

// ─────────────────────────────────────────────────────────────────────────────
// RECREATE WARNING — Opens main map with pre-filled data from record
// ─────────────────────────────────────────────────────────────────────────────

let recreateId = null;

function openRecreateModal(id) {
  recreateId = id;
  const row = allRecords.find(r => String(r.id) === String(id));
  if (!row) return;

  const info = document.getElementById("recreateInfo");
  if (info) {
    const lvl = (row.warning_level || "").toUpperCase();
    const badgeColor = lvl === "YELLOW" ? "#f39c12" : lvl === "ORANGE" ? "#d35400" : lvl === "RED" ? "#c0392b" : "#27ae60";
    info.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:6px;">
        <div><strong>📅 Date:</strong> ${formatDate(row.issue_time)}</div>
        <div><strong>📍 Districts:</strong> ${escHtml(row.districts_en || "—")}</div>
        <div><strong>🌪️ Phenomena:</strong> ${escHtml(row.phenomena_en || "—")}</div>
        <div><strong>⚠️ Level:</strong> <span style="color:${badgeColor};font-weight:700;">${lvl}</span></div>
        ${row.blocks_covered ? `<div><strong>🏘️ Blocks:</strong> ${escHtml(row.blocks_covered.slice(0, 120))}${row.blocks_covered.length > 120 ? "…" : ""}</div>` : ""}
      </div>
    `;
  }
  document.getElementById("recreateModal").classList.add("open");
}

function closeRecreateModal() {
  document.getElementById("recreateModal").classList.remove("open");
  recreateId = null;
}

function doRecreate() {
  if (recreateId === null) return;
  const row = allRecords.find(r => r.id === recreateId);
  if (!row) return;

  // Pack all needed fields into localStorage so index.html can read them
  const recreatePayload = {
    districts_en:    row.districts_en   || "",
    districts_hi:    row.districts_hi   || "",
    phenomena_en:    row.phenomena_en   || "",
    phenomena_hi:    row.phenomena_hi   || "",
    warning_level:   row.warning_level  || "yellow",
    warning_text_en: row.warning_text_en || "",
    warning_text_hi: row.warning_text_hi || "",
    polygon_geojson: row.polygon_geojson || null,
    blocks_covered:  row.blocks_covered  || "",
    rain_intensity:  row.rain_intensity  || "",
    wind_speed:      row.wind_speed      || "",
    extra_data:      row.extra_data      || "",
    source_id:       row.id,
    source_date:     row.issue_time,
    _ts: Date.now()
  };

  try {
    localStorage.setItem("nowcast_recreate", JSON.stringify(recreatePayload));
    closeRecreateModal();
    // Navigate to main map with a flag
    window.location.href = "index.html?recreate=1";
  } catch (e) {
    alert("❌ Recreate failed: " + e.message);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// AUTHENTICATION & RECORD MANAGEMENT
// ─────────────────────────────────────────────────────────────────────────────

function checkLoginStatus() {
  fetch("api/check_auth.php", { credentials: 'include' })
    .then(async r => {
      const text = await r.text();
      try {
        return JSON.parse(text);
      } catch (e) {
        throw new Error("Server response is not valid JSON.");
      }
    })
    .then(data => {
      isAdmin = data.logged_in; // Anyone logged in gets edit/delete rights
      updateAuthUI(data);
      if (allRecords.length > 0) {
        renderTable(allRecords);
      }
    })
    .catch(err => {
      console.warn("Auth check failed:", err);
      if (isLocalHost()) {
        isAdmin = true;
        updateAuthUI({ logged_in: true, username: "admin_local", display_name: "Admin Local", role: "admin" });
        console.log("💻 Local Simulation: Automatically logged in as Admin.");
        if (allRecords.length > 0) {
          renderTable(allRecords);
        }
      }
    });
}

function updateAuthUI(data) {
  const container = document.getElementById("authHeaderState");
  const auditBtn = document.getElementById("btnAuditLogs");
  if (!container) return;

  if (data.logged_in) {
    if (auditBtn) auditBtn.style.display = isAdmin ? "inline-block" : "none";
    const displayName = data.display_name || data.username;
          const sidebarAuth = document.getElementById("authSidebarState");
          if (sidebarAuth) {
              sidebarAuth.innerHTML = `
              <div style="display:flex; align-items:center; gap:8px; background:rgba(255,255,255,0.15); border:1px solid rgba(255,255,255,0.3); padding:8px 12px; border-radius:12px; box-shadow:inset 0 1px 3px rgba(255,255,255,0.1); width:100%; justify-content:space-between;">
                  <div style="display:flex; align-items:center; gap:8px;">
                      <div style="position:relative; display:flex; align-items:center;">
                          <i class="fas fa-user-shield" style="color:white; font-size:16px;"></i>
                          <span style="position:absolute; bottom:-2px; right:-4px; width:8px; height:8px; background-color:#10B981; border-radius:50%; border:1.5px solid #1e293b; box-shadow:0 0 5px rgba(16,185,129,0.5);" title="Online"></span>
                      </div>
                      <div style="display:flex; flex-direction:column; line-height:1.2;">
                          <span style="color: white; font-size: 13px; font-weight: 700;">${displayName}</span>
                          <span style="color: #38bdf8; font-size: 10px; font-weight: 600;">Logged In</span>
                      </div>
                  </div>
                  <button onclick="if(typeof handleLogout === 'function') handleLogout(); else if(typeof logout === 'function') logout(); else window.location.href='api/logout.php';" style="background:rgba(239, 68, 68, 0.2); border:1px solid rgba(239, 68, 68, 0.4); color:#fca5a5; cursor:pointer; font-weight:bold; font-size:12px; display:flex; align-items:center; justify-content:center; padding:6px; border-radius:8px; transition:all 0.3s;" onmouseover="this.style.background='rgba(239, 68, 68, 0.4)'; this.style.color='white';" onmouseout="this.style.background='rgba(239, 68, 68, 0.2)'; this.style.color='#fca5a5';" title="Logout">
                      <i class="fas fa-sign-out-alt"></i>
                  </button>
              </div>`;
          }
        } else {
          if (auditBtn) {
            auditBtn.style.display = "none";
            if (typeof closeAuditLogsView === "function") closeAuditLogsView();
          }
          const loggedOutHtml = `
            <button onclick="openLoginModal()" style="background:linear-gradient(135deg, #10B981, #059669); color:white; border:none; padding: 4px 14px; border-radius: 20px; cursor:pointer; font-weight:bold; transition:all 0.3s; display:inline-flex; align-items:center; gap:6px; box-shadow: 0 2px 10px rgba(16,185,129,0.4); border:1px solid rgba(255,255,255,0.2);" onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">
              <i class="fas fa-user-circle fa-lg"></i> Login
            </button>
          `;
          container.innerHTML = loggedOutHtml;
          const sidebarAuth = document.getElementById("authSidebarState");
          if (sidebarAuth) {
              sidebarAuth.innerHTML = `
              <div style="display:flex; flex-direction:column; gap:8px; width:100%;">
                  <div style="display:flex; align-items:center; gap:8px; justify-content:center; margin-bottom: 4px;">
                      <i class="fas fa-user-clock" style="color:#94a3b8; font-size:14px;"></i>
                      <span style="color: #cbd5e1; font-size: 12px; font-weight: 600; font-style: italic;">Guest Mode</span>
                  </div>
                  <button onclick="if(typeof openLoginModal === 'function') openLoginModal(); else if(typeof showGlobalLogin === 'function') showGlobalLogin(); else window.location.href='index.html';" style="background:linear-gradient(135deg, #10B981, #059669); color:white; border:none; padding: 10px 14px; border-radius: 8px; cursor:pointer; font-weight:bold; transition:all 0.3s; display:flex; align-items:center; justify-content:center; gap:6px; box-shadow: 0 2px 10px rgba(16,185,129,0.4); border:1px solid rgba(255,255,255,0.2);" onmouseover="this.style.transform='scale(1.02)'" onmouseout="this.style.transform='scale(1)'">
                      <i class="fas fa-user-circle fa-lg"></i> Login
                  </button>
              </div>`;
          }
  }
}

function openLoginModal() {
  const modal = document.getElementById("loginModal");
  if (modal) {
    modal.classList.add("open");
    document.getElementById("loginError").style.display = "none";
    document.getElementById("loginUser").value = "";
    document.getElementById("loginPass").value = "";
  }
}

function closeLoginModal() {
  const modal = document.getElementById("loginModal");
  if (modal) modal.classList.remove("open");
}

function handleLoginSubmit(e) {
  e.preventDefault();
  const username = document.getElementById("loginUser").value;
  const password = document.getElementById("loginPass").value;
  const errDiv = document.getElementById("loginError");

  fetch("api/login.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: 'include',
    body: JSON.stringify({ username, password })
  })
    .then(async r => {
      const text = await r.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (err) {
        throw new Error("Server response is not valid JSON. Code: " + r.status + ". Content: " + text.slice(0, 100));
      }
      if (!r.ok) {
        throw new Error(data.message || "Login failed");
      }
      return data;
    })
    .then(data => {
      isAdmin = true;
      updateAuthUI(data);
      closeLoginModal();
      loadWarnings();
    })
    .catch(err => {
      if (errDiv) {
        errDiv.textContent = err.message;
        errDiv.style.display = "block";
      }
    });
}

function handleLogout() {
  fetch("api/logout.php", { credentials: 'include' })
    .then(async r => {
      const text = await r.text();
      try {
        return JSON.parse(text);
      } catch(e) {
        return { message: "Logged out" };
      }
    })
    .then(() => {
      isAdmin = false;
      updateAuthUI({ logged_in: false });
      loadWarnings();
    })
    .catch(err => console.warn("Logout failed:", err));
}

// EDIT WARNING MODAL
function openEditModal(id) {
  if (typeof swfc_isGuest !== 'undefined' && swfc_isGuest) {
    alert("Read-Only View: You must be logged in as an Admin or Operator to edit warnings.");
    return;
  }
  const row = allRecords.find(r => String(r.id) === String(id));
  if (!row) return;

  document.getElementById("editId").value = row.id;
  document.getElementById("editIssueTime").value = formatForDateTimeLocal(row.issue_time);
  document.getElementById("editValidTime").value = formatForDateTimeLocal(row.valid_time);
  document.getElementById("editDistrictsEn").value = row.districts_en || "";
  document.getElementById("editDistrictsHi").value = row.districts_hi || "";
  document.getElementById("editPhenomenaEn").value = row.phenomena_en || "";
  document.getElementById("editPhenomenaHi").value = row.phenomena_hi || "";
  document.getElementById("editWarningLevel").value = (row.warning_level || "yellow").toLowerCase();
  document.getElementById("editWarningTextEn").value = row.warning_text_en || "";
  document.getElementById("editWarningTextHi").value = row.warning_text_hi || "";
  document.getElementById("editBlocksCovered").value = row.blocks_covered || "";
  document.getElementById("editRainIntensity").value = row.rain_intensity || "";
  document.getElementById("editWindSpeed").value = row.wind_speed || "";

  document.getElementById("editError").style.display = "none";
  document.getElementById("editModal").classList.add("open");
}

function closeEditModal() {
  document.getElementById("editModal").classList.remove("open");
}

function formatForDateTimeLocal(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "";
  const pad = num => String(num).padStart(2, '0');
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const min = pad(d.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function handleEditSubmit(e) {
  e.preventDefault();
  if (typeof swfc_isGuest !== 'undefined' && swfc_isGuest) {
    alert("Read-Only View: You must be logged in as an Admin or Operator to save edits.");
    return;
  }
  const errDiv = document.getElementById("editError");

  // Keep original polygon_geojson and extra_data if editing
  const id = document.getElementById("editId").value;
  const originalRow = allRecords.find(r => String(r.id) === String(id));

  const payload = {
    id: id,
    issue_time: document.getElementById("editIssueTime").value,
    valid_time: document.getElementById("editValidTime").value || null,
    districts_en: document.getElementById("editDistrictsEn").value,
    districts_hi: document.getElementById("editDistrictsHi").value,
    phenomena_en: document.getElementById("editPhenomenaEn").value,
    phenomena_hi: document.getElementById("editPhenomenaHi").value,
    warning_level: document.getElementById("editWarningLevel").value,
    warning_text_en: document.getElementById("editWarningTextEn").value,
    warning_text_hi: document.getElementById("editWarningTextHi").value,
    blocks_covered: document.getElementById("editBlocksCovered").value || null,
    rain_intensity: document.getElementById("editRainIntensity").value || null,
    wind_speed: document.getElementById("editWindSpeed").value || null,
    polygon_geojson: originalRow ? originalRow.polygon_geojson : null,
    extra_data: originalRow ? originalRow.extra_data : null
  };

  fetch("api/edit_warning.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: 'include',
    body: JSON.stringify(payload)
  })
    .then(async r => {
      const text = await r.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (err) {
        throw new Error("Server response is not valid JSON. Code: " + r.status + ". Content: " + text.slice(0, 100));
      }
      if (!r.ok) {
        throw new Error(data.message || "Failed to update record.");
      }
      return data;
    })
    .then(data => {
      closeEditModal();
      loadWarnings();
      loadStats();
    })
    .catch(err => {
      console.warn("Edit failed, falling back to LocalStorage simulation:", err);
      if (isLocalHost()) {
        try {
          const localData = JSON.parse(localStorage.getItem("local_warnings") || "[]");
          const idx = localData.findIndex(r => String(r.id) === String(payload.id));
          if (idx !== -1) {
            localData[idx] = {
              ...localData[idx],
              ...payload,
              issue_time: payload.issue_time.replace("T", " "),
              valid_time: payload.valid_time ? payload.valid_time.replace("T", " ") : null
            };
            localStorage.setItem("local_warnings", JSON.stringify(localData));

            // Log local audit log
            try {
              const localLogs = JSON.parse(localStorage.getItem("local_audit_logs") || "[]");
              localLogs.unshift({
                id: localLogs.length + 1,
                admin_user: "admin_local",
                action_type: "UPDATE",
                target_record_id: payload.id,
                details: `Updated warning record (Local). Districts: ${payload.districts_en}, Level: ${payload.warning_level}, Phenomena: ${payload.phenomena_en}`,
                timestamp: new Date().toISOString()
              });
              localStorage.setItem("local_audit_logs", JSON.stringify(localLogs));
            } catch (auditErr) {
              console.error("Failed to write local audit log for edit:", auditErr);
            }

            closeEditModal();
            loadWarnings();
            loadStats();
            return;
          }
        } catch (e) {
          console.error("Local edit failed:", e);
        }
      }
      if (errDiv) {
        errDiv.textContent = err.message;
        errDiv.style.display = "block";
      }
    });
}

function deleteRecord(id) {
  if (typeof swfc_isGuest !== 'undefined' && swfc_isGuest) {
    alert("Read-Only View: You must be logged in as an Admin or Operator to delete warnings.");
    return;
  }
  if (!confirm("Are you sure you want to delete this warning record? This action cannot be undone.")) return;

  fetch("api/delete_warning.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: 'include',
    body: JSON.stringify({ id: id })
  })
    .then(async r => {
      const text = await r.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (err) {
        throw new Error("Server response is not valid JSON. Code: " + r.status + ". Content: " + text.slice(0, 100));
      }
      if (!r.ok) {
        throw new Error(data.message || "Failed to delete record.");
      }
      return data;
    })
    .then(data => {
      loadWarnings();
      loadStats();
    })
    .catch(err => {
      console.warn("Delete failed, falling back to LocalStorage simulation:", err);
      if (isLocalHost()) {
        try {
          let localData = JSON.parse(localStorage.getItem("local_warnings") || "[]");
          const deletedRecord = localData.find(r => String(r.id) === String(id));
          localData = localData.filter(r => String(r.id) !== String(id));
          localStorage.setItem("local_warnings", JSON.stringify(localData));

          // Log local audit log
          try {
            const localLogs = JSON.parse(localStorage.getItem("local_audit_logs") || "[]");
            let details = `Deleted warning record #${id}`;
            if (deletedRecord) {
              details += `. Districts: ${deletedRecord.districts_en}, Level: ${deletedRecord.warning_level}, Phenomena: ${deletedRecord.phenomena_en}`;
            }
            localLogs.unshift({
              id: localLogs.length + 1,
              admin_user: "admin_local",
              action_type: "DELETE",
              target_record_id: id,
              details: details,
              timestamp: new Date().toISOString()
            });
            localStorage.setItem("local_audit_logs", JSON.stringify(localLogs));
          } catch (auditErr) {
            console.error("Failed to write local audit log for delete:", auditErr);
          }

          loadWarnings();
          loadStats();
          return;
        } catch (e) {
          console.error("Local delete failed:", e);
        }
      }
      alert("❌ Error: " + err.message);
    });
}

// Feature 8: Real-Time Auto-Refresh Polling
setInterval(() => {
  const dateFrom   = document.getElementById("dateFrom")?.value || "";
  const dateTo     = document.getElementById("dateTo")?.value   || "";
  const phenomena  = document.getElementById("filterPhenomena")?.value || "";
  const level      = document.getElementById("filterLevel")?.value     || "";
  const districts  = typeof getSelectedDistricts === 'function' ? getSelectedDistricts() : [];
  const q          = document.getElementById("uniSearch")?.value       || "";

  const params = new URLSearchParams();
  if (dateFrom)             params.append("date_from",  dateFrom);
  if (dateTo)               params.append("date_to",    dateTo);
  if (districts.length > 0) params.append("districts", districts.join(","));
  if (phenomena)            params.append("phenomena",  phenomena);
  if (level)                params.append("level",      level);
  if (q)                    params.append("q",          q);
  params.append("limit", "100"); // Prevent Hostinger memory exhaustion
  params.append("exclude_polygon", "1"); // Exclude polygons to prevent massive DOM bloat/crash

  fetch("api/get_warnings.php?" + params.toString())
    .then(r => r.json())
    .then(data => {
      const newCount = data.records ? data.records.length : 0;
      const oldCount = window.currentMapRecords ? window.currentMapRecords.length : 0;
      if (newCount !== oldCount) {
        // Show silent toast notification
        let toast = document.getElementById('wrToast');
        if (!toast) {
          toast = document.createElement('div');
          toast.id = 'wrToast';
          toast.style = 'position:fixed; top:20px; right:20px; background:#2ecc71; color:#fff; padding:10px 20px; border-radius:8px; box-shadow:0 4px 12px rgba(0,0,0,0.2); z-index:9999; font-weight:bold; transition: opacity 0.5s; opacity:0;';
          document.body.appendChild(toast);
        }
        toast.innerHTML = `<i class="fas fa-sync-alt"></i> Auto-Refresh: Data updated (${newCount} warnings now)`;
        toast.style.opacity = '1';
        setTimeout(() => { if (toast) toast.style.opacity = '0'; }, 4000);
        
        // Refresh UI quietly
        allRecords = data.records;
        if (typeof processWarningsAndRender === 'function') {
           processWarningsAndRender(allRecords);
        } else if (typeof renderTable === 'function') {
           renderTable(allRecords);
        }
        
        if (typeof loadStats === 'function') {
          loadStats();
        }
      }
    })
    .catch(err => { /* silent fail */ });
}, 30000); // Check every 30 seconds

// ─────────────────────────────────────────────────────────────────────────────
// FEATURE 6 & 9: VOICE ASSISTANT & GIS KML EXPORTER
// ─────────────────────────────────────────────────────────────────────────────
function readWarningAloud(id, event) {
  event.stopPropagation();
  const row = allRecords.find(r => String(r.id) === String(id));
  if (!row) return;

  const text = currentLanguage === 'hi' 
    ? (row.warning_text_hi || row.warning_text_en || "") 
    : (row.warning_text_en || row.warning_text_hi || "");

  if (!text) {
    alert(currentLanguage === 'hi' ? "बोलने के लिए कोई पाठ नहीं है।" : "No text available to read.");
    return;
  }

  // Cancel any ongoing speech
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = currentLanguage === 'hi' ? 'hi-IN' : 'en-IN';
    
    const voices = window.speechSynthesis.getVoices();
    let selectedVoice = null;
    if (currentLanguage === 'hi') {
      selectedVoice = voices.find(v => v.lang.includes('hi') || v.lang.includes('IN'));
    } else {
      selectedVoice = voices.find(v => v.lang.includes('en-IN') || v.lang.includes('en'));
    }
    if (selectedVoice) utterance.voice = selectedVoice;
    
    window.speechSynthesis.speak(utterance);
  } else {
    alert("Speech Synthesis is not supported in this browser.");
  }
}

function startVoiceSearch() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    alert("Speech recognition is not supported in this browser. Please use Chrome/Edge.");
    return;
  }
  
  const micBtn = document.getElementById("searchMicBtn");
  const icon = micBtn.querySelector("i");
  const input = document.getElementById("uniSearch");
  
  const recognition = new SpeechRecognition();
  recognition.lang = currentLanguage === 'hi' ? 'hi-IN' : 'en-IN';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  
  recognition.onstart = () => {
    icon.className = "fas fa-microphone-alt fa-pulse";
    micBtn.style.color = "#2ecc71";
    input.placeholder = currentLanguage === 'hi' ? "बोलिए..." : "Listening...";
  };
  
  recognition.onend = () => {
    icon.className = "fas fa-microphone";
    micBtn.style.color = "#e74c3c";
    input.placeholder = currentLanguage === 'hi' ? "Universal Search — जिला, घटना, तारीख, ब्लॉक, चेतावनी संदेश..." : "Universal Search — district, phenomena, date, block, warning text...";
  };
  
  recognition.onerror = (e) => {
    console.error("Speech recognition error:", e.error);
  };
  
  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    input.value = transcript;
    onSearchInput(); // trigger search
  };
  
  recognition.start();
}

function exportToKML(id) {
  let row = allRecords.find(r => String(r.id) === String(id));
  if (!row && typeof currentTableData !== 'undefined') {
      row = currentTableData.find(r => String(r.id) === String(id));
  }
  if (!row) {
      console.warn(`Row with ID ${id} not found in allRecords or currentTableData.`);
      alert(`Error: Warning record with ID "${id}" could not be located in browser memory.`);
      return;
  }
  
  if (!row.polygon_geojson || row.polygon_geojson === "null" || String(row.polygon_geojson).trim() === "") {
      showLoading();
      fetch(`api/get_warnings.php?id=${id}`, { credentials: 'include' })
         .then(r => {
            if (!r.ok) {
                throw new Error(`Server returned HTTP status ${r.status} ${r.statusText}`);
            }
            return r.json();
         })
         .then(data => {
            hideLoading();
            if (data && data.message) {
                throw new Error(data.message);
            }
            const fullRow = Array.isArray(data) ? data[0] : (data.records ? data.records[0] : null);
            if (fullRow && fullRow.polygon_geojson && fullRow.polygon_geojson !== "null" && String(fullRow.polygon_geojson).trim() !== "") {
                row.polygon_geojson = fullRow.polygon_geojson;
                exportToKML(id);
            } else {
                row.polygon_geojson = "none";
                alert("This record does not contain polygon geometry (KML export requires a polygon).");
            }
         }).catch(e => {
            console.error("Fetch warning failed for KML:", e);
            hideLoading();
            alert(`⚠️ Database Fetch Failed for KML Export:\n${e.message}`);
         });
      return;
  }

  if (row.polygon_geojson === "none") {
      alert("This record does not contain polygon geometry (KML export requires a polygon).");
      return;
  }
  
  try {
    let geojson = row.polygon_geojson;
    if (typeof geojson === 'string') {
      geojson = JSON.parse(geojson);
    }
    
    let kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Bihar SWFC Warning #${row.id}</name>
    <description>${escHtml((currentLanguage === 'hi' ? row.warning_text_hi : row.warning_text_en) || "Bihar Weather Nowcast Warning")}</description>
    <Style id="warningStyle">
      <LineStyle>
        <color>ff0000ff</color>
        <width>2</width>
      </LineStyle>
      <PolyStyle>
        <color>7f0000ff</color>
      </PolyStyle>
    </Style>
    <Placemark>
      <name>${escHtml(row.phenomena_en || "Warning")}</name>
      <styleUrl>#warningStyle</styleUrl>
`;

    const parseCoordinates = (coords) => {
      return coords.map(c => `${c[0]},${c[1]},0`).join(" ");
    };

    const processGeometry = (geom) => {
      let xml = "";
      if (geom.type === "Polygon") {
        xml += "      <Polygon>\n        <outerBoundaryIs>\n          <LinearRing>\n            <coordinates>\n";
        xml += "              " + parseCoordinates(geom.coordinates[0]) + "\n";
        xml += "            </coordinates>\n          </LinearRing>\n        </outerBoundaryIs>\n      </Polygon>\n";
      } else if (geom.type === "MultiPolygon") {
        xml += "      <MultiGeometry>\n";
        geom.coordinates.forEach(polyCoords => {
          xml += "        <Polygon>\n          <outerBoundaryIs>\n            <LinearRing>\n              <coordinates>\n";
          xml += "                " + parseCoordinates(polyCoords[0]) + "\n";
          xml += "              </coordinates>\n            </LinearRing>\n          </outerBoundaryIs>\n        </Polygon>\n";
        });
        xml += "      </MultiGeometry>\n";
      } else if (geom.type === "GeometryCollection") {
        xml += "      <MultiGeometry>\n";
        geom.geometries.forEach(g => {
          xml += processGeometry(g);
        });
        xml += "      </MultiGeometry>\n";
      }
      return xml;
    };

    let geom = null;
    if (geojson.type === "FeatureCollection") {
      if (geojson.features && geojson.features.length > 0) {
        geom = geojson.features[0].geometry;
      }
    } else if (geojson.type === "Feature") {
      geom = geojson.geometry;
    } else {
      geom = geojson;
    }

    if (geom) {
      kml += processGeometry(geom);
    } else {
      alert("No geometry found in polygon data.");
      return;
    }

    kml += `    </Placemark>
  </Document>
</kml>`;

    const blob = new Blob([kml], { type: "application/vnd.google-earth.kml+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bihar_warning_${row.id}.kml`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    console.error("KML export error:", e);
    alert("KML export failed: " + e.message);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// FEATURE 10: AUDIT LOGS FRONTEND VIEWER
// ─────────────────────────────────────────────────────────────────────────────
let auditLogsActive = false;

function toggleAuditLogsView() {
  const auditSection = document.getElementById("auditLogsSection");
  const warningsSection = document.getElementById("warningsResultsSection");
  const filterPanel = document.querySelector(".filter-panel");
  const chartsRow = document.querySelector(".charts-row");
  const ftoSummary = document.querySelector(".chart-card"); // First chart card is FTO Summary
  const calendarHeatmap = document.querySelector(".chart-card:nth-of-type(2)"); 
  const districtHeatmap = document.getElementById("districtHeatmapCard");
  const anomalyBanner = document.getElementById("anomalyBanner");
  const statCards = document.getElementById("statCards");
  const btn = document.getElementById("btnAuditLogs");

  auditLogsActive = !auditLogsActive;

  if (auditLogsActive) {
    if (auditSection) auditSection.style.display = "block";
    if (warningsSection) warningsSection.style.display = "none";
    if (filterPanel) filterPanel.style.display = "none";
    if (chartsRow) chartsRow.style.display = "none";
    if (ftoSummary) ftoSummary.style.display = "none";
    if (calendarHeatmap) calendarHeatmap.style.display = "none";
    if (districtHeatmap) districtHeatmap.style.display = "none";
    if (anomalyBanner) anomalyBanner.style.display = "none";
    if (statCards) statCards.style.display = "none";

    if (btn) btn.classList.add("active");
    loadAuditLogs();
  } else {
    if (auditSection) auditSection.style.display = "none";
    if (warningsSection) warningsSection.style.display = "block";
    if (filterPanel) filterPanel.style.display = "block";
    if (chartsRow) chartsRow.style.display = "grid";
    if (ftoSummary) ftoSummary.style.display = "block";
    if (calendarHeatmap) calendarHeatmap.style.display = "block";
    
    const wrHeatmapBtn = document.getElementById("wrHeatmapToggleBtn");
    if (districtHeatmap && wrHeatmapBtn && wrHeatmapBtn.classList.contains("active")) {
      districtHeatmap.style.display = "block";
    }
    if (anomalyBanner) anomalyBanner.style.display = "flex";
    if (statCards) statCards.style.display = "grid";

    if (btn) btn.classList.remove("active");
  }
}

function closeAuditLogsView() {
  if (auditLogsActive) {
    toggleAuditLogsView();
  }
}

function loadAuditLogs() {
  const tbody = document.getElementById("auditLogsTableBody");
  if (!tbody) return;
  tbody.innerHTML = `<tr><td colspan="6" class="no-data"><i class="fas fa-spinner fa-spin"></i> Loading audit logs...</td></tr>`;

  const handleLocalAuditLogs = () => {
    try {
      const localLogs = JSON.parse(localStorage.getItem("local_audit_logs") || "[]");
      renderAuditLogs(localLogs);
    } catch (e) {
      tbody.innerHTML = `<tr><td colspan="6" class="no-data" style="color:var(--red);"><i class="fas fa-exclamation-triangle"></i> Local logs read failed.</td></tr>`;
    }
  };

  fetch("api/get_audit_logs.php", { credentials: 'include' })
    .then(async r => {
      const text = await r.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (parseErr) {
        throw new Error("Invalid server response: " + text.slice(0, 100));
      }
      if (!r.ok) {
        throw new Error(data.message || "Failed to load audit logs");
      }
      return data;
    })
    .then(logs => {
      renderAuditLogs(logs);
    })
    .catch(err => {
      console.warn("Audit logs fetch failed, checking LocalStorage simulation:", err);
      if (isLocalHost()) {
        handleLocalAuditLogs();
      } else {
        tbody.innerHTML = `<tr><td colspan="6" class="no-data" style="color:var(--red);"><i class="fas fa-exclamation-triangle"></i> Fetch failed: ${escHtml(err.message)}</td></tr>`;
      }
    });
}

function renderAuditLogs(logs) {
  const tbody = document.getElementById("auditLogsTableBody");
  if (!tbody) return;

  if (!logs || logs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="no-data"><i class="fas fa-info-circle"></i> No audit logs found.</td></tr>`;
    return;
  }

  tbody.innerHTML = "";
  logs.forEach(log => {
    const tr = document.createElement("tr");
    const actionLvl = String(log.action_type || "").toUpperCase();
    let badgeClass = "badge-green";
    if (actionLvl === "DELETE") badgeClass = "badge-red";
    else if (actionLvl === "UPDATE") badgeClass = "badge-orange";
    else if (actionLvl === "CREATE") badgeClass = "badge-yellow";

    tr.innerHTML = `
      <td>${log.id}</td>
      <td style="font-weight: 600;">${escHtml(log.admin_user || "system")}</td>
      <td><span class="badge-level ${badgeClass}">${actionLvl}</span></td>
      <td>${log.target_record_id || "—"}</td>
      <td style="max-width: 400px; word-break: break-all;">${escHtml(log.details || "")}</td>
      <td>${formatDate(log.timestamp)}</td>
    `;
    tbody.appendChild(tr);
  });
}


function copyTextToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => {
    alert('Copied: ' + text);
  }).catch(err => {
    console.error('Failed to copy: ', err);
    alert('Failed to copy text.');
  });
}

function downloadPolygonJSON(id) {
  let row = allRecords.find(r => String(r.id) === String(id));
  if (!row && typeof currentTableData !== 'undefined') {
      row = currentTableData.find(r => String(r.id) === String(id));
  }
  if (!row) {
      console.warn(`Row with ID ${id} not found in allRecords or currentTableData.`);
      alert(`Error: Warning record with ID "${id}" could not be located in browser memory.`);
      return;
  }

  if (!row.polygon_geojson || row.polygon_geojson === "null" || String(row.polygon_geojson).trim() === "") {
      showLoading();
      fetch(`api/get_warnings.php?id=${id}`, { credentials: 'include' })
         .then(r => {
            if (!r.ok) {
                throw new Error(`Server returned HTTP status ${r.status} ${r.statusText}`);
            }
            return r.json();
         })
         .then(data => {
            hideLoading();
            if (data && data.message) {
                throw new Error(data.message);
            }
            const fullRow = Array.isArray(data) ? data[0] : (data.records ? data.records[0] : null);
            if (fullRow && fullRow.polygon_geojson && fullRow.polygon_geojson !== "null" && String(fullRow.polygon_geojson).trim() !== "") {
                row.polygon_geojson = fullRow.polygon_geojson;
                downloadPolygonJSON(id);
            } else {
                row.polygon_geojson = "none";
                alert("No polygon data found for this record.");
            }
         }).catch(e => {
            console.error("Fetch warning failed for JSON:", e);
            hideLoading();
            alert(`⚠️ Database Fetch Failed for JSON Download:\n${e.message}`);
         });
      return;
  }

  if (row.polygon_geojson === "none" || !row.polygon_geojson) {
    alert("No polygon data found for this record.");
    return;
  }
  let geojson = row.polygon_geojson;
  try {
    if (typeof geojson === 'string') geojson = JSON.parse(geojson);
    // Add properties
    if (geojson.type === 'FeatureCollection') {
      geojson.features.forEach(f => {
        f.properties = { ...f.properties, sn: row.id, level: row.warning_level, issue: row.issue_time, valid: row.valid_time, districts: row.districts_en, phenomena: row.phenomena_en };
      });
    } else if (geojson.type === 'Feature') {
      geojson.properties = { ...geojson.properties, sn: row.id, level: row.warning_level, issue: row.issue_time, valid: row.valid_time, districts: row.districts_en, phenomena: row.phenomena_en };
    } else {
      geojson = {
        type: 'Feature',
        geometry: geojson,
        properties: { sn: row.id, level: row.warning_level, issue: row.issue_time, valid: row.valid_time, districts: row.districts_en, phenomena: row.phenomena_en }
      };
    }
  } catch(e) {
    console.error('Error parsing polygon', e);
  }
  
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(geojson, null, 2));
  const el = document.createElement('a');
  el.setAttribute('href', dataStr);
  el.setAttribute('download', 'polygon_' + id + '.json');
  document.body.appendChild(el);
  el.click();
  el.remove();
}

// Helper to render Blocks Covered string as an HTML Table
function renderBlocksTableHtml(blocksStr, lang) {
  if (!blocksStr || blocksStr === "[]" || blocksStr === "null") return "—";
  try {
    let html = `
    <table style="width: 100%; border-collapse: collapse; margin-top: 5px; text-align: left; font-size: 11px; border: 1px solid #dee2e6;">
      <thead style="background: #f8fafc;">
        <tr>
          <th style="padding: 6px; border: 1px solid #dee2e6;">#</th>
          <th style="padding: 6px; border: 1px solid #dee2e6;">${lang === 'hi' ? 'जिला' : 'District'}</th>
          <th style="padding: 6px; border: 1px solid #dee2e6;">${lang === 'hi' ? 'चयनित प्रखंड' : 'Selected Blocks'}</th>
          <th style="padding: 6px; border: 1px solid #dee2e6; text-align:center;">${lang === 'hi' ? 'कुल' : 'Total'}</th>
        </tr>
      </thead>
      <tbody>
    `;

    let districtsMap = {};
    let parsed = null;
    try { parsed = JSON.parse(blocksStr); } catch(e) {}
    
    if (Array.isArray(parsed)) {
      parsed.forEach(item => {
        if (typeof item === 'string') {
          let parts = item.split(':');
          if (parts.length > 1) {
            districtsMap[parts[0].trim()] = parts.slice(1).join(':').trim();
          } else {
            districtsMap[item] = "";
          }
        } else if (item && item.district && item.blocks) {
             districtsMap[item.district] = Array.isArray(item.blocks) ? item.blocks.join(', ') : item.blocks;
        }
      });
    } else {
       let lines = blocksStr.split(/\||;|\n/);
       lines.forEach(line => {
          let parts = line.split(':');
          if (parts.length > 1) {
             districtsMap[parts[0].trim()] = parts.slice(1).join(':').trim();
          }
       });
    }

    if (Object.keys(districtsMap).length === 0) {
      return `<div style="padding: 8px; background: #f8f9fa; border: 1px solid #dee2e6;">${blocksStr}</div>`;
    }

    let srNo = 1;
    for (let dist in districtsMap) {
      let blocksText = districtsMap[dist];
      let blocksArray = blocksText.split(',').filter(b => b.trim() !== "");
      let count = blocksArray.length;
      html += `
        <tr style="background: ${srNo % 2 === 0 ? "#f8f9fa" : "#ffffff"};">
          <td style="padding: 6px; border: 1px solid #dee2e6; text-align: center;">${srNo}</td>
          <td style="padding: 6px; border: 1px solid #dee2e6; font-weight: bold; color: #2c3e50;">${escHtml(dist)}</td>
          <td style="padding: 6px; border: 1px solid #dee2e6; line-height: 1.4; max-width: 200px; white-space: normal;">${escHtml(blocksText)}</td>
          <td style="padding: 6px; border: 1px solid #dee2e6; text-align: center; font-weight: bold; color: #d32f2f;">${count}</td>
        </tr>
      `;
      srNo++;
    }
    html += `</tbody></table>`;
    return html;
  } catch(e) {
    return `<div style="padding: 8px; background: #f8f9fa; border: 1px solid #dee2e6;">${blocksStr}</div>`;
  }
}



// Auto-refresh when another tab updates local_warnings
window.addEventListener("storage", (e) => {
  if (e.key === "local_warnings") {
    // If we're on the records page, simply reload the page for a clean state sync, or re-trigger fetch
    // A soft reload is safer to ensure all charts re-evaluate
    window.location.reload();
  }
});
