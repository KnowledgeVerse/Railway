# DEPLOYMENT GUIDE — KV RAILWAY (Cloudflare Pages + KV)

Production Domain: `https://railway.thekvworld.com`  
Parent Brand: `https://thekvworld.com`

---

## 1. Prerequisites
- Cloudflare account with `thekvworld.com` DNS managed on Cloudflare
- Node.js `v20+` and `wrangler` (`npx wrangler login`)
- Authorized Indian Railways API Provider credentials (`RAILWAY_API_URL`, `RAILWAY_API_KEY`)

---

## 2. Create Cloudflare KV Namespace (`RAILWAY_CACHE`)
```powershell
npx wrangler kv namespace create RAILWAY_CACHE
```
Copy the returned `id` and update `wrangler.toml`:
```toml
[[kv_namespaces]]
binding = "RAILWAY_CACHE"
id = "<YOUR_KV_NAMESPACE_ID>"
```

---

## 3. Configure Environment Variables & Secrets
In **Cloudflare Dashboard → Pages → kv-railway → Settings → Environment variables**:

### Encrypted Secrets (Production & Preview)
- `RAILWAY_API_KEY`: `<YOUR_SECRET_API_KEY>`
- `RAILWAY_API_URL`: `<YOUR_AUTHORIZED_PROVIDER_ENDPOINT>`

### Plaintext Variables
- `CACHE_TTL_SECONDS`: `300` (allowed range `300`–`600`)
- `ENABLE_DEMO_FALLBACK`: `true`
- `CORS_ALLOW_ORIGINS`: `https://railway.thekvworld.com,https://thekvworld.com`

*(For local testing on port `8040`, copy `.dev.vars.example` to `.dev.vars` and run `npm run dev:cf`.)*

---

## 4. Deploy to Cloudflare Pages
- **Build command:** *(none — static HTML/CSS/ES6 JS)*
- **Build output directory:** `.`
- **Functions directory:** `functions/` (auto-detected by Cloudflare Pages)

Or deploy via CLI:
```powershell
npx wrangler pages deploy . --project-name kv-railway
```

---

## 5. Custom Domain & SSL (`railway.thekvworld.com`)
1. Go to **Cloudflare Pages → kv-railway → Custom domains → Set up a custom domain**.
2. Enter `railway.thekvworld.com`.
3. Confirm the CNAME record points to `kv-railway.pages.dev` with **Proxied (Orange Cloud)** enabled and SSL/TLS mode set to **Full (strict)**.
