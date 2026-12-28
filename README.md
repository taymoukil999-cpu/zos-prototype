# ZOS prototype 0.0.2.13

A high-speed, zero-bloat, dark-mode **Web OS** that adapts between laptop and iPhone.
Original design, AmeOS-inspired aesthetic (no AmeOS assets/logo). Plain modular
JavaScript (ES modules) — **no build step**, so GitHub Pages serves it as-is.
(TypeScript was skipped on purpose: zero-build static deploy is more reliable here.)

## Phase 1 — Cross-platform OS
- **Desktop/laptop:** draggable/resizable windows (snap, minimize, maximize), desktop
  icons, bottom taskbar, Start menu with search, top status bar.
- **iPhone/mobile (≤760px):** springboard grid with swipeable pages + dots, bottom
  dock, full-screen app cards, swipe-down / home-bar to go home.
- **Boot & lock screen** with real status checks (IndexedDB, network, battery, PWA).
- **Apps:** Files (IndexedDB, upload/download/search), Terminal (`help`, `sysinfo`,
  `theme`, `open`, `ls/cd/mkdir/cat/echo/date/battery`), Code/Text Editor (line
  numbers, save to Files), System Hub (live battery/memory/network/display/GPU/storage
  — honest "Not available" where a browser blocks an API), Notes, Calculator,
  Clock (alarms + stopwatch), Settings (theme/wallpaper/brightness/sounds/reset).
- **Embedded tools in OS windows:** Photopea, Excalidraw, VS Code for Web.
  Photopea + Excalidraw allow iframes; **vscode.dev sends `frame-ancestors 'none'`**
  and refuses embedding — every embed window has an honest *Open in new tab* fallback.
- Everything persists in `localStorage` + IndexedDB. No external libraries/fonts/CDNs
  (embedded tool iframes excepted).

## Phase 2 — PWA + GitHub Pages (free hosting) ✅
- **Launch (laptop):** https://taymoukil999-cpu.github.io/zos-prototype/
  Open it, click/swipe up to unlock. Chrome/Edge can also install it as an app.
- **Launch (iPhone):** open the same URL in **Safari** → **Share → Add to Home
  Screen** → open the ZOS icon for borderless fullscreen. Works offline after
  first load (`manifest.json` + `sw.js`, versioned cache `zos-0.0.2.13`).
- Pages serves branch `main`, folder `/ (root)` (`.nojekyll` included); every push
  to `main` redeploys automatically, no workflow needed.

## Phase 3 — Automated unsigned IPA (GitHub Actions)
- Capacitor config (`com.ztr.zosprototype`, webDir `www/`) + `package.json`.
- `.github/workflows/build-ipa.yml` on `macos-latest`: installs deps, syncs web assets
  to `www/`, `cap add ios` if needed, `cap sync ios`, iOS 15.0 target,
  `xcodebuild CODE_SIGNING_ALLOWED=NO`, packages **`ZOS-prototype-0.0.2.13.ipa`**,
  uploads artifact (+ Release asset on `v*` tags). See `ios/README.md`.
- Unsigned IPA → TrollStore, or sign/sideload with your own Apple ID.
- **Run it:** repo → **Actions** → **Build ZOS prototype IPA** → **Run workflow**
  (branch `main`). When the run finishes green, open it → **Artifacts** →
  download **`ZOS-prototype-0.0.2.13-ipa`** → unzip → `ZOS-prototype-0.0.2.13.ipa`.
- **Install:** TrollStore → **+** → pick the IPA. It is unsigned, so a stock
  iPhone without TrollStore must sign/sideload it (AltStore/Sideloadly, own
  Apple ID) — it does not install by itself. Capacitor shell: the Web OS runs
  inside a native wrapper, it does not replace iOS.

## Honest limits
- A Web OS runs **on top of** Windows/iOS; it cannot replace them.
- iPhone Safari has **no Battery API** — battery shows "Not available" there (real
  values on Chromium/laptop where `getBattery()` exists). Same honesty for
  `deviceMemory`/`performance.memory` (Chromium-only).
- Alarms ring while ZOS is open; a fully closed PWA cannot ring like a native alarm.
- Files/notes live in that browser's storage on that device.

## Run locally
Any static server, e.g. `npm run serve`, then open the printed URL.
Opening `index.html` as a `file://` may block ES modules/service worker in some
browsers — a local server or the Pages URL is the reliable route.
