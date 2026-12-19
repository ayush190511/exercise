# Amber Run

Fast, mobile-first, 100% static client-side fitness web app built with **Astro**, **React islands**, **TypeScript**, and **Tailwind CSS** — designed for free deployment on **Cloudflare Pages** with zero backend and zero external API keys.

## Features
- **Local-First Persistence:** Workout check-ins, set logs, nutrition/hydration, weigh-ins, progression notes, and settings stored in `localStorage` with 1-click JSON export/import.
- **Smart Date & Alternate-Saturday Engine:** Auto-detects today's routine, computes the monthly Saturday ordinal (`Math.ceil(date / 7)`), switches between `Sat Off` (1st & 3rd) and `Sat Work` (2nd, 4th & 5th), offers manual per-week flips, Option A/B time slots, and flags **Weeks 5 & 11 as Deload Weeks** (halving displayed strength sets).
- **Articulated Animated SVG Mannequin (`<MannequinGuide />`):** 29 distinct poses interpolated via `requestAnimationFrame` with burnt-copper active muscle/tendon highlights, props (mat, wall, chair, doorframe), and live `3-2-1` tempo sync.
- **Multi-Mode Workout Timer:** Run/Interval mode (including Wednesday's `5m warm-up + 5×[1m hard / 1m easy] + 5m cool-down`), `3-2-1` Strength Tempo + automatic rest timer + rep logger, and Deep Yoga mode with Left→5s→Right side transitions, 4s/6s breathing pacer, and contract-relax cues.
- **Offline & Mobile Ready:** PWA manifest + cache-first service worker, Screen Wake Lock API, synthesized Web Audio chimes, and optional Web Speech API voice cues.

## Commands
```bash
npm install
npm run dev      # Local dev server
npm run build    # Runs astro check && astro build -> dist/
npm run preview  # Preview built static site
```

## Deploy to Cloudflare (`amberrun`)
Live URL: `https://amberrun.ayushmishra642001.workers.dev`

This app is configured with `wrangler.jsonc` for **Cloudflare Workers Static Assets** (`./dist`):
- **Build command:** `npm run build`
- **Deploy command:** `npx wrangler deploy`
- **One-time CLI deploy:** `npx wrangler login` then `npm run deploy`
- **CI auto-deploy:** In Cloudflare Dashboard → `amberrun` → **Automate your CI**, connect `ayush190511/exercise` (`main`) with build command `npm run build` and deploy command `npx wrangler deploy`.
