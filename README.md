# Recover — personal health recovery dashboard

A private, local-first web app that turns wearable data exports into a daily
recovery score and trend dashboard. **No server, no account, no uploads** —
parsing happens entirely in your browser.

## Features

- **Recovery score (0–100)** per day — HRV vs. your 14-day baseline (50%),
  resting heart rate (25%), and sleep performance (25%), mapped to
  green / amber / red zones. Transparent algorithm, see
  [`src/lib/recovery.ts`](src/lib/recovery.ts).
- **Google Health (Fitbit) import** — drop your
  [Google Takeout](https://takeout.google.com) "Google Health" zip.
  Parses sleep stages, HRV (RMSSD), resting HR, SpO₂, respiratory rate,
  steps, active calories, zone minutes, workouts, weight, body fat, VO₂ max.
- **Apple Watch / Apple Health import** — export from your iPhone
  (Health app → your profile → *Export All Health Data*) and drop the zip.
  A streaming parser handles even multi-hundred-MB `export.xml` files and
  extracts HRV (SDNN), resting HR, sleep stages, steps, workouts, and more.
  (Browsers cannot read Apple Health directly — the export file is the bridge.)
- **Demo mode** — boots with a synthetic 60-day dataset so you can explore
  before importing anything.
- Tabs: Overview, Sleep, Heart, Activity, Body, Import.

## Tech

React 19 · TypeScript · Vite · Tailwind CSS · shadcn/ui · Recharts · JSZip

## Develop

```bash
pnpm install
pnpm run dev        # or: npm run dev
```

## Build

```bash
pnpm run build      # outputs static site to dist/
```

## Deploy

Every push to `main` builds and deploys to GitHub Pages via
[.github/workflows/deploy.yml](.github/workflows/deploy.yml).

## Privacy

All parsing and scoring runs locally in the browser. Health data you import
never leaves your device. The bundled demo dataset is synthetic.
