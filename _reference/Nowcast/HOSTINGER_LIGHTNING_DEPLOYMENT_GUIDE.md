# ⚡ Lightning Dashboard — Hostinger Deployment Guide

# बिहार SWFC Lightning Intelligence System — होस्टिंगर पर Deploy करने की पूरी गाइड

---

## 📋 Overview (संक्षिप्त विवरण)

Lightning Dashboard system ये काम करता है:

- हर 1 मिनट में **ILDN (Indian Lightning Detection Network)** से live lightning data fetch करता है
- हर strike को **Bihar के 38 districts** में match करता है (Ray-Casting Algorithm)
- SQLite database (`lightning.sqlite`) में save करता है
- `lightning_records.html` dashboard पर live charts, stats, और table दिखाता है

### System Architecture on Hostinger:

```
Browser → lightning_records.html → JS (lightningRecords.js)
                                      ↓
                              api/get_lightning.php ←→ database/lightning.sqlite
                              api/get_lightning_stats.php ←→ database/lightning.sqlite
                                      ↑
                              api/cron_fetch_lightning.php (Cron Job - हर 1 मिनट)
                                      ↑
                              ILDN Server (https://ildn.in/imap-data.php)
```

---

## 🔧 Step-by-Step Deployment (कदम-दर-कदम)

---

### STEP 1: Files Upload करें

Hostinger hPanel → **File Manager** या **FTP** से ये सभी files upload करें:

```
📂 your-domain.com/public_html/
│
├── 📄 lightning_records.html          ← Dashboard page
├── 📂 js/
│   ├── 📄 lightningRecords.js         ← Dashboard controller
│   ├── 📄 sidebar_component.js        ← Sidebar navigation
│   └── 📄 districts.js                ← District data
├── 📂 api/
│   ├── 📄 db_config_lightning.php     ← SQLite connection config
│   ├── 📄 setup_lightning_db.php      ← Database auto-creator
│   ├── 📄 cron_fetch_lightning.php    ← Cron job script (ILDN fetcher)
│   ├── 📄 save_lightning.php          ← Strike save API
│   ├── 📄 get_lightning.php           ← Records query API
│   └── 📄 get_lightning_stats.php     ← Stats & charts API
├── 📂 data/
│   └── 📄 bihar_districts_wgs84.json ← Bihar district boundaries (GeoJSON)
├── 📂 database/
│   └── 📄 .htaccess                   ← Security (browser access block)
└── 📂 css/
    └── 📄 style.css                   ← Main stylesheet
```

> ⚠️ **Important:** `database/` folder ज़रूर upload करें, भले ही खाली हो।
> SQLite file (`lightning.sqlite`) अपने आप बन जाएगी Step 3 में।

---

### STEP 2: File Permissions Set करें

Hostinger hPanel → **File Manager** → Right-click → **Permissions**

| Folder/File          | Permission | क्यों                             |
| -------------------- | ---------- | --------------------------------- |
| `database/` folder   | **755**    | SQLite file create/write के लिए   |
| `database/.htaccess` | **644**    | Browser access block के लिए       |
| `data/` folder       | **755**    | GeoJSON read + cache write के लिए |
| `api/` folder        | **755**    | PHP scripts execute के लिए        |

**Command (SSH available हो तो):**

```bash
chmod 755 database/ data/ api/
chmod 644 database/.htaccess
```

---

### STEP 3: Database Setup (One-Time)

Browser में ये URL खोलें:

```
https://your-domain.com/api/setup_lightning_db.php
```

**Expected Output:**

- ✅ Table 'lightning_strokes' is ready.
- ✅ High-speed indexes created successfully.
- ✅ Table 'lightning_daily_stats' is ready.

> अगर error आए:
>
> - "could not find driver" → **Step 2A** (SQLite Enable) करें
> - "unable to open database" → `database/` folder की permission check करें

---

### STEP 2A: SQLite Extension Enable करें (अगर ज़रूरत हो)

Hostinger hPanel → **Advanced** → **PHP Configuration** → **Extensions** tab

इन extensions को enable करें (checkbox tick करें):

- [x] `pdo_sqlite`
- [x] `sqlite3`

**Save** करें और **Step 3** दोबारा try करें।

> **Note:** Hostinger के कुछ plans में ये by default enabled होता है।
> अगर PHP Configuration में ये option नहीं दिखे, तो Hostinger Support से contact करें।

---

### STEP 4: Cron Job Setup (Automatic Data Fetching)

Hostinger hPanel → **Advanced** → **Cron Jobs**

#### Option A: PHP CLI Command (Recommended)

```
Schedule: Every Minute (*/1 * * * *)

Command:
/usr/bin/php /home/u123456789/domains/your-domain.com/public_html/api/cron_fetch_lightning.php >> /dev/null 2>&1
```

#### Option B: wget HTTP Command (Alternative)

```
Schedule: Every Minute (*/1 * * * *)

Command:
/usr/bin/wget -q -O /dev/null "https://your-domain.com/api/cron_fetch_lightning.php" 2>&1
```

> ⚠️ **Important Replacements:**
>
> - `u123456789` → आपका Hostinger username (hPanel → Account Information में मिलेगा)
> - `your-domain.com` → आपका actual domain name (e.g., `biharmausam.com`)

---

### STEP 5: Verify करें कि Data Fetch हो रहा है

#### Test 1: Cron Script Manual Run

Browser में खोलें:

```
https://your-domain.com/api/cron_fetch_lightning.php
```

**Expected Response:**

```json
{
  "status": "success",
  "total_parsed": 8500,
  "new_inserted": 450,
  "bihar_strokes": 85,
  "execution_sec": 2.341,
  "timestamp_ist": "2026-09-09 14:30:00"
}
```

- `total_parsed` > 0 → ILDN se data mil raha hai ✅
- `new_inserted` > 0 → Database me save ho raha hai ✅
- `bihar_strokes` > 0 → Bihar ke districts match ho rahe hain ✅

#### Test 2: Stats API Check

```
https://your-domain.com/api/get_lightning_stats.php
```

#### Test 3: Records API Check

```
https://your-domain.com/api/get_lightning.php?state=Bihar&limit=5
```

#### Test 4: Dashboard Open करें

```
https://your-domain.com/lightning_records.html
```

Dashboard पर stat cards, charts, और table में data दिखना चाहिए! 🎉

---

## 🛡️ Security Checklist

| #   | Security Item                                                       | Status                   |
| --- | ------------------------------------------------------------------- | ------------------------ |
| 1   | `database/.htaccess` uploaded — browser से `.sqlite` download block | ✅ Already Done          |
| 2   | `cron_fetch_lightning.php` को public access से protect करना         | ⬜ Optional (नीचे देखें) |
| 3   | SQLite WAL mode enabled (concurrent reads)                          | ✅ Already Done          |
| 4   | Error messages production में hide                                  | ✅ Already Done          |

### Optional: Cron Script को Public Access से Protect करें

`api/cron_fetch_lightning.php` के top में ये code add करें (line 4 के बाद):

```php
// Block direct browser access — allow only CLI and cron
if (php_sapi_name() !== 'cli' && !isset($_GET['cron_key'])) {
    // Allow with secret key: ?cron_key=your-secret-key
    if (($_GET['cron_key'] ?? '') !== 'APNA_SECRET_KEY_YAHAN_RAKHEIN') {
        http_response_code(403);
        echo json_encode(["status" => "error", "message" => "Unauthorized"]);
        exit();
    }
}
```

Phir cron command में URL change karein:

```
/usr/bin/wget -q -O /dev/null "https://your-domain.com/api/cron_fetch_lightning.php?cron_key=APNA_SECRET_KEY_YAHAN_RAKHEIN" 2>&1
```

---

## 🔄 Local PC vs Hostinger — Kya Kya Alag Hai

| Feature          | Local PC                                       | Hostinger                                        |
| ---------------- | ---------------------------------------------- | ------------------------------------------------ |
| Data Fetcher     | `fetch_lightning.py` (Python)                  | `cron_fetch_lightning.php` (PHP Cron)            |
| Server           | `php -S localhost:8092`                        | Apache (automatic)                               |
| Database         | `database/lightning.sqlite`                    | Same path, auto-created                          |
| Dashboard URL    | `http://localhost:8092/lightning_records.html` | `https://your-domain.com/lightning_records.html` |
| Background Run   | `Run_Lightning_Background.vbs`                 | Cron Job (hPanel)                                |
| Python Required? | ✅ Yes                                         | ❌ No (PHP version use hota hai)                 |

---

## 🔧 Troubleshooting (Samasyaon Ka Samadhan)

### Problem 1: "could not find driver" Error

**Solution:** hPanel → PHP Configuration → Extensions → `pdo_sqlite` enable करें

### Problem 2: "unable to open database file"

**Solution:** `database/` folder ki permission `755` set karein:

```bash
chmod 755 /home/u123456789/domains/your-domain.com/public_html/database/
```

### Problem 3: Cron job चल रहा है लेकिन `new_inserted = 0`

**Solution:** Iska matlab data already exist karta hai (duplicate hash). Ye normal hai — pehli baar bahut data aata hai, phir sirf naye strikes insert hote hain.

### Problem 4: Dashboard pe data nahi dikh raha

**Solution:**

1. Check करें कि database file exist karti hai: `database/lightning.sqlite`
2. API manually test करें: `https://your-domain.com/api/get_lightning_stats.php`
3. Browser console (F12) me errors check करें

### Problem 5: ILDN server se data nahi aa raha

**Solution:**

1. Hostinger se `curl` extension enabled hai ya nahi check करें
2. `allow_url_fopen = On` hai ya nahi check करें (PHP Configuration)
3. ILDN server temporarily down ho sakta hai — cron job automatically retry karega next minute

### Problem 6: SQLite file bahut badi ho gayi

**Solution:** Purane records clean karein — terminal/SSH se:

```bash
cd /home/u123456789/domains/your-domain.com/public_html/
php -r "
\$pdo = new PDO('sqlite:database/lightning.sqlite');
\$pdo->exec(\"DELETE FROM lightning_strokes WHERE stroke_time < datetime('now', '-30 days')\");
\$pdo->exec('VACUUM');
echo 'Old records cleaned!';
"
```

---

## 📅 Deployment Checklist

Use this checklist when deploying:

- [ ] सभी files Hostinger पर upload किए
- [ ] `database/` folder create किया (permission 755)
- [ ] `database/.htaccess` upload किया
- [ ] `data/bihar_districts_wgs84.json` upload किया
- [ ] PHP Extensions: `pdo_sqlite` और `sqlite3` enable किए
- [ ] `setup_lightning_db.php` browser में run किया → tables created
- [ ] Cron Job set किया (हर 1 मिनट)
- [ ] `cron_fetch_lightning.php` manually browser में test किया
- [ ] `lightning_records.html` dashboard खोला → data दिख रहा है
- [ ] `maps.html` sidebar से Lightning Dashboard link काम कर रहा है

---

## 📞 Support

अगर कोई problem आए तो:

1. Browser console (F12 → Console tab) ka screenshot लें
2. API URLs को directly browser में test करें
3. Hostinger support से contact करें अगर PHP extension issue हो

---

_Last Updated: 09 September 2026_
_System: Bihar SWFC Lightning Intelligence Dashboard v1.0_
