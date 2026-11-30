# AGENTS.md

This file provides guidance to AI coding agents (Claude Code, Codex, etc.) when working with code in this repository.

Baby Metrics: an Expo (SDK 58) + TypeScript app that plots a baby's measurements against the WHO Child Growth Standards (2006) for ages 0–2 years. It must run both in **Expo Go** and on **web** (`expo start --web`). UI text is in Spanish (Chile).

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. Before writing code that touches an Expo, EAS or React Native API, fetch the versioned docs for the `expo` major in `package.json` (`https://docs.expo.dev/versions/v58.0.0/`) or the index at https://docs.expo.dev/llms.txt.

## Commands

The project uses **pnpm** (pinned via `packageManager`). Do not use npm/npx.

```bash
pnpm install
pnpm expo start                 # dev server (scan QR with Expo Go)
pnpm expo start --web           # web
pnpm test                       # jest (jest-expo preset)
pnpm test src/lib/__tests__/who.test.ts   # single test file
pnpm test -t "round-trip"       # tests matching a name
pnpm exec tsc --noEmit          # typecheck
pnpm expo lint                  # lint
pnpm dlx expo-doctor            # dependency/config diagnosis
pnpm expo export --platform web # build check (delete dist/ afterwards)
pnpm build:web                  # static web build for Apache/cPanel (public/.htaccess = SPA fallback)
pnpm expo install <package>     # ALWAYS use this to add deps (SDK-compatible versions)
```

Run typecheck, lint and tests before declaring a task done.

- `pnpm-workspace.yaml` uses `allowBuilds` to skip the `@parcel/watcher` build script (prebuilt binaries are used); pnpm 11 fails installs on unapproved build scripts.
- Expo Go only includes its bundled native modules. Don't add libraries with native code that Expo Go lacks (e.g. a native date picker): the app must keep working in Expo Go.

## Architecture

```
src/app/              Expo Router routes (every file is a screen)
src/components/       Shared UI (theme tokens, Button, Field, Screen, confirm)
src/components/charts Growth chart (SVG) and its tabs/toggle section
src/lib/              Pure logic + store (no UI except store.tsx)
src/data/who/         WHO LMS tables as JSON (see SOURCES.md)
```

Data flow: `StoreProvider` (in `src/app/_layout.tsx`) loads state from AsyncStorage → screens use `useStore()` for CRUD → child detail screen passes the child + its measurements to `ChartsSection` → `scores.ts` turns measurements into chart points with z-scores (`who.ts`) → `GrowthChart` draws reference curves (`who.ts`) + points + projection (`trend.ts`).

### WHO math (`src/lib/who.ts`)
- Three indicators: `lfa` length-for-age (x = age in **days**, 0–730), `wfa` weight-for-age (x = days), `wfl` weight-for-length (x = length in **cm**, 45–110, 0.1 steps). Sex is `'M' | 'F'`, each with its own table.
- JSON rows are `[x, L, M, S]` from the WHO "expanded" tables, unrounded. `lmsAt` interpolates linearly between rows and returns `null` outside the range; callers must handle `null`.
- For `wfa`/`wfl`, z-scores beyond ±3 use the WHO **restricted LMS method** (SD3 + multiples of the SD2–SD3 distance). `zScore` and `referenceCurve` both use it so drawn lines and scores agree — keep them consistent if you change either. `lfa` uses the plain LMS formula.
- Tests in `who.test.ts` check against values published by WHO; don't loosen them to make a change pass.

### Age (`src/lib/age.ts`)
Dates are stored as `YYYY-MM-DD` strings and parsed as UTC to avoid timezone off-by-one. Age in days is the x-axis unit; months for display/axes = days / 30.4375.

### Trend (`src/lib/trend.ts`)
Projection is fitted in **z-space**, not in cm/kg: least squares of z vs age over the shortest recent tail with ≥3 points spanning ≥28 days (all points if fewer; needs ≥2 points spanning ≥14 days), so dense weigh-ins still give a ~4-week trend, extended 60 days from the last point's z (clamped to day 730) and mapped back with `valueAtZ`, so it follows the percentile curves' shape. No projection for `wfl`. The child's own line uses d3 `curveMonotoneX` (falls back to linear if x isn't non-decreasing).

### Persistence (`src/lib/storage.ts`, `src/lib/store.tsx`)
- Single AsyncStorage key `baby-metrics:v1` holding `{ version: 1, children, measurements }` (AsyncStorage maps to `localStorage` on web). `loadState` returns an empty state on missing/corrupt/wrong-version data. If the shape changes, bump the key/version and migrate.
- `store.tsx` exports pure state transitions (`addChildTo`, `deleteChildFrom`, …) used by the provider and the tests. Deleting a child cascades to its measurements.
- Validation (`validation.ts`) is hand-written and returns Spanish error messages keyed by field (`form` for cross-field errors).

## Platform gotchas
- Deploy: `azure-pipelines.yml` builds and FTP-uploads to cPanel (single environment: PRD). `public/.htaccess` is the production .htaccess (uploaded separately, FtpUpload skips dotfiles); `public/maintenance.html` must stay self-contained (inline CSS, no app assets) since it's served alone in maintenance mode; `public/health.txt` is the deploy health check.
- Web is a single-page app (`app.json` → `web.output: "single"`). Server output caused hydration mismatches with the light/dark theme; there's no server-side need.
- `Alert.alert` doesn't work on web: use `confirm()` from `src/components/confirm.ts`.
- Never put `onPress` on react-native-svg elements: on web it leaks responder props to the DOM ("Unknown event handler property onResponder…", shown by Metro as `ERROR … WebShape.js`), and a direct `onClick` is dropped. Chart touch targets are absolutely positioned `Pressable`s layered over the `<Svg>` in `GrowthChart.tsx`.
- Fullscreen chart gestures on mobile web need `touch-action: none` on the gesture wrapper (`useChartZoom().webStyle`) plus `gesturestart`/`gesturechange` preventDefault for iOS Safari; otherwise the browser keeps pinch/drag/double-tap for page zoom and scroll and the PanResponder never sees them.
- Numeric inputs accept a decimal comma or dot ("3,5"); display uses a decimal comma.
- Picking files on native: use `File.pickFileAsync` (expo-file-system), not expo-document-picker + `new File(uri)`. In Expo Go the document picker's cache copy is outside the project sandbox and reading it fails with "Missing 'READ' permission". expo-document-picker is only used on web (`fileio.web.ts`).

## Scope
Deliberately small (YAGNI): 0–2 years only, chronological age (no preterm corrected age), percentiles and z-scores. Chile's MINSAL uses the same WHO 2006 standards for 0–5 years, so there's no separate Chilean dataset.

## Git workflow
Work on a `feat/<name>` branch per phase/feature, commit only that work, then merge into `main` with `--no-ff`. Don't push unless asked.
