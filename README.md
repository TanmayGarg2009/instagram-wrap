# Unwrapped — Instagram Wrapped Generator (`instawrap.axistiers.in`)

Turn any Meta Instagram JSON export `.zip` into **6 shareable 9:16 story slides (`1080×1920` or `2160×3840` PNG/JPG)** across **10 pre-made themes**—with a blurred 10-step visual export guide, a full studio customizer, offline PWA support, and **100% on-device parsing (no data ever leaves your device)**.

## Features
- **10 Pre-Made Themes** (with live placeholder previews before uploading):
  - Glassmorphism · Sunset Gradient · Editorial Cream · Neon Brutalist · Minimal Mono · Midnight Emerald · Sakura Dream · Retro Vaporwave · Solar Amber · Oceanic Frost
- **Full Studio Editor (4 Tabs: Themes, Design, Chats, Text):**
  - 12 quick color palettes, custom Accent/Secondary/Text/Background pickers, Gradient & Solid background modes, **custom background photo upload**, 12+ curated fonts + **custom `.ttf`/`.otf`/`.woff`/`.woff2` font upload**, heading scale/case, corner roundness, glass blur, card opacity, border width, aurora glow, film grain, vignette, prism rings, and **Surprise Me** randomizer.
  - Searchable exclude/re-include chat manager with Excluded chips & **Restore all**.
  - Custom Display Name, `@Handle`, Timeframe pill, Vibe badge, Archetype title, Roast lines, Footer text, anonymous toggle, and PNG/JPG at 1× HD or 2× 4K.
  - Subtle non-removable watermark on the final slide (`Get yours at instawrap.axistiers.in`).
- **Auto-Saved Locally (IndexedDB + localStorage):**
  - Parsed Instagram data, custom uploaded fonts, background images, excluded chats, and all editor styles survive reloads & tab closes—with a one-click **Clear saved** button.
- **10-Step Annotated Export Guide** — Permanently redacted screenshots (`public/steps/step-01.png` – `step-10.png`).
- **Streaming ZIP Parsing (`@zip.js/zip.js`) & Offline PWA (`vite-plugin-pwa`)** — Works smoothly on 200 MB–2 GB phone exports and fully offline after first visit.

## Local Development
```bash
npm install
npm run dev
```

## Build & Host on Cloudflare Pages
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Privacy headers:** included via `public/_headers`

## Privacy
No data ever leaves your computer or phone. There is no backend, no database server, no account login, and no tracking.
