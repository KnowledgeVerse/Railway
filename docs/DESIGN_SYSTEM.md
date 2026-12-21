# DESIGN SYSTEM — KV RAILWAY

## Midnight Railway Palette
- **Primary Background:** `#071426`
- **Secondary Surface:** `#0B1F3A`
- **Elevated Surface:** `#102A4D`
- **Electric Cyan (Primary Accent):** `#00E5FF`
- **Secondary Cyan:** `#19D9FF`
- **Amber Gold (Warning / Partial):** `#F59E0B`

## Berth Vacancy Status Semantics
- **FULL:** Electric Cyan / Emerald
- **PARTIAL:** Amber Gold (`#F59E0B`)
- **OCCUPIED:** Muted Navy / Slate
- **UNKNOWN:** Neutral Grey

## Typography
- **Display:** `Space Grotesk`
- **Body:** `Inter`
- **Monospace (Train Nos, Station Codes, Berth Numbers):** `JetBrains Mono`

## Surface Treatments
- Glassmorphism panels (`.glass-panel`) with `backdrop-filter: blur(14px)` and subtle cyan borders (`rgba(0, 229, 255, 0.16)`).
- Accessible `:focus-visible` cyan outlines (`2px solid #00E5FF`).
