/**
 * Interactive Bihar 6-Region Mini-Map Component for Nowcast_Warning_SWFC
 * Integrates regional selection with Leaflet map & Nowcast warning system.
 */

(function () {
  let miniData = null;
  let activeRegions = new Set();
  let isPopoverOpen = false;

  // Region colors configuration matching IMD SWFC conventions
  const REGION_COLORS = {
    nw: "#00897b", // North-West: Teal
    nc: "#1976d2", // North-Central: Blue
    ne: "#7b1fa2", // North-East: Purple
    sw: "#e53935", // South-West: Red
    sc: "#f57f17", // South-Central: Yellow/Amber
    se: "#6d4c41", // South-East: Brown
  };

  // Foothill district IDs for Bihar (North Foothills bordering Nepal)
  const FOOTHILL_DISTRICT_IDS = [38, 11, 34, 21, 36, 1, 18];

  async function loadMiniRegionData() {
    if (window.BIHAR_REGIONS_MINI_DATA) {
      miniData = window.BIHAR_REGIONS_MINI_DATA;
      initMiniMapUI();
      return;
    }
    try {
      const response = await fetch("data/bihar_regions_mini.json?v=" + Date.now());
      if (response.ok) {
        miniData = await response.json();
        initMiniMapUI();
        return;
      }
    } catch (err) {
      console.warn("Could not load bihar_regions_mini.json via fetch:", err);
    }
  }

  function initMiniMapUI() {
    if (!miniData || !miniData.regions) return;

    renderButtonSvg();
    renderPopoverContent();
    renderPopoverDistrictList();
    bindEvents();
    syncActiveStatesFromDistricts();

    // Hook into nowcast district changes
    const originalUpdateCount = window.updateDistrictCount;
    window.updateDistrictCount = function () {
      if (typeof originalUpdateCount === "function") {
        originalUpdateCount();
      }
      syncActiveStatesFromDistricts();
    };
  }

  /**
   * Renders the mini SVG inside the trigger button
   */
  function renderButtonSvg() {
    const btnSvg = document.getElementById("miniMapBtnSvg");
    if (!btnSvg) return;

    btnSvg.setAttribute("viewBox", miniData.viewBox || "0 0 420 320");
    btnSvg.innerHTML = "";

    // Bihar State Outline
    if (miniData.bihar_outline) {
      const outline = document.createElementNS("http://www.w3.org/2000/svg", "path");
      outline.setAttribute("d", miniData.bihar_outline);
      outline.setAttribute("class", "mini-svg-outline");
      btnSvg.appendChild(outline);
    }

    // 6 Region Polygons
    Object.keys(miniData.regions).forEach((key) => {
      const reg = miniData.regions[key];
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", reg.svg_path);
      path.setAttribute("class", `mini-btn-region-path region-${key}`);
      path.setAttribute("data-region", key);
      path.setAttribute("fill", reg.color || REGION_COLORS[key] || "#999");
      path.setAttribute("title", `${reg.short_en}: ${reg.name_en}`);
      btnSvg.appendChild(path);
    });
  }

  /**
   * Renders the interactive 6-region SVG map and collapsible regional detail cards
   */
  function renderPopoverContent() {
    const popoverSvg = document.getElementById("popoverMapSvg");
    const cardsContainer = document.getElementById("popoverRegionCards");
    if (!popoverSvg || !cardsContainer) return;

    popoverSvg.setAttribute("viewBox", miniData.viewBox || "0 0 420 320");
    popoverSvg.innerHTML = "";

    // SVG Filters
    const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
    defs.innerHTML = `
      <filter id="regionGlow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#000" flood-opacity="0.35"/>
      </filter>
    `;
    popoverSvg.appendChild(defs);

    // Outline
    if (miniData.bihar_outline) {
      const outline = document.createElementNS("http://www.w3.org/2000/svg", "path");
      outline.setAttribute("d", miniData.bihar_outline);
      outline.setAttribute("class", "popover-svg-outline");
      popoverSvg.appendChild(outline);
    }

    const regionsGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
    regionsGroup.setAttribute("class", "popover-regions-group");

    const labelsGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
    labelsGroup.setAttribute("class", "popover-labels-group");

    cardsContainer.innerHTML = "";

    Object.keys(miniData.regions).forEach((key) => {
      const reg = miniData.regions[key];
      const color = reg.color || REGION_COLORS[key] || "#1976d2";

      // 1. Interactive Region Path
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", reg.svg_path);
      path.setAttribute("class", `popover-region-path region-${key}`);
      path.setAttribute("data-region", key);
      path.style.setProperty("--reg-color", color);

      path.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleRegion(key);
      });

      path.addEventListener("mouseenter", () => highlightRegionCard(key, true));
      path.addEventListener("mouseleave", () => highlightRegionCard(key, false));
      regionsGroup.appendChild(path);

      // 2. Region Centroid Label
      if (reg.center && reg.center.x && reg.center.y) {
        const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
        text.setAttribute("x", reg.center.x);
        text.setAttribute("y", reg.center.y);
        text.setAttribute("class", `popover-region-label label-${key}`);
        text.setAttribute("data-region", key);
        text.textContent = reg.short_en || key.toUpperCase();

        text.addEventListener("click", (e) => {
          e.stopPropagation();
          toggleRegion(key);
        });
        labelsGroup.appendChild(text);
      }

      // 3. Region Interactive Card
      const card = document.createElement("div");
      card.className = `region-card-item card-${key}`;
      card.setAttribute("data-region", key);
      card.style.setProperty("--theme-color", color);

      const districtBadges = (reg.districts || [])
        .map(
          (d) =>
            `<span class="popover-dist-badge" data-dist-id="${d.id}" title="${d.name}">${d.hindi ? d.hindi : d.name}</span>`
        )
        .join("");

      card.innerHTML = `
        <div class="region-card-header">
          <span class="region-card-pill" style="background-color: ${color}">
            ${reg.short_en}
          </span>
          <div class="region-card-titles">
            <strong class="region-title-en">${reg.name_en}</strong>
            <span class="region-title-hi">${reg.name_hi}</span>
          </div>
          <span class="region-dist-count-badge">${(reg.districts || []).length} जिले</span>
          <span class="region-checkbox-indicator"><i class="fas fa-check"></i></span>
        </div>
        <div class="region-card-districts">
          ${districtBadges}
        </div>
      `;

      card.addEventListener("click", () => toggleRegion(key));
      card.addEventListener("mouseenter", () => highlightSvgRegion(key, true));
      card.addEventListener("mouseleave", () => highlightSvgRegion(key, false));
      cardsContainer.appendChild(card);
    });

    popoverSvg.appendChild(regionsGroup);
    popoverSvg.appendChild(labelsGroup);
  }

  /**
   * Renders the By-District searchable checkbox grid inside the popover
   */
  function renderPopoverDistrictList() {
    const grid = document.getElementById("popoverDistrictGrid");
    if (!grid) return;
    grid.innerHTML = "";

    const list = window.districtsData || [];
    list.forEach((d) => {
      const label = document.createElement("label");
      label.className = "popover-dist-label";
      label.dataset.id = d.id;
      label.innerHTML = `
        <input type="checkbox" value="${d.id}" onchange="handlePopoverDistrictChange(${d.id})">
        <span>${d.hindi || d.name}</span>
      `;
      grid.appendChild(label);
    });
  }

  window.handlePopoverDistrictChange = function (id) {
    if (typeof window.toggleDistrict === "function") {
      window.toggleDistrict(id);
    }
  };

  function highlightRegionCard(key, isHover) {
    const card = document.querySelector(`.region-card-item[data-region="${key}"]`);
    if (card) {
      if (isHover) card.classList.add("hovered");
      else card.classList.remove("hovered");
    }
  }

  function highlightSvgRegion(key, isHover) {
    const path = document.querySelector(`.popover-region-path[data-region="${key}"]`);
    if (path) {
      if (isHover) path.classList.add("hovered");
      else path.classList.remove("hovered");
    }
  }

  function getSelectedDistrictsArray() {
    if (typeof selectedDistricts !== "undefined" && Array.isArray(selectedDistricts)) {
      return selectedDistricts;
    }
    if (window.selectedDistricts && Array.isArray(window.selectedDistricts)) {
      return window.selectedDistricts;
    }
    return [];
  }

  /**
   * Toggle all districts for a given region key
   */
  function toggleRegion(regionKey) {
    if (!miniData || !miniData.regions || !miniData.regions[regionKey]) return;
    const reg = miniData.regions[regionKey];
    const distIds = reg.district_ids || (reg.districts || []).map((d) => d.id);
    if (!distIds || !distIds.length) return;

    const currentSelected = getSelectedDistrictsArray();
    // If all are currently selected, we unselect them; otherwise we select all of them
    const allSelected = distIds.every((id) => currentSelected.includes(id));
    const targetState = !allSelected;

    distIds.forEach((id) => {
      const isCurrentlyIn = currentSelected.includes(id);
      if (targetState && !isCurrentlyIn) {
        if (typeof window.toggleDistrict === "function") {
          window.toggleDistrict(id, true);
        }
      } else if (!targetState && isCurrentlyIn) {
        if (typeof window.toggleDistrict === "function") {
          window.toggleDistrict(id, true);
        }
      }
    });

    syncActiveStatesFromDistricts();
  }

  /**
   * Calculates which regions are fully active based on selectedDistricts array
   */
  function syncActiveStatesFromDistricts() {
    if (!miniData || !miniData.regions) return;
    const currentSelected = getSelectedDistrictsArray();
    activeRegions.clear();

    Object.keys(miniData.regions).forEach((key) => {
      const reg = miniData.regions[key];
      const distIds = reg.district_ids || (reg.districts || []).map((d) => d.id);
      if (distIds && distIds.length > 0) {
        // A region is marked active if at least one district is selected, or if all are selected
        const countSelected = distIds.filter((id) => currentSelected.includes(id)).length;
        if (countSelected > 0 && countSelected === distIds.length) {
          activeRegions.add(key);
        }
      }
    });

    updateVisualElements();
  }

  /**
   * Updates all UI elements (badges, buttons, SVG paths, cards)
   */
  function updateVisualElements() {
    const currentSelected = getSelectedDistrictsArray();
    const countReg = activeRegions.size;
    const countDist = currentSelected.length;

    // 1. Trigger Button Visual State (Removed district text as per user request - only map icon)
    const badge = document.getElementById("miniMapActiveBadge");
    const btn = document.getElementById("btnOpenMiniMap");
    if (badge) {
      badge.style.display = "none";
      badge.textContent = "";
    }
    if (btn) {
      btn.classList.toggle("has-active", countDist > 0 || countReg > 0);
    }

    // 2. Button SVG Paths
    document.querySelectorAll(".mini-btn-region-path").forEach((path) => {
      const rKey = path.getAttribute("data-region");
      if (activeRegions.has(rKey)) {
        path.classList.add("active");
      } else {
        path.classList.remove("active");
      }
    });

    // 3. Popover SVG Paths & Labels
    document.querySelectorAll(".popover-region-path").forEach((path) => {
      const rKey = path.getAttribute("data-region");
      if (activeRegions.has(rKey)) {
        path.classList.add("active");
      } else {
        path.classList.remove("active");
      }
    });

    document.querySelectorAll(".popover-region-label").forEach((lbl) => {
      const rKey = lbl.getAttribute("data-region");
      if (activeRegions.has(rKey)) {
        lbl.classList.add("active");
      } else {
        lbl.classList.remove("active");
      }
    });

    // 4. Popover Region Cards
    document.querySelectorAll(".region-card-item").forEach((card) => {
      const rKey = card.getAttribute("data-region");
      if (activeRegions.has(rKey)) {
        card.classList.add("active");
      } else {
        card.classList.remove("active");
      }
    });

    // 5. Popover District Badges
    document.querySelectorAll(".popover-dist-badge").forEach((b) => {
      const id = parseInt(b.getAttribute("data-dist-id"));
      if (currentSelected.includes(id)) {
        b.style.backgroundColor = "#dcfce7";
        b.style.borderColor = "#86efac";
        b.style.color = "#15803d";
        b.style.fontWeight = "700";
      } else {
        b.style.backgroundColor = "";
        b.style.borderColor = "";
        b.style.color = "";
        b.style.fontWeight = "";
      }
    });

    // 6. District Checkboxes in #districtGrid
    document.querySelectorAll("#districtGrid .district-checkbox").forEach((lbl) => {
      const id = parseInt(lbl.dataset.id);
      const cb = lbl.querySelector("input");
      const isSel = currentSelected.includes(id);
      if (cb) cb.checked = isSel;
      lbl.classList.toggle("selected", isSel);
    });

    // 7. District Count Badges
    const distCountBadges = [
      document.getElementById("selectedDistrictCount"),
      document.getElementById("sidebarSelectedDistCount")
    ];
    distCountBadges.forEach((b) => {
      if (b) {
        b.textContent = countDist;
        b.classList.toggle("has-selected", countDist > 0);
      }
    });

    // 8. Quick Action Chips Active State
    const btnAll = document.getElementById("miniMapSelectAll");
    if (btnAll) {
      btnAll.classList.toggle("chip-active", countDist === 38);
    }

    const btnFT = document.getElementById("miniMapSelectFT");
    if (btnFT) {
      const isFTAll = FOOTHILL_DISTRICT_IDS.every((id) => currentSelected.includes(id));
      btnFT.classList.toggle("chip-active", isFTAll);
    }

    const btnNR = document.getElementById("miniMapSelectNR");
    if (btnNR) {
      const isNR = ["nw", "nc", "ne"].every((r) => activeRegions.has(r));
      btnNR.classList.toggle("chip-active", isNR);
    }

    const btnSR = document.getElementById("miniMapSelectSR");
    if (btnSR) {
      const isSR = ["sw", "sc", "se"].every((r) => activeRegions.has(r));
      btnSR.classList.toggle("chip-active", isSR);
    }

    // 9. Update Live Selection Summary (Regions, Districts, Blocks)
    if (typeof window.updateSelectionSummary === "function") {
      window.updateSelectionSummary();
    }
  }

  const DISTRICT_BLOCK_COUNTS = {
    1: 9, 2: 5, 3: 11, 4: 11, 5: 18, 6: 11, 7: 16, 8: 14, 9: 11, 10: 18,
    11: 27, 12: 24, 13: 14, 14: 7, 15: 10, 16: 16, 17: 7, 18: 7, 19: 7, 20: 13,
    21: 21, 22: 9, 23: 16, 24: 20, 25: 14, 26: 23, 27: 14, 28: 19, 29: 10, 30: 20,
    31: 20, 32: 6, 33: 5, 34: 17, 35: 19, 36: 11, 37: 16, 38: 18
  };

  window.updateSelectionSummary = function () {
    const regEl = document.getElementById("summaryRegionCount");
    const distEl = document.getElementById("summaryDistrictCount");
    const blkEl = document.getElementById("summaryBlockCount");
    if (!regEl && !distEl && !blkEl) return;

    let currentSelected = [];
    if (typeof getSelectedDistrictsArray === "function") {
      currentSelected = getSelectedDistrictsArray();
    } else if (typeof selectedDistricts !== "undefined" && Array.isArray(selectedDistricts)) {
      currentSelected = selectedDistricts;
    }
    const distCount = currentSelected.length;

    // Count regions that have at least 1 selected district
    let regCount = 0;
    if (miniData && miniData.regions) {
      Object.keys(miniData.regions).forEach((key) => {
        const reg = miniData.regions[key];
        const distIds = reg.district_ids || (reg.districts || []).map((d) => d.id);
        if (distIds && distIds.some((id) => currentSelected.includes(id))) {
          regCount++;
        }
      });
    }

    // Count blocks: If polygon report active, use that; otherwise sum blocks of selected districts
    let blkCount = 0;
    if (
      window.currentBlockReportData &&
      typeof window.currentBlockReportData.totalBlocks === "number" &&
      window.currentBlockReportData.totalBlocks > 0
    ) {
      blkCount = window.currentBlockReportData.totalBlocks;
    } else {
      currentSelected.forEach((id) => {
        blkCount += DISTRICT_BLOCK_COUNTS[id] || 0;
      });
    }

    if (regEl) regEl.textContent = regCount;
    if (distEl) distEl.textContent = distCount;
    if (blkEl) blkEl.textContent = blkCount;
  };

  /**
   * Bind event listeners for UI buttons & actions
   */
  function bindEvents() {
    // Quick Action: All
    const btnSelectAll = document.getElementById("miniMapSelectAll");
    if (btnSelectAll) {
      btnSelectAll.addEventListener("click", (e) => {
        e.stopPropagation();
        if (typeof window.selectAllDistricts === "function") {
          window.selectAllDistricts();
        }
        syncActiveStatesFromDistricts();
      });
    }

    // Quick Action: Foothills (FT)
    const btnFT = document.getElementById("miniMapSelectFT");
    if (btnFT) {
      btnFT.addEventListener("click", (e) => {
        e.stopPropagation();
        const currentSelected = getSelectedDistrictsArray();
        const allFtSelected = FOOTHILL_DISTRICT_IDS.every((id) => currentSelected.includes(id));
        const targetState = !allFtSelected;

        FOOTHILL_DISTRICT_IDS.forEach((id) => {
          const isCurrentlyIn = currentSelected.includes(id);
          if (targetState && !isCurrentlyIn) {
            if (typeof window.toggleDistrict === "function") {
              window.toggleDistrict(id, true);
            }
          } else if (!targetState && isCurrentlyIn) {
            if (typeof window.toggleDistrict === "function") {
              window.toggleDistrict(id, true);
            }
          }
        });
        syncActiveStatesFromDistricts();
      });
    }

    // Quick Action: Northern Region (NR)
    const btnNR = document.getElementById("miniMapSelectNR");
    if (btnNR) {
      btnNR.addEventListener("click", (e) => {
        e.stopPropagation();
        const nrRegions = ["nw", "nc", "ne"];
        const allNrActive = nrRegions.every((r) => activeRegions.has(r));
        nrRegions.forEach((r) => {
          if (!allNrActive && !activeRegions.has(r)) {
            toggleRegion(r);
          } else if (allNrActive) {
            toggleRegion(r);
          }
        });
        syncActiveStatesFromDistricts();
      });
    }

    // Quick Action: Southern Region (SR)
    const btnSR = document.getElementById("miniMapSelectSR");
    if (btnSR) {
      btnSR.addEventListener("click", (e) => {
        e.stopPropagation();
        const srRegions = ["sw", "sc", "se"];
        const allSrActive = srRegions.every((r) => activeRegions.has(r));
        srRegions.forEach((r) => {
          if (!allSrActive && !activeRegions.has(r)) {
            toggleRegion(r);
          } else if (allSrActive) {
            toggleRegion(r);
          }
        });
        syncActiveStatesFromDistricts();
      });
    }

    // Quick Action: Clear
    const btnClear = document.getElementById("miniMapClear");
    if (btnClear) {
      btnClear.addEventListener("click", (e) => {
        e.stopPropagation();
        if (typeof window.clearDistricts === "function") {
          window.clearDistricts();
        }
        syncActiveStatesFromDistricts();
      });
    }

    // Close popover when clicking outside
    document.addEventListener("click", (e) => {
      const popover = document.getElementById("miniMapPopover");
      const btn = document.getElementById("btnOpenMiniMap");
      if (isPopoverOpen && popover && btn) {
        if (!popover.contains(e.target) && !btn.contains(e.target)) {
          closeMiniMapPopover();
        }
      }
    });

    // Close on Escape key
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isPopoverOpen) {
        closeMiniMapPopover();
      }
    });
  }

  /* Global Control Functions */
  window.toggleMiniMapPopover = function (e) {
    if (e) e.stopPropagation();
    const popover = document.getElementById("miniMapPopover");
    const btn = document.getElementById("btnOpenMiniMap");
    if (!popover) return;

    isPopoverOpen = !isPopoverOpen;
    if (isPopoverOpen) {
      popover.style.display = "block";
      if (btn) btn.classList.add("popover-open");
      syncActiveStatesFromDistricts();
    } else {
      popover.style.display = "none";
      if (btn) btn.classList.remove("popover-open");
    }
  };

  function closeMiniMapPopover() {
    const popover = document.getElementById("miniMapPopover");
    const btn = document.getElementById("btnOpenMiniMap");
    if (popover) popover.style.display = "none";
    if (btn) btn.classList.remove("popover-open");
    isPopoverOpen = false;
  }

  window.toggleByDistrictMode = function (isByDistrict) {
    const byRegionView = document.getElementById("byRegionView");
    const byDistrictView = document.getElementById("byDistrictView");
    const toggleBox = document.querySelector(".by-district-toggle-box");
    const chk = document.getElementById("chkByDistrictMode");
    const btnInteractive = document.getElementById("btnInteractiveDistrictToggle");

    if (chk) chk.checked = !!isByDistrict;

    if (btnInteractive) {
      btnInteractive.classList.toggle("active", !!isByDistrict);
      const icon = btnInteractive.querySelector(".btn-visual-icon i");
      if (icon) {
        icon.className = isByDistrict ? "fas fa-city" : "fas fa-map";
      }
      const text = btnInteractive.querySelector(".btn-label-text");
      if (text) {
        text.textContent = isByDistrict ? "By District" : "By Region";
      }
    }

    if (byRegionView && byDistrictView) {
      if (isByDistrict) {
        byRegionView.style.display = "none";
        byDistrictView.style.display = "flex";
        if (toggleBox) toggleBox.classList.add("active");
      } else {
        byRegionView.style.display = "block";
        byDistrictView.style.display = "none";
        if (toggleBox) toggleBox.classList.remove("active");
      }
    }
  };

  window.toggleDistrictModeButton = function () {
    const chk = document.getElementById("chkByDistrictMode");
    const current = chk ? chk.checked : true;
    toggleByDistrictMode(!current);
  };

  window.toggleDetailsDropdown = function () {
    const collapsible = document.getElementById("sidebarDetailsCollapsible");
    const icon = document.getElementById("toggleDetailsIcon");
    const text = document.getElementById("toggleDetailsText");

    if (!collapsible) return;
    const isHidden = collapsible.style.display === "none";

    if (isHidden) {
      collapsible.style.display = "block";
      if (icon) icon.className = "fas fa-chevron-up";
      if (text) text.textContent = "Hide Details (विवरण छुपाएं)";
    } else {
      collapsible.style.display = "none";
      if (icon) icon.className = "fas fa-chevron-down";
      if (text) text.textContent = "Show Details (जिले एवं क्षेत्र सूची)";
    }
  };

  window.filterDistricts = function () {
    const input = document.getElementById("districtSearch");
    if (!input) return;
    const query = input.value.trim().toLowerCase();
    const labels = document.querySelectorAll("#districtGrid .district-checkbox");

    labels.forEach((lbl) => {
      const text = lbl.textContent.toLowerCase();
      lbl.style.display = text.includes(query) ? "flex" : "none";
    });
  };

  window.focusDistrictSection = function () {
    const m = document.querySelector(".sidebar-region-map-box");
    if (m) {
      m.scrollIntoView({ behavior: "smooth", block: "nearest" });
      m.style.transition = "all 0.3s ease";
      m.style.boxShadow = "0 0 0 3px #0284c7, 0 8px 24px rgba(2, 132, 199, 0.25)";
      setTimeout(() => {
        m.style.boxShadow = "";
      }, 1600);
    }
  };

  /* ==========================================================================
     SELECTED AREAS (DISTRICT & BLOCK-WISE) DETAILED MODAL POPUP LOGIC
     ========================================================================== */

  const DISTRICT_REGION_LOOKUP = {
    38: { key: "nw", en: "North-West", hi: "उत्तर-पश्चिम", color: "#00897b" },
    11: { key: "nw", en: "North-West", hi: "उत्तर-पश्चिम", color: "#00897b" },
    13: { key: "nw", en: "North-West", hi: "उत्तर-पश्चिम", color: "#00897b" },
    35: { key: "nw", en: "North-West", hi: "उत्तर-पश्चिम", color: "#00897b" },
    31: { key: "nw", en: "North-West", hi: "उत्तर-पश्चिम", color: "#00897b" },
    34: { key: "nc", en: "North-Central", hi: "उत्तर-मध्य", color: "#1976d2" },
    33: { key: "nc", en: "North-Central", hi: "उत्तर-मध्य", color: "#1976d2" },
    22: { key: "nc", en: "North-Central", hi: "उत्तर-मध्य", color: "#1976d2" },
    10: { key: "nc", en: "North-Central", hi: "उत्तर-मध्य", color: "#1976d2" },
    32: { key: "nc", en: "North-Central", hi: "उत्तर-मध्य", color: "#1976d2" },
    29: { key: "nc", en: "North-Central", hi: "उत्तर-मध्य", color: "#1976d2" },
    36: { key: "ne", en: "North-East", hi: "उत्तर-पूर्व", color: "#7b1fa2" },
    1: { key: "ne", en: "North-East", hi: "उत्तर-पूर्व", color: "#7b1fa2" },
    18: { key: "ne", en: "North-East", hi: "उत्तर-पूर्व", color: "#7b1fa2" },
    28: { key: "ne", en: "North-East", hi: "उत्तर-पूर्व", color: "#7b1fa2" },
    20: { key: "ne", en: "North-East", hi: "उत्तर-पूर्व", color: "#7b1fa2" },
    21: { key: "ne", en: "North-East", hi: "उत्तर-पूर्व", color: "#7b1fa2" },
    19: { key: "ne", en: "North-East", hi: "उत्तर-पूर्व", color: "#7b1fa2" },
    6: { key: "sw", en: "South-West", hi: "दक्षिण-पश्चिम", color: "#e53935" },
    30: { key: "sw", en: "South-West", hi: "दक्षिण-पश्चिम", color: "#e53935" },
    8: { key: "sw", en: "South-West", hi: "दक्षिण-पश्चिम", color: "#e53935" },
    9: { key: "sw", en: "South-West", hi: "दक्षिण-पश्चिम", color: "#e53935" },
    3: { key: "sw", en: "South-West", hi: "दक्षिण-पश्चिम", color: "#e53935" },
    2: { key: "sw", en: "South-West", hi: "दक्षिण-पश्चिम", color: "#e53935" },
    14: { key: "sw", en: "South-West", hi: "दक्षिण-पश्चिम", color: "#e53935" },
    27: { key: "sc", en: "South-Central", hi: "दक्षिण-मध्य", color: "#f57f17" },
    25: { key: "sc", en: "South-Central", hi: "दक्षिण-मध्य", color: "#f57f17" },
    12: { key: "sc", en: "South-Central", hi: "दक्षिण-मध्य", color: "#f57f17" },
    26: { key: "sc", en: "South-Central", hi: "दक्षिण-मध्य", color: "#f57f17" },
    37: { key: "sc", en: "South-Central", hi: "दक्षिण-मध्य", color: "#f57f17" },
    5: { key: "sc", en: "South-Central", hi: "दक्षिण-मध्य", color: "#f57f17" },
    17: { key: "sc", en: "South-Central", hi: "दक्षिण-मध्य", color: "#f57f17" },
    16: { key: "sc", en: "South-Central", hi: "दक्षिण-मध्य", color: "#f57f17" },
    24: { key: "se", en: "South-East", hi: "दक्षिण-पूर्व", color: "#6d4c41" },
    23: { key: "se", en: "South-East", hi: "दक्षिण-पूर्व", color: "#6d4c41" },
    15: { key: "se", en: "South-East", hi: "दक्षिण-पूर्व", color: "#6d4c41" },
    7: { key: "se", en: "South-East", hi: "दक्षिण-पूर्व", color: "#6d4c41" },
    4: { key: "se", en: "South-East", hi: "दक्षिण-पूर्व", color: "#6d4c41" }
  };

  window.summaryModalLanguage = "hi"; // Default Hindi matching Nowcast Warning

  window.openSelectedSummaryModal = async function () {
    const modal = document.getElementById("selectedSummaryModalOverlay");
    if (!modal) return;

    // Ensure modal is attached directly to body so no parent container bounds/scroll can offset it
    if (modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }
    modal.classList.add("active");
    modal.style.setProperty("display", "flex", "important");
    document.body.style.overflow = "hidden";

    // Trigger updateBlockReport if available to ensure live block list
    if (typeof window.updateBlockReport === "function") {
      const currentSelected = typeof getSelectedDistrictsArray === "function" ? getSelectedDistrictsArray() : [];
      if (currentSelected.length > 0 || (typeof drawnItems !== "undefined" && drawnItems.getLayers().length > 0)) {
        try {
          await window.updateBlockReport();
        } catch (err) {
          console.warn("Auto-update block report for modal:", err);
        }
      }
    }

    renderSelectedSummaryModalContent();
  };

  window.closeSelectedSummaryModal = function () {
    const modal = document.getElementById("selectedSummaryModalOverlay");
    if (modal) {
      modal.classList.remove("active");
      modal.style.setProperty("display", "none", "important");
    }
    document.body.style.overflow = "";
  };

  window.toggleSummaryModalLang = function () {
    window.summaryModalLanguage = window.summaryModalLanguage === "en" ? "hi" : "en";
    renderSelectedSummaryModalContent();
  };

  window.handleSummaryModalSort = function (colName) {
    if (!window.summaryModalSort) {
      window.summaryModalSort = { col: "district", dir: "asc" };
    }
    if (window.summaryModalSort.col === colName) {
      window.summaryModalSort.dir = window.summaryModalSort.dir === "asc" ? "desc" : "asc";
    } else {
      window.summaryModalSort.col = colName;
      window.summaryModalSort.dir = "asc";
    }
    renderSelectedSummaryModalContent();
  };

  // Close modal on Escape key
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      const modal = document.getElementById("selectedSummaryModalOverlay");
      if (modal && modal.style.display !== "none") {
        modal.style.display = "none";
      }
    }
  });

  window.renderSelectedSummaryModalContent = function () {
    const isHi = (window.summaryModalLanguage || "hi") === "hi";

    // Update Header Text Elements
    const titleEl = document.getElementById("summaryModalTitle");
    const langBtnTextEl = document.getElementById("summaryModalLangBtnText");
    const distLabelEl = document.getElementById("summaryModalDistLabel");
    const blockLabelEl = document.getElementById("summaryModalBlockLabel");
    const distCountEl = document.getElementById("summaryModalDistCount");
    const blockCountEl = document.getElementById("summaryModalBlockCount");
    const bodyEl = document.getElementById("selectedSummaryModalBody");

    if (titleEl) {
      titleEl.textContent = isHi
        ? "प्रभावित क्षेत्र (जिला एवं प्रखंडवार विवरण)"
        : "Affected Areas (District & Block-wise Details)";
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

    if (!bodyEl) return;

    // Gather districts and blocks
    let tableRows = [];
    let totalDistricts = 0;
    let totalBlocks = 0;

    const currentSelected = typeof getSelectedDistrictsArray === "function" ? getSelectedDistrictsArray() : [];

    // Check if we have block report data from polygon or updateBlockReport
    if (
      window.currentBlockReportData &&
      window.currentBlockReportData.groupedData &&
      Object.keys(window.currentBlockReportData.groupedData).length > 0
    ) {
      const grouped = window.currentBlockReportData.groupedData;
      const totalPerDist = window.currentBlockReportData.totalBlocksCount || {};

      totalDistricts = Object.keys(grouped).length;

      Object.keys(grouped).forEach((distKey) => {
        const blocks = grouped[distKey] || [];
        totalBlocks += blocks.length;

        // Find district obj
        let distObj = null;
        if (typeof districtsData !== "undefined") {
          distObj = districtsData.find(
            (d) =>
              d.name.toLowerCase() === distKey.trim().toLowerCase() ||
              (d.hindi && d.hindi === distKey.trim())
          );
        }

        const distId = distObj ? distObj.id : null;
        const regInfo = distId && DISTRICT_REGION_LOOKUP[distId]
          ? DISTRICT_REGION_LOOKUP[distId]
          : { key: "", en: "Bihar", hi: "बिहार", color: "#64748b" };

        const distDisplayName = isHi
          ? (distObj && distObj.hindi ? distObj.hindi : distKey)
          : (distObj ? distObj.name : distKey);

        const totalInThisDist =
          totalPerDist[distKey] ||
          (distId && DISTRICT_BLOCK_COUNTS[distId]) ||
          blocks.length;

        tableRows.push({
          region: isHi ? regInfo.hi : regInfo.en,
          regionKey: regInfo.key,
          regionColor: regInfo.color,
          district: distDisplayName,
          blocks: blocks,
          affectedCount: blocks.length,
          totalInDist: totalInThisDist,
        });
      });
    } else if (currentSelected.length > 0) {
      // Fallback: User selected districts without polygon
      totalDistricts = currentSelected.length;

      currentSelected.forEach((distId) => {
        let distObj = null;
        if (typeof districtsData !== "undefined") {
          distObj = districtsData.find((d) => d.id === distId);
        }
        const distNameEn = distObj ? distObj.name : `District ${distId}`;
        const distNameHi = distObj && distObj.hindi ? distObj.hindi : distNameEn;
        const distDisplayName = isHi ? distNameHi : distNameEn;

        const regInfo = DISTRICT_REGION_LOOKUP[distId] || {
          key: "",
          en: "Bihar",
          hi: "बिहार",
          color: "#64748b",
        };

        const totalInThisDist = DISTRICT_BLOCK_COUNTS[distId] || 0;
        totalBlocks += totalInThisDist;

        tableRows.push({
          region: isHi ? regInfo.hi : regInfo.en,
          regionKey: regInfo.key,
          regionColor: regInfo.color,
          district: distDisplayName,
          blocks: [isHi ? `सभी ${totalInThisDist} प्रखंड` : `All ${totalInThisDist} Blocks`],
          affectedCount: totalInThisDist,
          totalInDist: totalInThisDist,
        });
      });
    }

    if (distCountEl) distCountEl.textContent = totalDistricts;
    if (blockCountEl) blockCountEl.textContent = totalBlocks;

    // Empty state
    if (tableRows.length === 0) {
      bodyEl.innerHTML = `
        <div style="text-align: center; padding: 48px 20px; color: #64748b;">
          <div style="font-size: 52px; color: #94a3b8; margin-bottom: 14px;">
            <i class="fas fa-map-location-dot"></i>
          </div>
          <h4 style="margin: 0 0 8px 0; color: #1e293b; font-size: 17px; font-weight: 700;">
            ${isHi ? "कोई संभाग, जिला या प्रखंड चयनित नहीं है" : "No Region, District or Block Selected"}
          </h4>
          <p style="margin: 0; font-size: 13.5px; line-height: 1.5; color: #64748b; max-width: 480px; margin: 0 auto;">
            ${
              isHi
                ? "कृपया मैप पर पॉलीगॉन बनाएं, या दाईं ओर दी गई सूची अथवा संभाग मैप से जिलों का चयन करें।"
                : "Please draw a polygon on the map, or select districts from the list or interactive region map."
            }
          </p>
        </div>
      `;
      return;
    }

    // Assign original index for Sr. No. sorting
    tableRows.forEach((r, idx) => {
      r.originalIndex = idx + 1;
    });

    // Multi-column sorting state
    if (!window.summaryModalSort) {
      window.summaryModalSort = { col: "district", dir: "asc" };
    }
    const sort = window.summaryModalSort;

    const getSortIcon = (colName) => {
      if (sort.col !== colName) {
        return '<i class="fas fa-sort" style="color: #94a3b8; margin-left: 6px; font-size: 11px;"></i>';
      }
      return sort.dir === "asc"
        ? '<i class="fas fa-sort-up" style="color: #0284c7; margin-left: 6px; font-size: 12px;"></i>'
        : '<i class="fas fa-sort-down" style="color: #0284c7; margin-left: 6px; font-size: 12px;"></i>';
    };

    // Sort table rows according to active column and direction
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
          const strA = Array.isArray(a.blocks) ? a.blocks.join(", ") : String(a.blocks);
          const strB = Array.isArray(b.blocks) ? b.blocks.join(", ") : String(b.blocks);
          cmp = strA.localeCompare(strB, isHi ? "hi" : "en");
        }
      } else if (sort.col === "total") {
        cmp = a.affectedCount - b.affectedCount;
        if (cmp === 0) cmp = a.totalInDist - b.totalInDist;
      }
      return sort.dir === "asc" ? cmp : -cmp;
    });

    // Render Table with sortable interactive headers
    let tableHtml = `
      <div style="overflow-x: auto;">
        <table class="summary-modal-table">
          <thead>
            <tr>
              <th style="width: 65px; text-align: center; cursor: pointer; user-select: none;" onclick="handleSummaryModalSort('sr')" title="${isHi ? 'क्रम संख्या से सॉर्ट करें' : 'Sort by Sr. No.'}">
                ${isHi ? "क्र.सं." : "Sr."} ${getSortIcon("sr")}
              </th>
              <th style="width: 150px; cursor: pointer; user-select: none;" onclick="handleSummaryModalSort('region')" title="${isHi ? 'संभाग अनुसार सॉर्ट करें' : 'Sort by Region'}">
                ${isHi ? "संभाग / Region" : "Region"} ${getSortIcon("region")}
              </th>
              <th style="width: 180px; cursor: pointer; user-select: none;" onclick="handleSummaryModalSort('district')" title="${isHi ? 'जिला अनुसार सॉर्ट करें' : 'Sort by District'}">
                ${isHi ? "जिला / District" : "District"} ${getSortIcon("district")}
              </th>
              <th style="cursor: pointer; user-select: none;" onclick="handleSummaryModalSort('blocks')" title="${isHi ? 'चयनित प्रखंड अनुसार सॉर्ट करें' : 'Sort by Selected Blocks'}">
                ${isHi ? "चयनित प्रखंड (Selected Blocks)" : "Selected Blocks"} ${getSortIcon("blocks")}
              </th>
              <th style="width: 145px; text-align: center; white-space: nowrap; cursor: pointer; user-select: none;" onclick="handleSummaryModalSort('total')" title="${isHi ? 'कुल प्रखंड संख्या से सॉर्ट करें' : 'Sort by Total Blocks'}">
                ${isHi ? "कुल प्रखंड (चयनित / कुल)" : "Total Blocks"} ${getSortIcon("total")}
              </th>
            </tr>
          </thead>
          <tbody>
    `;

    tableRows.forEach((row, idx) => {
      const blocksStr = Array.isArray(row.blocks) ? row.blocks.join(", ") : String(row.blocks);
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
  };

  // Start initialization when DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadMiniRegionData);
  } else {
    loadMiniRegionData();
  }
})();
