import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Download,
  FileSpreadsheet,
  Leaf,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { BomItem, BusinessProfile, ClientInfo, ComponentRates, SolarCalculationResult, SystemConfig } from '../types/solar';
import { computeBomTotals, exportBomToCsv, formatMoney } from '../engine/bomEngine';

interface BomProposalTabProps {
  bom: BomItem[];
  client: ClientInfo;
  business: BusinessProfile;
  calc: SolarCalculationResult;
  config: SystemConfig;
  onBomChange: (bom: BomItem[]) => void;
  onResetBom: () => void;
  onClientChange: (patch: Partial<ClientInfo>) => void;
  onConfigChange: (patch: Partial<SystemConfig>) => void;
  onSaveProject: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onOpenBrandSettings: () => void;
}

export const BomProposalTab: React.FC<BomProposalTabProps> = ({
  bom,
  client,
  business,
  calc,
  config,
  onBomChange,
  onResetBom,
  onClientChange,
  onConfigChange,
  onSaveProject,
  onExportJson,
  onImportJson,
  onOpenBrandSettings,
}) => {
  const [newDesc, setNewDesc] = useState('');
  const [newCat, setNewCat] = useState('Custom / Civil');
  const [newPrice, setNewPrice] = useState(5000);
  const [newQty, setNewQty] = useState(1);

  const totals = computeBomTotals(bom, calc.subsidyAmount);
  const costPerWp = calc.actualPvKWp > 0 ? totals.netInvestment / (calc.actualPvKWp * 1000) : 0;
  const simplePayback = calc.annualSavings > 0 ? totals.netInvestment / calc.annualSavings : 0;

  // 25-year cumulative savings & ROI projection
  const roiData = useMemo(() => {
    const arr = [];
    let cumCash = -totals.netInvestment;
    const esc = config.tariffEscalationPct / 100;
    const omRate = config.maintenancePctPerYr / 100;
    const annualOm0 = totals.grandTotal * omRate;

    for (let yr = 0; yr <= 25; yr++) {
      if (yr === 0) {
        arr.push({ year: `Y0`, cumulative: Math.round(cumCash) });
      } else {
        const deg = Math.pow(0.9945, yr - 1); // ~0.55%/yr degradation
        const sav = calc.annualSavings * deg * Math.pow(1 + esc, yr - 1);
        const om = annualOm0 * Math.pow(1.03, yr - 1);
        cumCash += sav - om;
        arr.push({ year: `Y${yr}`, cumulative: Math.round(cumCash) });
      }
    }
    return arr;
  }, [totals.netInvestment, totals.grandTotal, calc.annualSavings, config.tariffEscalationPct, config.maintenancePctPerYr]);

  const net25YrProfit = roiData[roiData.length - 1]?.cumulative ?? 0;

  const updateRow = (id: string, patch: Partial<BomItem>) => {
    onBomChange(bom.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    onBomChange(bom.filter((r) => r.id !== id));
  };

  const addCustomRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDesc.trim()) return;
    onBomChange([
      ...bom,
      {
        id: `custom-${Date.now()}`,
        category: newCat,
        description: newDesc.trim(),
        spec: 'Custom line item',
        qty: Math.max(1, newQty),
        unit: 'Nos.',
        unitPrice: Math.max(0, newPrice),
        gstPercent: 18,
        isCustom: true,
      },
    ]);
    setNewDesc('');
  };

  return (
    <div className="space-y-5">
      {/* Business Action Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="text-xs sm:text-sm font-semibold text-slate-800">
          Business Quotation &amp; Bill of Material (BOM)
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSaveProject}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-700"
          >
            <Save className="h-3.5 w-3.5" /> Save Locally
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-700"
          >
            <Download className="h-3.5 w-3.5" /> Export JSON
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer">
            <Upload className="h-3.5 w-3.5" /> Import JSON
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportJson(file);
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => exportBomToCsv(bom, config.currency, calc.subsidyAmount, client.quoteRef)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Export BOM CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-brand-600 hover:bg-brand-700 text-white shadow-sm"
          >
            <Printer className="h-3.5 w-3.5" /> Print / PDF Proposal
          </button>
        </div>
      </div>

      {/* Client & Proposal Details Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm print-break-inside-avoid print-shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 mb-4 border-b border-slate-100">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={business.logoDataUrl || '/icon.svg'}
              alt={business.companyName || 'ARSU SOLAR'}
              className={`h-12 w-12 rounded-xl shrink-0 ${
                business.logoDataUrl ? 'object-contain border border-slate-200 bg-white p-1' : 'object-cover shadow-sm'
              }`}
            />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900">
                {business.companyName || client.vendorName || 'Solar Proposal'} — Commercial Estimate
              </h3>
              <p className="text-xs text-slate-500">
                {calc.actualPvKWp.toFixed(2)} kWp {config.systemMode.toUpperCase()} Solar PV System · Ref: {client.quoteRef}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {business.address}
                {business.gstin ? ` · GSTIN: ${business.gstin}` : ''}
                {business.phone ? ` · ${business.phone}` : ''}
                {business.email ? ` · ${business.email}` : ''}
              </p>
            </div>
          </div>
          <div className="text-right text-xs text-slate-500 shrink-0">
            <div>Date: <strong>{client.date}</strong></div>
            <div>Validity: <strong>{client.validDays} days</strong></div>
            <button
              type="button"
              onClick={onOpenBrandSettings}
              className="mt-1 text-[11px] font-semibold text-brand-700 hover:underline no-print"
            >
              Edit Logo &amp; Rates
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            { label: 'Client / Contact Name', key: 'clientName' },
            { label: 'Residence / Company Name', key: 'companyOrHome' },
            { label: 'Site Address', key: 'siteAddress' },
            { label: 'Quote Reference #', key: 'quoteRef' },
            { label: 'Phone Number', key: 'phone' },
            { label: 'Email Address', key: 'email' },
            { label: 'Prepared By (Engineer)', key: 'preparedBy' },
            { label: 'Vendor / Business Name', key: 'vendorName' },
          ].map((f) => (
            <div key={f.key}>
              <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-0.5">{f.label}</label>
              <input
                type="text"
                value={client[f.key as keyof ClientInfo] as string}
                onChange={(e) => onClientChange({ [f.key]: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Financial Summary & Subsidy Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 print-break-inside-avoid">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-500">Gross Estimate (incl. GST)</div>
          <div className="text-lg font-bold text-slate-900 mt-1">{formatMoney(totals.grandTotal, config.currency)}</div>
          <div className="text-[10px] text-slate-500">GST: {formatMoney(totals.totalGst, config.currency)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-500">Subsidy Applied</div>
          <div className="text-lg font-bold text-emerald-700 mt-1">-{formatMoney(calc.subsidyAmount, config.currency)}</div>
          <div className="text-[10px] text-slate-500 truncate" title={calc.subsidyTierLabel}>{calc.subsidyTierLabel}</div>
        </div>
        <div className="bg-brand-50 border border-brand-200 rounded-xl p-3.5 shadow-sm">
          <div className="text-[11px] font-semibold text-brand-800">Net Investment</div>
          <div className="text-lg font-extrabold text-brand-900 mt-1">{formatMoney(totals.netInvestment, config.currency)}</div>
          <div className="text-[10px] text-brand-700">{config.currency}{costPerWp.toFixed(1)} / Wp</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-500">Simple Payback</div>
          <div className="text-lg font-bold text-slate-900 mt-1">{simplePayback.toFixed(1)} Years</div>
          <div className="text-[10px] text-slate-500">Save {formatMoney(calc.annualSavings, config.currency)}/yr</div>
        </div>
        <div className="col-span-2 lg:col-span-1 bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-500">25-Yr Net Gain</div>
          <div className="text-lg font-bold text-emerald-700 mt-1">{formatMoney(net25YrProfit, config.currency)}</div>
          <div className="text-[10px] text-slate-500 flex items-center gap-1">
            <Leaf className="h-3 w-3 text-emerald-600" /> {calc.co2OffsetTonsPerYr.toFixed(1)} t CO₂/yr
          </div>
        </div>
      </div>

      {/* Editable Bill of Material (BOM) */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden print-break-inside-avoid print-shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Itemized Bill of Material (BOM)</h3>
            <p className="text-xs text-slate-500">All quantities, unit rates, and GST% are editable for client quotations.</p>
          </div>
          <button
            type="button"
            onClick={onResetBom}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-brand-700 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-brand-300 no-print"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Sync Auto-BOM to Sizing
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-2.5 w-8">#</th>
                <th className="py-2.5 px-1.5 w-28">Category</th>
                <th className="py-2.5 px-2">Item &amp; Specification</th>
                <th className="py-2.5 px-1.5 w-16 text-center">Qty</th>
                <th className="py-2.5 px-1 w-12 text-center">Unit</th>
                <th className="py-2.5 px-1.5 w-24 text-right">Rate ({config.currency})</th>
                <th className="py-2.5 px-1 w-14 text-center">GST %</th>
                <th className="py-2.5 px-2.5 w-24 text-right">Amount ({config.currency})</th>
                <th className="py-2.5 px-1.5 w-9 no-print"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bom.map((item, idx) => {
                const sub = item.qty * item.unitPrice;
                const total = sub * (1 + item.gstPercent / 100);
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 text-slate-400 font-medium">{idx + 1}</td>
                    <td className="py-2 px-2">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">
                        {item.category}
                      </span>
                    </td>
                    <td className="py-2 px-2">
                      <div className="font-semibold text-slate-800">{item.description}</div>
                      <div className="text-[11px] text-slate-500">{item.spec}</div>
                    </td>
                    <td className="py-2 px-1.5 text-center">
                      <input
                        type="number"
                        min={0}
                        value={item.qty}
                        onChange={(e) => updateRow(item.id, { qty: Math.max(0, Number(e.target.value)) })}
                        className="w-14 text-center px-1 py-1 rounded-md border border-slate-200 bg-white font-semibold"
                      />
                    </td>
                    <td className="py-2 px-1 text-center text-slate-500">{item.unit}</td>
                    <td className="py-2 px-1.5 text-right">
                      <input
                        type="number"
                        min={0}
                        value={item.unitPrice}
                        onChange={(e) =>
                          updateRow(item.id, { unitPrice: Math.max(0, Number(e.target.value)) })
                        }
                        className="w-20 text-right px-1.5 py-1 rounded-md border border-slate-200 bg-white"
                      />
                    </td>
                    <td className="py-2 px-2 text-center">
                      <input
                        type="number"
                        min={0}
                        max={28}
                        value={item.gstPercent}
                        onChange={(e) =>
                          updateRow(item.id, { gstPercent: Math.min(28, Math.max(0, Number(e.target.value))) })
                        }
                        className="w-12 text-center px-1 py-1 rounded-md border border-slate-200 bg-white"
                      />
                    </td>
                    <td className="py-2 px-3 text-right font-semibold text-slate-900">
                      {formatMoney(total, config.currency)}
                    </td>
                    <td className="py-2 px-2 text-center no-print">
                      <button
                        type="button"
                        onClick={() => removeRow(item.id)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        title="Delete line item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-slate-50 border-t border-slate-200 text-xs">
              <tr>
                <td colSpan={7} className="py-2 px-3 text-right font-semibold text-slate-600">Subtotal (excl. GST)</td>
                <td className="py-2 px-3 text-right font-bold text-slate-900">{formatMoney(totals.subtotal, config.currency)}</td>
                <td className="no-print"></td>
              </tr>
              <tr>
                <td colSpan={7} className="py-1.5 px-3 text-right font-semibold text-slate-600">Total GST</td>
                <td className="py-1.5 px-3 text-right font-semibold text-slate-800">{formatMoney(totals.totalGst, config.currency)}</td>
                <td className="no-print"></td>
              </tr>
              {calc.subsidyAmount > 0 && (
                <tr>
                  <td colSpan={7} className="py-1.5 px-3 text-right font-semibold text-emerald-700">Less: Subsidy</td>
                  <td className="py-1.5 px-3 text-right font-bold text-emerald-700">-{formatMoney(calc.subsidyAmount, config.currency)}</td>
                  <td className="no-print"></td>
                </tr>
              )}
              <tr className="bg-brand-50 text-brand-900">
                <td colSpan={7} className="py-2.5 px-3 text-right font-bold text-sm">Net Payable Estimate</td>
                <td className="py-2.5 px-3 text-right font-extrabold text-sm">{formatMoney(totals.netInvestment, config.currency)}</td>
                <td className="no-print"></td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Add Custom BOM Line */}
        <form onSubmit={addCustomRow} className="p-3.5 bg-slate-50/80 border-t border-slate-200 flex flex-wrap items-end gap-2 no-print">
          <div className="flex-1 min-w-[180px]">
            <label className="block text-[10px] text-slate-500 mb-0.5">Add Custom Item / Charge</label>
            <input
              type="text"
              placeholder="e.g., Civil Foundation / Roof Waterproofing"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
            />
          </div>
          <div className="w-32">
            <label className="block text-[10px] text-slate-500 mb-0.5">Category</label>
            <input
              type="text"
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
            />
          </div>
          <div className="w-20">
            <label className="block text-[10px] text-slate-500 mb-0.5">Qty</label>
            <input
              type="number"
              min={1}
              value={newQty}
              onChange={(e) => setNewQty(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
            />
          </div>
          <div className="w-28">
            <label className="block text-[10px] text-slate-500 mb-0.5">Unit Rate ({config.currency})</label>
            <input
              type="number"
              min={0}
              value={newPrice}
              onChange={(e) => setNewPrice(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" /> Add Row
          </button>
        </form>
      </div>

      {/* Subsidy Controls + 25-Year ROI Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 print-break-inside-avoid">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3.5">
          <h3 className="text-sm sm:text-base font-semibold text-slate-900">
            Subsidy &amp; ROI Assumptions
          </h3>

          <label className="flex items-center justify-between text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3 cursor-pointer">
            <span>Apply Government Subsidy</span>
            <input
              type="checkbox"
              checked={config.applySubsidy}
              onChange={(e) => onConfigChange({ applySubsidy: e.target.checked })}
              className="accent-brand-600 h-4 w-4"
            />
          </label>

          {config.applySubsidy && (
            <div className="space-y-2 text-xs">
              <select
                value={config.subsidyMode}
                onChange={(e) =>
                  onConfigChange({ subsidyMode: e.target.value as SystemConfig['subsidyMode'] })
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              >
                <option value="pm_surya_ghar">
                  PM Surya Ghar ({calc.isSpecialCategoryState ? 'NE Special — max ₹85,800' : 'Standard — max ₹78,000'})
                </option>
                <option value="custom">Custom Subsidy Amount</option>
              </select>
              {config.subsidyMode === 'pm_surya_ghar' && config.segment === 'residential' && (
                <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-2.5 py-1.5">
                  Requires DCR / ALMM-approved panels, DISCOM-empanelled vendor &amp; net metering via pmsuryaghar.gov.in.
                </p>
              )}
              {config.subsidyMode === 'custom' && (
                <input
                  type="number"
                  min={0}
                  value={config.customSubsidyAmount}
                  onChange={(e) => onConfigChange({ customSubsidyAmount: Math.max(0, Number(e.target.value)) })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                />
              )}
              {config.segment === 'industrial' && (
                <p className="text-[11px] text-amber-700">
                  Note: Direct capital subsidy usually applies to Residential only. Commercial users benefit from Accelerated Depreciation (40%).
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs pt-1">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Tariff Escalation (%/yr)</label>
              <input
                type="number"
                min={0}
                max={15}
                step={0.5}
                value={config.tariffEscalationPct}
                onChange={(e) => onConfigChange({ tariffEscalationPct: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">O&amp;M Cost (%/yr)</label>
              <input
                type="number"
                min={0}
                max={5}
                step={0.25}
                value={config.maintenancePctPerYr}
                onChange={(e) => onConfigChange({ maintenancePctPerYr: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold"
              />
            </div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <Leaf className="h-4 w-4 text-emerald-700" /> Environmental Impact
            </div>
            <div>CO₂ Avoided: <strong>{calc.co2OffsetTonsPerYr.toFixed(2)} tonnes/year</strong></div>
            <div>Equivalent Trees Planted: <strong>~{calc.treesEquivalent} trees/year</strong></div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Terms &amp; Proposal Notes</label>
            <textarea
              rows={3}
              value={client.notes}
              onChange={(e) => onClientChange({ notes: e.target.value })}
              className="w-full px-2.5 py-2 text-[11px] bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>
        </div>

        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
          <h3 className="text-sm sm:text-base font-semibold text-slate-900">
            25-Year Cumulative Cash Flow &amp; ROI Projection
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Accounts for 0.55%/yr module degradation, {config.tariffEscalationPct}%/yr tariff escalation &amp; {config.maintenancePctPerYr}%/yr O&amp;M.
          </p>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={roiData} margin={{ top: 8, right: 12, left: 6, bottom: 0 }}>
                <defs>
                  <linearGradient id="roiGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1c6c56" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#1c6c56" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#64748b' }} interval={2} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(v) => `${(v / 100000).toFixed(0)}L`}
                />
                <Tooltip
                  formatter={(v: number) => [formatMoney(v, config.currency), 'Cumulative Net Cash Flow']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Area
                  type="monotone"
                  dataKey="cumulative"
                  stroke="#1c6c56"
                  strokeWidth={2.5}
                  fill="url(#roiGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
