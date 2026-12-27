# Expense Tracker

A personal income and expense tracker built with **React 19**, **Vite 8**, **TypeScript**, and **Tailwind CSS v4**, using **Google Sheets** (via Google Apps Script) as its Single Source of Truth with offline LocalStorage support.

## Features

- **Google Sheets Sync (Single Source of Truth):** Automatic syncing with retry/exponential backoff and request timeouts, plus offline-first LocalStorage fallback.
- **Quick Transaction Entry:** Inline validation (200-character limit, XSS sanitization), quick amount chips, quick title suggestions, and multi-wallet support (SCB, K+, BAAC, Cash).
- **Interactive Dashboards:**
  - **Monthly Dashboard:** Summary KPIs, interactive Donut Chart for category breakdown, and recent transactions list.
  - **Annual Dashboard:** 12-month Income vs. Expense Comparison Bar Chart with hover tooltips.
- **Optimistic Updates & Undo/Redo:** Reducer-backed transaction state with optimistic updates, automatic rollback on sync failure, and Undo/Redo history.
- **Dark Mode:** Built-in Light / Dark theme toggle with `localStorage` persistence and system preference support.
- **Internationalization (i18n):** Instant **Thai (TH)** and **English (EN)** language switching.
- **PWA Support:** Installable Progressive Web App with `manifest.json`, SVG app icon, and mobile theme metadata.
- **Accessibility (a11y) & Loading UX:** ARIA labels, keyboard navigation, `aria-live` toast notifications, Error Boundary fallback, and Skeleton loading states during sync.
- **Standalone HTML Export:** Built-in Apps Script setup modal with `Code.gs` and single-file HTML export.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, `lucide-react`
- **Backend / Storage:** Google Sheets + Google Apps Script Web App (`Code.gs`), LocalStorage
- **Testing:** Vitest, React Testing Library, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`
- **CI/CD:** GitHub Actions (`.github/workflows/ci.yml`), Vercel (`vercel.json`)

## Getting Started

### Prerequisites

- **Node.js** `>= 20` (LTS recommended) and **npm**

### Installation

```bash
git clone <repository-url>
cd Expense-Tracker-main
npm install
```

### Environment Variables

Copy `.env.example` to `.env` and configure as needed:

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_GOOGLE_APPS_SCRIPT_URL` | Optional | Deployed Google Apps Script Web App URL for syncing transactions (can also be configured at runtime via the in-app settings modal). |
| `VITE_SENTRY_DSN` | Optional | Sentry DSN for production error monitoring (`src/lib/logger.ts` and `ErrorBoundary`). |
| `GEMINI_API_KEY` | Optional | Gemini API key (only used if running inside Google AI Studio). |
| `APP_URL` | Optional | Public application URL (only used in AI Studio / Cloud Run environments). |

### Available Scripts

| Script | Command | Description |
|--------|---------|-------------|
| `npm run dev` | `vite --port=3000 --host=0.0.0.0` | Start local development server on port `3000` |
| `npm run build` | `vite build` | Build production bundle to `dist/` |
| `npm run preview` | `vite preview` | Preview the production build locally |
| `npm run lint` | `tsc --noEmit` | Run TypeScript type checking |
| `npm run test` | `vitest` | Run Vitest in watch mode |
| `npm run test:run` | `vitest run` | Run all unit and integration tests once (CI mode) |

## Testing

Tests are written with **Vitest** and **React Testing Library** under `src/__tests__/`, configured via [`vitest.config.ts`](vitest.config.ts) and [`src/test/setup.ts`](src/test/setup.ts).

```bash
# Run tests once
npm run test:run

# Run tests in watch mode
npm run test
```

## PWA (Progressive Web App)

The app includes:
- [`public/manifest.json`](public/manifest.json) — Web App Manifest (`display: "standalone"`, `theme_color: "#0F172A"`, `background_color: "#F8FAFC"`)
- [`public/icon.svg`](public/icon.svg) — Scalable vector app icon (`any` and `maskable`)
- [`index.html`](index.html) — Linked manifest, `theme-color`, favicon, and `apple-touch-icon` metadata

## Dark Mode & i18n

- **Dark Mode:** Toggle between Light and Dark themes from the navigation bar. Preference is persisted in `localStorage` and applied via the `.dark` class on `<html>`.
- **i18n (TH / EN):** Toggle between Thai and English from the navigation bar. Translations cover navigation, entry form, dashboards, charts, modals, and toast messages.

## Google Apps Script API

See [`docs/API.md`](docs/API.md) for full documentation of the `Code.gs` Web App endpoints (`ping`, `getTransactions`, add, delete), sheet schema, and deployment instructions.

## Continuous Integration

GitHub Actions (`.github/workflows/ci.yml`) automatically runs on pushes and pull requests to `main`:
1. `npm ci`
2. `npm run lint` (`tsc --noEmit`)
3. `npm run test:run`
4. `npm run build`
