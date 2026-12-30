# ARSU SOLAR — Web & Mobile Deployment Guide

ARSU SOLAR is built as a single-codebase **React + TypeScript + Vite Progressive Web App (PWA)** with zero backend server dependency. You can deploy it to the **Web**, install it directly on **Android/iOS** as an offline-capable **PWA**, or package it into native **Android APK/AAB** and **iOS IPA** binaries using **Capacitor**.

Pre-configured deployment files included in this project:
- `vercel.json` — Vercel SPA rewrite & service-worker cache header
- `netlify.toml` — Netlify build & SPA redirect rules
- `public/manifest.webmanifest` — Installable PWA metadata & icon
- `public/sw.js` — Offline asset caching Service Worker
- `capacitor.config.ts` — Native Android / iOS wrapper configuration
- `.github/workflows/android-apk.yml` — **Cloud Android APK Builder** (no Android Studio required on your PC!)

---

## 1. Local Development & Production Build

```bash
cd hybrid-solar-app
npm install
npm run dev      # Start dev server at http://localhost:5173
npm run build    # Type-check & output production bundle to dist/
npm run preview  # Verify production build locally
```

---

## 2. Web Deployment (HTTPS + Free Tier)

### Option A: Vercel (Recommended)
1. Push this folder to a GitHub/GitLab repository.
2. Go to [vercel.com](https://vercel.com), click **Add New Project**, and import the repository.
3. Vercel auto-detects **Vite** (`npm run build` → `dist/`) and applies `vercel.json`.
4. Click **Deploy**. Your app is live globally over HTTPS in ~30 seconds.

Or via CLI:
```bash
npm install -g vercel
vercel login
vercel --prod
```

### Option B: Netlify
1. Push to Git and connect the repo on [netlify.com](https://netlify.com).
2. `netlify.toml` automatically sets Build command `npm run build`, Publish dir `dist`, and SPA routing.

Or via CLI:
```bash
npm install -g netlify-cli
netlify login
npm run build
netlify deploy --prod --dir=dist
```

### Option C: Cloudflare Pages
- Build command: `npm run build`
- Build output directory: `dist`

### Option D: GitHub Pages
1. Set `base: '/<repo-name>/'` in `vite.config.ts`.
2. Build and publish the `dist/` folder via GitHub Actions or `gh-pages`.

---

## 3. Mobile Deployment

### Option A: Instant Installable PWA (No App Store Approval Needed)
Once hosted on any HTTPS domain above:
- **Android (Chrome / Edge):** Open the app URL → tap **⋮ Menu → Install app / Add to Home screen**.
- **iPhone / iPad (Safari):** Open the app URL → tap **Share → Add to Home Screen**.
- Works full-screen and offline thanks to `public/sw.js` and `public/manifest.webmanifest`.

### Option B: Native Android App (APK / Google Play AAB) via Capacitor
Prerequisites: **Node.js 18+**, **Android Studio**, **Java JDK 17**.

```bash
# 1. Install Capacitor packages
npm install @capacitor/core @capacitor/cli @capacitor/android

# 2. Build the web app
npm run build

# 3. Initialize native Android project (uses capacitor.config.ts)
npx cap add android

# 4. Copy latest web assets into Android project
npx cap sync android

# 5. Open in Android Studio
npx cap open android
```
Inside Android Studio:
- To generate a **test APK**: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
- To publish on **Google Play**: **Build → Generate Signed Bundle / APK → Android App Bundle (.aab)**.

### Option C: Native iOS App (IPA / Apple App Store) via Capacitor
Prerequisites: **macOS** with **Xcode 15+**, **CocoaPods**, and an **Apple Developer Account**.

```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios
npm run build
npx cap add ios
npx cap sync ios
npx cap open ios
```
Inside Xcode:
1. Select your **Signing Team** under *Signing & Capabilities*.
2. Test on Simulator or connected iPhone.
3. Choose **Product → Archive → Distribute App** to upload to **TestFlight / App Store Connect**.

---

## 4. Updating Existing Mobile Builds
Whenever you edit the React UI or calculation engine:
```bash
npm run build && npx cap sync
```
Then rebuild the APK/AAB or IPA in Android Studio / Xcode.

---

## 5. Optional Commercial / SaaS Scaling Roadmap
- **Cloud Database & Auth:** Add Supabase or Firebase for user accounts, team CRM, and cloud-synced client proposals.
- **Live Satellite Irradiance API:** Connect GPS coordinates to the free **PVGIS** or **NASA POWER** API for location-exact monthly GHI & ambient temperature extremes.
- **Server-side PDF & WhatsApp Sharing:** Generate branded PDFs with custom company logo, QR verification code, and one-click WhatsApp quote links.
