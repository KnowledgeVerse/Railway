# ARCHITECTURE — KV RAILWAY

## 1. High-Level Layers (HTML / CSS / Modular ES6 JS)
1. **Presentation Layer (`index.html`, `css/`, `js/modules/`):**
   - Zero-build static HTML5 + CSS3 + ES6 module rendering.
   - XSS-safe DOM interpolation via `escapeHtml` (`js/utils/dom.js`).
2. **State & Internationalization (`js/state/store.js`, `js/i18n/`):**
   - Lightweight observable pub/sub store managing `dataMode`, `language` (`en` | `hi`), `query`, `chartData`, `selectedCoachName`, `selectedBerth`, and `error`.
3. **Service & Adapter Layer (`js/services/` — Phases 2 & 5):**
   - Runtime normalizer & validator ensuring all data conforms to the strict normalized chart contract.
4. **Edge Backend (`functions/api/chart.js` — Phase 6):**
   - Cloudflare Pages Function handling CORS, input validation, KV caching (`RAILWAY_CACHE`, 300–600s TTL), upstream timeout/rate-limit handling, and configurable fallback.
