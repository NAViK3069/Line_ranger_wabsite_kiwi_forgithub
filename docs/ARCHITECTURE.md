# สถาปัตยกรรม + กฎกันพัง (อ่านก่อนแก้โค้ด)

ภาพรวมสั้นอยู่ใน [README](../README.md) · การตั้งค่า/ความลับอยู่ใน [SETUP](SETUP.md) · ไฟล์นี้คือ **ทำไมถึงเป็นแบบนี้ และอะไรห้ามทำ**

## 1. ทรัพยากรที่จำกัดจริงๆ มีอย่างเดียว: โควตา Worker

| อะไร | เพดาน | หมดแล้วเป็นยังไง |
|---|---|---|
| Cloudflare Worker (`api.ranger-kiwi.com`) | **100,000 ครั้ง/วัน** (รีเซ็ต 07:00 น. ไทย) · นับทุกครั้ง แม้ไฟล์อยู่ใน edge cache | ตอบ 429 → แถบ "Worker เกินโควตา" · หน้าที่พึ่ง Worker โหลดไม่ขึ้น |
| GitHub Pages (หน้าเว็บ + `/data` + `/gameres`) | ไม่นับครั้ง (soft limit แบนด์วิดท์ 100 GB/เดือน) | — |
| rangers.lerico.net ตรงๆ | ไม่มีหัว CORS → ใช้ได้แค่ `<img>` ธรรมดา | — |

**กฎข้อ 1: หน้าเว็บสาธารณะต้องยิง Worker = 0 ครั้ง** (วัดล่าสุด 2026-12-04: ทุกหน้า 0 รวม gear-options / custom-video ฉากตัวอย่าง)
ที่ยังใช้ Worker โดยตั้งใจ: แอดมิน · `/res` (เบราว์เซอร์ไฟล์เกม) · Video Studio ตอนผู้ใช้เลือกเรนเจอร์/ฉากอื่นที่ไม่ได้ mirror

### ไฟล์เกมโหลดจากไหน (ลำดับที่ระบบเลือกให้เอง)

```
URL ไฟล์ของ lerico /res/<path>
  1. อยู่ใน window.__kiwiMirror (/gameres/res/_list.js) ?  → /gameres/res/<path> บนเว็บเรา (ฟรี · โดเมนเดียวกัน · canvas ไม่ taint)
  2. <img> ธรรมดา (ไม่มี crossOrigin)                   → rangers.lerico.net ตรง (ฟรี)
  3. fetch() / <img crossOrigin>                          → Worker (กินโควตา · จำเป็นเพราะต้องใช้หัว CORS)
```
- ตัวสลับ: `public/game-res.js` (ดัก `<img>.src` + `fetch`) · `src/lib/resMirror.ts` (รายชื่อโฟลเดอร์ `_index.txt` + เสียง `_raw/sounds`)
- รายการ mirror: `scripts/res-mirror.json` → `scripts/mirror-res.ts` ดาวน์โหลดตอน Deploy ทุกรอบ (ไม่เก็บใน git)
  - `files`: ไฟล์เดี่ยว (`{a,b}` ขยายได้) · `dirs`: ทั้งโฟลเดอร์ + รายชื่อไฟล์ (ใช้กับเรนเจอร์/ฉากที่ ANME ต้อง list โฟลเดอร์)
  - ดาวน์โหลดไม่ได้ = ไม่อยู่ในรายการ = กลับไปใช้ Worker ตามเดิม (deploy ไม่พัง)

### เพิ่มหน้า/ฟีเจอร์ใหม่ที่ใช้ไฟล์เกม — เช็คลิสต์
1. แค่โชว์รูป → `<img src={`${LERICO_ORIGIN}/res/...`}>` **ไม่ใส่ `crossOrigin`** (ใส่เมื่อจะวาดลง canvas แล้ว export เท่านั้น)
2. วาด canvas / fetch `.sam` `.plist` → เพิ่ม path ลง `scripts/res-mirror.json` (`files` หรือ `dirs`)
3. วัดผล: รัน `worker-dev` (wrangler dev :8787) แล้วเปิดหน้า → `preview_logs` ค้น `/lerico/` ต้องไม่มีบรรทัดใหม่
   (Resource Timing ของเบราว์เซอร์เก็บแค่ 250 รายการ หน้าใหญ่จะนับขาด — ใช้ log ของ Worker)
4. ข้อมูลเกม/ตาราง → อ่านจาก `/data/*.json` ที่ build สร้าง (`src/lib/staticApi.ts`) ไม่ยิง API ของ lerico จากเบราว์เซอร์

## 2. ชั้นของระบบ (ใครเรียกใครได้)

```
build (GitHub Actions, Node)          เบราว์เซอร์ (static)                    Worker
──────────────────────────           ───────────────────────                 ─────────
scripts/*.ts, src/server/api/*  ──►  public/data/*.json  ◄── src/lib/staticApi.ts
src/lib/gameData.ts (gamedata)       public/gameres/**   ◄── game-res.js / resMirror.ts
                                     src/app/**  ──────────────────────────► /lerico/res/*  (ทางสุดท้าย)
                                     src/lib/adminApi.ts ──────────────────► /api/admin/*   (หรือ GitHub API ตรงด้วย PAT)
```
- `src/server/`, `src/lib/db.ts`, `src/lib/gameData.ts` = **build เท่านั้น** ห้าม import จาก component ฝั่ง client
- ฟิลด์ใหม่ใน `/data` ต้องรัน Daily Data (`gh workflow run data.yml`) และฝั่ง client ต้องกันกรณีไม่มีฟิลด์ (ข้อมูลเก่ายังค้างอยู่ได้ 1 รอบ)
- `content/*.json` = ข้อมูลที่แอดมินแก้ (commit ผ่าน Worker หรือ PAT) → Deploy รันเอง

## 3. ความปลอดภัย — สิ่งที่มีอยู่และห้ามถอด

| ชั้น | กันอะไร | อยู่ที่ |
|---|---|---|
| Worker proxy รับแค่ `/res/<ไฟล์>` + API ในรายการ `LERICO_API` | ใช้ Worker เป็น open proxy / ยิง API สุ่ม | `worker/src/index.ts` `safeLericoPath` |
| ตรวจ path (`..`, `%2f`, ตัวควบคุม), ตัด query ที่ไม่รู้จัก, ไม่ตาม redirect ออกนอก lerico | หลุดโฟลเดอร์ / วางยา cache | `safeLericoPath`, `LERICO_QUERY_KEYS` |
| หัว `CSP: sandbox` + `nosniff` บนทุกไฟล์ที่ proxy | HTML/SVG จากต้นทางรันสคริปต์บนโดเมน api.* | `PROXY_HEADERS` |
| ล็อกอิน: จำกัด 5 ครั้ง/นาที/IP, เทียบรหัสเวลาคงที่, token HMAC 12 ชม., secret ไม่ครบ = ปิดแอดมิน | เดารหัส / ปลอม token | `loginAllowed`, `safeEqual`, `configured` |
| แอดมินเขียนได้แค่ `content/*.json` กับ `public/content-images/**` + ตรวจ JSON/ลิงก์ `javascript:`/magic bytes ของรูป | token หลุดแล้วโดนแก้ workflow/โค้ด | `isWritable`, `validateFile` (ฝั่ง PAT ใช้กฎเดียวกันใน `adminApi.ts`) |
| CSP แบบ `<meta>` (script จากโดเมนเราเท่านั้น, `object-src 'none'`, `base-uri`, `form-action`) | XSS โหลดสคริปต์ภายนอก | `src/app/layout.tsx` |
| `safeUrl()` ทุกลิงก์ที่มาจาก content | `javascript:` ใน href | `src/lib/safeUrl.ts` |
| mirror เขียน `_index.txt` ใหม่จากชื่อที่ผ่าน regex (ไม่เก็บ HTML ของ lerico) | HTML แปลกปลอมรันบนโดเมนเรา | `scripts/mirror-res.ts` |
| GitHub Actions pin ด้วย commit SHA | action ถูกแก้ย้อนหลัง | `.github/workflows/*.yml` |

**ห้าม:**
- `dangerouslySetInnerHTML` กับข้อมูลที่ไม่ใช่ของเราเอง (ตอนนี้มีที่เดียว: JSON-LD ใน layout)
- เปิด `/api/` ของ lerico ทั้งหมดใน Worker — เพิ่มทีละ pattern ใน `LERICO_API`
- ใส่ความลับใน `NEXT_PUBLIC_*` / ไฟล์ใน repo · commit อะไรจาก `LineRanger_Datamining/`
- เพิ่ม origin ใน `ALLOWED_ORIGINS` ที่ไม่ใช่ของเรา

**ความเสี่ยงที่ยังเหลือ (รู้ไว้):**
- `script-src 'unsafe-inline'` จำเป็นสำหรับ Next static export → ถ้ามี XSS จริง สคริปต์อ่าน `localStorage` ได้ (รวม PAT ของโหมดแอดมิน GitHub) — ใช้ PAT แบบ fine-grained repo เดียว อายุสั้น
- ใครก็ยิง `api.ranger-kiwi.com/lerico/res/...` รัวๆ ให้โควตาหมดได้ → ตั้ง **Cloudflare WAF Rate limiting rule** (แพลนฟรีได้ 1 กฎ · คำขอที่ WAF บล็อกไม่นับเป็นครั้งของ Worker) ดู SETUP 3.5

## 4. ก่อน push
```powershell
npx tsc --noEmit
```
```powershell
cd worker; npx tsc --noEmit; cd ..
```
- แก้ `worker/` → ต้อง `npx wrangler deploy` เอง (push ไม่ deploy Worker)
- `git pull --rebase origin main` ก่อน push เสมอ (หน้าแอดมิน commit ขึ้น main ได้ตลอด)
