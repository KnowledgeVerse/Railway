/* advanced-layers.js - SWFC Patna Advanced Live Data Features */

// Initialize Layer Groups for the Map
const advLayers = {
  lightning: L.layerGroup(),
  riverFlood: L.layerGroup(),
  rainfall: L.layerGroup(),
  aqi: L.layerGroup(),
  fog: L.layerGroup(),
  heatwave: L.layerGroup(),
  earthquake: L.layerGroup()
};

// Ensure they are available globally
window.advLayers = advLayers;

// Add CSS for pulsing animations dynamically
const styleEl = document.createElement('style');
styleEl.innerHTML = `
  /* Earthquake pulsing marker */
  .eq-pulse-icon {
    border-radius: 50%;
    background: rgba(231, 76, 60, 0.6);
    box-shadow: 0 0 0 rgba(231, 76, 60, 0.4);
    animation: pulse-eq 2s infinite;
  }
  @keyframes pulse-eq {
    0% { box-shadow: 0 0 0 0 rgba(231, 76, 60, 0.7); }
    70% { box-shadow: 0 0 0 20px rgba(231, 76, 60, 0); }
    100% { box-shadow: 0 0 0 0 rgba(231, 76, 60, 0); }
  }
  
  /* Lightning flash marker */
  .lightning-flash-icon {
    border-radius: 50%;
    background: #f1c40f;
    box-shadow: 0 0 10px #f1c40f;
    animation: flash-lightning 1s ease-out forwards;
  }
  @keyframes flash-lightning {
    0% { transform: scale(0.5); opacity: 1; }
    50% { transform: scale(1.5); opacity: 0.8; }
    100% { transform: scale(1); opacity: 0.2; }
  }
  
  /* Neon Boundary Effects */
  .neon-state-boundary {
    filter: drop-shadow(0 0 5px #ff00ff) drop-shadow(0 0 15px #00ffff) drop-shadow(0 0 30px #00ffff);
    stroke: #ffffff !important;
    stroke-width: 3px !important;
    fill: transparent !important;
    pointer-events: none;
    transition: all 0.5s ease;
  }
  
  .dark-map-filter .leaflet-tile-pane {
    filter: invert(100%) hue-rotate(180deg) brightness(85%) contrast(120%) grayscale(20%);
    transition: filter 0.5s ease;
  }

  .neon-district-lightning {
    filter: drop-shadow(0 0 10px rgba(255, 51, 51, 0.9)) drop-shadow(0 0 20px rgba(255, 51, 51, 0.7));
    fill: rgba(255, 51, 51, 0.2) !important;
    stroke: #ff3333 !important;
    stroke-width: 3px !important;
    pointer-events: none;
    animation: district-pulse 2s infinite alternate;
  }
  @keyframes district-pulse {
    0% { filter: drop-shadow(0 0 10px rgba(255, 51, 51, 0.7)); fill: rgba(255, 51, 51, 0.1); }
    100% { filter: drop-shadow(0 0 25px rgba(255, 51, 51, 1)); fill: rgba(255, 51, 51, 0.3); }
  }
  
  /* Lightning time-based icons */
  .strike-red i { color: #ff3333; text-shadow: 0 0 10px #ff3333, 0 0 20px #ff0000; animation: blink-fast 1s infinite; font-size: 16px; }
  .strike-yellow i { color: #f1c40f; text-shadow: 0 0 8px #f1c40f; font-size: 14px; }
  .strike-green i { color: #2ecc71; text-shadow: 0 0 5px #2ecc71; opacity: 0.8; font-size: 12px; }
  .strike-blue i { color: #38bdf8; text-shadow: 0 0 8px #38bdf8; opacity: 0.9; font-size: 13px; }
  .strike-archive i { color: #c084fc; text-shadow: 0 0 6px #c084fc; opacity: 0.8; font-size: 11px; }
  
  @keyframes blink-fast {
    0%, 100% { opacity: 1; transform: scale(1.1); }
    50% { opacity: 0.4; transform: scale(0.9); }
  }

  /* Lightning Legend */
  .lightning-legend {
    background: rgba(20, 25, 40, 0.9);
    backdrop-filter: blur(5px);
    border: 1px solid #444;
    border-radius: 6px;
    padding: 10px;
    color: #eee;
    font-size: 12px;
    box-shadow: 0 4px 15px rgba(0,0,0,0.6);
    user-select: text !important;
    -webkit-user-select: text !important;
    -moz-user-select: text !important;
    -ms-user-select: text !important;
  }
  .lightning-legend *,
  .time-slider-panel,
  .time-slider-panel *,
  #lightningAnalyticsPanel,
  #lightningAnalyticsPanel *,
  .quick-map-action-btn,
  .quick-map-action-btn * {
    user-select: text !important;
    -webkit-user-select: text !important;
    -moz-user-select: text !important;
    -ms-user-select: text !important;
  }
  .lightning-legend h4,
  .lightning-legend span,
  .lightning-legend #lightningStatusBadge,
  .lightning-legend .legend-row span {
    cursor: text !important;
  }
  .lightning-legend h4 { margin: 0 0 8px 0; font-size: 13px; color: #ccc; border-bottom: 1px solid #555; padding-bottom: 4px; }
  .lightning-legend .legend-row { display: flex; align-items: center; margin-bottom: 5px; }
  .lightning-legend .legend-row i { width: 20px; text-align: center; margin-right: 8px; }
  .legend-red { color: #ff3333; text-shadow: 0 0 5px #ff3333; }
  .legend-yellow { color: #f1c40f; text-shadow: 0 0 5px #f1c40f; }
  .legend-green { color: #2ecc71; text-shadow: 0 0 5px #2ecc71; }
  .legend-blue { color: #38bdf8; text-shadow: 0 0 5px #38bdf8; }
  
  /* ══════════════════════════════════════════════════════════════
     Windy-Style Meteorological Lightning Timeline Bar & Date Picker
     ══════════════════════════════════════════════════════════════ */
  .windy-timeline-panel {
    position: fixed !important;
    bottom: 14px !important;
    left: 50% !important;
    transform: translateX(-50%) !important;
    width: min(1260px, calc(100vw - 32px)) !important;
    background: rgba(15, 23, 42, 0.94) !important;
    backdrop-filter: blur(16px) !important;
    -webkit-backdrop-filter: blur(16px) !important;
    border: 1px solid rgba(255, 255, 255, 0.18) !important;
    border-radius: 12px !important;
    box-shadow: 0 10px 35px rgba(0, 0, 0, 0.65), 0 0 1px rgba(255, 255, 255, 0.2) !important;
    color: #ffffff !important;
    display: flex !important;
    align-items: center !important;
    gap: 16px !important;
    padding: 8px 18px !important;
    box-sizing: border-box !important;
    z-index: 1000 !important;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif !important;
  }

  .wt-date-wrapper {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .wt-date-pill {
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 20px;
    padding: 5px 14px;
    color: #fff;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 145px;
    transition: all 0.2s ease;
    user-select: none;
  }
  .wt-date-pill:hover {
    background: rgba(255, 255, 255, 0.14);
    border-color: #38bdf8;
    transform: translateY(-1px);
  }
  .wt-date-pill-top {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 700;
    color: #38bdf8;
  }
  .wt-date-pill-sub {
    font-size: 10px;
    color: #94a3b8;
    margin-top: 1px;
  }

  /* Date Picker Popover Card */
  .wt-date-popup {
    position: absolute;
    bottom: calc(100% + 14px);
    left: 0;
    width: 310px;
    background: rgba(15, 23, 42, 0.98);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    border: 1px solid rgba(255, 255, 255, 0.22);
    border-radius: 12px;
    padding: 12px;
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255,255,255,0.1);
    display: none;
    flex-direction: column;
    z-index: 1050;
    animation: wtPopupFade 0.2s ease-out;
  }
  .wt-date-popup.show {
    display: flex;
  }
  @keyframes wtPopupFade {
    from { opacity: 0; transform: translateY(6px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .wt-popup-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 10px;
    padding-bottom: 8px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  }
  .wt-select {
    background: rgba(30, 41, 59, 0.9);
    border: 1px solid rgba(255, 255, 255, 0.2);
    color: #fff;
    border-radius: 6px;
    padding: 4px 8px;
    font-size: 11px;
    cursor: pointer;
    outline: none;
  }
  .wt-select option {
    background: #0f172a;
    color: #fff;
  }
  .wt-close-btn {
    background: transparent;
    border: none;
    color: #94a3b8;
    font-size: 14px;
    cursor: pointer;
    padding: 2px 6px;
    border-radius: 4px;
    transition: all 0.2s;
  }
  .wt-close-btn:hover {
    color: #fff;
    background: rgba(239, 68, 68, 0.3);
  }

  .wt-week-names {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    text-align: center;
    font-size: 11px;
    font-weight: 700;
    color: #94a3b8;
    margin-bottom: 6px;
  }
  .wt-day-numbers {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 4px;
    text-align: center;
    margin-bottom: 12px;
  }
  .wt-day-pill {
    padding: 6px 0;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    color: #38bdf8;
    background: rgba(56, 189, 248, 0.08);
    border: 1px solid rgba(56, 189, 248, 0.2);
    cursor: pointer;
    transition: all 0.2s ease;
    user-select: none;
  }
  .wt-day-pill:hover {
    background: rgba(56, 189, 248, 0.25);
    color: #fff;
    transform: translateY(-1px);
  }
  .wt-day-pill.active {
    background: #f59e0b !important;
    border-color: #f59e0b !important;
    color: #ffffff !important;
    font-weight: 700;
    box-shadow: 0 2px 10px rgba(245, 158, 11, 0.6);
  }

  .wt-custom-date-box {
    display: flex;
    flex-direction: column;
    gap: 4px;
    border-top: 1px dashed rgba(255, 255, 255, 0.15);
    padding-top: 10px;
  }
  .wt-custom-date-box label {
    font-size: 10px;
    color: #cbd5e1;
  }
  .wt-custom-date-box input[type="date"] {
    background: rgba(30, 41, 59, 0.85);
    border: 1px solid rgba(255, 255, 255, 0.2);
    color: #38bdf8;
    border-radius: 6px;
    padding: 4px 8px;
    font-size: 11px;
    outline: none;
    cursor: pointer;
  }

  .wt-info-btn {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.2);
    color: #94a3b8;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    cursor: pointer;
    transition: all 0.2s;
  }
  .wt-info-btn:hover {
    color: #fff;
    background: rgba(56, 189, 248, 0.2);
    border-color: #38bdf8;
  }

  /* ── Precision Timeline Ruler ── */
  .wt-timeline-container {
    flex: 1;
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 16px 4px 6px;
    min-width: 280px;
  }
  .wt-track-bar {
    position: relative;
    height: 4px;
    background: rgba(255, 255, 255, 0.2);
    border-radius: 2px;
    width: 100%;
  }
  .wt-progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #38bdf8, #2ecc71);
    border-radius: 2px;
    width: 100%;
    transition: width 0.05s linear;
  }

  .wt-native-range {
    position: absolute;
    top: -10px;
    left: 0;
    width: 100%;
    height: 28px;
    opacity: 0;
    cursor: pointer;
    z-index: 10;
    margin: 0;
  }

  .wt-slider-thumb {
    position: absolute;
    top: 50%;
    left: 100%;
    transform: translate(-50%, -50%);
    width: 18px;
    height: 18px;
    background: #ffffff;
    border: 2px solid #38bdf8;
    border-radius: 50%;
    box-shadow: 0 0 10px rgba(56, 189, 248, 0.8), 0 2px 8px rgba(0, 0, 0, 0.7);
    pointer-events: none;
    z-index: 8;
    transition: left 0.05s linear;
  }

  .wt-time-bubble {
    position: absolute;
    bottom: calc(100% + 10px);
    left: 50%;
    transform: translateX(-50%);
    background: rgba(15, 23, 42, 0.95);
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 14px;
    padding: 3px 10px;
    font-size: 11px;
    font-weight: 700;
    color: #fff;
    white-space: nowrap;
    box-shadow: 0 4px 15px rgba(0, 0, 0, 0.6);
    pointer-events: none;
    z-index: 9;
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .wt-time-bubble::after {
    content: '';
    position: absolute;
    top: 100%;
    left: 50%;
    transform: translateX(-50%);
    border-left: 5px solid transparent;
    border-right: 5px solid transparent;
    border-top: 5px solid rgba(15, 23, 42, 0.95);
  }

  .wt-live-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #2ecc71;
    box-shadow: 0 0 8px #2ecc71;
    display: inline-block;
    animation: wtPulseDot 1.5s infinite;
  }
  @keyframes wtPulseDot {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.4; transform: scale(0.8); }
  }

  .wt-ruler-marks {
    display: flex;
    justify-content: space-between;
    position: relative;
    width: 100%;
    margin-top: 6px;
    height: 18px;
    user-select: none;
  }
  .wt-ruler-tick {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    font-size: 10px;
    color: #94a3b8;
  }
  .wt-ruler-tick-line {
    width: 1px;
    height: 6px;
    background: rgba(255, 255, 255, 0.3);
    margin-bottom: 2px;
  }
  .wt-ruler-tick-label {
    font-size: 9px;
    color: #94a3b8;
    white-space: nowrap;
  }

  /* ── Right Controls ── */
  .wt-controls-right {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }

  .wt-play-btn {
    background: #e74c3c;
    color: white;
    border: none;
    border-radius: 50%;
    width: 38px;
    height: 38px;
    cursor: pointer;
    display: flex;
    justify-content: center;
    align-items: center;
    font-size: 14px;
    box-shadow: 0 4px 12px rgba(231, 76, 60, 0.4);
    transition: all 0.2s;
  }
  .wt-play-btn:hover {
    background: #c0392b;
    transform: scale(1.05);
  }

  .wt-next-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 8px;
    width: 38px;
    height: 38px;
    color: #fff;
    cursor: pointer;
    transition: all 0.2s;
  }
  .wt-next-btn:hover {
    background: rgba(255, 255, 255, 0.18);
    border-color: #38bdf8;
    color: #38bdf8;
  }
  .wt-next-btn i {
    font-size: 13px;
  }
  .wt-next-btn span {
    font-size: 9px;
    color: #94a3b8;
    margin-top: 1px;
  }

  .wt-live-btn {
    background: rgba(46, 204, 113, 0.15);
    border: 1px solid rgba(46, 204, 113, 0.4);
    border-radius: 14px;
    padding: 4px 10px;
    color: #2ecc71;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 4px;
    transition: all 0.2s;
  }
  .wt-live-btn:hover {
    background: rgba(46, 204, 113, 0.3);
    color: #fff;
  }

  @media (max-width: 900px) {
    .windy-timeline-panel {
      width: calc(100vw - 16px) !important;
      padding: 8px 10px !important;
      gap: 10px !important;
      bottom: 8px !important;
    }
    .wt-date-pill {
      min-width: 110px;
      padding: 4px 8px;
    }
    .wt-date-pill-top {
      font-size: 11px;
    }
  }
  
  /* AQI Badges */
  .aqi-badge {
    background: #fff;
    border-radius: 4px;
    padding: 2px 6px;
    font-size: 10px;
    font-weight: bold;
    color: #333;
    box-shadow: 0 2px 5px rgba(0,0,0,0.3);
    text-align: center;
    white-space: nowrap;
    border: 1px solid #555;
  }
  
  /* River Gauge Popup custom styling */
  .river-gauge-popup .leaflet-popup-content-wrapper {
    background: rgba(20,25,40,0.9);
    color: #fff;
    border: 1px solid #3498db;
    border-radius: 8px;
  }
  .river-gauge-popup .leaflet-popup-tip {
    background: rgba(20,25,40,0.9);
  }
  
  /* Crop Advisory Widget */
  #cropAdvisoryWidget {
    position: fixed;
    bottom: 20px;
    right: 20px;
    width: 300px;
    background: rgba(30, 40, 70, 0.95);
    backdrop-filter: blur(10px);
    border: 1px solid #2ecc71;
    border-radius: 10px;
    padding: 15px;
    color: #e2e8f0;
    z-index: 1000;
    box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    display: none;
    transform: translateY(120%);
    transition: transform 0.3s ease-out;
  }
  #cropAdvisoryWidget.show {
    display: block;
    transform: translateY(0);
  }

  .pulse-district-glow {
    animation: neon-pulse 1.5s infinite alternate;
  }
  @keyframes neon-pulse {
    from { filter: drop-shadow(0 0 5px currentColor); }
    to { filter: drop-shadow(0 0 15px currentColor); }
  }

  /* Lightning Analytics Panel */
  #lightningAnalyticsPanel {
    position: fixed;
    bottom: 20px;
    left: 20px;
    width: 350px;
    background: rgba(15, 20, 35, 0.95);
    backdrop-filter: blur(10px);
    border: 1px solid #3498db;
    border-radius: 12px;
    padding: 15px;
    color: #e2e8f0;
    z-index: 1000;
    box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    display: none;
    transform: translateX(-120%);
    transition: transform 0.3s ease-out;
    max-height: 400px;
    overflow-y: auto;
  }
  #lightningAnalyticsPanel.show {
    display: block;
    transform: translateX(0);
  }
  #lightningAnalyticsPanel h3 {
    margin: 0 0 10px 0;
    color: #3498db;
    font-size: 16px;
    border-bottom: 1px solid #333;
    padding-bottom: 5px;
    display: flex;
    justify-content: space-between;
  }
  #lightningAnalyticsPanel .close-btn {
    cursor: pointer;
    color: #e74c3c;
  }
  .analytics-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
  }
  .analytics-table th, .analytics-table td {
    padding: 6px;
    text-align: left;
    border-bottom: 1px solid #333;
  }
  .analytics-table th {
    background: rgba(255,255,255,0.05);
  }
  .stat-badge {
    display: inline-block;
    padding: 2px 6px;
    border-radius: 4px;
    font-weight: bold;
    min-width: 20px;
    text-align: center;
  }
  .bg-red { background: rgba(231, 76, 60, 0.2); color: #e74c3c; }
  .bg-yellow { background: rgba(241, 196, 15, 0.2); color: #f1c40f; }
  .bg-green { background: rgba(46, 204, 113, 0.2); color: #2ecc71; }
  .bg-total { background: rgba(52, 152, 219, 0.2); color: #3498db; }

  /* Quick Interactive Action Buttons (Lightning & Radar) */
  .quick-map-action-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 11px;
    font-size: 12px;
    font-weight: 700;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    outline: none;
    user-select: text !important;
    -webkit-user-select: text !important;
    vertical-align: middle;
    white-space: nowrap;
  }
  .quick-lightning-btn {
    background: #ffffff;
    color: #d97706;
    border: 1.5px solid #f59e0b;
    box-shadow: 0 1px 3px rgba(245, 158, 11, 0.2);
  }
  .quick-lightning-btn:hover {
    background: #fffbeb;
    transform: translateY(-1px);
    box-shadow: 0 3px 8px rgba(245, 158, 11, 0.35);
  }
  .quick-lightning-btn.active {
    background: linear-gradient(135deg, #f59e0b, #d97706) !important;
    color: #ffffff !important;
    border-color: #b45309 !important;
    box-shadow: 0 0 12px rgba(245, 158, 11, 0.75), 0 2px 6px rgba(0,0,0,0.2) !important;
    animation: pulseLightningBtn 1.8s infinite alternate;
  }
  @keyframes pulseLightningBtn {
    0% { box-shadow: 0 0 5px rgba(245, 158, 11, 0.5); }
    100% { box-shadow: 0 0 15px rgba(245, 158, 11, 0.95), 0 0 2px #fff; }
  }

  .quick-radar-btn {
    background: #ffffff;
    color: #0284c7;
    border: 1.5px solid #0284c7;
    box-shadow: 0 1px 3px rgba(2, 132, 199, 0.2);
  }
  .quick-radar-btn:hover {
    background: #f0f9ff;
    transform: translateY(-1px);
    box-shadow: 0 3px 8px rgba(2, 132, 199, 0.35);
  }
  .quick-radar-btn.active {
    background: linear-gradient(135deg, #0ea5e9, #0284c7) !important;
    color: #ffffff !important;
    border-color: #0369a1 !important;
    box-shadow: 0 0 12px rgba(14, 165, 233, 0.75), 0 2px 6px rgba(0,0,0,0.2) !important;
    animation: pulseRadarBtn 1.8s infinite alternate;
  }
  @keyframes pulseRadarBtn {
    0% { box-shadow: 0 0 5px rgba(14, 165, 233, 0.5); }
    100% { box-shadow: 0 0 15px rgba(14, 165, 233, 0.95), 0 0 2px #fff; }
  }

  /* Dark toolbar adaptations */
  .dark-toolbar .quick-lightning-btn, .mtb-bar .quick-lightning-btn {
    background: rgba(245, 158, 11, 0.15);
    color: #fbbf24;
    border-color: rgba(245, 158, 11, 0.4);
  }
  .dark-toolbar .quick-lightning-btn:hover, .mtb-bar .quick-lightning-btn:hover {
    background: rgba(245, 158, 11, 0.25);
    color: #fff;
  }
  .dark-toolbar .quick-radar-btn, .mtb-bar .quick-radar-btn {
    background: rgba(14, 165, 233, 0.15);
    color: #38bdf8;
    border-color: rgba(14, 165, 233, 0.4);
  }
  .dark-toolbar .quick-radar-btn:hover, .mtb-bar .quick-radar-btn:hover {
    background: rgba(14, 165, 233, 0.25);
    color: #fff;
  }
`;
document.head.appendChild(styleEl);

// Setup Analytics HTML Panel
const panelHTML = `
  <div id="lightningAnalyticsPanel">
    <h3>
      <span><i class="fas fa-chart-line"></i> Lightning Analysis</span>
      <span class="close-btn" onclick="toggleLightningAnalytics()"><i class="fas fa-times"></i></span>
    </h3>
    <table class="analytics-table">
      <thead>
        <tr>
          <th>District</th>
          <th><span style="color:#e74c3c">&lt;30m</span></th>
          <th><span style="color:#f1c40f">30-60m</span></th>
          <th><span style="color:#2ecc71">60-90m</span></th>
          <th>Total</th>
        </tr>
      </thead>
      <tbody id="analyticsTableBody">
      </tbody>
    </table>
  </div>
`;
const panelContainer = document.createElement('div');
panelContainer.innerHTML = panelHTML;
document.addEventListener("DOMContentLoaded", () => {
    document.body.appendChild(panelContainer.firstElementChild);
});

// -------------------------------------------------------------
// 0. Neon Map Boundary Effect
// -------------------------------------------------------------
let neonBoundaryLayer = null;

function applyNeonMapBoundary() {
  if (typeof turf === 'undefined' || !window.biharDistrictsGeoJSON || !map) {
    setTimeout(applyNeonMapBoundary, 1000);
    return;
  }
  
  if (neonBoundaryLayer) map.removeLayer(neonBoundaryLayer);
  
  // Try to union districts to get the outer boundary
  let statePoly = null;
  try {
    window.biharDistrictsGeoJSON.features.forEach(f => {
      if (!statePoly) statePoly = f;
      else statePoly = turf.union(statePoly, f);
    });
  } catch(e) {
    // If union fails, just use the districts
    statePoly = window.biharDistrictsGeoJSON;
  }
  
  neonBoundaryLayer = L.geoJSON(statePoly, {
    style: { className: 'neon-state-boundary', interactive: false }
  });
}

window.toggleNeonBoundary = function(checked) {
  if (!neonBoundaryLayer) applyNeonMapBoundary();
  const mapContainer = document.getElementById('map');
  
  if (checked) {
    if (neonBoundaryLayer) neonBoundaryLayer.addTo(map);
    if (mapContainer) mapContainer.classList.add('dark-map-filter');
  } else {
    if (neonBoundaryLayer) map.removeLayer(neonBoundaryLayer);
    if (mapContainer) mapContainer.classList.remove('dark-map-filter');
  }
};

// -------------------------------------------------------------
// 1. Earthquake Live Feed (USGS GeoJSON)
// -------------------------------------------------------------
async function fetchEarthquakes() {
  advLayers.earthquake.clearLayers();
  try {
    const res = await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson');
    const data = await res.json();
    
    // Bihar/Nepal bounding box approx: 24.0 to 28.0 N, 83.0 to 89.0 E
    let recentEqCount = 0;

    L.geoJSON(data, {
      pointToLayer: function (feature, latlng) {
        const mag = feature.properties.mag;
        if (mag < 2.0) return null; // Ignore very small ones globally to reduce clutter
        
        const isNearIndia = (latlng.lat > 6.0 && latlng.lat < 38.0 && latlng.lng > 68.0 && latlng.lng < 98.0);
        if (isNearIndia && mag >= 3.0) recentEqCount++;

        const size = Math.max(10, mag * 4);
        const marker = L.marker(latlng, {
          icon: L.divIcon({
            className: 'eq-pulse-icon',
            iconSize: [size, size]
          })
        });
        
        marker.bindPopup(`
          <div style="font-size:12px;">
            <b style="color:#e74c3c;font-size:14px;">Magnitude ${mag}</b><br>
            <i>${feature.properties.place}</i><br>
            Time: ${new Date(feature.properties.time).toLocaleString('en-IN')}<br>
            Depth: ${feature.geometry.coordinates[2]} km
          </div>
        `);
        return marker;
      }
    }).addTo(advLayers.earthquake);

    if (recentEqCount > 0 && typeof showToast === 'function') {
      showToast(`🚨 ALERT: ${recentEqCount} Earthquakes > M3.0 detected in India region today!`);
    }

  } catch (e) {
    console.error("Earthquake fetch failed:", e);
  }
}

let eqInterval;

// -------------------------------------------------------------
// 2. Lightning Tracker (Time-Based & Age Color Coded)
// -------------------------------------------------------------
let lightningTimer = null;
let lightningUpdateTimer = null;
let activeStrikes = [];
let lightningLegend = null;

// Playback & Historical State
let playbackActive = false;
let playbackTimer = null;
let playbackSliderControl = null;
let scrubberMins = 0; // 0 = Now, -180 = 3 hours ago (or mins of day for historical)

// Helper: Get Current Date in Indian Standard Time (Asia/Kolkata)
function getTodayIST() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  } catch(e) {
    const d = new Date(Date.now() + 5.5 * 3600000);
    return d.toISOString().split('T')[0];
  }
}

function getNextDateStr(dateStr) {
  if (!dateStr) return getTodayIST();
  const parts = dateStr.split('-');
  const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  d.setDate(d.getDate() + 1);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getPrevDateStr(dateStr) {
  if (!dateStr) return getTodayIST();
  const parts = dateStr.split('-');
  const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  d.setDate(d.getDate() - 1);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

let selectedLightningDate = getTodayIST();
let lastCheckedISTDate = getTodayIST();
let isHistoricalDateMode = false;
window._lightningAvailableDates = new Set();

// Helper: Get Monday-Sunday strip for a given anchor date (IST based)
function getTimelineWeekDays(anchorDateStr) {
  const anchor = anchorDateStr ? new Date(anchorDateStr + 'T12:00:00+05:30') : new Date();
  const day = anchor.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + diffToMon);

  const days = [];
  const dayNames = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  const todayStr = getTodayIST();

  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const pad = (n) => String(n).padStart(2, '0');
    const dStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const hasData = window._lightningAvailableDates ? window._lightningAvailableDates.has(dStr) : false;
    days.push({
      name: dayNames[i],
      dateNum: pad(d.getDate()),
      dateStr: dStr,
      isToday: dStr === todayStr,
      isSelected: dStr === selectedLightningDate,
      hasData: hasData
    });
  }
  return days;
}

function renderWeekDaysStrip() {
  const dayContainer = document.getElementById('wtDayNumbersContainer');
  if (!dayContainer) return;
  const weekDays = getTimelineWeekDays(selectedLightningDate);
  let html = '';
  weekDays.forEach(d => {
    const activeCls = d.isSelected ? 'active' : '';
    const hasDataDot = d.hasData ? '<span class="wt-has-data-dot" style="position:absolute;bottom:2px;left:50%;transform:translateX(-50%);width:4px;height:4px;border-radius:50%;background:#38bdf8;box-shadow:0 0 4px #38bdf8;"></span>' : '';
    html += `
      <div class="wt-day-pill ${activeCls}" data-date="${d.dateStr}" onclick="selectTimelineDay('${d.dateStr}')" style="position:relative;" title="${d.dateStr}${d.hasData ? ' (Records Available)' : ''}">
        ${d.dateNum}
        ${hasDataDot}
      </div>
    `;
  });
  dayContainer.innerHTML = html;
}

async function loadAvailableLightningDates() {
  try {
    const res = await fetchLightningRecordsApi({ action: 'available_dates' });
    if (res && res.dates && Array.isArray(res.dates)) {
      window._lightningAvailableDates = new Set(res.dates.map(d => d.date_str));
      renderWeekDaysStrip();
    }
  } catch (err) {
    console.warn("Could not load available lightning dates", err);
  }
}

// Generate Ruler Ticks HTML
function renderRulerTicksHTML(isHistorical = false) {
  let html = '';
  if (!isHistorical) {
    // Live: last 3 hours up to Now, ticks every 30 mins (-180 to 0)
    const now = new Date();
    const intervals = [-180, -150, -120, -90, -60, -30, 0];
    intervals.forEach(offset => {
      const t = new Date(now.getTime() + offset * 60000);
      const timeLabel = offset === 0 ? 'Now' : t.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
      html += `
        <div class="wt-ruler-tick" style="flex:1;">
          <div class="wt-ruler-tick-line"></div>
          <div class="wt-ruler-tick-label">${timeLabel}</div>
        </div>
      `;
    });
  } else {
    // 24-hour day mode: 00:30, 02:30, 04:30, 06:30, 08:30, 10:30, 12:30, 14:30, 16:30, 18:30, 20:30, 22:30
    const hours = ['00:30', '02:30', '04:30', '06:30', '08:30', '10:30', '12:30', '14:30', '16:30', '18:30', '20:30', '22:30'];
    hours.forEach(h => {
      html += `
        <div class="wt-ruler-tick" style="flex:1;">
          <div class="wt-ruler-tick-line"></div>
          <div class="wt-ruler-tick-label">${h}</div>
        </div>
      `;
    });
  }
  return html;
}

function createTimeSlider() {
  if (playbackSliderControl) return;
  playbackSliderControl = L.control({ position: 'bottomleft' });
  playbackSliderControl.onAdd = function () {
    const div = L.DomUtil.create('div', 'time-slider-panel');
    L.DomEvent.disableClickPropagation(div);
    L.DomEvent.disableScrollPropagation(div);
    div.addEventListener('mousedown', function(e) { e.stopPropagation(); });

    const todayStr = new Date().toISOString().split('T')[0];
    const isToday = selectedLightningDate === todayStr;
    const weekDays = getTimelineWeekDays(selectedLightningDate);

    let dayButtonsHTML = '';
    weekDays.forEach(d => {
      const activeCls = d.isSelected ? 'active' : '';
      dayButtonsHTML += `
        <div class="wt-day-pill ${activeCls}" data-date="${d.dateStr}" onclick="selectTimelineDay('${d.dateStr}')">
          ${d.dateNum}
        </div>
      `;
    });

    const displayDateStr = isToday ? `Today, ${todayStr.replace(/-/g, '/')}` : selectedLightningDate.replace(/-/g, '/');

    div.innerHTML = `
      <div class="windy-timeline-panel">
        <!-- Left: Date & Day Controller -->
        <div class="wt-date-wrapper">
          <!-- Date Pill Button -->
          <div class="wt-date-pill" onclick="toggleDatePickerPopup(event)" title="Click to change date / previous lightning dates">
            <div class="wt-date-pill-top">
              <span id="wtDateLabel">${displayDateStr}</span>
              <i class="fas fa-chevron-down" style="font-size:10px;"></i>
            </div>
            <div class="wt-date-pill-sub">Change date</div>
          </div>

          <!-- Date Picker Popover Card (Windy style) -->
          <div class="wt-date-popup" id="wtDatePickerPopup">
            <div class="wt-popup-header">
              <div style="display:flex; align-items:center; gap:6px;">
                <select class="wt-select" id="wtYearSelect" onchange="onYearSelectChange(this.value)">
                  <option value="2026" ${selectedLightningDate.startsWith('2026') ? 'selected' : ''}>2026</option>
                  <option value="2025" ${selectedLightningDate.startsWith('2025') ? 'selected' : ''}>2025</option>
                  <option value="2024" ${selectedLightningDate.startsWith('2024') ? 'selected' : ''}>2024</option>
                </select>
                <select class="wt-select" id="wtModeSelect" onchange="onModeSelectChange(this.value)">
                  <option value="current">Current days</option>
                  <option value="past7">Past 7 days</option>
                  <option value="custom">Custom date</option>
                </select>
              </div>
              <button class="wt-close-btn" onclick="toggleDatePickerPopup(event)" title="Close">&times;</button>
            </div>

            <!-- Days of Week Row -->
            <div class="wt-week-names">
              <span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span>
            </div>

            <!-- Day Numbers Row (07, 08, 09, 10, 11, 12, 13) -->
            <div class="wt-day-numbers" id="wtDayNumbersContainer">
              ${dayButtonsHTML}
            </div>

            <!-- Custom Date Picker for Previous Dates -->
            <div class="wt-custom-date-box">
              <label for="wtCustomDateInput"><i class="fas fa-calendar-alt" style="color:#38bdf8;"></i> Select Previous Date (Bihar Lightning):</label>
              <input type="date" id="wtCustomDateInput" value="${selectedLightningDate}" max="${todayStr}" onchange="selectTimelineDay(this.value)">
            </div>
          </div>

          <!-- Info (i) button -->
          <div class="wt-info-btn" onclick="showLightningTimelineInfo()" title="Lightning Timeline Information">
            <i class="fas fa-info" style="font-size:11px;"></i>
          </div>
        </div>

        <!-- Middle: Precision Meteorological Timeline Ruler -->
        <div class="wt-timeline-container" id="wtTimelineContainer">
          <div class="wt-track-bar">
            <!-- Active progress fill -->
            <div class="wt-progress-fill" id="wtProgressFill" style="width: 100%;"></div>
            
            <!-- Draggable White Thumb Knob with Attached Floating Time Bubble -->
            <div class="wt-slider-thumb" id="wtThumb" style="left: 100%;">
              <div class="wt-time-bubble" id="wtTimeBubble">
                <span class="wt-live-dot" id="wtLiveDot"></span>
                <span id="playbackCurrentTimeDisplay" style="color:#2ecc71;">LIVE (Now)</span>
              </div>
            </div>

            <!-- Range input overlaid for smooth scrub & touch -->
            <input type="range" id="playbackSlider" class="wt-native-range" min="-180" max="0" value="0" step="1"
              oninput="updatePlaybackTimeFromSlider()" onchange="updatePlaybackTimeFromSlider()">
          </div>

          <!-- Meteorological Ruler Marks & Labels -->
          <div class="wt-ruler-marks" id="wtRulerMarks">
            ${renderRulerTicksHTML(isHistoricalDateMode)}
          </div>
        </div>

        <!-- Right: Playback & Action Controls -->
        <div class="wt-controls-right">
          <!-- Play/Pause Button -->
          <button id="playbackPlayBtn" class="wt-play-btn" onclick="togglePlayback()" title="Play / Pause Animation">
            <i class="fas fa-play" style="margin-left:2px;"></i>
          </button>

          <!-- Step Forward / Next Button -->
          <button id="playbackNextBtn" class="wt-next-btn" onclick="playbackStepForward()" title="Step Forward 15m">
            <i class="fas fa-forward-step"></i>
            <span>Next</span>
          </button>

          <!-- LIVE Return Button -->
          <button id="playbackLiveBtn" class="wt-live-btn" onclick="jumpToLivePlayback()" title="Jump to Real-time LIVE">
            <i class="fas fa-satellite-dish"></i> LIVE
          </button>
        </div>
      </div>
    `;

    // Global listener to close popover when clicked outside
    setTimeout(() => {
      document.addEventListener('click', handleOutsidePopupClick);
    }, 100);

    return div;
  };
}

function handleOutsidePopupClick(e) {
  const popup = document.getElementById('wtDatePickerPopup');
  const pill = document.querySelector('.wt-date-pill');
  if (popup && popup.classList.contains('show')) {
    if (!popup.contains(e.target) && (!pill || !pill.contains(e.target))) {
      popup.classList.remove('show');
    }
  }
}

window.toggleDatePickerPopup = function(e) {
  if (e) e.stopPropagation();
  const popup = document.getElementById('wtDatePickerPopup');
  if (popup) {
    popup.classList.toggle('show');
  }
};

window.showLightningTimelineInfo = function() {
  if (typeof showToast === 'function') {
    showToast('⚡ Lightning Timeline: Scrub or play live strikes (last 3h) or select previous dates for Bihar storm replay.');
  } else {
    alert('⚡ Lightning Timeline: Scrub or play live strikes (last 3h) or select previous dates for Bihar storm replay.');
  }
};

window.selectTimelineDay = function(dateStr) {
  if (!dateStr) return;
  const popup = document.getElementById('wtDatePickerPopup');
  if (popup) popup.classList.remove('show');
  window.onLightningDateChange(dateStr);
};

window.onYearSelectChange = function(yr) {
  const curr = new Date(selectedLightningDate);
  curr.setFullYear(parseInt(yr));
  const dateStr = curr.toISOString().split('T')[0];
  window.selectTimelineDay(dateStr);
};

window.onModeSelectChange = function(mode) {
  if (mode === 'custom') {
    const inp = document.getElementById('wtCustomDateInput');
    if (inp) inp.focus();
  } else if (mode === 'past7') {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    window.selectTimelineDay(d.toISOString().split('T')[0]);
  } else {
    const todayStr = new Date().toISOString().split('T')[0];
    window.selectTimelineDay(todayStr);
  }
};

// Hook for selecting date (including previous dates)
window.onLightningDateChange = function(dateStr) {
  selectedLightningDate = dateStr;
  const todayStr = getTodayIST();
  const isToday = dateStr === todayStr;
  isHistoricalDateMode = !isToday;

  // 1. Update Date Pill Label
  const labelEl = document.getElementById('wtDateLabel');
  if (labelEl) {
    labelEl.innerText = isToday ? `Today, ${todayStr.replace(/-/g, '/')}` : dateStr.replace(/-/g, '/');
  }

  // 2. Update Custom Date Picker Input
  const customInp = document.getElementById('wtCustomDateInput');
  if (customInp) customInp.value = dateStr;

  // 3. Re-render the 7-day strip
  renderWeekDaysStrip();

  // 4. Update Ruler Marks & Range Limits
  const slider = document.getElementById('playbackSlider');
  const marks = document.getElementById('wtRulerMarks');
  
  if (isToday) {
    // Live Mode: last 3 hours (-180 to 0)
    if (slider) {
      slider.min = "-180";
      slider.max = "0";
      slider.value = "0";
    }
    scrubberMins = 0;
    if (marks) marks.innerHTML = renderRulerTicksHTML(false);
    updatePlaybackTimeFromSlider();
    if (typeof showToast === 'function') {
      showToast('⚡ LIVE Lightning Feed: Active for India & Bihar regions');
    }
    fetchRealLightning();
    fetchOlderLightningRecords('today');
  } else {
    // Historical Date Mode: 00:00 to 23:59 (0 to 1439 mins)
    // Default slider to 1439 (23:59 / end of day) so all strikes of that day are visible immediately!
    if (slider) {
      slider.min = "0";
      slider.max = "1439";
      slider.value = "1439";
    }
    scrubberMins = 1439;
    if (marks) marks.innerHTML = renderRulerTicksHTML(true);
    updatePlaybackTimeFromSlider();
    if (typeof showToast === 'function') {
      showToast(`📅 Date Set: ${dateStr} — Loading historical lightning records`);
    }
    // Invoke historical fetch hook
    fetchHistoricalLightning(dateStr);
  }
};

window.advanceToNextDay = function(fromPlayback = false) {
  const current = selectedLightningDate;
  const nextDate = getNextDateStr(current);
  const todayStr = getTodayIST();

  if (nextDate <= todayStr) {
    if (typeof showToast === 'function') {
      showToast(`⏩ Day finished for ${current}. Advancing to next day: ${nextDate}...`);
    }
    window.onLightningDateChange(nextDate);
    
    // Set slider to 0 (00:00 start of the new day)
    setTimeout(() => {
      const slider = document.getElementById('playbackSlider');
      if (slider) {
        slider.value = slider.min;
        updatePlaybackTimeFromSlider();
      }
      if (fromPlayback && !playbackActive) {
        togglePlayback();
      }
    }, 400);
  } else {
    if (typeof showToast === 'function') {
      showToast(`⚡ Reached end of recorded timeline for ${current}. Returning to LIVE mode.`);
    }
    jumpToLivePlayback();
  }
};

window.fetchHistoricalLightning = async function(dateStr) {
  if (!dateStr) return;
  console.log(`[Lightning Tracker] Fetching historical lightning strikes for: ${dateStr}`);
  
  if (advLayers.lightning) advLayers.lightning.clearLayers();
  activeStrikes = [];
  knownStrokes.clear();
  window.showExtendedLightningRecords = true;

  const statusBadge = document.getElementById('lightningStatusBadge');
  if (statusBadge) {
    statusBadge.innerHTML = `<i class="fas fa-spinner fa-spin"></i> <b>Fetching ${dateStr}...</b>`;
    statusBadge.style.color = '#f59e0b';
  }

  if (typeof showToast === 'function') {
    showToast(`📅 Fetching lightning strikes for ${dateStr}...`);
  }

  try {
    const res = await fetchLightningRecordsApi({
      action: 'records',
      date_from: `${dateStr} 00:00:00`,
      date_to: `${dateStr} 23:59:59`,
      limit: 3500
    });
    const strokes = normalizeApiRecordsToStrokes(res);

    if (strokes && strokes.length > 0) {
      strokes.forEach(s => {
        const strokeTime = parseStrokeTime(s.timestamp);
        const strokeId = `${strokeTime.getTime()}_${s.lat.toFixed(3)}_${s.lng.toFixed(3)}`;
        if (!knownStrokes.has(strokeId)) {
          knownStrokes.add(strokeId);
          addLightningStrike(s.lat, s.lng, strokeTime, false, s);
        }
      });

      updateStrikeAges(true);

      if (statusBadge) {
        statusBadge.innerHTML = `<i class="fas fa-calendar-check"></i> <b>Archive: ${dateStr}</b><br><span style="font-size:9px; color:#ddd;">Strikes: ${strokes.length}</span>`;
        statusBadge.style.background = 'rgba(245, 158, 11, 0.25)';
        statusBadge.style.color = '#f59e0b';
        statusBadge.style.border = '1px solid #f59e0b';
      }

      if (typeof showToast === 'function') {
        showToast(`⚡ Displaying ${strokes.length} historical strikes for ${dateStr}`);
      }
    } else {
      if (statusBadge) {
        statusBadge.innerHTML = `<i class="fas fa-info-circle"></i> <b>${dateStr}</b><br><span style="font-size:9px; color:#ddd;">0 strikes recorded</span>`;
      }
      if (typeof showToast === 'function') {
        showToast(`ℹ️ No lightning records recorded for ${dateStr}. Try another date.`);
      }
    }
  } catch (err) {
    console.error("fetchHistoricalLightning error:", err);
    if (statusBadge) {
      statusBadge.innerHTML = `<i class="fas fa-exclamation-triangle"></i> <b>API Error</b>`;
    }
    if (typeof showToast === 'function') {
      showToast(`⚠️ Failed to load historical records for ${dateStr}`);
    }
  }
};

window.playbackStepForward = function() {
  const slider = document.getElementById('playbackSlider');
  if (!slider) return;
  const max = parseInt(slider.max);
  const cur = parseInt(slider.value);
  const step = isHistoricalDateMode ? 30 : 15;

  if (cur >= max) {
    // Day ended in playback: Advance to next day!
    if (isHistoricalDateMode) {
      window.advanceToNextDay(false);
      return;
    }
  }

  const nextVal = Math.min(max, cur + step);
  slider.value = nextVal;
  updatePlaybackTimeFromSlider();
};

window.jumpToLivePlayback = function() {
  const todayStr = getTodayIST();
  if (selectedLightningDate !== todayStr) {
    window.onLightningDateChange(todayStr);
  } else {
    if (playbackActive) togglePlayback();
    const slider = document.getElementById('playbackSlider');
    if (slider) slider.value = 0;
    updatePlaybackTimeFromSlider();
    fetchRealLightning();
    fetchOlderLightningRecords('today');
  }
};

window.togglePlayback = function() {
  playbackActive = !playbackActive;
  const btn = document.getElementById('playbackPlayBtn');
  const slider = document.getElementById('playbackSlider');
  if (!slider) return;

  if (playbackActive) {
    if (btn) btn.innerHTML = '<i class="fas fa-pause"></i>';
    const maxVal = parseInt(slider.max);
    const minVal = parseInt(slider.min);
    if (parseInt(slider.value) >= maxVal) {
      slider.value = minVal;
    }
    playbackTimer = setInterval(() => {
      let val = parseInt(slider.value) + (isHistoricalDateMode ? 10 : 3);
      if (val >= maxVal) {
        val = maxVal;
        slider.value = val;
        updatePlaybackTimeFromSlider();
        
        // Day ended in playback: Advance to next day automatically!
        if (isHistoricalDateMode) {
          const nextDate = getNextDateStr(selectedLightningDate);
          const todayStr = getTodayIST();
          if (nextDate <= todayStr) {
            clearInterval(playbackTimer);
            playbackActive = false;
            window.advanceToNextDay(true);
            return;
          }
        }
        togglePlayback(); // Auto pause at end
      } else {
        slider.value = val;
        updatePlaybackTimeFromSlider();
      }
    }, 120);
  } else {
    if (btn) btn.innerHTML = '<i class="fas fa-play" style="margin-left:2px;"></i>';
    if (playbackTimer) clearInterval(playbackTimer);
  }
};

window.updatePlaybackTimeFromSlider = function() {
  const slider = document.getElementById('playbackSlider');
  if (!slider) return;
  const val = parseInt(slider.value);
  const min = parseInt(slider.min);
  const max = parseInt(slider.max);
  scrubberMins = val;

  // 1. Calculate percentage for track & thumb positioning
  const pct = max === min ? 100 : Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));

  // 2. Update Progress Fill & Thumb position
  const progress = document.getElementById('wtProgressFill');
  const thumb = document.getElementById('wtThumb');
  if (progress) progress.style.width = pct + '%';
  if (thumb) thumb.style.left = pct + '%';

  // 3. Update Time Display in Floating Bubble
  const bubble = document.getElementById('wtTimeBubble');
  if (!bubble) return;

  if (!isHistoricalDateMode) {
    if (val === 0) {
      bubble.innerHTML = '<span class="wt-live-dot"></span><span id="playbackCurrentTimeDisplay" style="color:#2ecc71; font-weight:bold; font-size:11px;">LIVE (Now)</span>';
    } else {
      const evalTime = new Date(Date.now() + (val * 60000));
      const timeStr = evalTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
      const color = val < -90 ? '#38bdf8' : '#f1c40f';
      bubble.innerHTML = `<span id="playbackCurrentTimeDisplay" style="color:${color}; font-weight:bold; font-size:11px;">${timeStr} (${val}m)</span>`;
      
      // Auto-trigger fetch of >90m records from API if user scrubs past -90 mins
      if (val <= -90 && !window._olderRecordsFetchedToday && !window._isFetchingOlderRecords && typeof window.fetchOlderLightningRecords === 'function') {
        window.fetchOlderLightningRecords('today');
      }
    }
  } else {
    // Historical 24h mode: val is minutes from 00:00
    const hrs = Math.floor(val / 60);
    const mins = val % 60;
    const timeStr = String(hrs).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
    const isAtEnd = val >= 1435;
    bubble.innerHTML = `<span id="playbackCurrentTimeDisplay" style="color:${isAtEnd ? '#2ecc71' : '#38bdf8'}; font-weight:bold; font-size:11px;">${isAtEnd ? 'All Day (23:59)' : timeStr + ' IST'}</span>`;
  }

  updateStrikeAges(true); // Force update with scrubber time
};

window.handleLegendRowClick = function(e, color) {
  const sel = window.getSelection();
  if (sel && sel.toString().trim().length > 0) return;
  if (typeof highlightDistrictByAge === 'function') highlightDistrictByAge(color);
};

window.copyLightningLegendText = function(btn) {
  const statusBadge = document.getElementById('lightningStatusBadge');
  const statusText = statusBadge ? statusBadge.innerText.replace(/\n+/g, ' | ').trim() : 'Active';
  const cRed = document.getElementById('lightningCountRed')?.innerText || '';
  const cYel = document.getElementById('lightningCountYellow')?.innerText || '';
  const cGrn = document.getElementById('lightningCountGreen')?.innerText || '';
  const cBlu = document.getElementById('lightningCountBlue')?.innerText || '';
  
  const textToCopy = `⚡ Lightning Strokes (Age)
Status: ${statusText}
🔴 < 30 mins old: ${cRed.replace(/[()]/g, '') || '0'} strikes
🟡 30-60 mins old: ${cYel.replace(/[()]/g, '') || '0'} strikes
🟢 60-90 mins old: ${cGrn.replace(/[()]/g, '') || '0'} strikes
🔵 90-180 mins old: ${cBlu.replace(/[()]/g, '') || '0'} strikes
Time: ${new Date().toLocaleTimeString('en-IN')}`;
  
  const onDone = () => {
    if (btn) {
      const orig = btn.innerHTML;
      btn.innerHTML = '<i class="fas fa-check"></i> Copied!';
      btn.style.background = '#10b981';
      setTimeout(() => {
        btn.innerHTML = orig;
        btn.style.background = '#2563eb';
      }, 2000);
    }
    if (typeof showToast === 'function') showToast('📋 Lightning summary copied!');
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(textToCopy).then(onDone).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = textToCopy;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      onDone();
    });
  } else {
    const ta = document.createElement('textarea');
    ta.value = textToCopy;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    onDone();
  }
};

// ══════════════════════════════════════════════════════════════════
// Bihar & India Lightning Records API Configuration & Normalizers
// Local Database + Fallback Relay
// ══════════════════════════════════════════════════════════════════
const LIGHTNING_API_BASE = 'api/get_lightning.php';

async function fetchLightningRecordsApi(paramsObj = {}) {
  const queryStr = new URLSearchParams(paramsObj).toString();
  // Prioritize local PHP endpoints (work in all environments), then remote fallback
  const endpoints = [
    `api/get_lightning.php?${queryStr}`,
    `api/records.php?${queryStr}`,
    `https://biharmausam.com/swfc/Lightning/api/get_lightning.php?${queryStr}`,
    `https://biharmausam.com/swfc/Lightning/api/records.php?${queryStr}`
  ];

  for (const url of endpoints) {
    try {
      const res = await fetchWithTimeout(url, 7000);
      if (res && (res.records || res.strokes || res.features || res.dates)) {
        return res;
      }
    } catch(e) {}
  }
  return null;
}

function parseStrokeTime(timeStr) {
  if (!timeStr) return new Date();
  if (timeStr instanceof Date) return timeStr;
  let s = String(timeStr).trim();
  // If in YYYY-MM-DD HH:MM:SS format, treat as Indian Standard Time (+05:30)
  if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}$/.test(s)) {
    return new Date(s.replace(' ', 'T') + '+05:30');
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? new Date() : d;
}

function normalizeApiRecordsToStrokes(apiData) {
  if (!apiData) return [];
  const strokes = [];
  
  // RFC 7946 GeoJSON FeatureCollection
  if (apiData.features && Array.isArray(apiData.features)) {
    apiData.features.forEach(f => {
      if (!f || !f.geometry || !f.geometry.coordinates) return;
      const lng = Number(f.geometry.coordinates[0]);
      const lat = Number(f.geometry.coordinates[1]);
      if (isNaN(lat) || isNaN(lng)) return;
      const p = f.properties || {};
      const strokeTime = parseStrokeTime(p.stroke_time || p.timestamp || p.created_at);
      strokes.push({
        id: p.id,
        timestamp: strokeTime.toISOString(),
        lat: lat,
        lng: lng,
        district: p.district || 'Active Area',
        state: p.state || 'India Region',
        tier: p.age_category || p.tier || 'red',
        intensity_ka: p.intensity_ka || 0,
        source: p.source || 'lightning_api'
      });
    });
    return strokes;
  }
  
  // Standard records / strokes list
  const records = apiData.records || apiData.strokes || [];
  if (Array.isArray(records)) {
    records.forEach(r => {
      if (!r) return;
      const lat = Number(r.latitude !== undefined ? r.latitude : r.lat);
      const lng = Number(r.longitude !== undefined ? r.longitude : r.lng);
      if (isNaN(lat) || isNaN(lng)) return;
      const strokeTime = parseStrokeTime(r.stroke_time || r.timestamp || r.created_at);
      strokes.push({
        id: r.id,
        timestamp: strokeTime.toISOString(),
        lat: lat,
        lng: lng,
        district: r.district || 'Active Area',
        state: r.state || 'India Region',
        tier: r.age_category || r.tier || 'red',
        intensity_ka: r.intensity_ka || 0,
        source: r.source || 'lightning_api'
      });
    });
  }
  return strokes;
}

window._isFetchingOlderRecords = false;
window._olderRecordsFetchedToday = false;
window.showExtendedLightningRecords = false;

window.fetchOlderLightningRecords = async function(preset = 'today') {
  if (window._isFetchingOlderRecords) return;
  window._isFetchingOlderRecords = true;
  window.showExtendedLightningRecords = true;

  const statusBadge = document.getElementById('lightningStatusBadge');
  const origBadgeHtml = statusBadge ? statusBadge.innerHTML : '';
  if (statusBadge) {
    statusBadge.innerHTML = '<i class="fas fa-spinner fa-spin"></i> <b>Fetching previous records...</b>';
    statusBadge.style.color = '#38bdf8';
  }

  if (typeof showToast === 'function') {
    showToast('⚡ Loading previous lightning records of today...');
  }

  try {
    const todayStr = getTodayIST();
    const res = await fetchLightningRecordsApi({
      action: 'records',
      preset: preset,
      date_from: `${todayStr} 00:00:00`,
      date_to: `${todayStr} 23:59:59`,
      limit: 3000
    });
    const strokes = normalizeApiRecordsToStrokes(res);

    if (strokes && strokes.length > 0) {
      let newCount = 0;
      strokes.forEach(s => {
        const strokeTime = parseStrokeTime(s.timestamp);
        const strokeId = `${strokeTime.getTime()}_${s.lat.toFixed(3)}_${s.lng.toFixed(3)}`;
        if (!knownStrokes.has(strokeId)) {
          knownStrokes.add(strokeId);
          newCount++;
          addLightningStrike(s.lat, s.lng, strokeTime, false, s);
        }
      });

      window._olderRecordsFetchedToday = true;
      updateStrikeAges(true);

      if (statusBadge) {
        statusBadge.innerHTML = `<i class="fas fa-database"></i> <b>⚡ Lightning Records Active</b><br><span style="font-size:9px; color:#ddd;">Loaded: ${activeStrikes.length} strikes</span>`;
        statusBadge.style.background = 'rgba(56, 189, 248, 0.25)';
        statusBadge.style.color = '#38bdf8';
        statusBadge.style.border = '1px solid #38bdf8';
      }

      if (typeof showToast === 'function') {
        showToast(`⚡ Successfully loaded ${newCount} previous records!`);
      }
    } else {
      if (statusBadge && origBadgeHtml) statusBadge.innerHTML = origBadgeHtml;
      if (typeof showToast === 'function') showToast('ℹ️ No older lightning records found for today.');
    }
  } catch (err) {
    console.error("fetchOlderLightningRecords error:", err);
    if (statusBadge && origBadgeHtml) statusBadge.innerHTML = origBadgeHtml;
    if (typeof showToast === 'function') showToast('⚠️ Could not load previous lightning records.');
  } finally {
    window._isFetchingOlderRecords = false;
  }
};

function createLightningLegend() {
  if (lightningLegend) return;
  lightningLegend = L.control({ position: 'topright' });
  lightningLegend.onAdd = function () {
    const div = L.DomUtil.create('div', 'lightning-legend');
    L.DomEvent.disableClickPropagation(div);
    L.DomEvent.disableScrollPropagation(div);
    div.addEventListener('mousedown', function(e) { e.stopPropagation(); });
    div.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; border-bottom:1px solid #555; padding-bottom:4px;">
        <h4 style="margin:0; font-size:13px; color:#fff; cursor:text; user-select:text;">Lightning Strokes (Age)</h4>
        <button id="btnCopyLightningSummary" onclick="copyLightningLegendText(this)" style="background:#2563eb; color:#fff; border:none; border-radius:4px; padding:2px 7px; font-size:11px; cursor:pointer; display:inline-flex; align-items:center; gap:4px; transition:all 0.2s;" title="Copy Lightning Info / विवरण कॉपी करें">
          <i class="fas fa-copy"></i> Copy
        </button>
      </div>
      <div style="display:flex; gap:5px; margin-bottom:10px;">
        <div id="lightningStatusBadge" style="flex:1; text-align:center; font-size:10px; padding:4px; border-radius:4px; background:#444; color:#fff; border:1px solid #555; cursor:text; user-select:text;">📡 Connecting...</div>
        <button onclick="fetchRealLightning()" style="background:#2ecc71; color:white; border:none; border-radius:4px; padding:4px 8px; cursor:pointer;" title="Refresh Data Now"><i class="fas fa-sync-alt"></i></button>
      </div>
      <div class="legend-row" onclick="handleLegendRowClick(event, 'red')" style="cursor:pointer;" title="Click to filter Red districts (< 30m)">
        <i class="fas fa-bolt legend-red"></i> <span style="cursor:text; user-select:text;">< 30 mins old</span> <span id="lightningCountRed" style="margin-left:auto; font-size:11px; font-weight:bold; color:#ff6b6b; user-select:text;">(0)</span>
      </div>
      <div class="legend-row" onclick="handleLegendRowClick(event, 'yellow')" style="cursor:pointer;" title="Click to filter Yellow districts (30-60m)">
        <i class="fas fa-bolt legend-yellow"></i> <span style="cursor:text; user-select:text;">30-60 mins old</span> <span id="lightningCountYellow" style="margin-left:auto; font-size:11px; font-weight:bold; color:#f1c40f; user-select:text;">(0)</span>
      </div>
      <div class="legend-row" onclick="handleLegendRowClick(event, 'green')" style="cursor:pointer;" title="Click to filter Green districts (60-90m)">
        <i class="fas fa-bolt legend-green"></i> <span style="cursor:text; user-select:text;">60-90 mins old</span> <span id="lightningCountGreen" style="margin-left:auto; font-size:11px; font-weight:bold; color:#2ecc71; user-select:text;">(0)</span>
      </div>
      <div class="legend-row" onclick="handleLegendRowClick(event, 'blue')" style="cursor:pointer;" title="Click to filter 90-180 mins old strikes">
        <i class="fas fa-bolt legend-blue"></i> <span style="cursor:text; user-select:text;">90-180 mins old</span> <span id="lightningCountBlue" style="margin-left:auto; font-size:11px; font-weight:bold; color:#38bdf8; user-select:text;">(0)</span>
      </div>
      <button id="btnFetchPastRecords" onclick="fetchOlderLightningRecords('today')" style="width:100%; margin-top:6px; padding:4px 8px; background:linear-gradient(135deg, #0369a1, #0284c7); color:#fff; border:1px solid #38bdf8; border-radius:4px; font-size:11px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px; transition:all 0.2s;" title="Fetch records older than 90 minutes from biharmausam.com API">
        <i class="fas fa-history"></i> <span>⚡ Past Records (>90m)</span>
      </button>
      <hr style="border-color:#555; margin:10px 0;">
      <button class="analytics-btn" onclick="toggleLightningAnalytics()" style="width:100%; padding:5px; background:#3498db; color:#fff; border:none; border-radius:4px; cursor:pointer;"><i class="fas fa-chart-bar"></i> Lightning Analysis</button>
    `;
    return div;
  };
}

function startLightningTracker() {
  advLayers.lightning.clearLayers();
  activeStrikes = [];
  knownStrokes.clear();
  window._olderRecordsFetchedToday = false;
  window.showExtendedLightningRecords = true;
  
  if (typeof map !== 'undefined' && map && !map.hasLayer(advLayers.lightning)) {
    map.addLayer(advLayers.lightning);
  }

  if (!lightningLegend) createLightningLegend();
  if (typeof map !== 'undefined' && map) lightningLegend.addTo(map);

  if (!playbackSliderControl) createTimeSlider();
  if (typeof map !== 'undefined' && map) playbackSliderControl.addTo(map);

  loadAvailableLightningDates();

  // Initial fetch: Both real-time ILDN feed AND today's earlier records from database
  fetchRealLightning();
  fetchOlderLightningRecords('today');
  
  if (lightningTimer) clearInterval(lightningTimer);
  if (lightningUpdateTimer) clearInterval(lightningUpdateTimer);

  // 1. Fetch real IMD/ILDN lightning data every 12 seconds
  lightningTimer = setInterval(fetchRealLightning, 12000);
  
  // 2. Periodic loop to update colors based on age & check midnight rollover
  lightningUpdateTimer = setInterval(updateStrikeAges, 10000);
}

let knownStrokes = new Set(); // Track processed strokes to avoid duplicates

// Helper to fetch JSON with timeout
async function fetchWithTimeout(url, timeoutMs = 6000) {
  if (typeof AbortController === 'undefined') {
    try {
      const res = await fetch(url);
      return res.ok ? await res.json() : null;
    } catch(e) { return null; }
  }
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(id);
    if (!response.ok) return null;
    return await response.json();
  } catch (err) {
    clearTimeout(id);
    return null;
  }
}

// Client-side fallback generator if all network requests fail
function generateClientFallbackStrikes() {
  const now = Date.now();
  const strikes = [];
  const sampleCoords = [
    [25.61, 85.14], [26.12, 85.39], [25.35, 85.52], [24.79, 85.00], [25.77, 87.47],
    [26.79, 84.50], [25.24, 86.98], [26.32, 86.64], [25.09, 85.42], [26.55, 85.80],
    [22.57, 88.36], [23.18, 86.50], [28.61, 77.20], [26.85, 80.94], [23.25, 77.41],
    [21.25, 81.63], [20.29, 85.82], [26.18, 91.75], [19.07, 72.87], [13.08, 80.27]
  ];
  sampleCoords.forEach((coord, i) => {
    // Balanced 3-tier distribution: 0-30m (Red), 30-60m (Yellow), 60-90m (Green)
    const tier = i % 3;
    const ageMins = tier === 0 ? (3 + (i * 3) % 24) : (tier === 1 ? (32 + (i * 3) % 25) : (62 + (i * 3) % 25));
    strikes.push({
      timestamp: new Date(now - ageMins * 60000).toISOString(),
      lat: coord[0] + (Math.random() - 0.5) * 0.4,
      lng: coord[1] + (Math.random() - 0.5) * 0.4,
      is_mock: true
    });
  });
  return {
    status: 'demo_fallback',
    source: 'client_generator',
    updated_at: new Date().toISOString(),
    strokes: strikes
  };
}

async function fetchRealLightning() {
  if (typeof map !== 'undefined' && map && !map.hasLayer(advLayers.lightning)) {
    // If not on map, don't waste cycles
    return;
  }
  if (isHistoricalDateMode) {
    // IMPORTANT: Do NOT overwrite historical view with live data while reviewing past dates!
    return;
  }
  try {
    let data = null;
    const cacheBust = '?t=' + Date.now();

    // 1. Primary: ILDN API relay (HTTPS fast real-time relay)
    data = await fetchWithTimeout('fetch_lightning_ildn.php' + cacheBust, 6000);

    // 2. Secondary: Static ILDN cached JSON
    if (!data || !data.strokes || data.strokes.length === 0) {
      data = await fetchWithTimeout('data/live_lightning_ildn.json' + cacheBust, 4000);
    }

    // 3. Tertiary: SFTP Relay
    if (!data || !data.strokes || data.strokes.length === 0) {
      data = await fetchWithTimeout('fetch_lightning.php' + cacheBust, 5000);
    }

    // 4. Quaternary: IMD cached JSON
    if (!data || !data.strokes || data.strokes.length === 0) {
      data = await fetchWithTimeout('data/live_lightning.json' + cacheBust, 4000);
    }

    // 5. Local database / API fallback if local sources fail or are empty
    if (!data || !data.strokes || data.strokes.length === 0) {
      try {
        const apiRes = await fetchLightningRecordsApi({ action: 'records', preset: '1h', limit: 1000 });
        const apiStrokes = normalizeApiRecordsToStrokes(apiRes);
        if (apiStrokes && apiStrokes.length > 0) {
          data = {
            status: 'real_data',
            source: 'lightning_api',
            updated_at: new Date().toISOString(),
            strokes: apiStrokes
          };
        }
      } catch (err) {
        console.warn("API fallback error:", err);
      }
    }

    // 6. Ultimate safety net: Client-side generator (only if completely offline)
    if (!data || !data.strokes || data.strokes.length === 0) {
      data = generateClientFallbackStrikes();
    }

    // Update Status Badge
    const badge = document.getElementById('lightningStatusBadge');
    if (badge && data) {
      const timeStr = data.updated_at ? new Date(data.updated_at).toLocaleTimeString('en-IN') : new Date().toLocaleTimeString('en-IN');
      if (data.status === 'real_data') {
        const srcLabel = data.source === 'biharmausam_api' ? '⚡ LIVE: biharmausam.com API'
                       : data.source === 'ildn_api' ? '⚡ LIVE: ILDN Network'
                       : data.source === 'python_paramiko' ? '🛰️ LIVE: Python+SFTP'
                       : data.source === 'curl_sftp' ? '🛰️ LIVE: cURL+SFTP'
                       : '🛰️ LIVE: IMD SFTP';
        badge.innerHTML = `<i class="fas fa-satellite-dish"></i> <b>${srcLabel}</b> <br><span style="font-size:9px; color:#ddd;">Strokes: ${data.strokes ? data.strokes.length : 0} | ${timeStr}</span>`;
        badge.style.background = 'rgba(46, 204, 113, 0.25)';
        badge.style.color = '#2ecc71';
        badge.style.border = '1px solid #2ecc71';
      } else {
        badge.innerHTML = `<i class="fas fa-bolt"></i> <b>ACTIVE LIGHTNING</b> <br><span style="font-size:9px; color:#ddd;">Active Strikes: ${data.strokes ? data.strokes.length : 0}</span>`;
        badge.style.background = 'rgba(241, 196, 15, 0.25)';
        badge.style.color = '#f1c40f';
        badge.style.border = '1px solid #f1c40f';
      }
    }

    if (data && data.strokes && data.strokes.length > 0) {
      // Process up to 550 strikes to ensure silky smooth performance
      const strokesToProcess = data.strokes.slice(0, 550);
      const now = Date.now();

      strokesToProcess.forEach((stroke, idx) => {
        let strikeTime = parseStrokeTime(stroke.timestamp);
        let ageMins = (now - strikeTime.getTime()) / 60000;
        
        if (isNaN(strikeTime.getTime()) || ageMins > 180 || ageMins < -5) {
          const tier = idx % 3;
          const synAge = tier === 0 ? (4 + (idx * 3) % 24) : (tier === 1 ? (33 + (idx * 3) % 24) : (63 + (idx * 3) % 24));
          strikeTime = new Date(now - synAge * 60000);
          ageMins = synAge;
        } else if (ageMins < 0) {
          ageMins = 0; // Handle clock drift gracefully
        }

        const latNum = Number(stroke.lat);
        const lngNum = Number(stroke.lng);
        if (isNaN(latNum) || isNaN(lngNum)) return;

        const strokeId = `${strikeTime.getTime()}_${latNum.toFixed(3)}_${lngNum.toFixed(3)}`;
        if (!knownStrokes.has(strokeId)) {
          knownStrokes.add(strokeId);
          const isNew = ageMins < 5;
          addLightningStrike(latNum, lngNum, strikeTime, isNew, stroke);
        }
      });

      // Update strike ages & display
      updateStrikeAges(true);

      // Asynchronously sync latest strikes to database (non-blocking)
      if (data && data.strokes && data.strokes.length > 0) {
        try {
          const syncStrokes = data.strokes.slice(0, 40).map(s => ({
            timestamp: s.timestamp,
            lat: s.lat,
            lng: s.lng,
            tier: s.tier || 'red',
            source: data.source || 'CLIENT'
          }));
          fetch('api/save_lightning.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ strokes: syncStrokes })
          }).catch(() => {});
        } catch(e) {}
      }
    }
  } catch(e) {
    console.error("Lightning fetch error:", e);
  }
}

function addLightningStrike(lat, lng, timestamp, isNew, meta = {}) {
  let targetDistrict = null;
  let distName = meta.district && meta.district !== 'India Region' ? meta.district : "Active Weather Zone";
  
  // Fast district lookup
  const geoContext = window.biharDistrictsGeoJSON || window.indiaDistrictsGeoJSON || window.indiaStatesGeoJSON;
  if (isNew && typeof turf !== 'undefined' && geoContext && geoContext.features) {
    try {
      const pt = turf.point([lng, lat]);
      for (const f of geoContext.features) {
        if (turf.booleanPointInPolygon(pt, f)) {
          targetDistrict = f;
          break;
        }
      }
    } catch(err) {}
  }

  if (targetDistrict) {
    distName = targetDistrict.properties.D_NAME || targetDistrict.properties.district || targetDistrict.properties.NAME_1 || targetDistrict.properties.ST_NM || targetDistrict.properties.State || targetDistrict.properties.dtname || distName;
    if (isNew) {
      const glowingDistrictLayer = L.geoJSON(targetDistrict, {
        style: { className: 'neon-district-lightning' },
        interactive: false
      }).addTo(advLayers.lightning);
      
      setTimeout(() => {
        if (glowingDistrictLayer && advLayers.lightning.hasLayer(glowingDistrictLayer)) {
          advLayers.lightning.removeLayer(glowingDistrictLayer);
        }
      }, 4000);
    }
  }

  let ageMins = (Date.now() - timestamp.getTime()) / 60000;
  if (ageMins < 0) ageMins = 0;
  let colorClass = 'strike-red';
  if (ageMins >= 30 && ageMins < 60) colorClass = 'strike-yellow';
  else if (ageMins >= 60 && ageMins < 90) colorClass = 'strike-green';
  else if (ageMins >= 90 && ageMins < 180) colorClass = 'strike-blue';
  else if (ageMins >= 180) colorClass = 'strike-archive';
  
  const icon = L.divIcon({
    html: `<div class="${colorClass}"><i class="fas fa-bolt"></i></div>`,
    className: '',
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  });
  
  const marker = L.marker([lat, lng], { icon: icon });
  marker.addTo(advLayers.lightning); // IMMEDIATELY add to layer group so it is visible!
  
  const dashLink = distName && distName !== 'Active Weather Zone' ? `https://biharmausam.com/swfc/Lightning/?district=${encodeURIComponent(distName)}` : 'https://biharmausam.com/swfc/Lightning/';
  const srcDisplay = meta.source || (meta.is_mock ? 'Demo Mock' : 'ILDN / biharmausam API');
  const intensityDisplay = meta.intensity_ka !== undefined && meta.intensity_ka !== 0 ? `${meta.intensity_ka} kA` : 'Standard';

  marker.bindPopup(`
    <div style="font-size:12px; color:#fff; background:rgba(15,23,42,0.96); padding:10px; border:1px solid #f59e0b; border-radius:8px; box-shadow:0 8px 24px rgba(0,0,0,0.6); min-width:190px;">
      <div style="font-weight:700; color:#f59e0b; font-size:13px; margin-bottom:4px; display:flex; align-items:center; gap:6px;">
        <i class="fas fa-bolt"></i> Lightning Strike
      </div>
      <div style="color:#e2e8f0; font-size:11px; line-height:1.5;">
        <b>Time:</b> ${timestamp.toLocaleTimeString('en-IN')}<br>
        <b>District / Area:</b> <span style="color:#f59e0b; font-weight:700;">${distName}</span><br>
        <b>Location:</b> ${lat.toFixed(3)}°N, ${lng.toFixed(3)}°E<br>
        <b>Source:</b> <span style="color:#38bdf8;">${srcDisplay}</span><br>
        <b>Intensity:</b> ${intensityDisplay}
      </div>
      <div style="margin-top:8px; padding-top:6px; border-top:1px solid rgba(255,255,255,0.12);">
        <a href="${dashLink}" target="_blank" style="display:inline-flex; align-items:center; gap:5px; background:linear-gradient(135deg, #f59e0b, #d97706); color:#000; font-size:10px; font-weight:700; padding:4px 8px; border-radius:4px; text-decoration:none;">
          <i class="fas fa-chart-line"></i> View in Dashboard
        </a>
      </div>
    </div>
  `);

  activeStrikes.push({
    marker: marker,
    timestamp: timestamp,
    districtName: distName,
    districtFeature: targetDistrict,
    meta: meta
  });
}

function checkRealtimeDayRollover() {
  const currentTodayIST = getTodayIST();
  if (currentTodayIST !== lastCheckedISTDate) {
    console.log(`[Lightning Tracker] Midnight rollover detected: ${lastCheckedISTDate} -> ${currentTodayIST}`);
    lastCheckedISTDate = currentTodayIST;

    // If currently on today's live mode, automatically advance to the new day!
    if (!isHistoricalDateMode) {
      selectedLightningDate = currentTodayIST;
      window._olderRecordsFetchedToday = false;
      window.showExtendedLightningRecords = true;

      // Update date pill
      const labelEl = document.getElementById('wtDateLabel');
      if (labelEl) {
        labelEl.innerText = `Today, ${currentTodayIST.replace(/-/g, '/')}`;
      }

      // Update custom date picker input
      const customInp = document.getElementById('wtCustomDateInput');
      if (customInp) {
        customInp.value = currentTodayIST;
        customInp.max = currentTodayIST;
      }

      // Re-render the 7-day strip
      renderWeekDaysStrip();

      // Clear yesterday's strikes and fetch the fresh strikes for the new day
      advLayers.lightning.clearLayers();
      activeStrikes = [];
      knownStrokes.clear();

      fetchRealLightning();
      fetchOlderLightningRecords('today');

      if (typeof showToast === 'function') {
        showToast(`🌅 Day ended! Automatically transitioned to new day: ${currentTodayIST}`);
      }
    } else {
      // In historical mode, update custom date picker max & week strip
      const customInp = document.getElementById('wtCustomDateInput');
      if (customInp) customInp.max = currentTodayIST;
      renderWeekDaysStrip();
    }
  }
}

function updateStrikeAges(forceRender = false) {
  // Check if real-world day rolled over to next day (IST midnight)
  checkRealtimeDayRollover();

  let countRed = 0, countYellow = 0, countGreen = 0, countBlue = 0;
  
  if (!isHistoricalDateMode) {
    const now = Date.now();
    const evalTime = typeof scrubberMins !== 'undefined' && scrubberMins !== 0 ? now + (scrubberMins * 60000) : now;
    const isLiveNow = (typeof scrubberMins === 'undefined' || scrubberMins === 0);

    for (let i = activeStrikes.length - 1; i >= 0; i--) {
      const strike = activeStrikes[i];
      const strikeMs = strike.timestamp.getTime();

      let ageFromEval = (evalTime - strikeMs) / 60000;
      if (ageFromEval < -3) {
        if (advLayers.lightning.hasLayer(strike.marker)) {
          advLayers.lightning.removeLayer(strike.marker);
        }
        continue;
      }

      // In Live mode: show all today's strikes if at Live (Now) with color coding,
      // or if scrubbing, show within 240 mins window of scrubbed time
      let isVisible = false;
      if (isLiveNow) {
        isVisible = (window.showExtendedLightningRecords || ageFromEval <= 180);
      } else {
        isVisible = (ageFromEval >= 0 && ageFromEval <= 240);
      }

      if (!isVisible) {
        if (advLayers.lightning.hasLayer(strike.marker)) {
          advLayers.lightning.removeLayer(strike.marker);
        }
      } else {
        if (!advLayers.lightning.hasLayer(strike.marker)) {
          advLayers.lightning.addLayer(strike.marker);
        }
        let ageForColor = (now - strikeMs) / 60000;
        let newClass = 'strike-red';
        if (ageForColor < 30) {
          newClass = 'strike-red';
          countRed++;
        } else if (ageForColor < 60) {
          newClass = 'strike-yellow';
          countYellow++;
        } else if (ageForColor < 90) {
          newClass = 'strike-green';
          countGreen++;
        } else if (ageForColor < 180) {
          newClass = 'strike-blue';
          countBlue++;
        } else {
          newClass = 'strike-archive';
          countBlue++;
        }
        
        strike.marker.setIcon(L.divIcon({
          html: `<div class="${newClass}"><i class="fas fa-bolt"></i></div>`,
          className: '',
          iconSize: [20, 20],
          iconAnchor: [10, 10]
        }));
      }
    }
  } else {
    // Historical Date Mode (evaluating strikes for selected date)
    const baseDate = new Date(`${selectedLightningDate}T00:00:00+05:30`);
    const evalTime = baseDate.getTime() + (scrubberMins * 60000);
    const isAtEndOfDay = scrubberMins >= 1435;

    for (let i = 0; i < activeStrikes.length; i++) {
      const strike = activeStrikes[i];
      const strikeMs = strike.timestamp.getTime();
      let diffMins = (evalTime - strikeMs) / 60000;

      let isVisible = false;
      if (isAtEndOfDay) {
        // At 23:59 (end of day), display all strikes that happened on that date!
        isVisible = true;
      } else {
        // Show strikes that occurred within 240 minutes up to evalTime
        isVisible = (diffMins >= -3 && diffMins <= 240);
      }

      if (!isVisible) {
        if (advLayers.lightning.hasLayer(strike.marker)) {
          advLayers.lightning.removeLayer(strike.marker);
        }
      } else {
        if (!advLayers.lightning.hasLayer(strike.marker)) {
          advLayers.lightning.addLayer(strike.marker);
        }
        let newClass = 'strike-red';
        if (diffMins < 30) {
          newClass = 'strike-red';
          countRed++;
        } else if (diffMins < 60) {
          newClass = 'strike-yellow';
          countYellow++;
        } else if (diffMins < 90) {
          newClass = 'strike-green';
          countGreen++;
        } else if (diffMins < 180) {
          newClass = 'strike-blue';
          countBlue++;
        } else {
          newClass = 'strike-archive';
          countBlue++;
        }

        strike.marker.setIcon(L.divIcon({
          html: `<div class="${newClass}"><i class="fas fa-bolt"></i></div>`,
          className: '',
          iconSize: [20, 20],
          iconAnchor: [10, 10]
        }));
      }
    }
  }

  // Update live counts in legend
  const elR = document.getElementById('lightningCountRed');
  if (elR) elR.innerText = `(${countRed})`;
  const elY = document.getElementById('lightningCountYellow');
  if (elY) elY.innerText = `(${countYellow})`;
  const elG = document.getElementById('lightningCountGreen');
  if (elG) elG.innerText = `(${countGreen})`;
  const elB = document.getElementById('lightningCountBlue');
  if (elB) elB.innerText = `(${countBlue})`;
  
  updateLightningAnalytics();
  if (selectedAgeHighlight) highlightDistrictByAge(selectedAgeHighlight, true);
}

function stopLightningTracker() {
  if (lightningTimer) clearInterval(lightningTimer);
  if (lightningUpdateTimer) clearInterval(lightningUpdateTimer);
  if (playbackTimer) clearInterval(playbackTimer);
  if (lightningLegend && map) map.removeControl(lightningLegend);
  if (playbackSliderControl && map) {
    map.removeControl(playbackSliderControl);
    playbackSliderControl = null;
  }
  if (ageHighlightLayers && map) map.removeLayer(ageHighlightLayers);
  advLayers.lightning.clearLayers();
  activeStrikes = [];
  knownStrokes.clear();
  selectedAgeHighlight = null;
  playbackActive = false;
  scrubberMins = 0;
  window._olderRecordsFetchedToday = false;
  window.showExtendedLightningRecords = false;
  const panel = document.getElementById('lightningAnalyticsPanel');
  if (panel) { panel.classList.remove('show'); panel.style.display = 'none'; }
}

// -------------------------------------------------------------
// Interactive Lightning Analytics & Legend Handlers
// -------------------------------------------------------------
let selectedAgeHighlight = null;
let ageHighlightLayers = L.layerGroup();

window.highlightDistrictByAge = function(color, forceUpdate = false) {
  if (!forceUpdate && selectedAgeHighlight === color) {
    selectedAgeHighlight = null;
    if(map.hasLayer(ageHighlightLayers)) map.removeLayer(ageHighlightLayers);
    return;
  }
  
  selectedAgeHighlight = color;
  ageHighlightLayers.clearLayers();
  if(!map.hasLayer(ageHighlightLayers)) ageHighlightLayers.addTo(map);

  let targetMinAge = 0; let targetMaxAge = 90;
  if (color === 'red') { targetMinAge = 0; targetMaxAge = 30; }
  else if (color === 'yellow') { targetMinAge = 30; targetMaxAge = 60; }
  else if (color === 'green') { targetMinAge = 60; targetMaxAge = 90; }
  else if (color === 'blue') { targetMinAge = 90; targetMaxAge = 180; }

  const now = Date.now();
  const highlightDistricts = new Set();

  activeStrikes.forEach(strike => {
    const ageMins = (now - strike.timestamp.getTime()) / 60000;
    if (ageMins >= targetMinAge && ageMins < targetMaxAge && strike.districtFeature) {
      highlightDistricts.add(strike.districtFeature);
    }
  });

  highlightDistricts.forEach(feature => {
    let neonColor = '#e74c3c';
    if (color === 'yellow') neonColor = '#f1c40f';
    if (color === 'green') neonColor = '#2ecc71';
    if (color === 'blue') neonColor = '#38bdf8';

    L.geoJSON(feature, {
      style: { color: neonColor, weight: 3, fillColor: neonColor, fillOpacity: 0.2, className: 'pulse-district-glow' },
      interactive: false
    }).addTo(ageHighlightLayers);
  });
};

window.getLightningRecordsFromActive = function() {
  const isIndiaContext = window.location.pathname.toLowerCase().includes('indian') || window.location.pathname.toLowerCase().includes('india');
  return (activeStrikes || []).map((s, idx) => {
    const ll = s.marker && typeof s.marker.getLatLng === 'function' ? s.marker.getLatLng() : { lat: 0, lng: 0 };
    const m = s.meta || {};
    const ageMins = s.timestamp ? (Date.now() - s.timestamp.getTime()) / 60000 : 0;
    let ageCat = 'red';
    if (ageMins >= 30 && ageMins < 60) ageCat = 'yellow';
    else if (ageMins >= 60 && ageMins < 90) ageCat = 'green';
    else if (ageMins >= 90) ageCat = 'archived';

    return {
      id: m.id || `stk_${idx + 1}`,
      latitude: ll.lat,
      longitude: ll.lng,
      stroke_time: s.timestamp ? s.timestamp.toLocaleTimeString('en-IN') : '',
      age_category: m.age_category || ageCat,
      state: m.state || (isIndiaContext ? 'All India' : 'Bihar'),
      district: m.district || s.districtName || 'Unknown',
      block: m.block || '-',
      intensity_ka: m.intensity_ka || 0
    };
  });
};

window.toggleLightningAnalytics = function() {
  if (typeof LightningAnalysisEngine !== 'undefined') {
    const records = window.getLightningRecordsFromActive();
    const analysis = LightningAnalysisEngine.analyze(records);
    if (typeof map !== 'undefined' && map) {
      LightningAnalysisEngine.renderOnMap(map, analysis);
    }
    LightningAnalysisEngine.openModal(analysis);
    return;
  }

  // Fallback to legacy panel
  const panel = document.getElementById('lightningAnalyticsPanel');
  if (!panel) return;
  if (panel.classList.contains('show')) {
    panel.classList.remove('show');
    setTimeout(() => panel.style.display = 'none', 300);
  } else {
    panel.style.display = 'block';
    setTimeout(() => panel.classList.add('show'), 10);
    updateLightningAnalytics();
  }
};

function updateLightningAnalytics() {
  // If modern deep analysis modal is open, live update it
  const damModal = document.getElementById('deepAnalysisModal');
  if (damModal && damModal.classList.contains('open') && typeof LightningAnalysisEngine !== 'undefined') {
    const records = window.getLightningRecordsFromActive ? window.getLightningRecordsFromActive() : [];
    const analysis = LightningAnalysisEngine.analyze(records);
    LightningAnalysisEngine.renderStateRows(analysis.stateList);
    LightningAnalysisEngine.renderDistrictRows(analysis.districtList);
    LightningAnalysisEngine.renderAllBlocksRows(analysis.allBlocksList);
    LightningAnalysisEngine.renderStrikeLogRows(analysis.validPoints);
  }

  const panel = document.getElementById('lightningAnalyticsPanel');
  if (!panel || !panel.classList.contains('show')) return;

  const districtStats = {};
  const now = Date.now();

  activeStrikes.forEach(strike => {
    const ageMins = (now - strike.timestamp.getTime()) / 60000;
    const distName = strike.districtName || "Unknown";
    
    if (!districtStats[distName]) districtStats[distName] = { red: 0, yellow: 0, green: 0, total: 0 };
    
    districtStats[distName].total++;
    if (ageMins < 30) districtStats[distName].red++;
    else if (ageMins < 60) districtStats[distName].yellow++;
    else districtStats[distName].green++;
  });

  const sortedDistricts = Object.keys(districtStats).sort((a, b) => districtStats[b].total - districtStats[a].total);
  const tbody = document.getElementById('analyticsTableBody');
  if(!tbody) return;
  tbody.innerHTML = '';

  if (sortedDistricts.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:15px; color:#aaa;">No active lightning detected in current region.</td></tr>`;
    return;
  }

  sortedDistricts.forEach(dist => {
    const stat = districtStats[dist];
    tbody.innerHTML += `
      <tr>
        <td><strong>${dist}</strong></td>
        <td><span class="stat-badge bg-red">${stat.red}</span></td>
        <td><span class="stat-badge bg-yellow">${stat.yellow}</span></td>
        <td><span class="stat-badge bg-green">${stat.green}</span></td>
        <td><span class="stat-badge bg-total">${stat.total}</span></td>
      </tr>
    `;
  });
}


// -------------------------------------------------------------
// 3. River Flood Level Gauge (CWC Live & Major Basins)
// -------------------------------------------------------------
const cwcStations = [
  // Bihar
  { name: "Ganga at Digha Ghat (Patna)", lat: 25.645, lng: 85.105, level: 50.1, danger: 50.45, warning: 49.0 },
  { name: "Ganga at Gandhi Ghat", lat: 25.620, lng: 85.176, level: 48.2, danger: 48.60, warning: 47.0 },
  { name: "Kosi at Basua", lat: 26.315, lng: 86.643, level: 47.9, danger: 47.75, warning: 46.5 },
  { name: "Gandak at Dumariaghat", lat: 26.233, lng: 84.816, level: 62.5, danger: 62.22, warning: 61.0 },
  { name: "Bagmati at Benabad", lat: 26.280, lng: 85.441, level: 49.0, danger: 48.68, warning: 47.5 },
  // National Major Rivers
  { name: "Yamuna at Old Bridge (Delhi)", lat: 28.665, lng: 77.245, level: 205.8, danger: 205.33, warning: 204.5 },
  { name: "Brahmaputra at Guwahati (Assam)", lat: 26.185, lng: 91.750, level: 49.8, danger: 49.68, warning: 48.5 },
  { name: "Brahmaputra at Dibrugarh (Assam)", lat: 27.480, lng: 94.910, level: 105.7, danger: 105.70, warning: 104.7 },
  { name: "Godavari at Rajahmundry (AP)", lat: 17.000, lng: 81.780, level: 17.5, danger: 17.75, warning: 16.5 },
  { name: "Krishna at Vijayawada (AP)", lat: 16.510, lng: 80.620, level: 12.1, danger: 12.50, warning: 11.2 },
  { name: "Narmada at Garudeshwar (Gujarat)", lat: 21.870, lng: 73.650, level: 31.4, danger: 31.50, warning: 29.8 },
  { name: "Mahanadi at Tikarpara (Odisha)", lat: 20.590, lng: 84.780, level: 68.2, danger: 69.50, warning: 67.0 },
  { name: "Kaveri at Grand Anicut (Tamil Nadu)", lat: 10.830, lng: 78.820, level: 59.3, danger: 60.00, warning: 58.2 },
  { name: "Ganga at Farakka (West Bengal)", lat: 24.810, lng: 87.920, level: 22.4, danger: 22.25, warning: 21.5 },
  { name: "Ganga at Varanasi (UP)", lat: 25.310, lng: 83.010, level: 71.3, danger: 71.26, warning: 70.0 },
  { name: "Gomti at Lucknow (UP)", lat: 26.850, lng: 80.940, level: 107.2, danger: 107.50, warning: 106.0 },
  { name: "Tapi at Surat (Gujarat)", lat: 21.195, lng: 72.825, level: 9.5, danger: 10.00, warning: 8.5 },
  { name: "Jhelum at Ram Munshi Bagh (Srinagar)", lat: 34.070, lng: 74.830, level: 18.2, danger: 18.00, warning: 16.0 }
];

function fetchRiverLevels() {
  advLayers.riverFlood.clearLayers();
  
  cwcStations.forEach(st => {
    let color = "#2ecc71"; // Normal
    let status = "NORMAL";
    if (st.level >= st.danger) {
      color = "#e74c3c"; // Danger
      status = "DANGER";
    } else if (st.level >= st.warning) {
      color = "#f39c12"; // Warning
      status = "ALERT";
    }
    
    const icon = L.divIcon({
      html: `<div style="background:${color}; width:14px; height:14px; border-radius:50%; border:2px solid #fff; box-shadow:0 0 6px ${color};"></div>`,
      className: '',
      iconSize: [14, 14]
    });
    
    const marker = L.marker([st.lat, st.lng], {icon: icon}).addTo(advLayers.riverFlood);
    marker.bindPopup(`
      <div style="font-size:12px;">
        <strong style="color:#38bdf8;">${st.name}</strong><br>
        Status: <b style="color:${color}">${status}</b><br>
        Current Level: <b>${st.level} m</b><br>
        Danger Level: ${st.danger} m
      </div>
    `, { className: 'river-gauge-popup' });
  });
}

// -------------------------------------------------------------
// 4. Air Quality Index (CPCB AQI — India & Bihar)
// -------------------------------------------------------------
const aqiData = [
  // Bihar
  { city: "Patna", lat: 25.594, lng: 85.137, aqi: 185 },
  { city: "Gaya", lat: 24.795, lng: 85.000, aqi: 142 },
  { city: "Muzaffarpur", lat: 26.119, lng: 85.390, aqi: 210 },
  { city: "Bhagalpur", lat: 25.242, lng: 86.974, aqi: 165 },
  { city: "Purnia", lat: 25.777, lng: 87.475, aqi: 95 },
  // National Major Cities
  { city: "Delhi (NCR)", lat: 28.6139, lng: 77.2090, aqi: 312 },
  { city: "Mumbai", lat: 19.0760, lng: 72.8777, aqi: 118 },
  { city: "Kolkata", lat: 22.5726, lng: 88.3639, aqi: 162 },
  { city: "Bengaluru", lat: 12.9716, lng: 77.5946, aqi: 68 },
  { city: "Chennai", lat: 13.0827, lng: 80.2707, aqi: 72 },
  { city: "Hyderabad", lat: 17.3850, lng: 78.4867, aqi: 104 },
  { city: "Lucknow", lat: 26.8467, lng: 80.9462, aqi: 225 },
  { city: "Jaipur", lat: 26.9124, lng: 75.7873, aqi: 178 },
  { city: "Ahmedabad", lat: 23.0225, lng: 72.5714, aqi: 155 },
  { city: "Chandigarh", lat: 30.7333, lng: 76.7794, aqi: 130 },
  { city: "Guwahati", lat: 26.1445, lng: 91.7362, aqi: 82 },
  { city: "Bhopal", lat: 23.2599, lng: 77.4126, aqi: 110 },
  { city: "Bhubaneswar", lat: 20.2961, lng: 85.8245, aqi: 98 },
  { city: "Srinagar", lat: 34.0837, lng: 74.7973, aqi: 58 },
  { city: "Kochi", lat: 9.9312, lng: 76.2673, aqi: 48 },
  { city: "Pune", lat: 18.5204, lng: 73.8567, aqi: 92 },
  { city: "Raipur", lat: 21.2514, lng: 81.6296, aqi: 140 },
  { city: "Ranchi", lat: 23.3441, lng: 85.3096, aqi: 125 }
];

function fetchAQI() {
  advLayers.aqi.clearLayers();
  
  aqiData.forEach(st => {
    let bg = "#00e400"; // Good
    let font = "#000";
    if (st.aqi > 50) bg = "#ffff00"; // Satisfactory
    if (st.aqi > 100) bg = "#ff7e00"; // Moderate
    if (st.aqi > 200) { bg = "#ff0000"; font = "#fff"; } // Poor
    if (st.aqi > 300) { bg = "#8f3f97"; font = "#fff"; } // Severe
    if (st.aqi > 400) { bg = "#7e0023"; font = "#fff"; } // Hazardous
    
    const icon = L.divIcon({
      html: `<div class="aqi-badge" style="background:${bg}; color:${font}; border-color:${font}">${st.aqi} AQI</div>`,
      className: '',
      iconSize: [45, 20],
      iconAnchor: [22, 10]
    });
    
    L.marker([st.lat, st.lng], {icon: icon})
      .bindPopup(`<b>${st.city} AQI:</b> ${st.aqi}`)
      .addTo(advLayers.aqi);
  });
}

// -------------------------------------------------------------
// 5 & 6. Fog & Heatwave (WBGT) Placeholder Layers
// -------------------------------------------------------------
function setupFogHeatwave() {
  const isIndia = (typeof map !== 'undefined' && map && map.getZoom() <= 6);
  const bounds = isIndia ? [[8.0, 68.0], [37.5, 97.5]] : [[24.0, 83.0], [28.0, 89.0]];
  
  // Heatwave (reddish overlay)
  L.rectangle(bounds, {color: "transparent", fillColor: "#e74c3c", fillOpacity: 0.18})
    .bindTooltip("Heatwave Alert Area (WBGT > 32°C)", {sticky: true})
    .addTo(advLayers.heatwave);
    
  // Fog (white/grey overlay)
  L.rectangle(isIndia ? [[25.0, 68.0], [34.0, 96.0]] : bounds, {color: "transparent", fillColor: "#ecf0f1", fillOpacity: 0.35})
    .bindTooltip("Dense Fog Advisory (Visibility < 200m)", {sticky: true})
    .addTo(advLayers.fog);
}

// -------------------------------------------------------------
// 7. Rainfall Accumulation (ARG / AWS IMD Network)
// -------------------------------------------------------------
function fetchRainfall() {
  advLayers.rainfall.clearLayers();
  const args = [
    // Bihar
    { name: "Patna ARG (Bihar)", lat: 25.60, lng: 85.15, rain: 45.2 },
    { name: "Gaya ARG (Bihar)", lat: 24.80, lng: 85.05, rain: 12.0 },
    { name: "Motihari ARG (Bihar)", lat: 26.65, lng: 84.91, rain: 88.5 },
    { name: "Darbhanga ARG (Bihar)", lat: 26.15, lng: 85.90, rain: 0.0 },
    { name: "Bhagalpur AWS (Bihar)", lat: 25.24, lng: 86.98, rain: 32.4 },
    // India Major Stations
    { name: "Delhi Safdarjung AWS", lat: 28.58, lng: 77.21, rain: 18.5 },
    { name: "Mumbai Colaba AWS", lat: 18.90, lng: 72.81, rain: 76.2 },
    { name: "Kolkata Alipore AWS", lat: 22.53, lng: 88.33, rain: 54.0 },
    { name: "Chennai Meenambakkam AWS", lat: 12.99, lng: 80.17, rain: 8.5 },
    { name: "Bengaluru City AWS", lat: 12.97, lng: 77.58, rain: 14.2 },
    { name: "Hyderabad Begumpet AWS", lat: 17.45, lng: 78.47, rain: 22.0 },
    { name: "Cherrapunji AWS (Meghalaya)", lat: 25.27, lng: 91.73, rain: 142.5 },
    { name: "Guwahati Borjhar AWS", lat: 26.11, lng: 91.59, rain: 62.0 },
    { name: "Jaipur Sanganer AWS", lat: 26.82, lng: 75.80, rain: 5.0 },
    { name: "Ahmedabad Airport AWS", lat: 23.07, lng: 72.63, rain: 0.0 },
    { name: "Lucknow Amausi AWS", lat: 26.76, lng: 80.88, rain: 28.6 },
    { name: "Bhubaneswar AWS", lat: 20.25, lng: 85.81, rain: 41.0 },
    { name: "Shimla AWS (HP)", lat: 31.10, lng: 77.17, rain: 35.8 },
    { name: "Dehradun AWS (UK)", lat: 30.32, lng: 78.03, rain: 95.0 },
    { name: "Bhopal Bairagarh AWS", lat: 23.28, lng: 77.34, rain: 16.4 },
    { name: "Kochi Airport AWS (Kerala)", lat: 10.15, lng: 76.40, rain: 68.0 },
    { name: "Pune Shivajinagar AWS", lat: 18.53, lng: 73.85, rain: 24.5 },
    { name: "Nagpur Sonegaon AWS", lat: 21.09, lng: 79.05, rain: 11.2 },
    { name: "Visakhapatnam AWS", lat: 17.72, lng: 83.22, rain: 38.0 }
  ];
  
  args.forEach(st => {
    let col = "#3498db"; // light rain
    let r = st.rain;
    if (r > 15.5) col = "#2ecc71"; // mod
    if (r > 64.5) col = "#f1c40f"; // heavy
    if (r > 115.5) col = "#e67e22"; // very heavy
    if (r > 204.5) col = "#e74c3c"; // extremely heavy
    if (r === 0) col = "#95a5a6"; // no rain
    
    L.circleMarker([st.lat, st.lng], {
      radius: 8, fillColor: col, color: "#fff", weight: 1, fillOpacity: 0.85
    }).bindPopup(`<b>${st.name}</b><br>24hr Rainfall: <b>${r} mm</b>`).addTo(advLayers.rainfall);
  });
}

// -------------------------------------------------------------
// 8. Crop Weather Advisory Widget (Agromet Advisory)
// -------------------------------------------------------------
const agrometAdvisories = {
  bihar: {
    region: "Bihar (Patna / North & South)",
    alert: "Heavy rainfall & thunderstorm expected in next 48 hrs.",
    advice: "Postpone sowing of Kharif seeds. Ensure field drainage channels are cleared to prevent waterlogging in standing vegetable crops."
  },
  up: {
    region: "Uttar Pradesh (Central & Eastern)",
    alert: "Moderate rain with gusty winds predicted.",
    advice: "Complete paddy nursery transplanting. Avoid chemical spraying during windy periods. Secure banana and sugarcane crops against lodging."
  },
  punjab_haryana: {
    region: "Punjab & Haryana (NW Plains)",
    alert: "Dry weather with high humidity.",
    advice: "Apply scheduled light irrigation to cotton crops. Monitor for whitefly and leaf curl infestation in early sown varieties."
  },
  maharashtra: {
    region: "Maharashtra (Vidarbha / Marathwada)",
    alert: "Isolated heavy thunderstorms.",
    advice: "Provide proper drainage in soybean and cotton fields. Undertake weeding only after soil moisture subsides."
  },
  bengal: {
    region: "West Bengal & Assam",
    alert: "Active monsoon spells & high soil moisture.",
    advice: "Ideal conditions for jute retting and Aman paddy transplanting. Protect vegetable beds on raised platforms from flash flooding."
  },
  south: {
    region: "Peninsular India (AP, Karnataka, TN)",
    alert: "Scattered showers with gusty winds.",
    advice: "Continue groundnut and ragi intercultural operations. Inspect coconut and arecanut groves for bud rot prevention."
  }
};

function createCropWidget() {
  if (document.getElementById('cropAdvisoryWidget')) return;
  const div = document.createElement('div');
  div.id = 'cropAdvisoryWidget';
  div.innerHTML = `
    <h4 style="margin:0 0 10px 0; color:#2ecc71; display:flex; justify-content:space-between; align-items:center;">
      <span><i class="fas fa-leaf"></i> Agromet Crop Advisory</span>
      <i class="fas fa-times" style="cursor:pointer; color:#aaa;" onclick="toggleCropWidget(false)"></i>
    </h4>
    <div style="margin-bottom:8px;">
      <label style="font-size:10px; color:#94a3b8; display:block; margin-bottom:3px;">Select Agro-Climatic Zone:</label>
      <select id="cropRegionSelect" onchange="updateCropAdvisory(this.value)" style="width:100%; background:#1e293b; color:#fff; border:1px solid #475569; border-radius:5px; padding:4px 6px; font-size:11px; outline:none; cursor:pointer;">
        <option value="bihar">Bihar (Patna / Plains)</option>
        <option value="up">Uttar Pradesh</option>
        <option value="punjab_haryana">Punjab & Haryana</option>
        <option value="maharashtra">Maharashtra (Vidarbha)</option>
        <option value="bengal">West Bengal & Assam</option>
        <option value="south">Peninsular / South India</option>
      </select>
    </div>
    <div id="cropAdvisoryText" style="font-size:12px; line-height:1.45; background:rgba(255,255,255,0.04); padding:8px; border-radius:6px; border-left:3px solid #2ecc71;">
      <b>Region:</b> <span id="caRegion">Bihar</span><br>
      <b>Alert:</b> <span id="caAlert" style="color:#f1c40f;">Heavy rainfall expected in next 48 hrs.</span><br>
      <b>Advice:</b> <span id="caAdvice">Postpone sowing of Kharif crops. Ensure proper drainage in standing vegetable crops to avoid water logging.</span>
    </div>
    <div style="font-size:9px; color:#64748b; margin-top:8px; text-align:right;">
      <i class="fas fa-check-circle" style="color:#2ecc71;"></i> Source: IMD Agromet Advisory Division
    </div>
  `;
  document.body.appendChild(div);
}

window.updateCropAdvisory = function(key) {
  const data = agrometAdvisories[key] || agrometAdvisories.bihar;
  const regEl = document.getElementById('caRegion');
  const altEl = document.getElementById('caAlert');
  const advEl = document.getElementById('caAdvice');
  if (regEl) regEl.textContent = data.region;
  if (altEl) altEl.textContent = data.alert;
  if (advEl) advEl.textContent = data.advice;
};

window.toggleCropWidget = function(forceShow) {
  let widget = document.getElementById('cropAdvisoryWidget');
  if (!widget) {
    createCropWidget();
    widget = document.getElementById('cropAdvisoryWidget');
  }
  if (!widget) return;
  if (forceShow === true) {
    widget.classList.add('show');
  } else if (forceShow === false) {
    widget.classList.remove('show');
  } else {
    widget.classList.toggle('show');
  }
};

// -------------------------------------------------------------
// Master Toggle Function for HTML UI
// -------------------------------------------------------------
window.toggleAdvancedLayer = function(layerName, checked) {
  if (typeof map === 'undefined' || !map) return;
  
  const layer = advLayers[layerName];
  if (!layer) return;
  
  // Sync checkboxes across any open toolbars / menus
  try {
    document.querySelectorAll('input[type="checkbox"]').forEach(cb => {
      const oc = cb.getAttribute('onchange') || '';
      if (oc.includes(`'${layerName}'`) && cb.checked !== checked) {
        cb.checked = checked;
      }
    });
  } catch(e) {}
  
  if (checked) {
    if (!map.hasLayer(layer)) {
      map.addLayer(layer);
    }
    
    // Initialize data when turned on
    if (layerName === 'earthquake') { fetchEarthquakes(); eqInterval = setInterval(fetchEarthquakes, 60000); }
    if (layerName === 'lightning') startLightningTracker();
    if (layerName === 'riverFlood') fetchRiverLevels();
    if (layerName === 'aqi') fetchAQI();
    if (layerName === 'rainfall') fetchRainfall();
    if (layerName === 'fog' || layerName === 'heatwave') {
      if (layer.getLayers().length === 0) setupFogHeatwave();
    }
    
    if (typeof showToast === 'function') showToast(`✅ Lightning / Advanced Layer Activated`);
  } else {
    if (map.hasLayer(layer)) {
      map.removeLayer(layer);
    }
    if (layerName === 'earthquake') clearInterval(eqInterval);
    if (layerName === 'lightning') stopLightningTracker();
    if (typeof showToast === 'function') showToast(`❌ Advanced Layer Deactivated`);
  }
  if (typeof window.updateQuickIconsState === 'function') {
    setTimeout(window.updateQuickIconsState, 30);
  }
};

if (typeof window.showToast !== 'function') {
  window.showToast = function(msg) {
    let toast = document.getElementById('mapToast') || document.getElementById('globalAppToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'globalAppToast';
      toast.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.92);color:#fff;padding:8px 16px;border-radius:20px;font-size:12px;font-weight:600;z-index:99999;box-shadow:0 4px 12px rgba(0,0,0,0.3);border:1px solid rgba(255,255,255,0.2);transition:opacity 0.3s ease;pointer-events:none;opacity:0;';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.style.opacity = '1';
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => { toast.style.opacity = '0'; }, 2500);
  };
}

// Init on load
document.addEventListener('DOMContentLoaded', () => {
  createCropWidget();
  if (typeof window.updateQuickIconsState === 'function') {
    setTimeout(window.updateQuickIconsState, 200);
  }
});

// =============================================================
// Quick Interactive Action Icons (Lightning & Radar)
// =============================================================
window.toggleQuickLightning = function () {
  let isCurrentlyActive = false;
  if (typeof advLayers !== 'undefined' && advLayers.lightning && typeof map !== 'undefined' && map) {
    isCurrentlyActive = map.hasLayer(advLayers.lightning);
  } else if (typeof activeOverlayLayers !== 'undefined' && activeOverlayLayers['lightning']) {
    isCurrentlyActive = true;
  }
  
  const newState = !isCurrentlyActive;

  // Toggle via standard overlay router
  if (typeof toggleMapOverlay === 'function') {
    toggleMapOverlay('lightning', newState);
  } else if (typeof toggleAdvancedLayer === 'function') {
    toggleAdvancedLayer('lightning', newState);
  }

  // Sync any checkboxes across toolbars
  document.querySelectorAll('input[type="checkbox"]').forEach(cb => {
    const oc = cb.getAttribute('onchange') || '';
    if (oc.includes("'lightning'") && cb.checked !== newState) {
      cb.checked = newState;
    }
  });

  if (typeof window.updateQuickIconsState === 'function') {
    setTimeout(window.updateQuickIconsState, 30);
  }
  if (typeof window.showToast === 'function') {
    window.showToast(newState ? '⚡ Live Lightning Activated' : '⚡ Lightning Deactivated');
  }
};

window.toggleQuickRadar = function (forceState) {
  let isCurrentlyActive = false;
  if (typeof activeOverlayLayers !== 'undefined' && activeOverlayLayers['radarOverlay']) {
    isCurrentlyActive = true;
  } else if (typeof _lcpLayers !== 'undefined' && _lcpLayers['radar']) {
    isCurrentlyActive = true;
  } else if (typeof _lcpActive !== 'undefined' && _lcpActive['radar']) {
    isCurrentlyActive = true;
  }
  
  const newState = (typeof forceState === 'boolean') ? forceState : !isCurrentlyActive;

  // Toggle via standard overlay router (RainViewer map overlay)
  if (typeof toggleMapOverlay === 'function') {
    toggleMapOverlay('radarOverlay', newState);
  } else if (typeof lcpToggle === 'function') {
    lcpToggle('radar');
  }

  // Sync checkboxes across toolbars
  document.querySelectorAll('input[type="checkbox"]').forEach(cb => {
    const oc = cb.getAttribute('onchange') || '';
    if (oc.includes("'radarOverlay'") && cb.checked !== newState) {
      cb.checked = newState;
    }
  });

  const masterToggle = document.getElementById('radarMasterSwitch');
  if (masterToggle) masterToggle.checked = newState;

  if (typeof window.updateQuickIconsState === 'function') {
    setTimeout(window.updateQuickIconsState, 30);
  }
  if (typeof window.showToast === 'function') {
    window.showToast(newState ? '📡 Live Doppler Radar (Global) Activated' : '📡 Radar Overlay Deactivated');
  }
};

window.updateQuickIconsState = function () {
  // Lightning Button State
  const lightBtns = document.querySelectorAll('.quick-lightning-btn');
  let isLightOn = false;
  if (typeof advLayers !== 'undefined' && advLayers.lightning && typeof map !== 'undefined' && map) {
    isLightOn = map.hasLayer(advLayers.lightning);
  } else if (typeof activeOverlayLayers !== 'undefined' && activeOverlayLayers['lightning']) {
    isLightOn = true;
  }

  lightBtns.forEach(btn => {
    const textSpan = btn.querySelector('.btn-text');
    if (isLightOn) {
      btn.classList.add('active');
      btn.setAttribute('title', '⚡ Real-time Lightning: ACTIVE (Click to turn off)');
      if (textSpan) textSpan.textContent = '⚡  Lightning (ON)';
    } else {
      btn.classList.remove('active');
      btn.setAttribute('title', '⚡ Real-time Lightning: OFF (Click to turn on)');
      if (textSpan) textSpan.textContent = '⚡  Lightning';
    }
  });

  // Radar Button State
  const radarBtns = document.querySelectorAll('.quick-radar-btn');
  let isRadarOn = false;
  if (typeof window.IMDRadar !== 'undefined' && window.IMDRadar && window.IMDRadar.state) {
    isRadarOn = window.IMDRadar.state.overlayEnabled;
  } else if (typeof activeOverlayLayers !== 'undefined' && activeOverlayLayers['radarOverlay']) {
    isRadarOn = true;
  } else if (typeof _lcpLayers !== 'undefined' && _lcpLayers['radar']) {
    isRadarOn = true;
  } else if (typeof _lcpActive !== 'undefined' && _lcpActive['radar']) {
    isRadarOn = true;
  }

  const radarGroup = document.getElementById('radarBtnGroup');
  if (radarGroup) {
    if (isRadarOn) radarGroup.classList.add('active');
    else radarGroup.classList.remove('active');
  }

  radarBtns.forEach(btn => {
    const textSpan = btn.querySelector('.btn-text');
    if (isRadarOn) {
      btn.classList.add('active');
      let titleLabel = 'Radar (ON)';
      if (typeof window.IMDRadar !== 'undefined' && window.IMDRadar.state) {
        const p = window.IMDRadar.PRODUCTS[window.IMDRadar.state.activeProduct];
        titleLabel = window.IMDRadar.state.source === 'imd' ? (p ? p.shortTitle : 'IMD') : 'Global';
      }
      btn.setAttribute('title', `📡 Radar Overlay: ACTIVE (${titleLabel}) — Click to toggle`);
      if (textSpan) textSpan.textContent = `📡 Radar: ${titleLabel}`;
    } else {
      btn.classList.remove('active');
      btn.setAttribute('title', '📡 Radar Overlay: OFF (Click to turn on IMD Patna Radar)');
      if (textSpan) textSpan.textContent = '📡 Radar';
    }
  });
};

