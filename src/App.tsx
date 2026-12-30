import React, { useEffect, useMemo, useState } from 'react';
import {
  Cpu,
  FileSpreadsheet,
  Gauge,
  LayoutDashboard,
  Network,
  Rocket,
  RotateCcw,
  Settings,
  Sun,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_BUSINESS_PROFILE,
  DEFAULT_CLIENT_INFO,
  DEFAULT_COMPONENT_RATES,
  DEFAULT_CONFIG,
  INDUSTRIAL_DEFAULT_LOADS,
  LOCATION_PRESETS,
  RESIDENTIAL_DEFAULT_LOADS,
} from './data/presets';
import { calculateSolarSystem } from './engine/solarEngine';
import { generateDefaultBom } from './engine/bomEngine';
import {
  BomItem,
  BusinessProfile,
  ClientInfo,
  ComponentRates,
  LoadItem,
  SystemConfig,
  UserSegment,
} from './types/solar';
import { OverviewTab } from './components/OverviewTab';
import { LoadsTab } from './components/LoadsTab';
import { MpptAreaTab } from './components/MpptAreaTab';
import { NetMeteringTab } from './components/NetMeteringTab';
import { DiagramTab } from './components/DiagramTab';
import { BomProposalTab } from './components/BomProposalTab';
import { DeployTab } from './components/DeployTab';
import { BlockDiagram } from './components/BlockDiagram';
import { BrandRatesModal } from './components/BrandRatesModal';

const STORAGE_KEY = 'arsu_solar_project_v1';
const BRAND_KEY = 'arsu_solar_brand_v1';

type TabId = 'overview' | 'loads' | 'mppt' | 'netmeter' | 'diagram' | 'bom' | 'deploy';

const TABS: { id: TabId; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'loads', label: 'Loads & DF', shortLabel: 'Loads', icon: Zap },
  { id: 'mppt', label: 'Solar & MPPT', shortLabel: 'MPPT', icon: Cpu },
  { id: 'netmeter', label: 'Net Metering', shortLabel: 'Metering', icon: Gauge },
  { id: 'diagram', label: 'Block Diagram', shortLabel: 'Diagram', icon: Network },
  { id: 'bom', label: 'BOM & Proposal', shortLabel: 'BOM', icon: FileSpreadsheet },
  { id: 'deploy', label: 'Deploy', shortLabel: 'Deploy', icon: Rocket },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [config, setConfig] = useState<SystemConfig>(DEFAULT_CONFIG);
  const [loads, setLoads] = useState<LoadItem[]>(RESIDENTIAL_DEFAULT_LOADS);
  const [client, setClient] = useState<ClientInfo>(DEFAULT_CLIENT_INFO);
  const [business, setBusiness] = useState<BusinessProfile>(DEFAULT_BUSINESS_PROFILE);
  const [rates, setRates] = useState<ComponentRates>(DEFAULT_COMPONENT_RATES);
  const [bomOverride, setBomOverride] = useState<BomItem[] | null>(null);
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  };

  // Load saved project & brand/rates on mount if present
  useEffect(() => {
    try {
      const rawBrand = localStorage.getItem(BRAND_KEY);
      if (rawBrand) {
        const bParsed = JSON.parse(rawBrand);
        if (bParsed.business) setBusiness({ ...DEFAULT_BUSINESS_PROFILE, ...bParsed.business });
        if (bParsed.rates) {
          setRates({
            ...DEFAULT_COMPONENT_RATES,
            ...bParsed.rates,
            panelPrices: { ...DEFAULT_COMPONENT_RATES.panelPrices, ...(bParsed.rates.panelPrices || {}) },
            inverterPrices: {
              ...DEFAULT_COMPONENT_RATES.inverterPrices,
              ...(bParsed.rates.inverterPrices || {}),
            },
            structCostPerKW: {
              ...DEFAULT_COMPONENT_RATES.structCostPerKW,
              ...(bParsed.rates.structCostPerKW || {}),
            },
          });
        }
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.config && Array.isArray(parsed.loads)) {
          setConfig({ ...DEFAULT_CONFIG, ...parsed.config });
          setLoads(parsed.loads);
          if (parsed.client) setClient({ ...DEFAULT_CLIENT_INFO, ...parsed.client });
          if (Array.isArray(parsed.bom)) setBomOverride(parsed.bom);
        }
      }
    } catch {
      // Ignore corrupt storage
    }
  }, []);

  const calc = useMemo(() => calculateSolarSystem(loads, config), [loads, config]);
  const autoBom = useMemo(() => generateDefaultBom(calc, config, rates), [calc, config, rates]);
  const bom = bomOverride ?? autoBom;

  const handleSaveBrandRates = (nextBrand: BusinessProfile, nextRates: ComponentRates) => {
    setBusiness(nextBrand);
    setRates(nextRates);
    setClient((prev) => ({
      ...prev,
      vendorName: nextBrand.companyName,
      preparedBy: nextBrand.defaultEngineer || prev.preparedBy,
    }));
    // Clear manual BOM override so updated default rates apply immediately
    setBomOverride(null);
    try {
      localStorage.setItem(BRAND_KEY, JSON.stringify({ business: nextBrand, rates: nextRates }));
    } catch {
      // Storage quota fallback
    }
    showToast('Branding & default component rates saved and applied!');
  };

  const handleConfigChange = (patch: Partial<SystemConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleSwitchSegment = (seg: UserSegment) => {
    if (seg === config.segment) return;
    if (seg === 'industrial') {
      setLoads(INDUSTRIAL_DEFAULT_LOADS);
      setConfig((prev) => ({
        ...prev,
        segment: 'industrial',
        systemMode: 'hybrid',
        lastMonthUnits: 6400,
        sanctionedLoadKW: 45,
        tariffRate: 9.8,
        fixedCharge: 1850,
        panelPresetId: 'topcon-580',
        autoPanelCount: true,
        autoInverter: true,
        autoBattery: true,
        backupAutonomyHours: 2.5,
        applySubsidy: false,
        roofType: 'metal_shed',
        tiltAngleDeg: 10,
      }));
      setClient((prev) => ({ ...prev, companyOrHome: 'Sample Manufacturing Unit' }));
      setBomOverride(null);
      showToast('Switched to Commercial / Industrial preset');
    } else {
      setLoads(RESIDENTIAL_DEFAULT_LOADS);
      setConfig(DEFAULT_CONFIG);
      setClient(DEFAULT_CLIENT_INFO);
      setBomOverride(null);
      showToast('Switched to Residential preset (matches reference diagram)');
    }
  };

  const handleSaveProject = () => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ config, loads, client, bom: bomOverride, savedAt: new Date().toISOString() })
      );
      showToast('Project saved locally on this device.');
    } catch {
      showToast('Unable to save to browser storage.');
    }
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ config, loads, client, bom, business, rates }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(business.quotePrefix || 'ARSU_SOLAR').replace(/\s+/g, '_')}_${client.quoteRef || 'Project'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Project JSON exported.');
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed.config && Array.isArray(parsed.loads)) {
          setConfig({ ...DEFAULT_CONFIG, ...parsed.config });
          setLoads(parsed.loads);
          if (parsed.client) setClient({ ...DEFAULT_CLIENT_INFO, ...parsed.client });
          if (parsed.business) setBusiness({ ...DEFAULT_BUSINESS_PROFILE, ...parsed.business });
          if (parsed.rates) setRates({ ...DEFAULT_COMPONENT_RATES, ...parsed.rates });
          if (Array.isArray(parsed.bom)) setBomOverride(parsed.bom);
          showToast('Project imported successfully.');
        } else {
          showToast('Invalid project file format.');
        }
      } catch {
        showToast('Could not parse JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const handleResetAll = () => {
    localStorage.removeItem(STORAGE_KEY);
    setConfig(DEFAULT_CONFIG);
    setLoads(RESIDENTIAL_DEFAULT_LOADS);
    setClient(DEFAULT_CLIENT_INFO);
    setBomOverride(null);
    showToast('Reset to default Kolkata Hybrid 7.15 kWp reference setup.');
  };

  const locName = LOCATION_PRESETS.find((l) => l.id === config.locationId)?.name ?? 'Custom';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top App Header */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200 no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-6">
          <div className="h-14 flex items-center justify-between gap-3">
            {/* Brand */}
            <div className="flex items-center gap-2.5 min-w-0">
              {business.logoDataUrl ? (
                <img
                  src={business.logoDataUrl}
                  alt={business.companyName}
                  className="h-9 w-9 rounded-xl object-contain bg-white border border-slate-200 p-0.5 shadow-sm shrink-0"
                />
              ) : (
                <img
                  src="/icon.svg"
                  alt="ARSU SOLAR"
                  className="h-9 w-9 rounded-xl object-cover shadow-sm shrink-0"
                />
              )}
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 leading-none truncate">
                  {business.companyName || 'ARSU SOLAR'}
                </h1>
                <p className="text-[10px] sm:text-[11px] text-slate-500 truncate mt-0.5">
                  {business.tagline || 'Hybrid Solar Solutions · West Bengal, East & NE India'}
                </p>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-50 text-brand-800 text-[11px] font-semibold border border-brand-100">
                {locName} · {calc.actualPvKWp.toFixed(2)} kWp
              </span>

              <button
                type="button"
                onClick={() => setBrandModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 transition"
                title="Customize business name, logo & default rates"
              >
                <Settings className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Brand &amp; Rates</span>
              </button>

              <select
                value={config.currency}
                onChange={(e) =>
                  handleConfigChange({ currency: e.target.value as SystemConfig['currency'] })
                }
                aria-label="Currency"
                className="px-2 py-1 text-xs font-bold bg-slate-100 border border-slate-200 rounded-lg text-slate-700"
              >
                <option value="₹">₹ INR</option>
                <option value="$">$ USD</option>
                <option value="€">€ EUR</option>
              </select>

              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                title="Reset to default reference design"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            </div>
          </div>

          {/* Primary Navigation Tabs */}
          <nav className="flex items-center gap-1 overflow-x-auto lg:flex-wrap lg:overflow-visible no-scrollbar -mx-1 px-1 pb-2">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition shrink-0 ${
                    active
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6">
        {activeTab === 'overview' && (
          <OverviewTab
            calc={calc}
            loads={loads}
            config={config}
            bom={bom}
            onConfigChange={handleConfigChange}
            onNavigateTab={(t) => setActiveTab(t as TabId)}
          />
        )}
        {activeTab === 'loads' && (
          <LoadsTab
            loads={loads}
            config={config}
            calc={calc}
            onLoadsChange={setLoads}
            onConfigChange={handleConfigChange}
            onSwitchSegment={handleSwitchSegment}
          />
        )}
        {activeTab === 'mppt' && (
          <MpptAreaTab calc={calc} config={config} onConfigChange={handleConfigChange} />
        )}
        {activeTab === 'netmeter' && (
          <NetMeteringTab calc={calc} config={config} onConfigChange={handleConfigChange} />
        )}
        {activeTab === 'diagram' && (
          <DiagramTab calc={calc} loads={loads} config={config} onConfigChange={handleConfigChange} />
        )}
        {activeTab === 'bom' && (
          <>
            <BomProposalTab
              bom={bom}
              client={client}
              business={business}
              calc={calc}
              config={config}
              onBomChange={setBomOverride}
              onResetBom={() => {
                setBomOverride(null);
                showToast('BOM synced with latest solar, battery & default rates.');
              }}
              onClientChange={(patch) => setClient((prev) => ({ ...prev, ...patch }))}
              onConfigChange={handleConfigChange}
              onSaveProject={handleSaveProject}
              onExportJson={handleExportJson}
              onImportJson={handleImportJson}
              onOpenBrandSettings={() => setBrandModalOpen(true)}
            />
            {/* Include System Block Diagram automatically in Printable PDF Proposal */}
            <div className="print-only mt-6">
              <BlockDiagram
                calc={calc}
                loads={loads}
                config={config}
                onSimHourChange={() => {}}
                compact
              />
            </div>
          </>
        )}
        {activeTab === 'deploy' && <DeployTab />}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-3.5 px-4 text-center text-[11px] text-slate-500 no-print">
        <strong>{business.companyName || 'ARSU SOLAR'}</strong>
        {business.phone ? ` · ${business.phone}` : ''}
        {business.email ? ` · ${business.email}` : ''} — Engineering estimates for preliminary design &amp; commercial proposals. Verify final string voltage, structural load, and DISCOM net metering norms prior to commissioning.
      </footer>

      {/* Brand & Default Component Rates Modal */}
      {brandModalOpen && (
        <BrandRatesModal
          isOpen={brandModalOpen}
          onClose={() => setBrandModalOpen(false)}
          business={business}
          rates={rates}
          currency={config.currency}
          onSave={handleSaveBrandRates}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg border border-slate-700 no-print">
          {toast}
        </div>
      )}
    </div>
  );
}
