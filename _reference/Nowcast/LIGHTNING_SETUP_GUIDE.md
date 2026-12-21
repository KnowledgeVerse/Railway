# ⚡ Lightning Live Data Setup — Hostinger
## phpseclib Installation Guide

> **Kya karna hai:** IMD SFTP se real live lightning data fetch karne ke liye `phpseclib` library install karni hai.
> Yeh ek pure-PHP library hai — koi server extension ki zaroorat nahi, sirf `openssl` chahiye jo Hostinger par available hai.

---

## ✅ Step 1: Files Upload Karein (Hostinger File Manager)

Hostinger **File Manager** mein jaao:
`public_html → swfc → Nowcast_Warning_SWFC`

Yeh **2 files overwrite/upload** karein apne local PC se:

| File | Action |
|------|--------|
| `fetch_lightning.php` | ✅ Overwrite (naya version) |
| `composer.json` | ✅ Naya file upload karo |

> 📁 Local PC path: `D:\Lal Kamal Project\SWFC\Nowcast_Warning_SWFC\`

---

## ✅ Step 2: Composer Install Karo (Local PC par)

### 2a. Composer Download karo
Browser mein open karo aur `.exe` download karo:
```
https://getcomposer.org/Composer-Setup.exe
```
Double-click → Install (Next → Next → Finish)

### 2b. Composer Install Confirm karo
**Naya PowerShell** kholein (normal, admin nahi) aur chalao:
```powershell
composer --version
```
Output aana chahiye: `Composer version 2.x.x`

### 2c. phpseclib locally install karo
PowerShell mein:
```powershell
cd "D:\Lal Kamal Project\SWFC\Nowcast_Warning_SWFC"
composer install --no-dev --optimize-autoloader
```

Kuch minute lagenge. Jab complete ho jaye tab `vendor/` folder ban jayega local PC par.

---

## ✅ Step 3: Vendor Folder Zip Karo

PowerShell mein:
```powershell
Compress-Archive -Path "D:\Lal Kamal Project\SWFC\Nowcast_Warning_SWFC\vendor" -DestinationPath "D:\Lal Kamal Project\SWFC\Nowcast_Warning_SWFC\vendor.zip"
```

Isse `vendor.zip` file ban jayegi local PC par.

---

## ✅ Step 4: vendor.zip Hostinger Upload + Extract karo

1. Hostinger **File Manager** kholein
2. `public_html → swfc → Nowcast_Warning_SWFC` mein jaao
3. **Upload** button → `vendor.zip` select karo → Upload karo
4. Upload ke baad `vendor.zip` par **right-click** → **Extract** karein
5. `vendor/` folder wahan ban jayega

---

## ✅ Step 5: Verify karein

Browser mein yeh URL kholein:
```
https://biharmausam.com/swfc/Nowcast_Warning_SWFC/fetch_lightning.php
```

**Agar yeh JSON aata hai toh SUCCESS:**
```json
{
  "status": "real_data",
  "source": "phpseclib_sftp",
  "strokes": [...]
}
```

**Agar yeh aata hai toh kal ka IMD data nahi tha (normal):**
```json
{
  "status": "demo_fallback",
  "error": "IMD server data is older than 2 hours..."
}
```

---

## ⚠️ Zaroori Notes

- `vendor/` folder bahut bada ho sakta hai (~10-15 MB) — zip karke upload karna zaroori hai
- Ek baar `vendor/` upload hone ke baad isko dobara upload karne ki zaroorat nahi
- `data/` folder Hostinger par writable hona chahiye (File Manager mein 755 permissions set karein)
- Agar kabhi phpseclib update karni ho: local par `composer update` chalao, naya `vendor.zip` upload karo

---

## 🔧 Agar Kuch Kaam Na Kare

### Check karein live diagnosis:
```
https://biharmausam.com/swfc/Nowcast_Warning_SWFC/lightning_diagnose.php
```

### Files jo server par honi chahiye:
```
Nowcast_Warning_SWFC/
├── fetch_lightning.php       ✅ (naya version)
├── composer.json             ✅ (naya file)
├── vendor/                   ✅ (phpseclib library)
│   └── autoload.php
├── data/                     ✅ (writable folder)
│   └── live_lightning.json   (auto-generate hoga)
└── ...baaki files...
```

---

*Guide prepared: 2026-09-01 | IMD Lightning → biharmausam.com*
