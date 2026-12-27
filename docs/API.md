# Google Apps Script API Documentation

Expense Tracker uses **Google Sheets** as its Single Source of Truth via a deployed **Google Apps Script Web App** (`Code.gs`). The source template lives in [`src/data/appsScriptCode.ts`](../src/data/appsScriptCode.ts).

---

## Base URL

After deploying `Code.gs` as a Web App (**Deploy > New deployment > Web app**, Execute as: **Me**, Who has access: **Anyone**), Google provides an endpoint URL:

```text
https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec
```

Configure this URL via the `VITE_GOOGLE_APPS_SCRIPT_URL` environment variable or directly in the in-app **Google Sheets Settings** modal.

---

## Sheet Schema

The script automatically creates a sheet named `Transactions` with frozen header row (`#0F172A` background, white bold text) and the following columns:

| Column | Index | Header | Type | Description |
|--------|-------|--------|------|-------------|
| A | 0 | `Timestamp` | Date / ISO String | Server timestamp when the row was appended |
| B | 1 | `Date` | `YYYY-MM-DD` | Transaction date (formatted in `Asia/Bangkok`) |
| C | 2 | `Type` | `'income' \| 'expense'` | Transaction type (normalized to lowercase on read) |
| D | 3 | `Title` | String | Description / title of the transaction |
| E | 4 | `Amount` | Number | Monetary amount in THB |
| F | 5 | `Category` | String | Category name (e.g., อาหาร, เงินเดือน, อื่นๆ) |
| G | 6 | `Wallet` | String | Wallet / account name (e.g., SCB, K+, BAAC, เงินสด) |
| H | 7 | `ID` | String | Unique transaction identifier (UUID or client-supplied ID) |

---

## Endpoints

### 1. Health Check (`GET ?action=ping`)

Verifies that the Web App deployment is reachable and responding.

- **Method:** `GET`
- **Query Parameters:**
  - `action=ping` (required)

**Example Request:**
```http
GET https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec?action=ping
```

**Success Response (`200 OK`, `application/json`):**
```json
{
  "success": true,
  "message": "Google Apps Script พร้อมใช้งาน!",
  "timestamp": "2026-12-27T04:30:00.000Z"
}
```

---

### 2. Fetch All Transactions (`GET ?action=getTransactions`)

Returns all rows from the `Transactions` sheet ordered from **newest to oldest** (reversed sheet order).

- **Method:** `GET`
- **Query Parameters:**
  - `action=getTransactions` (or any non-`ping` `action` value)

> **Note:** Calling `GET` with **no** `action` query parameter renders `Index.html` via `HtmlService` (used when hosting the standalone single-file HTML frontend inside Apps Script).

**Example Request:**
```http
GET https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec?action=getTransactions
```

**Success Response (`200 OK`, `application/json`):**
```json
{
  "success": true,
  "transactions": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "date": "2026-12-27",
      "type": "expense",
      "title": "กาแฟเย็น",
      "amount": 65,
      "category": "อาหารและเครื่องดื่ม",
      "wallet": "SCB",
      "createdAt": "2026-12-27T04:15:00.000Z"
    }
  ],
  "total": 1
}
```

When the sheet has no data rows:
```json
{
  "success": true,
  "transactions": [],
  "total": 0
}
```

---

### 3. Add Transaction(s) (`POST`)

Appends one or more transaction rows to the `Transactions` sheet.

- **Method:** `POST`
- **Content-Type:** `text/plain` or `application/json` (Google Apps Script reads `e.postData.contents` via `JSON.parse`, or falls back to `e.parameter`)

**Request Body (Single Transaction):**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "date": "2026-12-27",
  "type": "expense",
  "title": "ข้าวกลางวัน",
  "amount": 80,
  "category": "อาหาร",
  "wallet": "เงินสด"
}
```

**Request Body (Batch — Array or `{ items: [...] }`):**
```json
{
  "items": [
    {
      "date": "2026-12-27",
      "type": "income",
      "title": "เงินเดือน",
      "amount": 35000,
      "category": "เงินเดือน",
      "wallet": "SCB"
    }
  ]
}
```

**Default Values (if omitted):**
| Field | Default |
|-------|---------|
| `id` | `Utilities.getUuid()` |
| `date` | Current date (`yyyy-MM-dd`, `Asia/Bangkok`) |
| `type` | `'expense'` |
| `title` | `'ไม่มีชื่อรายการ'` |
| `amount` | `0` |
| `category` | `'อื่นๆ'` |
| `wallet` | `'เงินสด'` |

**Success Response (`200 OK`, `application/json`):**
```json
{
  "success": true,
  "message": "บันทึกข้อมูลเรียบร้อยแล้ว (1 รายการ)",
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "date": "2026-12-27",
      "type": "expense",
      "title": "ข้าวกลางวัน",
      "amount": 80,
      "category": "อาหาร",
      "wallet": "เงินสด"
    }
  ]
}
```

---

### 4. Delete Transaction (`POST` with `action: "delete"`)

Deletes the first matching row (searching bottom-up) whose `ID` column (`column H`) equals `id`.

- **Method:** `POST`
- **Request Body:**
```json
{
  "action": "delete",
  "id": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Success Response (`200 OK`, `application/json`):**
```json
{
  "success": true,
  "message": "ลบรายการสำเร็จ",
  "id": "550e8400-e29b-41d4-a716-446655440000"
}
```
*(If no matching ID is found, `message` is `"ไม่พบรายการที่ต้องการลบ"`.)*

---

## Error Responses

If an unhandled error occurs in `handleApiGet` or `doPost`, the script returns a JSON payload with `success: false`:

```json
{
  "success": false,
  "message": "เกิดข้อผิดพลาด: Error: ไม่พบข้อมูลส่งมา (No data provided)"
}
```

> **CORS Note:** Google Apps Script Web Apps do not support custom CORS preflight (`OPTIONS`) headers on `POST`. The frontend sends `POST` requests with `mode: 'no-cors'` (or `text/plain` content type) and re-syncs from `GET ?action=getTransactions` with retry and timeout handling.

---

## Deployment Steps

1. Open your Google Sheet and navigate to **Extensions > Apps Script**.
2. Replace the contents of `Code.gs` with the template from `src/data/appsScriptCode.ts` (also copyable inside the app's Google Sheets modal).
3. *(Optional for standalone hosting)* Add an HTML file named `Index` and paste the standalone HTML build.
4. Click **Deploy > New deployment > Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
5. Copy the resulting Web App URL into `.env` (`VITE_GOOGLE_APPS_SCRIPT_URL`) or the app's settings modal.
