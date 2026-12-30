import React, { useState } from 'react';
import { Building2, IndianRupee, RotateCcw, Sun, Trash2, Upload, X } from 'lucide-react';
import {
  DEFAULT_BUSINESS_PROFILE,
  DEFAULT_COMPONENT_RATES,
  INVERTER_PRESETS,
  PANEL_PRESETS,
  ROOF_TYPE_META,
} from '../data/presets';
import { BusinessProfile, ComponentRates } from '../types/solar';

interface BrandRatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  business: BusinessProfile;
  rates: ComponentRates;
  currency: string;
  onSave: (business: BusinessProfile, rates: ComponentRates) => void;
}

export const BrandRatesModal: React.FC<BrandRatesModalProps> = ({
  isOpen,
  onClose,
  business,
  rates,
  currency,
  onSave,
}) => {
  const [tab, setTab] = useState<'brand' | 'rates'>('brand');
  const [draftBrand, setDraftBrand] = useState<BusinessProfile>(business);
  const [draftRates, setDraftRates] = useState<ComponentRates>(rates);
  const [logoError, setLogoError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);
    if (!file.type.startsWith('image/')) {
      setLogoError('Please choose a PNG, JPG, SVG, or WebP image file.');
      return;
    }
    if (file.size > 600 * 1024) {
      setLogoError('Logo image is larger than 600 KB. Please use a smaller file for fast offline storage.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDraftBrand((prev) => ({ ...prev, logoDataUrl: String(reader.result) }));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleApply = () => {
    onSave(draftBrand, draftRates);
    onClose();
  };

  const handleReset = () => {
    if (tab === 'brand') {
      setDraftBrand(DEFAULT_BUSINESS_PROFILE);
    } else {
      setDraftRates(DEFAULT_COMPONENT_RATES);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Business Branding and Default Component Rates"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Business Branding &amp; Default Component Rates
            </h2>
            <p className="text-xs text-slate-500">
              Customize your logo, company info, and pricing — updates header, BOM, Cost/Wp &amp; PDF proposals instantly.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200 hover:text-slate-900 transition"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="flex gap-1 px-5 pt-3 border-b border-slate-100 bg-white">
          <button
            type="button"
            onClick={() => setTab('brand')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-xl border-b-2 transition ${
              tab === 'brand'
                ? 'border-brand-600 text-brand-700 bg-brand-50/50'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" /> Company Name &amp; Logo
          </button>
          <button
            type="button"
            onClick={() => setTab('rates')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-xl border-b-2 transition ${
              tab === 'rates'
                ? 'border-brand-600 text-brand-700 bg-brand-50/50'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <IndianRupee className="h-3.5 w-3.5" /> Default Component Rates ({currency})
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'brand' ? (
            <>
              {/* Live Header Preview & Logo Upload */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  {draftBrand.logoDataUrl ? (
                    <img
                      src={draftBrand.logoDataUrl}
                      alt="Company logo preview"
                      className="h-12 w-12 rounded-xl object-contain bg-white border border-slate-200 p-1 shrink-0"
                    />
                  ) : (
                    <img
                      src="/icon.svg"
                      alt="ARSU SOLAR"
                      className="h-12 w-12 rounded-xl object-cover shadow-sm shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-base font-extrabold text-slate-900 truncate">
                      {draftBrand.companyName || 'Your Solar Company'}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {draftBrand.tagline || 'Hybrid Solar PV Solutions'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 cursor-pointer transition">
                    <Upload className="h-3.5 w-3.5" /> Upload Logo
                    <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                  </label>
                  {draftBrand.logoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setDraftBrand((p) => ({ ...p, logoDataUrl: null }))}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition"
                      title="Remove custom logo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              {logoError && (
                <p className="text-xs font-medium text-rose-600 -mt-3">{logoError}</p>
              )}

              {/* Company Profile Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Business / Company Name</label>
                  <input
                    type="text"
                    value={draftBrand.companyName}
                    onChange={(e) => setDraftBrand((p) => ({ ...p, companyName: e.target.value }))}
                    placeholder="e.g., Bengal Sun Power Pvt. Ltd."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Tagline / Subtitle</label>
                  <input
                    type="text"
                    value={draftBrand.tagline}
                    onChange={(e) => setDraftBrand((p) => ({ ...p, tagline: e.target.value }))}
                    placeholder="e.g., Authorised Solar EPC · East & NE India"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">GSTIN / Registration No.</label>
                  <input
                    type="text"
                    value={draftBrand.gstin}
                    onChange={(e) => setDraftBrand((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
                    placeholder="e.g., 19ABCDE1234F1Z5"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Quote Ref Prefix</label>
                  <input
                    type="text"
                    value={draftBrand.quotePrefix}
                    onChange={(e) => setDraftBrand((p) => ({ ...p, quotePrefix: e.target.value }))}
                    placeholder="e.g., BSP-2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Business Phone / WhatsApp</label>
                  <input
                    type="text"
                    value={draftBrand.phone}
                    onChange={(e) => setDraftBrand((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Business Email</label>
                  <input
                    type="email"
                    value={draftBrand.email}
                    onChange={(e) => setDraftBrand((p) => ({ ...p, email: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Website (Optional)</label>
                  <input
                    type="text"
                    value={draftBrand.website}
                    onChange={(e) => setDraftBrand((p) => ({ ...p, website: e.target.value }))}
                    placeholder="e.g., www.yourcompany.in"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Default Engineer Name</label>
                  <input
                    type="text"
                    value={draftBrand.defaultEngineer}
                    onChange={(e) => setDraftBrand((p) => ({ ...p, defaultEngineer: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-600 mb-1">Office Address (shown on PDF Proposal)</label>
                  <input
                    type="text"
                    value={draftBrand.address}
                    onChange={(e) => setDraftBrand((p) => ({ ...p, address: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-5 text-xs">
              {/* Solar Panels */}
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2">
                  Solar PV Module Prices (per Panel, excl. GST)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {PANEL_PRESETS.map((p) => {
                    const price = draftRates.panelPrices[p.id] ?? p.unitPrice;
                    const perWp = price / p.wattage;
                    return (
                      <div key={p.id} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-semibold text-slate-800">{p.name}</span>
                          <span className="text-[10px] font-bold text-brand-700">
                            {currency}{perWp.toFixed(1)}/Wp
                          </span>
                        </div>
                        <input
                          type="number"
                          min={0}
                          step={100}
                          value={price}
                          onChange={(e) =>
                            setDraftRates((prev) => ({
                              ...prev,
                              panelPrices: { ...prev.panelPrices, [p.id]: Math.max(0, Number(e.target.value)) },
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Inverters / Hybrid PCS */}
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2">
                  Inverter / Hybrid PCS Prices (per Unit, excl. GST)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {INVERTER_PRESETS.map((inv) => (
                    <div key={inv.id} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70">
                      <label className="block font-semibold text-slate-700 mb-1 truncate" title={inv.name}>
                        {inv.acKW} kW ({inv.phase === '1-Phase' ? '1-Ph' : '3-Ph'})
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={draftRates.inverterPrices[inv.id] ?? inv.unitPrice}
                        onChange={(e) =>
                          setDraftRates((prev) => ({
                            ...prev,
                            inverterPrices: {
                              ...prev.inverterPrices,
                              [inv.id]: Math.max(0, Number(e.target.value)),
                            },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Battery, Metering, EMS & Installation */}
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2">
                  Battery, Metering &amp; Installation Rates (excl. GST)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70">
                    <label className="block font-semibold text-slate-700 mb-1">LFP Battery ({currency}/kWh)</label>
                    <input
                      type="number"
                      min={0}
                      step={250}
                      value={draftRates.lfpPerKWh}
                      onChange={(e) =>
                        setDraftRates((p) => ({ ...p, lfpPerKWh: Math.max(0, Number(e.target.value)) }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                    />
                  </div>
                  <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70">
                    <label className="block font-semibold text-slate-700 mb-1">Lead-Acid ({currency}/kWh)</label>
                    <input
                      type="number"
                      min={0}
                      step={250}
                      value={draftRates.leadAcidPerKWh}
                      onChange={(e) =>
                        setDraftRates((p) => ({ ...p, leadAcidPerKWh: Math.max(0, Number(e.target.value)) }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                    />
                  </div>
                  <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70">
                    <label className="block font-semibold text-slate-700 mb-1">Install &amp; Liason ({currency}/kWp)</label>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={draftRates.installCostPerKW}
                      onChange={(e) =>
                        setDraftRates((p) => ({ ...p, installCostPerKW: Math.max(0, Number(e.target.value)) }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                    />
                  </div>
                  <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70">
                    <label className="block font-semibold text-slate-700 mb-1">Net Meter 1-Ph Set ({currency})</label>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={draftRates.netMeter1Ph}
                      onChange={(e) =>
                        setDraftRates((p) => ({ ...p, netMeter1Ph: Math.max(0, Number(e.target.value)) }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                    />
                  </div>
                  <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70">
                    <label className="block font-semibold text-slate-700 mb-1">Net Meter 3-Ph Set ({currency})</label>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={draftRates.netMeter3Ph}
                      onChange={(e) =>
                        setDraftRates((p) => ({ ...p, netMeter3Ph: Math.max(0, Number(e.target.value)) }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                    />
                  </div>
                  <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70">
                    <label className="block font-semibold text-slate-700 mb-1">EMS / Cloud Dongle ({currency})</label>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={draftRates.emsKit}
                      onChange={(e) =>
                        setDraftRates((p) => ({ ...p, emsKit: Math.max(0, Number(e.target.value)) }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                    />
                  </div>
                </div>
              </div>

              {/* Mounting Structure Rates */}
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2">
                  Mounting Structure Rates ({currency}/kWp, excl. GST)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {Object.entries(ROOF_TYPE_META).map(([key, meta]) => (
                    <div key={key} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70">
                      <label className="block font-semibold text-slate-700 mb-1 truncate" title={meta.label}>
                        {meta.label}
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={100}
                        value={draftRates.structCostPerKW[key] ?? meta.structCostPerKW}
                        onChange={(e) =>
                          setDraftRates((p) => ({
                            ...p,
                            structCostPerKW: {
                              ...p.structCostPerKW,
                              [key]: Math.max(0, Number(e.target.value)),
                            },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-slate-200 bg-slate-50/70">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200 transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset {tab === 'brand' ? 'Branding' : 'Rates'} to Defaults
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200 transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-4 py-1.5 rounded-lg text-xs font-bold bg-brand-600 hover:bg-brand-700 text-white shadow-sm transition"
            >
              Save &amp; Apply Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
