# รายงานสรุปผลการแก้ไข Code Review (Fix Report)
Date: 2026-12-27 | Base Commit: `ca625bd` | Scope: `Expense-Tracker-main` | อ้างอิง: `report/CODE_REVIEW_2026-12-27.md`

## สรุปภาพรวม
ดำเนินการแก้ไขและตรวจสอบครบทั้ง **10 ประเด็น (`CR-001` – `CR-010`)** เรียบร้อยแล้ว โดยครอบคลุมทั้งช่องโหว่ความปลอดภัย (Critical 1, High 1), ความเสถียรและความถูกต้องของระบบซิงค์ข้อมูล/UI (High 3, Medium 4) และการเปิดใช้งาน TypeScript Strict Mode (Low 1) พร้อมเพิ่มชุดทดสอบอัตโนมัติใหม่จนผ่านการตรวจสอบทั้งหมด (`lint`, `test:run`, `build`)

| รหัส | ความรุนแรง | หมวดหมู่ | สถานะ | ไฟล์หลักที่แก้ไข / เพิ่มเติม |
| :--- | :--- | :--- | :--- | :--- |
| **CR-001** | Critical | Security | ✅ Fixed & Verified | `src/lib/standaloneHtml.ts`, `src/__tests__/standaloneHtml.test.ts` |
| **CR-002** | High | Security | ✅ Fixed & Verified | `src/data/appsScriptCode.ts`, `src/lib/validation.ts`, `src/__tests__/validation.test.ts`, `src/__tests__/appsScriptCode.test.ts` |
| **CR-003** | High | Reliability | ✅ Fixed & Verified | `src/lib/fetchTransactionsFromSheets.ts`, `src/__tests__/fetchTransactionsFromSheets.test.ts` |
| **CR-004** | High | Correctness | ✅ Fixed & Verified | `src/lib/fetchTransactionsFromSheets.ts`, `src/App.tsx`, `src/__tests__/fetchTransactionsFromSheets.test.ts`, `src/__tests__/App.test.tsx` |
| **CR-005** | High | Correctness | ✅ Fixed & Verified | `src/lib/transactionsReducer.ts`, `src/App.tsx`, `src/__tests__/transactionsReducer.test.ts`, `src/__tests__/App.test.tsx` |
| **CR-006** | Medium | Correctness | ✅ Fixed & Verified | `src/components/MonthlyDashboardTab.tsx`, `src/__tests__/MonthlyDashboardTab.test.tsx` |
| **CR-007** | Medium | Correctness | ✅ Fixed & Verified | `src/App.tsx`, `src/__tests__/App.test.tsx` |
| **CR-008** | Medium | Security | ✅ Fixed & Verified | `src/data/appsScriptCode.ts`, `src/__tests__/appsScriptCode.test.ts` |
| **CR-009** | Medium | Correctness | ✅ Fixed & Verified | `src/lib/validation.ts`, `src/data/appsScriptCode.ts`, `src/__tests__/validation.test.ts`, `src/__tests__/appsScriptCode.test.ts` |
| **CR-010** | Low | Maintainability | ✅ Fixed & Verified | `tsconfig.json`, `src/components/GoogleSheetsModal.tsx` |

---

## รายละเอียดการแก้ไขแต่ละประเด็น

### CR-001 — ป้องกัน Stored XSS ใน `standaloneHtml.ts`
- **`src/lib/standaloneHtml.ts`**:
  - เพิ่มฟังก์ชัน `escapeHtml(value)` ในสคริปต์ของ `STANDALONE_HTML_CONTENT`
  - ครอบค่า dynamic ทั้งหมด (`tx.title`, `tx.category`, `tx.date`, `tx.id`, `label`, ค่า wallet/category) ด้วย `escapeHtml(...)` ใน `populateCategories`, `renderRecentList`, `renderMonthlyDashboard` และ `renderDonut`
  - เปลี่ยนปุ่มลบจาก inline `onclick="deleteTransaction('...')"` เป็น `data-delete-id="..."` พร้อมลงทะเบียน event delegation บน `#recent-list` เพียงครั้งเดียวตอน `DOMContentLoaded`
- **`src/__tests__/standaloneHtml.test.ts`**: เพิ่ม 3 unit tests ทดสอบการ escape payload อันตราย เช่น `<img src=x onerror="window.__xss=1">`, `<svg>` และ attribute injection รวมถึงการทำงานของ delegated delete

### CR-002 — ป้องกัน Google Sheets Formula Injection
- **`src/data/appsScriptCode.ts`**: เพิ่ม `escapeSheetFormula(value)` เพื่อเติมเครื่องหมาย `'` หน้าสตริงที่ขึ้นต้นด้วย `=`, `+`, `-`, `@`, `\t`, `\r` และครอบฟิลด์ `date`, `type`, `title`, `category`, `wallet`, `id` ก่อนเรียก `sheet.appendRow(...)`
- **`src/lib/validation.ts`**: เพิ่มและ export ฟังก์ชัน `escapeFormulaValue(input: string): string` โดยคงพฤติกรรมเดิมของ `sanitizeText` ไม่ให้กระทบเทสต์เดิม
- **`src/__tests__/validation.test.ts` & `src/__tests__/appsScriptCode.test.ts`**: เพิ่ม unit tests ตรวจสอบการป้องกันสูตรสเปรดชีตทั้งฝั่ง client และ Apps Script

### CR-003 — เรียกใช้งาน `CircuitBreaker.shouldExecute()` จริงใน `fetchTransactionsFromSheets()`
- **`src/lib/fetchTransactionsFromSheets.ts`**: ตรวจสอบ `defaultCircuitBreaker.shouldExecute()` ก่อนเข้าลูป retry หาก circuit breaker เปิดอยู่ให้คืน `{ success: false, error: 'Circuit breaker is open. Please retry shortly.' }` ทันทีโดยไม่ยิง `fetch`
- **`src/__tests__/fetchTransactionsFromSheets.test.ts`**: เพิ่ม test จำลองการล้มเหลวครบ `SHEETS_CONFIG.failureThreshold` (5 ครั้ง) แล้วตรวจสอบว่าครั้งที่ 6 short-circuit ทันทีโดยไม่เรียก `fetch`

### CR-004 — เปลี่ยน POST ไปใช้ `mode: 'cors'` พร้อม timeout และตรวจสอบ error จริง
- **`src/lib/fetchTransactionsFromSheets.ts`**: สร้างและ export `postToSheets(url, body, timeoutMs = 10_000)` ที่ใช้ `mode: 'cors'`, `Content-Type: text/plain;charset=utf-8`, `AbortController` timeout พร้อม `clearTimeout` ใน `finally`, ตรวจ `res.ok` และ throw error เมื่อเซิร์ฟเวอร์คืน `{ success: false }`
- **`src/App.tsx`**: เปลี่ยน `handleAddTransaction` และ `handleDeleteTransaction` มาเรียก `postToSheets` เพื่อให้เมื่อเกิด HTTP error, timeout หรือ `{ success: false }` ระบบจะทำ `ROLLBACK_ADD` / `ROLLBACK_DELETE` และแจ้ง error toast ได้จริง
- **`src/__tests__/fetchTransactionsFromSheets.test.ts` & `src/__tests__/App.test.tsx`**: เพิ่ม test สำหรับ `postToSheets` (success, HTTP 500, `{ success: false }`, timeout) และ integration test ตรวจการ rollback + toast ใน `App`

### CR-005 — ซิงค์ Undo/Redo กับ Google Sheets และล้างประวัติค้างตอน Rollback
- **`src/lib/transactionsReducer.ts`**: ใน `ROLLBACK_ADD` และ `ROLLBACK_DELETE` นำ snapshot ล่าสุดออกจาก `state.past` เมื่อ `present` หลัง rollback ตรงกับ `state.past[state.past.length - 1]` ทำให้ `canUndo` กลับเป็น `false` อย่างถูกต้อง
- **`src/App.tsx`**: เพิ่ม `syncHistoryDiffToSheets` สำหรับ `handleUndo` และ `handleRedo` เมื่อเชื่อมต่อ `webAppUrl` โดยยกเลิก `resyncTimerRef` ที่ค้างอยู่ คำนวณ diff ของรายการที่ถูกลบ/นำกลับ แล้วส่งผ่าน `postToSheets` พร้อมตั้งเวลา resync ใหม่และแสดง error toast หากล้มเหลว
- **`src/__tests__/transactionsReducer.test.ts` & `src/__tests__/App.test.tsx`**: เพิ่ม test ตรวจ `canUndo === false` หลัง rollback และ integration test ยืนยันการซิงค์ Undo/Redo กับ Sheets

### CR-006 — แก้บั๊กปีกระโดดทีละ 2 ปีใน React 19 `StrictMode`
- **`src/components/MonthlyDashboardTab.tsx`**: รวม state `selectedMonth` และ `selectedYear` เป็น state เดียว `const [{ month: selectedMonth, year: selectedYear }, setPeriod] = useState(...)` และปรับ `handlePrevMonth`, `handleNextMonth` รวมถึง dropdown เดือน/ปี ให้ใช้ `setPeriod` แบบ pure ไม่มี side effect ใน state updater
- **`src/__tests__/MonthlyDashboardTab.test.tsx`**: เพิ่ม test ภายใต้ `<StrictMode>` ตรวจสอบการเลื่อนเดือนย้อนหลัง ม.ค. → ธ.ค. (ปีลด 1) และไปข้างหน้า ธ.ค. → ม.ค. (ปีเพิ่ม 1)

### CR-007 — แก้ Race Condition ใน `syncTransactionsFromSheets` และลดโอกาส ID ชน
- **`src/App.tsx`**:
  - เพิ่ม `syncRequestIdRef` กำกับลำดับคำขอใน `syncTransactionsFromSheets` เพื่อละทิ้งผลลัพธ์ของคำขอเก่าที่ตอบกลับช้ากว่า และไม่ให้ `finally` ของคำขอเก่ารีเซ็ต `isSyncing`/`isForegroundSync` ทับคำขอใหม่
  - เปลี่ยนการสร้าง ID จาก `'tx-' + Date.now()` เป็น `crypto.randomUUID()` (พร้อม fallback `Date.now() + Math.random()`)
- **`src/__tests__/App.test.tsx`**: เพิ่ม integration test จำลองคำขอซิงค์ซ้อนกันที่ resolve สลับลำดับ และยืนยันว่า state คงผลลัพธ์ของคำขอล่าสุด

### CR-008 — เพิ่ม `LockService`, Safe Date Parsing และ Server-side Validation ใน `Code.gs`
- **`src/data/appsScriptCode.ts`**:
  - แปลง `row[0]` (`createdAt`) ใน `handleApiGet` อย่างปลอดภัยด้วย `!isNaN(d.getTime()) ? d.toISOString() : ''`
  - ครอบส่วนเขียน/ลบใน `doPost` ด้วย `LockService.getScriptLock()` (`lock.waitLock(10000)` + `try/finally` `lock.releaseLock()`)
  - เพิ่ม server-side validation ใน `doPost` ตรวจ `type` (`income`/`expense`), `amount` (finite number `> 0 && <= 100000000`) และ `title` (ไม่ว่างและไม่เกิน 200 ตัวอักษร) คืน `{ success: false, error }` เมื่อไม่ถูกต้อง
- **`src/__tests__/appsScriptCode.test.ts`**: เพิ่มชุดทดสอบ syntax และพฤติกรรม runtime ของ `Code.gs`

### CR-009 — ตรวจรูปแบบวันที่และ `VALID_WALLETS` ใน `isValidTransaction`
- **`src/lib/validation.ts`**: ปรับ `isValidTransaction` ให้ตรวจสอบด้วย `isValidDateString(tx.date)` และ `VALID_WALLETS.includes(tx.wallet as WalletType)`
- **`src/data/appsScriptCode.ts`**: เพิ่ม `.trim()` ให้ค่า `type`, `category` และ `wallet` ตอนอ่านแถวจากชีตใน `handleApiGet`
- **`src/__tests__/validation.test.ts` & `src/__tests__/appsScriptCode.test.ts`**: เพิ่ม test ตรวจการปฏิเสธวันที่ผิดรูปแบบ (`'27/12/2026'`, `'2026-02-30'`) และกระเป๋าที่ไม่รองรับ (`'UNKNOWN'`) รวมถึงการ trim ค่าใน `handleApiGet`

### CR-010 — เปิด `"strict": true` ใน `tsconfig.json` และเพิ่ม `trim()` + Timeout ใน `GoogleSheetsModal`
- **`tsconfig.json`**: เปิด `"strict": true` ภายใต้ `compilerOptions` (ผ่าน typecheck ทั้งโปรเจกต์โดยไม่มี error)
- **`src/components/GoogleSheetsModal.tsx`**: ใน `handleTestConnection` ใช้ `const trimmedUrl = inputUrl.trim()` สำหรับตรวจสอบ, สร้าง `pingUrl` และบันทึก URL พร้อมเพิ่ม `AbortController` timeout 10 วินาที (`10_000` ms) เคลียร์ timer ใน `finally` และแสดงข้อความ error กรณี timeout อย่างชัดเจน

---

## ผลการตรวจสอบ (Verification)

| คำสั่งตรวจสอบ | ผลลัพธ์ | รายละเอียด |
| :--- | :--- | :--- |
| `npm run lint` (`tsc --noEmit` + `"strict": true`) | **PASS** | 0 errors ทั้งโปรเจกต์ |
| `npm run test:run` (`vitest run`) | **PASS** | 8 test files, **64 / 64 tests passed** (`appsScriptCode.test.ts` 6, `transactionsReducer.test.ts` 12, `fetchTransactionsFromSheets.test.ts` 14, `validation.test.ts` 17, `standaloneHtml.test.ts` 3, `i18nAndTheme.test.tsx` 4, `MonthlyDashboardTab.test.tsx` 2, `App.test.tsx` 6) |
| `npm run build` (`vite build`) | **PASS** | Production build สำเร็จ (0 errors) |

---

## บันทึกการตัดสินใจต่อคำถามจากรายงานเดิม (`Questions for the user`)
1. **CR-005 (การซิงค์ Undo/Redo กับ Google Sheets):** เลือกใช้แนวทาง **ซิงค์อัตโนมัติเมื่อเชื่อมต่อ Google Sheets** โดยยกเลิก `resyncTimerRef` ที่ค้างอยู่ คำนวณ diff ระหว่าง state ก่อน-หลัง และส่งคำสั่ง `delete` / เพิ่มรายการย้อนกลับผ่าน `postToSheets`
2. **CR-008 (การยืนยันตัวตน `API_TOKEN` ใน `Code.gs`):** คงความเข้ากันได้ย้อนหลัง (**ไม่บังคับ `API_TOKEN` โดยค่าเริ่มต้น**) เพื่อให้ผู้ใช้เดิมที่ re-deploy `Code.gs` ได้รับ `LockService`, safe date parsing, formula escaping และ server-side validation ทันทีโดยไม่พังการใช้งานเดิม (สามารถเพิ่ม optional `API_TOKEN` ภายหลังได้หากต้องการ)
3. **CR-009 (การจัดการแถวที่มี `wallet` ไม่ตรง 4 ค่ามาตรฐาน):** บังคับตรวจสอบด้วย `VALID_WALLETS` ใน `isValidTransaction` เพื่อไม่ให้ยอดรวม Dashboard คลาดเคลื่อนกับยอดรายกระเป๋า พร้อมเพิ่ม `.trim()` ให้ `wallet`/`category`/`type` ใน `handleApiGet` ของ `Code.gs` เพื่อลดปัญหามีช่องว่างติดมาจากการแก้ไขชีตด้วยมือ

---

## ข้อควรดำเนินการหลังการแก้ไข (Deployment Reminder)
> [!IMPORTANT]
> สำหรับการป้องกันฝั่ง Google Apps Script ใน **CR-001**, **CR-002**, **CR-008** และ **CR-009** (เช่น `escapeHtml` ใน Standalone HTML, `escapeSheetFormula`, `LockService`, safe date parsing, server-side validation และการ trim คอลัมน์) กรุณาคัดลอกโค้ด **`Code.gs`** และ **`Index.html` (Standalone HTML)** เวอร์ชันใหม่จากหน้าตั้งค่า Google Sheets ในแอป ไป **Re-deploy บน Google Apps Script** เพื่อให้การแก้ไขมีผลกับระบบจริง
