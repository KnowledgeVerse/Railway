// js/ai_assistant.js  v5.0 — KAMAL (Knowledge Assistant for Meteorological Analysis & Logs)
// Advanced features: Context Memory | In-Chat Charts | Map Control | Auto-Lang TTS | Smart Autocomplete

// ── FEATURE 2: CONTEXTUAL MEMORY ──
window.aiContext = { filterDistricts: [], filterPhenomena: [], filterColor: null, filterDate: null };
window.aiContextEnabled = true;

// ── FEATURE 6: KNOWN LISTS FOR AUTOCOMPLETE ──
const kamalKnownDistricts = ['Patna','Gaya','Bhagalpur','Muzaffarpur','Darbhanga','Saharsa','Purnia','Sitamarhi','Begusarai','Munger','Bhojpur','Saran','Siwan','Gopalganj','Vaishali','Nalanda','Nawada','Arwal','Jehanabad','Aurangabad','Buxar','Kaimur','Rohtas','Lakhisarai','Sheikhpura','Jamui','Banka','Supaul','Madhepura','Samastipur','Madhubani','Sheohar','East Champaran','West Champaran','Araria','Kishanganj','Katihar','Khagaria'];
const kamalKnownLevels   = ['Red Warning','Orange Warning','Yellow Warning'];
const kamalKnownPhenomena= ['Rain','Heavy Rain','Thunderstorm','Lightning','Hailstorm','Squall','Wind','Fog','Cold Wave','Heat Wave','Flood'];

window.populateAiDatalist = function() {
  ['aiSearchSuggestions','aiSearchSuggestionsWR'].forEach(lid => {
    const list = document.getElementById(lid);
    if (!list) return;
    list.innerHTML = '';
    [...kamalKnownDistricts, ...kamalKnownLevels, ...kamalKnownPhenomena].forEach(v => {
      const o = document.createElement('option'); o.value = v; list.appendChild(o);
    });
    window.aiAssistantRecords.forEach(r => {
      (r.district || r.districts_en || '').split(',').forEach(d => {
        if (d.trim() && !kamalKnownDistricts.find(k => k.toLowerCase() === d.trim().toLowerCase())) {
          const o = document.createElement('option'); o.value = d.trim(); list.appendChild(o);
        }
      });
    });
  });
};

window.aiAssistantRecords = [];

(function fetchAssistantData() {
  fetch("api/get_warnings.php?limit=500&exclude_polygon=1")
    .then(res => res.text())
    .then(text => {
      try {
        const data = JSON.parse(text);
        window.aiAssistantRecords = data.records || data || [];
        console.log("KAMAL Data Loaded:", window.aiAssistantRecords.length, "records");
      } catch (e) {
        console.warn("KAMAL Data Parse Error (Offline Mode?). Falling back to local/mock records.");
        window.aiAssistantRecords = (typeof allRecords !== 'undefined' && allRecords.length > 0) ? allRecords : ((window.allTodayWarnings && window.allTodayWarnings.length > 0) ? window.allTodayWarnings : generateMockKamalData());
      }
      window.populateAiDatalist && window.populateAiDatalist();
    })
    .catch(err => {
      console.log("KAMAL Data fetch error:", err);
      window.aiAssistantRecords = (typeof allRecords !== 'undefined' && allRecords.length > 0) ? allRecords : ((window.allTodayWarnings && window.allTodayWarnings.length > 0) ? window.allTodayWarnings : generateMockKamalData());
      window.populateAiDatalist && window.populateAiDatalist();
    });
})();

// ── KAMAL OFFICIAL DATA DEFINITIONS & WELCOME CARD HELPER ──
window.kamalOfficialDistricts = [
  { id: 1, name: "ARARIA", hindi: "अररिया", canonical: "Araria" },
  { id: 2, name: "ARWAL", hindi: "अरवल", canonical: "Arwal" },
  { id: 3, name: "AURANGABAD", hindi: "औरंगाबाद", canonical: "Aurangabad" },
  { id: 4, name: "BANKA", hindi: "बांका", canonical: "Banka" },
  { id: 5, name: "BEGUSARAI", hindi: "बेगूसराय", canonical: "Begusarai" },
  { id: 6, name: "BHABUA", hindi: "भभुआ", canonical: "Kaimur" },
  { id: 7, name: "BHAGALPUR", hindi: "भागलपुर", canonical: "Bhagalpur" },
  { id: 8, name: "BHOJPUR", hindi: "भोजपुर", canonical: "Bhojpur" },
  { id: 9, name: "BUXAR", hindi: "बक्सर", canonical: "Buxar" },
  { id: 10, name: "DARBHANGA", hindi: "दरभंगा", canonical: "Darbhanga" },
  { id: 11, name: "EAST CHAMPARAN", hindi: "पूर्वी चंपारण", canonical: "East Champaran" },
  { id: 12, name: "GAYA", hindi: "गया", canonical: "Gaya" },
  { id: 13, name: "GOPALGANJ", hindi: "गोपालगंज", canonical: "Gopalganj" },
  { id: 14, name: "JAHANABAD", hindi: "जहानाबाद", canonical: "Jehanabad" },
  { id: 15, name: "JAMUI", hindi: "जमुई", canonical: "Jamui" },
  { id: 16, name: "KATIHAR", hindi: "कटिहार", canonical: "Katihar" },
  { id: 17, name: "KHAGARIA", hindi: "खगड़िया", canonical: "Khagaria" },
  { id: 18, name: "KISHANGANJ", hindi: "किशनगंज", canonical: "Kishanganj" },
  { id: 19, name: "LAKHISARAI", hindi: "लखीसराय", canonical: "Lakhisarai" },
  { id: 20, name: "MADHEPURA", hindi: "मधेपुरा", canonical: "Madhepura" },
  { id: 21, name: "MADHUBANI", hindi: "मधुबनी", canonical: "Madhubani" },
  { id: 22, name: "MONGHYR", hindi: "मुंगेर", canonical: "Munger" },
  { id: 23, name: "MUZAFFARPUR", hindi: "मुजफ्फरपुर", canonical: "Muzaffarpur" },
  { id: 24, name: "NALANDA", hindi: "नालंदा", canonical: "Nalanda" },
  { id: 25, name: "NAWADA", hindi: "नवादा", canonical: "Nawada" },
  { id: 26, name: "PATNA", hindi: "पटना", canonical: "Patna" },
  { id: 27, name: "PURNEA", hindi: "पूर्णिया", canonical: "Purnia" },
  { id: 28, name: "ROHTAS", hindi: "रोहतास", canonical: "Rohtas" },
  { id: 29, name: "SAHARSA", hindi: "सहरसा", canonical: "Saharsa" },
  { id: 30, name: "SAMASTIPUR", hindi: "समस्तीपुर", canonical: "Samastipur" },
  { id: 31, name: "SARAN", hindi: "सारण", canonical: "Saran" },
  { id: 32, name: "SHEIKHPURA", hindi: "शेखपुरा", canonical: "Sheikhpura" },
  { id: 33, name: "SHEOHAR", hindi: "शिवहर", canonical: "Sheohar" },
  { id: 34, name: "SITAMARHI", hindi: "सीतामढ़ी", canonical: "Sitamarhi" },
  { id: 35, name: "SIWAN", hindi: "सिवान", canonical: "Siwan" },
  { id: 36, name: "SUPAUL", hindi: "सुपौल", canonical: "Supaul" },
  { id: 37, name: "VAISHALI", hindi: "वैशाली", canonical: "Vaishali" },
  { id: 38, name: "WEST CHAMPARAN", hindi: "पश्चिमी चंपारण", canonical: "West Champaran" }
];

// Helper to normalize any district name, GeoJSON property, or Hindi alias to official canonical name
window.kamalNormalizeDistrict = function(nameOrProp) {
  if (!nameOrProp) return '';
  let str = '';
  if (typeof nameOrProp === 'object') {
    str = nameOrProp.canonical || nameOrProp.raw_name || nameOrProp.district || nameOrProp.name || '';
  } else {
    str = String(nameOrProp);
  }
  str = str.trim();
  const s = str.toLowerCase();

  const aliasMap = {
    'bhabua': 'Kaimur',
    'bhabhua': 'Kaimur',
    'kaimur': 'Kaimur',
    'monghyr': 'Munger',
    'munger': 'Munger',
    'purnea': 'Purnia',
    'purnia': 'Purnia',
    'jahanabad': 'Jehanabad',
    'jehanabad': 'Jehanabad',
    'arwal': 'Arwal',
    'pashchimi champaran': 'West Champaran',
    'west champaran': 'West Champaran',
    'purbi champaran': 'East Champaran',
    'east champaran': 'East Champaran'
  };
  if (aliasMap[s]) return aliasMap[s];

  if (window.kamalOfficialDistricts && Array.isArray(window.kamalOfficialDistricts)) {
    const found = window.kamalOfficialDistricts.find(d => 
      d.canonical.toLowerCase() === s || 
      d.name.toLowerCase() === s ||
      (d.hindi && d.hindi === str)
    );
    if (found) return found.canonical;
  }

  return str.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
};

window.kamalOfficialPhenomena = [
  { id: "thunderstorm", name: "Thunderstorm", hindi: "मेघ गर्जन", icon: "⛈️", img: "assets/weather-icons/thunderstorm.png" },
  { id: "lightning", name: "Lightning", hindi: "वज्रपात", icon: "⚡", img: null },
  { id: "hail", name: "Hailstorm", hindi: "ओलावृष्टि", icon: "🌨️", img: "assets/weather-icons/hailstorm.png" },
  { id: "rain", name: "Rain", hindi: "वर्षा", icon: "🌧️", img: "assets/weather-icons/rain.png" },
  { id: "gusty_wind", name: "Gusty Wind", hindi: "तेज हवा", icon: "💨", img: "assets/weather-icons/gustywind.png" },
  { id: "fog", name: "Dense Fog", hindi: "घना कोहरा / कुहासा", icon: "🌫️", img: "assets/weather-icons/densefog.png", isSpecial: true }
];

// Helper to render initial welcome card with animated suggested questions
window.getKamalWelcomeCardHtml = function() {
  return `
    <div
      style="
        background: rgba(255, 255, 255, 0.95);
        color: #2d3748;
        padding: 16px;
        border-radius: 18px 18px 18px 4px;
        max-width: 88%;
        align-self: flex-start;
        box-shadow: 0 4px 18px rgba(0, 0, 0, 0.06);
        border: 1px solid rgba(0, 0, 0, 0.04);
        line-height: 1.5;
        animation: slideInUpFlash 0.4s cubic-bezier(0.16, 1, 0.3, 1) both;
      "
    >
      <!-- Full Name Header -->
      <div style="font-size: 11px; color: #64748b; border-bottom: 1px dashed #e2e8f0; padding-bottom: 6px; margin-bottom: 8px; font-weight: 600; display:flex; align-items:center; gap:6px;">
        <span style="background:#e0e7ff; color:#4338ca; padding:2px 6px; border-radius:6px; font-size:10px;">KAMAL</span>
        <span><b>K</b>nowledge <b>A</b>ssistant for <b>M</b>eteorological <b>A</b>nalysis &amp; <b>L</b>ogs</span>
      </div>
      Namaste! Main "Kamal" hoon. Bihar weather warnings se jude kisi bhi sawal ke liye mujhse poochhiye. Main aapki madad ke liye yahan hoon.<br>

      <!-- ─── PROMINENT SHOWCASE: 1. GUIDED SMART QUERY BUILDER ─── -->
      <div
        onclick="window.openKAMALQueryWizard()"
        style="
          margin-top: 10px;
          margin-bottom: 12px;
          background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #db2777 100%);
          color: #ffffff;
          padding: 13px 15px;
          border-radius: 14px;
          cursor: pointer;
          box-shadow: 0 6px 18px rgba(99, 102, 241, 0.3);
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          border: 1px solid rgba(255, 255, 255, 0.25);
        "
        onmouseover="this.style.transform='translateY(-2px) scale(1.01)'; this.style.boxShadow='0 10px 24px rgba(99, 102, 241, 0.4)';"
        onmouseout="this.style.transform='none'; this.style.boxShadow='0 6px 18px rgba(99, 102, 241, 0.3)';"
      >
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
          <div style="font-size: 13.5px; font-weight: 800; display:flex; align-items:center; gap: 6px;">
            <span>🎯</span> 1. Guided Smart Query Builder
          </div>
          <span style="font-size: 9.5px; background: rgba(255,255,255,0.25); padding: 2px 7px; border-radius: 10px; font-weight: 700; text-transform: uppercase;">
            3-Step Wizard
          </span>
        </div>
        <div style="font-size: 11px; opacity: 0.95; line-height: 1.35; margin-bottom: 8px;">
          Bihar Map outer boundary ke sath district, warning colour aur weather phenomena filter karein:
        </div>
        <div style="display: flex; flex-direction: column; gap: 4px; font-size: 10.5px;">
          <div style="display:flex; align-items:center; gap:6px; background:rgba(255,255,255,0.18); padding:3px 7px; border-radius:6px;">
            <span>📍</span> <b>Step 1 — Bihar Map &amp; Districts</b> (Interactive Boundary &amp; List)
          </div>
          <div style="display:flex; align-items:center; gap:6px; background:rgba(255,255,255,0.18); padding:3px 7px; border-radius:6px;">
            <span>🎨</span> <b>Step 2 — Warning Colour</b> (Red, Orange, Yellow)
          </div>
          <div style="display:flex; align-items:center; gap:6px; background:rgba(255,255,255,0.18); padding:3px 7px; border-radius:6px;">
            <span>⚡</span> <b>Step 3 — Weather Phenomena</b> (Megh Garjan, Vajrapat, Varsha...)
          </div>
        </div>
        <div style="margin-top: 9px; display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(255,255,255,0.2); padding-top: 7px;">
          <span style="font-size: 10.5px; opacity: 0.9;">🗺️ <i>Interactive Bihar Map Supported</i></span>
          <span style="background: #ffffff; color: #4338ca; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 14px; display: flex; align-items: center; gap: 4px; box-shadow: 0 2px 6px rgba(0,0,0,0.12);">
            Launch Wizard 🚀
          </span>
        </div>
      </div>

      <span style="font-weight: 700; color: #334155; display: block; margin-bottom: 6px;"><i class="fas fa-hand-pointer" style="color:#6366f1;"></i> Try asking (Click karke poochein):</span>
      <style>
        @keyframes slideInUpFlash {
          0% { opacity: 0; transform: translateY(16px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .kamal-suggest-btn {
          margin-top:7px; padding:10px 13px; 
          background:linear-gradient(135deg, #ffffff 0%, #f8fafc 100%); 
          border:1px solid #e2e8f0; border-radius:12px; 
          cursor:pointer; width:100%; text-align:left; 
          font-size:12.5px; color: #334155; font-weight: 600; 
          display:flex; align-items:center; gap:8px;
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1); 
          box-shadow: 0 2px 4px rgba(0,0,0,0.02);
          animation: slideInUpFlash 0.4s ease backwards;
        }
        .kamal-suggest-btn:hover {
          border-color:#6366f1; 
          transform: translateY(-3px) scale(1.015);
          box-shadow: 0 8px 18px rgba(99, 102, 241, 0.18);
          background: linear-gradient(135deg, #ffffff 0%, #eff6ff 100%);
          color: #4338ca;
        }
        .kamal-suggest-btn:active {
          transform: translateY(0) scale(0.99);
        }
        .k-btn-1 { animation-delay: 0.08s; }
        .k-btn-2 { animation-delay: 0.16s; }
        .k-btn-3 { animation-delay: 0.24s; }
        .k-btn-4 { animation-delay: 0.32s; }
        .k-btn-5 { animation-delay: 0.40s; }
        .k-btn-6 { animation-delay: 0.48s; }
      </style>
      <button class="kamal-suggest-btn" onclick="window.openKAMALQueryWizard()" style="background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); border-color: #f59e0b; color: #92400e; font-weight: 700;"><i class="fas fa-magic"></i> 🎯 1. Guided Smart Query Builder (Wizard)</button>
      <button class="kamal-suggest-btn k-btn-1" onclick="window.sendSuggestedQuestion('Sabse zyada warnings kahan hain?')"><i class="fas fa-chart-bar" style="color:#6366f1;"></i> Sabse zyada warnings kahan hain?</button>
      <button class="kamal-suggest-btn k-btn-2" onclick="window.sendSuggestedQuestion('Patna me kitni warnings hain?')"><i class="fas fa-map-marker-alt" style="color:#ef4444;"></i> Patna me kitni warnings hain?</button>
      <button class="kamal-suggest-btn k-btn-3" onclick="window.sendSuggestedQuestion('Kahan kahan hailstorm aur red warning hai?')"><i class="fas fa-cloud-showers-heavy" style="color:#0284c7;"></i> Kahan kahan hailstorm aur red warning hai?</button>
      <button class="kamal-suggest-btn k-btn-4" onclick="window.sendSuggestedQuestion('Aaj ki orange warnings dikhao')"><i class="fas fa-exclamation-circle" style="color:#f97316;"></i> Aaj ki orange warnings dikhao</button>
      <button class="kamal-suggest-btn k-btn-5" onclick="window.sendSuggestedQuestion('Vajrapat aur lightning warnings map bana do')"><i class="fas fa-bolt" style="color:#eab308;"></i> Vajrapat aur lightning warnings map bana do</button>
      <button class="kamal-suggest-btn k-btn-6" onclick="window.triggerImageUploadForDB()" style="background: linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%); border-color: #818cf8; color: #3730a3;"><i class="fas fa-camera-retro"></i> Image Upload &amp; Save to DB</button>
      <input type="file" id="aiDbImageInput" accept="image/*" style="display: none;" onchange="window.handleDbImageUpload(event)">
    </div>`;
};


// Helper to generate mock data for Live Server offline testing
function generateMockKamalData() {
    console.log("Generating Mock Data for KAMAL Offline Mode...");
    const mock = [];
    const dists = ['Patna', 'Gaya', 'Bhagalpur', 'Banka', 'Jamui', 'Munger', 'Muzaffarpur'];
    const levels = ['Red Warning', 'Orange Warning', 'Yellow Warning', 'Yellow Warning'];
    const phenoms = ['Rain', 'Thunderstorm', 'Lightning', 'Hailstorm', 'Wind speed upto 60-70 Kmph'];
    const today = new Date();
    for (let i = 1; i <= 25; i++) {
        let d = new Date(today);
        d.setDate(today.getDate() - Math.floor(Math.random() * 8)); // Last 7 days
        mock.push({
            id: i + 1000,
            district: dists[Math.floor(Math.random() * dists.length)],
            severity_level: levels[Math.floor(Math.random() * levels.length)],
            phenomenon: phenoms[Math.floor(Math.random() * phenoms.length)],
            issue_time: d.toISOString().replace('T', ' ').substring(0, 19)
        });
    }
    return mock;
}

// ── LEVENSHTEIN DISTANCE FOR SPELLCHECK ──
function kamalLevenshtein(a, b) {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i-1) === a.charAt(j-1)) {
        matrix[i][j] = matrix[i-1][j-1];
      } else {
        matrix[i][j] = Math.min(matrix[i-1][j-1] + 1, Math.min(matrix[i][j-1] + 1, matrix[i-1][j] + 1));
      }
    }
  }
  return matrix[b.length][a.length];
}

window.kamalChatOpenedOnce = false;
window.toggleChatbot = function() {
  const win = document.getElementById('aiChatbotWindow');
  const btn = document.getElementById('aiChatbotBtn');
  if (!win) return;
  const isCurrentlyHidden = win.style.display === 'none' || win.style.transform === 'translateX(100%)' || !win.style.display;
  
  if (isCurrentlyHidden) {
    win.style.display = 'flex';
    requestAnimationFrame(() => {
      win.style.transform = 'translateX(0)';
    });
    if (btn) btn.style.transform = 'scale(0.85)';
    
    // Proactive Alert on First Manual Open
    if (!window.kamalChatOpenedOnce) {
      window.kamalChatOpenedOnce = true;
      setTimeout(() => {
        const msgsDiv = document.getElementById('aiChatbotMessages');
        if (msgsDiv && window.aiAssistantRecords && window.aiAssistantRecords.length > 0) {
          const patnaRecords = window.aiAssistantRecords.filter(r => (r.district || r.districts_en || '').toLowerCase().includes('patna'));
          const redOrange = patnaRecords.filter(r => (r.severity_level || r.warning_level || '').toLowerCase().match(/(red|orange)/));
          if (patnaRecords.length > 0) {
            let msg = `Namaste! Aaj <b>Patna</b> mein ${patnaRecords.length} warnings active hain. `;
            if (redOrange.length > 0) msg += `Jinme se ${redOrange.length} severe (Red/Orange) hain. `;
            msg += `Kya aap inki details dekhna chahte hain?`;
            
            const btnHtml = `<button onclick="sendSuggestedQuestion('Patna ki warnings dikhao')" style="margin-top:8px; padding:6px 12px; background:#e74c3c; color:white; border:none; border-radius:15px; cursor:pointer; font-size:11px;"><i class="fas fa-eye"></i> Haan, dikhao</button>`;
            
            msgsDiv.innerHTML += `<div style="background:#d5f5e3; color:#1e8449; padding:10px 14px; border-radius:14px 14px 14px 0; max-width:85%; align-self:flex-start; word-wrap:break-word; border:1px solid #a9dfbf; margin-top:10px;"><i class="fas fa-bell"></i> <b>Proactive Alert:</b><br>${msg}<br>${btnHtml}</div>`;
            msgsDiv.scrollTop = msgsDiv.scrollHeight;
          }
        }
      }, 1000);
    }
  } else {
    win.style.transform = 'translateX(100%)';
    setTimeout(() => {
      win.style.display = 'none';
    }, 300);
    if (btn) btn.style.transform = 'scale(1)';
  }
};

// ── RESET AI CONTEXT & CLEAR ENTIRE CHAT ──
// ── RESET AI CONTEXT & CLEAR ENTIRE CHAT ──
window.clearKamalChat = window.resetAiContext = function() {
  window.aiContext = { filterDistricts: [], filterPhenomena: [], filterColor: null, filterDate: null };
  try {
    sessionStorage.removeItem('kamalChatHistory');
  } catch(e) {}
  if (typeof window.speechSynthesis !== 'undefined') {
    try { window.speechSynthesis.cancel(); } catch(e) {}
  }
  
  const msgsDiv = document.getElementById('aiChatbotMessages');
  if (msgsDiv) {
    const welcomeHtml = window.getKamalWelcomeCardHtml();
    msgsDiv.innerHTML = welcomeHtml + `
      <div style="background:#dcfce7; color:#15803d; border:1px solid #86efac; padding:8px 14px; border-radius:12px; font-size:11.5px; text-align:center; margin:8px auto; max-width:90%; font-weight:600; box-shadow:0 2px 6px rgba(0,0,0,0.04); animation:slideInUpFlash 0.3s ease;">
        <i class="fas fa-check-circle"></i> Chat poori tarah se clear ho gaya hai! Ab naya sawal poochiye ya 🎯 Filter use karein.
      </div>`;
    msgsDiv.scrollTop = 0;
  }
};

let chatSizeIndex = 1; // 0=Small, 1=Medium (default), 2=Large
const chatSizes = [
  { w: '280px', icon: 'fa-compress-alt',      label: 'S - Small'  },
  { w: '360px', icon: 'fa-expand-alt',        label: 'M - Medium' },
  { w: '480px', icon: 'fa-expand-arrows-alt', label: 'L - Large'  }
];
window.cycleChatSize = function() {
  chatSizeIndex = (chatSizeIndex + 1) % chatSizes.length;
  const s   = chatSizes[chatSizeIndex];
  const win = document.getElementById('aiChatbotWindow');
  const btn = document.getElementById('chatResizeBtn');
  if (win) { win.style.width = s.w; }
  if (btn) { btn.className = 'fas ' + s.icon; btn.title = 'Resize Chat \u2014 Current: ' + s.label; }
};

let isBotAudioEnabled = false;
window.toggleBotAudio = function() {
  isBotAudioEnabled = !isBotAudioEnabled;
  const icon = document.getElementById('botAudioToggle');
  if (icon) {
    icon.style.opacity = isBotAudioEnabled ? "1" : "0.5";
    icon.style.color = isBotAudioEnabled ? "#f1c40f" : "#fff";
  }
};

// ── FEATURE 4: AUTO LANGUAGE DETECTION TTS ──
function speakBotMessage(text) {
  if (!isBotAudioEnabled || !('speechSynthesis' in window)) return;
  const cleanText = text.replace(/<[^>]*>?/gm, '');
  // Detect if text contains Hindi characters or common Hindi words
  const hindiChars = (cleanText.match(/[\u0900-\u097F]/g) || []).length;
  const isHindi = hindiChars > 3 || /\b(hai|hain|me|mein|ki|ka|ke|aur|kya|kahan|kitni|sabse|zyada|nahi|aaj|kal|mila|warning)\b/i.test(cleanText);
  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = isHindi ? 'hi-IN' : 'en-IN';
  const voices = window.speechSynthesis.getVoices();
  let preferredVoice = voices.find(v => {
    const n = v.name.toLowerCase();
    const langOk = isHindi ? (v.lang.includes('hi-IN') || v.lang.includes('hi')) : (v.lang.includes('en-IN') || v.lang.includes('en-US'));
    return langOk && (n.includes('swara') || n.includes('google') || n.includes('aditi') || n.includes('kalpana') || n.includes('female') || n.includes('priya'));
  });
  if (!preferredVoice) preferredVoice = voices.find(v => isHindi ? v.lang.includes('hi-IN') : v.lang.includes('en-IN'));
  if (preferredVoice) utterance.voice = preferredVoice;
  utterance.rate = 1.0;
  utterance.pitch = 1.2;
  window.speechSynthesis.speak(utterance);
}

window.startChatbotVoice = function() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return alert("Speech Recognition is not supported by your browser (use Chrome/Edge).");
  
  const recognition = new SpeechRecognition();
  recognition.lang = 'hi-IN'; // Hindi
  recognition.interimResults = false;
  
  const btn = document.getElementById('chatbotMicBtn');
  const origHtml = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
  btn.style.background = '#27ae60';
  
  recognition.start();
  recognition.onresult = function(event) {
    btn.innerHTML = origHtml;
    btn.style.background = '#e74c3c';
    document.getElementById('aiChatbotInput').value = event.results[0][0].transcript;
    window.sendChatMessage();
  };
  recognition.onerror = function(event) {
    btn.innerHTML = origHtml;
    btn.style.background = '#e74c3c';
  };
};

window.sendSuggestedQuestion = function(text) {
  document.getElementById('aiChatbotInput').value = text;
  window.sendChatMessage();
};

window.sendChatMessage = function() {
  const inputEl = document.getElementById('aiChatbotInput');
  const msg = inputEl.value.trim();
  if (!msg) return;
  
  const msgsDiv = document.getElementById('aiChatbotMessages');
  msgsDiv.innerHTML += `<div style="background:#667eea; color:#fff; padding:10px 14px; border-radius:14px 14px 0 14px; max-width:80%; align-self:flex-end; word-wrap:break-word;">${msg}</div>`;
  inputEl.value = '';
  msgsDiv.scrollTop = msgsDiv.scrollHeight;

  // Typing indicator
  const typingId = 'kamal-typing-' + Date.now();
  msgsDiv.innerHTML += `<div id="${typingId}" style="background:#e0e0e0;color:#555;padding:10px 14px;border-radius:14px;max-width:60%;align-self:flex-start;font-size:12px;font-style:italic;"><i class="fas fa-circle-notch fa-spin"></i> KAMAL soch raha hai...</div>`;
  msgsDiv.scrollTop = msgsDiv.scrollHeight;
  
  setTimeout(() => {
    const typingEl = document.getElementById(typingId);
    if (typingEl) typingEl.remove();
    let reply = "";
    let lower = msg.toLowerCase();

    // Feature state variables (elevated scope for appending to reply later)
    let didYouMeanDistricts = [];
    let wantsTrend = false;
    let wantsMapControl = false;
    let filteredRecords = [];
    let filterDate = null;

    // ── FEATURE 3: Smart Command Shortcuts ──
    if (lower === '/clear') {
        window.clearKamalChat();
        return;
    } else if (lower === '/export') {
        window.print(); 
        reply = "Chat screen export ki ja rahi hai... Aap PDF me save kar sakte hain.";
        msgsDiv.innerHTML += `<div style="background:#e0e0e0; color:#333; padding:10px 14px; border-radius:14px 14px 14px 0; max-width:85%; align-self:flex-start;">${reply}</div>`;
        msgsDiv.scrollTop = msgsDiv.scrollHeight;
        return;
    } else if (lower === '/red') {
        lower = 'red';
    } else if (lower === '/patna') {
        lower = 'patna';
    }
    
    // First, use all dynamically accessible records pools (never fall back to empty when records exist)
    let records = [];
    if (window.aiAssistantRecords && window.aiAssistantRecords.length > 0) {
      records = window.aiAssistantRecords;
    } else if (typeof allRecords !== 'undefined' && allRecords && allRecords.length > 0) {
      records = allRecords;
    } else if (window._masterWarningsCache && window._masterWarningsCache.length > 0) {
      records = window._masterWarningsCache;
    } else if (window._calHeatmapAllRecords && window._calHeatmapAllRecords.length > 0) {
      records = window._calHeatmapAllRecords;
    } else if (window.currentMapRecords && window.currentMapRecords.length > 0) {
      records = window.currentMapRecords;
    } else {
      try {
        const raw = sessionStorage.getItem("_swfc_master_warnings");
        if (raw) records = JSON.parse(raw);
      } catch(e) {}
    }
    if (!records || records.length === 0) records = generateMockKamalData();
    
    if (records.length === 0) {
      reply = "Abhi database se records load ho rahe hain. Kripya 2-3 seconds baad try karein.";
    } else if (/^(hello|hi|hey|namaste|namaskar|pranam|good\s*(morning|evening|afternoon))$/i.test(lower.trim().replace(/[!.,?]+$/, ''))) {
      reply = `Namaste! Mere paas abhi ${records.length} warning records ka live data loaded hai. Aap kisi bhi zila (district), tareekh (date), prakhand (blocks), warning level (Red/Orange/Yellow) ya phenomenon (Vajrapat/Rain/Wind) ke baare me pooch sakte hain. (Jaise: "13 August ko kitni warnings thi?", "Patna me konse blocks covered hain?", "Red warnings kahan hain?", ya "Sabse zyada warnings kahan hain?").`;
    } else {
      
      // ─── ADVANCED MULTI-FILTERING NLP ───
      let filterColor = null;
      let filterDistricts = [];
      let filterPhenomena = [];
      targetSN = null;
      filterDate = null;
      
      // 1. Detect SN (Serial Number) Search
      const snMatch = lower.match(/(?:sn|s\.no|s\. no\.|warning|id|record)\s+(\d+)/i);
      if (snMatch && snMatch[1]) {
        targetSN = snMatch[1];
      } else if (!isNaN(parseInt(lower)) && lower.trim().length <= 5) {
        targetSN = lower.trim();
      }

      // 2. Detect Date / Time (Universal Hindi/English + Exact Dates like 13 August, 2026-08-13, 13/08)
      const todayDate = new Date();
      const todayStr = todayDate.toISOString().split("T")[0];
      const yesterdayDate = new Date(todayDate);
      yesterdayDate.setDate(todayDate.getDate() - 1);
      const yesterdayStr = yesterdayDate.toISOString().split("T")[0];

      if (lower.includes('aaj') || lower.includes('today')) {
        filterDate = todayStr;
      } else if (lower.includes('kal') || lower.includes('yesterday') || lower.includes('pichle kal')) {
        filterDate = yesterdayStr;
      } else {
        // Match ISO format: 2026-08-13
        const isoMatch = lower.match(/\b(20\d\d)-(\d{1,2})-(\d{1,2})\b/);
        if (isoMatch) {
          filterDate = `${isoMatch[1]}-${String(isoMatch[2]).padStart(2, '0')}-${String(isoMatch[3]).padStart(2, '0')}`;
        } else {
          // Match DD-MM-YYYY or DD/MM/YYYY
          const dmyMatch = lower.match(/\b(\d{1,2})[-/](\d{1,2})[-/](20\d\d)\b/);
          if (dmyMatch) {
            filterDate = `${dmyMatch[3]}-${String(dmyMatch[2]).padStart(2, '0')}-${String(dmyMatch[1]).padStart(2, '0')}`;
          } else {
            // Match Text Months e.g. "13 august", "13 aug", "aug 13", "12 august"
            const monthMap = {
              'jan': '01', 'feb': '02', 'mar': '03', 'apr': '04', 'may': '05', 'jun': '06',
              'jul': '07', 'aug': '08', 'sep': '09', 'oct': '10', 'nov': '11', 'dec': '12'
            };
            const matchTxt = lower.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*(\d{4})?\b/i) ||
                             lower.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\s*(\d{4})?\b/i);
            if (matchTxt) {
              let dayVal, mKey, yrVal;
              if (!isNaN(parseInt(matchTxt[1]))) {
                dayVal = matchTxt[1];
                mKey = matchTxt[2].slice(0, 3).toLowerCase();
                yrVal = matchTxt[3] || '2026';
              } else {
                mKey = matchTxt[1].slice(0, 3).toLowerCase();
                dayVal = matchTxt[2];
                yrVal = matchTxt[3] || '2026';
              }
              if (monthMap[mKey]) {
                filterDate = `${yrVal}-${monthMap[mKey]}-${String(dayVal).padStart(2, '0')}`;
              }
            }
          }
        }
      }
      
      // 3. Detect Warning Levels / Colors
      if (lower.includes('red') || lower.includes('lal') || lower.includes('laal')) filterColor = 'red';
      else if (lower.includes('orange') || lower.includes('narangi')) filterColor = 'orange';
      else if (lower.includes('yellow') || lower.includes('pila') || lower.includes('peela')) filterColor = 'yellow';
      else if (lower.includes('green') || lower.includes('hara')) filterColor = 'green';
      
      // 4. Detect Meteorological Phenomena with Hindi/English Synonyms
      const phenomMapping = {
        'lightning': ['lightning', 'vajrapat', 'bijli', 'thunder', 'thunderstorm', 'garjan', 'megh garjan', 'gadgadahat'],
        'rain': ['rain', 'barish', 'baarish', 'varsha', 'vristi', 'heavy rain', 'bhari barish', 'bochhar', 'dharasaar'],
        'wind': ['wind', 'squall', 'hawa', 'tez hawa', 'aandhi', 'toofan', 'gusty'],
        'hailstorm': ['hailstorm', 'ola', 'olavrishti', 'patthar']
      };
      for (const [canon, syns] of Object.entries(phenomMapping)) {
        if (syns.some(s => lower.includes(s))) {
          if (!filterPhenomena.includes(canon)) filterPhenomena.push(canon);
        }
      }

      // 5. Detect Intents
      const wantsTop = lower.includes('top') || lower.includes('most') || lower.includes('highest') || lower.includes('sabse jyada') || lower.includes('sabse zyada') || lower.includes('adhik');
      const wantsLatest = lower.includes('latest') || lower.includes('recent') || lower.includes('aakhri') || lower.includes('naya') || lower.includes('taza');
      const wantsBlocks = lower.includes('block') || lower.includes('blocks') || lower.includes('prakhand') || lower.includes('covered blocks') || lower.includes('prabhavit kshetra');
      
      // Pre-compile list of unique districts from known districts + data
      let allDistricts = new Set(kamalKnownDistricts.map(d => d.toUpperCase()));
      records.forEach(r => {
        (r.district || r.districts_en || '').split(',').forEach(d => { if(d.trim()) allDistricts.add(d.trim().toUpperCase()); });
      });
      
      // Detect mentioned districts
      allDistricts.forEach(d => {
        if (lower.includes(d.toLowerCase())) filterDistricts.push(d);
      });
      
      // ─── FEATURE 2: CONTEXT MEMORY INHERITANCE (must happen BEFORE unusedWords) ───
      const isBroadQuery = wantsTop || lower.includes('total') || lower.includes('summary') || lower.includes('sabhi') || lower.includes('sabse');
      if (window.aiContextEnabled && !isBroadQuery) {
        if (filterDistricts.length === 0 && window.aiContext.filterDistricts.length > 0) {
          filterDistricts = [...window.aiContext.filterDistricts];
        }
        if (filterPhenomena.length === 0 && window.aiContext.filterPhenomena.length > 0) {
          filterPhenomena = [...window.aiContext.filterPhenomena];
        }
        if (!filterColor && window.aiContext.filterColor) filterColor = window.aiContext.filterColor;
        // Date is inherited only if district is NOT newly specified
        if (!filterDate && window.aiContext.filterDate && filterDistricts.length === 0) filterDate = window.aiContext.filterDate;
      }
      // Save current context for the next message
      window.aiContext = { filterDistricts: [...filterDistricts], filterPhenomena: [...filterPhenomena], filterColor, filterDate };

      // ─── EXTRACT UNUSED KEYWORDS FOR UNIVERSAL SEARCH ───
      const stopWords = [
        'hain','hai','kya','kahan','kab','kitne','kitni','kitna','kyun','kaisa','kaise','bata','batao','bataye','bataiye','batana','dikhao','dikhaye','poochna','poochhna','chahiye',
        'konse','kaun','kaunse','kisme','kis','kisko','kiske','konsa','kaunsa','prabhavit','prabhav','ilaqe','ilaqa','ilaqo','jagah',
        'me','mein','ki','ka','ke','aur','par','se','tak','ya','lekin','phir','bhi','nahi','nahin','ko','thi','tha','the','huve','huye','hua','hue',
        'and','or','with','for','the','is','are','was','were','has','have','had','how','many','much','show','details','tell','give','view','which','what','where','when',
        'sabse','jyada','zyada','adhik','top','highest','most','lowest','least','total','sab','saare',
        'latest','recent','aakhri','naya','naye','purana','taza',
        'today','aaj','kal','yesterday','pichle','abhi','pehle','date','tareekh','din',
        'jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec',
        'january','february','march','april','june','july','august','september','october','november','december',
        'red','lal','laal','orange','narangi','yellow','pila','peela','green','hara',
        'warning','warnings','alert','alerts','records','record','nowcast','bulletin',
        'map','naksha','show','dikhao','display','chart','graph',
        'speed','rajya','data','info','information','report','list','sabhi','sare',
        'block','blocks','prakhand','covered','kshetra','batao','bata','dena','deta','deti','chahta','chahti',
        'vivran','vivaran','jankari','summary','status','haal','halat','suchna','soochana','khabar','update','updates'
      ];

      // Strip punctuation from each word BEFORE matching
      let unusedWords = lower.split(/\s+/)
        .map(w => w.replace(/[?.!,;:'"()[\]]/g, '').trim())
        .filter(w => {
          if (w.length < 3) return false;
          if (stopWords.includes(w)) return false;
          if (targetSN && w.includes(targetSN)) return false;
          if (filterDate && filterDate.includes(w)) return false;
          if (filterDistricts.some(d => d.toLowerCase().includes(w))) return false;
          for (const syns of Object.values(phenomMapping)) {
            if (syns.some(s => s.includes(w) || w.includes(s))) return false;
          }
          const colorSyns = ['red','lal','laal','orange','narangi','yellow','pila','peela','green','hara'];
          if (colorSyns.some(c => c.includes(w) || w.includes(c))) return false;
          if (w === 'trend' || w === 'predict' || w === 'aage' || w === 'analysis' || w === 'prediction') return false;
          return true;
        });

      // ─── FEATURE: "Did You Mean?" Spellcheck ───
      unusedWords.forEach(w => {
        if (w.length >= 4) {
          kamalKnownDistricts.forEach(d => {
            const distLower = d.toLowerCase();
            if (kamalLevenshtein(w, distLower) <= 2 && !w.includes(distLower) && !distLower.includes(w)) {
              didYouMeanDistricts.push(d);
            }
          });
        }
      });
      didYouMeanDistricts = [...new Set(didYouMeanDistricts)];

      // ─── FEATURE 4: Predictive Trend Analysis ───
      wantsTrend = lower.includes('trend') || lower.includes('predict') || lower.includes('aage') || lower.includes('analysis');

      // ─── FEATURE 1/3: MAP CONTROL INTENT ───
      wantsMapControl = lower.includes('map') || lower.includes('naksha') || lower.includes('show on map') || lower.includes('map par') || lower.includes('dikhao');

      // ─── READ AI SEARCH MODE ───
      const searchMode = document.querySelector('input[name="aiSearchMode"]:checked')?.value || "OR";

      // ─── APPLY FILTERS TO DATASET ───
      filteredRecords = records.filter(r => {
        let match = true;
        
        if (targetSN) {
           return String(r.id) === String(targetSN);
        }

        // Check Date
        if (filterDate && match) {
           const issueDate = String(r.issue_time || '').slice(0, 10);
           if (issueDate !== filterDate) match = false;
        }

        // Check Color / Severity
        if (filterColor && match) {
          const level = (r.severity_level || r.warning_level || '').toLowerCase();
          if (!level.includes(filterColor)) match = false;
        }
        
        // Check Districts
        if (filterDistricts.length > 0 && match) {
          const rDists = (r.district || r.districts_en || '').toUpperCase();
          if (searchMode === "AND") {
             if (!filterDistricts.every(d => rDists.includes(d))) match = false;
          } else {
             if (!filterDistricts.some(d => rDists.includes(d))) match = false;
          }
        }
        
        // Check Phenomena (with synonyms)
        if (filterPhenomena.length > 0 && match) {
          const rPhenoms = String(r.phenomenon || r.phenomena_en || r.phenomena_hi || '').toLowerCase();
          if (!filterPhenomena.some(p => {
            if (phenomMapping[p]) return phenomMapping[p].some(s => rPhenoms.includes(s));
            return rPhenoms.includes(p);
          })) {
            match = false;
          }
        }
        
        // Universal multi-search across fields
        if (unusedWords.length > 0 && match) {
           const fields = [
             r.district, r.districts_en, r.districts_hi, 
             r.phenomenon, r.phenomena_en, r.phenomena_hi,
             r.warning_text_en, r.warning_text_hi, 
             r.severity_level, r.warning_level,
             r.blocks_covered, r.issue_time, r.valid_time
           ].filter(Boolean).map(f => String(f).toLowerCase());
           
           if (!unusedWords.every(word => fields.some(f => f.includes(word)))) {
               match = false;
           }
        }
        return match;
      });
      
      // ─── FEATURE 1: INTERACTIVE CHART ENGINE ───
      // Generates a full interactive Chart.js chart (bar, line, pie) with tab-switch UI
      const generateInteractiveChart = (dataObj, label, opts = {}) => {
        const uid = 'kc-' + Date.now() + '-' + Math.floor(Math.random()*9999);
        const canvasId = uid + '-canvas';
        const tabBarId = uid + '-tabs';
        const wrapId   = uid + '-wrap';
        const labels = Object.keys(dataObj).slice(0, 12);
        const vals   = labels.map(l => dataObj[l]);
        const maxVal = Math.max(...vals, 1);
        const colorPalette = opts.colorPalette ||
          labels.map((_, i) => `hsl(${(i * 47) % 360}, 65%, 55%)`);
        const defaultType = opts.defaultType || 'bar';

        // Defer chart rendering after DOM insert
        setTimeout(() => {
          const canvas = document.getElementById(canvasId);
          if (!canvas || !window.Chart) return;
          // Destroy old chart on same canvas if any
          const prev = window.Chart.getChart(canvas);
          if (prev) prev.destroy();

          const renderChart = (type) => {
            const prev2 = window.Chart.getChart(canvas);
            if (prev2) prev2.destroy();

            const isLine = type === 'line';
            const isPie  = type === 'pie' || type === 'doughnut';

            const chartCfg = {
              type: isPie ? 'doughnut' : type,
              data: {
                labels,
                datasets: [{
                  label: label || 'Warnings',
                  data: vals,
                  backgroundColor: isPie
                    ? colorPalette
                    : (isLine ? 'rgba(102,126,234,0.15)' : colorPalette),
                  borderColor: isLine ? '#667eea' : colorPalette,
                  borderWidth: isLine ? 2.5 : 1,
                  borderRadius: isLine ? 0 : 5,
                  pointBackgroundColor: '#667eea',
                  pointRadius: isLine ? 4 : 0,
                  fill: isLine,
                  tension: isLine ? 0.35 : 0
                }]
              },
              options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 600, easing: 'easeInOutQuart' },
                plugins: {
                  legend: { display: isPie, position: 'bottom', labels: { font: { size: 9 }, boxWidth: 10 } },
                  tooltip: {
                    callbacks: {
                      label: ctx => ` ${ctx.formattedValue} warnings`
                    }
                  }
                },
                scales: isPie ? {} : {
                  y: { beginAtZero: true, ticks: { stepSize: 1, font: { size: 9 } }, grid: { color: '#f0f0f0' } },
                  x: { ticks: { font: { size: 9 }, maxRotation: 35 }, grid: { display: false } }
                }
              }
            };
            new window.Chart(canvas.getContext('2d'), chartCfg);
          };

          // Render default
          renderChart(defaultType);

          // Tab click switching
          const tabBar = document.getElementById(tabBarId);
          if (tabBar) {
            tabBar.querySelectorAll('button').forEach(btn => {
              btn.addEventListener('click', () => {
                tabBar.querySelectorAll('button').forEach(b => {
                  b.style.background = '#f1f5f9';
                  b.style.color = '#64748b';
                  b.style.fontWeight = '500';
                });
                btn.style.background = '#667eea';
                btn.style.color = '#fff';
                btn.style.fontWeight = '700';
                renderChart(btn.dataset.type);
              });
            });
            // Highlight default
            const defBtn = tabBar.querySelector(`[data-type="${defaultType}"]`);
            if (defBtn) { defBtn.style.background='#667eea'; defBtn.style.color='#fff'; defBtn.style.fontWeight='700'; }
          }
        }, 150);

        const btnStyle = `padding:4px 10px; border:none; border-radius:10px; font-size:10px; cursor:pointer; background:#f1f5f9; color:#64748b; font-weight:500; transition:all 0.2s;`;
        return `
        <div id="${wrapId}" style="width:100%;margin-top:10px;background:linear-gradient(135deg,#f8faff,#f1f5f9);border-radius:12px;padding:10px;border:1px solid #e2e8f0;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <span style="font-size:10px;color:#667eea;font-weight:700;letter-spacing:0.5px;"><i class="fas fa-chart-bar"></i> ${label || 'Chart'}</span>
            <div id="${tabBarId}" style="display:flex;gap:4px;">
              <button data-type="bar" style="${btnStyle}"><i class="fas fa-chart-bar"></i> Bar</button>
              <button data-type="line" style="${btnStyle}"><i class="fas fa-chart-line"></i> Line</button>
              <button data-type="pie" style="${btnStyle}"><i class="fas fa-chart-pie"></i> Pie</button>
            </div>
          </div>
          <div style="width:100%;height:170px;">
            <canvas id="${canvasId}" style="width:100%;height:170px;"></canvas>
          </div>
        </div>`;
      };

      // Backward-compat alias
      const generateMiniChart = (dataObj, label) => generateInteractiveChart(dataObj, label);

      // ─── TREND LINE CHART (Time-Series by Date) ───
      const generateTrendLineChart = (records, label, opts = {}) => {
        if (!records || records.length === 0) return '';
        // Group by date
        const dateCounts = {};
        const redCounts  = {};
        const orgCounts  = {};
        const yelCounts  = {};
        records.forEach(r => {
          const d = String(r.issue_time || '').slice(0, 10);
          if (!d) return;
          dateCounts[d] = (dateCounts[d] || 0) + 1;
          const lv = (r.severity_level || r.warning_level || '').toLowerCase();
          if (lv.includes('red'))    redCounts[d]  = (redCounts[d]  || 0) + 1;
          else if (lv.includes('orange')) orgCounts[d] = (orgCounts[d] || 0) + 1;
          else if (lv.includes('yellow')) yelCounts[d] = (yelCounts[d] || 0) + 1;
        });
        const dates = Object.keys(dateCounts).sort();
        if (dates.length < 2) return generateInteractiveChart(dateCounts, label, { defaultType: 'bar' });

        const uid = 'ktl-' + Date.now() + '-' + Math.floor(Math.random()*9999);
        const canvasId = uid + '-canvas';
        const wrapId   = uid + '-wrap';

        setTimeout(() => {
          const canvas = document.getElementById(canvasId);
          if (!canvas || !window.Chart) return;
          const prev = window.Chart.getChart(canvas);
          if (prev) prev.destroy();

          // Compute linear trend (least squares)
          const n = dates.length;
          const xs = dates.map((_, i) => i);
          const ys = dates.map(d => dateCounts[d]);
          const sumX = xs.reduce((a,b)=>a+b,0);
          const sumY = ys.reduce((a,b)=>a+b,0);
          const sumXY = xs.reduce((a,x,i)=>a+x*ys[i],0);
          const sumXX = xs.reduce((a,x)=>a+x*x,0);
          const slope = (n*sumXY - sumX*sumY) / (n*sumXX - sumX*sumX) || 0;
          const intercept = (sumY - slope*sumX) / n;
          const trendData = xs.map(x => parseFloat((slope*x + intercept).toFixed(2)));

          new window.Chart(canvas.getContext('2d'), {
            type: 'line',
            data: {
              labels: dates.map(d => {
                const [y, m, dd] = d.split('-');
                return `${dd}/${m}`;
              }),
              datasets: [
                {
                  label: '🔴 Red',
                  data: dates.map(d => redCounts[d] || 0),
                  borderColor: '#e74c3c', backgroundColor: 'rgba(231,76,60,0.1)',
                  borderWidth: 2, pointRadius: 4, fill: true, tension: 0.3
                },
                {
                  label: '🟠 Orange',
                  data: dates.map(d => orgCounts[d] || 0),
                  borderColor: '#e67e22', backgroundColor: 'rgba(230,126,34,0.1)',
                  borderWidth: 2, pointRadius: 4, fill: true, tension: 0.3
                },
                {
                  label: '🟡 Yellow',
                  data: dates.map(d => yelCounts[d] || 0),
                  borderColor: '#f1c40f', backgroundColor: 'rgba(241,196,15,0.08)',
                  borderWidth: 2, pointRadius: 4, fill: true, tension: 0.3
                },
                {
                  label: '📈 Trend',
                  data: trendData,
                  borderColor: '#667eea',
                  backgroundColor: 'transparent',
                  borderWidth: 2.5,
                  borderDash: [8, 4],
                  pointRadius: 0,
                  fill: false,
                  tension: 0
                }
              ]
            },
            options: {
              responsive: true, maintainAspectRatio: false,
              animation: { duration: 700, easing: 'easeInOutQuart' },
              interaction: { mode: 'index', intersect: false },
              plugins: {
                legend: { display: true, position: 'top', labels: { font: { size: 9 }, boxWidth: 10, padding: 8 } },
                tooltip: {
                  callbacks: {
                    footer: (items) => {
                      const total = items.filter(i=>i.dataset.label!=='📈 Trend')
                                        .reduce((a,i)=>a+i.raw,0);
                      return `Total: ${total} warnings`;
                    }
                  }
                }
              },
              scales: {
                y: { beginAtZero: true, ticks: { stepSize: 1, font: { size: 9 } }, grid: { color: '#f0f0f0' } },
                x: { ticks: { font: { size: 9 }, maxRotation: 40 }, grid: { display: false } }
              }
            }
          });
        }, 180);

        const trendDir = (slope > 0.05) ? '📈 बढ़ रहा है' : (slope < -0.05) ? '📉 घट रहा है' : '➡️ स्थिर है';
        const trendColor = (slope > 0.05) ? '#dc2626' : (slope < -0.05) ? '#16a34a' : '#2563eb';

        return `
        <div id="${wrapId}" style="width:100%;margin-top:10px;background:linear-gradient(135deg,#f8faff,#fff7ed);border-radius:12px;padding:10px;border:1px solid #e2e8f0;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
            <span style="font-size:10px;color:#667eea;font-weight:700;"><i class="fas fa-chart-line"></i> ${label || 'Trend Analysis'}</span>
            <span style="font-size:10px;font-weight:700;color:${trendColor};">Trend: ${trendDir}</span>
          </div>
          <div style="width:100%;height:190px;">
            <canvas id="${canvasId}" style="width:100%;height:190px;"></canvas>
          </div>
          <div style="font-size:9px;color:#888;margin-top:4px;text-align:center;">Dashed line = Linear Trend &nbsp;|&nbsp; ${dates.length} days of data</div>
        </div>`;
      };

      // ─── MAP VIEW ACTION HELPER ───
      // Opens split-view on the main records page / or triggers internal map split
      const generateMapViewAction = (recs, contextLabel) => {
        if (!recs || recs.length === 0) return '';
        window._lastAssistantFiltered = recs;
        const safeLabel = (contextLabel || 'KAMAL Results').replace(/'/g, "\\'");
        // Check what functions are available in the current page
        const hasDayPlayer   = typeof window.openCalDayPlayer === 'function';
        const hasSplitView   = typeof window.toggleSplitView  === 'function';
        const hasMapHighlight = typeof window.highlightDistrictsOnMap === 'function';
        const hasApplyFilter = typeof window.applyFilters === 'function';

        let btns = '';

        // 1. Show on Map / Bihar Warnings Split View
        btns += `<button onclick="
          const rPool = window._lastAssistantFiltered || [];
          if (typeof window.openKamalBiharWarningsPlayer === 'function') {
            window.openKamalBiharWarningsPlayer(rPool, '${safeLabel}');
          } else if (typeof window.openCalDayPlayer === 'function' && window.aiContext && window.aiContext.filterDate) {
            window.openCalDayPlayer(window.aiContext.filterDate);
          } else if (typeof window.applyFilters === 'function') {
            window.applyFilters();
            setTimeout(()=> { const s=document.querySelector('.split-view-btn,#splitViewBtn,[data-action=split]'); if(s)s.click(); },400);
          }
        "
          style="display:flex;align-items:center;gap:6px;padding:7px 14px;
                 background:linear-gradient(135deg,#7c3aed,#4f46e5);
                 color:#fff;border:none;border-radius:10px;font-size:11px;
                 cursor:pointer;font-weight:700;box-shadow:0 3px 10px rgba(79,70,229,0.35);
                 transition:all 0.2s;" onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform='translateY(0)'">
          <i class="fas fa-map-marked-alt"></i> 🗺️ Map बना दो (Bihar Warnings)
        </button>`;

        // 2. Day Player (only if function exists or date is available)
        if (hasDayPlayer && window.aiContext && window.aiContext.filterDate) {
          const fd = window.aiContext.filterDate;
          btns += `<button onclick="window.openCalDayPlayer('${fd}');"
            style="display:flex;align-items:center;gap:6px;padding:7px 13px;
                   background:linear-gradient(135deg,#0284c7,#0369a1);
                   color:#fff;border:none;border-radius:10px;font-size:11px;
                   cursor:pointer;font-weight:700;box-shadow:0 3px 10px rgba(3,105,161,0.3);
                   transition:all 0.2s;" onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform='translateY(0)'">
            <i class="fas fa-play-circle"></i> 🎬 Day Player
          </button>`;
        }

        // 3. Show Table (always available)
        const safeRecsForBtn = encodeURIComponent(JSON.stringify(recs.slice(0, 100)));
        btns += `<button onclick="window.showAiTableModal(decodeURIComponent('${safeRecsForBtn}'), '[]')"
          style="display:flex;align-items:center;gap:6px;padding:7px 13px;
                 background:linear-gradient(135deg,#0f766e,#0d9488);
                 color:#fff;border:none;border-radius:10px;font-size:11px;
                 cursor:pointer;font-weight:700;box-shadow:0 3px 10px rgba(13,148,136,0.3);
                 transition:all 0.2s;" onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform='translateY(0)'">
          <i class="fas fa-table"></i> Show Table
        </button>`;

        return `<div style="display:flex;flex-wrap:wrap;gap:7px;margin-top:12px;">${btns}</div>`;
      };

      // ─── TABLE GENERATION HELPER ───
      const generateTable = (recs, maxRows = 3) => {
         let html = `<div style="overflow-x:auto; margin-top:8px;"><table style="width:100%; border-collapse: collapse; font-size: 11px;">
           <tr style="background:#555; color:#fff;">
             <th style="padding:4px; border:1px solid #ddd;">SN</th>
             <th style="padding:4px; border:1px solid #ddd;">District</th>
             <th style="padding:4px; border:1px solid #ddd;">Level</th>
           </tr>`;
           
         // Highlighting logic setup
         const keywords = [];
         if (filterColor) keywords.push(filterColor);
         if (filterDate) keywords.push(filterDate);
         if (targetSN) keywords.push(targetSN.toString());
         filterDistricts.forEach(d => keywords.push(d));
         filterPhenomena.forEach(p => keywords.push(p));
         unusedWords.forEach(w => keywords.push(w));
         
         const escapeRegExp = (string) => string.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&');
         let highlightFn = (text) => text || "";
         if (keywords.length > 0) {
            const combinedPattern = keywords.map(w => escapeRegExp(w)).join('|');
            const highlightRegex = new RegExp(`(${combinedPattern})`, 'gi');
            highlightFn = (text) => {
               if (!text) return "";
               return String(text).replace(highlightRegex, '<mark style="background-color: #ffeaa7; color: #d35400; padding: 1px 4px; border-radius: 4px; font-weight: bold;">$1</mark>');
            };
         }

         const limit = Math.min(recs.length, maxRows);
         for(let i=0; i<limit; i++) {
           const r = recs[i];
           const sn = r.id;
           const dist = r.district || r.districts_en || '';
           const level = r.severity_level || r.warning_level || '';
           const color = level.toLowerCase().includes('red') ? '#e74c3c' : (level.toLowerCase().includes('orange') ? '#e67e22' : (level.toLowerCase().includes('yellow') ? '#f1c40f' : '#2ecc71'));
           const tcolor = level.toLowerCase().includes('yellow') ? '#333' : '#fff';
           html += `<tr>
             <td style="padding:4px; border:1px solid #ddd; text-align:center;">#${sn}</td>
             <td style="padding:4px; border:1px solid #ddd;">${highlightFn(dist)}</td>
             <td style="padding:4px; border:1px solid #ddd; text-align:center; background:${color}; color:${tcolor}; font-weight:bold;">${highlightFn(level.toUpperCase())}</td>
           </tr>`;
         }
         html += `</table></div>`;
         
         if(recs.length > maxRows) {
           html += `<div style="font-size:10px; color:#666; margin-top:4px;">Showing ${maxRows} of ${recs.length} records.</div>`;
         }
         
         // Serialize records safely for the modal button
         const safeRecsStr = encodeURIComponent(JSON.stringify(recs));
         const safeKwsStr = encodeURIComponent(JSON.stringify(keywords));
         html += `<button onclick="window.showAiTableModal(decodeURIComponent('${safeRecsStr}'), decodeURIComponent('${safeKwsStr}'))" style="margin-top:10px; width:100%; padding:8px; background:var(--accent); color:white; border:none; border-radius:5px; cursor:pointer; font-weight:bold; display:flex; align-items:center; justify-content:center; gap:5px;"><i class="fas fa-expand-arrows-alt"></i> View Full Details</button>`;
         
         return html;
      };

      // ─── GENERATE RESPONSE ───
      if (targetSN) {
        if (filteredRecords.length > 0) {
           const r = filteredRecords[0];
           reply = `S.No <b>${r.id}</b> ki details: <br>
           District: ${r.district || r.districts_en}<br>
           Warning Level: ${r.severity_level || r.warning_level}<br>
           Phenomenon: ${r.phenomenon || r.phenomena_en}<br>
           Issue Time: ${r.issue_time}`;
           reply += generateTable(filteredRecords, 1);
        } else {
           reply = `S.No <b>${targetSN}</b> se juda koi record nahi mila.`;
        }
      }
      else if (wantsTrend) {
        // ── Feature 4: Advanced Trend Analysis with Time-Series Line Chart ──
        // Use filtered records if available, otherwise last 30 days
        let trendPool = filteredRecords.length > 0 ? filteredRecords : records;
        if (trendPool.length > 300) {
          const last30 = new Date();
          last30.setDate(last30.getDate() - 30);
          const recent30 = trendPool.filter(r => new Date(r.issue_time) >= last30);
          if (recent30.length > 0) trendPool = recent30;
        }

        let colorCounts = { red: 0, orange: 0, yellow: 0 };
        trendPool.forEach(r => {
           let c = (r.severity_level || r.warning_level || '').toLowerCase();
           if (c.includes('red')) colorCounts.red++;
           else if (c.includes('orange')) colorCounts.orange++;
           else if (c.includes('yellow')) colorCounts.yellow++;
        });

        // Determine trend direction from the day-series
        const dateCounts = {};
        trendPool.forEach(r => {
          const d = String(r.issue_time || '').slice(0, 10);
          if (d) dateCounts[d] = (dateCounts[d] || 0) + 1;
        });
        const dateArr = Object.values(dateCounts);
        const firstHalf = dateArr.slice(0, Math.ceil(dateArr.length / 2));
        const secondHalf = dateArr.slice(Math.ceil(dateArr.length / 2));
        const avg1 = firstHalf.reduce((a,b)=>a+b,0) / (firstHalf.length||1);
        const avg2 = secondHalf.reduce((a,b)=>a+b,0) / (secondHalf.length||1);
        const trendVerdict = avg2 > avg1 * 1.1 ? '📈 बढ़ रहा है (Increasing)'
                           : avg2 < avg1 * 0.9 ? '📉 घट रहा है (Decreasing)'
                           : '➡️ स्थिर है (Stable)';
        const trendColor   = avg2 > avg1 * 1.1 ? '#dc2626'
                           : avg2 < avg1 * 0.9 ? '#16a34a' : '#2563eb';

        reply  = `<b>📊 Predictive Trend Analysis</b> <span style="font-size:10px;color:#888;">(${trendPool.length} records)</span><br>`;
        reply += `<span style="font-size:12px;">Warning trend: <b style="color:${trendColor};">${trendVerdict}</b></span><br>`;
        if (colorCounts.red > 2) {
            reply += `<span style="color:#e74c3c;">🔴 Red (${colorCounts.red})</span> — Halat gambhir (severe) hain. High alert rakhein!<br>`;
        } else if (colorCounts.orange > colorCounts.yellow) {
            reply += `<span style="color:#e67e22;">🟠 Orange (${colorCounts.orange})</span> — Kharaab mausam ke liye tayar rahein.<br>`;
        } else {
            reply += `<span style="color:#f39c12;">🟡 Yellow (${colorCounts.yellow})</span> — Relatively stable. Normal hone ki ummeed hai.<br>`;
        }

        // Time-series trend chart (primary) + color distribution chart (tab)
        reply += generateTrendLineChart(trendPool, 'Warning Trend Over Time');
        reply += generateInteractiveChart(
          { Red: colorCounts.red, Orange: colorCounts.orange, Yellow: colorCounts.yellow },
          'Warning Level Distribution',
          { defaultType: 'pie', colorPalette: ['#e74c3c','#e67e22','#f1c40f'] }
        );
        reply += generateMapViewAction(trendPool, 'Trend Records');
      }
      else if (wantsTop) {
        // Find highest district in the (potentially filtered) dataset
        let distCounts = {};
        filteredRecords.forEach(r => {
          (r.district || r.districts_en || '').split(',').map(d=>d.trim().toUpperCase()).forEach(d => {
            if(d) distCounts[d] = (distCounts[d] || 0) + 1;
          });
        });
        let sortedDists = Object.entries(distCounts).sort((a,b) => b[1]-a[1]);
        
        let filterDesc = filterColor ? `<span style="color:${filterColor};">${filterColor.toUpperCase()}</span> ` : '';
        if (filterPhenomena.length > 0) filterDesc += `<b>${filterPhenomena.join('/')}</b> `;
        if (filterDate) filterDesc += `(${filterDate}) `;
        
        if (sortedDists.length > 0) {
          reply = `Sabse zyada ${filterDesc}warnings <b>${sortedDists[0][0]}</b> me hain (<b>${sortedDists[0][1]}</b> warnings).`;
          if (sortedDists[1]) reply += `<br>🥈 Doosre: <b>${sortedDists[1][0]}</b> (${sortedDists[1][1]})`;
          if (sortedDists[2]) reply += `<br>🥉 Teesre: <b>${sortedDists[2][0]}</b> (${sortedDists[2][1]})`;
          // ── Interactive Chart + Map Action ──
          if (sortedDists.length >= 2) {
            reply += generateInteractiveChart(
              Object.fromEntries(sortedDists.slice(0, 10)),
              'Top Districts by Warning Count',
              { defaultType: 'bar' }
            );
            reply += generateMapViewAction(filteredRecords, 'Top Districts');
          }
        } else {
          reply = `Mujhe data me aisi koi ${filterDesc}warning nahi mili.`;
        }
      } 
      else if (wantsLatest) {
        if (filteredRecords.length > 0) {
          // Assuming records are sorted descending by ID
          let latest = filteredRecords[0]; 
          const level = latest.severity_level || latest.warning_level;
          const color = level.toLowerCase().includes('red') ? '#e74c3c' : (level.toLowerCase().includes('orange') ? '#e67e22' : '#f1c40f');
          reply = `Sabse recent warning <b>${latest.district || latest.districts_en}</b> ke liye issue hui thi (<span style="color:${color};font-weight:bold;">${level}</span>), phenomenon: <i>${latest.phenomenon || latest.phenomena_en}</i>.`;
          reply += generateTable([latest], 1);
        } else {
          reply = "Is filter se related koi warning nahi mili.";
        }
      }
      else if (wantsBlocks) {
        // Block-Level Reporting Logic
        window._lastAssistantFiltered = filteredRecords;
        let blocksByDist = {};
        let totalBlocksCount = 0;
        filteredRecords.forEach(r => {
          const dt = (r.districts_en || r.district || 'BIHAR').toUpperCase();
          const raw = r.blocks_covered || '';
          if (raw && raw.trim()) {
            raw.split(/[,;\n]+/).map(b => b.trim()).filter(Boolean).forEach(b => {
              if (!blocksByDist[dt]) blocksByDist[dt] = new Set();
              blocksByDist[dt].add(b);
              totalBlocksCount++;
            });
          }
        });
        const distCount = Object.keys(blocksByDist).length;
        if (distCount > 0) {
          reply = `<b>🏘️ प्रभावित प्रखंडवार विवरण (Covered Blocks Summary):</b><br>`;
          reply += `Aapke filter ke mutabiq <b>${distCount}</b> jilon me kul <b>${totalBlocksCount}</b> blocks prabhavit (covered) hain:<br><br>`;
          Object.entries(blocksByDist).slice(0, 6).forEach(([d, bSet]) => {
            reply += `• <b>${d} (${bSet.size}):</b> ${Array.from(bSet).join(', ')}<br>`;
          });
          if (distCount > 6) reply += `<i>...aur ${distCount - 6} aur jile.</i><br>`;
          
          reply += `<button onclick="if(typeof calDayOpenAffectedTableModal==='function') calDayOpenAffectedTableModal(window._lastAssistantFiltered, 'Covered Blocks Query')" style="margin-top:10px; width:100%; padding:8px 12px; background:linear-gradient(135deg, #0284c7, #0369a1); color:white; border:none; border-radius:6px; font-weight:600; cursor:pointer; font-size:12px; display:flex; align-items:center; justify-content:center; gap:6px;">
            <i class="fas fa-table"></i> प्रभावित क्षेत्र (जिला एवं प्रखंडवार विवरण) तालिका देखें
          </button>`;
        } else {
          reply = `Aapke chune hue records (${filteredRecords.length}) me koi alag se block level details darj nahi hain, yeh district-level warnings hain.`;
          reply += generateTable(filteredRecords);
        }
      }
      else {
        // Standard Count / List Response
        window._lastAssistantFiltered = filteredRecords;
        if (filteredRecords.length > 0) {
          if (filterColor || filterDistricts.length > 0 || filterPhenomena.length > 0 || filterDate) {
            let filterDesc = [];
            if (filterDate) filterDesc.push(`<b>${filterDate}</b>`);
            if (filterDistricts.length > 0) filterDesc.push(`<b>${filterDistricts.join(', ')}</b>`);
            if (filterColor) filterDesc.push(`<span style="color:${filterColor};">${filterColor.toUpperCase()}</span>`);
            if (filterPhenomena.length > 0) filterDesc.push(`<b>${filterPhenomena.join(', ')}</b>`);
            
            // ── Context memory indicator ──
            const ctxNote = (window.aiContext.filterDistricts.length > 0 && filterDistricts.length > 0)
              ? `<br><i style="font-size:10px;color:#888;"><i class="fas fa-memory"></i> Context: <b>${window.aiContext.filterDistricts.join(', ')}</b> yaad hai.</i>`
              : '';

            reply = `Aapke filter (${filterDesc.join(' + ')}) ke anusaar mujhe total <b>${filteredRecords.length}</b> warnings mili hain.${ctxNote}`;
            reply += generateTable(filteredRecords);

            // ── Map Sync: auto-highlight if map functions available ──
            if (typeof window.applyFilters === 'function') {
              setTimeout(() => window.applyFilters && window.applyFilters(), 350);
            } else if (window.map && window.districtLayer && filterDistricts.length > 0) {
              let bounds = null;
              window.districtLayer.eachLayer(layer => {
                const dn = (layer.feature.properties.DISTRICT || layer.feature.properties.dtname || layer.feature.properties.Dist_Name || '').toLowerCase();
                if (filterDistricts.some(fd => dn.includes(fd.toLowerCase()))) {
                  layer.setStyle({ fillColor: '#f1c40f', fillOpacity: 0.7, color: '#e67e22', weight: 3 });
                  if (!bounds) bounds = layer.getBounds(); else bounds.extend(layer.getBounds());
                } else {
                  layer.setStyle({ fillOpacity: 0.1, weight: 1, color: '#aaa' });
                }
              });
              if (bounds) window.map.fitBounds(bounds);
            }

            if (wantsMapControl && typeof window.openKamalBiharWarningsPlayer === 'function') {
              setTimeout(() => window.openKamalBiharWarningsPlayer(filteredRecords, msg), 450);
            }

            // ── Interactive Chart: show time-series for date-filtered, bar for rest ──
            if (filterDate) {
              // Date-specific: show level distribution pie
              let colorCounts = { red: 0, orange: 0, yellow: 0 };
              filteredRecords.forEach(r => {
                const lv = (r.severity_level || r.warning_level || '').toLowerCase();
                if (lv.includes('red')) colorCounts.red++;
                else if (lv.includes('orange')) colorCounts.orange++;
                else if (lv.includes('yellow')) colorCounts.yellow++;
              });
              reply += generateInteractiveChart(
                { Red: colorCounts.red, Orange: colorCounts.orange, Yellow: colorCounts.yellow },
                `${filterDate} — Warning Distribution`,
                { defaultType: 'pie', colorPalette: ['#e74c3c','#e67e22','#f1c40f'] }
              );
            } else {
              // Non-date: district bar chart
              const dists = {};
              filteredRecords.forEach(r => {
                (r.district || r.districts_en || '').split(',').map(d=>d.trim().toUpperCase()).filter(Boolean).forEach(d => {
                  dists[d] = (dists[d] || 0) + 1;
                });
              });
              const topDists = Object.fromEntries(Object.entries(dists).sort((a,b)=>b[1]-a[1]).slice(0,10));
              if (Object.keys(topDists).length > 1) {
                reply += generateInteractiveChart(topDists, 'District-wise Warning Count', { defaultType: 'bar' });
              }
            }
            // Always show the Map/Table action row
            reply += generateMapViewAction(filteredRecords, filterDesc.join(' + '));

          } else {
            // General query like "total" or "summary"
            let colorCounts = { red: 0, orange: 0, yellow: 0 };
            filteredRecords.forEach(r => {
              let c = (r.severity_level || r.warning_level || '').toLowerCase();
              if (c.includes('red')) colorCounts.red++;
              else if (c.includes('orange')) colorCounts.orange++;
              else if (c.includes('yellow')) colorCounts.yellow++;
            });
            reply = `Total <b>${filteredRecords.length}</b> warnings hain: <span style="color:#e74c3c;font-weight:bold;">🔴 Red: ${colorCounts.red}</span> &nbsp; <span style="color:#e67e22;font-weight:bold;">🟠 Orange: ${colorCounts.orange}</span> &nbsp; <span style="color:#f39c12;font-weight:bold;">🟡 Yellow: ${colorCounts.yellow}</span>`;
            reply += generateInteractiveChart(
              { Red: colorCounts.red, Orange: colorCounts.orange, Yellow: colorCounts.yellow },
              'Overall Warning Distribution',
              { defaultType: 'pie', colorPalette: ['#e74c3c','#e67e22','#f1c40f'] }
            );
            reply += generateTrendLineChart(filteredRecords, 'Historical Trend');
            reply += generateMapViewAction(filteredRecords, 'All Warnings');
          }
        } else {
          reply = "Mujhe is criteria (shart) se matching koi warning nahi mili! Kripya kisi aur district, date ya color ke liye try karein.";
        }
      }
    }
    
    // Add prompt at the end for further conversation
    if (reply && !reply.includes("Namaste!") && !reply.includes("Abhi database se records load ho rahe hain")) {
      // ── FEATURE: "Did You Mean?" Suggestions ──
      if (didYouMeanDistricts && didYouMeanDistricts.length > 0) {
        reply += `<br><br><div style="font-size:12px; color:#555; background:#fff3cd; padding:8px; border-radius:8px; border:1px solid #ffeeba;">
          <i class="fas fa-question-circle" style="color:#856404;"></i> Kya aapka matlab inmein se kisi se tha?
          <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;">`;
        didYouMeanDistricts.forEach(d => {
          reply += `<button onclick="sendSuggestedQuestion('${d} ki warnings dikhao')" style="background:#fff; border:1px solid #ffdf7e; border-radius:12px; padding:4px 10px; font-size:11px; cursor:pointer; color:#856404; box-shadow:0 1px 2px rgba(0,0,0,0.05);">${d}</button>`;
        });
        reply += `</div></div>`;
      }

      reply += `<br><br><i style="color:#555; font-size:11px;"><i class="fas fa-memory"></i> Main context yaad rakhta hoon — follow-up sawaal poochh sakte hain!</i>`;
      
      // ── FEATURE: Smart Quick Actions (only show executable buttons) ──
      const _hasDayPlayerFn   = typeof window.openCalDayPlayer === 'function';
      const _hasBlocksTableFn = typeof window.calDayOpenAffectedTableModal === 'function';
      const _hasResetAllFn    = typeof window.resetAll === 'function';

      reply += `<div style="display:flex; gap:6px; margin-top:10px; flex-wrap:wrap;">`;

      // Trend toggle (always safe — it's a chat query)
      if (!wantsTrend) {
        reply += `<button onclick="sendSuggestedQuestion('Trend analysis dikhao')" style="background:linear-gradient(135deg,#e0f7fa,#b2ebf2); color:#00796b; border:1px solid #b2ebf2; padding:5px 10px; border-radius:12px; font-size:10px; cursor:pointer; font-weight:600;"><i class="fas fa-chart-line"></i> 📈 Trend</button>`;
      }

      // Day Player — only show if function exists AND we have a date context
      if (_hasDayPlayerFn && filterDate) {
        reply += `<button onclick="window.openCalDayPlayer('${filterDate}');" style="background:linear-gradient(135deg,#ede9fe,#ddd6fe); color:#6d28d9; border:1px solid #ddd6fe; padding:5px 10px; border-radius:12px; font-size:10px; cursor:pointer; font-weight:600;"><i class="fas fa-play-circle"></i> 🎬 Day Player</button>`;
      }

      // Blocks Table — only show if function exists
      if (_hasBlocksTableFn && filteredRecords.length > 0) {
        reply += `<button onclick="window.calDayOpenAffectedTableModal(window._lastAssistantFiltered||[], 'KAMAL Results');" style="background:linear-gradient(135deg,#e0f2fe,#bae6fd); color:#0369a1; border:1px solid #bae6fd; padding:5px 10px; border-radius:12px; font-size:10px; cursor:pointer; font-weight:600;"><i class="fas fa-map-pin"></i> 📋 Blocks Table</button>`;
      }

      // Reset All Table — only if function exists
      if (_hasResetAllFn) {
        reply += `<button onclick="window.resetAll(); const m=document.getElementById('aiChatbotMessages'); if(m){ m.innerHTML += '<div style=\\'background:#f1f5f9;color:#334155;padding:6px 10px;border-radius:8px;font-size:11px;margin-top:4px;\\'><i class=\\'fas fa-check-circle\\' style=\\'color:#22c55e;\\'></i> Table filters reset ho gaye!</div>'; m.scrollTop=m.scrollHeight; }" style="background:#f8fafc; color:#475569; border:1px solid #cbd5e1; padding:5px 10px; border-radius:12px; font-size:10px; cursor:pointer; font-weight:600;"><i class="fas fa-undo"></i> 🔄 Reset Table</button>`;
      }

      reply += `</div>`;
    }
    
    msgsDiv.innerHTML += `<div style="background:#e0e0e0; color:#333; padding:10px 14px; border-radius:14px 14px 14px 0; max-width:85%; align-self:flex-start; word-wrap:break-word;">${reply}</div>`;
    msgsDiv.scrollTop = msgsDiv.scrollHeight;
    
    speakBotMessage(reply);
    
  }, 700);
};

// ─── FULL TABLE MODAL LOGIC ───
window.showAiTableModal = function(recsJsonStr, kwsJsonStr) {
  let recs = [];
  let kws = [];
  try {
    recs = JSON.parse(recsJsonStr);
    if (kwsJsonStr) kws = JSON.parse(kwsJsonStr);
  } catch(e) {
    console.error("Failed to parse modal records");
    return;
  }
  
  // Highlight helper
  const highlight = (text) => {
    if (!text || kws.length === 0) return text;
    let res = String(text);
    kws.forEach(kw => {
      if (!kw) return;
      const regex = new RegExp(`(${kw})`, 'gi');
      res = res.replace(regex, '<mark style="background-color: #ffeaa7; padding: 0 4px; border-radius: 3px; font-weight:bold;">$1</mark>');
    });
    return res;
  };
  
  // Create modal container if it doesn't exist
  let modal = document.getElementById('aiFullTableModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'aiFullTableModal';
    modal.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
      background: rgba(0,0,0,0.6); backdrop-filter: blur(5px);
      z-index: 99999; display: flex; align-items: center; justify-content: center;
      opacity: 0; transition: opacity 0.3s ease;
    `;
    
    modal.innerHTML = `
      <div style="background: white; width: 90%; max-width: 900px; max-height: 85vh; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.3); display: flex; flex-direction: column; overflow: hidden; transform: scale(0.9); transition: transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);">
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 15px 20px; display: flex; justify-content: space-between; align-items: center; color: white;">
          <div style="display:flex; flex-direction:column; gap:4px;">
            <span style="font-size:15px; font-weight:500; opacity:0.95;"><i class="fas fa-info-circle"></i> KAMAL (Knowledge Assistant for Meteorological Analysis & Logs)</span>
            <h3 style="margin:0; font-size:18px;"><i class="fas fa-table" style="margin-right:8px;"></i> Assistant Full Results <span id="aiModalCount" style="background:rgba(255,255,255,0.2); padding:2px 8px; border-radius:20px; font-size:12px; margin-left:10px;"></span></h3>
          </div>
          <button onclick="document.getElementById('aiFullTableModal').style.opacity='0'; document.getElementById('aiFullTableModal').children[0].style.transform='scale(0.9)'; setTimeout(()=>document.getElementById('aiFullTableModal').style.display='none', 300);" style="background: none; border: none; color: white; font-size: 24px; cursor: pointer;">&times;</button>
        </div>
        <!-- Body -->
        <div id="aiFullTableContainer" style="padding: 0; overflow-y: auto; flex: 1; background:#f8f9fa;">
          <!-- Table goes here -->
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }
  
  // Generate large detailed table
  let html = `<table style="width: 100%; border-collapse: collapse; text-align: left; font-size:14px;">
    <thead style="background: #eef2f7; position: sticky; top: 0; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
      <tr>
        <th style="padding: 12px 15px; border-bottom: 2px solid #ddd; color:#444;">S.No</th>
        <th style="padding: 12px 15px; border-bottom: 2px solid #ddd; color:#444;">Issue Time</th>
        <th style="padding: 12px 15px; border-bottom: 2px solid #ddd; color:#444;">District(s)</th>
        <th style="padding: 12px 15px; border-bottom: 2px solid #ddd; color:#444;">Phenomenon & Wind Speed</th>
        <th style="padding: 12px 15px; border-bottom: 2px solid #ddd; color:#444;">Level</th>
      </tr>
    </thead>
    <tbody>`;
    
  recs.forEach((r, idx) => {
    const bg = idx % 2 === 0 ? '#fff' : '#f9f9f9';
    const sn = r.id;
    const time = r.issue_time || '';
    const dist = r.district || r.districts_en || '';
    const phenom = r.phenomenon || r.phenomena_en || '';
    const windSpeed = r.wind_speed ? ` <span style="font-size:12px; color:#888;">(${r.wind_speed})</span>` : '';
    const level = r.severity_level || r.warning_level || '';
    const color = level.toLowerCase().includes('red') ? '#e74c3c' : (level.toLowerCase().includes('orange') ? '#e67e22' : (level.toLowerCase().includes('yellow') ? '#f1c40f' : '#2ecc71'));
    const tcolor = level.toLowerCase().includes('yellow') ? '#333' : '#fff';
    
    html += `<tr style="background: ${bg}; border-bottom: 1px solid #eee; transition: background 0.2s;" onmouseover="this.style.background='#f0f4ff'" onmouseout="this.style.background='${bg}'">
      <td style="padding: 12px 15px; font-weight:bold;">${highlight(sn)}</td>
      <td style="padding: 12px 15px; color:#555;">${highlight(time)}</td>
      <td style="padding: 12px 15px; font-weight:500;">${highlight(dist)}</td>
      <td style="padding: 12px 15px; color:#666;">${highlight(phenom)}${windSpeed}</td>
      <td style="padding: 12px 15px;"><span style="background:${color}; color:${tcolor}; padding:4px 10px; border-radius:20px; font-size:12px; font-weight:bold; display:inline-block; text-align:center; min-width:60px;">${level.toUpperCase()}</span></td>
    </tr>`;
  });
  html += `</tbody></table>`;
  
  document.getElementById('aiFullTableContainer').innerHTML = html;
  document.getElementById('aiModalCount').innerText = `${recs.length} Records`;
  
  // Show Modal
  modal.style.display = 'flex';
  // Small delay to trigger CSS transition
  setTimeout(() => {
    modal.style.opacity = '1';
    modal.children[0].style.transform = 'scale(1)';
  }, 10);
};

// ── FEATURE 5: DRAG & DROP IMAGE RECOGNITION (OCR) ──
window.addEventListener('DOMContentLoaded', () => {
    const msgsDiv = document.getElementById('aiChatbotMessages');
    const win = document.getElementById('aiChatbotWindow');
    if (!msgsDiv || !win) return;

    // Attach to the entire chat window to make dropping easier
    win.addEventListener('dragover', (e) => {
        e.preventDefault();
        msgsDiv.style.border = '2px dashed #667eea';
    });

    win.addEventListener('dragleave', (e) => {
        e.preventDefault();
        msgsDiv.style.border = 'none';
    });

    win.addEventListener('drop', (e) => {
        e.preventDefault();
        msgsDiv.style.border = 'none';
        
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            const file = e.dataTransfer.files[0];
            if (file.type.startsWith('image/')) {
                // Show analyzing message
                msgsDiv.innerHTML += `<div style="background:#e0e0e0;color:#555;padding:10px 14px;border-radius:14px;max-width:85%;align-self:flex-start;font-size:12px;margin-top:5px;"><i class="fas fa-spinner fa-spin"></i> Image OCR dwara process ho rahi hai (Please wait)...</div>`;
                msgsDiv.scrollTop = msgsDiv.scrollHeight;

                // Load Tesseract dynamically if not loaded
                if (!window.Tesseract) {
                    const script = document.createElement('script');
                    script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@4/dist/tesseract.min.js';
                    script.onload = () => processImage(file);
                    document.head.appendChild(script);
                } else {
                    processImage(file);
                }
            }
        }
    });

    function processImage(file) {
        const msgsDiv = document.getElementById('aiChatbotMessages');
        window.Tesseract.recognize(
            file,
            'eng',
            { logger: m => console.log(m) }
        ).then(({ data: { text } }) => {
            const cleanText = text.toLowerCase();
            let detectedDistricts = kamalKnownDistricts.filter(d => cleanText.includes(d.toLowerCase()));
            let detectedLevels = ['red', 'orange', 'yellow'].filter(l => cleanText.includes(l));
            
            let reply = `<b>Image Analysis Complete:</b><br>`;
            if (detectedDistricts.length > 0 || detectedLevels.length > 0) {
                if (detectedDistricts.length > 0) reply += `Found Districts: <b>${detectedDistricts.join(', ')}</b><br>`;
                if (detectedLevels.length > 0) reply += `Found Colors: <b>${detectedLevels.join(', ')}</b><br>`;
                
                let query = "";
                if (detectedDistricts.length > 0) query += `${detectedDistricts[0]} `;
                if (detectedLevels.length > 0) query += `${detectedLevels[0]} warnings`;
                else query += `warnings`;
                
                reply += `<br><i>Auto-searching for: "${query.trim()}"...</i>`;
                setTimeout(() => window.sendSuggestedQuestion(query.trim()), 1500);
            } else {
                reply += `Image me koi specific district ya warning color (Red/Orange/Yellow) detect nahi hua. (Extracted text length: ${text.length})`;
            }
            msgsDiv.innerHTML += `<div style="background:#667eea; color:#fff; padding:10px 14px; border-radius:14px; max-width:85%; align-self:flex-start; font-size:12px; margin-top:5px;">${reply}</div>`;
            msgsDiv.scrollTop = msgsDiv.scrollHeight;
        }).catch(err => {
            msgsDiv.innerHTML += `<div style="background:#e74c3c; color:#fff; padding:10px 14px; border-radius:14px; max-width:85%; align-self:flex-start; font-size:12px; margin-top:5px;">Image OCR Failed: ${err}</div>`;
        });
    }
});

// ── FEATURE: IMAGE OCR TO DATABASE ──
window.triggerImageUploadForDB = function() {
    const input = document.getElementById('aiDbImageInput');
    if (input) input.click();
};

window.handleDbImageUpload = function(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const msgsDiv = document.getElementById('aiChatbotMessages');
    msgsDiv.innerHTML += `<div style="background:#e0e0e0;color:#555;padding:10px 14px;border-radius:14px;max-width:85%;align-self:flex-start;font-size:12px;margin-top:5px;"><i class="fas fa-spinner fa-spin"></i> Image process ho rahi hai... Data extract kiya jaa raha hai.</div>`;
    msgsDiv.scrollTop = msgsDiv.scrollHeight;

    if (!window.Tesseract) {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@4/dist/tesseract.min.js';
        script.onload = () => processImageForDB(file);
        document.head.appendChild(script);
    } else {
        processImageForDB(file);
    }
};

function processImageForDB(file) {
    const msgsDiv = document.getElementById('aiChatbotMessages');
    window.Tesseract.recognize(
        file,
        'eng+hin',
        { logger: m => {} }
    ).then(({ data: { text } }) => {
        let parsed = extractAdvancedDataFromText(text);
        
        if (!parsed.issueDate || !parsed.districtsText || parsed.districtsText === "Could not auto-detect districts.") {
             msgsDiv.innerHTML += `<div style="background:#e74c3c; color:#fff; padding:10px 14px; border-radius:14px; max-width:85%; align-self:flex-start; font-size:12px; margin-top:5px;">Sorry, is image me clear warning data (Date ya Districts) nahi mila.</div>`;
             msgsDiv.scrollTop = msgsDiv.scrollHeight;
             return;
        }

        // Store temporarily for saving
        window.aiPendingSaveData = parsed;
        
        let reply = `<b>Image Analysis Success!</b> Mujhe yeh details mili hain:<br><br>
        <b>Date:</b> ${parsed.issueDate}<br>
        <b>Time:</b> ${parsed.issueTime} (Valid till ${parsed.validTime})<br>
        <b>Level:</b> ${parsed.warningLevel}<br>
        <b>Districts:</b> ${parsed.districtsText}<br>
        <b>Phenomena:</b> ${parsed.phenomenaText}<br><br>
        <i>Kya aap in details ko Database me save karna chahte hain?</i><br>
        <div style="display:flex; gap:8px; margin-top:8px;">
            <button onclick="window.confirmSaveToDB()" style="background:#27ae60; color:white; border:none; padding:6px 12px; border-radius:6px; cursor:pointer;"><i class="fas fa-check"></i> Haan, Save Karein</button>
            <button onclick="window.cancelSaveToDB()" style="background:#c0392b; color:white; border:none; padding:6px 12px; border-radius:6px; cursor:pointer;"><i class="fas fa-times"></i> Nahi</button>
        </div>`;
        
        msgsDiv.innerHTML += `<div style="background:#f1f5f9; color:#333; padding:10px 14px; border-radius:14px; border: 1px solid #cbd5e1; max-width:85%; align-self:flex-start; font-size:12px; margin-top:5px;">${reply}</div>`;
        msgsDiv.scrollTop = msgsDiv.scrollHeight;
        
        speakBotMessage("Mujhe image se warning details mil gayi hain. Kya aap inhe save karna chahte hain?");
    }).catch(err => {
        msgsDiv.innerHTML += `<div style="background:#e74c3c; color:#fff; padding:10px; border-radius:14px;">Error: ${err}</div>`;
    });
}

function extractAdvancedDataFromText(text) {
    let data = {
        issueDate: '', issueTime: '', validTime: '',
        warningLevel: 'Yellow', districtsText: '', phenomenaText: ''
    };

    // 1. Date Extraction
    const dateMatch = text.match(/([a-zA-Z]{3})\s+(\d{1,2}),\s*(\d{4})/);
    if (dateMatch) {
        const monthMap = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
        data.issueDate = `${dateMatch[3]}-${monthMap[dateMatch[1].toLowerCase()] || '01'}-${dateMatch[2].padStart(2, '0')}`;
    } else {
        const d2 = text.match(/(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})|(\d{4}-\d{2}-\d{2})/);
        if (d2) data.issueDate = d2[0].replace(/\//g, '-');
        else data.issueDate = new Date().toISOString().split('T')[0]; // fallback
    }

    // 2. Time Extraction
    const timeMatches = [...text.matchAll(/(\d{1,2}[:.]\d{2})\s*(AM|PM|am|pm)?/g)];
    if (timeMatches.length > 0) {
        let [h, m] = timeMatches[0][1].replace('.', ':').split(':');
        h = parseInt(h);
        let p = (timeMatches[0][2] || '').toUpperCase();
        if (p === 'PM' && h < 12) h += 12;
        if (p === 'AM' && h === 12) h = 0;
        data.issueTime = `${h.toString().padStart(2, '0')}:${m}`;
        data.validTime = `${((h + 3) % 24).toString().padStart(2, '0')}:${m}`;
    } else {
        data.issueTime = "12:00";
        data.validTime = "15:00";
    }

    // 3. Warning Level
    const lower = text.toLowerCase();
    if (lower.includes('red') || lower.includes('lal')) data.warningLevel = 'Red';
    else if (lower.includes('orange') || lower.includes('narangi')) data.warningLevel = 'Orange';

    // 4. Districts
    let detected = window.kamalKnownDistricts.filter(d => lower.includes(d.toLowerCase()));
    data.districtsText = detected.length > 0 ? detected.join(", ") : "Could not auto-detect districts.";

    // 5. Phenomena
    let phenoms = [];
    if (lower.includes('thunderstorm') || lower.includes('मेघ')) phenoms.push('Thunderstorm');
    if (lower.includes('lightning') || lower.includes('वज्रपात')) phenoms.push('Lightning');
    if (lower.includes('hail') || lower.includes('ओला')) phenoms.push('Hailstorm');
    if (lower.includes('heavy rain')) phenoms.push('Heavy Rainfall');
    else if (lower.includes('rain') || lower.includes('वर्षा')) phenoms.push('Rain');
    if (lower.includes('wind') || lower.includes('हवा')) phenoms.push('Gusty Wind');
    
    data.phenomenaText = phenoms.length > 0 ? phenoms.join(", ") : "Rain";

    return data;
}

window.cancelSaveToDB = function() {
    window.aiPendingSaveData = null;
    const msgsDiv = document.getElementById('aiChatbotMessages');
    msgsDiv.innerHTML += `<div style="background:#e0e0e0; color:#333; padding:10px 14px; border-radius:14px; max-width:85%; align-self:flex-start; font-size:12px; margin-top:5px;">Operation cancelled. Data save nahi kiya gaya.</div>`;
    msgsDiv.scrollTop = msgsDiv.scrollHeight;
};

window.confirmSaveToDB = function() {
    const data = window.aiPendingSaveData;
    if (!data) return;
    
    const msgsDiv = document.getElementById('aiChatbotMessages');
    msgsDiv.innerHTML += `<div style="background:#e0e0e0; color:#333; padding:10px 14px; border-radius:14px; max-width:85%; align-self:flex-start; font-size:12px; margin-top:5px;"><i class="fas fa-spinner fa-spin"></i> Database me save kiya jaa raha hai...</div>`;
    msgsDiv.scrollTop = msgsDiv.scrollHeight;

    const payload = {
        issue_time: `${data.issueDate} ${data.issueTime}:00`,
        valid_time: `${data.issueDate} ${data.validTime}:00`,
        severity_level: data.warningLevel,
        warning_level: data.warningLevel,
        districts_en: data.districtsText,
        districts_hi: data.districtsText, // Assuming same or translated
        phenomena_en: data.phenomenaText,
        phenomena_hi: data.phenomenaText,
        warning_text_en: `Image Recovered: ${data.phenomenaText} over ${data.districtsText}`,
        warning_text_hi: `Image Recovered: ${data.phenomenaText} over ${data.districtsText}`,
        blocks_covered: "[]",
        polygon_geojson: "{}"
    };

    fetch("api/save_warning.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
    })
    .then(r => {
        if (!r.ok) throw new Error("Network or Auth Error");
        return r.json();
    })
    .then(res => {
        if (res.id || res.message === "Warning saved successfully.") {
            msgsDiv.innerHTML += `<div style="background:#2ecc71; color:#fff; padding:10px 14px; border-radius:14px; max-width:85%; align-self:flex-start; font-size:12px; margin-top:5px;"><i class="fas fa-check-circle"></i> <b>Success!</b> Warning Database me save ho gayi hai. ID: ${res.id || 'N/A'}</div>`;
            speakBotMessage("Warning successfully database me save ho gayi hai.");
            if (typeof loadQuickStats === 'function') loadQuickStats(); // update UI if possible
        } else {
            throw new Error(res.error || "Unknown Error");
        }
    })
    .catch(err => {
        msgsDiv.innerHTML += `<div style="background:#e74c3c; color:#fff; padding:10px 14px; border-radius:14px; max-width:85%; align-self:flex-start; font-size:12px; margin-top:5px;"><i class="fas fa-exclamation-triangle"></i> <b>Save Failed:</b> ${err.message}. (Note: Live Server me PHP endpoints kaam nahi karte)</div>`;
    });
    
    window.aiPendingSaveData = null;
};

// ─── GLOBAL KAMAL UI INJECTION & PERSISTENCE ───
window.injectKAMALUI = function() {
    const existingWindow = document.getElementById('aiChatbotWindow');
    if (existingWindow && !document.getElementById('kamalWizardFabBtn')) {
        const oldBtn = document.getElementById('aiChatbotBtn');
        if (oldBtn) oldBtn.remove();
        existingWindow.remove();
    } else if (document.getElementById('aiChatbotBtn')) {
        return; // Already injected
    }
    
    let html = `    <!-- ─── AI CHATBOT FAB (HTML) ─── -->
    <div
      id="aiChatbotBtn"
      onclick="toggleChatbot()"
      title="Ask AI Kamal"
      style="
        position: fixed;
        bottom: 30px;
        right: 30px;
        width: 60px;
        height: 60px;
        background: linear-gradient(135deg, #667eea, #764ba2);
        color: #fff;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 24px;
        cursor: pointer;
        box-shadow: 0 4px 20px rgba(102, 126, 234, 0.4);
        z-index: 99999 !important;
        transition: transform 0.3s;
      "
    >
      <i class="fas fa-robot"></i>
    </div>
    <div
      id="aiChatbotWindow"
      style="
        display: none;
        position: fixed;
        top: 0;
        right: 0;
        width: 360px;
        height: 100vh;
        background: rgba(255, 255, 255, 0.95);
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        border-left: 1px solid rgba(255, 255, 255, 0.4);
        box-shadow: -10px 0 35px rgba(0, 0, 0, 0.15);
        z-index: 9998;
        flex-direction: column;
        overflow: hidden;
        transform: translateX(100%);
        transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      "
    >
      <div
        style="
          background: linear-gradient(135deg, rgba(102, 126, 234, 0.9), rgba(118, 75, 162, 0.9));
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          color: #fff;
          padding: 15px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-weight: 700;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        "
      >
        <span style="display: flex; align-items: center; gap: 8px;">
          <i class="fas fa-robot" style="animation: pulse 2s infinite;"></i> KAMAL
          <i class="fas fa-info-circle" style="font-size: 14px; cursor: help; color: #e2e8f0; margin-left: 2px;" title="KAMAL&#10;Knowledge Assistant for Meteorological Analysis & Logs"></i>
        </span>
        <div style="display: flex; gap: 8px; align-items: center">
          <button onclick="window.openKAMALQueryWizard()" title="Open Guided Smart Query Builder (District, Color, Phenomena Filter)" style="background:linear-gradient(135deg, #f59e0b, #d97706); color:#fff; border:none; padding:4px 10px; border-radius:16px; font-size:11px; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:4px; box-shadow:0 2px 6px rgba(217, 119, 6, 0.4); transition:transform 0.2s;" onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">🎯 Query Builder</button>
          <i class="fas fa-broom" onclick="window.clearKamalChat()" style="cursor:pointer; opacity:0.85; font-size:14px; transition: transform 0.2s, opacity 0.2s;" onmouseover="this.style.opacity='1'; this.style.transform='scale(1.2)';" onmouseout="this.style.opacity='0.85'; this.style.transform='scale(1)';" title="Clear Entire Chat (Poora Chat Saaf Karein)"></i>
          <i
            id="chatResizeBtn"
            class="fas fa-expand-alt"
            onclick="window.cycleChatSize()"
            style="cursor:pointer; opacity:0.8; font-size:14px; transition: opacity 0.2s;"
            onmouseover="this.style.opacity='1'"
            onmouseout="this.style.opacity='0.8'"
            title="Resize Chat (S / M / L)"
          ></i>
          <i
            class="fas fa-volume-up"
            id="botAudioToggle"
            onclick="toggleBotAudio()"
            style="cursor: pointer; opacity: 0.5; transition: opacity 0.2s;"
            title="Toggle AI Voice Output"
          ></i>
          <i
            class="fas fa-times"
            onclick="toggleChatbot()"
            style="cursor: pointer; opacity: 0.8; transition: opacity 0.2s;"
            onmouseover="this.style.opacity='1'"
            onmouseout="this.style.opacity='0.8'"
            title="Close"
          ></i>
        </div>
      </div>
      <!-- Search Mode Toggle for AI Assistant -->
      <div style="display:flex; justify-content:center; gap:15px; font-size:11px; background: rgba(248, 249, 250, 0.7); backdrop-filter: blur(5px); padding:8px; border-bottom:1px solid rgba(0, 0, 0, 0.05); color:#555;">
         <strong style="color:var(--accent);">Search Mode:</strong>
         <label style="display:flex; align-items:center; gap:4px; cursor:pointer;" title="Match all keywords in a single record">
           <input type="radio" name="aiSearchMode" value="AND"> Match All (AND)
         </label>
         <label style="display:flex; align-items:center; gap:4px; cursor:pointer;" title="Match any keyword in the record">
           <input type="radio" name="aiSearchMode" value="OR" checked> Match Any (OR)
         </label>
      </div>
      <div
        id="aiChatbotMessages"
        style="
          flex: 1;
          padding: 15px;
          overflow-y: auto;
          background: rgba(244, 247, 246, 0.5);
          display: flex;
          flex-direction: column;
          gap: 12px;
          font-size: 13px;
        "
      >
        <div
          style="
            background: rgba(255, 255, 255, 0.9);
            color: #2d3748;
            padding: 14px;
            border-radius: 16px 16px 16px 4px;
            max-width: 85%;
            align-self: flex-start;
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
            border: 1px solid rgba(0, 0, 0, 0.03);
            line-height: 1.45;
          "
        >
          <!-- Full Name Header -->
          <div style="font-size: 11px; color: #718096; border-bottom: 1px dashed #e2e8f0; padding-bottom: 6px; margin-bottom: 8px; font-weight: 500;">
            <b>K</b>nowledge <b>A</b>ssistant for <b>M</b>eteorological <b>A</b>nalysis &amp; <b>L</b>ogs
          </div>
          Namaste! Main "Kamal" hoon. Weather warnings se jude kisi bhi sawal ke liye mujhse poochhiye. Main aapki madad ke liye yahan hoon.<br>

          <!-- ─── PROMINENT SHOWCASE: 1. GUIDED SMART QUERY BUILDER ─── -->
          <div
            onclick="window.openKAMALQueryWizard()"
            style="
              margin-top: 10px;
              margin-bottom: 12px;
              background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #db2777 100%);
              color: #ffffff;
              padding: 13px 15px;
              border-radius: 14px;
              cursor: pointer;
              box-shadow: 0 6px 18px rgba(99, 102, 241, 0.3);
              transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
              border: 1px solid rgba(255, 255, 255, 0.25);
            "
            onmouseover="this.style.transform='translateY(-2px) scale(1.01)'; this.style.boxShadow='0 10px 24px rgba(99, 102, 241, 0.4)';"
            onmouseout="this.style.transform='none'; this.style.boxShadow='0 6px 18px rgba(99, 102, 241, 0.3)';"
          >
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
              <div style="font-size: 13.5px; font-weight: 800; display:flex; align-items:center; gap: 6px;">
                <span>🎯</span> 1. Guided Smart Query Builder
              </div>
              <span style="font-size: 9.5px; background: rgba(255,255,255,0.25); padding: 2px 7px; border-radius: 10px; font-weight: 700; text-transform: uppercase;">
                3-Step Wizard
              </span>
            </div>
            <div style="font-size: 11px; opacity: 0.95; line-height: 1.35; margin-bottom: 8px;">
              Step-by-step custom query banayein aur Bihar weather warnings filter karein:
            </div>
            <div style="display: flex; flex-direction: column; gap: 4px; font-size: 10.5px;">
              <div style="display:flex; align-items:center; gap:6px; background:rgba(255,255,255,0.18); padding:3px 7px; border-radius:6px;">
                <span>📍</span> <b>Step 1 — District Selection</b> (Map &amp; Chips)
              </div>
              <div style="display:flex; align-items:center; gap:6px; background:rgba(255,255,255,0.18); padding:3px 7px; border-radius:6px;">
                <span>🎨</span> <b>Step 2 — Warning Color</b> (Red, Orange, Yellow)
              </div>
              <div style="display:flex; align-items:center; gap:6px; background:rgba(255,255,255,0.18); padding:3px 7px; border-radius:6px;">
                <span>🌦️</span> <b>Step 3 — Weather Phenomena</b> (Rain, Thunderstorm...)
              </div>
            </div>
            <div style="margin-top: 9px; display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(255,255,255,0.2); padding-top: 7px;">
              <span style="font-size: 10.5px; opacity: 0.9;">⏭️ <i>Skip &amp; Flexible Search supported</i></span>
              <span style="background: #ffffff; color: #4338ca; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 14px; display: flex; align-items: center; gap: 4px; box-shadow: 0 2px 6px rgba(0,0,0,0.12);">
                Launch Wizard 🚀
              </span>
            </div>
          </div>
          <span style="font-weight: 700; color: #4a5568; display: block; margin-bottom: 6px;"><i class="fas fa-hand-pointer"></i> Try asking (Kisi bhi sawal par click karke poochein):</span>
          <style>
            @keyframes slideInUpFlash {
              0% { opacity: 0; transform: translateY(15px); }
              100% { opacity: 1; transform: translateY(0); }
            }
            .kamal-suggest-btn {
              margin-top:8px; padding:10px 14px; 
              background:linear-gradient(135deg, #ffffff 0%, #f8fafc 100%); 
              border:1px solid #e2e8f0; border-radius:12px; 
              cursor:pointer; width:100%; text-align:left; 
              font-size:13px; color: #334155; font-weight: 500; 
              transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); 
              box-shadow: 0 2px 4px rgba(0,0,0,0.02);
              animation: slideInUpFlash 0.5s ease backwards;
            }
            .kamal-suggest-btn:hover {
              border-color:#667eea; 
              transform: translateY(-4px) scale(1.02);
              box-shadow: 0 10px 20px rgba(102, 126, 234, 0.15);
              background: linear-gradient(135deg, #ffffff 0%, #eff6ff 100%);
              color: #4338ca;
            }
            .kamal-suggest-btn:active {
              transform: translateY(0) scale(0.98);
            }
            .k-btn-1 { animation-delay: 0.1s; }
            .k-btn-2 { animation-delay: 0.2s; }
            .k-btn-3 { animation-delay: 0.3s; }
            .k-btn-4 { animation-delay: 0.4s; }
          </style>
          <button class="kamal-suggest-btn" onclick="window.openKAMALQueryWizard()" style="background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); border-color: #f59e0b; color: #92400e; font-weight: 700;"><i class="fas fa-magic"></i> 🎯 1. Guided Smart Query Builder (Wizard)</button>
          <button class="kamal-suggest-btn k-btn-1" onclick="window.sendSuggestedQuestion('Sabse zyada warnings kahan hain?')">📊 Sabse zyada warnings kahan hain?</button>
          <button class="kamal-suggest-btn k-btn-2" onclick="window.sendSuggestedQuestion('Patna me kitni warnings hain?')">📍 Patna me kitni warnings hain?</button>
          <button class="kamal-suggest-btn k-btn-3" onclick="window.sendSuggestedQuestion('Kahan kahan hailstorm aur red warning hai?')">🌪️ Kahan kahan hailstorm aur red warning hai?</button>
          <button class="kamal-suggest-btn k-btn-4" onclick="window.sendSuggestedQuestion('Aaj ki orange warnings dikhao')">🟠 Aaj ki orange warnings dikhao</button>
          <button class="kamal-suggest-btn k-btn-5" onclick="window.triggerImageUploadForDB()" style="background: linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%); border-color: #818cf8; color: #3730a3;"><i class="fas fa-camera-retro"></i> Image Upload & Save to DB</button>
          <input type="file" id="aiDbImageInput" accept="image/*" style="display: none;" onchange="window.handleDbImageUpload(event)">
        </div>
      </div>
      <div
        style="
          padding: 10px;
          border-top: 1px solid #eee;
          display: flex;
          gap: 8px;
          background: #fff;
          align-items: center;
        "
      >
        <button
          id="chatbotMicBtn"
          onclick="startChatbotVoice()"
          style="
            background: #e74c3c;
            color: #fff;
            border: none;
            border-radius: 50%;
            width: 36px;
            height: 36px;
            cursor: pointer;
            flex-shrink: 0;
          "
          title="Speak (Hindi/English)"
        >
          <i class="fas fa-microphone"></i>
        </button>
        <input
          type="text"
          id="aiChatbotInput"
          list="aiSearchSuggestions"
          placeholder="Poochiye... (Patna, Orange, Hailstorm...)"
          style="
            flex: 1;
            padding: 8px 12px;
            border: 1px solid #ccc;
            border-radius: 20px;
            font-size: 13px;
            outline: none;
            color: #333;
            min-width: 0;
          "
          onkeypress="if (event.key === 'Enter') sendChatMessage();"
          oninput="window.kamalSmartSuggest && window.kamalSmartSuggest(this.value)"
        />
        <button
          onclick="window.openKAMALQueryWizard()"
          id="kamalWizardFabBtn"
          title="Guided Smart Query Builder (District, Color, Phenomena Filter)"
          style="
            background: linear-gradient(135deg, #f59e0b, #d97706);
            color: #fff;
            border: none;
            border-radius: 20px; padding: 0 10px; min-width: 65px;
            gap: 4px;
            height: 36px;
            cursor: pointer;
            flex-shrink: 0;
            font-size: 16px;
            display: flex;
            align-items: center;
            justify-content: center;
          "
        >
          🎯 <span style="font-size:11px;font-weight:700;">Filter</span>
        </button>
        <button
          onclick="sendChatMessage()"
          style="
            background: #667eea;
            color: #fff;
            border: none;
            border-radius: 50%;
            width: 36px;
            height: 36px;
            cursor: pointer;
            flex-shrink: 0;
          "
          title="Send Message"
        >
          <i class="fas fa-paper-plane"></i>
        </button>
      </div>
      <!-- Smart Suggest Bar (shows when typing) -->
      <div id="kamalSmartSuggestBar" style="display:none; padding:6px 10px; background:#f8fafc; border-top:1px solid #e2e8f0; flex-wrap:wrap; gap:5px;">
      </div>
    </div>`;
    
    // Add iframe Modal html
    html += `
    <!-- ─── KAMAL IFRAME MODAL ─── -->
    <div id="kamalIframeModal" style="display:none; position:fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(0,0,0,0.8); backdrop-filter:blur(5px); z-index:10000; justify-content:center; align-items:center;">
        <div style="width:95vw; max-width:1200px; height:90vh; background:#fff; border-radius:12px; overflow:hidden; display:flex; flex-direction:column; box-shadow:0 20px 50px rgba(0,0,0,0.5);">
            <div style="background:linear-gradient(135deg, #1e293b, #0f172a); color:white; padding:15px 20px; display:flex; justify-content:space-between; align-items:center;">
                <h3 id="kamalIframeTitle" style="margin:0; font-size:18px;"><i class="fas fa-layer-group"></i> KAMAL Viewer</h3>
                <button onclick="window.closeKamalIframe()" style="background:rgba(255,255,255,0.1); border:none; color:white; width:30px; height:30px; border-radius:50%; cursor:pointer; font-size:16px;">&times;</button>
            </div>
            <iframe id="kamalIframe" src="" style="flex:1; border:none; width:100%;"></iframe>
        </div>
    </div>`;

    // Update buttons for IFrame popup
    html = html.replace(
        'onclick="window.triggerImageUploadForDB()"',
        'onclick="window.openKamalIframe(\'image_recovery.html\', \'Image OCR Recovery\')"'
    );
    html = html.replace(
        '<input type="file" id="aiDbImageInput"',
        '<button class="kamal-suggest-btn k-btn-6" onclick="window.openKamalIframe(\'warning_records.html\', \'Warning Records Database\')" style="background: linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%); border-color: #4ade80; color: #166534;"><i class="fas fa-database"></i> View All Records</button>\n          <input type="file" id="aiDbImageInput"'
    );

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);
    
    // Restore Chat History
    const msgsDiv = document.getElementById('aiChatbotMessages');
    const savedHistory = sessionStorage.getItem('kamalChatHistory');
    if (savedHistory && msgsDiv) {
        msgsDiv.innerHTML = savedHistory;
        msgsDiv.scrollTop = msgsDiv.scrollHeight;
    }

};


// Iframe Pop-up Logic
window.openKamalIframe = function(url, title) {
    const titleEl = document.getElementById('kamalIframeTitle');
    if (titleEl) titleEl.innerHTML = '<i class="fas fa-layer-group"></i> ' + title;
    
    const iframe = document.getElementById('kamalIframe');
    if (iframe) iframe.src = url;
    
    const modal = document.getElementById('kamalIframeModal');
    if (modal) modal.style.display = 'flex';
};

window.closeKamalIframe = function() {
    const modal = document.getElementById('kamalIframeModal');
    if (modal) modal.style.display = 'none';
    
    const iframe = document.getElementById('kamalIframe');
    if (iframe) iframe.src = '';
};

// ─── KAMAL MAP VIEW — "Map बना दो" Handler ───
// Opens a full-screen modal Leaflet map with warning districts highlighted,
// a split-view list panel, and optional Day Player
window.openKAMALMapView = function(recs) {
  if (!recs || recs.length === 0) {
    alert('Koi records nahi hain map ke liye.');
    return;
  }

  // Remove existing modal if any
  const existId = 'kamalMapViewModal';
  const existing = document.getElementById(existId);
  if (existing) existing.remove();

  // Build district → {count, levels} map
  const distMap = {};
  recs.forEach(r => {
    const dists = (r.district || r.districts_en || '').split(',').map(d => d.trim().toUpperCase()).filter(Boolean);
    const lv = (r.severity_level || r.warning_level || '').toLowerCase();
    dists.forEach(d => {
      if (!distMap[d]) distMap[d] = { count: 0, red: 0, orange: 0, yellow: 0 };
      distMap[d].count++;
      if (lv.includes('red'))    distMap[d].red++;
      else if (lv.includes('orange')) distMap[d].orange++;
      else if (lv.includes('yellow')) distMap[d].yellow++;
    });
  });

  const sortedDists = Object.entries(distMap).sort((a,b) => b[1].count - a[1].count);
  const hasDayPlayer = typeof window.openCalDayPlayer === 'function';
  const ctxDate = window.aiContext && window.aiContext.filterDate;

  // Build sidebar list HTML
  let listHtml = sortedDists.map(([d, info]) => {
    const topColor = info.red > 0 ? '#dc2626' : info.orange > 0 ? '#ea580c' : '#ca8a04';
    const topIcon  = info.red > 0 ? '🔴' : info.orange > 0 ? '🟠' : '🟡';
    return `<div style="display:flex;align-items:center;gap:8px;padding:7px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;transition:background 0.15s;"
              onmouseover="this.style.background='#f8faff'" onmouseout="this.style.background=''"
              onclick="window._kamalMapFlyTo && window._kamalMapFlyTo('${d}')">
      <span style="font-size:14px;">${topIcon}</span>
      <div style="flex:1;">
        <div style="font-weight:700;font-size:12px;color:#1e293b;">${d}</div>
        <div style="font-size:10px;color:#64748b;">${info.count} warning${info.count>1?'s':''} — <span style="color:#dc2626;">🔴${info.red}</span> <span style="color:#ea580c;">🟠${info.orange}</span> <span style="color:#ca8a04;">🟡${info.yellow}</span></div>
      </div>
    </div>`;
  }).join('');

  // Modal HTML
  const modal = document.createElement('div');
  modal.id = existId;
  modal.style.cssText = `position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:100000;background:rgba(0,0,0,0.85);backdrop-filter:blur(6px);display:flex;flex-direction:column;`;
  modal.innerHTML = `
    <!-- Header -->
    <div style="background:linear-gradient(135deg,#1e293b,#0f172a);color:#fff;padding:12px 18px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;">
      <div style="display:flex;align-items:center;gap:10px;">
        <i class="fas fa-map-marked-alt" style="color:#818cf8;font-size:18px;"></i>
        <div>
          <div style="font-size:16px;font-weight:700;">KAMAL Map View</div>
          <div style="font-size:11px;color:#94a3b8;">${recs.length} warnings · ${sortedDists.length} districts</div>
        </div>
      </div>
      <div style="display:flex;gap:10px;align-items:center;">
        ${hasDayPlayer && ctxDate ? `<button onclick="window.openCalDayPlayer('${ctxDate}')" style="background:linear-gradient(135deg,#7c3aed,#4f46e5);color:#fff;border:none;padding:7px 14px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;"><i class='fas fa-play-circle'></i> 🎬 Day Player</button>` : ''}
        <button onclick="document.getElementById('${existId}').remove()" style="background:rgba(255,255,255,0.1);border:none;color:#fff;width:32px;height:32px;border-radius:50%;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;">&times;</button>
      </div>
    </div>
    <!-- Body: Split view -->
    <div style="display:flex;flex:1;overflow:hidden;">
      <!-- Left: Map -->
      <div id="kamalMapContainer" style="flex:1;position:relative;"></div>
      <!-- Right: District List -->
      <div style="width:260px;flex-shrink:0;background:#fff;overflow-y:auto;display:flex;flex-direction:column;">
        <div style="padding:10px 12px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:12px;font-weight:700;color:#334155;">
          <i class="fas fa-list-ul"></i> Affected Districts
        </div>
        ${listHtml}
      </div>
    </div>`;
  document.body.appendChild(modal);

  // Animate in
  modal.style.opacity = '0';
  setTimeout(() => { modal.style.opacity = '1'; modal.style.transition = 'opacity 0.3s'; }, 10);

  // Initialize Leaflet map
  setTimeout(() => {
    if (!window.L) {
      // Leaflet not available on this page — show message
      document.getElementById('kamalMapContainer').innerHTML =
        `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#fff;font-size:14px;flex-direction:column;gap:12px;">
          <i class="fas fa-map" style="font-size:40px;color:#818cf8;"></i>
          <div>Map feature (Leaflet) is available on the main map page.</div>
          <div style="font-size:12px;color:#94a3b8;">Affected districts: ${sortedDists.map(([d]) => d).join(', ')}</div>
        </div>`;
      return;
    }

    const kmap = L.map('kamalMapContainer', { zoomControl: true }).setView([25.5, 85.5], 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap', maxZoom: 14
    }).addTo(kmap);

    // Color-coded district markers
    const bounds = L.latLngBounds();
    sortedDists.forEach(([dname, info]) => {
      const topColor = info.red > 0 ? '#dc2626' : info.orange > 0 ? '#ea580c' : '#ca8a04';
      const size = Math.min(20 + info.count * 3, 50);
      // Try to find this district in existing districtLayer
      if (window.districtLayer) {
        window.districtLayer.eachLayer(layer => {
          const dn = (layer.feature && (layer.feature.properties.DISTRICT || layer.feature.properties.dtname || layer.feature.properties.Dist_Name || '')).toUpperCase();
          if (dn === dname || dn.includes(dname) || dname.includes(dn)) {
            layer.setStyle({ fillColor: topColor, fillOpacity: 0.65, color: topColor, weight: 2 });
            const lb = layer.getBounds();
            bounds.extend(lb);
            const center = lb.getCenter();
            L.circleMarker(center, { radius: 8, fillColor: topColor, color: '#fff', weight: 2, fillOpacity: 0.9 })
              .bindPopup(`<b>${dname}</b><br>🔴 Red: ${info.red} | 🟠 Orange: ${info.orange} | 🟡 Yellow: ${info.yellow}<br>Total: ${info.count}`)
              .addTo(kmap);
          }
        });
        // Add the districtLayer to map if not already
        if (!kmap.hasLayer(window.districtLayer)) {
          window.districtLayer.addTo(kmap);
        }
      } else {
        // No district layer: add labeled circle markers at approximate Bihar district locations
        const coord = window._biharDistrictCoords && window._biharDistrictCoords[dname];
        if (coord) {
          const marker = L.circleMarker([coord[0], coord[1]], {
            radius: size / 2, fillColor: topColor, color: '#fff', weight: 2, fillOpacity: 0.85
          }).addTo(kmap)
            .bindPopup(`<b>${dname}</b><br>Total: ${info.count} warnings`);
          bounds.extend([coord[0], coord[1]]);
        }
      }
    });

    if (bounds.isValid()) kmap.fitBounds(bounds, { padding: [30, 30] });

    // FlyTo helper for sidebar clicks
    window._kamalMapFlyTo = function(dname) {
      if (window.districtLayer) {
        window.districtLayer.eachLayer(layer => {
          const dn = (layer.feature && (layer.feature.properties.DISTRICT || layer.feature.properties.dtname || layer.feature.properties.Dist_Name || '')).toUpperCase();
          if (dn === dname || dn.includes(dname) || dname.includes(dn)) {
            kmap.fitBounds(layer.getBounds(), { padding: [30, 30] });
            layer.openPopup && layer.openPopup();
          }
        });
      }
    };

    // Force re-render (fixes Leaflet tile rendering in modal)
    setTimeout(() => kmap.invalidateSize(), 350);
  }, 300);
};

// Approximate Bihar district centroids (fallback when districtLayer not available)
window._biharDistrictCoords = {
  'PATNA': [25.5941, 85.1376], 'GAYA': [24.7914, 85.0002], 'BHAGALPUR': [25.2425, 86.9842],
  'MUZAFFARPUR': [26.1209, 85.3647], 'DARBHANGA': [26.1542, 85.8918], 'PURNEA': [25.7771, 87.4753],
  'SAHARSA': [25.8775, 86.5964], 'SITAMARHI': [26.5920, 85.4891], 'BEGUSARAI': [25.4182, 86.1272],
  'MUNGER': [25.3743, 86.4731], 'BHOJPUR': [25.5600, 84.4500], 'SARAN': [25.9167, 84.7500],
  'SIWAN': [26.2235, 84.3576], 'GOPALGANJ': [26.4681, 84.4370], 'VAISHALI': [25.7028, 85.2127],
  'NALANDA': [25.1333, 85.4333], 'NAWADA': [24.8833, 85.5333], 'ARWAL': [25.2528, 84.6778],
  'JEHANABAD': [25.2108, 84.9886], 'AURANGABAD': [24.7541, 84.3742], 'BUXAR': [25.5674, 83.9833],
  'KAIMUR': [25.0456, 83.5945], 'ROHTAS': [24.9922, 84.0337], 'LAKHISARAI': [25.1569, 86.0914],
  'SHEIKHPURA': [25.1417, 85.8469], 'JAMUI': [24.9240, 86.2246], 'BANKA': [24.8833, 86.9167],
  'SUPAUL': [26.1231, 86.6033], 'MADHEPURA': [25.9189, 87.0340], 'SAMASTIPUR': [25.8586, 85.7764],
  'MADHUBANI': [26.3545, 86.0716], 'SHEOHAR': [26.5167, 85.2959], 'EAST CHAMPARAN': [26.6510, 84.9275],
  'WEST CHAMPARAN': [27.0047, 84.3594], 'ARARIA': [26.1483, 87.4731], 'KISHANGANJ': [26.0945, 87.9538],
  'KATIHAR': [25.5373, 87.5706], 'KHAGARIA': [25.5021, 86.4700]
};

// ══════════════════════════════════════════════════════════════
// ─── KAMAL SMART QUERY BUILDER ───────────────────────────────
// ══════════════════════════════════════════════════════════════

// ── 1. SMART SUGGEST BAR (appears while typing) ──
window.kamalSmartSuggest = function(val) {
  const bar = document.getElementById('kamalSmartSuggestBar');
  if (!bar) return;

  const v = (val || '').trim().toLowerCase();
  if (v.length < 1) { bar.style.display = 'none'; bar.innerHTML = ''; return; }

  const chips = [];

  // Detect unrecognized districts → suggest
  kamalKnownDistricts.forEach(d => {
    if (d.toLowerCase().startsWith(v) || d.toLowerCase().includes(v)) {
      chips.push({ type: 'district', label: '📍 ' + d, val: d + ' ki warnings dikhao' });
    }
  });

  // Detect warning color hints
  if ('red lal laal'.includes(v) || v.includes('red') || v.includes('lal')) {
    chips.push({ type: 'color', label: '🔴 Red Warning', val: 'Red warnings dikhao' });
  }
  if ('orange narangi'.includes(v) || v.includes('orange') || v.includes('narangi')) {
    chips.push({ type: 'color', label: '🟠 Orange Warning', val: 'Orange warnings dikhao' });
  }
  if ('yellow pila peela'.includes(v) || v.includes('yellow') || v.includes('pil')) {
    chips.push({ type: 'color', label: '🟡 Yellow Warning', val: 'Yellow warnings dikhao' });
  }

  // Detect phenomena hints
  const phenHints = [
    { k: ['rain','barish','baarish','varsha'], label: '🌧️ Rain', val: 'Rain warnings dikhao' },
    { k: ['thunder','lightning','vajra','bijli','garjan'], label: '⚡ Thunderstorm/Lightning', val: 'Thunderstorm warnings dikhao' },
    { k: ['hail','ola','patthar'], label: '🧊 Hailstorm', val: 'Hailstorm warnings dikhao' },
    { k: ['wind','squall','hawa','aandhi'], label: '💨 Wind/Squall', val: 'Wind warnings dikhao' },
  ];
  phenHints.forEach(p => {
    if (p.k.some(k => k.includes(v) || v.includes(k))) {
      chips.push({ type: 'phenom', label: p.label, val: p.val });
    }
  });

  // Wizard shortcut
  chips.push({ type: 'wizard', label: '🎯 Guided Filter Wizard', val: '__WIZARD__' });

  if (chips.length === 0) { bar.style.display = 'none'; return; }

  bar.style.display = 'flex';
  bar.innerHTML = chips.slice(0, 8).map(c => {
    const bgMap = { district: '#eff6ff', color: '#fef3c7', phenom: '#f0fdf4', wizard: '#fdf4ff' };
    const clrMap = { district: '#1d4ed8', color: '#92400e', phenom: '#166534', wizard: '#7e22ce' };
    if (c.val === '__WIZARD__') {
      return `<button onclick="window.openKAMALQueryWizard();document.getElementById('kamalSmartSuggestBar').style.display='none';"
        style="padding:4px 10px;border:1px solid #e9d5ff;border-radius:16px;font-size:11px;cursor:pointer;background:${bgMap.wizard};color:${clrMap.wizard};font-weight:600;">${c.label}</button>`;
    }
    const safe = c.val.replace(/'/g, "\\'");
    return `<button onclick="document.getElementById('aiChatbotInput').value='';window.sendSuggestedQuestion('${safe}');document.getElementById('kamalSmartSuggestBar').style.display='none';"
      style="padding:4px 10px;border:1px solid #e2e8f0;border-radius:16px;font-size:11px;cursor:pointer;background:${bgMap[c.type]||'#f8fafc'};color:${clrMap[c.type]||'#334155'};font-weight:500;">${c.label}</button>`;
  }).join('');
};


// ══════════════════════════════════════════════════════════════════════════════
// ── 2. GUIDED SMART QUERY BUILDER WIZARD & BIHAR WARNINGS PLAYER (v6.0) ──
// ══════════════════════════════════════════════════════════════════════════════

// Regional Division groupings for quick selection
window.kamalRegionalDivisions = {
  all: { label: "All (38)", districts: window.kamalOfficialDistricts.map(d => d.canonical) },
  north: { label: "North Bihar", districts: ["Araria","Darbhanga","East Champaran","Gopalganj","Katihar","Khagaria","Kishanganj","Madhepura","Madhubani","Muzaffarpur","Purnia","Saharsa","Samastipur","Saran","Sheohar","Sitamarhi","Siwan","Supaul","Vaishali","West Champaran","Begusarai"] },
  south: { label: "South Bihar", districts: ["Arwal","Aurangabad","Banka","Kaimur","Bhagalpur","Bhojpur","Buxar","Gaya","Jehanabad","Jamui","Lakhisarai","Munger","Nalanda","Nawada","Patna","Rohtas","Sheikhpura"] },
  patna: { label: "Patna Div", districts: ["Patna","Nalanda","Bhojpur","Buxar","Rohtas","Kaimur"] },
  tirhut: { label: "Tirhut", districts: ["Muzaffarpur","Vaishali","Sitamarhi","Sheohar","East Champaran","West Champaran"] },
  kosi: { label: "Kosi", districts: ["Saharsa","Supaul","Madhepura"] },
  purnia: { label: "Purnia / Seemanchal", districts: ["Purnia","Katihar","Araria","Kishanganj"] },
  magadh: { label: "Magadh", districts: ["Gaya","Nawada","Aurangabad","Jehanabad","Arwal"] },
  bhagalpur: { label: "Bhagalpur & Munger", districts: ["Bhagalpur","Banka","Munger","Jamui","Lakhisarai","Sheikhpura","Begusarai","Khagaria"] }
};

window.openKAMALQueryWizard = function(options = {}) {
  const existId = 'kamalQueryWizardModal';
  const existing = document.getElementById(existId);
  if (existing) {
    if (window._kwiz && window._kwiz.mapInstance) {
      try { window._kwiz.mapInstance.remove(); } catch(e){}
    }
    existing.remove();
  }

  // Ensure Leaflet is loaded
  function ensureLeaflet(cb) {
    if (window.L) { cb(); return; }
    if (!document.getElementById('leafletCssCdn')) {
      const link = document.createElement('link');
      link.id = 'leafletCssCdn';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }
    if (!document.getElementById('leafletJsCdn')) {
      const script = document.createElement('script');
      script.id = 'leafletJsCdn';
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.onload = () => cb();
      script.onerror = () => { console.warn('Could not load Leaflet CDN'); cb(); };
      document.head.appendChild(script);
    } else {
      setTimeout(() => ensureLeaflet(cb), 100);
    }
  }

  // Wizard state
  window._kwiz = {
    step: 0,           // 0=District Map & List, 1=Color, 2=Weather Phenomena
    districts: Array.isArray(options.initialDistricts) ? [...options.initialDistricts] : [],     // Array of canonical district names
    colors: Array.isArray(options.initialColors) ? [...options.initialColors] : [],        // red, orange, yellow
    phenom: Array.isArray(options.initialPhenom) ? [...options.initialPhenom] : [],        // thunderstorm, lightning, hail, rain, gusty_wind, fog
    onApply: typeof options.onApply === 'function' ? options.onApply : null,
    source: options.source || '',
    searchFilter: '',
    mapInstance: null,
    geoJsonLayer: null,
    districtLayers: {},
    markers: {}
  };

  const modal = document.createElement('div');
  modal.id = existId;
  modal.style.cssText = `
    position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:200000;
    background:rgba(15,23,42,0.85);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
    display:flex;align-items:center;justify-content:center;padding:12px;
    opacity:0;transition:opacity 0.25s cubic-bezier(0.4, 0, 0.2, 1);`;
  document.body.appendChild(modal);
  setTimeout(() => modal.style.opacity = '1', 10);

  // Close helper
  window._kwizClose = function(immediate = false) {
    if (window._kwiz && window._kwiz.mapInstance) {
      try { window._kwiz.mapInstance.remove(); } catch(e){}
      window._kwiz.mapInstance = null;
    }
    if (immediate) {
      if (modal && modal.parentNode) modal.parentNode.removeChild(modal);
    } else {
      modal.style.opacity = '0';
      modal.style.pointerEvents = 'none';
      setTimeout(() => { if (modal && modal.parentNode) modal.parentNode.removeChild(modal); }, 250);
    }
  };

  // Helper: Live active counts from loaded database records
  function getLiveActiveCounts() {
    const records = (window.aiAssistantRecords && window.aiAssistantRecords.length) ? window.aiAssistantRecords : (window._calHeatmapAllRecords || window.allRecords || []);
    const phenomCounts = {
      thunderstorm: 0,
      lightning: 0,
      hail: 0,
      rain: 0,
      gusty_wind: 0,
      fog: 0
    };
    const colorCounts = { red: 0, orange: 0, yellow: 0, total: records.length };

    records.forEach(r => {
      // Color
      const s = (r.severity_level || r.warning_level || '').toLowerCase();
      if (s.includes('red') || s.includes('lal')) colorCounts.red++;
      else if (s.includes('orange') || s.includes('narangi')) colorCounts.orange++;
      else if (s.includes('yellow') || s.includes('pila') || s.includes('peela')) colorCounts.yellow++;

      // Phenomena matching
      const p = (r.phenomenon || r.phenomena || r.phenomena_en || '').toLowerCase();
      if (p.includes('thunder') || p.includes('garjan') || p.includes('megh')) phenomCounts.thunderstorm++;
      if (p.includes('lightning') || p.includes('vajra') || p.includes('bijli')) phenomCounts.lightning++;
      if (p.includes('hail') || p.includes('ola')) phenomCounts.hail++;
      if (p.includes('rain') || p.includes('barish') || p.includes('varsha')) phenomCounts.rain++;
      if (p.includes('wind') || p.includes('squall') || p.includes('aandhi') || p.includes('hawa')) phenomCounts.gusty_wind++;
      if (p.includes('fog') || p.includes('kohra') || p.includes('kuhasa')) phenomCounts.fog++;
    });

    return { phenomCounts, colorCounts };
  }

  // Render Step Content
  const renderStep = () => {
    const st = window._kwiz.step;
    const { phenomCounts, colorCounts } = getLiveActiveCounts();

    const stepLabels = [
      { num: 1, title: 'Bihar Map & District', icon: '📍' },
      { num: 2, title: 'Warning Colour', icon: '🎨' },
      { num: 3, title: 'Weather Phenomena', icon: '⚡' }
    ];

    // Stepper Progress Header
    const progressHtml = `
      <div style="display:flex;gap:8px;align-items:center;margin-bottom:12px;">
        ${stepLabels.map((l, i) => `
          <div style="flex:1;text-align:center;">
            <div style="height:5px;border-radius:4px;background:${i <= st ? 'linear-gradient(90deg, #4f46e5, #7c3aed)' : '#e2e8f0'};margin-bottom:4px;transition:all 0.3s;"></div>
            <div style="font-size:11px;color:${i === st ? '#4f46e5' : i < st ? '#10b981' : '#94a3b8'};font-weight:${i === st ? '800' : '600'};">
              ${i < st ? '✓ ' : ''}Step ${l.num}: ${l.title}
            </div>
          </div>
        `).join('')}
      </div>`;

    let bodyHtml = '';
    let titleHtml = '';

    if (st === 0) {
      // ── STEP 1: INTERACTIVE BIHAR MAP & DISTRICT LIST (SIDE BY SIDE LIKE INDEX PAGE) ──
      titleHtml = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <div>
            <div style="font-size:15px; font-weight:800; color:#1e293b;">📍 Step 1 — Bihar Map &amp; District Selection</div>
            <div style="font-size:11px; color:#64748b;">Map par click karein ya list se choose karein — dono sath-sath sync honge:</div>
          </div>
          <div id="kwizDistBadge" style="font-size:11.5px; font-weight:700; color:#4338ca; background:#e0e7ff; padding:5px 14px; border-radius:14px; box-shadow:0 1px 3px rgba(0,0,0,0.05);">
            ${window._kwiz.districts.length > 0 ? window._kwiz.districts.length + ' Selected' : 'All Bihar (None selected)'}
          </div>
        </div>`;

      // Split 2-Column Layout (Map Left, District Selection Right)
      bodyHtml = `
        <div class="kwiz-step1-grid" style="display:grid; grid-template-columns: 1.15fr 0.85fr; gap:12px; height:450px;">
          <!-- LEFT: Bihar Leaflet Map with Outer Boundary Glow -->
          <div style="display:flex; flex-direction:column; height:100%;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span style="font-size:11.5px; font-weight:700; color:#1e293b;"><i class="fas fa-map-marked-alt" style="color:#6366f1;"></i> Bihar Interactive Map (Outer Boundary Glow):</span>
              <span style="font-size:10px; color:#0284c7; background:#e0f2fe; padding:2px 8px; border-radius:10px; font-weight:600;">Click district to toggle</span>
            </div>
            <div id="kwizMapWrap" style="flex:1; border-radius:14px; overflow:hidden; border:2px solid #cbd5e1; background:#0f172a; position:relative; box-shadow:0 6px 18px rgba(0,0,0,0.1);">
              <div id="kwizMap" style="width:100%; height:100%;"></div>
              <div style="position:absolute; top:8px; left:8px; background:rgba(255,255,255,0.92); padding:4px 10px; border-radius:8px; font-size:10px; color:#1e293b; font-weight:700; z-index:1000; box-shadow:0 2px 6px rgba(0,0,0,0.15); pointer-events:none;">
                🗺️ Bihar Outer Boundary Highlighted
              </div>
            </div>
          </div>

          <!-- RIGHT: District List (Hindi + English 2-Column Cards with Search, matching Index Page Screenshot) -->
          <div style="display:flex; flex-direction:column; height:100%; background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; padding:10px 12px; overflow:hidden;">
            <!-- Search District Input -->
            <div style="position:relative; margin-bottom:8px;">
              <i class="fas fa-search" style="position:absolute; left:10px; top:10px; font-size:12px; color:#94a3b8;"></i>
              <input type="text" id="kwizDistSearch"
                value="${window._kwiz.searchFilter || ''}"
                placeholder="जिला खोजें... Search District..."
                oninput="window._kwizFilterDistricts(this.value)"
                style="width:100%; padding:8px 30px 8px 30px; border:1px solid #cbd5e1; border-radius:10px; font-size:12px; outline:none; background:#ffffff; box-sizing:border-box;"
              />
              ${window._kwiz.searchFilter ? `<button onclick="window._kwizFilterDistricts(''); document.getElementById('kwizDistSearch').value='';" style="position:absolute; right:8px; top:8px; border:none; background:none; color:#94a3b8; cursor:pointer; font-size:14px;">&times;</button>` : ''}
            </div>

            <!-- Quick Regional Presets -->
            <div style="display:flex; gap:4px; overflow-x:auto; padding-bottom:6px; margin-bottom:6px; flex-shrink:0;">
              ${Object.entries(window.kamalRegionalDivisions).map(([k, div]) => `
                <button onclick="window._kwizSelectRegionPreset('${k}')"
                  style="white-space:nowrap; padding:4px 8px; font-size:10.5px; background:#f1f5f9; border:1px solid #cbd5e1; border-radius:6px; cursor:pointer; font-weight:600; color:#334155; transition:all 0.15s;"
                  onmouseover="this.style.background='#e0e7ff'; this.style.borderColor='#6366f1';"
                  onmouseout="this.style.background='#f1f5f9'; this.style.borderColor='#cbd5e1';">
                  ${div.label}
                </button>
              `).join('')}
            </div>

            <!-- 2-Column Scrollable District Checkboxes -->
            <div id="kwizDistrictListWrap" style="flex:1; overflow-y:auto; padding-right:2px;">
              <div id="kwizDistrictGrid" style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
                ${window._kwizRenderDistrictCardsHtml()}
              </div>
            </div>

            <!-- Bottom Select All / Clear All Action Buttons -->
            <div style="display:flex; gap:8px; margin-top:8px; padding-top:8px; border-top:1px dashed #cbd5e1; flex-shrink:0;">
              <button onclick="window._kwizSelectAllDist(true)"
                style="flex:1; padding:7px 10px; font-size:11.5px; font-weight:700; background:#e0f2fe; color:#0369a1; border:1px solid #bae6fd; border-radius:8px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:5px;">
                <i class="fas fa-check-double"></i> सभी चुनें / Select All
              </button>
              <button onclick="window._kwizSelectAllDist(false)"
                style="flex:1; padding:7px 10px; font-size:11.5px; font-weight:700; background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; border-radius:8px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:5px;">
                <i class="fas fa-trash-alt"></i> साफ़ करें / Clear All
              </button>
            </div>
          </div>
        </div>`;
    }
    else if (st === 1) {
      // ── STEP 2: WARNING COLOUR ──
      titleHtml = `
        <div style="margin-bottom:12px;">
          <div style="font-size:15px; font-weight:800; color:#1e293b;">🎨 Step 2 — Warning Colour (Severity Level)</div>
          <div style="font-size:11px; color:#64748b;">Kaunse colour ki warning filter karni hai? Ek ya zyada colors select karein:</div>
        </div>`;

      const selColors = window._kwiz.colors;
      const colorCards = [
        { key: 'red',    label: 'Red Warning (लाल - अत्यंत सतर्क)', count: colorCounts.red,    sub: 'Take Action / High Alert',    bg: '#fee2e2', border: '#dc2626', text: '#b91c1c', icon: '🔴' },
        { key: 'orange', label: 'Orange Warning (नारंगी - तैयार रहें)', count: colorCounts.orange, sub: 'Be Prepared / Severe Alert', bg: '#ffedd5', border: '#ea580c', text: '#c2410c', icon: '🟠' },
        { key: 'yellow', label: 'Yellow Warning (पीला - सतर्क रहें)', count: colorCounts.yellow, sub: 'Be Updated / Moderate',      bg: '#fef9c3', border: '#ca8a04', text: '#854d0e', icon: '🟡' },
        { key: 'all',    label: 'All Active Warnings (Sabhi Colours)', count: colorCounts.total, sub: 'Sabhi Colours (Any Level)', bg: '#f0fdf4', border: '#16a34a', text: '#15803d', icon: '🟢' }
      ];

      bodyHtml = `
        <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:12px; margin-bottom:10px;">
          ${colorCards.map(c => {
            const isSel = (c.key === 'all' && selColors.length === 0) || selColors.includes(c.key);
            return `
              <div onclick="window._kwizToggleColor('${c.key}')"
                style="padding:18px 18px; border:2.5px solid ${isSel ? c.border : '#e2e8f0'};
                       border-radius:14px; cursor:pointer; background:${isSel ? c.bg : '#ffffff'};
                       box-shadow:${isSel ? '0 8px 20px rgba(0,0,0,0.08)' : '0 2px 6px rgba(0,0,0,0.02)'};
                       transform:${isSel ? 'scale(1.02)' : 'none'}; transition:all 0.2s; user-select:none;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span style="font-size:24px;">${c.icon}</span>
                  <span style="font-size:11px; font-weight:800; color:${isSel ? c.text : '#64748b'}; background:${isSel ? 'rgba(255,255,255,0.75)' : '#f1f5f9'}; padding:3px 10px; border-radius:12px;">
                    ${c.count} Active in DB
                  </span>
                </div>
                <div style="font-weight:800; font-size:14px; color:${isSel ? c.text : '#1e293b'}; margin-top:8px;">
                  ${c.label}
                </div>
                <div style="font-size:11px; color:${isSel ? c.text : '#64748b'}; opacity:0.9; margin-top:2px;">
                  ${c.sub}
                </div>
              </div>`;
          }).join('')}
        </div>`;
    }
    else if (st === 2) {
      // ── STEP 3: WEATHER PHENOMENA (EXACTLY MATCHING SCREENSHOT 4 & 5!) ──
      titleHtml = `
        <div style="margin-bottom:12px;">
          <div style="font-size:15px; font-weight:800; color:#1e293b;">⚡ Step 3 — मौसम घटना / Weather Phenomena</div>
          <div style="font-size:11px; color:#64748b;">Aap in 6 weather phenomena me se jo filter karna chahein select karein:</div>
        </div>`;

      const selPhenom = window._kwiz.phenom;

      // Presets toolbar
      const presetsToolbar = `
        <div style="display:flex; gap:6px; margin-bottom:12px; align-items:center; flex-wrap:wrap;">
          <span style="font-size:11px; font-weight:700; color:#475569;">Quick Presets:</span>
          <button onclick="window._kwizSetPhenomPreset(['rain','lightning'])"
            style="padding:5px 10px; font-size:11px; background:#eff6ff; border:1px solid #bfdbfe; color:#1d4ed8; border-radius:10px; cursor:pointer; font-weight:600;">
            🌧️ वर्षा एवं वज्रपात (Rain + Lightning)
          </button>
          <button onclick="window._kwizSetPhenomPreset(['thunderstorm','hail','gusty_wind'])"
            style="padding:5px 10px; font-size:11px; background:#fdf2f8; border:1px solid #fbcfe8; color:#be185d; border-radius:10px; cursor:pointer; font-weight:600;">
            ⛈️ आंधी-तूफान (Thunderstorm + Wind + Hail)
          </button>
          <button onclick="window._kwizSetPhenomPreset(['thunderstorm','lightning','hail','rain','gusty_wind','fog'])"
            style="padding:5px 10px; font-size:11px; background:#f0fdf4; border:1px solid #bbf7d0; color:#15803d; border-radius:10px; cursor:pointer; font-weight:600;">
            ✓ सभी चुनें / Select All
          </button>
          <button onclick="window._kwizSetPhenomPreset([])"
            style="padding:5px 10px; font-size:11px; background:#fff1f2; border:1px solid #fecdd3; color:#e11d48; border-radius:10px; cursor:pointer; font-weight:600;">
            🗑️ साफ़ करें / Clear
          </button>
        </div>`;

      // 6 Weather Phenomena Cards (matching exact screenshot)
      const phenomenaCardsHtml = `
        <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:10px;">
          ${window.kamalOfficialPhenomena.map(p => {
            const isSel = selPhenom.includes(p.id);
            const count = phenomCounts[p.id] || 0;
            return `
              <div onclick="window._kwizTogglePhenom('${p.id}')"
                style="display:flex; align-items:center; justify-content:space-between; padding:14px 16px;
                       border:2px solid ${isSel ? '#6366f1' : '#e2e8f0'}; border-radius:14px;
                       background:${isSel ? '#eff6ff' : '#ffffff'}; cursor:pointer;
                       box-shadow:${isSel ? '0 6px 16px rgba(99,102,241,0.1)' : '0 1px 3px rgba(0,0,0,0.02)'};
                       transition:all 0.15s; user-select:none;">
                <div style="display:flex; align-items:center; gap:10px; pointer-events:none;">
                  <input type="checkbox" ${isSel ? 'checked' : ''} style="width:16px; height:16px; accent-color:#6366f1; pointer-events:none;">
                  <span style="font-size:22px;">${p.icon}</span>
                  <div>
                    <div style="font-size:13px; font-weight:700; color:${isSel ? '#1e1b4b' : '#1e293b'};">
                      ${p.hindi} / ${p.name}
                    </div>
                  </div>
                </div>
                <span style="font-size:11px; font-weight:700; background:${isSel ? '#c7d2fe' : '#f1f5f9'}; color:${isSel ? '#3730a3' : '#64748b'}; padding:2px 8px; border-radius:10px; pointer-events:none;">
                  ${count} in DB
                </span>
              </div>`;
          }).join('')}
        </div>`;

      bodyHtml = `
        ${presetsToolbar}
        ${phenomenaCardsHtml}
      `;
    }

    // Live Query Preview
    const summaryParts = [];
    if (window._kwiz.districts.length > 0) {
      summaryParts.push(`📍 <b>${window._kwiz.districts.join(', ')}</b>`);
    } else {
      summaryParts.push(`📍 All Bihar Districts`);
    }
    if (window._kwiz.colors.length > 0) {
      const colorNames = window._kwiz.colors.map(c => c.charAt(0).toUpperCase() + c.slice(1)).join('/');
      summaryParts.push(`🎨 <b>${colorNames} Warning</b>`);
    } else {
      summaryParts.push(`🎨 Any Colour`);
    }
    if (window._kwiz.phenom.length > 0) {
      const pNames = window._kwiz.phenom.map(pid => {
        const found = window.kamalOfficialPhenomena.find(x => x.id === pid);
        return found ? found.name : pid;
      }).join(', ');
      summaryParts.push(`⚡ <b>${pNames}</b>`);
    } else {
      summaryParts.push(`⚡ Any Weather Phenomena`);
    }

    const previewBar = `
      <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:7px 12px; margin-top:10px; font-size:11px; color:#475569;">
        <span style="font-weight:700; color:#4f46e5;"><i class="fas fa-search"></i> Query Preview:</span> ${summaryParts.join(' • ')}
      </div>`;

    // Navigation & Action Bar
    const isFirst = st === 0;
    const isLast  = st === 2;

    const navHtml = `
      <div style="display:flex; gap:8px; margin-top:12px; justify-content:space-between; align-items:center; flex-wrap:wrap;">
        <button onclick="window._kwizClose();"
          style="padding:8px 14px; border:1px solid #cbd5e1; border-radius:10px; background:#ffffff; color:#64748b; cursor:pointer; font-size:12px; font-weight:600;">
          ✕ Cancel
        </button>

        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          ${!isFirst ? `
            <button onclick="window._kwizGoStep(${st - 1});"
              style="padding:8px 14px; border:1px solid #cbd5e1; border-radius:10px; background:#ffffff; color:#334155; cursor:pointer; font-size:12px; font-weight:600;">
              ← Back
            </button>` : ''}

          <button onclick="window._kwizSkip();"
            title="Is step ko chhodkar aage badhein"
            style="padding:8px 14px; border:1px dashed #94a3b8; border-radius:10px; background:#f8fafc; color:#475569; cursor:pointer; font-size:12px; font-weight:600;">
            ⏭️ Skip Step
          </button>

          <button onclick="window._kwizFinish();"
            title="Abhi tak ke selection ke saath turant Bihar Warnings Split View me search karein"
            style="padding:8px 14px; border:1px solid #c7d2fe; border-radius:10px; background:#e0e7ff; color:#4338ca; cursor:pointer; font-size:12px; font-weight:700; display:flex; align-items:center; gap:5px;">
            <i class="fas fa-bolt"></i> Instant Search Now
          </button>

          ${!isLast ? `
            <button onclick="window._kwizGoStep(${st + 1});"
              style="padding:8px 18px; border:none; border-radius:10px; background:linear-gradient(135deg, #4f46e5, #7c3aed); color:#fff; cursor:pointer; font-size:12px; font-weight:700; box-shadow:0 3px 10px rgba(79, 70, 229, 0.4);">
              Next Step →
            </button>` : `
            <button onclick="window._kwizFinish();"
              style="padding:8px 20px; border:none; border-radius:10px; background:linear-gradient(135deg, #10b981, #059669); color:#fff; cursor:pointer; font-size:12px; font-weight:700; box-shadow:0 3px 10px rgba(16, 185, 129, 0.4); display:flex; align-items:center; gap:6px;">
              <i class="fas fa-map-marked-alt"></i> Search Warnings (Map Bana Do)!
            </button>`
          }
        </div>
      </div>`;

    modal.innerHTML = `
      <div style="background:#ffffff; width:96%; max-width:1040px; border-radius:20px; padding:20px 22px;
                  box-shadow:0 25px 60px rgba(0,0,0,0.35); transform:scale(0.98);
                  transition:transform 0.25s; animation:kwizIn 0.25s ease forwards; max-height:92vh; display:flex; flex-direction:column; overflow:hidden;">
        <style>
          @keyframes kwizIn { from { opacity:0; transform:scale(0.95); } to { opacity:1; transform:scale(1); } }
          #kwizDistrictListWrap::-webkit-scrollbar { width:5px; }
          #kwizDistrictListWrap::-webkit-scrollbar-thumb { background:#cbd5e1; border-radius:4px; }
          .district-card-label {
            display:flex; align-items:center; gap:8px; padding:7px 10px;
            background:#ffffff; border:1px solid #cbd5e1; border-radius:8px;
            font-size:11.5px; cursor:pointer; user-select:none; transition:all 0.15s;
          }
          .district-card-label:hover {
            border-color:#6366f1; background:#f5f3ff;
          }
          .district-card-label.is-selected {
            background:#e0e7ff; border-color:#6366f1; color:#3730a3; font-weight:700;
          }
          .district-map-label {
            background: rgba(15,23,42,0.75); color: #fff; font-size: 9.5px; font-weight: 700;
            border-radius: 4px; border: none; box-shadow: none; padding: 1px 4px;
          }
          /* Remove browser focus rectangle / bounding box when clicking SVG district polygons on map */
          #kwizMap, #kwizMap *,
          #kwizMap svg, #kwizMap svg *,
          #kwizMap path, #kwizMap .leaflet-interactive {
            outline: none !important;
            -webkit-tap-highlight-color: transparent !important;
          }
          #kwizMap path:focus,
          #kwizMap path:focus-visible,
          #kwizMap svg path:focus,
          #kwizMap svg path:focus-visible,
          #kwizMap .leaflet-interactive:focus,
          #kwizMap .leaflet-interactive:focus-visible,
          #kwizMap .leaflet-container :focus,
          #kwizMap .leaflet-container :focus-visible {
            outline: none !important;
            box-shadow: none !important;
          }
          @media (max-width: 768px) {
            .kwiz-step1-grid { grid-template-columns: 1fr !important; height: auto !important; }
            #kwizMapWrap { height: 240px !important; }
            #kwizDistrictListWrap { height: 200px !important; }
          }
        </style>
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:12px; flex-shrink:0;">
          <div style="background:linear-gradient(135deg, #4f46e5, #7c3aed); width:44px; height:44px; border-radius:14px; display:flex; align-items:center; justify-content:center; color:#fff; font-size:22px; box-shadow:0 4px 14px rgba(99, 102, 241, 0.35); flex-shrink:0;">🎯</div>
          <div style="flex:1; min-width:0;">
            <div style="font-size:12px; font-weight:800; color:#4f46e5; letter-spacing:0.3px; display:flex; align-items:center; gap:6px;">
              <span>🤖</span> KAMAL (Knowledge Assistant for Meteorological Analysis &amp; Logs)
            </div>
            <div style="font-size:17px; font-weight:800; color:#1e293b; line-height:1.2; margin-top:2px;">Guided Smart Query Builder</div>
            <div style="font-size:11px; color:#64748b; margin-top:2px;">Bihar Outer Boundary Map • District Selection • Warning Colour • Weather Phenomena</div>
          </div>
          <button onclick="window._kwizClose();" title="Close" style="margin-left:auto; background:none; border:none; font-size:26px; cursor:pointer; color:#94a3b8; line-height:1; padding:4px 8px; border-radius:8px; transition:all 0.15s;" onmouseover="this.style.color='#ef4444'; this.style.background='#fee2e2';" onmouseout="this.style.color='#94a3b8'; this.style.background='none';">&times;</button>
        </div>
        <div style="flex-shrink:0;">
          ${progressHtml}
          ${titleHtml}
        </div>
        <div id="kwizBody" style="flex:1; overflow-y:auto; min-height:0;">${bodyHtml}</div>
        <div style="flex-shrink:0;">
          ${previewBar}
          ${navHtml}
        </div>
      </div>`;

    // Step 0: Initialize Leaflet Map with Outer Boundary Glow & Polygon Multi-Select
    if (st === 0) {
      ensureLeaflet(() => {
        setTimeout(() => {
          const mapDiv = document.getElementById('kwizMap');
          if (!mapDiv || !window.L) return;
          if (window._kwiz.mapInstance) {
            try { window._kwiz.mapInstance.remove(); } catch(e){}
            window._kwiz.mapInstance = null;
          }

          const km = L.map('kwizMap', { zoomControl: true, attributionControl: false }).setView([25.75, 85.8], 7.5);
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(km);
          window._kwiz.mapInstance = km;
          window._kwiz.districtLayers = {};
          window._kwiz.markers = {};

          // Style helper: SUB-REGION-WISE COLORS (matching main map pattern with light→dark on selection)
          // Region color map: NW=teal, NC=blue, NE=purple, SW=red, SC=amber/gold, SE=brown
          const kamalRegionColorMap = {
            nw: { light: '#b2dfdb', dark: '#00695c', border: '#004d40', borderLight: '#00897b' }, // Teal
            nc: { light: '#bbdefb', dark: '#0d47a1', border: '#01579b', borderLight: '#1976d2' }, // Blue
            ne: { light: '#d1c4e9', dark: '#4527a0', border: '#311b92', borderLight: '#673ab7' }, // Purple
            sw: { light: '#ffcdd2', dark: '#c62828', border: '#b71c1c', borderLight: '#f44336' }, // Red
            sc: { light: '#fff9c4', dark: '#f9a825', border: '#f57f17', borderLight: '#fbc02d' }, // Amber/Gold
            se: { light: '#d7ccc8', dark: '#4e342e', border: '#3e2723', borderLight: '#795548' }  // Brown
          };

          // Lookup district's sub-region using its id from kamalOfficialDistricts
          const getKamalDistrictRegion = (canonical) => {
            if (typeof subRegionDistricts === 'undefined') return null;
            const off = window.kamalOfficialDistricts.find(d => d.canonical === canonical);
            if (!off) return null;
            const did = off.id;
            for (const [reg, ids] of Object.entries(subRegionDistricts)) {
              if (reg === 'fh') continue; // skip foothill group
              if (ids.includes(did)) return reg;
            }
            return null;
          };

          const getDistrictStyle = (dName) => {
            const canonical = window.kamalNormalizeDistrict(dName);
            const isSel = window._kwiz.districts.some(x => window.kamalNormalizeDistrict(x) === canonical);
            const region = getKamalDistrictRegion(canonical);
            const colors = region ? kamalRegionColorMap[region] : { light: '#e0e7ff', dark: '#3730a3', border: '#312e81', borderLight: '#6366f1' };
            return {
              fillColor: isSel ? colors.dark : colors.light,
              fillOpacity: isSel ? 0.72 : 0.35,
              color: isSel ? colors.border : colors.borderLight,
              weight: isSel ? 2.4 : 1.0
            };
          };

          // 1. Load Inner District Boundaries (Thin Blue Lines)
          fetch('data/bihar_districts_wgs84.json')
            .then(res => res.json())
            .then(data => {
              if (!window._kwiz.mapInstance) return;

              const geoLayer = L.geoJSON(data, {
                style: (feature) => {
                  const canonical = window.kamalNormalizeDistrict(feature.properties);
                  return getDistrictStyle(canonical);
                },
                onEachFeature: (feature, layer) => {
                  const canonical = window.kamalNormalizeDistrict(feature.properties);
                  window._kwiz.districtLayers[canonical] = layer;
                  if (feature.properties.district) {
                    window._kwiz.districtLayers[feature.properties.district.toLowerCase()] = layer;
                  }
                  if (feature.properties.raw_name) {
                    window._kwiz.districtLayers[feature.properties.raw_name.toLowerCase()] = layer;
                  }

                  const off = window.kamalOfficialDistricts.find(d => d.canonical === canonical);
                  const labelText = off ? `${off.hindi} (${canonical})` : canonical;
                  layer.bindTooltip(labelText, { direction: 'center', permanent: false, className: 'district-map-label' });

                  layer.on({
                    click: (e) => {
                      if (e && e.originalEvent && e.originalEvent.target && typeof e.originalEvent.target.blur === 'function') {
                        try { e.originalEvent.target.blur(); } catch(err){}
                      }
                      if (document.activeElement && typeof document.activeElement.blur === 'function') {
                        try { document.activeElement.blur(); } catch(err){}
                      }
                      window._kwizToggleDist(canonical);
                    },
                    mousedown: (e) => {
                      if (e && e.originalEvent && typeof e.originalEvent.preventDefault === 'function') {
                        e.originalEvent.preventDefault();
                      }
                    },
                    mouseover: () => {
                      const isSel = window._kwiz.districts.some(x => window.kamalNormalizeDistrict(x) === canonical);
                      if (!isSel) {
                        const region = getKamalDistrictRegion(canonical);
                        const colors = region ? kamalRegionColorMap[region] : { borderLight: '#6366f1' };
                        layer.setStyle({ fillOpacity: 0.55, weight: 1.8, color: colors.borderLight });
                      }
                    },
                    mouseout: () => {
                      const isSel = window._kwiz.districts.some(x => window.kamalNormalizeDistrict(x) === canonical);
                      if (!isSel) {
                        layer.setStyle(getDistrictStyle(canonical));
                      }
                    }
                  });
                }
              }).addTo(km);

              window._kwiz.geoJsonLayer = geoLayer;
              try {
                km.fitBounds(geoLayer.getBounds(), { padding: [15, 15] });
              } catch(e){}

              // 2. Load Outer Boundary (Bold Black Outline ONLY on state perimeter)
              fetch('data/bihar_state_outline.json')
                .then(r => r.json())
                .then(stateData => {
                  if (!window._kwiz.mapInstance) return;
                  L.geoJSON(stateData, {
                    interactive: false,
                    style: {
                      color: '#0f172a',     // Bold Black Outer Boundary
                      weight: 3.5,          // Prominent perimeter
                      opacity: 1.0,
                      fill: false
                    }
                  }).addTo(km);
                })
                .catch(err => {
                  console.warn("Could not load bihar_state_outline.json:", err);
                });
            })
            .catch(err => {
              console.warn("Could not load bihar_districts_wgs84.json fallback:", err);
            });

          setTimeout(() => km.invalidateSize(), 250);
        }, 120);
      });
    }
  };

  // ── Render 2-Column Hindi/English District Cards ──
  window._kwizRenderDistrictCardsHtml = function() {
    const sel = window._kwiz.districts;
    const filter = (window._kwiz.searchFilter || '').trim().toLowerCase();
    
    return window.kamalOfficialDistricts
      .filter(d => {
        if (!filter) return true;
        return d.name.toLowerCase().includes(filter) ||
               d.hindi.toLowerCase().includes(filter) ||
               d.canonical.toLowerCase().includes(filter);
      })
      .map(d => {
        const isSel = sel.some(x => window.kamalNormalizeDistrict(x) === d.canonical);
        return `
          <div class="district-card-label ${isSel ? 'is-selected' : ''}" id="kwcard_${d.id}"
            onclick="window._kwizToggleDist('${d.canonical}')"
            style="cursor:pointer; user-select:none;">
            <input type="checkbox" ${isSel ? 'checked' : ''} style="accent-color:#6366f1; cursor:pointer; pointer-events:none; flex-shrink:0;">
            <span style="pointer-events:none; flex:1; line-height:1.3;">${d.hindi} (${d.name})</span>
          </div>`;
      }).join('');
  };

  // ── Toggle District smoothly with Map & List Sync ──
  window._kwizToggleDist = function(dInput) {
    const target = window.kamalNormalizeDistrict(dInput);
    const idx = window._kwiz.districts.findIndex(x => window.kamalNormalizeDistrict(x) === target);
    if (idx >= 0) window._kwiz.districts.splice(idx, 1);
    else window._kwiz.districts.push(target);

    const isSel = window._kwiz.districts.some(x => window.kamalNormalizeDistrict(x) === target);

    // Update GeoJSON polygon if available across all aliases
    if (window._kwiz.districtLayers) {
      Object.keys(window._kwiz.districtLayers).forEach(k => {
        if (window.kamalNormalizeDistrict(k) === target) {
          window._kwiz.districtLayers[k].setStyle({
            fillColor: isSel ? '#6366f1' : '#93c5fd',
            fillOpacity: isSel ? 0.68 : 0.08,
            color: isSel ? '#1e1b4b' : '#2563eb',
            weight: isSel ? 2.2 : 1.0
          });
        }
      });
    }

    // Update district grid DOM
    const gridDiv = document.getElementById('kwizDistrictGrid');
    if (gridDiv) gridDiv.innerHTML = window._kwizRenderDistrictCardsHtml();

    // Update badge
    const badge = document.getElementById('kwizDistBadge');
    if (badge) {
      badge.textContent = window._kwiz.districts.length > 0 
        ? window._kwiz.districts.length + ' Selected' 
        : 'All Bihar (None selected)';
    }
  };

  // ── Search Filter ──
  window._kwizFilterDistricts = function(val) {
    window._kwiz.searchFilter = val;
    const gridDiv = document.getElementById('kwizDistrictGrid');
    if (gridDiv) gridDiv.innerHTML = window._kwizRenderDistrictCardsHtml();
  };

  // ── Regional Presets ──
  window._kwizSelectRegionPreset = function(regKey) {
    const div = window.kamalRegionalDivisions[regKey];
    if (!div) return;
    window._kwiz.districts = div.districts.map(d => window.kamalNormalizeDistrict(d));
    
    // Update map polygons
    if (window._kwiz.districtLayers) {
      Object.keys(window._kwiz.districtLayers).forEach(k => {
        const canonicalK = window.kamalNormalizeDistrict(k);
        const isSel = window._kwiz.districts.some(d => window.kamalNormalizeDistrict(d) === canonicalK);
        window._kwiz.districtLayers[k].setStyle({
          fillColor: isSel ? '#6366f1' : '#93c5fd',
          fillOpacity: isSel ? 0.68 : 0.08,
          color: isSel ? '#1e1b4b' : '#2563eb',
          weight: isSel ? 2.2 : 1.0
        });
      });
    }

    const gridDiv = document.getElementById('kwizDistrictGrid');
    if (gridDiv) gridDiv.innerHTML = window._kwizRenderDistrictCardsHtml();
    const badge = document.getElementById('kwizDistBadge');
    if (badge) badge.textContent = window._kwiz.districts.length + ' Selected (' + div.label + ')';
  };

  window._kwizSelectAllDist = function(all) {
    window._kwiz.districts = all ? window.kamalOfficialDistricts.map(d => d.canonical) : [];
    if (window._kwiz.districtLayers) {
      Object.keys(window._kwiz.districtLayers).forEach(k => {
        window._kwiz.districtLayers[k].setStyle({
          fillColor: all ? '#6366f1' : '#93c5fd',
          fillOpacity: all ? 0.68 : 0.08,
          color: all ? '#1e1b4b' : '#2563eb',
          weight: all ? 2.2 : 1.0
        });
      });
    }
    const gridDiv = document.getElementById('kwizDistrictGrid');
    if (gridDiv) gridDiv.innerHTML = window._kwizRenderDistrictCardsHtml();
    const badge = document.getElementById('kwizDistBadge');
    if (badge) badge.textContent = all ? 'All 38 Selected' : 'All Bihar (None selected)';
  };

  // ── Toggle Color in Step 2 ──
  window._kwizToggleColor = function(c) {
    if (c === 'all') {
      window._kwiz.colors = [];
    } else {
      const idx = window._kwiz.colors.indexOf(c);
      if (idx >= 0) window._kwiz.colors.splice(idx, 1);
      else window._kwiz.colors.push(c);
    }
    renderStep();
  };

  // ── Toggle Phenomena in Step 3 ──
  window._kwizTogglePhenom = function(pid) {
    const idx = window._kwiz.phenom.indexOf(pid);
    if (idx >= 0) window._kwiz.phenom.splice(idx, 1);
    else window._kwiz.phenom.push(pid);
    renderStep();
  };

  window._kwizSetPhenomPreset = function(list) {
    window._kwiz.phenom = [...list];
    renderStep();
  };

  // ── Navigation ──
  window._kwizGoStep = function(targetStep) {
    if (window._kwiz.mapInstance) {
      try { window._kwiz.mapInstance.remove(); } catch(e){}
      window._kwiz.mapInstance = null;
    }
    window._kwiz.step = targetStep;
    renderStep();
  };

  window._kwizSkip = function() {
    if (window._kwiz.step < 2) {
      window._kwizGoStep(window._kwiz.step + 1);
    } else {
      window._kwizFinish();
    }
  };

  // ── Finish & Launch Bihar Warnings Split View / Chat Query ──
  window._kwizFinish = function() {
    const { districts, colors, phenom } = window._kwiz;
    let parts = [];

    if (districts.length > 0) {
      parts.push(districts.join(', '));
    }
    if (colors.length > 0) {
      parts.push(colors.join(' aur ') + ' warning');
    }
    if (phenom.length > 0) {
      const pNames = phenom.map(pid => {
        const found = window.kamalOfficialPhenomena.find(x => x.id === pid);
        return found ? found.name : pid;
      });
      parts.push(pNames.join(' aur '));
    }

    let query = '';
    if (parts.length === 0) {
      query = 'Total active warnings map bana do';
    } else if (districts.length > 0 && colors.length === 0 && phenom.length === 0) {
      query = `${districts.join(', ')} warnings map bana do`;
    } else {
      query = `${parts.join(' - ')} warnings map bana do`;
    }

    // Filter matching records from live database
    const pool = (window.aiAssistantRecords && window.aiAssistantRecords.length) ? window.aiAssistantRecords : (window._calHeatmapAllRecords || window.allRecords || []);
    const matchingRecords = pool.filter(r => {
      // District match
      let distOk = true;
      if (districts.length > 0) {
        const dStr = (r.district || r.districts_en || r.districts || '').toLowerCase();
        distOk = districts.some(d => dStr.includes(d.toLowerCase()));
      }

      // Color match
      let colorOk = true;
      if (colors.length > 0) {
        const s = (r.severity_level || r.warning_level || '').toLowerCase();
        colorOk = colors.some(c => s.includes(c));
      }

      // Phenomena match
      let phenOk = true;
      if (phenom.length > 0) {
        const p = (r.phenomenon || r.phenomena || r.phenomena_en || '').toLowerCase();
        phenOk = phenom.some(pid => {
          if (pid === 'thunderstorm') return p.includes('thunder') || p.includes('garjan');
          if (pid === 'lightning') return p.includes('lightning') || p.includes('vajra') || p.includes('bijli');
          if (pid === 'hail') return p.includes('hail') || p.includes('ola');
          if (pid === 'rain') return p.includes('rain') || p.includes('barish') || p.includes('varsha');
          if (pid === 'gusty_wind') return p.includes('wind') || p.includes('squall') || p.includes('aandhi');
          if (pid === 'fog') return p.includes('fog') || p.includes('kohra');
          return p.includes(pid);
        });
      }

      return distOk && colorOk && phenOk;
    });

    const onApplyCallback = window._kwiz ? window._kwiz.onApply : null;
    window._kwizClose(true);

    if (typeof onApplyCallback === 'function') {
      onApplyCallback({
        districts,
        colors,
        phenom,
        matchingRecords,
        query
      });
      return;
    }

    // 1. Close chatbot window if open so the Calendar Heatmap Player has full visibility
    const win = document.getElementById('aiChatbotWindow');
    if (win && win.style.display !== 'none' && win.style.transform !== 'translateX(100%)') {
      window.toggleChatbot();
    }

    // 2. OPEN THE FULL BIHAR WARNINGS PLAYER (EXACTLY LIKE CALENDAR HEATMAP!)
    window.openKamalBiharWarningsPlayer(matchingRecords, query);

    // 3. Keep the query prepared in chat input silently for when user manually opens chat
    const inp = document.getElementById('aiChatbotInput');
    if (inp) inp.value = query;
  };

  renderStep();
};

// ══════════════════════════════════════════════════════════════════════════════
// ── 3. BIHAR WARNINGS SPLIT-VIEW VIEWER (EXACTLY AS CALENDAR HEATMAP DAY PLAYER) ──
// ══════════════════════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════════════════════
// ── 3. FULL "WARNING CALENDAR HEATMAP" PLAYER FOR SEARCH RESULTS RECORDS ──
// ══════════════════════════════════════════════════════════════════════════════
window.openKamalBiharWarningsPlayer = function(records, queryTitle) {
  const pool = (records && records.length > 0) ? records : (window.aiAssistantRecords || []);
  const titleText = queryTitle || 'Search Results';

  // 1. If native Warning Calendar Heatmap Player exists on this page (e.g. warning_records.html)
  if (typeof window.openCalDayPlayerWithRecords === 'function' && document.getElementById('calDayPlayerOverlay')) {
    window.openCalDayPlayerWithRecords(pool, titleText);
    return;
  }

  // 2. Otherwise ensure the identical #calDayPlayerOverlay is dynamically injected with full animation player
  window._ensureCalDayPlayerDomInjected();
  if (typeof window._runDynamicCalDayPlayer === 'function') {
    window._runDynamicCalDayPlayer(pool, titleText);
  }
};

// Helper to inject the exact Calendar Day Player HTML and CSS if not present on page
window._ensureCalDayPlayerDomInjected = function() {
  if (document.getElementById('calDayPlayerOverlay')) return;

  const styleEl = document.createElement('style');
  styleEl.id = 'dynamicCalPlayerStyles';
  styleEl.textContent = `
    #calDayPlayerOverlay {
      display: none; position: fixed; inset: 0;
      background: rgba(15, 23, 42, 0.78); z-index: 250000 !important;
      backdrop-filter: blur(8px); align-items: center; justify-content: center; padding: 16px;
    }
    #calDayPlayerOverlay.open { display: flex !important; }
    #calDayPlayerPanel {
      background: #ffffff; border-radius: 20px;
      box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.4);
      width: min(1320px, 98vw); height: min(92vh, 880px);
      display: flex; flex-direction: column; overflow: hidden; position: relative;
      animation: calPlayerSlideIn 0.28s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes calPlayerSlideIn {
      from { transform: scale(0.96) translateY(20px); opacity: 0; }
      to   { transform: scale(1) translateY(0); opacity: 1; }
    }
    #calDayPlayerHeader {
      background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #9333ea 100%);
      color: #ffffff; padding: 12px 20px; display: flex; justify-content: space-between; align-items: center;
      flex-shrink: 0; gap: 14px; box-shadow: 0 4px 16px rgba(79, 70, 229, 0.25); z-index: 10;
    }
    .cal-player-brand { display: flex; align-items: center; gap: 12px; }
    .cal-player-icon-box {
      width: 38px; height: 38px; border-radius: 10px; background: rgba(255, 255, 255, 0.18);
      display: flex; align-items: center; justify-content: center; font-size: 18px; color: #fff;
    }
    .cal-player-title-text h3 { margin: 0; font-size: 16px; font-weight: 800; color: #fff; display: flex; align-items: center; gap: 8px; }
    .cal-player-title-text small { font-size: 11px; opacity: 0.85; font-weight: 500; display: block; margin-top: 2px; }
    .cal-badge-pill {
      background: rgba(255, 255, 255, 0.22); padding: 3px 10px; border-radius: 999px;
      font-size: 11px; font-weight: 700; border: 1px solid rgba(255, 255, 255, 0.25);
    }
    .cal-view-modes { display: flex; background: rgba(0, 0, 0, 0.22); padding: 4px; border-radius: 12px; gap: 4px; }
    .cal-mode-btn {
      background: transparent; border: none; color: rgba(255, 255, 255, 0.78);
      padding: 6px 14px; border-radius: 8px; font-size: 12px; font-weight: 700; cursor: pointer;
      display: flex; align-items: center; gap: 6px; transition: all 0.2s ease;
    }
    .cal-mode-btn.active { background: #ffffff; color: #4f46e5; box-shadow: 0 2px 8px rgba(0,0,0,0.2); }
    .cal-header-actions { display: flex; align-items: center; gap: 8px; }
    .cal-icon-btn, #calDayPlayerClose {
      background: rgba(255, 255, 255, 0.18); border: 1px solid rgba(255, 255, 255, 0.25);
      color: #fff; width: 36px; height: 36px; border-radius: 50%; font-size: 16px; cursor: pointer;
      display: flex; align-items: center; justify-content: center; transition: all 0.2s;
    }
    .cal-icon-btn:hover, #calDayPlayerClose:hover { background: #ef4444; border-color: #ef4444; }
    #calDayPlayerControls {
      padding: 8px 14px; background: #f8fafc; border-bottom: 1px solid #e2e8f0;
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap; flex-shrink: 0; z-index: 5;
    }
    #calDayPlayBtn {
      background: linear-gradient(135deg, #10b981 0%, #059669 100%); border: none; color: #fff;
      padding: 8px 18px; border-radius: 999px; font-size: 13px; font-weight: 700; cursor: pointer;
      display: flex; align-items: center; gap: 7px; box-shadow: 0 2px 8px rgba(16, 185, 129, 0.3);
    }
    .cal-ctrl-btn {
      background: #ffffff; border: 1px solid #cbd5e1; color: #334155; width: 34px; height: 34px;
      border-radius: 8px; font-size: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center;
    }
    .cal-player-badge {
      font-size: 12px; font-weight: 800; color: #475569; background: #ffffff;
      padding: 6px 12px; border-radius: 999px; border: 1px solid #e2e8f0; display: flex; align-items: center; gap: 6px;
    }
    .cal-time-badge {
      font-size: 12px; font-weight: 800; color: #4f46e5; background: rgba(79, 70, 229, 0.1);
      padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(79, 70, 229, 0.2); display: flex; align-items: center; gap: 6px;
    }
    .cal-timeline-box { flex: 1; min-width: 160px; display: flex; flex-direction: column; gap: 3px; }
    #calDayPlayerProgress { width: 100%; accent-color: #6366f1; cursor: pointer; height: 6px; }
    .cal-timeline-sub { display: flex; justify-content: space-between; font-size: 10px; color: #94a3b8; font-weight: 600; }
    .cal-speed-group { display: flex; align-items: center; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 999px; padding: 2px; }
    .cal-speed-btn {
      background: transparent; border: none; font-size: 11px; font-weight: 700; color: #64748b;
      padding: 4px 8px; border-radius: 999px; cursor: pointer;
    }
    .cal-speed-btn.active { background: #6366f1; color: #fff; }
    #calDayPlayerBodyWrap { flex: 1; display: flex; position: relative; overflow: hidden; }
    #calDayMapContainer { flex: 1; position: relative; height: 100%; }
    #calDayPlayerMap { width: 100%; height: 100%; }
    #calDayPlayerBody {
      width: 440px; background: #f8fafc; border-left: 1px solid #e2e8f0;
      overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 10px; flex-shrink: 0;
    }
    .cal-player-card {
      background: #ffffff; border-radius: 12px; padding: 12px 14px;
      border: 1px solid #e2e8f0; border-left: 4px solid #ca8a04;
      box-shadow: 0 2px 6px rgba(0,0,0,0.03); cursor: pointer; transition: all 0.2s;
    }
    .cal-player-card:hover { transform: translateY(-2px); box-shadow: 0 6px 14px rgba(0,0,0,0.06); }
    .cal-player-card.is-active { border-color: #6366f1 !important; border-left-color: #6366f1 !important; background: #eff6ff !important; }
    #calDayMapHUD {
      position: absolute; bottom: 14px; right: 14px; z-index: 1000;
      background: rgba(15, 23, 42, 0.88); backdrop-filter: blur(10px);
      padding: 12px 14px; border-radius: 12px; color: #fff; max-width: 320px;
      box-shadow: 0 10px 25px rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.15);
    }
    .hud-badge { font-size: 10px; font-weight: 800; padding: 2px 8px; border-radius: 6px; text-transform: uppercase; }
  `;
  document.head.appendChild(styleEl);

  const overlayDiv = document.createElement('div');
  overlayDiv.id = 'calDayPlayerOverlay';
  overlayDiv.setAttribute('onclick', 'if(event.target===this)(window.closeCalDayPlayer?window.closeCalDayPlayer():window._closeDynCalPlayer())');
  overlayDiv.innerHTML = `
    <div id="calDayPlayerPanel">
      <!-- Header -->
      <div id="calDayPlayerHeader">
        <div class="cal-player-brand">
          <div class="cal-player-icon-box"><i class="fas fa-play-circle"></i></div>
          <div class="cal-player-title-text">
            <h3>
              <span id="calDayPlayerTitle">Bihar Warnings - Search Results</span>
              <span id="calDayTotalBadge" class="cal-badge-pill">0 Warnings</span>
            </h3>
            <small id="calDayPlayerSub"><i class="fas fa-history"></i> Geospatial Time-lapse &amp; Animation Player</small>
          </div>
        </div>

        <!-- View Mode Switcher -->
        <div class="cal-view-modes">
          <button type="button" id="calViewModeSplit" class="cal-mode-btn active" onclick="window._dynCalSwitchView('split')" title="Side-by-side Map and Details">
            <i class="fas fa-columns"></i> Split View
          </button>
          <button type="button" id="calViewModeMap" class="cal-mode-btn" onclick="window._dynCalSwitchView('map')" title="Interactive Bihar Map View">
            <i class="fas fa-map-marked-alt"></i> Map View
          </button>
          <button type="button" id="calViewModeList" class="cal-mode-btn" onclick="window._dynCalSwitchView('list')" title="List of Warning Cards">
            <i class="fas fa-list-ul"></i> List View
          </button>
        </div>

        <!-- Actions -->
        <div class="cal-header-actions">
          <button type="button" id="calDayPlayerClose" onclick="(window.closeCalDayPlayer?window.closeCalDayPlayer():window._closeDynCalPlayer())" title="Close (Esc)">&times;</button>
        </div>
      </div>

      <!-- Controls Bar -->
      <div id="calDayPlayerControls">
        <button type="button" id="calDayPlayBtn" onclick="window._dynCalTogglePlay()">
          <i class="fas fa-play" id="calDayPlayIcon"></i> Play All
        </button>
        <button type="button" class="cal-ctrl-btn" onclick="window._dynCalStepPrev()" title="Previous Warning">
          <i class="fas fa-step-backward"></i>
        </button>
        <button type="button" class="cal-ctrl-btn" onclick="window._dynCalStepNext()" title="Next Warning">
          <i class="fas fa-step-forward"></i>
        </button>
        <span class="cal-player-badge"><i class="fas fa-layer-group"></i> <span id="calDayCounter">0 / 0</span></span>
        <span id="calDayCurrentTimeBadge" class="cal-time-badge"><i class="far fa-clock"></i> --:--:--</span>

        <!-- Timeline Scrubber -->
        <div class="cal-timeline-box">
          <input type="range" id="calDayPlayerProgress" min="0" value="0" oninput="window._dynCalSeek(this.value)" />
          <div class="cal-timeline-sub">
            <span id="calTimeStart">00:00</span>
            <span style="font-weight:700; color:#6366f1;" id="calTimeCurrent">Step 0</span>
            <span id="calTimeEnd">23:59</span>
          </div>
        </div>

        <!-- Speed Group -->
        <div class="cal-speed-group">
          <span style="font-size:11px;font-weight:700;color:#64748b;padding:0 4px;">Speed:</span>
          <button type="button" class="cal-speed-btn" onclick="window._dynCalSetSpeed(1800, this)">0.5x</button>
          <button type="button" class="cal-speed-btn active" onclick="window._dynCalSetSpeed(900, this)">1x</button>
          <button type="button" class="cal-speed-btn" onclick="window._dynCalSetSpeed(450, this)">2x</button>
          <button type="button" class="cal-speed-btn" onclick="window._dynCalSetSpeed(250, this)">3x</button>
        </div>
      </div>

      <!-- Body Wrap (Map + List) -->
      <div id="calDayPlayerBodyWrap">
        <div id="calDayMapContainer">
          <div id="calDayPlayerMap"></div>
          <!-- Floating Live HUD on Map -->
          <div id="calDayMapHUD">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span id="calHudBadge" class="hud-badge" style="background:#f97316;">ORANGE</span>
              <span id="calHudTime" style="font-size:11px; opacity:0.8;"><i class="far fa-clock"></i> --:--</span>
            </div>
            <div id="calHudPhen" style="font-size:13px; font-weight:700; margin-bottom:4px;">
              <i class="fas fa-bolt" style="color:#f59e0b;margin-right:6px;"></i>Warning Details
            </div>
            <div style="font-size:11.5px; opacity:0.9;">
              <b>Districts:</b> <span id="calHudDistList" style="color:#38bdf8;">--</span>
            </div>
          </div>
        </div>
        <div id="calDayPlayerBody"></div>
      </div>
    </div>`;

  document.body.appendChild(overlayDiv);
};

// State and Animation logic for Dynamic Player
window._dynCalState = {
  records: [],
  index: 0,
  isPlaying: false,
  timer: null,
  speed: 900,
  map: null,
  districtLayers: {},
  outerLayer: null
};

window._closeDynCalPlayer = function() {
  if (typeof calDayPause === 'function') {
    try { calDayPause(); } catch(e){}
  }
  const overlay = document.getElementById('calDayPlayerOverlay');
  if (overlay) {
    overlay.classList.remove('open');
    overlay.style.display = 'none';
  }
  if (window._dynCalState && window._dynCalState.timer) {
    clearInterval(window._dynCalState.timer);
    window._dynCalState.timer = null;
  }
  if (window._dynCalState) window._dynCalState.isPlaying = false;
  const playBtn = document.getElementById('calDayPlayBtn');
  if (playBtn) playBtn.innerHTML = '<i class="fas fa-play" id="calDayPlayIcon"></i> Play All';
};
window.closeCalDayPlayer = window._closeDynCalPlayer;

window._dynCalSwitchView = function(viewMode) {
  const mapContainer = document.getElementById('calDayMapContainer');
  const body = document.getElementById('calDayPlayerBody');
  document.querySelectorAll('.cal-mode-btn').forEach(b => b.classList.remove('active'));
  
  if (viewMode === 'map') {
    if (mapContainer) mapContainer.style.display = 'block';
    if (body) body.style.display = 'none';
    document.getElementById('calViewModeMap')?.classList.add('active');
  } else if (viewMode === 'list') {
    if (mapContainer) mapContainer.style.display = 'none';
    if (body) { body.style.display = 'flex'; body.style.width = '100%'; }
    document.getElementById('calViewModeList')?.classList.add('active');
  } else {
    // split view
    if (mapContainer) mapContainer.style.display = 'block';
    if (body) { body.style.display = 'flex'; body.style.width = '440px'; }
    document.getElementById('calViewModeSplit')?.classList.add('active');
  }
  if (window._dynCalState.map) {
    setTimeout(() => window._dynCalState.map.invalidateSize(), 150);
  }
};

window._dynCalSetSpeed = function(speedMs, btn) {
  window._dynCalState.speed = speedMs;
  document.querySelectorAll('.cal-speed-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  if (window._dynCalState.isPlaying) {
    clearInterval(window._dynCalState.timer);
    window._dynCalState.timer = setInterval(window._dynCalStepNext, window._dynCalState.speed);
  }
};

window._dynCalTogglePlay = function() {
  if (window._dynCalState.isPlaying) {
    clearInterval(window._dynCalState.timer);
    window._dynCalState.timer = null;
    window._dynCalState.isPlaying = false;
    const playBtn = document.getElementById('calDayPlayBtn');
    if (playBtn) playBtn.innerHTML = '<i class="fas fa-play" id="calDayPlayIcon"></i> Play All';
  } else {
    window._dynCalState.isPlaying = true;
    const playBtn = document.getElementById('calDayPlayBtn');
    if (playBtn) playBtn.innerHTML = '<i class="fas fa-pause" id="calDayPlayIcon"></i> Pause';
    window._dynCalState.timer = setInterval(window._dynCalStepNext, window._dynCalState.speed);
  }
};

window._dynCalStepPrev = function() {
  const len = window._dynCalState.records.length;
  if (len === 0) return;
  window._dynCalState.index = (window._dynCalState.index - 1 + len) % len;
  window._dynCalApplyStep();
};

window._dynCalStepNext = function() {
  const len = window._dynCalState.records.length;
  if (len === 0) return;
  window._dynCalState.index = (window._dynCalState.index + 1) % len;
  window._dynCalApplyStep();
};

window._dynCalSeek = function(val) {
  window._dynCalState.index = parseInt(val, 10) || 0;
  window._dynCalApplyStep();
};

window._dynCalApplyStep = function() {
  const recs = window._dynCalState.records;
  const idx = window._dynCalState.index;
  const rec = recs[idx];
  if (!rec) return;

  // Counter & scrubber
  const counter = document.getElementById('calDayCounter');
  if (counter) counter.textContent = `${idx + 1} / ${recs.length}`;
  const progress = document.getElementById('calDayPlayerProgress');
  if (progress) progress.value = idx;
  const timeCurrent = document.getElementById('calTimeCurrent');
  if (timeCurrent) timeCurrent.textContent = `Step ${idx + 1}`;

  const timeStr = rec.issue_time ? String(rec.issue_time).replace('T', ' ') : 'Live Now';
  const timeBadge = document.getElementById('calDayCurrentTimeBadge');
  if (timeBadge) timeBadge.innerHTML = `<i class="far fa-clock"></i> ${timeStr}`;

  // HUD
  const hudBadge = document.getElementById('calHudBadge');
  const hudTime = document.getElementById('calHudTime');
  const hudPhen = document.getElementById('calHudPhen');
  const hudDistList = document.getElementById('calHudDistList');

  const sev = (rec.severity_level || rec.warning_level || rec.level || 'Warning').toUpperCase();
  let col = '#eab308';
  if (sev.includes('RED')) col = '#ef4444';
  else if (sev.includes('ORANGE')) col = '#f97316';

  if (hudBadge) { hudBadge.textContent = sev; hudBadge.style.background = col; }
  if (hudTime) hudTime.innerHTML = `<i class="far fa-clock"></i> ${timeStr}`;
  if (hudPhen) hudPhen.innerHTML = `<i class="fas fa-bolt" style="color:#f59e0b;margin-right:6px;"></i>${rec.phenomenon || rec.phenomena_en || 'Weather Warning'}`;
  const dStr = rec.district || rec.districts_en || rec.districts || 'All Bihar';
  if (hudDistList) hudDistList.textContent = dStr;

  // Highlight active card
  document.querySelectorAll('.cal-player-card').forEach(c => c.classList.remove('is-active'));
  const activeCard = document.getElementById('dynCard_' + idx);
  if (activeCard) {
    activeCard.classList.add('is-active');
    activeCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // Highlight map districts
  const warnedDists = dStr.toLowerCase().split(/[,/]+/).map(s => s.trim()).filter(Boolean);
  Object.entries(window._dynCalState.districtLayers).forEach(([dKey, layer]) => {
    const isWarned = warnedDists.some(wd => dKey.includes(wd) || wd.includes(dKey));
    if (isWarned) {
      layer.setStyle({ fillColor: col, fillOpacity: 0.8, color: '#1e1b4b', weight: 2.2 });
    } else {
      layer.setStyle({ fillColor: '#93c5fd', fillOpacity: 0.08, color: '#2563eb', weight: 1.0 });
    }
  });
};

window._runDynamicCalDayPlayer = function(records, titleText) {
  const overlay = document.getElementById('calDayPlayerOverlay');
  if (!overlay) return;

  const sorted = [...(records || [])];
  sorted.sort((a, b) => {
    const ta = String(a.issue_time || a.date || "");
    const tb = String(b.issue_time || b.date || "");
    return ta.localeCompare(tb);
  });

  window._dynCalState.records = sorted;
  window._dynCalState.index = 0;

  // Update title & badges
  const titleEl = document.getElementById('calDayPlayerTitle');
  if (titleEl) titleEl.textContent = `Bihar Warnings - ${titleText}`;
  const totalBadge = document.getElementById('calDayTotalBadge');
  if (totalBadge) totalBadge.textContent = `${sorted.length} Warnings`;
  const counter = document.getElementById('calDayCounter');
  if (counter) counter.textContent = sorted.length > 0 ? `1 / ${sorted.length}` : '0 / 0';
  const progress = document.getElementById('calDayPlayerProgress');
  if (progress) {
    progress.min = 0;
    progress.max = Math.max(0, sorted.length - 1);
    progress.value = 0;
  }

  // Populate cards
  const body = document.getElementById('calDayPlayerBody');
  if (body) {
    body.innerHTML = sorted.map((r, i) => {
      const sev = (r.severity_level || r.warning_level || r.level || 'Warning').toLowerCase();
      let borderCol = '#ca8a04';
      let badgeBg = '#eab308';
      let badgeText = '#1e293b';
      if (sev.includes('red') || sev.includes('lal')) { borderCol = '#ef4444'; badgeBg = '#dc2626'; badgeText = '#ffffff'; }
      else if (sev.includes('orange') || sev.includes('narangi')) { borderCol = '#f97316'; badgeBg = '#ea580c'; badgeText = '#ffffff'; }

      const time = r.issue_time ? String(r.issue_time).replace('T', ' ') : 'Live Now';
      const valid = r.valid_until ? (' → ' + String(r.valid_until).replace('T', ' ')) : '';
      const phen = r.phenomenon || r.phenomena_en || r.phenomena || 'Weather Warning';
      const dists = r.district || r.districts_en || r.districts || 'All Bihar';
      const blocks = r.blocks_covered || r.blocks_en || r.blocks || '';
      const action = r.action || r.advice_en || r.guidance_en || '';

      return `
        <div class="cal-player-card ${i === 0 ? 'is-active' : ''}" id="dynCard_${i}" onclick="window._dynCalSeek(${i})"
          style="border-left-color:${borderCol};">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span style="background:${badgeBg}; color:${badgeText}; font-size:10px; font-weight:800; padding:2px 8px; border-radius:6px; text-transform:uppercase;">
              ${sev.toUpperCase()}
            </span>
            <span style="font-size:11px; font-weight:600; color:#64748b;">
              <i class="far fa-clock"></i> ${time}${valid}
            </span>
            <span style="font-size:10px; font-weight:700; color:#94a3b8;">#${i+1}</span>
          </div>
          <div style="font-size:13.5px; font-weight:700; color:#1e293b; margin-bottom:4px;">
            <i class="fas fa-bolt" style="color:#f59e0b; margin-right:5px;"></i>${phen}
          </div>
          <div style="font-size:12px; color:#475569;">
            <b>Districts:</b> <span style="color:#0284c7; font-weight:600;">${dists}</span>
          </div>
          ${blocks ? `<div style="font-size:11px; color:#64748b; margin-top:2px;"><b>Blocks:</b> ${blocks}</div>` : ''}
          ${action ? `<div style="font-size:11px; color:#059669; background:#ecfdf5; padding:3px 7px; border-radius:6px; margin-top:5px;"><b>Guideline:</b> ${action}</div>` : ''}
        </div>`;
    }).join('');
  }

  // Open overlay
  overlay.style.zIndex = '250000';
  overlay.style.display = 'flex';
  overlay.classList.add('open');

  // Initialize Map
  setTimeout(() => {
    if (!window.L) return;
    if (window._dynCalState.map) {
      try { window._dynCalState.map.remove(); } catch(e){}
      window._dynCalState.map = null;
    }

    const km = L.map('calDayPlayerMap', { zoomControl: true, attributionControl: false }).setView([25.75, 85.8], 7.5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(km);
    window._dynCalState.map = km;
    window._dynCalState.districtLayers = {};

    // 1. Load Inner District Polygons with Thin Blue border
    fetch('data/bihar_districts_wgs84.json')
      .then(r => r.json())
      .then(data => {
        const geoLayer = L.geoJSON(data, {
          style: {
            fillColor: '#93c5fd',
            fillOpacity: 0.08,
            color: '#2563eb', // Thin Blue Inner Boundary
            weight: 1.0
          },
          onEachFeature: (feature, layer) => {
            const rawD = feature.properties.district || feature.properties.raw_name || '';
            const canonical = rawD.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
            window._dynCalState.districtLayers[canonical.toLowerCase()] = layer;
            layer.bindTooltip(canonical, { direction: 'center', permanent: false, className: 'district-map-label' });
          }
        }).addTo(km);

        try { km.fitBounds(geoLayer.getBounds(), { padding: [15, 15] }); } catch(e){}

        // 2. Load Outer Boundary with Bold Black stroke
        fetch('data/bihar_state_outline.json')
          .then(r2 => r2.json())
          .then(stateData => {
            L.geoJSON(stateData, {
              interactive: false,
              style: {
                color: '#0f172a', // Bold Black Outer Boundary
                weight: 3.5,
                opacity: 1.0,
                fill: false
              }
            }).addTo(km);
          })
          .catch(() => {});

        // Step to frame 0
        window._dynCalApplyStep();
      })
      .catch(e => console.warn(e));

    km.invalidateSize();
  }, 120);
};


// Save chat history before page unload
window.addEventListener('beforeunload', () => {
    const msgsDiv = document.getElementById('aiChatbotMessages');
    if (msgsDiv) {
        sessionStorage.setItem('kamalChatHistory', msgsDiv.innerHTML);
    }
});


// ── Automatically Initialize & Inject KAMAL UI on Page Load ──
(function() {
  function init() {
    if (typeof window.injectKAMALUI === 'function') {
      window.injectKAMALUI();
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

// Escape key listener for Calendar Player overlay
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const overlay = document.getElementById('calDayPlayerOverlay');
    if (overlay && (overlay.classList.contains('open') || overlay.style.display === 'flex')) {
      if (typeof window.closeCalDayPlayer === 'function') {
        window.closeCalDayPlayer();
      } else if (typeof window._closeDynCalPlayer === 'function') {
        window._closeDynCalPlayer();
      }
    }
  }
});
