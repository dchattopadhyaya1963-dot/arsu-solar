import React, { useState } from 'react';
import { Check, Cloud, Copy, Globe, Layers, Smartphone, Terminal } from 'lucide-react';

interface CodeBlockProps {
  title: string;
  code: string;
}

const CodeBlock: React.FC<CodeBlockProps> = ({ title, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between px-3.5 py-2 bg-slate-800/80 border-b border-slate-700">
        <span className="text-[11px] font-medium text-slate-300">{title}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-300 hover:text-white transition"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="p-3.5 text-xs overflow-x-auto leading-relaxed font-mono">{code}</pre>
    </div>
  );
};

export const DeployTab: React.FC = () => {
  return (
    <div className="space-y-5">
      {/* Intro Hero */}
      <div className="bg-gradient-to-br from-brand-800 to-brand-900 text-white rounded-2xl p-5 sm:p-6 shadow-sm">
        <h2 className="text-lg sm:text-xl font-bold mb-1.5">
          Web &amp; Mobile Deployment Procedure
        </h2>
        <p className="text-xs sm:text-sm text-brand-100 max-w-3xl leading-relaxed">
          ARSU SOLAR is built as a single-codebase <strong>React + TypeScript + Vite Progressive Web App (PWA)</strong> with
          ready-to-use configs for <strong>Vercel</strong>, <strong>Netlify</strong>, and <strong>Capacitor</strong> (native Android APK/AAB &amp; iOS App Store).
          Zero backend server is required to deploy and run commercially.
        </p>
        <div className="flex flex-wrap gap-2 mt-4 text-[11px] font-semibold">
          <span className="px-2.5 py-1 rounded-full bg-white/15">vercel.json included</span>
          <span className="px-2.5 py-1 rounded-full bg-white/15">netlify.toml included</span>
          <span className="px-2.5 py-1 rounded-full bg-white/15">PWA manifest + SW included</span>
          <span className="px-2.5 py-1 rounded-full bg-white/15">capacitor.config.ts included</span>
          <span className="px-2.5 py-1 rounded-full bg-white/15">GitHub Actions Android APK included</span>
        </div>
      </div>

      {/* Step 1: Local Verification */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2.5">
          <span className="h-8 w-8 rounded-lg bg-slate-100 text-slate-800 flex items-center justify-center">
            <Terminal className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900">
              1. Local Build &amp; Testing
            </h3>
            <p className="text-xs text-slate-500">Install dependencies, launch dev server, and generate production bundle in <code>dist/</code>.</p>
          </div>
        </div>
        <CodeBlock
          title="Terminal / PowerShell"
          code={`cd hybrid-solar-app
npm install
npm run dev      # Start local dev server (http://localhost:5173)
npm run build    # Type-check & build production bundle to dist/
npm run preview  # Preview production build locally`}
        />
      </div>

      {/* Step 2: Web Deployment */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="h-8 w-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
            <Globe className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900">
              2. Web Deployment (Free HTTPS Hosting + Custom Domain)
            </h3>
            <p className="text-xs text-slate-500">Choose any static CDN provider below — all give automatic SSL certificates.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">Option A: Vercel (Recommended)</h4>
            <p className="text-xs text-slate-600">
              Push the repo to GitHub and import into Vercel (uses included <code>vercel.json</code>), OR deploy directly with the CLI:
            </p>
            <CodeBlock
              title="Vercel CLI"
              code={`npm install -g vercel
vercel login
vercel --prod   # Deploys dist/ with HTTPS in ~30 seconds`}
            />
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">Option B: Netlify / Cloudflare Pages</h4>
            <p className="text-xs text-slate-600">
              Connect Git repo (uses included <code>netlify.toml</code>) with Build command <code>npm run build</code> and Publish directory <code>dist</code>.
            </p>
            <CodeBlock
              title="Netlify CLI"
              code={`npm install -g netlify-cli
netlify login
npm run build
netlify deploy --prod --dir=dist`}
            />
          </div>
        </div>
      </div>

      {/* Step 3: Mobile Deployment (PWA + Native Capacitor) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Instant PWA */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Cloud className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                3A. Instant Mobile App (PWA — Zero Store Fees)
              </h3>
              <p className="text-xs text-slate-500">Works offline immediately after deploying to HTTPS web hosting.</p>
            </div>
          </div>
          <ul className="text-xs text-slate-700 space-y-2 list-disc pl-5">
            <li>
              <strong>Android (Chrome):</strong> Open your deployed HTTPS URL → tap <strong>⋮ Menu → Install app / Add to Home screen</strong>. Launches full-screen like a native app!
            </li>
            <li>
              <strong>iPhone / iPad (Safari):</strong> Open URL → tap <strong>Share → Add to Home Screen</strong>.
            </li>
            <li>
              Offline caching is already enabled via <code>public/sw.js</code> and app identity via <code>public/manifest.webmanifest</code>.
            </li>
          </ul>
        </div>

        {/* Native Capacitor */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-lg bg-pcs-50 text-pcs-700 flex items-center justify-center">
              <Smartphone className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                3B. Native Android (APK/Play Store) &amp; iOS (App Store)
              </h3>
              <p className="text-xs text-slate-500">Wrap the exact same web build using Capacitor (<code>capacitor.config.ts</code> ready).</p>
            </div>
          </div>
          <CodeBlock
            title="Option 1: Cloud Android APK (No Android Studio Needed!)"
            code={`# Push this repo to GitHub -> Actions tab automatically runs
# .github/workflows/android-apk.yml and builds:
#   ARSU-SOLAR-Android-APK (app-debug.apk)
# Download & install directly on Android business phones!`}
          />
          <CodeBlock
            title="Option 2: Local Capacitor Native Build (Play Store / App Store)"
            code={`# 1. Install Capacitor (requires JDK 17 + Android Studio)
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios

# 2. Build web assets & add native platforms
npm run build
npx cap add android
npx cap add ios     # Requires macOS + Xcode

# 3. Sync changes & open IDE to build Signed AAB / IPA
npx cap sync
npx cap open android  # Android Studio -> Build Signed APK/AAB
npx cap open ios      # Xcode -> Archive -> TestFlight / App Store`}
          />
        </div>
      </div>

      {/* Step 4: Scaling for Business / SaaS */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
        <div className="flex items-center gap-2.5 mb-3">
          <span className="h-8 w-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
            <Layers className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900">
              4. Commercial / SaaS Upgrade Roadmap (Optional)
            </h3>
            <p className="text-xs text-slate-500">When expanding to a sales team or multi-branch EPC business.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="font-bold text-slate-900 mb-1">Cloud Database &amp; Auth</div>
            <p className="text-slate-600">Connect Supabase or Firebase to store customer leads, multi-user login, role permissions, and synced proposal history.</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="font-bold text-slate-900 mb-1">Live Satellite Irradiance API</div>
            <p className="text-slate-600">Integrate PVGIS (EU free API) or NASA POWER API with GPS coordinates to auto-fetch 12-month GHI &amp; temperature profiles.</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="font-bold text-slate-900 mb-1">White-Label &amp; CRM Export</div>
            <p className="text-slate-600">Upload company logo, digital signature, e-sign approval links, WhatsApp PDF sharing, and Zoho/HubSpot lead sync.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
