# Signal Deck

Event participation analytics and planning for IEDC's operations and documentation teams. Upload yearly IEDC event sheets (`.xlsx` / `.csv`), and every figure across the app is computed from the rows stored from those sheets — no mock or seeded data.

## Features

- **Home dashboard** — headline participation figures, event mix, topic and audience breakdowns, trend flags comparing the latest year with earlier years.
- **Factors** (`/factors`) — how event type, timing (weekday/weekend), mode (online/offline), audience and topic relate to participation.
- **Year-wise dashboard** (`/years`) — the same analysis split by calendar year from the uploaded sheets.
- **Planner** (`/planner`) — attendance forecast for a planned event based on a chosen event profile.
- **Ledger** (`/ledger`) — searchable list of every stored event row.
- **Reports** (`/reports`) — generated summaries and export (Excel download via `/api/export`).
- **Data** (`/data`) — upload new event sheets and see upload history.
- **Sources** (`/sources`) — uploaded file names, sheet column headers, field mapping and live totals, so every statistic can be traced back to a cell in an uploaded sheet.
- **Method** (`/method`) — how each metric is calculated.
- **Dark / light theme** toggle in the navigation bar.

## Tech stack

- Next.js 16 (App Router) + React 19 + TypeScript
- SQLite (`data/signal.db`) for stored uploads and event rows
- ExcelJS for reading uploaded workbooks and exporting reports
- Geist fonts, custom SVG charts, plain CSS in `src/app/globals.css`

## Getting started

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open http://localhost:3000, go to **Data**, and upload an IEDC event sheet. The dashboard and all other sections update from the stored rows.

Other scripts:

```bash
npm run build      # production build
npm run start      # serve the production build
npm run typecheck  # tsc --noEmit
npm test           # node --test tests/
```

## Expected sheet format

The parser recognises the IEDC activities summary format: an event name, date, participant count, event type, mode, audience and topic per row. Header matching is flexible (see `src/lib/normalize.ts`), and `/sources` shows which original column each stored field came from. Rows that cannot be parsed are skipped and counted in the upload summary.

## Data and storage

- Database file: `data/signal.db` (created automatically on first use; ignored by git).
- Uploaded rows are yearly and grouped by calendar year for analysis.
- Analysis logic lives in `src/lib/analytics.ts`; parsing in `src/lib/parse-sheet.ts` and `src/lib/normalize.ts`.

## API routes

| Route | Purpose |
| --- | --- |
| `/api/dashboard` | Aggregated dashboard metrics |
| `/api/events` | Stored event rows with filters/search |
| `/api/uploads` | Upload list, upload a sheet |
| `/api/uploads/[id]` | Upload detail / removal |
| `/api/forecast` | Attendance forecast |
| `/api/workbook` | Workbook metadata |
| `/api/export` | Excel export of stored events |

## Tests

```bash
npm test
```

Covers sheet normalisation (`tests/normalize.test.mjs`) and API behaviour (`tests/api.test.mjs`).
