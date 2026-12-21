/**
 * Master configuration for KV RailRadar Pro & Nowcast-inspired Map Customization.
 * ALL tile layers use 100% free, zero-API-key providers (zero CARTO watermarks).
 * All local GeoJSON paths match exact filesystem casing (Linux/Cloudflare safe).
 */

export const DEFAULT_MAP_VIEW = {
  india: { center: [22.9734, 78.6569], zoom: 5 },
  bihar: { center: [25.6, 85.6], zoom: 7 },
  patna: { center: [25.595, 85.12], zoom: 11 },
};

export const BASE_LAYERS = [
  {
    key: 'solid',
    label: 'Solid / Clear',
    type: 'solid',
    url: '',
    attribution: '',
    maxZoom: 20,
  },
  {
    key: 'street',
    label: 'Street',
    type: 'tile',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
  {
    key: 'satellite',
    label: 'Satellite',
    type: 'tile',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    maxZoom: 19,
  },
  {
    key: 'hybrid',
    label: 'Hybrid',
    type: 'group',
    urls: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    ],
    attribution: 'Tiles &copy; Esri',
    maxZoom: 19,
  },
  {
    key: 'light',
    label: 'Light Theme',
    type: 'tile',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    maxZoom: 16,
  },
  {
    key: 'dark',
    label: 'Dark Matter',
    type: 'tile',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Dark Gray Canvas',
    maxZoom: 16,
  },
  {
    key: 'positron',
    label: 'Positron (Gray)',
    type: 'tile',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Light Gray Canvas',
    maxZoom: 16,
  },
  {
    key: 'topo',
    label: 'OpenTopoMap',
    type: 'tile',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: 'Map data: &copy; OpenStreetMap, SRTM | &copy; OpenTopoMap',
    maxZoom: 17,
  },
  {
    key: 'terrain',
    label: 'Google Terrain',
    type: 'tile',
    url: 'https://{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}',
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    attribution: 'Google Terrain',
    maxZoom: 20,
  },
];

export const OVERLAY_TILE_URLS = {
  hillshade:
    'https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}',
  darkLabels:
    'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
  lightLabels:
    'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
};

export const SOLID_BG_SWATCHES = [
  '#071426',
  '#ffffff',
  '#e0f2fe',
  '#bae6fd',
  '#dcfce7',
  '#fef9c3',
  '#f3e8ff',
  '#f1f5f9',
  '#64748b',
];

export const GLOW_SWATCHES = [
  '#38bdf8',
  '#00e5ff',
  '#10b981',
  '#f59e0b',
  '#a855f7',
  '#f43f5e',
  '#ffffff',
];

export const BORDER_SWATCHES = [
  '#94a3b8',
  '#0f172a',
  '#00e5ff',
  '#1e3a8a',
  '#b91c1c',
  '#047857',
  '#ffffff',
];

export const DEFAULT_BOUNDARY_SETTINGS = {
  focusScope: 'india', // 'india' | 'bihar'
  outerDimming: 18, // 0..85 %
  glowIntensity: 25, // 0..100 % (balanced so train chevrons POP sharply)
  glowColor: '#38bdf8',
  outerBorderColor: '#94a3b8',
  outerBorderWidth: 1.5,
  innerBorderColor: '#475569',
  innerBorderWidth: 0.9,
};

export const DEFAULT_OVERLAY_SETTINGS = {
  graticule: false,
  graticuleStep: 2.0,
  hillshade: false,
  hillshadeOpacity: 40,
  topLabels: true,
  terminator: false,
  radarRings: false,
};

/**
 * Exact paths to user's Geojson/ directory (never rename source files).
 */
export const GEOJSON_LAYER_CONFIGS = {
  india_states: {
    key: 'india_states',
    label: 'India States',
    shortLabel: 'India',
    url: './Geojson/India/INDIA-states.geojso.geojson',
    sizeLabel: '0.75 MB',
    geometryType: 'polygon',
    color: '#94a3b8',
    opacity: 0.65,
    weight: 1.2,
    fillOpacity: 0.02,
    defaultVisible: true,
  },
  railways: {
    key: 'railways',
    label: 'Railways (All India)',
    shortLabel: 'Railways',
    url: './Geojson/India/INDIAN_RAILWAYS.geojson',
    sizeLabel: '6.28 MB',
    geometryType: 'line',
    color: '#94a3b8',
    opacity: 0.45,
    weight: 0.9,
    fillOpacity: 0,
    defaultVisible: false,
  },
  india_districts: {
    key: 'india_districts',
    label: 'India Districts',
    shortLabel: 'IN Districts',
    url: './Geojson/India/INDIA_DISTRICTS.geojson',
    sizeLabel: '2.89 MB',
    geometryType: 'polygon',
    color: '#64748b',
    opacity: 0.48,
    weight: 0.7,
    fillOpacity: 0.01,
    defaultVisible: false,
  },
  india_subdistricts: {
    key: 'india_subdistricts',
    label: 'India Sub-Districts',
    shortLabel: 'IN Sub-Dist',
    url: './Geojson/India/INDIAN_SUB_DISTRICTS.geojson',
    sizeLabel: '7.44 MB',
    geometryType: 'polygon',
    color: '#475569',
    opacity: 0.4,
    weight: 0.5,
    fillOpacity: 0.01,
    defaultVisible: false,
  },
  bihar_districts: {
    key: 'bihar_districts',
    label: 'Bihar Districts',
    shortLabel: 'Bihar Dist',
    url: './Geojson/Bihar/bihar_districts.geojson',
    sizeLabel: '5.76 MB',
    geometryType: 'polygon',
    color: '#cbd5e1',
    opacity: 0.75,
    weight: 1.2,
    fillOpacity: 0.04,
    defaultVisible: false,
  },
  bihar_subdistricts: {
    key: 'bihar_subdistricts',
    label: 'Bihar Sub-Districts',
    shortLabel: 'Bihar Sub-Dist',
    url: './Geojson/Bihar/BIHAR_SUBDISTRICTS.geojson',
    sizeLabel: '0.62 MB',
    geometryType: 'polygon',
    color: '#f59e0b',
    opacity: 0.65,
    weight: 0.9,
    fillOpacity: 0.03,
    defaultVisible: false,
  },
};

export const RAILWAY_GAUGE_COLORS = {
  BG: { label: 'Broad Gauge (BG)', color: '#38bdf8' },
  MG: { label: 'Meter Gauge (MG)', color: '#f59e0b' },
  MTG: { label: 'Metro Gauge (MTG)', color: '#a855f7' },
  NG: { label: 'Narrow Gauge (NG)', color: '#ec4899' },
};

/**
 * 10 Train Categories matching railradar.in "Map Details" Legend.
 */
export const TRAIN_CATEGORIES = [
  { key: 'vande_bharat', label: 'Vande Bharat', color: '#F97316' },
  { key: 'rajdhani_duronto', label: 'Rajdhani / Duronto', color: '#EF4444' },
  { key: 'superfast', label: 'Superfast Express', color: '#3B82F6' },
  { key: 'express_mail', label: 'Express / Mail', color: '#14B8A6' },
  { key: 'garib_rath', label: 'Garib Rath / Humsafar', color: '#E11D48' },
  { key: 'jan_shatabdi', label: 'Jan Shatabdi', color: '#DC2626' },
  { key: 'suburban_emu', label: 'Suburban / EMU', color: '#22C55E' },
  { key: 'passenger', label: 'Passenger', color: '#EAB308' },
  { key: 'special', label: 'Special Trains', color: '#EC4899' },
  { key: 'other', label: 'Other', color: '#94A3B8' },
];

export function getCategoryMeta(categoryKey) {
  return (
    TRAIN_CATEGORIES.find((c) => c.key === categoryKey) ??
    TRAIN_CATEGORIES[TRAIN_CATEGORIES.length - 1]
  );
}

/**
 * Clearly-marked sample corridor markers across India (including dense Bihar/Patna corridor).
 * Clicking any train fetches real live schedule/route/telemetry from RailRadar v1 APIs.
 */
export const SAMPLE_CORRIDOR_TRAINS = [
  // Vande Bharat
  { trainNo: '22436', name: 'Vande Bharat Exp (NDLS-BSB)', category: 'vande_bharat', lat: 26.45, lng: 80.33, heading: 108, delay: 0, station: 'CNB' },
  { trainNo: '22348', name: 'Patna - Howrah Vande Bharat', category: 'vande_bharat', lat: 25.18, lng: 86.10, heading: 122, delay: 4, station: 'KIUL' },
  { trainNo: '20901', name: 'Mumbai - Gandhinagar Vande Bharat', category: 'vande_bharat', lat: 21.17, lng: 72.83, heading: 350, delay: 0, station: 'ST' },
  { trainNo: '20607', name: 'Chennai - Mysuru Vande Bharat', category: 'vande_bharat', lat: 12.97, lng: 77.60, heading: 265, delay: 0, station: 'SBC' },
  { trainNo: '20171', name: 'Rani Kamalapati - NZM Vande Bharat', category: 'vande_bharat', lat: 25.44, lng: 78.57, heading: 352, delay: 2, station: 'JHS' },
  { trainNo: '22229', name: 'CSMT - Madgaon Vande Bharat', category: 'vande_bharat', lat: 17.65, lng: 73.32, heading: 175, delay: 0, station: 'CHI' },
  // Rajdhani / Duronto
  { trainNo: '12309', name: 'Tejas Rajdhani Exp (RJPB-NDLS)', category: 'rajdhani_duronto', lat: 25.44, lng: 81.85, heading: 278, delay: 2, station: 'PRYJ' },
  { trainNo: '12951', name: 'Mumbai Tejas Rajdhani', category: 'rajdhani_duronto', lat: 22.31, lng: 73.18, heading: 15, delay: 0, station: 'BRC' },
  { trainNo: '12273', name: 'Howrah - New Delhi Duronto', category: 'rajdhani_duronto', lat: 25.60, lng: 85.14, heading: 274, delay: 18, station: 'PNBE' },
  { trainNo: '12424', name: 'Dibrugarh Rajdhani Exp', category: 'rajdhani_duronto', lat: 25.42, lng: 86.13, heading: 82, delay: 10, station: 'BGS' },
  { trainNo: '12301', name: 'Howrah Rajdhani Exp', category: 'rajdhani_duronto', lat: 23.69, lng: 86.95, heading: 300, delay: 0, station: 'ASN' },
  { trainNo: '22691', name: 'Bengaluru Rajdhani Exp', category: 'rajdhani_duronto', lat: 17.39, lng: 78.49, heading: 355, delay: 6, station: 'SC' },
  // Superfast Express
  { trainNo: '12393', name: 'Sampoorna Kranti SF Exp', category: 'superfast', lat: 25.28, lng: 83.12, heading: 270, delay: 0, station: 'DDU' },
  { trainNo: '12368', name: 'Vikramshila SF Express', category: 'superfast', lat: 25.52, lng: 85.48, heading: 102, delay: 14, station: 'BKP' },
  { trainNo: '12303', name: 'Poorva SF Express', category: 'superfast', lat: 24.49, lng: 86.70, heading: 315, delay: 12, station: 'JSME' },
  { trainNo: '12553', name: 'Vaishali SF Express', category: 'superfast', lat: 26.76, lng: 83.37, heading: 268, delay: 11, station: 'GKP' },
  { trainNo: '12627', name: 'Karnataka SF Express', category: 'superfast', lat: 17.68, lng: 75.91, heading: 350, delay: 8, station: 'SUR' },
  { trainNo: '12723', name: 'Telangana SF Express', category: 'superfast', lat: 21.14, lng: 79.09, heading: 355, delay: 5, station: 'NGP' },
  { trainNo: '12801', name: 'Purushottam SF Express', category: 'superfast', lat: 24.79, lng: 84.99, heading: 272, delay: 17, station: 'GAYA' },
  { trainNo: '12417', name: 'Prayagraj SF Express', category: 'superfast', lat: 26.12, lng: 80.78, heading: 290, delay: 0, station: 'FTP' },
  { trainNo: '12903', name: 'Golden Temple Mail', category: 'superfast', lat: 24.88, lng: 75.56, heading: 18, delay: 7, station: 'SGZ' },
  { trainNo: '12621', name: 'Tamil Nadu SF Express', category: 'superfast', lat: 14.44, lng: 79.99, heading: 350, delay: 0, station: 'NLR' },
  { trainNo: '12925', name: 'Paschim SF Express', category: 'superfast', lat: 30.73, lng: 76.78, heading: 325, delay: 4, station: 'CDG' },
  { trainNo: '12860', name: 'Gitanjali SF Express', category: 'superfast', lat: 21.25, lng: 81.63, heading: 255, delay: 12, station: 'R' },
  // Express / Mail
  { trainNo: '12839', name: 'Howrah - Chennai Mail', category: 'express_mail', lat: 20.27, lng: 85.84, heading: 215, delay: 15, station: 'BBS' },
  { trainNo: '13005', name: 'Howrah - Amritsar Mail', category: 'express_mail', lat: 26.85, lng: 80.95, heading: 295, delay: 9, station: 'LKO' },
  { trainNo: '15658', name: 'Brahmaputra Mail', category: 'express_mail', lat: 26.18, lng: 91.74, heading: 255, delay: 22, station: 'GHY' },
  { trainNo: '16382', name: 'Kanyakumari Express', category: 'express_mail', lat: 12.97, lng: 77.59, heading: 185, delay: 0, station: 'SBC' },
  { trainNo: '13201', name: 'Patna - LTT Janata Exp', category: 'express_mail', lat: 25.57, lng: 84.35, heading: 262, delay: 14, station: 'BXR' },
  { trainNo: '13131', name: 'Kolkata - Patna Express', category: 'express_mail', lat: 25.47, lng: 85.72, heading: 280, delay: 19, station: 'BARH' },
  { trainNo: '15909', name: 'Avadh Assam Express', category: 'express_mail', lat: 25.86, lng: 85.78, heading: 270, delay: 21, station: 'SPJ' },
  { trainNo: '14055', name: 'Brahmaputra Mail (UP)', category: 'express_mail', lat: 25.24, lng: 87.00, heading: 268, delay: 16, station: 'BGP' },
  { trainNo: '15028', name: 'Maurya Express', category: 'express_mail', lat: 25.98, lng: 84.72, heading: 285, delay: 11, station: 'CPR' },
  { trainNo: '18626', name: 'Hatia - Purnia Court Exp', category: 'express_mail', lat: 25.60, lng: 85.22, heading: 95, delay: 6, station: 'PNC' },
  // Garib Rath / Humsafar
  { trainNo: '12203', name: 'Saharsa - Amritsar Garib Rath', category: 'garib_rath', lat: 26.12, lng: 85.39, heading: 270, delay: 16, station: 'MFP' },
  { trainNo: '12909', name: 'BDTS - NZM Garib Rath', category: 'garib_rath', lat: 25.21, lng: 75.86, heading: 15, delay: 6, station: 'KOTA' },
  { trainNo: '22460', name: 'B V Dham Humsafar Exp', category: 'garib_rath', lat: 25.51, lng: 85.88, heading: 105, delay: 8, station: 'MKA' },
  { trainNo: '12501', name: 'Kolkata - Agartala Garib Rath', category: 'garib_rath', lat: 24.83, lng: 92.78, heading: 135, delay: 4, station: 'SCL' },
  // Jan Shatabdi
  { trainNo: '12365', name: 'Patna - Ranchi Jan Shatabdi', category: 'jan_shatabdi', lat: 24.79, lng: 85.00, heading: 175, delay: 3, station: 'GAYA' },
  { trainNo: '12051', name: 'Mumbai - Madgaon Jan Shatabdi', category: 'jan_shatabdi', lat: 16.99, lng: 73.31, heading: 180, delay: 0, station: 'RN' },
  { trainNo: '12023', name: 'Howrah - Patna Jan Shatabdi', category: 'jan_shatabdi', lat: 25.17, lng: 86.09, heading: 288, delay: 5, station: 'LKR' },
  // Suburban / EMU / MEMU (Dense Patna/Bihar corridor)
  { trainNo: '63213', name: 'Patna - Ara MEMU', category: 'suburban_emu', lat: 25.603, lng: 85.137, heading: 265, delay: 0, station: 'PNBE' },
  { trainNo: '63234', name: 'Buxar - Patna MEMU', category: 'suburban_emu', lat: 25.56, lng: 84.88, heading: 82, delay: 5, station: 'BTA' },
  { trainNo: '63220', name: 'Ara - Patna MEMU', category: 'suburban_emu', lat: 25.575, lng: 84.96, heading: 80, delay: 0, station: 'DNR' },
  { trainNo: '63210', name: 'Patna - Deoghar MEMU', category: 'suburban_emu', lat: 25.50, lng: 85.62, heading: 105, delay: 7, station: 'HTZ' },
  { trainNo: '63262', name: 'Patna - Gaya MEMU', category: 'suburban_emu', lat: 25.25, lng: 85.00, heading: 185, delay: 2, station: 'JHD' },
  { trainNo: '63501', name: 'Burdwan - Asansol MEMU', category: 'suburban_emu', lat: 23.52, lng: 87.32, heading: 285, delay: 0, station: 'DGR' },
  { trainNo: '63208', name: 'Patna - Jasidih MEMU', category: 'suburban_emu', lat: 25.58, lng: 85.30, heading: 95, delay: 4, station: 'FUT' },
  // Passenger
  { trainNo: '53204', name: 'Danapur - Jhajha Fast Passenger', category: 'passenger', lat: 25.605, lng: 85.165, heading: 95, delay: 23, station: 'RJPB' },
  { trainNo: '53211', name: 'Patna - Sasaram Passenger', category: 'passenger', lat: 25.58, lng: 85.04, heading: 260, delay: 14, station: 'DNR' },
  { trainNo: '58181', name: 'Tatanagar - Bilaspur Passenger', category: 'passenger', lat: 22.80, lng: 86.18, heading: 240, delay: 25, station: 'TATA' },
  { trainNo: '55015', name: 'Chhapra - Gorakhpur Passenger', category: 'passenger', lat: 26.22, lng: 84.36, heading: 300, delay: 18, station: 'SV' },
  // Special Trains
  { trainNo: '02391', name: 'Patna - Anand Vihar Special', category: 'special', lat: 25.56, lng: 84.66, heading: 270, delay: 35, station: 'ARA' },
  { trainNo: '09043', name: 'Bandra - Gorakhpur Special', category: 'special', lat: 23.26, lng: 77.41, heading: 45, delay: 28, station: 'BPL' },
  { trainNo: '03255', name: 'Patna - Chandigarh Special', category: 'special', lat: 26.02, lng: 82.89, heading: 295, delay: 19, station: 'AY' },
  // Other
  { trainNo: '19037', name: 'Avadh Express', category: 'other', lat: 26.80, lng: 75.81, heading: 92, delay: 19, station: 'JP' },
  { trainNo: '18184', name: 'Buxar - Tatanagar Exp', category: 'other', lat: 25.59, lng: 85.09, heading: 90, delay: 9, station: 'PWS' },
];
