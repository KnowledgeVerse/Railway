// Load footer
window.isWRIMDStandard = false;
window.isWRGMTStandard = false;

window.wrToggleIMD = function(checked) {
  window.isWRIMDStandard = checked;
  if(typeof processWarningsAndRender === 'function' && typeof allRecords !== 'undefined') {
    processWarningsAndRender(allRecords);
  }
};

window.wrToggleGMT = function(checked) {
  window.isWRGMTStandard = checked;
  if(typeof processWarningsAndRender === 'function' && typeof allRecords !== 'undefined') {
    processWarningsAndRender(allRecords);
  }
};

function getEffectiveDate(issue_time) {
    if (!issue_time) return "";
    const dt = new Date(issue_time);
    if (isNaN(dt)) return issue_time.split(" ")[0];
    
    if (window.isWRIMDStandard) {
        let effective = new Date(dt);
        const hours = effective.getHours();
        const minutes = effective.getMinutes();
        if (hours < 8 || (hours === 8 && minutes < 30)) {
            effective.setDate(effective.getDate() - 1);
        }
        return effective.toISOString().split("T")[0];
    } else {
        return issue_time.split(" ")[0];
    }
}

fetch("footer.html")
  .then((r) => r.text())
  .then((d) => {
    const c = document.getElementById("footer-container");
    if (c) {
      c.innerHTML = d;
      try {
        var k = 'swfc_lightning_visitors';
        var cnt = localStorage.getItem(k) || 14984;
        cnt = parseInt(cnt, 10) + 1;
        localStorage.setItem(k, cnt);
        c.querySelectorAll('#visitorCount').forEach(function(el){ el.textContent = Number(cnt).toLocaleString('en-IN'); });
      } catch(e){}
      var b = c.querySelector('#backToTop');
      if (b) b.addEventListener('click', function(){ window.scrollTo({top:0, behavior:'smooth'}); });
    }
  })
  .catch(() => {});

// Close multi-select dropdown when clicking outside
document.addEventListener("click", function (e) {
  const wrap = document.getElementById("distMultiWrap");
  if (wrap && !wrap.contains(e.target)) {
    document.getElementById("distMultiDrop").classList.remove("open");
  }
});

// ─── WIDE VIEW TOGGLE ───
function toggleWideView() {
  const main = document.querySelector(".wr-main");
  const btn = document.getElementById("wrWideViewBtn");
  if (!main || !btn) return;

  const isWide = main.classList.toggle("wide-layout");
  if (isWide) {
    btn.classList.add("active");
    btn.innerHTML =
      '<i class="fas fa-compress-alt" id="wrWideViewIcon"></i>';
    localStorage.setItem("wrWideView", "1");
  } else {
    btn.classList.remove("active");
    btn.innerHTML =
      '<i class="fas fa-expand-alt" id="wrWideViewIcon"></i>';
    localStorage.setItem("wrWideView", "0");
  }

  // Invalidate Leaflet map size so it adjusts to full width correctly
  setTimeout(() => {
    if (
      typeof distHeatmapLeaflet !== "undefined" &&
      distHeatmapLeaflet &&
      typeof distHeatmapLeaflet.invalidateSize === "function"
    ) {
      distHeatmapLeaflet.invalidateSize();
      distHeatmapLeaflet.eachLayer((layer) => {
        if (layer instanceof L.GeoJSON) {
          try {
            distHeatmapLeaflet.fitBounds(layer.getBounds(), {
              padding: [10, 10],
            });
          } catch (e) {}
        }
      });
    }
  }, 320);
}

// Restore preference on load
document.addEventListener("DOMContentLoaded", function () {
  if (localStorage.getItem("wrWideView") === "1") {
    const main = document.querySelector(".wr-main");
    const btn = document.getElementById("wrWideViewBtn");
    if (main) main.classList.add("wide-layout");
    if (btn) {
      btn.classList.add("active");
      btn.innerHTML =
        '<i class="fas fa-compress-alt" id="wrWideViewIcon"></i>';
    }
  }
  // Init new features after page loads
  setTimeout(() => {
    buildCalendarHeatmap();
    initMiniHeatmap();
    // initDistrictHeatmapMap is initialized on toggle (hidden by default).
  }, 1200);
});

// ─── HEATMAP VIEW TOGGLE ───
function toggleHeatmapView() {
  const card = document.getElementById("districtHeatmapCard");
  const btn = document.getElementById("wrHeatmapToggleBtn");
  if (!card) return;

  const isHidden = card.style.display === "none" || card.style.display === "";

  if (isHidden) {
    card.style.display = "block";
    if (btn) {
      btn.classList.add("active");
      btn.innerHTML = '<i class="fas fa-map-marked-alt"></i> Hide Heatmap';
    }
    card.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => {
      if (typeof distHeatmapLeaflet !== "undefined" && distHeatmapLeaflet) {
        distHeatmapLeaflet.invalidateSize();
        distHeatmapLeaflet.eachLayer((layer) => {
          if (layer instanceof L.GeoJSON) {
            try {
              distHeatmapLeaflet.fitBounds(layer.getBounds(), {
                padding: [10, 10],
              });
            } catch (e) {}
          }
        });
      } else {
        if (typeof initDistrictHeatmapMap === "function") {
          initDistrictHeatmapMap();
        }
      }
    }, 150);
  } else {
    card.style.display = "none";
    if (btn) {
      btn.classList.remove("active");
      btn.innerHTML = '<i class="fas fa-map-marked-alt"></i> District Heatmap';
    }
  }
}

// ─── MINI HEATMAP DISTRICT / BLOCK MODE TOGGLE ───
let _miniHeatmapMode = "district";
window.switchMiniHeatmapMode = function (mode) {
  _miniHeatmapMode = mode;
  const distBtn = document.getElementById("btnMiniModeDist");
  const blockBtn = document.getElementById("btnMiniModeBlock");
  const titleEl = document.getElementById("miniHeatmapTitle");
  if (distBtn) distBtn.classList.toggle("active", mode === "district");
  if (blockBtn) blockBtn.classList.toggle("active", mode === "block");
  if (titleEl)
    titleEl.textContent =
      mode === "block" ? "Block Heatmap" : "District Heatmap";
  if (
    typeof currentDistMap !== "undefined" &&
    currentDistMap &&
    Object.keys(currentDistMap).length > 0
  ) {
    if (typeof loadDistrictHeatmapGeoJSON === "function") {
      loadDistrictHeatmapGeoJSON(currentDistMap);
    }
    if (typeof renderHeatmapLegend === "function") {
      renderHeatmapLegend(currentDistMap);
    }
  }
};

// ═══════════════ #16 TEXT HIGHLIGHT SEARCH ═══════════════
// Override onSearchInput to add highlight
let _origSearchTimer = null;
function onSearchInput() {
  clearTimeout(_origSearchTimer);
  _origSearchTimer = setTimeout(() => {
    const q = (document.getElementById("uniSearch")?.value || "")
      .toLowerCase()
      .trim();
    if (!q) {
      processWarningsAndRender(allRecords);
      return;
    }
    const words = q.split(/\s+/).filter(Boolean);
    const filtered = allRecords.filter((r) => {
      const formattedIssue = typeof formatDate === "function" ? formatDate(r.issue_time) : r.issue_time;
      const formattedValid = typeof formatDate === "function" ? formatDate(r.valid_time) : r.valid_time;
      const fields = [
        r.districts_en,
        r.districts_hi,
        r.phenomena_en,
        r.phenomena_hi,
        r.warning_text_en,
        r.warning_text_hi,
        r.warning_level,
        r.blocks_covered,
        r.issue_time,
        r.valid_time,
        formattedIssue,
        formattedValid
      ].filter(Boolean).map((f) => String(f).toLowerCase());
      
      return words.every((word) => fields.some((f) => f.includes(word)));
    });
    processWarningsAndRender(filtered);
    // Apply highlights
    setTimeout(() => highlightSearchTerms(q), 100);
  }, 250);
}

function highlightSearchTerms(query) {
  if (!query) return;
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return;
  
  const colors = ["#ffeaa7", "#81ecec", "#fab1a0", "#55efc4", "#74b9ff", "#a29bfe", "#fdcb6e"];
  
  const tbody = document.getElementById("warningsTableBody");
  if (!tbody) return;
  const cells = tbody.querySelectorAll("td");
  cells.forEach((cell) => {
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT, {
      acceptNode: function(node) {
        let parent = node.parentNode;
        while (parent && parent !== cell) {
          if (['BUTTON', 'INPUT', 'CANVAS', 'SCRIPT', 'STYLE', 'MARK'].includes(parent.tagName)) {
            return NodeFilter.FILTER_REJECT;
          }
          parent = parent.parentNode;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    
    const nodes = [];
    let node;
    while ((node = walker.nextNode())) {
      nodes.push(node);
    }
    
    nodes.forEach((textNode) => {
      let nodeText = textNode.nodeValue;
      let lowerText = nodeText.toLowerCase();
      
      // Find the first occurrence among all words
      let firstMatch = null;
      let firstMatchWord = null;
      let firstMatchWordIdx = -1;
      let firstMatchIdx = -1;
      
      words.forEach((word, idx) => {
        const mIdx = lowerText.indexOf(word);
        if (mIdx !== -1 && (firstMatchIdx === -1 || mIdx < firstMatchIdx)) {
          firstMatchIdx = mIdx;
          firstMatchWord = word;
          firstMatchWordIdx = idx;
        }
      });
      
      if (firstMatchIdx === -1) return; // No matches in this text node
      
      const fragment = document.createDocumentFragment();
      let lastIdx = 0;
      
      // We process the text node by iteratively finding the earliest match of ANY word
      while (true) {
        let bestMatchIdx = -1;
        let bestWord = null;
        let bestWordIdx = -1;
        
        words.forEach((word, idx) => {
          const mIdx = lowerText.indexOf(word, lastIdx);
          if (mIdx !== -1 && (bestMatchIdx === -1 || mIdx < bestMatchIdx)) {
            bestMatchIdx = mIdx;
            bestWord = word;
            bestWordIdx = idx;
          }
        });
        
        if (bestMatchIdx === -1) break;
        
        // Append text before match
        fragment.appendChild(document.createTextNode(nodeText.slice(lastIdx, bestMatchIdx)));
        // Append highlighted match
        const mark = document.createElement("mark");
        const color = colors[bestWordIdx % colors.length];
        mark.style.cssText = `background:${color};color:#000;border-radius:3px;padding:2px 4px;box-shadow:0 1px 3px rgba(0,0,0,0.1);font-weight:bold;`;
        mark.textContent = nodeText.slice(bestMatchIdx, bestMatchIdx + bestWord.length);
        fragment.appendChild(mark);
        
        lastIdx = bestMatchIdx + bestWord.length;
      }
      
      // Remaining text
      fragment.appendChild(document.createTextNode(nodeText.slice(lastIdx)));
      textNode.parentNode.replaceChild(fragment, textNode);
    });
  });
}

// Pagination variables and functions are handled in js/warningRecords.js

// Hook into updateSelectedCount to show bulk delete button safely
(function() {
  const _prevUpdateSelectedCount = (typeof window.updateSelectedCount === 'function') 
    ? window.updateSelectedCount 
    : (typeof updateSelectedCount === 'function' ? updateSelectedCount : null);

  window.updateSelectedCount = function() {
    if (_prevUpdateSelectedCount && _prevUpdateSelectedCount !== window.updateSelectedCount) {
      try { _prevUpdateSelectedCount(); } catch(e) {}
    } else {
      const textEl = document.getElementById("exportSelectionText");
      if (textEl && typeof selectedRowIds !== 'undefined') {
        textEl.textContent = selectedRowIds.size + " record(s) selected for export.";
      }
    }
    const btn = document.getElementById("bulkDeleteBtn");
    const countEl = document.getElementById("bulkDeleteCount");
    if (typeof selectedRowIds !== 'undefined') {
      if (btn) btn.style.display = selectedRowIds.size > 0 ? "inline-flex" : "none";
      if (countEl) countEl.textContent = selectedRowIds.size;
    }
  };
})();

// ═══════════════ #18 BULK DELETE ═══════════════
function bulkDelete() {
  if (typeof swfc_isGuest !== 'undefined' && swfc_isGuest) {
    alert("Read-Only View: You must be logged in as an Admin or Operator to delete warnings.");
    return;
  }
  if (selectedRowIds.size === 0) {
    alert("Koi record select nahi hai.");
    return;
  }
  if (
    !confirm(
      `⚠️ क्या आप ${selectedRowIds.size} records delete करना चाहते हैं?\nThis action CANNOT be undone!`,
    )
  )
    return;
  const ids = Array.from(selectedRowIds);
  showLoading();
  // Delete one by one using existing delete API
  const promises = ids.map((id) =>
    fetch(`api/delete_warning.php?id=${id}`, {
      method: "DELETE",
      credentials: "include",
    }).then((r) => r.json()),
  );
  Promise.allSettled(promises).then((results) => {
    const success = results.filter((r) => r.status === "fulfilled").length;
    hideLoading();
    selectedRowIds.clear();
    alert(`✅ ${success} / ${ids.length} records deleted.`);
    loadWarnings();
    loadStats();
  });
}

// ═══════════════ #20 QUICK DUPLICATE ═══════════════
function duplicateRecord(id) {
  if (typeof swfc_isGuest !== 'undefined' && swfc_isGuest) {
    alert("Read-Only View: You must be logged in as an Admin or Operator to duplicate warnings.");
    return;
  }
  const row = allRecords.find((r) => String(r.id) === String(id));
  if (!row) return;
  if (
    !confirm(
      `Duplicate this warning?\n📍 ${row.districts_en}\n⚠️ ${(row.warning_level || "").toUpperCase()}`,
    )
  )
    return;
  const payload = {
    issue_time: new Date().toISOString().slice(0, 16).replace("T", " "),
    valid_time: row.valid_time,
    warning_level: row.warning_level,
    districts_en: row.districts_en,
    districts_hi: row.districts_hi,
    phenomena_en: row.phenomena_en,
    phenomena_hi: row.phenomena_hi,
    warning_text_en: row.warning_text_en,
    warning_text_hi: row.warning_text_hi,
    blocks_covered: row.blocks_covered,
    wind_speed: row.wind_speed,
    rain_intensity: row.rain_intensity,
  };
  fetch("api/save_warning.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  })
    .then((r) => r.json())
    .then((data) => {
      if (data.success || data.id) {
        alert("✅ Warning duplicated successfully!");
        loadWarnings();
        loadStats();
      } else {
        alert("Error: " + (data.message || "Unknown error"));
      }
    })
    .catch((e) => alert("Duplicate failed: " + e.message));
}

// ═══════════════ #13 CALENDAR HEATMAP ═══════════════
const ALL_38_BIHAR_DISTRICTS_LIST = [
  { id: "ARARIA", name: "Araria (अररिया)" },
  { id: "ARWAL", name: "Arwal (अरवल)" },
  { id: "AURANGABAD", name: "Aurangabad (औरंगाबाद)" },
  { id: "BANKA", name: "Banka (बांका)" },
  { id: "BEGUSARAI", name: "Begusarai (बेगूसराय)" },
  { id: "BHABUA", name: "Bhabua / Kaimur (भभुआ / कैमूर)" },
  { id: "BHAGALPUR", name: "Bhagalpur (भागलपुर)" },
  { id: "BHOJPUR", name: "Bhojpur / Ara (भोजपुर / आरा)" },
  { id: "BUXAR", name: "Buxar (बक्सर)" },
  { id: "DARBHANGA", name: "Darbhanga (दरभंगा)" },
  { id: "EAST CHAMPARAN", name: "East Champaran / Motihari (पूर्वी चंपारण)" },
  { id: "GAYA", name: "Gaya (गया)" },
  { id: "GOPALGANJ", name: "Gopalganj (गोपालगंज)" },
  { id: "JAHANABAD", name: "Jahanabad (जहानाबाद)" },
  { id: "JAMUI", name: "Jamui (जमुई)" },
  { id: "KATIHAR", name: "Katihar (कटिहार)" },
  { id: "KHAGARIA", name: "Khagaria (खगड़िया)" },
  { id: "KISHANGANJ", name: "Kishanganj (किशनगंज)" },
  { id: "LAKHISARAI", name: "Lakhisarai (लखीसराय)" },
  { id: "MADHEPURA", name: "Madhepura (मधेपुरा)" },
  { id: "MADHUBANI", name: "Madhubani (मधुबनी)" },
  { id: "MONGHYR", name: "Munger / Monghyr (मुंगेर)" },
  { id: "MUZAFFARPUR", name: "Muzaffarpur (मुजफ्फरपुर)" },
  { id: "NALANDA", name: "Nalanda (नालंदा)" },
  { id: "NAWADA", name: "Nawada (नवादा)" },
  { id: "PATNA", name: "Patna (पटना)" },
  { id: "PURNEA", name: "Purnea (पूर्णिया)" },
  { id: "ROHTAS", name: "Rohtas / Sasaram (रोहतास)" },
  { id: "SAHARSA", name: "Saharsa (सहरसा)" },
  { id: "SAMASTIPUR", name: "Samastipur (समस्तीपुर)" },
  { id: "SARAN", name: "Saran / Chhapra (सारण / छपरा)" },
  { id: "SHEIKHPURA", name: "Sheikhpura (शेखपुरा)" },
  { id: "SHEOHAR", name: "Sheohar (शिवहर)" },
  { id: "SITAMARHI", name: "Sitamarhi (सीतामढ़ी)" },
  { id: "SIWAN", name: "Siwan (सीवान)" },
  { id: "SUPAUL", name: "Supaul (सुपौल)" },
  { id: "VAISHALI", name: "Vaishali / Hajipur (वैशाली)" },
  { id: "WEST CHAMPARAN", name: "West Champaran / Bettiah (पश्चिम चंपारण)" }
];

window._calHeatmapDayPlayerEnabled = true;
window._calHeatmapRangeMode = false;
window._calHeatmapRangeStart = null;
window._calHeatmapRangeEnd = null;
window._calHeatmapSelectedDistrict = "";
window._calHeatmapSmartFilters = null;

function initHeatmapDistrictOptions() {
  const sel = document.getElementById("calHeatmapDistrictSelect");
  if (!sel || sel.options.length > 1) return;
  ALL_38_BIHAR_DISTRICTS_LIST.forEach(d => {
    const opt = document.createElement("option");
    opt.value = d.id;
    opt.textContent = `${d.id} - ${d.name}`;
    sel.appendChild(opt);
  });
}

function buildCalendarHeatmap() {
  initHeatmapDistrictOptions();

  const processRecords = (records) => {
    window._calHeatmapAllRecords = records;
    const dayCount = {};
    records.forEach((r) => {
      if (!r.issue_time) return;
      const day = r.issue_time.slice(0, 10);
      dayCount[day] = (dayCount[day] || 0) + 1;
    });
    renderCalendarHeatmap(dayCount);
  };

  fetch("api/get_warnings.php?limit=2000&exclude_polygon=1", { credentials: "include" })
    .then((r) => {
      if (!r.ok) throw new Error("Fetch failed");
      return r.json();
    })
    .then((data) => {
      let records = Array.isArray(data) ? data : data.records || [];
      try {
        const localData = JSON.parse(localStorage.getItem("local_warnings") || "[]");
        const apiIds = new Set(records.map(r => String(r.id)));
        const uniqueLocal = localData.filter(r => !apiIds.has(String(r.id)));
        records = [...uniqueLocal, ...records];
      } catch (e) {
        console.error("Local calendar merge failed", e);
      }
      processRecords(records);
    })
    .catch((err) => {
      console.warn(
        "Calendar heatmap fetch failed, loading from LocalStorage simulation:",
        err,
      );
      try {
        const localData = JSON.parse(
          localStorage.getItem("local_warnings") || "[]",
        );
        processRecords(localData);
      } catch (e) {
        console.error("Local calendar heatmap build failed:", e);
      }
    });
}

let currentHeatmapDayCount = null;
let currentHeatmapOffset = 0;

function changeHeatmapOffset(delta) {
  currentHeatmapOffset += delta;
  if (currentHeatmapOffset < 0) currentHeatmapOffset = 0;
  
  const nextBtn = document.getElementById("nextHeatmapBtn");
  if (nextBtn) {
    if (currentHeatmapOffset === 0) {
      nextBtn.disabled = true;
    } else {
      nextBtn.disabled = false;
    }
  }

  if (currentHeatmapDayCount) {
    renderCalendarHeatmap(currentHeatmapDayCount);
  }
}

function toggleHeatmapDateDisplay() {
  if (currentHeatmapDayCount) {
    renderCalendarHeatmap(currentHeatmapDayCount);
  }
}

// ── Day Player Toggle (Default Checked) ──
function toggleHeatmapDayPlayerOption(isChecked) {
  window._calHeatmapDayPlayerEnabled = isChecked;
  const lbl = document.getElementById("lblHeatmapDayPlayerToggle");
  const txt = document.getElementById("txtHeatmapDayPlayerToggle");
  if (isChecked) {
    if (lbl) {
      lbl.style.background = "#ede9fe";
      lbl.style.color = "#5b21b6";
      lbl.style.borderColor = "#ddd6fe";
    }
    if (txt) txt.innerHTML = `<i class="fas fa-play-circle"></i> Day Player Popup`;
  } else {
    if (lbl) {
      lbl.style.background = "#f1f5f9";
      lbl.style.color = "#475569";
      lbl.style.borderColor = "#cbd5e1";
    }
    if (txt) txt.innerHTML = `<i class="fas fa-table"></i> Warning Records Table Mode`;

    // When unchecked, if a district is already chosen, immediately sync and show records below
    const selDist = document.getElementById("calHeatmapDistrictSelect")?.value || "";
    if (selDist) {
      syncHeatmapDistrictToMainFilter(selDist);
      if (typeof loadWarnings === "function") loadWarnings();
      const resultsSection = document.getElementById("warningsResultsSection") || document.getElementById("warningsTableBody");
      if (resultsSection) {
        resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }
}

// ── Date Range Mode Toggle ──
function toggleHeatmapRangeMode(isChecked) {
  window._calHeatmapRangeMode = isChecked;
  const panel = document.getElementById("heatmapRangeControls");
  const lbl = document.getElementById("lblHeatmapRangeToggle");
  if (panel) panel.style.display = isChecked ? "flex" : "none";
  if (lbl) {
    if (isChecked) {
      lbl.style.background = "#fef3c7";
      lbl.style.color = "#92400e";
      lbl.style.borderColor = "#f59e0b";
    } else {
      lbl.style.background = "#f8fafc";
      lbl.style.color = "#64748b";
      lbl.style.borderColor = "#cbd5e1";
    }
  }
  if (!isChecked) {
    clearHeatmapDateRange(true);
  } else {
    updateHeatmapRangeUI();
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── GUIDED SMART QUERY BUILDER INTEGRATION FOR WARNING CALENDAR HEATMAP ──
// ══════════════════════════════════════════════════════════════════════════════

function openHeatmapSmartQueryBuilder() {
  if (typeof window.openKAMALQueryWizard !== 'function') {
    alert("Guided Smart Query Builder load ho raha hai, kripya 1 second baad punah koshish karein.");
    return;
  }

  const currentDist = window._calHeatmapSmartFilters?.districts ||
    (window._calHeatmapSelectedDistrict ? [window._calHeatmapSelectedDistrict] : []);
  const currentColors = window._calHeatmapSmartFilters?.colors || [];
  const currentPhenom = window._calHeatmapSmartFilters?.phenom || [];

  window.openKAMALQueryWizard({
    source: 'calendarHeatmap',
    initialDistricts: currentDist,
    initialColors: currentColors,
    initialPhenom: currentPhenom,
    onApply: function(res) {
      applyHeatmapSmartFilters(res);
    }
  });
}

function applyHeatmapSmartFilters(res) {
  const districts = res.districts || [];
  const colors = res.colors || [];
  const phenom = res.phenom || [];

  window._calHeatmapSmartFilters = { districts, colors, phenom };
  window._calHeatmapSelectedDistrict = districts.length === 1 ? districts[0] : "";

  // 1. Rebuild Heatmap counts
  rebuildHeatmapCountsWithFilters(districts, colors, phenom);

  // 2. Update Heatmap Toolbar UI
  const btnText = document.getElementById("calHeatmapSmartWizardBtnText");
  const badge = document.getElementById("calHeatmapActiveFilterBadge");
  const badgeText = document.getElementById("calHeatmapActiveFilterText");
  const distSelect = document.getElementById("calHeatmapDistrictSelect");

  if (distSelect) {
    if (districts.length === 1) {
      distSelect.value = districts[0].toUpperCase();
    } else {
      distSelect.value = "";
    }
  }

  const parts = [];
  if (districts.length > 0) {
    parts.push(`📍 ${districts.length > 2 ? districts.length + ' Districts' : districts.join(', ')}`);
  }
  if (colors.length > 0) {
    const cMap = { red: '🔴 Red', orange: '🟠 Orange', yellow: '🟡 Yellow', green: '🟢 Green' };
    parts.push(colors.map(c => cMap[c] || c).join('/'));
  }
  if (phenom.length > 0) {
    parts.push(`⚡ ${phenom.length > 2 ? phenom.length + ' Phenomena' : phenom.join(', ')}`);
  }

  if (parts.length > 0) {
    if (btnText) btnText.innerHTML = `Guided Query Active (${districts.length + colors.length + phenom.length}) 🎯`;
    if (badge && badgeText) {
      badgeText.innerHTML = parts.join(' • ');
      badge.style.display = 'inline-flex';
    }
  } else {
    if (btnText) btnText.innerHTML = `Guided Smart Query Builder 🎯`;
    if (badge) badge.style.display = 'none';
  }

  // 3. Sync to main Warning Records filter panel
  syncSmartFiltersToMainPanel(districts, colors, phenom);

  // 4. If Day Player is unchecked, immediately load records and scroll to table
  const isDayPlayer = !!document.getElementById("toggleHeatmapDayPlayer")?.checked;
  if (!isDayPlayer) {
    if (typeof loadWarnings === "function") {
      loadWarnings();
    }
    const resultsSection = document.getElementById("warningsResultsSection") || document.getElementById("warningsTableBody");
    if (resultsSection) {
      resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
}

function clearHeatmapSmartFilters(reRender = true) {
  window._calHeatmapSmartFilters = null;
  window._calHeatmapSelectedDistrict = "";

  const btnText = document.getElementById("calHeatmapSmartWizardBtnText");
  if (btnText) btnText.innerHTML = `Guided Smart Query Builder 🎯`;

  const badge = document.getElementById("calHeatmapActiveFilterBadge");
  if (badge) badge.style.display = "none";

  const distSelect = document.getElementById("calHeatmapDistrictSelect");
  if (distSelect) distSelect.value = "";

  // Reset main filters
  syncSmartFiltersToMainPanel([], [], []);

  if (reRender) {
    rebuildHeatmapCountsWithFilters([], [], []);
  }

  const isDayPlayer = !!document.getElementById("toggleHeatmapDayPlayer")?.checked;
  if (!isDayPlayer && typeof loadWarnings === "function") {
    loadWarnings();
  }
}

function syncSmartFiltersToMainPanel(districts, colors, phenom) {
  // Sync Districts in Multi-dropdown
  const checkboxes = document.querySelectorAll("#distMultiDrop input[type=checkbox]");
  if (checkboxes && checkboxes.length) {
    if (!districts || districts.length === 0) {
      checkboxes.forEach(c => c.checked = false);
    } else {
      const dUpperList = districts.map(d => d.trim().toUpperCase());
      checkboxes.forEach(c => {
        const val = c.value.trim().toUpperCase();
        c.checked = dUpperList.some(d => val === d || val.includes(d));
      });
    }
    if (typeof distCheckChange === "function") {
      distCheckChange();
    }
  }

  // Sync Color / Warning Level
  const levelEl = document.getElementById("filterLevel");
  if (levelEl) {
    if (colors && colors.length === 1) {
      levelEl.value = colors[0].toLowerCase();
    } else {
      levelEl.value = "";
    }
  }

  // Sync Phenomena
  const phenomEl = document.getElementById("filterPhenomena");
  if (phenomEl) {
    if (phenom && phenom.length > 0) {
      const pNames = phenom.map(pid => {
        const found = window.kamalOfficialPhenomena?.find(x => x.id === pid);
        return found ? found.name : pid;
      });
      phenomEl.value = pNames.join(', ');
    } else {
      phenomEl.value = "";
    }
  }
}

function filterRecordsWithSmartFilters(records, filters) {
  if (!records || !records.length) return [];
  if (!filters) return records;

  const { districts = [], colors = [], phenom = [] } = filters;
  if (!districts.length && !colors.length && !phenom.length) return records;

  const dUpperList = districts.map(d => d.trim().toUpperCase());
  const cList = colors.map(c => c.trim().toLowerCase());
  const pList = phenom.map(p => p.trim().toLowerCase());

  return records.filter((r) => {
    // 1. District check
    if (dUpperList.length > 0) {
      const dStr = String((r.districts_en || '') + ' ' + (r.districts || '') + ' ' + (r.district || '')).toUpperCase();
      const matched = dUpperList.some(d => dStr.includes(d));
      if (!matched) return false;
    }

    // 2. Color check
    if (cList.length > 0) {
      const s = String(r.severity_level || r.warning_level || '').toLowerCase();
      const matched = cList.some(c => s.includes(c) || 
        (c === 'red' && s.includes('lal')) ||
        (c === 'orange' && s.includes('narangi')) ||
        (c === 'yellow' && (s.includes('pila') || s.includes('peela'))));
      if (!matched) return false;
    }

    // 3. Phenomena check
    if (pList.length > 0) {
      const p = String(r.phenomenon || r.phenomena || r.phenomena_en || '').toLowerCase();
      const matched = pList.some(pid => {
        if (pid === 'thunderstorm') return p.includes('thunder') || p.includes('garjan') || p.includes('megh');
        if (pid === 'lightning') return p.includes('lightning') || p.includes('vajra') || p.includes('bijli');
        if (pid === 'hail') return p.includes('hail') || p.includes('ola');
        if (pid === 'rain') return p.includes('rain') || p.includes('barish') || p.includes('varsha');
        if (pid === 'gusty_wind') return p.includes('wind') || p.includes('squall') || p.includes('aandhi') || p.includes('hawa');
        if (pid === 'fog') return p.includes('fog') || p.includes('kohra') || p.includes('kuhasa');
        return p.includes(pid);
      });
      if (!matched) return false;
    }

    return true;
  });
}

function rebuildHeatmapCountsWithFilters(districts = [], colors = [], phenom = []) {
  const records = window._calHeatmapAllRecords || window.allRecords || [];
  const dayCount = {};

  const filtered = filterRecordsWithSmartFilters(records, { districts, colors, phenom });
  filtered.forEach((r) => {
    if (!r.issue_time) return;
    const day = r.issue_time.slice(0, 10);
    dayCount[day] = (dayCount[day] || 0) + 1;
  });

  renderCalendarHeatmap(dayCount);
}

// ── District Change for Heatmap Dropdown ──
function onHeatmapDistrictChange(district) {
  window._calHeatmapSelectedDistrict = district;

  if (district) {
    window._calHeatmapSmartFilters = { districts: [district], colors: [], phenom: [] };
    const btnText = document.getElementById("calHeatmapSmartWizardBtnText");
    if (btnText) btnText.innerHTML = `📍 ${district} 🎯`;
    const badge = document.getElementById("calHeatmapActiveFilterBadge");
    const badgeText = document.getElementById("calHeatmapActiveFilterText");
    if (badge && badgeText) {
      badgeText.innerHTML = `📍 ${district}`;
      badge.style.display = "inline-flex";
    }
    rebuildHeatmapCountsWithFilters([district], [], []);
    syncSmartFiltersToMainPanel([district], [], []);
  } else {
    clearHeatmapSmartFilters(true);
  }

  const isDayPlayer = !!document.getElementById("toggleHeatmapDayPlayer")?.checked;
  // If Day Player popup is UNCHECKED, show records directly in Warning Records table below!
  if (!isDayPlayer) {
    if (typeof loadWarnings === "function") {
      loadWarnings();
    }
    const resultsSection = document.getElementById("warningsResultsSection") || document.getElementById("warningsTableBody");
    if (resultsSection) {
      resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
}

function rebuildHeatmapCountsForDistrict(district) {
  if (district) {
    rebuildHeatmapCountsWithFilters([district], [], []);
  } else {
    rebuildHeatmapCountsWithFilters([], [], []);
  }
}

function syncHeatmapDistrictToMainFilter(district) {
  syncSmartFiltersToMainPanel(district ? [district] : [], [], []);
}

// ── Cell Click Handler (Day Player vs Warning Records vs Range) ──
function handleHeatmapCellClick(dateStr) {
  const isRangeMode = !!document.getElementById("toggleHeatmapRangeMode")?.checked;
  const isDayPlayer = !!document.getElementById("toggleHeatmapDayPlayer")?.checked;
  const selDistrict = document.getElementById("calHeatmapDistrictSelect")?.value || "";

  if (isRangeMode) {
    if (!window._calHeatmapRangeStart || (window._calHeatmapRangeStart && window._calHeatmapRangeEnd)) {
      window._calHeatmapRangeStart = dateStr;
      window._calHeatmapRangeEnd = null;
      updateHeatmapRangeUI();
    } else {
      let start = window._calHeatmapRangeStart;
      let end = dateStr;
      if (start > end) {
        const tmp = start;
        start = end;
        end = tmp;
      }
      window._calHeatmapRangeStart = start;
      window._calHeatmapRangeEnd = end;
      updateHeatmapRangeUI();

      applyHeatmapRangeAction(start, end, isDayPlayer, selDistrict);
    }
  } else {
    if (isDayPlayer) {
      // Default: Open Day Player animation modal (filtered by active smart filters if any)
      if (window._calHeatmapSmartFilters && (window._calHeatmapSmartFilters.districts?.length || window._calHeatmapSmartFilters.colors?.length || window._calHeatmapSmartFilters.phenom?.length)) {
        const pool = window._calHeatmapAllRecords || window.allRecords || [];
        const dayRecords = pool.filter(r => String(r.issue_time || r.date || '').slice(0, 10) === dateStr);
        const filteredDayRecords = filterRecordsWithSmartFilters(dayRecords, window._calHeatmapSmartFilters);
        if (typeof window.openCalDayPlayerWithRecords === 'function') {
          window.openCalDayPlayerWithRecords(filteredDayRecords, `Bihar Warnings (${dateStr}) - Filtered`);
        } else {
          openCalDayPlayer(dateStr);
        }
      } else {
        openCalDayPlayer(dateStr);
      }
    } else {
      // Unchecked: Directly display records in Warning Records table below!
      applySingleDateToWarningRecords(dateStr, selDistrict);
    }
  }
}

function applySingleDateToWarningRecords(dateStr, selDistrict) {
  window.currentHourFilter = null;
  const df = document.getElementById("dateFrom");
  const dt = document.getElementById("dateTo");
  if (df) df.value = dateStr;
  if (dt) dt.value = dateStr;

  if (selDistrict) {
    syncHeatmapDistrictToMainFilter(selDistrict);
  }

  if (typeof setActivePresetPill === "function") {
    setActivePresetPill("custom");
  }
  if (typeof loadWarnings === "function") {
    loadWarnings();
  }

  const resultsSection = document.getElementById("warningsResultsSection") || document.getElementById("warningsTableBody");
  if (resultsSection) {
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function applyHeatmapRangeAction(startDate, endDate, isDayPlayer, selDistrict) {
  if (selDistrict) {
    syncHeatmapDistrictToMainFilter(selDistrict);
  }

  if (!isDayPlayer) {
    // Unchecked: Filter Warning Records table directly below
    window.currentHourFilter = null;
    const df = document.getElementById("dateFrom");
    const dt = document.getElementById("dateTo");
    if (df) df.value = startDate;
    if (dt) dt.value = endDate;

    if (typeof setActivePresetPill === "function") {
      setActivePresetPill("custom");
    }
    if (typeof loadWarnings === "function") {
      loadWarnings();
    }

    const resultsSection = document.getElementById("warningsResultsSection") || document.getElementById("warningsTableBody");
    if (resultsSection) {
      resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  } else {
    // Checked: Open Day Player with all records in this range
    let pool = window._calHeatmapAllRecords || window.allRecords || [];
    if (selDistrict) {
      const dLower = selDistrict.toLowerCase();
      pool = pool.filter(r => String((r.districts_en || '') + ' ' + (r.districts || '') + ' ' + (r.district || '')).toLowerCase().includes(dLower));
    }
    const rangeRecords = pool.filter(r => {
      const d = String(r.issue_time || r.date || '').slice(0, 10);
      return d >= startDate && d <= endDate;
    });

    if (typeof window.openCalDayPlayerWithRecords === 'function') {
      window.openCalDayPlayerWithRecords(rangeRecords, `Bihar Warnings - ${startDate} to ${endDate}`);
    } else if (typeof openCalDayPlayer === 'function') {
      openCalDayPlayer(startDate);
    }
  }
}

function applyHeatmapDateRange() {
  const fromVal = document.getElementById("calHeatmapRangeFrom")?.value || window._calHeatmapRangeStart || "";
  const toVal = document.getElementById("calHeatmapRangeTo")?.value || window._calHeatmapRangeEnd || "";
  
  if (!fromVal || !toVal) {
    alert("कृपया Start Date और End Date दोनों चुनें (Please select both From and To dates).");
    return;
  }

  let start = fromVal;
  let end = toVal;
  if (start > end) {
    const tmp = start;
    start = end;
    end = tmp;
  }

  window._calHeatmapRangeStart = start;
  window._calHeatmapRangeEnd = end;
  updateHeatmapRangeUI();

  const isDayPlayer = !!document.getElementById("toggleHeatmapDayPlayer")?.checked;
  const selDistrict = document.getElementById("calHeatmapDistrictSelect")?.value || "";

  applyHeatmapRangeAction(start, end, isDayPlayer, selDistrict);
}

function clearHeatmapDateRange(reRender = true) {
  window._calHeatmapRangeStart = null;
  window._calHeatmapRangeEnd = null;
  const fromEl = document.getElementById("calHeatmapRangeFrom");
  const toEl = document.getElementById("calHeatmapRangeTo");
  const stText = document.getElementById("heatmapRangeStatusText");
  if (fromEl) fromEl.value = "";
  if (toEl) toEl.value = "";
  if (stText) stText.textContent = "";

  if (reRender && currentHeatmapDayCount) {
    renderCalendarHeatmap(currentHeatmapDayCount);
  }
}

function onHeatmapDateRangeInputsChange() {
  const fromVal = document.getElementById("calHeatmapRangeFrom")?.value || "";
  const toVal = document.getElementById("calHeatmapRangeTo")?.value || "";
  if (fromVal) window._calHeatmapRangeStart = fromVal;
  if (toVal) window._calHeatmapRangeEnd = toVal;
  updateHeatmapRangeUI();
}

function updateHeatmapRangeUI() {
  const fromEl = document.getElementById("calHeatmapRangeFrom");
  const toEl = document.getElementById("calHeatmapRangeTo");
  const stText = document.getElementById("heatmapRangeStatusText");

  if (fromEl && window._calHeatmapRangeStart) fromEl.value = window._calHeatmapRangeStart;
  if (toEl && window._calHeatmapRangeEnd) toEl.value = window._calHeatmapRangeEnd;

  if (stText) {
    if (window._calHeatmapRangeStart && window._calHeatmapRangeEnd) {
      stText.innerHTML = `✓ Range: <b>${window._calHeatmapRangeStart}</b> to <b>${window._calHeatmapRangeEnd}</b>`;
    } else if (window._calHeatmapRangeStart) {
      stText.innerHTML = `Start: <b>${window._calHeatmapRangeStart}</b> · (अब कैलेंडर में End Date चुनें)`;
    } else {
      stText.textContent = "";
    }
  }

  if (currentHeatmapDayCount) {
    renderCalendarHeatmap(currentHeatmapDayCount);
  }
}

// ── Render Heatmap Grid with Day Numbers & Range Highlights ──
function renderCalendarHeatmap(dayCount) {
  currentHeatmapDayCount = dayCount;
  const container = document.getElementById("calHeatmapGrid");
  if (!container) return;
  container.innerHTML = "";
  const showDates = document.getElementById("toggleHeatmapDates")?.checked;
  const today = new Date();
  
  const startOff = (currentHeatmapOffset * 6) + 5;
  const endOff = currentHeatmapOffset * 6;

  // Build 6 months block
  for (let mOff = startOff; mOff >= endOff; mOff--) {
    const d = new Date(today.getFullYear(), today.getMonth() - mOff, 1);
    const year = d.getFullYear();
    const month = d.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    let monthTotal = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      monthTotal += (dayCount[dateStr] || 0);
    }
    const monthName =
      d.toLocaleString("en-IN", { month: "long" }) + " " + year + ` <span style="font-size:11px;color:#888;">(Total: ${monthTotal})</span>`;
    const monthDiv = document.createElement("div");
    monthDiv.style.cssText = "min-width:160px;";
    
    const slider = document.getElementById("heatmapSizeSlider");
    const size = slider ? parseInt(slider.value) || 36 : 36;
    const fontSizeDay = Math.max(8, Math.floor(size / 3));
    const fontSizeCnt = Math.max(10, Math.floor(size / 2.5));
    const fontMargin = Math.max(0, Math.floor(size / 4));
    
    // Day Initials Row (S M T W T F S)
    let html = `<div class="cal-month-label" style="font-size:16px; font-weight:700; margin-bottom:8px;">${monthName}</div>`;
    html += `<div style="display:grid;grid-template-columns:repeat(7,${size}px);gap:4px;margin-bottom:5px;text-align:center;font-size:${fontSizeDay}px;color:#999;font-weight:600;">
      <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span>
    </div>`;
    html += `<div style="display:grid;grid-template-columns:repeat(7,${size}px);gap:4px;">`;
    
    const firstDay = new Date(year, month, 1).getDay();
    for (let i = 0; i < firstDay; i++) html += `<span></span>`;
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const cnt = dayCount[dateStr] || 0;
      const isFuture = new Date(dateStr) > today;
      let cellStyle = `width:${size}px;height:${size}px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:${fontSizeCnt}px;cursor:pointer;transition:transform 0.15s, box-shadow 0.15s;`;
      
      if (isFuture) {
        cellStyle += `background:#fafafa;border:1px dashed #eee;cursor:not-allowed;`;
        html += `<div style="${cellStyle}" title="${dateStr}"></div>`;
      } else {
        if (cnt === 0) cellStyle += `background:#eef0f4;`;
        else if (cnt <= 2) cellStyle += `background:#c6e48b;color:#000;`;
        else if (cnt <= 5) cellStyle += `background:#7bc96f;color:#fff;`;
        else if (cnt <= 10) cellStyle += `background:#239a3b;color:#fff;`;
        else if (cnt <= 15) cellStyle += `background:#f39c12;color:#fff;`;
        else if (cnt <= 20) cellStyle += `background:#d35400;color:#fff;`;
        else if (cnt <= 30) cellStyle += `background:#e74c3c;color:#fff;`;
        else cellStyle += `background:#8e44ad;color:#fff;`;
        
        cellStyle += `position:relative;`;

        // Check if this cell is part of selected range
        const isStart = (window._calHeatmapRangeStart === dateStr);
        const isEnd = (window._calHeatmapRangeEnd === dateStr);
        const inRange = (window._calHeatmapRangeStart && window._calHeatmapRangeEnd && dateStr >= window._calHeatmapRangeStart && dateStr <= window._calHeatmapRangeEnd);

        if (isStart) {
          cellStyle += `outline: 3px solid #10b981; outline-offset: -1px; box-shadow: 0 0 10px rgba(16, 185, 129, 0.7); z-index: 3;`;
        } else if (isEnd) {
          cellStyle += `outline: 3px solid #6366f1; outline-offset: -1px; box-shadow: 0 0 10px rgba(99, 102, 241, 0.7); z-index: 3;`;
        } else if (inRange) {
          cellStyle += `outline: 2px dashed #4f46e5; outline-offset: -1px; box-shadow: inset 0 0 0 2px rgba(79, 70, 229, 0.3); z-index: 2;`;
        }

        let cellText = "";
        if (showDates) {
          let countHtml = cnt > 0 ? cnt : "";
          cellText = `<span style="font-size:${fontSizeDay}px; position:absolute; top:3px; left:4px; line-height:1; opacity:0.85;">${day}</span><span style="font-weight:bold; margin-top:${fontMargin}px;">${countHtml}</span>`;
        } else {
          cellText = cnt > 0 ? cnt : "";
        }

        html += `<div style="${cellStyle}" title="${dateStr}: ${cnt} warnings" onclick="handleHeatmapCellClick('${dateStr}')">${cellText}</div>`;
      }
    }
    html += `</div>`;
    monthDiv.innerHTML = html;
    container.appendChild(monthDiv);
  }
}

// Expose globals for inline attributes
window.initHeatmapDistrictOptions = initHeatmapDistrictOptions;
window.toggleHeatmapDayPlayerOption = toggleHeatmapDayPlayerOption;
window.toggleHeatmapRangeMode = toggleHeatmapRangeMode;
window.onHeatmapDistrictChange = onHeatmapDistrictChange;
window.openHeatmapSmartQueryBuilder = openHeatmapSmartQueryBuilder;
window.applyHeatmapSmartFilters = applyHeatmapSmartFilters;
window.clearHeatmapSmartFilters = clearHeatmapSmartFilters;
window.rebuildHeatmapCountsWithFilters = rebuildHeatmapCountsWithFilters;
window.filterRecordsWithSmartFilters = filterRecordsWithSmartFilters;
window.handleHeatmapCellClick = handleHeatmapCellClick;
window.applyHeatmapDateRange = applyHeatmapDateRange;
window.clearHeatmapDateRange = clearHeatmapDateRange;
window.onHeatmapDateRangeInputsChange = onHeatmapDateRangeInputsChange;
window.rebuildHeatmapCountsForDistrict = rebuildHeatmapCountsForDistrict;
window.syncHeatmapDistrictToMainFilter = syncHeatmapDistrictToMainFilter;

function filterByDate(dateStr) {
  window.currentHourFilter = null;
  const df = document.getElementById("dateFrom");
  const dt = document.getElementById("dateTo");
  if (df) df.value = dateStr;
  if (dt) dt.value = dateStr;
  if (typeof setActivePresetPill === "function") setActivePresetPill("custom");
  if (typeof loadWarnings === "function") loadWarnings();
  document
    .getElementById("warningsTableBody")
    ?.scrollIntoView({ behavior: "smooth" });
}

// ═══════════════ #14 DISTRICT HEATMAP MAP ───
let distHeatmapLeaflet = null;

// Define UTM Zone 45N projection (used in your GeoJSON)
if (typeof proj4 !== "undefined") {
  proj4.defs("EPSG:32645", "+proj=utm +zone=45 +datum=WGS84 +units=m +no_defs");
}

// Helper: Get sample coordinate to check projection
function getSampleCoord(coords) {
  if (typeof coords[0] === "number") return coords;
  return getSampleCoord(coords[0]);
}

// Helper: Recursive coordinate conversion
function convertCoordinates(coords) {
  if (typeof coords[0] === "number") {
    // Convert [x, y] from UTM 45N to [lon, lat] WGS84
    return proj4("EPSG:32645", "EPSG:4326", coords);
  } else {
    return coords.map(convertCoordinates);
  }
}

let miniDistHeatmapLeaflet = null;
let currentGeojsonLayerMini = null;

function initDistrictHeatmapMap() {
  const el = document.getElementById("distHeatmapMap");
  if (!el || typeof L === "undefined") return;
  if (distHeatmapLeaflet) return;

  const solidColorLayer = L.layerGroup();
  const streetLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap contributors", maxZoom: 19 });
  const satelliteLayer = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { attribution: "Tiles © Esri", maxZoom: 19 });
  const hybridLayer = L.layerGroup([
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { attribution: "Tiles © Esri", maxZoom: 19 }),
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { attribution: "Tiles © Esri", maxZoom: 19 })
  ]);
  const clearLayer = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", { attribution: "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ", maxZoom: 16 });
  const topoLayer = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution: "Map data: &copy; OpenStreetMap, SRTM | Map style: &copy; OpenTopoMap" });
  const terrainLayer = L.tileLayer("https://{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}", { maxZoom: 20, subdomains: ["mt0", "mt1", "mt2", "mt3"], attribution: "Google Terrain" });

  distHeatmapLeaflet = L.map("distHeatmapMap", {
    center: [25.6, 85.6],
    zoom: 7,
    zoomControl: true,
    scrollWheelZoom: false,
    layers: [satelliteLayer]
  });

  const baseMaps = {
    "Solid/Clear": solidColorLayer,
    "Street": streetLayer,
    "Satellite": satelliteLayer,
    "Hybrid": hybridLayer,
    "Light Theme": clearLayer,
    "OpenTopoMap": topoLayer,
    "Google Terrain": terrainLayer,
  };

  L.control.layers(baseMaps, {}).addTo(distHeatmapLeaflet);

  const processStats = (data) => {
    const distMap = {};
    (data.top_districts || []).forEach((d) => {
      distMap[d.district.toUpperCase()] = d.count;
    });
    loadDistrictHeatmapGeoJSON(distMap);
    renderHeatmapLegend(distMap);
  };

  const computeLocalStats = () => {
    try {
      const localData = JSON.parse(
        localStorage.getItem("local_warnings") || "[]",
      );
      const distTally = {};
      localData.forEach((r) => {
        if (!r.districts_en) return;
        const parts = r.districts_en
          .split(",")
          .map((d) => d.trim())
          .filter(Boolean);
        parts.forEach((d) => {
          const upper = d.toUpperCase();
          distTally[upper] = (distTally[upper] || 0) + 1;
        });
      });
      const topDistricts = Object.entries(distTally).map(
        ([district, count]) => ({ district, count }),
      );
      processStats({ top_districts: topDistricts });
    } catch (e) {
      console.error("Computing local stats failed:", e);
    }
  };

  // Load district counts from stats API
  fetch("api/get_stats.php", { credentials: "include" })
    .then((r) => {
      if (!r.ok) throw new Error("Fetch failed");
      return r.json();
    })
    .then((data) => {
      if (typeof isLocalHost === 'function' && isLocalHost()) {
         try {
             const localData = JSON.parse(localStorage.getItem("local_warnings") || "[]");
             if (localData.length > 0) {
                 fetch("api/get_warnings.php?limit=2000&exclude_polygon=1", { credentials: "include" })
                   .then(r => r.json())
                   .then(wData => {
                      let records = Array.isArray(wData) ? wData : wData.records || [];
                      const apiIds = new Set(records.map(r => String(r.id)));
                      const uniqueLocal = localData.filter(r => !apiIds.has(String(r.id)));
                      records = [...uniqueLocal, ...records];
                      
                      const distTally = {};
                      records.forEach(r => {
                          if (!r.districts_en) return;
                          r.districts_en.split(",").forEach(d => {
                              const name = d.trim().toUpperCase();
                              distTally[name] = (distTally[name] || 0) + 1;
                          });
                      });
                      const topDistricts = Object.entries(distTally).map(([district, count]) => ({ district, count }));
                      processStats({ top_districts: topDistricts });
                   }).catch(() => processStats(data));
             } else {
                 processStats(data);
             }
         } catch(e) {
            processStats(data);
         }
      } else {
        processStats(data);
      }
    })
    .catch((err) => {
      console.warn(
        "Stats fetch failed, loading from LocalStorage simulation:",
        err
      );
      if (isLocalHost()) {
        computeLocalStats();
      }
    });
}

function initMiniHeatmap() {
  const el = document.getElementById("miniDistHeatmap");
  if (!el || typeof L === "undefined") return;
  if (miniDistHeatmapLeaflet) return;

  const satelliteLayer = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { attribution: "Tiles Esri", maxZoom: 19 });

  miniDistHeatmapLeaflet = L.map("miniDistHeatmap", {
    center: [25.6, 85.6],
    zoom: 5,
    zoomControl: false,
    scrollWheelZoom: false,
    dragging: false,
    doubleClickZoom: false,
    layers: [satelliteLayer]
  });

  setTimeout(() => {
    if (miniDistHeatmapLeaflet) miniDistHeatmapLeaflet.invalidateSize();
    
    // If the layer was already generated from a fast API fetch, add it directly
    if (typeof currentGeojsonLayerMini !== "undefined" && currentGeojsonLayerMini && miniDistHeatmapLeaflet) {
      if (!miniDistHeatmapLeaflet.hasLayer(currentGeojsonLayerMini)) {
        currentGeojsonLayerMini.addTo(miniDistHeatmapLeaflet);
        try {
          const bounds = currentGeojsonLayerMini.getBounds();
          if (bounds.isValid()) {
            miniDistHeatmapLeaflet.fitBounds(bounds, { padding: [5, 5], maxZoom: 7 });
          }
        } catch(e) {}
      }
    } else if (typeof currentDistMap !== "undefined" && currentDistMap) {
      loadDistrictHeatmapGeoJSON(currentDistMap);
    }
  }, 600);
}

window.currentMapRecords = [];
window.updateDistrictMapFromRecords = function(records) {
  window.currentMapRecords = records;
  // Removed early return to allow data calculation even if map isn't initialized yet
  const distTally = {};
  window.currentRedDistricts = new Set();
  records.forEach((r) => {
    if (!r.districts_en) return;
    const isRed = r.level && r.level.toLowerCase() === "red";
    const parts = r.districts_en.split(",").map((d) => d.trim()).filter(Boolean);
    parts.forEach((d) => {
      const upper = d.toUpperCase();
      distTally[upper] = (distTally[upper] || 0) + 1;
      if (isRed) window.currentRedDistricts.add(upper);
    });
  });
  loadDistrictHeatmapGeoJSON(distTally);
  renderHeatmapLegend(distTally);
};

let currentDistMap = null;
let currentGeojsonLayer = null;
let animBubbleLayers = [];

function toggleMapDataLabelsDisplay() {
  if (currentDistMap && distHeatmapLeaflet) {
    loadDistrictHeatmapGeoJSON(currentDistMap);
  }
}

function loadDistrictHeatmapGeoJSON(distMap) {
  currentDistMap = distMap;
  const maxVal = Math.max(...Object.values(distMap), 1);
  const paths = [
    "geojson/bihar_districts.geojson",
    "geojson/Bihar_Districts.geojson",
  ];
  const tryLoad = (i) => {
    if (i >= paths.length) {
      console.error("District heatmap GeoJSON not found in any path.");
      return;
    }
    fetch(paths[i])
      .then((r) => {
        if (!r.ok) {
          console.warn(`GeoJSON not found at ${paths[i]}, trying next...`);
          return tryLoad(i + 1);
        }
        return r.json();
      })
      .then((data) => {
        if (!data) return;

        // Check and Convert coordinates if they are in UTM (large numbers)
        if (typeof proj4 !== "undefined" && data.features.length > 0) {
          const sample = getSampleCoord(data.features[0].geometry.coordinates);
          // If coordinate > 180, it means it's projected (Meters), not Degrees
          if (sample && sample[0] > 180) {
            console.log("Converting coordinates from UTM to Lat/Lng...");
            data.features.forEach((f) => {
              f.geometry.coordinates = convertCoordinates(
                f.geometry.coordinates,
              );
            });
          }
        }

        if (currentGeojsonLayer && typeof distHeatmapLeaflet !== "undefined" && distHeatmapLeaflet) {
          distHeatmapLeaflet.removeLayer(currentGeojsonLayer);
        }
        if (currentGeojsonLayerMini && typeof miniDistHeatmapLeaflet !== "undefined" && miniDistHeatmapLeaflet) {
          miniDistHeatmapLeaflet.removeLayer(currentGeojsonLayerMini);
        }
        
        const showData = document.getElementById("toggleMapDataLabels")?.checked;

        // Flexible Name Matching Helper
        const matchNames = (n1, n2) => {
           if (!n1 || !n2) return false;
           if (n1 === n2 || n1.includes(n2) || n2.includes(n1)) return true;
           const aliases = [
              ["JEHANABAD", "JAHANABAD"],
              ["MUNGER", "MONGHYR"],
              ["PURNIA", "PURNEA"],
              ["KAIMUR (BHABUA)", "BHABUA"]
           ];
           for (let [a, b] of aliases) {
              if ((n1 === a && n2 === b) || (n1 === b && n2 === a)) return true;
           }
           return false;
        };

        const getMappedData = (feature) => {
            let name = (feature.properties.Dist_Name || feature.properties.D_NAME || feature.properties.name || feature.properties.NAME || "").toUpperCase();
            name = name.replace(/_/g, " ");
            let cnt = 0;
            let isRed = false;
            let warningName = name; 
            for (const [k, v] of Object.entries(distMap)) {
               if (matchNames(name, k)) {
                   cnt += v;
                   warningName = k; 
                   if (window.currentRedDistricts && window.currentRedDistricts.has(k)) {
                       isRed = true;
                   }
               }
            }
            return { name: warningName, geoName: name, cnt, isRed };
        };

        const geojsonLayer = L.geoJSON(data, {
          style: (feature) => {
            const mapped = getMappedData(feature);
            const pct = mapped.cnt / maxVal;
            const color =
              pct === 0
                ? "#eef0f4"
                : pct < 0.2
                  ? "#c6e48b"
                  : pct < 0.4
                    ? "#7bc96f"
                    : pct < 0.6
                      ? "#239a3b"
                      : pct < 0.8
                        ? "#f39c12"
                        : "#e74c3c";
            return {
              fillColor: color,
              weight: 1,
              color: "#999",
              fillOpacity: 0.75,
              className: mapped.isRed ? "blink-red" : ""
            };
          },
          onEachFeature: (feature, layer) => {
            const mapped = getMappedData(feature);
            
            // Map Drill-down
            layer.on('click', () => {
              if (typeof clearAllDists === 'function') clearAllDists();
              const chk = document.querySelector(`input[type="checkbox"][value="${mapped.name}"]`);
              if (chk) { chk.checked = true; chk.dispatchEvent(new Event('change')); }
              else {
                const searchInput = document.getElementById('filterSearch');
                if (searchInput) { searchInput.value = mapped.name; }
              }
              if (typeof applyFilters === 'function') applyFilters();
            });
            
            if (showData && mapped.cnt > 0) {
              layer.bindTooltip(`<div style="font-size:11px;font-weight:700;color:#000;text-shadow:1px 1px 2px #fff,-1px -1px 2px #fff,1px -1px 2px #fff,-1px 1px 2px #fff;">${mapped.cnt}</div>`, {
                permanent: true,
                direction: 'center',
                className: 'map-data-label'
              });
            }
            
            if (!showData) {
              layer.bindTooltip(`<b>${mapped.name}</b><br>${mapped.cnt} warnings`, {
                permanent: false,
              });
            }
          },
        });
        currentGeojsonLayer = geojsonLayer;

        if (typeof distHeatmapLeaflet !== "undefined" && distHeatmapLeaflet) {
          currentGeojsonLayer.addTo(distHeatmapLeaflet);
          try {
            distHeatmapLeaflet.fitBounds(geojsonLayer.getBounds(), {
              padding: [10, 10],
            });
          } catch (e) {
            console.warn("fitBounds failed:", e);
          }
        }

        const geojsonLayerMini = L.geoJSON(data, {
          style: (feature) => {
            const mapped = getMappedData(feature);
            const pct = mapped.cnt / maxVal;
            const color = pct === 0 ? "#eef0f4" : pct < 0.2 ? "#c6e48b" : pct < 0.4 ? "#7bc96f" : pct < 0.6 ? "#239a3b" : pct < 0.8 ? "#f39c12" : "#e74c3c";
            return { fillColor: color, weight: 0.5, color: "#999", fillOpacity: 0.8 };
          }
        });
        currentGeojsonLayerMini = geojsonLayerMini;
        if (typeof miniDistHeatmapLeaflet !== "undefined" && miniDistHeatmapLeaflet) {
          setTimeout(() => {
            miniDistHeatmapLeaflet.invalidateSize();
            if (currentGeojsonLayerMini) {
              currentGeojsonLayerMini.addTo(miniDistHeatmapLeaflet);
              try {
                const bounds = currentGeojsonLayerMini.getBounds();
                if (bounds.isValid()) {
                  miniDistHeatmapLeaflet.fitBounds(bounds, { padding: [5, 5], maxZoom: 7 });
                }
              } catch(e) {}
            }
          }, 400);
        }
      })
      .catch((err) => {
        console.error(`Error loading GeoJSON from ${paths[i]}:`, err);
        tryLoad(i + 1);
      });
  };
  tryLoad(0);
}

function renderHeatmapLegend(distMap) {
  const el = document.getElementById("distHeatmapLegend");
  if (el) {
    const sorted = Object.entries(distMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    el.innerHTML =
      "<b style='margin-right:6px;'>Top Districts:</b>" +
      sorted
        .map(
          ([d, c]) =>
            `<span style="background:#667eea22;border:1px solid #667eea33;border-radius:12px;padding:2px 8px;">${d}: <b>${c}</b></span>`,
        )
        .join("");
  }
  const miniLegend = document.getElementById("miniDistHeatmapLegend");
  if (miniLegend) {
    const entries = [
      { label: "0", color: "#eef0f4" },
      { label: "1-2", color: "#c6e48b" },
      { label: "3-5", color: "#7bc96f" },
      { label: "6-10", color: "#239a3b" },
      { label: "11-15", color: "#f39c12" },
      { label: "16-20", color: "#d35400" },
      { label: "21-30", color: "#e74c3c" },
      { label: "30+", color: "#8e44ad" },
    ];
    miniLegend.innerHTML = entries
      .map(
        (e) =>
          `<div style="display:flex;align-items:center;gap:3px;"><span style="width:11px;height:11px;border-radius:2px;display:inline-block;background:${e.color};"></span>${e.label}</div>`,
      )
      .join("");
  }
}

// ═══════════════ #15 PDF EXPORT ═══════════════
function openExportModal(type) {
  if (type === "pdf") {
    exportToPDF();
    return;
  }
  const modal = document.getElementById("exportModal");
  if (!modal) return;
  const textEl = document.getElementById("exportSelectionText");
  if (textEl)
    textEl.textContent = `${selectedRowIds.size} record(s) selected for export.`;
  modal.classList.add("open");
}

function exportToPDF() {
  if (selectedRowIds.size === 0) {
    alert(
      "PDF export ke liye table mein kuch rows select karein (checkboxes).",
    );
    return;
  }
  const records = allRecords.filter((r) => selectedRowIds.has(r.id));
  // Use jsPDF if available
  if (
    typeof window.jspdf !== "undefined" ||
    typeof window.jsPDF !== "undefined"
  ) {
    const { jsPDF } = window.jspdf || window;
    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });
    doc.setFontSize(14);
    doc.text("Bihar Nowcast Warning Records", 14, 15);
    doc.setFontSize(9);
    doc.text(
      `Exported: ${new Date().toLocaleString("en-IN")} | Total: ${records.length} records`,
      14,
      22,
    );
    const head = [
      ["#", "Issue Time", "Districts", "Phenomena", "Level", "Valid Until"],
    ];
    const body = records.map((r, i) => [
      i + 1,
      r.issue_time ? new Date(r.issue_time).toLocaleString("en-IN") : "—",
      (r.districts_en || "").slice(0, 40),
      (r.phenomena_en || "").slice(0, 25),
      (r.warning_level || "").toUpperCase(),
      r.valid_time ? new Date(r.valid_time).toLocaleString("en-IN") : "—",
    ]);
    if (typeof doc.autoTable === "function") {
      doc.autoTable({
        head,
        body,
        startY: 28,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [102, 126, 234] },
        alternateRowStyles: { fillColor: [248, 249, 250] },
      });
    } else {
      // Fallback: simple text table
      let y = 30;
      body.forEach((row) => {
        doc.text(row.join("  |  "), 10, y);
        y += 7;
        if (y > 190) {
          doc.addPage();
          y = 20;
        }
      });
    }
    doc.save(`warning_records_${new Date().toISOString().slice(0, 10)}.pdf`);
  } else {
    // Fallback: print a styled window
    const html = `<html><head><title>Warning Records</title><style>
            body{font-family:Arial,sans-serif;font-size:11px;}
            table{width:100%;border-collapse:collapse;}
            th{background:#667eea;color:#fff;padding:6px;}
            td{border:1px solid #ddd;padding:5px;}
            tr:nth-child(even){background:#f8f9fa;}
          </style></head><body>
            <h2 style="color:#667eea;">Bihar Nowcast Warning Records</h2>
            <p>Exported: ${new Date().toLocaleString("en-IN")}</p>
            <table><thead><tr><th>#</th><th>Issue Time</th><th>Districts</th><th>Phenomena</th><th>Level</th><th>Valid Until</th></tr></thead><tbody>
            ${records.map((r, i) => `<tr><td>${i + 1}</td><td>${r.issue_time || ""}</td><td>${r.districts_en || ""}</td><td>${r.phenomena_en || ""}</td><td>${(r.warning_level || "").toUpperCase()}</td><td>${r.valid_time || ""}</td></tr>`).join("")}
            </tbody></table></body></html>`;
    const win = window.open("", "_blank");
    win.document.write(html);
    win.document.close();
    win.print();
  }
}

// ═══════════════ #19 MONTHLY REPORT ═══════════════
function _buildMonthlyReportHTML(records, monthName) {
  const yellow = records.filter(r => (r.warning_level || "").toLowerCase() === "yellow").length;
  const orange = records.filter(r => (r.warning_level || "").toLowerCase() === "orange").length;
  const red = records.filter(r => (r.warning_level || "").toLowerCase() === "red").length;
  const distCount = {};
  const phenCount = {};
  records.forEach((r) => {
    (r.districts_en || "").split(",").map(d => d.trim()).filter(Boolean).forEach(d => { distCount[d] = (distCount[d] || 0) + 1; });
    (r.phenomena_en || "").split(",").map(p => p.trim()).filter(Boolean).forEach(p => { phenCount[p] = (phenCount[p] || 0) + 1; });
  });
  const topDist = Object.entries(distCount).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topPhen = Object.entries(phenCount).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Monthly Report - ${monthName}</title>
    <style>body{font-family:Arial,sans-serif;padding:30px;max-width:800px;margin:0 auto;color:#2c3e50;}
    h1{color:#667eea;border-bottom:3px solid #667eea;padding-bottom:10px;}
    h2{color:#764ba2;font-size:16px;margin-top:25px;}
    .stat-row{display:flex;gap:15px;flex-wrap:wrap;margin:15px 0;}
    .stat-box{flex:1;min-width:120px;padding:15px;border-radius:10px;text-align:center;}
    .total{background:#e8f0fe;} .yellow{background:#fff9e6;} .orange{background:#fff3e0;} .red{background:#fdecea;}
    .num{font-size:28px;font-weight:900;} .lbl{font-size:12px;color:#666;}
    table{width:100%;border-collapse:collapse;margin:10px 0;} th{background:#667eea;color:#fff;padding:8px;text-align:left;} td{padding:7px;border:1px solid #e0e0e0;}
    tr:nth-child(even){background:#f8f9fa;} @media print{body{padding:10px;}}
    </style></head><body>
    <h1>📋 Bihar SWFC Monthly Warning Report</h1>
    <p><b>Month:</b> ${monthName} &nbsp;&nbsp; <b>Generated:</b> ${new Date().toLocaleString("en-IN")}</p>
    <h2>📊 Summary Statistics</h2>
    <div class="stat-row">
      <div class="stat-box total"><div class="num">${records.length}</div><div class="lbl">Total Warnings</div></div>
      <div class="stat-box yellow"><div class="num" style="color:#f39c12;">${yellow}</div><div class="lbl">🟡 Yellow</div></div>
      <div class="stat-box orange"><div class="num" style="color:#d35400;">${orange}</div><div class="lbl">🟠 Orange</div></div>
      <div class="stat-box red"><div class="num" style="color:#c0392b;">${red}</div><div class="lbl">🔴 Red</div></div>
    </div>
    <h2>📍 Top 5 Districts</h2>
    <table><thead><tr><th>#</th><th>District</th><th>Warnings</th></tr></thead><tbody>
    ${topDist.map((d, i) => `<tr><td>${i + 1}</td><td>${d[0]}</td><td>${d[1]}</td></tr>`).join("")}
    </tbody></table>
    <h2>🌪️ Top Phenomena</h2>
    <table><thead><tr><th>#</th><th>Phenomena</th><th>Count</th></tr></thead><tbody>
    ${topPhen.map((p, i) => `<tr><td>${i + 1}</td><td>${p[0]}</td><td>${p[1]}</td></tr>`).join("")}
    </tbody></table>
    <h2>📋 All Records (${records.length})</h2>
    <table><thead><tr><th>#</th><th>Issue Time</th><th>Districts</th><th>Phenomena</th><th>Level</th></tr></thead><tbody>
    ${records.map((r, i) => `<tr><td>${i + 1}</td><td>${r.issue_time || ""}</td><td>${(r.districts_en || "").slice(0, 50)}</td><td>${r.phenomena_en || ""}</td><td>${(r.warning_level || "").toUpperCase()}</td></tr>`).join("")}
    </tbody></table>
    <script>window.onload=()=>window.print();</${"script"}></body></html>`;
}

function generateMonthlyReport() {
  const now = new Date();
  const monthName = now.toLocaleString("en-IN", { month: "long", year: "numeric" });
  const fromDateObj = new Date(now.getFullYear(), now.getMonth(), 1);
  const toDateObj = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const fromDate = `${fromDateObj.getFullYear()}-${String(fromDateObj.getMonth()+1).padStart(2,'0')}-${String(fromDateObj.getDate()).padStart(2,'0')}`;
  const toDate = `${toDateObj.getFullYear()}-${String(toDateObj.getMonth()+1).padStart(2,'0')}-${String(toDateObj.getDate()).padStart(2,'0')}`;

  showLoading();
  fetch(`api/get_warnings.php?date_from=${fromDate}&date_to=${toDate}&limit=500&exclude_polygon=1`, { credentials: "include" })
    .then((r) => {
      if (!r.ok || r.headers.get('content-type')?.indexOf('application/json') === -1) {
        throw new Error('API not available or returned non-JSON');
      }
      return r.json();
    })
    .then((data) => {
      hideLoading();
      const records = Array.isArray(data) ? data : data.records || [];
      const html = _buildMonthlyReportHTML(records, monthName);
      const win = window.open("", "_blank");
      win.document.write(html);
      win.document.close();
    })
    .catch((e) => {
      hideLoading();
      console.warn("API report failed, falling back to local data...", e);
      // Fallback to local memory/storage
      let records = [];
      if (typeof window.allWarnings !== 'undefined' && Array.isArray(window.allWarnings)) {
        records = window.allWarnings;
      } else {
        try { records = JSON.parse(localStorage.getItem('swfc_warnings')) || []; } catch(err) {}
      }
      // Filter for current month
      const currentMonthRecords = records.filter(r => {
        if (!r.issue_time) return false;
        try {
          const rDate = new Date(getEffectiveDate(r.issue_time)); // "YYYY-MM-DD"
          return rDate.getMonth() === now.getMonth() && rDate.getFullYear() === now.getFullYear();
        } catch(err) { return false; }
      });
      
      const html = _buildMonthlyReportHTML(currentMonthRecords, monthName);
      const win = window.open("", "_blank");
      win.document.write(html);
      win.document.close();
    });
}
// ─── ADVANCED FEATURES ───

function exportMapToImage() {
  const mapEl = document.getElementById("distHeatmapMap");
  if (!mapEl || typeof html2canvas === "undefined") {
    alert("html2canvas library is loading or map not available.");
    return;
  }
  const btn = document.querySelector("#districtHeatmapCard button i.fa-camera").parentNode;
  const oldText = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Exporting...';
  
  html2canvas(mapEl, { useCORS: true, logging: false }).then(canvas => {
    const link = document.createElement("a");
    link.download = "District_Heatmap_Bihar.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
    btn.innerHTML = oldText;
  }).catch(e => {
    console.error("Export failed", e);
    btn.innerHTML = oldText;
  });
}

function playMapTimeLapse() {
  if (!window.currentMapRecords || window.currentMapRecords.length === 0) {
    alert("No records to animate.");
    return;
  }
  const btn = document.getElementById("btnPlayTimeLapse");
  if (btn.classList.contains("playing")) return;

  btn.classList.add("playing");
  const oldHTML = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-stop-circle"></i> Stop Time-Lapse';
  btn.onclick = () => { window.stopTimeLapse = true; };

  const recordsByDate = {};
  window.currentMapRecords.forEach(r => {
    if (!r.issue_time) return;
    const d = getEffectiveDate(r.issue_time);
    if (!recordsByDate[d]) recordsByDate[d] = [];
    recordsByDate[d].push(r);
  });

  const dates = Object.keys(recordsByDate).sort();
  if (dates.length === 0) {
    btn.innerHTML = oldHTML;
    btn.classList.remove("playing");
    btn.onclick = playMapTimeLapse;
    return;
  }

  let i = 0;
  window.stopTimeLapse = false;
  
  let dateLabel = document.getElementById("timeLapseDateLabel");
  if (!dateLabel) {
    dateLabel = document.createElement("div");
    dateLabel.id = "timeLapseDateLabel";
    dateLabel.style.cssText = "position:absolute; top:20px; left:50%; transform:translateX(-50%); background:rgba(0,0,0,0.7); color:#fff; padding:10px 20px; font-size:24px; font-weight:bold; border-radius:10px; z-index:9999; pointer-events:none;";
    document.getElementById("distHeatmapMap").appendChild(dateLabel);
  }

  const interval = setInterval(() => {
    if (window.stopTimeLapse || i >= dates.length) {
      clearInterval(interval);
      btn.innerHTML = oldHTML;
      btn.classList.remove("playing");
      btn.onclick = playMapTimeLapse;
      if (dateLabel) dateLabel.remove();
      window.updateDistrictMapFromRecords(window.currentMapRecords);
      return;
    }
    
    const d = dates[i];
    dateLabel.innerText = d;
    
    const distTally = {};
    window.currentRedDistricts = new Set();
    recordsByDate[d].forEach(r => {
      if (!r.districts_en) return;
      const isRed = r.level && r.level.toLowerCase() === "red";
      const parts = r.districts_en.split(",").map(x => x.trim()).filter(Boolean);
      parts.forEach(name => {
        const upper = name.toUpperCase();
        distTally[upper] = (distTally[upper] || 0) + 1;
        if (isRed) window.currentRedDistricts.add(upper);
      });
    });
    
    loadDistrictHeatmapGeoJSON(distTally);
    i++;
  }, 800);
}

let zoomedChartInstance = null;
function openChartZoom(chartId) {
  const container = document.getElementById("chartZoomInlineContainer");
  const canvas = document.getElementById("zoomedChartCanvas");
  if (!container || !canvas) return;

  const originalCanvas = document.getElementById(chartId);
  if (!originalCanvas) return;

  let sourceChart = null;
  for (let id in Chart.instances) {
    if (Chart.instances[id].canvas.id === chartId) {
      sourceChart = Chart.instances[id];
      break;
    }
  }

  if (!sourceChart) return;
  
  container.style.display = "block";
  container.scrollIntoView({ behavior: 'smooth', block: 'center' });

  if (zoomedChartInstance) {
    zoomedChartInstance.destroy();
  }

  const config = {
    type: sourceChart.config.type,
    data: JSON.parse(JSON.stringify(sourceChart.config.data)),
    options: JSON.parse(JSON.stringify(sourceChart.config.options))
  };

  if (config.options.plugins && config.options.plugins.legend) {
    config.options.plugins.legend.display = true;
    if (config.options.plugins.legend.labels) {
      config.options.plugins.legend.labels.font = { size: 14 };
    }
  }
  config.options.maintainAspectRatio = false;
  config.options.responsive = true;

  zoomedChartInstance = new Chart(canvas, config);
}

function closeChartZoom() {
  document.getElementById("chartZoomInlineContainer").style.display = "none";
  if (zoomedChartInstance) {
    zoomedChartInstance.destroy();
    zoomedChartInstance = null;
  }
}

// Dynamic Multi-Chart Board Logic
window.addToDynamicBoard = function(chartId, title) {
  const board = document.getElementById('dynamicChartBoard');
  if (!board) return;
  
  const idPrefix = 'board_' + chartId;
  
  // Prevent duplicate additions
  if (document.getElementById(idPrefix + '_wrap')) {
    const existing = document.getElementById(idPrefix + '_wrap').parentElement;
    existing.style.transform = 'scale(1.02)';
    existing.style.boxShadow = '0 0 20px rgba(102,126,234,0.5)';
    existing.style.transition = 'all 0.4s';
    setTimeout(() => {
      existing.style.transform = '';
      existing.style.boxShadow = '';
    }, 400);
    existing.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  
  const container = document.createElement('div');
  container.className = 'chart-card';
  container.style.position = 'relative';
  container.style.width = 'calc(50% - 10px)'; 
  container.style.minWidth = '350px';
  container.style.height = '400px';
  container.style.marginTop = '0';
  
  container.innerHTML = `
    <h3 style="font-size:14px; margin:0;"><i class="fas fa-th-large"></i> ${title}</h3>
    <button class="btn-action btn-remove" onclick="this.parentElement.remove()"><i class="fas fa-times"></i> Remove</button>
    <div style="padding-top:10px; width:100%; height:calc(100% - 30px);" id="${idPrefix}_wrap"></div>
  `;
  
  board.prepend(container); // add to top
  
  const wrap = document.getElementById(`${idPrefix}_wrap`);
  
  if (chartId === 'heatmap') {
    wrap.innerHTML = `<div id="${idPrefix}_map" style="width:100%; height:100%; border-radius:8px; background:#fafafa;"></div>`;
    setTimeout(() => {
      const newMap = L.map(`${idPrefix}_map`, {
        center: [25.6, 85.6],
        zoom: 6,
        layers: [L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { attribution: "Tiles © Esri", maxZoom: 19 })]
      });
      if (currentGeojsonLayerMini) {
        const clonedLayer = L.geoJSON(currentGeojsonLayerMini.toGeoJSON(), {
          style: currentGeojsonLayerMini.options.style
        }).addTo(newMap);
        newMap.fitBounds(clonedLayer.getBounds(), { padding: [10, 10] });
      }
    }, 100);
  } else {
    wrap.innerHTML = `<canvas id="${idPrefix}_canvas"></canvas>`;
    
    // Find the chart instance
    let sourceChart = null;
    for (let id in Chart.instances) {
      if (Chart.instances[id].canvas.id === chartId) {
        sourceChart = Chart.instances[id];
        break;
      }
    }
    
    if (sourceChart) {
      setTimeout(() => {
        new Chart(document.getElementById(`${idPrefix}_canvas`), {
          type: sourceChart.config.type,
          data: JSON.parse(JSON.stringify(sourceChart.config.data)),
          options: {
            ...JSON.parse(JSON.stringify(sourceChart.config.options)),
            responsive: true,
            maintainAspectRatio: false
          }
        });
      }, 50);
    }
  }
};

window.toggleDarkMode = function() {
  document.body.classList.toggle('dark-mode');
  const isDark = document.body.classList.contains('dark-mode');
  const checkbox = document.getElementById('darkModeCheckbox');
  if (checkbox) {
    checkbox.checked = isDark;
  }
  if (typeof setWarningTypeFilter === 'function') {
    setWarningTypeFilter(warningTypeFilter);
  }
};

window.changeTheme = function(themeName) {
  // Remove any existing theme classes
  document.body.classList.remove('dark-mode'); document.body.className = document.body.className.replace(/\btheme-\S+/g, '');
  // Add the new theme class
  document.body.classList.add(themeName);
  
  // Close the dropdown
  const dropdown = document.getElementById('themeDropdown');
  if (dropdown) {
    dropdown.classList.remove('show-themes');
  }
};

// Chatbot logic moved to js/ai_assistant.js

// Feature 7: Custom PDF Report Builder
window.generatePremiumPDF = function() {
  if (typeof html2pdf === 'undefined') {
    alert("PDF library is still loading. Please try again in a few seconds.");
    return;
  }
  showLoading();
  const el = document.querySelector('.wr-main');
  const opt = {
    margin:       [0.5, 0.2, 0.5, 0.2],
    filename:     'SWFC_Premium_Report.pdf',
    image:        { type: 'jpeg', quality: 0.98 },
    html2canvas:  { scale: 2, useCORS: true, logging: false },
    jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
  };
  
  // Temporarily fix map sizing for PDF
  const mapEl = document.getElementById('districtHeatmapCard');
  const oldStyle = mapEl ? mapEl.style.cssText : '';
  if (mapEl) {
    mapEl.style.maxHeight = '600px';
    mapEl.style.overflow = 'hidden';
  }
  
  html2pdf().set(opt).from(el).save().then(() => {
    if (mapEl) mapEl.style.cssText = oldStyle;
    hideLoading();
  });
};

// Hook into renderTable to ensure highlights are applied on every table render
if (typeof window.renderTable === 'function') {
  const _origRenderTable = window.renderTable;
  window.renderTable = function(records) {
    _origRenderTable(records);
    const q = document.getElementById("uniSearch")?.value || "";
    if (q) {
      setTimeout(() => highlightSearchTerms(q), 100);
    }
  };
}

// ═══════════════ #17 CALENDAR DAY PREVIEW & BIHAR MAP ANIMATION PLAYER ═══════════════
let _calDayRecords = [];
let _calDayIndex = 0;
let _calDayIsPlaying = false;
let _calDayTimer = null;
let _calDaySpeed = 900;
let _calDayCurrentDate = "";
let _calDayCurrentView = "map"; // 'map', 'split', 'list'
let _calDayLeafletMap = null;
let _calDayGeojsonData = null;
let _calDayGeojsonLayer = null;
let _calDayBaseLayers = {};
let _calDayCurrentBaseLayer = "satellite";

// Layer Modes: 'polygon' (Default) vs 'district'
let _calDayLayerMode = "polygon";
let _calDayShowCoveredBlocks = true; // Separate Covered Blocks Toggle (Default active)
let _calDayPolygonGroup = null;
let _calDayBlocksGeojsonData = null;
let _calDayBlocksIndexed = null;
let _calDayBlocksLayer = null;
let _calDayIsLoadingBlocks = false;
let _calDayDistrictRepeatCounts = {};
let _calDayHudIsOpen = false; // Hidden by default as requested

// Flexible District Name Matcher
function calDayMatchDistrict(name1, name2) {
  if (!name1 || !name2) return false;
  const n1 = String(name1).trim().toUpperCase();
  const n2 = String(name2).trim().toUpperCase();
  if (n1 === n2 || n1.includes(n2) || n2.includes(n1)) return true;
  const aliases = [
    ["JEHANABAD", "JAHANABAD"],
    ["MUNGER", "MONGHYR"],
    ["PURNIA", "PURNEA"],
    ["KAIMUR (BHABUA)", "BHABUA"],
    ["KAIMUR", "BHABUA"],
    ["WEST CHAMPARAN", "PASHCHIM CHAMPARAN"],
    ["EAST CHAMPARAN", "PURBI CHAMPARAN"],
    ["SHEOHAR", "SHIVHAR"]
  ];
  for (let [a, b] of aliases) {
    if ((n1 === a && n2 === b) || (n1 === b && n2 === a)) return true;
  }
  return false;
}

// Severity color mapping
function calDayGetSeverityColor(lvl) {
  const s = String(lvl || "").toLowerCase();
  if (s.includes("red")) return "#ef4444";
  if (s.includes("orange")) return "#f97316";
  if (s.includes("yellow")) return "#eab308";
  if (s.includes("green")) return "#10b981";
  return "#3b82f6";
}

// Severity priority for cumulative history (Red > Orange > Yellow > Green)
function calDayGetSeverityRank(lvl) {
  const s = String(lvl || "").toLowerCase();
  if (s.includes("red")) return 4;
  if (s.includes("orange")) return 3;
  if (s.includes("yellow")) return 2;
  if (s.includes("green")) return 1;
  return 0;
}

// Compute district repeat counts across the entire day
function calDayComputeDistrictCounts() {
  const counts = {};
  (_calDayRecords || []).forEach((r) => {
    const raw = r.districts_en || r.districts || "";
    const dists = raw.split(",").map((d) => d.trim().toUpperCase()).filter(Boolean);
    dists.forEach((d) => {
      counts[d] = (counts[d] || 0) + 1;
    });
  });
  _calDayDistrictRepeatCounts = counts;
  return counts;
}

// Get total repeat count for a district
function calDayGetDistrictRepeatCount(distName) {
  if (!_calDayDistrictRepeatCounts || !distName) return 0;
  let total = 0;
  for (const [wDist, cnt] of Object.entries(_calDayDistrictRepeatCounts)) {
    if (calDayMatchDistrict(distName, wDist)) {
      total += cnt;
    }
  }
  return total;
}

// ═══════════════ BIHAR 38 DISTRICTS METADATA & MULTI-SELECTION STATE ═══════════════
const BIHAR_DISTRICT_META = {
  ARARIA: { id: 1, en: "Araria", hi: "अररिया", regKey: "ne", regHi: "उत्तर-पूर्व", regEn: "North-East", color: "#7b1fa2", totalBlocks: 9 },
  ARWAL: { id: 2, en: "Arwal", hi: "अरवल", regKey: "sw", regHi: "दक्षिण-पश्चिम", regEn: "South-West", color: "#e53935", totalBlocks: 5 },
  AURANGABAD: { id: 3, en: "Aurangabad", hi: "औरंगाबाद", regKey: "sw", regHi: "दक्षिण-पश्चिम", regEn: "South-West", color: "#e53935", totalBlocks: 11 },
  BANKA: { id: 4, en: "Banka", hi: "बांका", regKey: "se", regHi: "दक्षिण-पूर्व", regEn: "South-East", color: "#6d4c41", totalBlocks: 11 },
  BEGUSARAI: { id: 5, en: "Begusarai", hi: "बेगूसराय", regKey: "sc", regHi: "दक्षिण-मध्य", regEn: "South-Central", color: "#f57f17", totalBlocks: 18 },
  BHABUA: { id: 6, en: "Kaimur (Bhabua)", hi: "भभुआ (कैमूर)", regKey: "sw", regHi: "दक्षिण-पश्चिम", regEn: "South-West", color: "#e53935", totalBlocks: 11 },
  KAIMUR: { id: 6, en: "Kaimur (Bhabua)", hi: "कैमूर", regKey: "sw", regHi: "दक्षिण-पश्चिम", regEn: "South-West", color: "#e53935", totalBlocks: 11 },
  "KAIMUR (BHABUA)": { id: 6, en: "Kaimur (Bhabua)", hi: "कैमूर (भभुआ)", regKey: "sw", regHi: "दक्षिण-पश्चिम", regEn: "South-West", color: "#e53935", totalBlocks: 11 },
  BHAGALPUR: { id: 7, en: "Bhagalpur", hi: "भागलपुर", regKey: "se", regHi: "दक्षिण-पूर्व", regEn: "South-East", color: "#6d4c41", totalBlocks: 16 },
  BHOJPUR: { id: 8, en: "Bhojpur", hi: "भोजपुर", regKey: "sw", regHi: "दक्षिण-पश्चिम", regEn: "South-West", color: "#e53935", totalBlocks: 14 },
  BUXAR: { id: 9, en: "Buxar", hi: "बक्सर", regKey: "sw", regHi: "दक्षिण-पश्चिम", regEn: "South-West", color: "#e53935", totalBlocks: 11 },
  DARBHANGA: { id: 10, en: "Darbhanga", hi: "दरभंगा", regKey: "nc", regHi: "उत्तर-मध्य", regEn: "North-Central", color: "#1976d2", totalBlocks: 18 },
  "EAST CHAMPARAN": { id: 11, en: "East Champaran", hi: "पूर्वी चंपारण", regKey: "nw", regHi: "उत्तर-पश्चिम", regEn: "North-West", color: "#00897b", totalBlocks: 27 },
  "PURBA CHAMPARAN": { id: 11, en: "East Champaran", hi: "पूर्वी चंपारण", regKey: "nw", regHi: "उत्तर-पश्चिम", regEn: "North-West", color: "#00897b", totalBlocks: 27 },
  "PURBI CHAMPARAN": { id: 11, en: "East Champaran", hi: "पूर्वी चंपारण", regKey: "nw", regHi: "उत्तर-पश्चिम", regEn: "North-West", color: "#00897b", totalBlocks: 27 },
  GAYA: { id: 12, en: "Gaya", hi: "गया", regKey: "sc", regHi: "दक्षिण-मध्य", regEn: "South-Central", color: "#f57f17", totalBlocks: 24 },
  GOPALGANJ: { id: 13, en: "Gopalganj", hi: "गोपालगंज", regKey: "nw", regHi: "उत्तर-पश्चिम", regEn: "North-West", color: "#00897b", totalBlocks: 14 },
  JAHANABAD: { id: 14, en: "Jahanabad", hi: "जहानाबाद", regKey: "sw", regHi: "दक्षिण-पश्चिम", regEn: "South-West", color: "#e53935", totalBlocks: 7 },
  JEHANABAD: { id: 14, en: "Jahanabad", hi: "जहानाबाद", regKey: "sw", regHi: "दक्षिण-पश्चिम", regEn: "South-West", color: "#e53935", totalBlocks: 7 },
  JAMUI: { id: 15, en: "Jamui", hi: "जमुई", regKey: "se", regHi: "दक्षिण-पूर्व", regEn: "South-East", color: "#6d4c41", totalBlocks: 10 },
  KATIHAR: { id: 16, en: "Katihar", hi: "कटिहार", regKey: "ne", regHi: "उत्तर-पूर्व", regEn: "North-East", color: "#7b1fa2", totalBlocks: 16 },
  KHAGARIA: { id: 17, en: "Khagaria", hi: "खगड़िया", regKey: "sc", regHi: "दक्षिण-मध्य", regEn: "South-Central", color: "#f57f17", totalBlocks: 7 },
  KISHANGANJ: { id: 18, en: "Kishanganj", hi: "किशनगंज", regKey: "ne", regHi: "उत्तर-पूर्व", regEn: "North-East", color: "#7b1fa2", totalBlocks: 7 },
  LAKHISARAI: { id: 19, en: "Lakhisarai", hi: "लखीसराय", regKey: "sc", regHi: "दक्षिण-मध्य", regEn: "South-Central", color: "#f57f17", totalBlocks: 7 },
  MADHEPURA: { id: 20, en: "Madhepura", hi: "मधेपुरा", regKey: "ne", regHi: "उत्तर-पूर्व", regEn: "North-East", color: "#7b1fa2", totalBlocks: 13 },
  MADHUBANI: { id: 21, en: "Madhubani", hi: "मधुबनी", regKey: "nc", regHi: "उत्तर-मध्य", regEn: "North-Central", color: "#1976d2", totalBlocks: 21 },
  MONGHYR: { id: 22, en: "Munger", hi: "मुंगेर", regKey: "se", regHi: "दक्षिण-पूर्व", regEn: "South-East", color: "#6d4c41", totalBlocks: 9 },
  MUNGER: { id: 22, en: "Munger", hi: "मुंगेर", regKey: "se", regHi: "दक्षिण-पूर्व", regEn: "South-East", color: "#6d4c41", totalBlocks: 9 },
  MUZAFFARPUR: { id: 23, en: "Muzaffarpur", hi: "मुजफ्फरपुर", regKey: "nc", regHi: "उत्तर-मध्य", regEn: "North-Central", color: "#1976d2", totalBlocks: 16 },
  NALANDA: { id: 24, en: "Nalanda", hi: "नालंदा", regKey: "sc", regHi: "दक्षिण-मध्य", regEn: "South-Central", color: "#f57f17", totalBlocks: 20 },
  NAWADA: { id: 25, en: "Nawada", hi: "नवादा", regKey: "sc", regHi: "दक्षिण-मध्य", regEn: "South-Central", color: "#f57f17", totalBlocks: 14 },
  PATNA: { id: 26, en: "Patna", hi: "पटना", regKey: "sc", regHi: "दक्षिण-मध्य", regEn: "South-Central", color: "#f57f17", totalBlocks: 23 },
  PURNEA: { id: 27, en: "Purnea", hi: "पूर्णिया", regKey: "ne", regHi: "उत्तर-पूर्व", regEn: "North-East", color: "#7b1fa2", totalBlocks: 14 },
  PURNIA: { id: 27, en: "Purnea", hi: "पूर्णिया", regKey: "ne", regHi: "उत्तर-पूर्व", regEn: "North-East", color: "#7b1fa2", totalBlocks: 14 },
  ROHTAS: { id: 28, en: "Rohtas", hi: "रोहतास", regKey: "sw", regHi: "दक्षिण-पश्चिम", regEn: "South-West", color: "#e53935", totalBlocks: 19 },
  SAHARSA: { id: 29, en: "Saharsa", hi: "सहरसा", regKey: "ne", regHi: "उत्तर-पूर्व", regEn: "North-East", color: "#7b1fa2", totalBlocks: 10 },
  SAMASTIPUR: { id: 30, en: "Samastipur", hi: "समस्तीपुर", regKey: "nc", regHi: "उत्तर-मध्य", regEn: "North-Central", color: "#1976d2", totalBlocks: 20 },
  SARAN: { id: 31, en: "Saran", hi: "सारण", regKey: "nw", regHi: "उत्तर-पश्चिम", regEn: "North-West", color: "#00897b", totalBlocks: 20 },
  SHEIKHPURA: { id: 32, en: "Sheikhpura", hi: "शेखपुरा", regKey: "sc", regHi: "दक्षिण-मध्य", regEn: "South-Central", color: "#f57f17", totalBlocks: 6 },
  SHEOHAR: { id: 33, en: "Sheohar", hi: "शिवहर", regKey: "nc", regHi: "उत्तर-मध्य", regEn: "North-Central", color: "#1976d2", totalBlocks: 5 },
  SITAMARHI: { id: 34, en: "Sitamarhi", hi: "सीतामढ़ी", regKey: "nc", regHi: "उत्तर-मध्य", regEn: "North-Central", color: "#1976d2", totalBlocks: 17 },
  SIWAN: { id: 35, en: "Siwan", hi: "सिवान", regKey: "nw", regHi: "उत्तर-पश्चिम", regEn: "North-West", color: "#00897b", totalBlocks: 19 },
  SUPAUL: { id: 36, en: "Supaul", hi: "सुपौल", regKey: "ne", regHi: "उत्तर-पूर्व", regEn: "North-East", color: "#7b1fa2", totalBlocks: 11 },
  VAISHALI: { id: 37, en: "Vaishali", hi: "वैशाली", regKey: "sc", regHi: "दक्षिण-मध्य", regEn: "South-Central", color: "#f57f17", totalBlocks: 16 },
  "WEST CHAMPARAN": { id: 38, en: "West Champaran", hi: "पश्चिम चंपारण", regKey: "nw", regHi: "उत्तर-पश्चिम", regEn: "North-West", color: "#00897b", totalBlocks: 18 },
  "PASHCHIM CHAMPARAN": { id: 38, en: "West Champaran", hi: "पश्चिम चंपारण", regKey: "nw", regHi: "उत्तर-पश्चिम", regEn: "North-West", color: "#00897b", totalBlocks: 18 }
};

let _calDaySelectedIndices = new Set();
let _calDayCurrentTableRecords = [];
window.calDaySummaryLang = "hi";
window.calDaySummarySort = { col: "district", dir: "asc" };

// Open Day Preview Modal & Animation Player
function openCalDayPlayer(dateStr) {
  _calDayCurrentDate = dateStr;

  // Format Date for Title
  let formattedDate = dateStr;
  try {
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      const dObj = new Date(parts[0], parts[1] - 1, parts[2]);
      if (!isNaN(dObj.getTime())) {
        formattedDate = dObj.toLocaleDateString("en-US", {
          day: "numeric",
          month: "short",
          year: "numeric"
        });
      }
    }
  } catch (e) {}

  const titleEl = document.getElementById("calDayPlayerTitle");
  if (titleEl) {
    titleEl.textContent = `Bihar Warnings - ${formattedDate}`;
  }

  // 1. Resilient local records pool search for instant feedback
  let pool = [];
  if (window._calHeatmapAllRecords && window._calHeatmapAllRecords.length > 0) {
    pool = window._calHeatmapAllRecords;
  } else if (window.allRecords && window.allRecords.length > 0) {
    pool = window.allRecords;
  } else if (typeof allRecords !== "undefined" && Array.isArray(allRecords) && allRecords.length > 0) {
    pool = allRecords;
  } else if (window.currentMapRecords && window.currentMapRecords.length > 0) {
    pool = window.currentMapRecords;
  }

  if (!pool || pool.length === 0) {
    try {
      pool = JSON.parse(localStorage.getItem("local_warnings") || "[]");
    } catch (e) {}
  }

  // Filter records matching selected date
  const records = (pool || []).filter((r) => {
    const t = String(r.issue_time || r.date || r.created_at || "").trim();
    if (t.startsWith(dateStr) || t.slice(0, 10) === dateStr) return true;
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      const alt = `${parts[2]}-${parts[1]}-${parts[0]}`;
      if (t.startsWith(alt) || t.slice(0, 10) === alt) return true;
    }
    return false;
  });

  // Sort chronologically ascending
  records.sort((a, b) => {
    const ta = String(a.issue_time || a.date || "");
    const tb = String(b.issue_time || b.date || "");
    return ta.localeCompare(tb);
  });

  _calDayRecords = records;
  _calDaySelectedIndices.clear();

  if (!window.calDayBlockHindiMap) {
    fetch("data/bihar_blocks_hindi.json")
      .then((r) => r.json())
      .then((d) => {
        window.calDayBlockHindiMap = d;
      })
      .catch(() => {});
  }

  calDayComputeDistrictCounts();
  _calDayIndex = 0;
  if (_calDayIsPlaying) {
    calDayPause();
  }

  const overlay = document.getElementById("calDayPlayerOverlay");
  const totalBadge = document.getElementById("calDayTotalBadge");
  const progress = document.getElementById("calDayPlayerProgress");
  const counter = document.getElementById("calDayCounter");
  const timeStart = document.getElementById("calTimeStart");
  const timeEnd = document.getElementById("calTimeEnd");
  const playBtn = document.getElementById("calDayPlayBtn");

  if (totalBadge) {
    totalBadge.textContent = `${records.length} Warnings`;
    totalBadge.style.background = records.length > 0 ? "rgba(255,255,255,0.25)" : "rgba(148,163,184,0.4)";
  }

  if (progress) {
    progress.min = 0;
    progress.max = Math.max(0, records.length - 1);
    progress.value = 0;
  }

  if (counter) {
    counter.textContent = records.length > 0 ? `1 / ${records.length}` : "0 / 0";
  }

  if (records.length > 0) {
    const t1 = String(records[0].issue_time || "").split(" ")[1] || "00:00";
    const t2 = String(records[records.length - 1].issue_time || "").split(" ")[1] || "23:59";
    if (timeStart) timeStart.textContent = t1.slice(0, 5);
    if (timeEnd) timeEnd.textContent = t2.slice(0, 5);
    if (playBtn) playBtn.disabled = false;
  } else {
    if (timeStart) timeStart.textContent = "00:00";
    if (timeEnd) timeEnd.textContent = "23:59";
    if (playBtn) playBtn.disabled = true;
  }

  // Populate list cards
  calDayRenderListCards(records, dateStr);

  // Initialize Bihar Map
  calDayInitMap();

  // Switch to Map View & Layer Mode Polygons by default
  calDaySwitchView("map");
  calDaySwitchLayerMode("polygon");

  // Step to initial frame
  calDayStep(0);

  // Set HUD to hidden by default as requested
  calDayToggleHUD(false);

  // Show overlay
  if (overlay) {
    overlay.classList.add("open");
  }

  // Invalidate map size after animation
  setTimeout(() => {
    if (_calDayLeafletMap) {
      _calDayLeafletMap.invalidateSize();
      if (_calDayGeojsonLayer) {
        try {
          const bounds = _calDayGeojsonLayer.getBounds();
          if (bounds.isValid()) {
            _calDayLeafletMap.fitBounds(bounds, { padding: [15, 15] });
          }
        } catch (e) {}
      }
    }
  }, 220);

  // 2. Fetch full records WITH polygon_geojson from backend API
  fetch(`api/get_warnings.php?date_from=${dateStr}&date_to=${dateStr}&limit=500`)
    .then((res) => res.json())
    .then((data) => {
      if (data && Array.isArray(data.records) && data.records.length > 0) {
        const apiRecords = data.records;
        apiRecords.sort((a, b) => {
          const ta = String(a.issue_time || a.date || "");
          const tb = String(b.issue_time || b.date || "");
          return ta.localeCompare(tb);
        });

        _calDayRecords = apiRecords;
        calDayComputeDistrictCounts();

        if (totalBadge) totalBadge.textContent = `${apiRecords.length} Warnings`;
        if (progress) progress.max = Math.max(0, apiRecords.length - 1);
        if (counter) counter.textContent = `${_calDayIndex + 1} / ${apiRecords.length}`;

        calDayRenderListCards(apiRecords, dateStr);
        calDayApplyDisplayState();
      }
    })
    .catch((err) => console.warn("Day Player: Could not fetch polygon data", err));
}

// Render cards list
function calDayRenderListCards(records, dateStr) {
  const body = document.getElementById("calDayPlayerBody");
  if (!body) return;

  // Split View Right Header Toolbar Sync
  const selectAllChk = document.getElementById("calDaySelectAllChk");
  const selectAllText = document.getElementById("calDaySelectAllText");
  if (selectAllText) {
    selectAllText.textContent = `Select All (${records.length})`;
  }
  if (selectAllChk) {
    selectAllChk.checked = _calDaySelectedIndices.size === records.length && records.length > 0;
  }
  calDayUpdateSelectionToolbar();

  if (records.length === 0) {
    body.innerHTML = `
      <div style="text-align:center;padding:45px 20px;color:#94a3b8;">
        <i class="fas fa-sun" style="font-size:38px;margin-bottom:12px;color:#f59e0b;display:block;"></i>
        <div style="font-size:15px;font-weight:700;color:#1e293b;">Normal Weather on ${dateStr}</div>
        <div style="font-size:12px;margin-top:6px;color:#64748b;">No active weather warnings recorded for Bihar on this day.</div>
      </div>`;
    return;
  }

  body.innerHTML = records
    .map((r, i) => {
      const isSelected = _calDaySelectedIndices.has(i);
      const color = calDayGetSeverityColor(r.warning_level || r.level);
      const levelName = r.warning_level || r.level || "Warning";
      const time = r.issue_time ? String(r.issue_time).replace("T", " ") : "N/A";
      const valid = r.valid_until ? ` &rarr; Valid until: ${String(r.valid_until).replace("T", " ")}` : "";
      const phen = r.phenomena_en || r.phenomena || "N/A";
      const phenHi = r.phenomena_hi ? ` <span style="opacity:0.75;">(${r.phenomena_hi})</span>` : "";
      const dists = r.districts_en || r.districts || "N/A";
      const blocks = r.blocks_en || r.blocks || r.blocks_covered || "";
      const actions = r.advice_en || r.guidance_en || r.action || "";
      const hasPoly = !!(r.polygon_geojson && r.polygon_geojson.length > 20);

      return `
        <div class="cal-player-card ${isSelected ? 'is-selected' : ''}" id="calCard_${i}" data-index="${i}" onclick="calDayStep(${i})">
          <div class="cal-card-header">
            <label class="cal-card-chk-wrap" onclick="event.stopPropagation();" title="Select warning for combined table/map">
              <input type="checkbox" class="cal-card-chk" id="calCardChk_${i}" data-index="${i}" onchange="calDayOnCardCheckChange(${i}, this.checked)" ${isSelected ? "checked" : ""} />
            </label>
            <span class="cal-card-badge" style="background:${color};">${levelName}</span>
            ${hasPoly ? `<span style="font-size:10px;font-weight:700;background:rgba(99,102,241,0.15);color:#6366f1;padding:2px 6px;border-radius:4px;"><i class="fas fa-draw-polygon"></i> Polygon</span>` : ""}
            <span style="font-size:12px;font-weight:700;color:#64748b;"><i class="far fa-clock"></i> ${time}${valid}</span>
            <span style="font-size:11px;font-weight:700;color:#94a3b8;">#${i + 1}</span>
            <button type="button" class="cal-card-tbl-btn" onclick="calDayOpenSingleCardTable(${i}, event)" title="View Affected Areas Table for this warning">
              <i class="fas fa-table"></i> Table
            </button>
          </div>
          <div style="font-size:14px;font-weight:700;color:#1e293b;margin:4px 0;">
            <i class="fas fa-bolt" style="color:#f59e0b;margin-right:6px;"></i>${phen}${phenHi}
          </div>
          <div style="font-size:12px;color:#475569;margin-top:4px;">
            <b>Districts:</b> <span style="color:#0284c7;">${dists}</span>
          </div>
          ${
            blocks
              ? `<div style="font-size:11px;color:#64748b;margin-top:2px;"><b>Blocks:</b> ${blocks}</div>`
              : ""
          }
          ${
            actions
              ? `<div style="font-size:11px;color:#059669;margin-top:4px;background:rgba(16,185,129,0.08);padding:4px 8px;border-radius:6px;"><b>Action:</b> ${actions}</div>`
              : ""
          }
        </div>
      `;
    })
    .join("");
}

// Initialize Leaflet Map for Day Player
function calDayInitMap() {
  const el = document.getElementById("calDayPlayerMap");
  if (!el || typeof L === "undefined") return;

  if (!_calDayLeafletMap) {
    const satelliteLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      { attribution: "Tiles © Esri", maxZoom: 19 }
    );
    const streetLayer = L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      { attribution: "© OpenStreetMap contributors", maxZoom: 19 }
    );
    const lightLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      { attribution: "Tiles © Esri", maxZoom: 16 }
    );
    const darkLayer = L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
      { attribution: "© CartoDB", maxZoom: 19 }
    );

    _calDayBaseLayers = {
      satellite: satelliteLayer,
      street: streetLayer,
      light: lightLayer,
      dark: darkLayer
    };

    _calDayLeafletMap = L.map("calDayPlayerMap", {
      center: [25.6, 85.6],
      zoom: 7,
      zoomControl: true,
      scrollWheelZoom: true,
      layers: [satelliteLayer]
    });

    _calDayPolygonGroup = L.layerGroup().addTo(_calDayLeafletMap);
    _calDayBlocksLayer = L.layerGroup().addTo(_calDayLeafletMap);
    calDayLoadBlocksGeoJSON();
  }

  // Load District GeoJSON if not yet loaded
  if (!_calDayGeojsonData) {
    const paths = [
      "geojson/bihar_districts.geojson",
      "geojson/Bihar_Districts.geojson"
    ];
    const tryLoad = (idx) => {
      if (idx >= paths.length) {
        console.error("Day Player: Could not load Bihar GeoJSON");
        return;
      }
      fetch(paths[idx])
        .then((r) => {
          if (!r.ok) return tryLoad(idx + 1);
          return r.json();
        })
        .then((data) => {
          if (!data) return;
          if (typeof proj4 !== "undefined" && data.features && data.features.length > 0) {
            const sample = getSampleCoord(data.features[0].geometry.coordinates);
            if (sample && sample[0] > 180) {
              data.features.forEach((f) => {
                f.geometry.coordinates = convertCoordinates(f.geometry.coordinates);
              });
            }
          }
          _calDayGeojsonData = data;
          calDayBuildGeojsonLayer();
          calDayApplyDisplayState();
        })
        .catch(() => tryLoad(idx + 1));
    };
    tryLoad(0);
  } else if (!_calDayGeojsonLayer) {
    calDayBuildGeojsonLayer();
  }
}

// Build Leaflet GeoJSON layer with district metadata
function calDayBuildGeojsonLayer() {
  if (!_calDayLeafletMap || !_calDayGeojsonData) return;
  if (_calDayGeojsonLayer) {
    _calDayLeafletMap.removeLayer(_calDayGeojsonLayer);
  }

  const showLabels = document.getElementById("calDayShowLabels")?.checked;
  const showRepeat = document.getElementById("calDayShowRepeatCount")?.checked !== false;

  _calDayGeojsonLayer = L.geoJSON(_calDayGeojsonData, {
    style: () => ({
      fillColor: "#94a3b8",
      weight: 1.2,
      color: "#ffffff",
      opacity: 0.9,
      fillOpacity: 0.28
    }),
    onEachFeature: (feature, layer) => {
      let name = (
        feature.properties.Dist_Name ||
        feature.properties.D_NAME ||
        feature.properties.name ||
        feature.properties.NAME ||
        ""
      ).toUpperCase().replace(/_/g, " ");

      layer._distName = name;

      const repeatCnt = calDayGetDistrictRepeatCount(name);
      let labelHtml = `<b>${name}</b>`;
      if (showRepeat && repeatCnt > 1) {
        labelHtml += `<span class="dist-repeat-badge" title="Warned ${repeatCnt} times today">${repeatCnt}&times;</span>`;
      }

      layer.bindTooltip(labelHtml, {
        permanent: !!showLabels,
        direction: "center",
        className: "dist-label-tag"
      });

      layer.on("click", () => {
        if (_calDayRecords && _calDayRecords.length > 0) {
          const matchIdx = _calDayRecords.findIndex((r) =>
            calDayMatchDistrict(name, r.districts_en || r.districts || "")
          );
          if (matchIdx !== -1) {
            calDayStep(matchIdx);
          }
        }
      });
    }
  }).addTo(_calDayLeafletMap);

  try {
    const bounds = _calDayGeojsonLayer.getBounds();
    if (bounds.isValid()) {
      _calDayLeafletMap.fitBounds(bounds, { padding: [15, 15] });
    }
  } catch (e) {}
}

// ─── Fast Spatial Intersection Algorithms for Covered Blocks ───
function calDayPointInPolygon(pt, ring) {
  const x = pt[0], y = pt[1];
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersect = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function calDayGetBBox(ring) {
  let minX = 180, maxX = -180, minY = 90, maxY = -90;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    if (p[0] < minX) minX = p[0];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
  }
  return [minX, minY, maxX, maxY];
}

function calDayBBoxesOverlap(b1, b2) {
  return !(b1[2] < b2[0] || b1[0] > b2[2] || b1[3] < b2[1] || b1[1] > b2[3]);
}

function calDayGetCentroid(ring) {
  let sx = 0, sy = 0;
  for (let i = 0; i < ring.length; i++) {
    sx += ring[i][0];
    sy += ring[i][1];
  }
  return [sx / ring.length, sy / ring.length];
}

// Index Bihar Subdistricts (534 Blocks) with precomputed bboxes and centroids
function calDayIndexBlocksGeoJSON(data) {
  if (!data || !data.features) return [];
  const indexed = [];
  data.features.forEach((feat) => {
    if (!feat.geometry || !feat.geometry.coordinates) return;
    const geomType = feat.geometry.type;
    const rings = geomType === "Polygon" ? [feat.geometry.coordinates[0]] : feat.geometry.coordinates.map((c) => c[0]);
    const bboxes = rings.map((r) => calDayGetBBox(r));
    const centroids = rings.map((r) => calDayGetCentroid(r));
    indexed.push({
      feature: feat,
      sdtname: String(feat.properties.sdtname || "").trim(),
      dtname: String(feat.properties.dtname || "").trim().toUpperCase(),
      rings,
      bboxes,
      centroids
    });
  });
  return indexed;
}

// Accurately compute ONLY the blocks covered inside the warning polygon geometry
function calDayGetCoveredBlocksForRecord(r) {
  if (!_calDayBlocksIndexed || _calDayBlocksIndexed.length === 0 || !r) return [];

  const explicitBlocks = String(r.blocks_en || r.blocks || r.blocks_covered || "").toUpperCase();
  const explicitArr = explicitBlocks.split(/[,;\n]+/).map((b) => b.trim()).filter((b) => b.length > 2);

  // Extract polygon rings from polygon_geojson
  const polyRings = [];
  let polyGeo = r.polygon_geojson;
  if (polyGeo) {
    let parsed = null;
    if (typeof polyGeo === "string") {
      try {
        parsed = JSON.parse(polyGeo);
      } catch (e) {
        parsed = null;
      }
    } else if (typeof polyGeo === "object") {
      parsed = polyGeo;
    }

    if (parsed) {
      const feats = parsed.features || (parsed.type === "Feature" ? [parsed] : [{ geometry: parsed }]);
      feats.forEach((f) => {
        if (!f.geometry || !f.geometry.coordinates) return;
        if (f.geometry.type === "Polygon") {
          polyRings.push(f.geometry.coordinates[0]);
        } else if (f.geometry.type === "MultiPolygon") {
          f.geometry.coordinates.forEach((mp) => polyRings.push(mp[0]));
        }
      });
    }
  }

  const polyBBoxes = polyRings.map((rg) => calDayGetBBox(rg));
  const covered = [];
  const seenNames = new Set();

  _calDayBlocksIndexed.forEach((item) => {
    const blockUpper = item.sdtname.toUpperCase();
    if (seenNames.has(blockUpper)) return;

    // 1. Check if explicitly mentioned in warning blocks text
    if (explicitArr.length > 0 && explicitArr.some((eb) => blockUpper.includes(eb) || eb.includes(blockUpper))) {
      covered.push(item);
      seenNames.add(blockUpper);
      return;
    }

    // 2. Spatial Intersection with Warning Polygon
    if (polyRings.length === 0) return;

    for (let pIdx = 0; pIdx < polyRings.length; pIdx++) {
      const pRing = polyRings[pIdx];
      const pBBox = polyBBoxes[pIdx];

      for (let bIdx = 0; bIdx < item.rings.length; bIdx++) {
        const bBBox = item.bboxes[bIdx];
        if (!calDayBBoxesOverlap(bBBox, pBBox)) continue;

        const bRing = item.rings[bIdx];
        const bCentroid = item.centroids[bIdx];

        // Centroid in polygon test
        if (calDayPointInPolygon(bCentroid, pRing)) {
          covered.push(item);
          seenNames.add(blockUpper);
          return;
        }

        // Block sample vertices in polygon test
        const step = Math.max(1, Math.floor(bRing.length / 10));
        for (let i = 0; i < bRing.length; i += step) {
          if (calDayPointInPolygon(bRing[i], pRing)) {
            covered.push(item);
            seenNames.add(blockUpper);
            return;
          }
        }

        // Polygon vertices in block test
        for (let i = 0; i < pRing.length; i++) {
          if (calDayPointInPolygon(pRing[i], bRing)) {
            covered.push(item);
            seenNames.add(blockUpper);
            return;
          }
        }
      }
    }
  });

  return covered;
}

// Load and Index Block Level GeoJSON
function calDayLoadBlocksGeoJSON() {
  if (_calDayIsLoadingBlocks || _calDayBlocksGeojsonData) return;
  _calDayIsLoadingBlocks = true;

  fetch("geojson/BIHAR_SUBDISTRICTS.geojson")
    .then((r) => {
      if (!r.ok) throw new Error("Could not load subdistricts geojson");
      return r.json();
    })
    .then((data) => {
      _calDayBlocksGeojsonData = data;
      _calDayBlocksIndexed = calDayIndexBlocksGeoJSON(data);
      _calDayIsLoadingBlocks = false;
      calDayApplyDisplayState();
    })
    .catch((err) => {
      _calDayIsLoadingBlocks = false;
      console.error("Day Player: Failed loading block GeoJSON", err);
    });
}

// Toggle Covered Blocks Dedicated Button
function calDayToggleCoveredBlocks(forceState) {
  if (typeof forceState === "boolean") {
    _calDayShowCoveredBlocks = forceState;
  } else {
    _calDayShowCoveredBlocks = !_calDayShowCoveredBlocks;
  }

  const btn = document.getElementById("calDayCoveredBlocksToggle");
  if (btn) {
    btn.classList.toggle("active", _calDayShowCoveredBlocks);
  }

  if (_calDayShowCoveredBlocks && !_calDayBlocksGeojsonData && !_calDayIsLoadingBlocks) {
    calDayLoadBlocksGeoJSON();
  }

  calDayApplyDisplayState();
}

// Zoom and focus on a specific covered block
function calDayZoomToBlock(blockName) {
  if (!_calDayBlocksLayer) return;
  _calDayBlocksLayer.eachLayer((layer) => {
    if (layer._blockName && layer._blockName.toUpperCase() === String(blockName).toUpperCase()) {
      layer.openTooltip();
      try {
        _calDayLeafletMap.fitBounds(layer.getBounds(), { maxZoom: 11, padding: [30, 30] });
      } catch (e) {}
    }
  });
}

// Switch Map Layer Mode: 'polygon' vs 'district'
function calDaySwitchLayerMode(mode) {
  _calDayLayerMode = mode || "polygon";

  const btnPoly = document.getElementById("calLayerModePoly");
  const btnDist = document.getElementById("calLayerModeDist");

  if (btnPoly) btnPoly.classList.toggle("active", _calDayLayerMode === "polygon");
  if (btnDist) btnDist.classList.toggle("active", _calDayLayerMode === "district");

  calDayApplyDisplayState();
}

// Toggle Bottom-Right HUD Card
function calDayToggleHUD(forceState) {
  const hud = document.getElementById("calDayMapHUD");
  const btn = document.getElementById("calDayHudToggleBtn");
  if (!hud) return;

  if (typeof forceState === "boolean") {
    _calDayHudIsOpen = forceState;
  } else {
    _calDayHudIsOpen = !_calDayHudIsOpen;
  }

  if (_calDayHudIsOpen) {
    hud.classList.add("hud-open");
    if (btn) btn.style.display = "none";
  } else {
    hud.classList.remove("hud-open");
    if (btn) btn.style.display = "flex";
  }
}

// Switch between Map, Split, and List views
function calDaySwitchView(mode) {
  _calDayCurrentView = mode;

  const panel = document.getElementById("calDayPlayerPanel");
  const btnMap = document.getElementById("calViewModeMap");
  const btnSplit = document.getElementById("calViewModeSplit");
  const btnList = document.getElementById("calViewModeList");
  const mapCont = document.getElementById("calDayMapContainer");
  const listCont = document.getElementById("calDayListContainer");

  // In Split View, auto-hide bottom-right HUD card via CSS
  if (panel) {
    panel.classList.toggle("split-mode", mode === "split");
  }

  if (btnMap) btnMap.classList.toggle("active", mode === "map");
  if (btnSplit) btnSplit.classList.toggle("active", mode === "split");
  if (btnList) btnList.classList.toggle("active", mode === "list");

  if (mode === "map") {
    if (mapCont) {
      mapCont.style.display = "block";
      mapCont.style.flex = "1";
    }
    if (listCont) listCont.style.display = "none";
  } else if (mode === "split") {
    if (mapCont) {
      mapCont.style.display = "block";
      mapCont.style.flex = "1";
    }
    if (listCont) {
      listCont.style.display = "flex";
      listCont.style.width = "400px";
      listCont.style.borderLeft = "1px solid #e2e8f0";
    }
  } else if (mode === "list") {
    if (mapCont) mapCont.style.display = "none";
    if (listCont) {
      listCont.style.display = "flex";
      listCont.style.width = "100%";
      listCont.style.borderLeft = "none";
    }
  }

  setTimeout(() => {
    if (_calDayLeafletMap && (mode === "map" || mode === "split")) {
      _calDayLeafletMap.invalidateSize();
    }
  }, 100);
}

// Switch Map Base Layer
function calDaySwitchBaseLayer(type, btn) {
  if (!_calDayLeafletMap || !_calDayBaseLayers[type]) return;
  _calDayCurrentBaseLayer = type;

  Object.values(_calDayBaseLayers).forEach((layer) => {
    if (_calDayLeafletMap.hasLayer(layer)) {
      _calDayLeafletMap.removeLayer(layer);
    }
  });

  _calDayBaseLayers[type].addTo(_calDayLeafletMap);
  _calDayBaseLayers[type].bringToBack();

  const themeBar = document.getElementById("calDayMapThemeBar");
  if (themeBar) {
    themeBar.querySelectorAll(".cal-theme-btn").forEach((b) => b.classList.remove("active"));
  }
  if (btn) btn.classList.add("active");
}

// Toggle District Name Labels & Repeat Badges
function calDayToggleLabels() {
  const show = document.getElementById("calDayShowLabels")?.checked;
  const showRepeat = document.getElementById("calDayShowRepeatCount")?.checked !== false;
  if (!_calDayGeojsonLayer) return;

  _calDayGeojsonLayer.eachLayer((layer) => {
    const repeatCnt = calDayGetDistrictRepeatCount(layer._distName);
    let labelHtml = `<b>${layer._distName}</b>`;
    if (showRepeat && repeatCnt > 1) {
      labelHtml += `<span class="dist-repeat-badge" title="Warned ${repeatCnt} times today">${repeatCnt}&times;</span>`;
    }

    const tooltip = layer.getTooltip();
    if (tooltip) {
      layer.unbindTooltip();
    }
    layer.bindTooltip(labelHtml, {
      permanent: !!show,
      direction: "center",
      className: "dist-label-tag"
    });
  });
}

// Toggle Fullscreen
function calDayToggleFullscreen() {
  const panel = document.getElementById("calDayPlayerPanel");
  if (!panel) return;
  if (!document.fullscreenElement) {
    panel.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

function closeCalDayPlayer() {
  calDayPause();
  const overlay = document.getElementById("calDayPlayerOverlay");
  if (overlay) overlay.classList.remove("open");
}

function calDayTogglePlay() {
  if (_calDayIsPlaying) {
    calDayPause();
  } else {
    calDayPlay();
  }
}

function calDayPlay() {
  if (!_calDayRecords || _calDayRecords.length === 0) return;
  _calDayIsPlaying = true;
  const btn = document.getElementById("calDayPlayBtn");
  if (btn) {
    btn.innerHTML = '<i class="fas fa-pause" id="calDayPlayIcon"></i> Pause';
    btn.style.background = "linear-gradient(135deg,#e74c3c,#c0392b)";
  }

  if (_calDayIndex >= _calDayRecords.length - 1) {
    _calDayIndex = 0;
    calDayStep(0);
  }

  clearInterval(_calDayTimer);
  _calDayTimer = setInterval(() => {
    if (_calDayIndex < _calDayRecords.length - 1) {
      _calDayIndex++;
      calDayStep(_calDayIndex);
    } else {
      const isLoop = document.getElementById("calDayLoopMode")?.checked;
      if (isLoop) {
        _calDayIndex = 0;
        calDayStep(0);
      } else {
        calDayPause();
      }
    }
  }, _calDaySpeed);
}

function calDayPause() {
  _calDayIsPlaying = false;
  clearInterval(_calDayTimer);
  const btn = document.getElementById("calDayPlayBtn");
  if (btn) {
    btn.innerHTML = '<i class="fas fa-play" id="calDayPlayIcon"></i> Play All';
    btn.style.background = "linear-gradient(135deg,#10b981,#059669)";
  }
}

function calDayStepPrev() {
  if (_calDayRecords.length === 0) return;
  const target = Math.max(0, _calDayIndex - 1);
  calDayStep(target);
}

function calDayStepNext() {
  if (_calDayRecords.length === 0) return;
  const isLoop = document.getElementById("calDayLoopMode")?.checked;
  if (_calDayIndex < _calDayRecords.length - 1) {
    calDayStep(_calDayIndex + 1);
  } else if (isLoop) {
    calDayStep(0);
  }
}

function calDaySeek(val) {
  const idx = parseInt(val, 10);
  calDayStep(idx);
}

function calDayStep(index) {
  if (!_calDayRecords || _calDayRecords.length === 0) {
    calDayUpdateHUDNoRecords();
    return;
  }

  _calDayIndex = Math.max(0, Math.min(index, _calDayRecords.length - 1));

  const progress = document.getElementById("calDayPlayerProgress");
  if (progress) progress.value = _calDayIndex;

  const counter = document.getElementById("calDayCounter");
  if (counter) {
    counter.textContent = `${_calDayIndex + 1} / ${_calDayRecords.length}`;
  }

  const curTimeBadge = document.getElementById("calDayCurrentTimeBadge");
  const timeCurrent = document.getElementById("calTimeCurrent");
  const rec = _calDayRecords[_calDayIndex];

  if (rec) {
    const rawTime = String(rec.issue_time || rec.date || "").replace("T", " ");
    const timeOnly = rawTime.includes(" ") ? rawTime.split(" ")[1] : rawTime;
    if (curTimeBadge) {
      curTimeBadge.innerHTML = `<i class="far fa-clock"></i> ${timeOnly}`;
    }
    if (timeCurrent) {
      timeCurrent.textContent = `#${_calDayIndex + 1} (${timeOnly.slice(0, 5)})`;
    }
  }

  calDayApplyDisplayState();
}

function calDayUpdateHUDNoRecords() {
  const hudBadge = document.getElementById("calHudBadge");
  const hudTime = document.getElementById("calHudTime");
  const hudPhen = document.getElementById("calHudPhen");
  const hudDistList = document.getElementById("calHudDistList");
  const hudAction = document.getElementById("calHudAction");

  if (hudBadge) {
    hudBadge.textContent = "NORMAL";
    hudBadge.style.background = "#10b981";
  }
  if (hudTime) hudTime.textContent = _calDayCurrentDate;
  if (hudPhen) hudPhen.innerHTML = `<i class="fas fa-check-circle" style="color:#10b981;margin-right:6px;"></i>No Active Warnings`;
  if (hudDistList) hudDistList.textContent = "All 38 Districts Normal";
  if (hudAction) hudAction.textContent = "No special weather warnings were issued for this day.";
}

// Master display state updater across layers (Polygon / District / Block)
function calDayApplyDisplayState() {
  if (!_calDayRecords || _calDayRecords.length === 0) return;

  const isCumulative = document.getElementById("calDayCumulativeMode")?.checked;
  const showLabels = document.getElementById("calDayShowLabels")?.checked;
  const showRepeat = document.getElementById("calDayShowRepeatCount")?.checked !== false;
  const currentRecord = _calDayRecords[_calDayIndex];
  if (!currentRecord) return;

  // 1. Update HUD card contents
  const hudBadge = document.getElementById("calHudBadge");
  const hudTime = document.getElementById("calHudTime");
  const hudPhen = document.getElementById("calHudPhen");
  const hudDistList = document.getElementById("calHudDistList");
  const hudAction = document.getElementById("calHudAction");

  const color = calDayGetSeverityColor(currentRecord.warning_level || currentRecord.level);
  const levelText = (currentRecord.warning_level || currentRecord.level || "WARNING").toUpperCase();
  const time = currentRecord.issue_time ? String(currentRecord.issue_time).replace("T", " ") : "N/A";
  const valid = currentRecord.valid_until ? ` &rarr; Valid until: ${String(currentRecord.valid_until).replace("T", " ")}` : "";
  const phen = currentRecord.phenomena_en || currentRecord.phenomena || "Weather Warning";
  const phenHi = currentRecord.phenomena_hi ? ` <span style="opacity:0.8;font-size:12px;">(${currentRecord.phenomena_hi})</span>` : "";
  const distStr = currentRecord.districts_en || currentRecord.districts || "None";
  const distArr = distStr.split(",").map((d) => d.trim()).filter(Boolean);
  const action = currentRecord.advice_en || currentRecord.guidance_en || currentRecord.action || "Follow standard weather precautions.";

  if (hudBadge) {
    hudBadge.textContent = levelText;
    hudBadge.style.background = color;
  }
  if (hudTime) {
    hudTime.innerHTML = `<i class="far fa-clock"></i> ${time}${valid}`;
  }
  if (hudPhen) {
    hudPhen.innerHTML = `<i class="fas fa-bolt" style="color:#f59e0b;margin-right:6px;"></i>${phen}${phenHi}`;
  }
  if (hudDistList) {
    if (distArr.length > 0) {
      hudDistList.innerHTML = distArr
        .map((d) => {
          const rep = calDayGetDistrictRepeatCount(d);
          const repBadge = showRepeat && rep > 1 ? `<span class="dist-repeat-badge">${rep}&times;</span>` : "";
          return `<span class="hud-dist-pill">${d}${repBadge}</span>`;
        })
        .join(" ");
    } else {
      hudDistList.textContent = "None";
    }
  }
  if (hudAction) {
    hudAction.innerHTML = `<i class="fas fa-shield-alt"></i> <b>Action:</b> ${action}`;
  }

  // 2. Refresh district labels with repeat count badges
  if (_calDayGeojsonLayer) {
    _calDayGeojsonLayer.eachLayer((layer) => {
      const rep = calDayGetDistrictRepeatCount(layer._distName);
      let labelHtml = `<b>${layer._distName}</b>`;
      if (showRepeat && rep > 1) {
        labelHtml += `<span class="dist-repeat-badge" title="Warned ${rep} times today">${rep}&times;</span>`;
      }
      const tip = layer.getTooltip();
      if (tip) {
        layer.setTooltipContent(labelHtml);
      }
    });
  }

  // 3. Render according to active layer mode
  if (_calDayLayerMode === "polygon") {
    // ════════ MODE: ORIGINAL WARNING POLYGONS (DEFAULT) ════════
    if (_calDayBlocksLayer && _calDayLeafletMap.hasLayer(_calDayBlocksLayer)) {
      _calDayLeafletMap.removeLayer(_calDayBlocksLayer);
    }

    if (_calDayPolygonGroup) {
      _calDayPolygonGroup.clearLayers();
    }

    // Background districts are displayed as sleek, translucent geographic boundaries
    if (_calDayGeojsonLayer) {
      _calDayGeojsonLayer.eachLayer((layer) => {
        layer.setStyle({
          fillColor: "#334155",
          fillOpacity: 0.08,
          weight: 1.1,
          color: "rgba(255,255,255,0.45)",
          dashArray: "2, 3"
        });
      });
    }

    // Determine records to render (cumulative vs single active step)
    const recordsToRender = isCumulative
      ? _calDayRecords.slice(0, _calDayIndex + 1)
      : [currentRecord];

    let drawnPolygonsCount = 0;

    recordsToRender.forEach((r, idxInSlice) => {
      const isCurrentActive = isCumulative ? idxInSlice === _calDayIndex : true;
      const rColor = calDayGetSeverityColor(r.warning_level || r.level);
      const rLevel = (r.warning_level || r.level || "Warning").toUpperCase();
      const rTime = r.issue_time ? String(r.issue_time).replace("T", " ") : "N/A";
      const rPhen = r.phenomena_en || r.phenomena || "";
      const rDists = r.districts_en || r.districts || "";

      let polyGeo = r.polygon_geojson;
      if (polyGeo) {
        let parsed = null;
        if (typeof polyGeo === "string") {
          try {
            parsed = JSON.parse(polyGeo);
          } catch (e) {
            parsed = null;
          }
        } else if (typeof polyGeo === "object") {
          parsed = polyGeo;
        }

        if (parsed && _calDayPolygonGroup) {
          try {
            const polyLayer = L.geoJSON(parsed, {
              style: () => ({
                fillColor: rColor,
                fillOpacity: isCurrentActive ? 0.68 : 0.32,
                weight: isCurrentActive ? 2.8 : 1.4,
                color: isCurrentActive ? "#ffffff" : "rgba(255,255,255,0.65)",
                dashArray: isCurrentActive ? "" : "3, 3"
              }),
              onEachFeature: (f, lay) => {
                lay.bindTooltip(
                  `<b>${rLevel} WARNING</b><br><small style="color:#6366f1;">${rTime}</small><br><i>${rPhen}</i><br><b>Districts:</b> ${rDists}`,
                  { direction: "top", className: "dist-label-tag" }
                );
              }
            });

            _calDayPolygonGroup.addLayer(polyLayer);
            drawnPolygonsCount++;
            if (isCurrentActive) {
              polyLayer.bringToFront();
            }
          } catch (e) {
            console.warn("Day Player: Could not draw polygon", e);
          }
        }
      }
    });

    // Fallback: If no geometry in current record, highlight its districts so map is never empty
    if (drawnPolygonsCount === 0 && _calDayGeojsonLayer) {
      _calDayGeojsonLayer.eachLayer((layer) => {
        const isMatched = distArr.some((d) => calDayMatchDistrict(layer._distName, d));
        if (isMatched) {
          layer.setStyle({
            fillColor: color,
            fillOpacity: 0.75,
            weight: 2.5,
            color: "#ffffff",
            dashArray: ""
          });
          layer.bringToFront();
        }
      });
    }
  } else if (_calDayLayerMode === "district") {
    // ════════ MODE: DISTRICT LEVEL MAP ════════
    if (_calDayBlocksLayer && _calDayLeafletMap.hasLayer(_calDayBlocksLayer)) {
      _calDayLeafletMap.removeLayer(_calDayBlocksLayer);
    }
    if (_calDayPolygonGroup) {
      _calDayPolygonGroup.clearLayers();
    }

    if (_calDayGeojsonLayer) {
      const activeDistsMap = {};

      if (isCumulative) {
        for (let i = 0; i <= _calDayIndex; i++) {
          const r = _calDayRecords[i];
          const rDists = (r.districts_en || r.districts || "").split(",").map((d) => d.trim().toUpperCase()).filter(Boolean);
          const rRank = calDayGetSeverityRank(r.warning_level || r.level);
          const rColor = calDayGetSeverityColor(r.warning_level || r.level);

          rDists.forEach((d) => {
            if (!activeDistsMap[d] || rRank > activeDistsMap[d].rank) {
              activeDistsMap[d] = { rank: rRank, color: rColor };
            }
          });
        }
      } else {
        const curDists = distArr.map((d) => d.toUpperCase());
        curDists.forEach((d) => {
          activeDistsMap[d] = { rank: calDayGetSeverityRank(currentRecord.warning_level || currentRecord.level), color };
        });
      }

      _calDayGeojsonLayer.eachLayer((layer) => {
        const distName = layer._distName;
        let matched = null;

        for (const [warnDist, info] of Object.entries(activeDistsMap)) {
          if (calDayMatchDistrict(distName, warnDist)) {
            if (!matched || info.rank > matched.rank) {
              matched = info;
            }
          }
        }

        const isCurrentActive = distArr.some((d) => calDayMatchDistrict(distName, d));

        if (matched) {
          layer.setStyle({
            fillColor: matched.color,
            fillOpacity: 0.85,
            weight: isCurrentActive ? 2.8 : 1.5,
            color: isCurrentActive ? "#ffffff" : "rgba(255,255,255,0.7)",
            dashArray: ""
          });
          if (isCurrentActive) {
            layer.bringToFront();
          }
        } else {
          layer.setStyle({
            fillColor: "#94a3b8",
            fillOpacity: 0.22,
            weight: 1,
            color: "rgba(255,255,255,0.5)",
            dashArray: ""
          });
        }
      });
    }
  }

  // 4. Compute and Render ONLY Blocks Covered by the Polygon
  const coveredBlocks = calDayGetCoveredBlocksForRecord(currentRecord);

  // Update Covered Blocks button count
  const coveredBlocksCountEl = document.getElementById("calDayCoveredBlocksCount");
  if (coveredBlocksCountEl) {
    coveredBlocksCountEl.textContent = coveredBlocks.length;
  }

  // Update HUD Covered Blocks list
  const hudBlocksWrap = document.getElementById("calHudBlocksWrap");
  const hudBlocksCount = document.getElementById("calHudBlocksCount");
  const hudBlocksList = document.getElementById("calHudBlocksList");

  if (hudBlocksWrap && hudBlocksCount && hudBlocksList) {
    if (coveredBlocks.length > 0) {
      hudBlocksWrap.style.display = "block";
      hudBlocksCount.textContent = coveredBlocks.length;
      hudBlocksList.innerHTML = coveredBlocks
        .map(
          (b) =>
            `<span class="hud-block-pill" onclick="calDayZoomToBlock('${b.sdtname}')" title="District: ${b.dtname} • Click to focus">${b.sdtname}</span>`
        )
        .join(" ");
    } else {
      hudBlocksWrap.style.display = "none";
    }
  }

  // Render ONLY covered blocks on map if toggle is active
  if (_calDayBlocksLayer) {
    _calDayBlocksLayer.clearLayers();

    if (_calDayShowCoveredBlocks && coveredBlocks.length > 0) {
      const coveredGeoJSON = {
        type: "FeatureCollection",
        features: coveredBlocks.map((b) => b.feature)
      };

      const blockGeoLayer = L.geoJSON(coveredGeoJSON, {
        style: () => ({
          fillColor: color,
          fillOpacity: 0.42,
          weight: 1.8,
          color: "#ffffff",
          dashArray: "3, 3"
        }),
        onEachFeature: (feat, lay) => {
          const sdt = String(feat.properties.sdtname || "").trim();
          const dt = String(feat.properties.dtname || "").trim().toUpperCase();
          lay._blockName = sdt;
          lay._distName = dt;

          lay.bindTooltip(`<b>${sdt}</b><br><small style="opacity:0.85;">${dt}</small>`, {
            permanent: !!showLabels,
            direction: "center",
            className: "dist-label-tag"
          });

          lay.on("click", () => {
            lay.openTooltip();
          });
        }
      });

      _calDayBlocksLayer.addLayer(blockGeoLayer);
      blockGeoLayer.bringToFront();
    }
  }

  // 5. Update Cards active state in List Container
  const cards = document.querySelectorAll(".cal-player-card");
  cards.forEach((card, idx) => {
    card.classList.remove("hl");
    if (idx === _calDayIndex) {
      card.classList.add("hl");
      card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  });
}

function calDaySetSpeed(ms, btn) {
  _calDaySpeed = ms;
  const speedGroup = btn?.parentElement;
  if (speedGroup) {
    speedGroup.querySelectorAll(".cal-speed-btn").forEach((b) => b.classList.remove("active"));
  }
  if (btn) btn.classList.add("active");

  if (_calDayIsPlaying) {
    clearInterval(_calDayTimer);
    _calDayTimer = setInterval(() => {
      if (_calDayIndex < _calDayRecords.length - 1) {
        _calDayIndex++;
        calDayStep(_calDayIndex);
      } else {
        const isLoop = document.getElementById("calDayLoopMode")?.checked;
        if (isLoop) {
          _calDayIndex = 0;
          calDayStep(0);
        } else {
          calDayPause();
        }
      }
    }, _calDaySpeed);
  }
}

// ═══════════════ MULTI-SELECTION & AFFECTED AREAS SUMMARY TABLE ═══════════════

function calDayOnCardCheckChange(idx, isChecked) {
  if (isChecked) {
    _calDaySelectedIndices.add(idx);
  } else {
    _calDaySelectedIndices.delete(idx);
  }
  const card = document.getElementById(`calCard_${idx}`);
  if (card) {
    card.classList.toggle("is-selected", isChecked);
  }
  const selectAllChk = document.getElementById("calDaySelectAllChk");
  if (selectAllChk && _calDayRecords) {
    selectAllChk.checked = _calDaySelectedIndices.size === _calDayRecords.length && _calDayRecords.length > 0;
  }
  calDayUpdateSelectionToolbar();
}

function calDayToggleSelectAll(isChecked) {
  if (!_calDayRecords) return;
  if (isChecked) {
    _calDayRecords.forEach((_, idx) => _calDaySelectedIndices.add(idx));
  } else {
    _calDaySelectedIndices.clear();
  }
  _calDayRecords.forEach((_, idx) => {
    const chk = document.getElementById(`calCardChk_${idx}`);
    if (chk) chk.checked = isChecked;
    const card = document.getElementById(`calCard_${idx}`);
    if (card) card.classList.toggle("is-selected", isChecked);
  });
  calDayUpdateSelectionToolbar();
}

function calDayUpdateSelectionToolbar() {
  const count = _calDaySelectedIndices.size;
  const badge = document.getElementById("calDaySelectedBadge");
  const tblBtn = document.getElementById("calDaySelectedTableBtn");
  const tblBadge = document.getElementById("calDaySelectedTableCount");
  const plotBtn = document.getElementById("calDayPlotSelectedBtn");
  const topTblBadge = document.getElementById("calDayTableCountBadge");

  if (badge) {
    badge.style.display = count > 0 ? "inline-block" : "none";
    badge.textContent = `${count} Selected`;
  }
  if (tblBtn) {
    tblBtn.disabled = count === 0;
  }
  if (tblBadge) {
    tblBadge.style.display = count > 0 ? "inline-block" : "none";
    tblBadge.textContent = count;
  }
  if (plotBtn) {
    plotBtn.disabled = count === 0;
  }
  if (topTblBadge) {
    topTblBadge.style.display = count > 0 ? "inline-block" : "none";
    topTblBadge.textContent = count;
  }
}

function calDayPlotSelectedWarnings() {
  if (!_calDayRecords || _calDaySelectedIndices.size === 0 || !_calDayLeafletMap) return;
  if (_calDayPolygonGroup) {
    _calDayPolygonGroup.clearLayers();
  }
  if (_calDayBlocksLayer) {
    _calDayBlocksLayer.clearLayers();
  }

  if (_calDayGeojsonLayer) {
    _calDayGeojsonLayer.eachLayer((layer) => {
      layer.setStyle({
        fillColor: "#334155",
        fillOpacity: 0.08,
        weight: 1.1,
        color: "rgba(255,255,255,0.45)",
        dashArray: "2, 3"
      });
    });
  }

  const boundsList = [];
  const allCoveredBlocks = [];
  const seenBlockKeys = new Set();

  _calDaySelectedIndices.forEach((idx) => {
    const r = _calDayRecords[idx];
    if (!r) return;
    const rColor = calDayGetSeverityColor(r.warning_level || r.level);
    const rLevel = (r.warning_level || r.level || "Warning").toUpperCase();
    const rTime = r.issue_time ? String(r.issue_time).replace("T", " ") : "N/A";

    if (r.polygon_geojson && r.polygon_geojson.length > 20) {
      try {
        const polyData = typeof r.polygon_geojson === "string" ? JSON.parse(r.polygon_geojson) : r.polygon_geojson;
        const polyLayer = L.geoJSON(polyData, {
          style: {
            fillColor: rColor,
            fillOpacity: 0.45,
            color: rColor,
            weight: 2.5,
            opacity: 0.95
          },
          onEachFeature: (feat, layer) => {
            layer.bindPopup(`
              <div style="font-family:'Inter',sans-serif;font-size:12px;min-width:180px;">
                <div style="font-weight:800;color:${rColor};font-size:13px;margin-bottom:4px;">${rLevel} NOWCAST</div>
                <div><b>Time:</b> ${rTime}</div>
                <div><b>Districts:</b> ${r.districts_en || r.districts || "N/A"}</div>
              </div>
            `);
          }
        });
        _calDayPolygonGroup.addLayer(polyLayer);
        try {
          const b = polyLayer.getBounds();
          if (b.isValid()) boundsList.push(b);
        } catch (e) {}
      } catch (err) {}
    }

    const cov = calDayGetCoveredBlocksForRecord(r);
    cov.forEach((b) => {
      const key = `${b.sdtname}_${b.dtname}`.toUpperCase();
      if (!seenBlockKeys.has(key)) {
        seenBlockKeys.add(key);
        allCoveredBlocks.push(b);
      }
    });
  });

  if (_calDayShowCoveredBlocks && allCoveredBlocks.length > 0 && _calDayBlocksLayer) {
    const coveredGeoJSON = {
      type: "FeatureCollection",
      features: allCoveredBlocks.map((b) => b.feature)
    };
    const blockGeoLayer = L.geoJSON(coveredGeoJSON, {
      style: () => ({
        fillColor: "#0284c7",
        fillOpacity: 0.42,
        weight: 1.8,
        color: "#ffffff",
        dashArray: "3, 3"
      }),
      onEachFeature: (feat, lay) => {
        const sdt = String(feat.properties.sdtname || "").trim();
        const dt = String(feat.properties.dtname || "").trim().toUpperCase();
        lay.bindTooltip(`<b>${sdt}</b><br><small>${dt}</small>`, {
          direction: "center",
          className: "dist-label-tag"
        });
      }
    });
    _calDayBlocksLayer.addLayer(blockGeoLayer);
    blockGeoLayer.bringToFront();
  }

  if (boundsList.length > 0) {
    let combined = boundsList[0];
    for (let i = 1; i < boundsList.length; i++) {
      combined = combined.extend(boundsList[i]);
    }
    _calDayLeafletMap.fitBounds(combined, { padding: [25, 25] });
  }
}

// ═══════════════ AFFECTED AREAS SUMMARY TABLE MODAL ═══════════════

function calDayOpenSingleCardTable(idx, e) {
  if (e) e.stopPropagation();
  if (!_calDayRecords || !_calDayRecords[idx]) return;
  _calDayCurrentTableRecords = [_calDayRecords[idx]];
  calDayOpenAffectedTableModal();
}

function calDayOpenSelectedTable() {
  if (!_calDayRecords) return;
  const indices = _calDaySelectedIndices.size > 0 ? [..._calDaySelectedIndices] : [_calDayIndex];
  _calDayCurrentTableRecords = indices.map((i) => _calDayRecords[i]).filter(Boolean);
  calDayOpenAffectedTableModal();
}

function calDayOpenAffectedTable(indices) {
  if (!_calDayRecords || _calDayRecords.length === 0) return;
  if (Array.isArray(indices) && indices.length > 0) {
    _calDayCurrentTableRecords = indices.map((i) => _calDayRecords[i]).filter(Boolean);
  } else if (_calDaySelectedIndices.size > 0) {
    _calDayCurrentTableRecords = [..._calDaySelectedIndices].map((i) => _calDayRecords[i]).filter(Boolean);
  } else {
    _calDayCurrentTableRecords = [_calDayRecords[_calDayIndex] || _calDayRecords[0]];
  }
  calDayOpenAffectedTableModal();
}

function calDayOpenAffectedTableModal() {
  const modal = document.getElementById("selectedSummaryModalOverlay");
  if (!modal) return;
  if (modal.parentElement !== document.body) {
    document.body.appendChild(modal);
  }
  modal.classList.add("active");
  modal.style.setProperty("display", "flex", "important");
  document.body.style.overflow = "hidden";
  calDayRenderSummaryTable();
}

function calDayCloseSummaryModal() {
  const modal = document.getElementById("selectedSummaryModalOverlay");
  if (modal) {
    modal.classList.remove("active");
    modal.style.setProperty("display", "none", "important");
  }
  document.body.style.overflow = "";
}

function calDayToggleSummaryModalLang() {
  window.calDaySummaryLang = window.calDaySummaryLang === "en" ? "hi" : "en";
  calDayRenderSummaryTable();
}

function calDayHandleSummaryModalSort(colName) {
  if (!window.calDaySummarySort) {
    window.calDaySummarySort = { col: "district", dir: "asc" };
  }
  if (window.calDaySummarySort.col === colName) {
    window.calDaySummarySort.dir = window.calDaySummarySort.dir === "asc" ? "desc" : "asc";
  } else {
    window.calDaySummarySort.col = colName;
    window.calDaySummarySort.dir = "asc";
  }
  calDayRenderSummaryTable();
}

function calDayRenderSummaryTable() {
  const isHi = (window.calDaySummaryLang || "hi") === "hi";

  const titleEl = document.getElementById("summaryModalTitle");
  const langBtnTextEl = document.getElementById("summaryModalLangBtnText");
  const scopeBadgeEl = document.getElementById("summaryModalScopeBadge");
  const distLabelEl = document.getElementById("summaryModalDistLabel");
  const blockLabelEl = document.getElementById("summaryModalBlockLabel");
  const distCountEl = document.getElementById("summaryModalDistCount");
  const blockCountEl = document.getElementById("summaryModalBlockCount");
  const bodyEl = document.getElementById("selectedSummaryModalBody");

  if (titleEl) {
    titleEl.textContent = isHi ? "प्रभावित क्षेत्र (जिला एवं प्रखंडवार विवरण)" : "Affected Areas (District & Block-wise Details)";
  }
  if (langBtnTextEl) {
    langBtnTextEl.textContent = isHi ? "View in English" : "हिंदी में देखें (View in Hindi)";
  }
  if (distLabelEl) {
    distLabelEl.textContent = isHi ? "कुल जिले प्रभावित" : "Total Districts Affected";
  }
  if (blockLabelEl) {
    blockLabelEl.textContent = isHi ? "कुल प्रखंड प्रभावित" : "Total Blocks Affected";
  }

  if (scopeBadgeEl) {
    if (_calDayCurrentTableRecords.length === 1) {
      const rec = _calDayCurrentTableRecords[0];
      const t = rec.issue_time ? String(rec.issue_time).replace("T", " ") : "";
      scopeBadgeEl.textContent = isHi ? `चेतावनी: ${t}` : `Warning: ${t}`;
    } else {
      scopeBadgeEl.textContent = isHi ? `कुल ${_calDayCurrentTableRecords.length} चेतावनियां सम्मिलित` : `${_calDayCurrentTableRecords.length} Warnings Combined`;
    }
  }

  if (!bodyEl) return;

  // 1. Gather all covered blocks grouped by district
  const districtBlocksMap = {};

  _calDayCurrentTableRecords.forEach((r) => {
    const covered = calDayGetCoveredBlocksForRecord(r);
    if (covered && covered.length > 0) {
      covered.forEach((b) => {
        const dt = String(b.dtname || "").trim().toUpperCase();
        if (!dt) return;
        if (!districtBlocksMap[dt]) {
          districtBlocksMap[dt] = new Set();
        }
        districtBlocksMap[dt].add(String(b.sdtname || "").trim());
      });
    } else {
      // Fallback: Use district names and blocks from record text
      const distStr = r.districts_en || r.districts || "";
      const distArr = distStr.split(",").map((d) => d.trim().toUpperCase()).filter(Boolean);
      const blkStr = r.blocks_covered || r.blocks_en || r.blocks || "";
      const blkArr = blkStr.split(",").map((b) => b.trim()).filter(Boolean);

      distArr.forEach((dt) => {
        if (!districtBlocksMap[dt]) {
          districtBlocksMap[dt] = new Set();
        }
        if (blkArr.length > 0) {
          blkArr.forEach((b) => districtBlocksMap[dt].add(b));
        }
      });
    }
  });

  // 2. Build rows structure
  const tableRows = [];
  const distKeys = Object.keys(districtBlocksMap);

  distKeys.forEach((rawDistKey) => {
    let meta = BIHAR_DISTRICT_META[rawDistKey];
    if (!meta) {
      for (const [k, v] of Object.entries(BIHAR_DISTRICT_META)) {
        if (rawDistKey.includes(k) || k.includes(rawDistKey)) {
          meta = v;
          break;
        }
      }
    }
    if (!meta) {
      meta = { id: 0, en: rawDistKey, hi: rawDistKey, regKey: "bihar", regHi: "बिहार", regEn: "Bihar", color: "#64748b", totalBlocks: 0 };
    }

    const rawBlocks = Array.from(districtBlocksMap[rawDistKey]);
    const displayBlocks = rawBlocks.map((b) => {
      if (isHi && window.calDayBlockHindiMap) {
        return window.calDayBlockHindiMap[b] || window.calDayBlockHindiMap[b.trim()] || b;
      }
      return b;
    });

    displayBlocks.sort((a, b) => a.localeCompare(b, isHi ? "hi" : "en"));

    const totalInDist = meta.totalBlocks || (rawBlocks.length > 0 ? rawBlocks.length : 1);

    tableRows.push({
      originalIndex: tableRows.length + 1,
      region: isHi ? meta.regHi : meta.regEn,
      regionKey: meta.regKey,
      regionColor: meta.color,
      district: isHi ? meta.hi : meta.en,
      districtEn: meta.en,
      blocks: displayBlocks,
      affectedCount: rawBlocks.length,
      totalInDist: totalInDist
    });
  });

  // Update counts in header pill
  const totalDistricts = tableRows.length;
  let totalBlocks = 0;
  tableRows.forEach((r) => { totalBlocks += r.affectedCount; });

  if (distCountEl) distCountEl.textContent = totalDistricts;
  if (blockCountEl) blockCountEl.textContent = totalBlocks;

  if (tableRows.length === 0) {
    bodyEl.innerHTML = `
      <div style="text-align:center;padding:48px 20px;color:#64748b;">
        <div style="font-size:46px;color:#94a3b8;margin-bottom:12px;">
          <i class="fas fa-map-location-dot"></i>
        </div>
        <h4 style="margin:0 0 8px 0;color:#1e293b;font-size:16px;font-weight:700;">
          ${isHi ? "कोई प्रखंड या जिला चयनित नहीं है" : "No Blocks or Districts Found"}
        </h4>
        <p style="margin:0;font-size:13px;color:#64748b;">
          ${isHi ? "चयनित चेतावनी में कोई विशिष्ट पॉलीगॉन या प्रखंड कवर नहीं हुआ है।" : "No specific polygon or subdistrict blocks were identified for this warning."}
        </p>
      </div>
    `;
    return;
  }

  // 3. Sorting
  const sort = window.calDaySummarySort || { col: "district", dir: "asc" };
  const getSortIcon = (colName) => {
    if (sort.col !== colName) {
      return '<i class="fas fa-sort" style="color:#94a3b8;margin-left:5px;font-size:11px;"></i>';
    }
    return sort.dir === "asc"
      ? '<i class="fas fa-sort-up" style="color:#0284c7;margin-left:5px;font-size:12px;"></i>'
      : '<i class="fas fa-sort-down" style="color:#0284c7;margin-left:5px;font-size:12px;"></i>';
  };

  tableRows.sort((a, b) => {
    let cmp = 0;
    if (sort.col === "sr") {
      cmp = a.originalIndex - b.originalIndex;
    } else if (sort.col === "region") {
      cmp = a.region.localeCompare(b.region, isHi ? "hi" : "en");
    } else if (sort.col === "district") {
      cmp = a.district.localeCompare(b.district, isHi ? "hi" : "en");
    } else if (sort.col === "blocks") {
      cmp = a.affectedCount - b.affectedCount;
      if (cmp === 0) {
        cmp = a.blocks.join(", ").localeCompare(b.blocks.join(", "), isHi ? "hi" : "en");
      }
    } else if (sort.col === "total") {
      cmp = a.affectedCount - b.affectedCount;
      if (cmp === 0) cmp = a.totalInDist - b.totalInDist;
    }
    return sort.dir === "asc" ? cmp : -cmp;
  });

  // 4. Render Table matching Image 1
  let tableHtml = `
    <div style="overflow-x: auto;">
      <table class="summary-modal-table">
        <thead>
          <tr>
            <th style="width: 65px; text-align: center; cursor: pointer; user-select: none;" onclick="calDayHandleSummaryModalSort('sr')" title="${isHi ? 'क्रम संख्या अनुसार सॉर्ट करें' : 'Sort by Sr. No.'}">
              ${isHi ? "क्र.सं." : "Sr."} ${getSortIcon("sr")}
            </th>
            <th style="width: 155px; cursor: pointer; user-select: none;" onclick="calDayHandleSummaryModalSort('region')" title="${isHi ? 'संभाग अनुसार सॉर्ट करें' : 'Sort by Region'}">
              ${isHi ? "संभाग / Region" : "Region"} ${getSortIcon("region")}
            </th>
            <th style="width: 180px; cursor: pointer; user-select: none;" onclick="calDayHandleSummaryModalSort('district')" title="${isHi ? 'जिला अनुसार सॉर्ट करें' : 'Sort by District'}">
              ${isHi ? "जिला / District" : "District"} ${getSortIcon("district")}
            </th>
            <th style="cursor: pointer; user-select: none;" onclick="calDayHandleSummaryModalSort('blocks')" title="${isHi ? 'चयनित प्रखंड अनुसार सॉर्ट करें' : 'Sort by Selected Blocks'}">
              ${isHi ? "चयनित प्रखंड (Selected Blocks)" : "Selected Blocks"} ${getSortIcon("blocks")}
            </th>
            <th style="width: 150px; text-align: center; white-space: nowrap; cursor: pointer; user-select: none;" onclick="calDayHandleSummaryModalSort('total')" title="${isHi ? 'कुल प्रखंड अनुसार सॉर्ट करें' : 'Sort by Total Blocks'}">
              ${isHi ? "कुल प्रखंड (चयनित / कुल)" : "Total Blocks"} ${getSortIcon("total")}
            </th>
          </tr>
        </thead>
        <tbody>
  `;

  tableRows.forEach((row, idx) => {
    const blocksStr = row.blocks.join(", ");
    tableHtml += `
      <tr>
        <td style="text-align: center; font-weight: 600; color: #64748b;">${idx + 1}</td>
        <td>
          <span class="summary-modal-reg-pill" style="background-color: ${row.regionColor};">
            ${row.regionKey ? row.regionKey.toUpperCase() : ""}
          </span>
          <span style="font-weight: 600; color: #334155;">${row.region}</span>
        </td>
        <td style="font-weight: 700; color: #1e3a8a;">${row.district}</td>
        <td style="line-height: 1.6; color: #334155;">${blocksStr}</td>
        <td style="text-align: center; font-weight: 700; color: #d32f2f; white-space: nowrap;">
          ${row.affectedCount} / ${row.totalInDist}
        </td>
      </tr>
    `;
  });

  tableHtml += `
        </tbody>
      </table>
    </div>
  `;

  bodyEl.innerHTML = tableHtml;
}

// Global functions assignment for inline onclick handlers

// ── Open Calendar Day Player with arbitrary Search Results Records (KAMAL Integration) ──
function openCalDayPlayerWithRecords(records, customTitle) {
  _calDayCurrentDate = customTitle || "Search Results";
  const titleEl = document.getElementById("calDayPlayerTitle");
  if (titleEl) {
    titleEl.textContent = `Bihar Warnings - ${_calDayCurrentDate}`;
  }

  // Sort chronologically ascending
  const sorted = [...(records || [])];
  sorted.sort((a, b) => {
    const ta = String(a.issue_time || a.date || "");
    const tb = String(b.issue_time || b.date || "");
    return ta.localeCompare(tb);
  });

  _calDayRecords = sorted;
  _calDaySelectedIndices.clear();

  if (!window.calDayBlockHindiMap) {
    fetch("data/bihar_blocks_hindi.json")
      .then((r) => r.json())
      .then((d) => { window.calDayBlockHindiMap = d; })
      .catch(() => {});
  }

  calDayComputeDistrictCounts();
  _calDayIndex = 0;
  if (_calDayIsPlaying) {
    calDayPause();
  }

  const overlay = document.getElementById("calDayPlayerOverlay");
  const totalBadge = document.getElementById("calDayTotalBadge");
  const progress = document.getElementById("calDayPlayerProgress");
  const counter = document.getElementById("calDayCounter");
  const timeStart = document.getElementById("calTimeStart");
  const timeEnd = document.getElementById("calTimeEnd");
  const playBtn = document.getElementById("calDayPlayBtn");

  if (totalBadge) {
    totalBadge.textContent = `${sorted.length} Warnings`;
    totalBadge.style.background = sorted.length > 0 ? "rgba(255,255,255,0.25)" : "rgba(148,163,184,0.4)";
  }

  if (progress) {
    progress.min = 0;
    progress.max = Math.max(0, sorted.length - 1);
    progress.value = 0;
  }

  if (counter) {
    counter.textContent = sorted.length > 0 ? `1 / ${sorted.length}` : "0 / 0";
  }

  if (sorted.length > 0) {
    const t1 = String(sorted[0].issue_time || "").split(" ")[1] || "00:00";
    const t2 = String(sorted[sorted.length - 1].issue_time || "").split(" ")[1] || "23:59";
    if (timeStart) timeStart.textContent = t1.slice(0, 5);
    if (timeEnd) timeEnd.textContent = t2.slice(0, 5);
    if (playBtn) playBtn.disabled = false;
  } else {
    if (timeStart) timeStart.textContent = "00:00";
    if (timeEnd) timeEnd.textContent = "23:59";
    if (playBtn) playBtn.disabled = true;
  }

  // Populate list cards
  calDayRenderListCards(sorted, _calDayCurrentDate);

  // Initialize Bihar Map
  calDayInitMap();

  // Switch to Split View & Layer Mode Polygons by default
  calDaySwitchView("split");
  calDaySwitchLayerMode("polygon");

  // Step to initial frame
  calDayStep(0);

  // Show overlay
  if (overlay) {
    overlay.style.zIndex = '250000';
    overlay.style.display = 'flex';
    overlay.classList.add("open");
  }

  // Invalidate map size after animation
  setTimeout(() => {
    if (_calDayLeafletMap) {
      _calDayLeafletMap.invalidateSize();
      if (_calDayGeojsonLayer) {
        try {
          const bounds = _calDayGeojsonLayer.getBounds();
          if (bounds.isValid()) {
            _calDayLeafletMap.fitBounds(bounds, { padding: [15, 15] });
          }
        } catch (e) {}
      }
    }
  }, 220);
}
window.openCalDayPlayerWithRecords = openCalDayPlayerWithRecords;

window.openCalDayPlayer = openCalDayPlayer;
window.closeCalDayPlayer = closeCalDayPlayer;
window.calDayTogglePlay = calDayTogglePlay;
window.calDayStep = calDayStep;
window.calDayStepPrev = calDayStepPrev;
window.calDayStepNext = calDayStepNext;
window.calDaySeek = calDaySeek;
window.calDaySwitchView = calDaySwitchView;
window.calDaySwitchBaseLayer = calDaySwitchBaseLayer;
window.calDayToggleLabels = calDayToggleLabels;
window.calDayToggleFullscreen = calDayToggleFullscreen;
window.calDaySetSpeed = calDaySetSpeed;
window.calDayApplyDisplayState = calDayApplyDisplayState;
window.calDaySwitchLayerMode = calDaySwitchLayerMode;
window.calDayToggleHUD = calDayToggleHUD;
window.calDayToggleCoveredBlocks = calDayToggleCoveredBlocks;
window.calDayZoomToBlock = calDayZoomToBlock;
window.calDayOnCardCheckChange = calDayOnCardCheckChange;
window.calDayToggleSelectAll = calDayToggleSelectAll;
window.calDayUpdateSelectionToolbar = calDayUpdateSelectionToolbar;
window.calDayPlotSelectedWarnings = calDayPlotSelectedWarnings;
window.calDayOpenSingleCardTable = calDayOpenSingleCardTable;
window.calDayOpenSelectedTable = calDayOpenSelectedTable;
window.calDayOpenAffectedTable = calDayOpenAffectedTable;
window.calDayOpenAffectedTableModal = calDayOpenAffectedTableModal;
window.calDayCloseSummaryModal = calDayCloseSummaryModal;
window.calDayToggleSummaryModalLang = calDayToggleSummaryModalLang;
window.calDayHandleSummaryModalSort = calDayHandleSummaryModalSort;
window.calDayRenderSummaryTable = calDayRenderSummaryTable;

// Global Keyboard and Modal Event Listeners
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const sumModal = document.getElementById("selectedSummaryModalOverlay");
    if (sumModal && sumModal.style.display !== "none") {
      calDayCloseSummaryModal();
      return;
    }
  }

  const overlay = document.getElementById("calDayPlayerOverlay");
  if (!overlay || !overlay.classList.contains("open")) return;

  if (e.key === "Escape") {
    closeCalDayPlayer();
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    calDayStepPrev();
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    calDayStepNext();
  } else if (e.key === " " && e.target.tagName !== "INPUT" && e.target.tagName !== "TEXTAREA") {
    e.preventDefault();
    calDayTogglePlay();
  }
});

// Deep-link support: Auto-open Day Player if ?day_preview=YYYY-MM-DD in URL
window.addEventListener("DOMContentLoaded", () => {
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const dayParam = urlParams.get("day_preview") || urlParams.get("date_preview");
    if (dayParam) {
      setTimeout(() => {
        if (typeof openCalDayPlayer === "function") {
          openCalDayPlayer(dayParam);
        }
      }, 700);
    }
  } catch (e) {}
});
