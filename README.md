# Unwrapped — Instagram Wrapped Generator

Turn any Meta Instagram JSON export `.zip` into **6 shareable 9:16 story slides (`1080×1920` PNG)** across **5 pre-made templates**—with a blurred 10-step visual export guide and **100% browser-side parsing**.

## Features
- **5 Pre-Made Templates** (with live placeholder wrap previews before uploading):
  - **Glassmorphism** — Frosted aurora layers over deep obsidian
  - **Sunset Gradient** — Warm coral, magenta, and golden-hour glow
  - **Editorial Cream** — Print-magazine warmth with Instrument Serif typography
  - **Neon Brutalist** — Pitch black, razor-sharp borders, acid lime accents
  - **Minimal Mono** — Swiss gallery white with vermilion accent dot
- **10-Step Annotated Export Guide** — Phone-frame stepper & grid view with blurred personal info and tap-target arrows (`public/steps/step-01.png` – `step-10.png`).
- **Streaming ZIP Parsing (`@zip.js/zip.js`)** — Uses `BlobReader` to read only the ZIP central directory and stream `.json` entries lazily (skips all media files completely), so even **200 MB–2 GB exports work smoothly on phones** without loading the whole archive into RAM. Properly decodes Meta's UTF-8 mojibake (emojis & Devanagari cleanly preserved) and excludes duplicate `"Reacted ... to your message"` stubs & self-DM notepads.
- **Interactive Studio** — Filter by timeframe (`All Time`, `2026`, `2025`, `Last 12 mo`), exclude specific chats, switch templates live, and download single or all 6 slides as `1080×1920` PNGs.
- **Works Offline (Installable PWA)** — Powered by `vite-plugin-pwa` (Workbox service worker + Web App Manifest + Cloudflare Pages `_headers`). After the first load, the app shell, all 10 step-guide screenshots, cached fonts, and streaming ZIP parsing work with **zero internet connection**—users can even **Add to Home Screen** on Android/iOS.
- **Optional Google Drive Backup Hook** — Disabled by default; see [`docs/GOOGLE_DRIVE_SETUP.md`](./docs/GOOGLE_DRIVE_SETUP.md) for a zero-secret Google Apps Script Web App integration.

## Local Development
```bash
npm install
npm run dev
```

## Build for Production
```bash
npm run build
```

## Where to Host (Free)
Because parsing runs directly in the browser, you can host this as a fast static site:
1. **Cloudflare Pages** (Recommended — generous free bandwidth, instant GitHub deploys)
   - Framework preset: `Vite` · Build command: `npm run build` · Output directory: `dist`
2. **Vercel** (Super simple GitHub integration)
   - Framework preset: `Vite` · Build command: `npm run build` · Output directory: `dist`
3. **GitHub Pages** (`base: './'` is already configured!)
   - Push `dist/` via a GitHub Actions workflow or `gh-pages` branch so it runs at `https://<username>.github.io/instagram-wrap/`.

## Privacy Notice
- By default, **zero files leave the user's browser**.
- All sample preview data (`src/data/sampleWrap.js`) is 100% fictional (`@alex.afterhours`).
- All export tutorial screenshots in `public/steps/` have personal usernames, profile photos, emails, phone numbers, and linked accounts permanently blurred.
