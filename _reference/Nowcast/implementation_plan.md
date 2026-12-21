# SWFC Patna Advanced Maps - Implementation Plan

Namaste! 🙏 You have laid out an incredible, highly professional roadmap for a meteorological warning system. Ye sabhi features **"Advanced Mode"** (matlab native Leaflet map layers, flashing icons, APIs, aur heatmaps) mein implement kiye jaa sakte hain, bina kisi iframe ke.

Yahan ek detailed technical plan hai ki hum aapke `maps.html` me in 8 features ko natively kaise integrate karenge. 

## User Review Required

> [!IMPORTANT]
> Yeh plan kaafi advanced Leaflet mapping, live API fetching, aur data parsing involve karta hai. Kripya is plan ko padhein aur "Proceed" par click karein agar aap chahte hain ki main iska code likhna shuru karu.

## Open Questions

> [!WARNING]
> 1. **Data Sources (APIs):** Kuch sources jaise **Bihar Mausam Sewa Kendra (BMSK) ARG Data** aur **IMD Agromet Advisory** ke liye aapke paas API endpoint (URL) hona chahiye. Agar abhi nahi hai, toh main ek "mock API/JSON" structure bana dunga jisse baad me aap real URL se replace kar sakein.
> 2. **CWC River Data:** CWC ka official API sometimes CORS (Cross-Origin) issue deta hai direct browser se. Agar aisa hua, toh hume RSS feed parse karna padega ya ek free proxy use karni padegi. Kya ye acceptable hai?

---

## Proposed Advanced Features List & Feasibility

Main in sabhi ko aapke map par native layers ke roop me add karunga. Main aapke `maps.html` me ek naya **"Advanced Live Data"** dropdown/panel banaunga taki UI clean rahe.

### 1. Real-time Lightning Tracker (High Priority) ⚡
- **Approach:** Blitzortung ka public data / RainViewer ka lightning endpoint fetch karenge.
- **Implementation:** Leaflet par custom `L.circleMarker` banayenge. Jaise hi naya strike aayega, map par ek flashing/pulsating animation hoga aur dhire dhire fade out hoke heatmap ban jayega. 

### 2. River Flood Level Gauge (High Priority) 🌊
- **Approach:** CWC (Central Water Commission) stations ke coordinates aur dummy live data setup karenge (kyuki open CORS API CWC ka direct browser me hard hai). Main aisi structure banaunga jahan real CWC JSON integrate ho sake.
- **Implementation:** Bihar ki major rivers (Ganga, Kosi, Gandak) par gauge stations ke markers banenge. 
- **Color Coding:** 🟢 Normal, 🟡 Alert, 🔴 Danger (based on warning levels). Popup me live water level aur danger level dikhega.

### 3. Live Rainfall Accumulation (ARG) 🌧️
- **Approach:** ARG stations ka data plot karenge. (Main iske liye ek placeholder JSON function setup karunga jisme aap apna BMSK/IMD API link daal sakenge).
- **Implementation:** Custom colored circles jo 1hr/3hr/24hr ki baarish ko colors (Green -> Yellow -> Red -> Purple) me darshayega.

### 4. Air Quality Index (AQI) 🏭
- **Approach:** OpenAQ API ya `api.data.gov.in` (CPCB) ka free API use karenge.
- **Implementation:** Bihar ke major monitoring stations par colored badges (Good, Satisfactory, Poor, Severe) plot honge.

### 5. Dense Fog Advisory Layer (Medium Priority) 🌫️
- **Approach:** Satellite imagery overlay using standard Web Map Services (WMS) ya bounding box. Main ek IMD/Mosdac wms style layer set karunga agar available ho.

### 6. Heatwave Index / Feels-Like (WBGT) 🌡️
- **Approach:** Javascript me **Wet Bulb Globe Temperature (WBGT)** calculate karne ka formula lagayenge. OpenWeather API ya dummy grid data use karenge testing ke liye.
- **Implementation:** Ek visual color code layer banayenge jo extreme heat danger zones ko dark red/purple me dikhayega.

### 7. Earthquake Feed (NCS / USGS) 🌍
- **Approach:** USGS ka live GeoJSON feed (har minute update hone wala).
- **Implementation:** Map par pulsating circles (jaise water drops). Magnitude ke hisaab se circle ka size bada hoga. Agar M3.0+ Bihar/Nepal border (bbox) ke andar hai, toh screen par ek **Live Alert Popup/Toast** bajega.

### 8. Crop Weather Advisory Widget 🌾
- **Approach:** Aapke map screen ke bottom-right me ek sliding panel widget banayenge.
- **Implementation:** Ye widget district click karne par us district ki Krishi Salah (Advisory) text dikhayega (abhi dummy data ke sath, jise aap real DB se link kar sakte hain).

---

## Proposed Changes (Code Architecture)

Main aane wale changes in files me karunga:

#### [MODIFY] `d:\Lal Kamal Project\SWFC\Nowcast_Warning_SWFC\maps.html`
- **UI Additions:** `mapsTopBar` me ek naya "🚨 Live Alerts & Data" dropdown add karunga.
- **Map Layers:** Leaflet map object me naye `L.layerGroup()` (e.g. `earthquakeLayer`, `lightningLayer`, `riverGaugeLayer`) initialize karunga.
- **Styles:** Flashing CSS animations (`@keyframes pulse`) add karunga earthquake aur lightning ke liye.
- **Widget:** Crop Advisory aur Earthquake alerts ke liye HTML/CSS popup toast add karunga.

#### [NEW] `d:\Lal Kamal Project\SWFC\Nowcast_Warning_SWFC\js\advanced-layers.js` (Optional)
- Code ko clean rakhne ke liye agar zaroorat padi toh main naye API fetch logic ko is separate JS file me daal dunga. Ya fir seedha `maps.html` ke script tag me hi add karunga agar chota hua toh.

## Verification Plan
1. **API Integration:** Browser console me network tab verify karunga ki USGS Earthquake GeoJSON feed aur AQI data perfectly load ho raha hai.
2. **Layer Toggles:** Check karunga ki jab hum dropdown se layers on/off karte hain, toh map par native Leaflet markers appear/disappear hote hain.
3. **Animations:** Verify karunga ki flashing red dots (earthquakes/lightning) visually acche dikh rahe hain aur performance down nahi kar rahe.
