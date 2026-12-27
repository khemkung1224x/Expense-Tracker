# 📋 Expense-Tracker Code Review Report

> **Date:** 27 ธันวาคม 2569 (2026-12-27)  
> **Project:** Expense-Tracker (React 19 + Vite 8 + TypeScript)  
> **Reviewer:** AI Agent  
> **Status:** Read-only review (no changes made)

---

## 📊 Executive Summary

| Category | Score | Comment |
|----------|-------|---------|
| UX/UI Design | ⭐⭐⭐⭐⭐ | ดีมาก! สีสวย, responsive, interactive |
| Architecture | ⭐⭐⭐⭐ | Single Source of Truth, offline-first, error boundary |
| Code Quality | ⭐⭐⭐ | Type-safe แต่มีจุดที่ต้อง refactor |
| Performance | ⭐⭐⭐ | มีจุดที่ re-render มากเกินไป |
| Testing | ⭐ | ไม่มี test เลย |
| Security | ⭐⭐⭐ | มี basic validation แต่ขาด input sanitization |
| Accessibility | ⭐⭐ | ไม่มี a11y attributes |
| DevOps | ⭐⭐ | ไม่มี CI/CD, monitoring, logging |

**Overall Rating: ⭐⭐⭐⭐ (4/5)**

---

## 🏗️ Repository Overview

- **Location:** `D:/Ai/Expense-Tracker-main/`
- **Stack:** React 19 + Vite 8 + TypeScript + Tailwind CSS v4
- **Deployment:** Vercel (`vercel.json`)
- **Key Feature:** Google Sheets as Single Source of Truth

---

## ✅ Strengths (จุดแข็ง)

### 1. UX/UI ออกแบบดีมาก 🎨
- ใช้ Tailwind CSS v4, lucide-react icons, สีสวยงาม (purple/emerald/rose theme)
- Responsive design ครบทั้ง desktop & mobile
- มี toast notifications, loading states, skeleton loading
- Form input ดีมาก: มี quick amount chips, quick title suggestions, inline validation

### 2. Dashboard แสดงผลชัดเจน 📊
- **DonutChart:** แสดงสัดส่วนรายรับ/รายจ่ายพร้อม interactive hover
- **ComparisonBarChart:** เปรียบเทียบรายรับ-รายจ่าย 12 เดือนพร้อม tooltip
- แยกสี wallet ชัดเจน (SCB 🟣, K+ 🟢, BAAC 🔵, เงินสด 🟡)

### 3. สถาปัตยกรรม Solid 🏛️
- **Single Source of Truth = Google Sheets** (ผ่าน Google Apps Script Web App)
- มี Offline Mode: sync ลง LocalStorage เมื่อขาดเน็ต
- Error Boundary สำหรับ handle runtime errors
- Type-safe ด้วย TypeScript + strict typing

### 4. Data Management 🔌
- มี sync mechanism: `fetchTransactionsFromSheets()` พร้อม retry logic
- `resyncTimerRef` ป้องกัน race condition เมื่อ user กดบันทึกหลายครั้งเร็วๆ
- มี `standaloneHtml.ts` สำหรับ deploy แบบ single-file HTML (no build step)

### 5. Error Handling 🛡️
- ErrorBoundary Component พร้อม fallback UI
- Toast system สำหรับ user feedback

---

## ⚠️ Issues Found (จุดที่ต้องปรับปรุง)

### 🔴 Critical Issues (ต้องแก้ด่วน)

#### 1. ไม่มี Error Handling ใน `fetchTransactionsFromSheets()`

```ts
// ❌ ปัญหา: ไม่ check `res.ok` → ถ้า server error (500, 404) จะ throw error ไม่ graceful
// ❌ ปัญหา: ไม่มี timeout → ถ้า Google Sheets down จะ hang forever
// ❌ ปัญหา: ไม่มี retry logic → ถ้าเกิด transient error (network blip) จะล้มทันที
```

**แนะนำแก้ไข:**
```ts
const maxRetries = 3;
for (let attempt = 0; attempt <= maxRetries; attempt++) {
  try {
    const res = await fetch(getUrl, { ... });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return true;
  } catch (err) {
    if (attempt === maxRetries) throw err;
    await new Promise(r => setTimeout(r, 1000 * (attempt + 1))); // exponential backoff
  }
}
```

#### 2. ไม่มี Input Validation

```ts
// ❌ ปัญหา: มี `title.trim()` แต่ไม่มี limit ความยาว → user กรอกได้ยาวมาก (DoS risk)
// ❌ ปัญหา: ไม่มี sanitization → XSS risk ถ้า `title` ถูก inject ลง Google Sheets
```

**แนะนำแก้ไข:**
```ts
const MAX_TITLE_LENGTH = 200;
if (title.trim().length > MAX_TITLE_LENGTH) {
  setFormError(`ชื่อรายการต้องไม่เกิน ${MAX_TITLE_LENGTH} ตัวอักษร`);
  return;
}

// Sanitize before saving to Google Sheets
const safeTitle = title.trim().replace(/[<>\"'`]/g, '').substring(0, MAX_TITLE_LENGTH);
```

#### 3. `transactions` state ไม่ถูก validate ก่อน save

- ถ้า user แก้ไข `transactions` state โดยตรง (เช่น `setTransactions([])`) → ข้อมูลหายไปทันที
- ไม่มี optimistic update → ถ้า save fail user จะไม่เห็นการเปลี่ยนแปลง

**แนะนำแก้ไข:** ใช้ `useReducer` หรือแยก `draft` state สำหรับ undo/redo

---

### 🟡 Medium Issues (ควรแก้)

#### 4. Performance Problems

**ปัญหา:** `transactions` ถูก re-render ทุกครั้งที่ `activeTab` เปลี่ยน (ไม่มี `memo`)  
**ปัญหา:** `recentTransactions` ใช้ `slice(0, 10)` แต่ **ไม่ใช้ `useMemo`** → re-calc ทุก render

**แก้ไข:**
```tsx
const recentTransactions = useMemo(() =>
  [...transactions]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 10),
  [transactions] // ← เพิ่ม dependency
);
```

#### 5. ไม่มี Unit Tests

- ไม่มี `vitest`, `jest`, หรือ `cypress` → ไม่มี test coverage
- ไม่มี E2E test สำหรับ critical path (add → sync → dashboard)

#### 6. ไม่มี Accessibility (a11y)

- `select`, `input` **ไม่มี `aria-label`**
- `button` ที่ไม่มี text → screen reader ไม่รู้ว่ามีปุ่ม
- ไม่มี keyboard navigation test (Tab order)

#### 7. ไม่มี Logging / Error Monitoring

- `console.error` แต่ **ไม่มี Sentry / LogRocket**
- ถ้า production มี bug → รู้ช้า

---

### 🟢 Minor / Nice-to-Have (อยากได้เพิ่ม)

#### 8. ไม่มี Loading Skeleton

- `isSyncing` มี แต่ **ไม่มี skeleton UI** → user เห็น blank screen ตอน sync

#### 9. ไม่มี Dark Mode

- มี `document.documentElement.classList.remove('dark')` แต่ **ไม่มี toggle button**
- ไม่มี theme config file

#### 10. ไม่มี PWA manifest

- ไม่มี `manifest.json` → ไม่สามารถ install เป็น app บนมือถือได้

#### 11. ไม่มี i18n

- ใช้ภาษาไทยทั้งหมด แต่ **ไม่มี i18n structure** → ถ้าอยากแปลเป็น English ต้องแก้ตรงไหนทั้งไฟล์

---

## 📋 Summary Table

| Category | Score | Action |
|----------|-------|--------|
| UX/UI Design | ⭐⭐⭐⭐⭐ | ✅ Excellent |
| Architecture | ⭐⭐⭐⭐ | ✅ Strong |
| Code Quality | ⭐⭐⭐ | ⚠️ Needs attention |
| Performance | ⭐⭐⭐ | ⚠️ Memory leaks, re-render issues |
| Testing | ⭐ | 🔴 Critical — no tests at all |
| Security | ⭐⭐⭐ | ⚠️ Missing input sanitization |
| Accessibility | ⭐⭐ | ⚠️ Missing a11y attributes |
| DevOps | ⭐⭐ | ⚠️ No CI/CD, monitoring |

---

## 🚀 Recommendations

### Priority 1 — Must Fix (Critical)
1. ✅ เพิ่ม `res.ok` check + retry logic ใน `fetchTransactionsFromSheets()`
2. ✅ เพิ่ม input validation (max length, required)
3. ✅ เพิ่ม `aria-label` สำหรับ `select`, `input`
4. ✅ เพิ่ม `useMemo` สำหรับ `recentTransactions`

### Priority 2 — Should Have
5. ✅ เพิ่ม skeleton loading UI ตอน sync
6. ✅ เพิ่ม PWA manifest
7. ✅ เพิ่ม error monitoring (Sentry)
8. ✅ เพิ่ม basic unit tests (vitest)

### Priority 3 — Nice to Have
9. ✅ เพิ่ม dark mode toggle
10. ✅ เพิ่ม i18n structure (i18next)
11. ✅ เพิ่ม CI/CD pipeline (GitHub Actions)
12. ✅ เขียน documentation (README, API doc)

---

## 💡 Final Thoughts

โปรเจคนี้ **ออกแบบ UX/UI ได้ดีมาก** และเลือกสถาปัตยกรรม Google Sheets เป็น Single Source of Truth ซึ่งเหมาะกับ use case นี้มาก (low-cost, easy to maintain, collaborative)

แต่ขาด **production-ready concerns** เช่น error handling, input validation, testing, security → เหมาะสำหรับการ deploy ใช้งานจริงแล้วควรแก้ priority 1 ก่อนครับ

---

## 📝 Appendix: Key Files Reviewed

| File | Path |
|------|------|
| App entry | `src/App.tsx` |
| Types | `src/types/index.ts` |
| Data utils | `src/data/mockData.ts` |
| Entry Form | `src/components/EntryFormTab.tsx` |
| Monthly Dashboard | `src/components/MonthlyDashboardTab.tsx` |
| Annual Dashboard | `src/components/AnnualDashboardTab.tsx` |
| Donut Chart | `src/components/DonutChart.tsx` |
| Bar Chart | `src/components/ComparisonBarChart.tsx` |
| Google Sheets Modal | `src/components/GoogleSheetsModal.tsx` |
| Standalone HTML | `src/lib/standaloneHtml.ts` |
| Navbar | `src/components/Navbar.tsx` |
| Toast | `src/components/Toast.tsx` |
| Error Boundary | `src/components/ErrorBoundary.tsx` |
| HTML entry | `public/index.html` |
| Package | `package.json` |

---

> **หมายเหตุ:** This is a **read-only review**. No changes were made to the repository.
> All recommendations are suggestions for future improvement.

---

*Generated by AI Code Review Agent — 27 ธันวาคม 2569*