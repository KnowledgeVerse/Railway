# PROJECT HANDOVER — KV RAILWAY

- **Application:** KV RAILWAY — Indian Railways Vacant Berth & Reservation Chart Visualizer
- **Parent Brand:** THE KV WORLD (`https://thekvworld.com`)
- **Production Domain:** `https://railway.thekvworld.com`
- **Frontend Stack:** Semantic HTML5, CSS3 (Midnight Railway Design System), Modular ES6 JavaScript
- **Backend Stack:** Cloudflare Pages Functions (`functions/api/chart.js`), Cloudflare KV (`RAILWAY_CACHE`)
- **Testing Stack:** Vitest + jsdom + `@testing-library/dom`

## Complete Module Inventory
- `index.html` — Semantic HTML5 entry shell
- `css/` — `tokens.css`, `base.css`, `layout.css`, `components.css`, `dashboard.css`, `coach.css`, `table.css`, `advanced.css`
- `js/config/` — `app.js` (brand/planned modules), `coaches.js` (`1A`, `2A`, `3A`, `3E`, `SL` physical layouts)
- `js/i18n/` — `en.js`, `hi.js`, `index.js`
- `js/state/` — `store.js` (pub/sub state manager)
- `js/services/` — `demoData.js`, `normalizer.js`, `apiClient.js`, `journeyPlanner.js`
- `js/modules/` — `header.js`, `search.js`, `datePicker.js`, `dashboard.js`, `dateAvailability.js`, `smartJourneyPanel.js`, `rakeComposition.js`, `coachVisualizer.js`, `vacantTable.js`, `exportService.js`, `routeTimeline.js`
- `functions/api/chart.js` — Cloudflare Pages Function (`GET /api/chart`)
- `wrangler.toml` & `.dev.vars.example` — Cloudflare Pages + KV config
- `docs/` — Full engineering, API, design system, deployment, and phase handover docs
- `tests/unit/` — `phase1.test.js` through `phase7.test.js`

## Local & Production Commands
- `npm run dev` — Static frontend server (`http://localhost:4173`)
- `npm run dev:cf` — Full-stack Cloudflare Pages local server (`http://localhost:8040`)
- `npm test` — Run all automated Vitest suites
- `npx wrangler pages deploy . --project-name kv-railway` — Deploy to Cloudflare Pages
