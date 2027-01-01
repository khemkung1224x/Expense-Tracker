# Expense Tracker — บันทึกรายรับ-รายจ่ายผ่าน Google Sheets

เว็บแอปพลิเคชันบันทึกรายรับ-รายจ่ายส่วนบุคคล สร้างด้วย **React 19**, **Vite 8**, **TypeScript**, และ **Tailwind CSS v4** โดยใช้ **Google Sheets** (ผ่าน Google Apps Script) เป็นฐานข้อมูลส่วนตัว (Single Source of Truth) พร้อมรองรับการใช้งานแบบออฟไลน์ผ่าน `localStorage`

- **Live Web App:** https://expense-tracker-six-tan-76.vercel.app/
- **Privacy First (BYO Google Sheets):** ทุกคนสามารถใช้งานเว็บกลางร่วมกันได้โดย **ข้อมูลไม่ปะปนกัน** — เว็บจะเก็บ Web App URL ไว้เฉพาะในเบราว์เซอร์ (`localStorage`) ของแต่ละคน และบันทึกรายการลง Google Sheets ของผู้ใช้เอง 100%

---

## วิธีเริ่มต้นใช้งาน (เชื่อม Google Sheets ส่วนตัวของคุณ)

คุณสามารถใช้งานผ่านเว็บได้ทันทีโดยไม่ต้องติดตั้งโปรแกรมหรือสมัคร Vercel ทำตาม 4 ขั้นตอนด้านล่างเพียงครั้งเดียว:

1. **สร้าง Google Sheet ใหม่**
   - เปิด [Google Sheets](https://sheets.new) เพื่อสร้างสเปรดชีตเปล่าสำหรับเก็บข้อมูลของคุณเอง
2. **ติดตั้งโค้ด Google Apps Script (`Code.gs`)**
   - ในหน้า Google Sheet ไปที่เมนู **Extensions (ส่วนขยาย) → Apps Script**
   - เปิดหน้าเว็บ Expense Tracker → กดปุ่ม **ตั้งค่าชีต / Google Sheets** → แท็บ **โค้ด Code.gs** → กด **คัดลอกโค้ด**
   - นำไปวางแทนที่โค้ดเดิมทั้งหมดใน Apps Script แล้วกด **Save (บันทึก)**
3. **Deploy เป็น Web App**
   - กดปุ่ม **Deploy (ทำให้ใช้งานได้) → New deployment (การทำให้ใช้งานได้รายการใหม่)**
   - เลือกประเภทเป็น **Web app (เว็บแอป)**
   - ตั้งค่า:
     - **Execute as (ดำเนินการในฐานะ):** `Me` (ตัวฉัน)
     - **Who has access (ผู้ที่มีสิทธิ์เข้าถึง):** `Anyone` (ทุกคน)
   - กด **Deploy** และอนุญาตสิทธิ์ (Authorize access) จากนั้นคัดลอก **Web App URL** (`https://script.google.com/macros/s/.../exec`)
4. **เชื่อมต่อกับหน้าเว็บ**
   - กลับไปที่หน้าเว็บ Expense Tracker → เปิด **ตั้งค่า Google Sheets** → แท็บ **Web App URL**
   - วาง URL ของคุณแล้วกด **บันทึก** (หรือกด **ทดสอบการเชื่อมต่อ** เพื่อตรวจสอบ)

> **เคล็ดลับการใช้งานหลายเครื่อง:** หากต้องการใช้ทั้งบนคอมพิวเตอร์และมือถือ ให้คัดลอก Web App URL เดียวกันไปวางในหน้าตั้งค่าของแต่ละเครื่อง ข้อมูลทั้งหมดจะซิงก์กับ Google Sheet เดียวกันอัตโนมัติ
>
> **ต้องการเปลี่ยนชีตหรือหยุดเชื่อมต่อ:** กดปุ่ม **ตัดการเชื่อมต่อ (Disconnect)** ในหน้าตั้งค่า ระบบจะลบ URL และล้างแคชข้อมูลในเบราว์เซอร์เครื่องนั้นให้ทันที

---

## ฟีเจอร์หลัก (Features)

- **BYO Google Sheets Sync (Single Source of Truth):** เชื่อมต่อ Google Sheet ส่วนตัวแยกตามเบราว์เซอร์ พร้อมระบบ Retry/Exponential Backoff, Timeout, ปุ่มทดสอบการเชื่อมต่อ และปุ่มตัดการเชื่อมต่อ
- **Quick Transaction Entry:** บันทึกรายรับ-รายจ่ายรวดเร็ว มีปุ่มเพิ่มเงินด่วน ตรวจสอบข้อมูลอัตโนมัติ (จำกัดชื่อรายการ 200 ตัวอักษร + ป้องกัน XSS/Formula Injection) และรองรับหลายกระเป๋าตัง (`SCB`, `K+`, `BAAC`, `เงินสด`)
- **Interactive Dashboards:**
  - **สรุปรายเดือน (Monthly Dashboard):** KPI สรุปยอดรายรับ-รายจ่าย-เงินออม, กราฟ Donut แยกตามหมวดหมู่, สรุปยอดแยกตามกระเป๋าตัง และรายการทั้งหมดของเดือน
  - **สรุปรายปี (Annual Dashboard):** กราฟแท่งเปรียบเทียบรายรับ-รายจ่าย 12 เดือน และตารางสรุปรายปีแยกตามกระเป๋าตังได้
- **Optimistic Updates & Undo/Redo:** อัปเดตหน้าจอทันทีที่กดบันทึก/ลบ พร้อม Rollback อัตโนมัติหากซิงก์ไม่สำเร็จ และรองรับคีย์ลัด `Ctrl/Cmd + Z` (Undo) และ `Ctrl/Cmd + Y` (Redo)
- **Dark Mode & i18n (TH / EN):** สลับโหมดมืด/สว่าง และสลับภาษาไทย-อังกฤษได้ทันทีจากแถบนำทาง
- **PWA Support:** ติดตั้งลงหน้าจอมือถือหรือเดสก์ท็อปได้เหมือนแอป (`public/manifest.json`)
- **Standalone HTML Export:** มีแท็บดาวน์โหลดไฟล์ `Index.html` ก้อนเดียวจบ สำหรับผู้ที่ต้องการโฮสต์หน้าเว็บไว้บน Google Apps Script โดยตรง

---

## การ Deploy เว็บของคุณเองบน Vercel (Self-Hosting)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/khemkung1224x/Expense-Tracker)

### ข้อควรระวังเรื่อง `VITE_GOOGLE_APPS_SCRIPT_URL` บน Vercel

| รูปแบบการใช้งาน | การตั้งค่า `VITE_GOOGLE_APPS_SCRIPT_URL` ใน Vercel | ผลลัพธ์ |
|---|---|---|
| **เปิดเป็นเว็บสาธารณะ (ให้คนอื่นใช้ด้วย)** | **ปล่อยว่างไว้ (ไม่ต้องใส่)** | ผู้ใช้แต่ละคนเริ่มจากหน้าเปล่าและใส่ Web App URL ของ Google Sheet ตัวเองในหน้าตั้งค่า (ข้อมูลแยก 100%) |
| **เปิดเป็นเว็บส่วนตัว (ใช้คนเดียว)** | ใส่ Web App URL ของคุณได้ | ทุกเครื่องของคุณจะเชื่อมต่อชีตอัตโนมัติ (และยังสามารถเปลี่ยนหรือตัดการเชื่อมต่อในเบราว์เซอร์ได้หากต้องการ) |

> **หมายเหตุสำคัญด้านความปลอดภัย:** หากคุณเคยตั้งค่า `VITE_GOOGLE_APPS_SCRIPT_URL` ไว้ใน Vercel แล้วต้องการแชร์ลิงก์เว็บให้คนอื่นใช้งาน ให้ **ลบตัวแปรนี้ออกจาก Vercel → Project Settings → Environment Variables** แล้วกด **Redeploy** เพื่อไม่ให้ผู้ใช้อื่นเชื่อมต่อเข้า Google Sheet ส่วนตัวของคุณเป็นค่าเริ่มต้น

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, `lucide-react`
- **Backend / Storage:** Google Sheets + Google Apps Script Web App (`Code.gs`), `localStorage`
- **Testing:** Vitest, React Testing Library, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`
- **CI/CD:** GitHub Actions (`.github/workflows/ci.yml`), Vercel (`vercel.json`)

---

## Local Development

### Prerequisites

- **Node.js** `>= 20` (LTS recommended) และ `npm`

### Installation

```bash
git clone https://github.com/khemkung1224x/Expense-Tracker.git
cd Expense-Tracker
npm install
```

### Environment Variables

คัดลอกไฟล์ `.env.example` เป็น `.env` (ทุกตัวแปรเป็น Optional):

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_GOOGLE_APPS_SCRIPT_URL` | Optional | Default Google Apps Script Web App URL — **ควรปล่อยว่างไว้สำหรับเว็บสาธารณะ** เพื่อให้แต่ละคนตั้งค่า Sheet ของตัวเองในเบราว์เซอร์ (`localStorage` มีลำดับความสำคัญสูงกว่าเสมอ) |
| `VITE_SENTRY_DSN` | Optional | Sentry DSN สำหรับเก็บ Error log ใน Production (`src/lib/logger.ts` และ `ErrorBoundary`) |
| `GEMINI_API_KEY` | Optional | Gemini API key (ใช้เฉพาะเมื่อรันใน Google AI Studio) |
| `APP_URL` | Optional | Public application URL (ใช้เฉพาะใน AI Studio / Cloud Run) |

### Available Scripts

| Script | Command | Description |
|--------|---------|-------------|
| `npm run dev` | `vite --port=3000 --host=0.0.0.0` | เปิด dev server บนพอร์ต `3000` |
| `npm run build` | `vite build` | Build ไฟล์ production ลง `dist/` |
| `npm run preview` | `vite preview` | ทดสอบ production build ในเครื่อง |
| `npm run lint` | `tsc --noEmit` | ตรวจสอบ TypeScript types |
| `npm run test` | `vitest` | รัน Vitest ในโหมด watch |
| `npm run test:run` | `vitest run` | รัน unit & integration tests ทั้งหมดครั้งเดียว |

---

## Google Apps Script API

ดูรายละเอียด Endpoints (`ping`, `getTransactions`, add, delete), โครงสร้างคอลัมน์ใน Sheet และคำแนะนำการ Deploy เพิ่มเติมได้ที่ [`docs/API.md`](docs/API.md)

## Continuous Integration

GitHub Actions (`.github/workflows/ci.yml`) จะตรวจสอบอัตโนมัติทุกครั้งที่มี push หรือ pull request เข้า `main`:
1. `npm ci`
2. `npm run lint` (`tsc --noEmit`)
3. `npm run test:run`
4. `npm run build`
