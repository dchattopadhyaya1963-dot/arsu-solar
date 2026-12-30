import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, CheckCircle2, FileCheck2, Gauge, XCircle } from 'lucide-react';
import { DISCOM_PRESETS } from '../data/presets';
import { getEffectiveDiscom } from '../engine/solarEngine';
import { formatMoney } from '../engine/bomEngine';
import { MeteringType, SolarCalculationResult, SystemConfig } from '../types/solar';

interface NetMeteringTabProps {
  calc: SolarCalculationResult;
  config: SystemConfig;
  onConfigChange: (patch: Partial<SystemConfig>) => void;
}

export const NetMeteringTab: React.FC<NetMeteringTabProps> = ({
  calc,
  config,
  onConfigChange,
}) => {
  const discom = getEffectiveDiscom(config);

  const energyFlowData = [
    { name: 'Consumed', value: Math.round(calc.actualMonthlyUnitsKWh), color: '#64748b' },
    { name: 'Solar Gen.', value: Math.round(calc.monthlyGenerationKWh), color: '#1c6c56' },
    { name: 'Direct Use', value: Math.round(calc.directSelfConsumptionKWh), color: '#0d9488' },
    ...(calc.batteryEnabled
      ? [{ name: 'Batt. Shift', value: Math.round(calc.batteryShiftedKWh), color: '#6e56cf' }]
      : []),
    { name: 'Grid Export', value: Math.round(calc.gridExportKWh), color: '#22c55e' },
    { name: 'Grid Import', value: Math.round(calc.gridImportKWh), color: '#f59e0b' },
    { name: 'Net Billed', value: Math.round(calc.netBilledUnitsKWh), color: '#e11d48' },
  ];

  const handleDiscomChange = (id: string) => {
    const d = DISCOM_PRESETS.find((x) => x.id === id);
    if (!d) return;
    onConfigChange({
      discomId: id,
      meteringType: d.meteringType,
      exportRate: d.exportCreditRate,
    });
  };

  return (
    <div className="space-y-5">
      {/* DISCOM & Metering Settings */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
        <div className="flex items-center gap-2.5 mb-4">
          <span className="h-8 w-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
            <Gauge className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Net Metering Configuration & DISCOM Rules
            </h3>
            <p className="text-xs text-slate-500">
              Bidirectional meter energy balance, export banking, and bill reduction verification.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Utility / DISCOM (East &amp; NE India)</label>
            <select
              value={config.discomId}
              onChange={(e) => handleDiscomChange(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl"
            >
              {(['West Bengal', 'Eastern India', 'North East India', 'Other India'] as const).map((region) => (
                <optgroup key={region} label={region}>
                  {DISCOM_PRESETS.filter((d) => d.region === region).map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Metering Scheme</label>
            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
              {(['net', 'gross'] as MeteringType[]).map((mt) => (
                <button
                  key={mt}
                  type="button"
                  onClick={() => onConfigChange({ meteringType: mt })}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                    config.meteringType === mt
                      ? 'bg-white text-brand-700 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  {mt === 'net' ? 'Net Metering' : 'Gross Metering'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Export Credit / FiT ({config.currency}/kWh)
            </label>
            <input
              type="number"
              min={0}
              step={0.1}
              value={config.exportRate}
              onChange={(e) => onConfigChange({ exportRate: Math.max(0, Number(e.target.value)) })}
              className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Banking &amp; Cap Rule
            </label>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700">
              <strong>{discom.bankingPeriod}</strong> · Max {discom.maxNetMeterKW ?? 500} kW / {config.sanctionedLoadKW} kW load
            </div>
          </div>
        </div>
        {discom.regulationNote && (
          <div className="mt-3 px-3 py-2 rounded-xl bg-brand-50 border border-brand-100 text-[11px] text-brand-900">
            <strong>{discom.id} Regulatory Note:</strong> {discom.regulationNote}
          </div>
        )}
      </div>

      {/* Monthly Energy Balance Chart + 30% Target Bill Card */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
          <h3 className="text-sm sm:text-base font-semibold text-slate-900">
            Monthly Energy Balance (kWh)
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Self-Consumption: <strong>{calc.selfConsumptionPct.toFixed(0)}%</strong> · Grid Independence: <strong>{calc.gridIndependencePct.toFixed(0)}%</strong>
          </p>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={energyFlowData} margin={{ top: 8, right: 10, left: 6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis width={54} tick={{ fontSize: 11, fill: '#64748b' }} unit=" u" />
                <Tooltip
                  formatter={(v: number) => [`${v} kWh / mo`, 'Energy']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={52}>
                  {energyFlowData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Bill & Net Metering Calculation Breakdown */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 mb-1">
              Bill Calculation ({config.targetBillPercent}% Target)
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              {config.systemMode === 'offgrid'
                ? 'Standalone off-grid system eliminates utility billing.'
                : `${config.meteringType === 'net' ? 'Net' : 'Gross'} billing calculation at ${config.currency}${config.tariffRate}/kWh`}
            </p>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Last Month Consumed Units</span>
                <span className="font-semibold text-slate-900">{Math.round(calc.actualMonthlyUnitsKWh)} kWh</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Original Unit Bill (+ Fixed)</span>
                <span className="font-semibold text-slate-900">
                  {formatMoney(calc.energyBillBefore, config.currency)} (+{formatMoney(config.fixedCharge, config.currency)})
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Solar Monthly Generation</span>
                <span className="font-bold text-brand-700">{Math.round(calc.monthlyGenerationKWh)} kWh</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Exported to Grid / Imported</span>
                <span className="font-semibold text-slate-800">
                  {Math.round(calc.gridExportKWh)} / {Math.round(calc.gridImportKWh)} kWh
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Net Billed Units</span>
                <span className="font-bold text-slate-900">{Math.round(calc.netBilledUnitsKWh)} kWh</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">New Unit Bill (% of Original)</span>
                <span className="font-bold text-emerald-700">
                  {formatMoney(calc.energyBillAfter, config.currency)} ({calc.newBillPercentOfOriginal.toFixed(0)}%)
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Annual Surplus Export Credit</span>
                <span className="font-bold text-emerald-700">
                  {formatMoney(calc.annualExportCredit, config.currency)} / yr
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-emerald-800">Total Annual Savings</div>
              <div className="text-lg font-extrabold text-emerald-900">
                {formatMoney(calc.annualSavings, config.currency)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-emerald-700">Per Month</div>
              <div className="text-sm font-bold text-emerald-800">
                {formatMoney(calc.monthlySavings, config.currency)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Compliance Checklist */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <FileCheck2 className="h-5 w-5 text-brand-700" />
          <h3 className="text-base font-semibold text-slate-900">
            Net Metering & Technical Compliance Checklist
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {calc.complianceChecks.map((c, idx) => (
            <div
              key={idx}
              className={`rounded-xl border p-3 flex items-start gap-2.5 ${
                c.status === 'pass'
                  ? 'bg-emerald-50/50 border-emerald-200'
                  : c.status === 'warn'
                  ? 'bg-amber-50/60 border-amber-200'
                  : 'bg-rose-50/60 border-rose-200'
              }`}
            >
              {c.status === 'pass' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
              ) : c.status === 'warn' ? (
                <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 text-rose-600 mt-0.5 shrink-0" />
              )}
              <div>
                <div className="text-xs font-bold text-slate-900">{c.label}</div>
                <div className="text-[11px] text-slate-600 mt-0.5">{c.detail}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Required Documents for Application */}
        {config.systemMode !== 'offgrid' && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-700 mb-2">
              Standard Documents Needed for {config.discomId} Net Metering Application:
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {[
                'Latest Electricity Bill Copy',
                'Aadhaar / Company PAN & GST',
                'Roof Ownership / Structural NOC',
                'Single Line Diagram (SLD / Block Diagram)',
                'IEC 61215/61730 Panel Datasheet',
                'IS 16221 / IEEE 1547 Anti-Islanding Cert.',
                'Earthing & Insulation Test Report',
                'Net Metering Agreement Form',
              ].map((doc) => (
                <span key={doc} className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  {doc}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
