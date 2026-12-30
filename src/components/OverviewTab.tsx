import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  IndianRupee,
  Maximize2,
  Sun,
  TrendingDown,
  Zap,
} from 'lucide-react';
import {
  LoadItem,
  SolarCalculationResult,
  SystemConfig,
  SystemMode,
} from '../types/solar';
import { computeBomTotals, formatMoney } from '../engine/bomEngine';
import { PANEL_PRESETS, WEATHER_FACTORS } from '../data/presets';
import { BomItem } from '../types/solar';
import { BlockDiagram } from './BlockDiagram';

interface OverviewTabProps {
  calc: SolarCalculationResult;
  loads: LoadItem[];
  config: SystemConfig;
  bom: BomItem[];
  onConfigChange: (patch: Partial<SystemConfig>) => void;
  onNavigateTab: (tab: string) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  calc,
  loads,
  config,
  bom,
  onConfigChange,
  onNavigateTab,
}) => {
  const totals = computeBomTotals(bom, calc.subsidyAmount);
  const paybackYears =
    calc.annualSavings > 0 ? totals.netInvestment / calc.annualSavings : 0;

  const billChartData = [
    {
      name: 'Current Bill',
      amount: Math.round(calc.originalMonthlyBill),
      color: '#94a3b8',
    },
    {
      name: `Target (${config.targetBillPercent}%)`,
      amount: Math.round(calc.targetRemainingBill),
      color: '#f59e0b',
    },
    {
      name: 'With Solar',
      amount: Math.round(calc.newMonthlyBill),
      color: '#1c6c56',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Quick Control Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          {/* System Architecture Mode */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              System Architecture
            </label>
            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
              {(['hybrid', 'ongrid', 'offgrid'] as SystemMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onConfigChange({ systemMode: m })}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition ${
                    config.systemMode === m
                      ? 'bg-white text-brand-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m === 'hybrid' ? 'Hybrid' : m === 'ongrid' ? 'On-Grid' : 'Off-Grid'}
                </button>
              ))}
            </div>
          </div>

          {/* Target Remaining Bill % */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-600">
                Target Unit Bill Value
              </label>
              <span className="text-xs font-bold text-brand-700 bg-brand-50 px-2 py-0.5 rounded-full">
                {config.targetBillPercent}% ({100 - config.targetBillPercent}% offset)
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={70}
              step={5}
              value={config.targetBillPercent}
              onChange={(e) =>
                onConfigChange({ targetBillPercent: Number(e.target.value) })
              }
              className="w-full accent-brand-600 h-2 bg-slate-200 rounded-lg cursor-pointer"
            />
          </div>

          {/* Panel Wattage */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              PV Module Selection
            </label>
            <select
              value={config.panelPresetId}
              onChange={(e) => onConfigChange({ panelPresetId: e.target.value })}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {PANEL_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.efficiency}% eff.)
                </option>
              ))}
            </select>
          </div>

          {/* Weather / Irradiance Condition */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Irradiance Condition
            </label>
            <select
              value={config.weatherCondition}
              onChange={(e) =>
                onConfigChange({
                  weatherCondition: e.target.value as SystemConfig['weatherCondition'],
                })
              }
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {Object.entries(WEATHER_FACTORS).map(([key, val]) => (
                <option key={key} value={key}>
                  {val.label} ({Math.round(val.factor * 100)}%)
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Executive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Solar Array */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Solar PV Array</span>
            <span className="h-8 w-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
              <Sun className="h-4 w-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {calc.actualPvKWp.toFixed(2)} <span className="text-sm font-semibold text-slate-500">kWp</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {calc.panelCount} × {calc.selectedPanel.wattage} Wp · ~{Math.round(calc.monthlyGenerationKWh)} kWh/mo
          </p>
        </div>

        {/* Bill Reduction */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">New Monthly Bill</span>
            <span className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <TrendingDown className="h-4 w-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-emerald-700 tracking-tight">
            {formatMoney(calc.newMonthlyBill, config.currency)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {config.systemMode === 'offgrid'
              ? '100% off-grid standalone'
              : `${calc.newBillPercentOfOriginal.toFixed(0)}% of unit bill (was ${formatMoney(calc.originalMonthlyBill, config.currency)})`}
          </p>
        </div>

        {/* Diversity Factor & Load */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Diversity Factor</span>
            <span className="h-8 w-8 rounded-lg bg-pcs-50 text-pcs-700 flex items-center justify-center">
              <Zap className="h-4 w-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {calc.effectiveDiversityFactor.toFixed(2)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Peak {calc.coincidentPeakDemandKW.toFixed(2)} kW / Conn. {calc.totalConnectedKW.toFixed(2)} kW
          </p>
        </div>

        {/* Investment & Payback */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Net Est. Cost</span>
            <span className="h-8 w-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <IndianRupee className="h-4 w-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {formatMoney(totals.netInvestment, config.currency)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Payback: <span className="font-semibold text-slate-700">{paybackYears.toFixed(1)} yrs</span>
            {calc.subsidyAmount > 0 ? ` (after ${formatMoney(calc.subsidyAmount, config.currency)} subsidy)` : ''}
          </p>
        </div>
      </div>

      {/* Secondary Engineering Summary Badges */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigateTab('mppt')}
          className="text-left bg-white border border-slate-200 hover:border-brand-300 rounded-xl p-3 flex items-center gap-3 transition"
        >
          <Cpu
            className={`h-5 w-5 shrink-0 ${
              calc.mpptOverallStatus === 'ok'
                ? 'text-emerald-600'
                : calc.mpptOverallStatus === 'warn'
                ? 'text-amber-600'
                : 'text-rose-600'
            }`}
          />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-800 truncate">
              MPPT {calc.mpptOverallStatus.toUpperCase()} · {calc.totalInverterAcKW} kW PCS
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              DC/AC {calc.dcAcRatio.toFixed(2)} · {calc.selectedInverter.mpptCount * calc.inverterCount} trackers
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('mppt')}
          className="text-left bg-white border border-slate-200 hover:border-brand-300 rounded-xl p-3 flex items-center gap-3 transition"
        >
          <BatteryCharging className="h-5 w-5 shrink-0 text-brand-600" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-800 truncate">
              {calc.batteryEnabled ? `${calc.batteryTotalKWh.toFixed(2)} kWh ${config.batteryChemistry}` : 'No Battery (On-Grid)'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {calc.batteryEnabled ? `~${calc.estimatedBackupHours.toFixed(1)} hrs backup · ${config.batteryVoltage}V` : 'Grid acts as storage'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('mppt')}
          className="text-left bg-white border border-slate-200 hover:border-brand-300 rounded-xl p-3 flex items-center gap-3 transition"
        >
          <Maximize2 className="h-5 w-5 shrink-0 text-pcs-600" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-800 truncate">
              Area: {Math.round(calc.grossAreaSqFt)} sq.ft
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {calc.grossAreaSqM.toFixed(1)} m² shadow-free · {calc.suggestedRows}×{calc.suggestedCols}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('netmeter')}
          className="text-left bg-white border border-slate-200 hover:border-brand-300 rounded-xl p-3 flex items-center gap-3 transition"
        >
          {calc.complianceChecks.some((c) => c.status === 'fail') ? (
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
          ) : (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-800 truncate">
              {config.systemMode === 'offgrid' ? 'Off-Grid Ready' : `${config.discomId} Net Meter`}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              Sun Window: {calc.effectiveSunWindowLabel} ({calc.effectiveGHI.toFixed(2)} PSH)
            </div>
          </div>
        </button>
      </div>

      {/* Real-Time Hybrid Solar Block Diagram */}
      <BlockDiagram
        calc={calc}
        loads={loads}
        config={config}
        onSimHourChange={(h) => onConfigChange({ simHour: h })}
      />

      {/* Charts Row: 24-Hour Power Dispatch + Monthly Bill Comparison */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                24-Hour Solar Generation, Load & Irradiance Profile
              </h3>
              <p className="text-xs text-slate-500">
                Daylight: {calc.daylightDurationHrs.toFixed(1)} hrs · Peak Generation Window: {calc.effectiveSunWindowLabel} · GHI {calc.effectiveGHI.toFixed(2)} kWh/m²/day
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-brand-600" />PV AC (kW)</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-pcs-500" />Load (kW)</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />Irradiance</span>
            </div>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={calc.hourlyProfile} margin={{ top: 8, right: 12, left: 6, bottom: 0 }}>
                <defs>
                  <linearGradient id="pvGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1c6c56" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#1c6c56" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="loadGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6e56cf" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#6e56cf" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} interval={2} />
                <YAxis yAxisId="kw" width={54} tick={{ fontSize: 11, fill: '#64748b' }} unit=" kW" />
                <YAxis yAxisId="wm2" orientation="right" tick={{ fontSize: 10, fill: '#b45309' }} hide />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                    boxShadow: '0 4px 16px rgba(15,23,42,0.08)',
                  }}
                />
                <Area
                  yAxisId="wm2"
                  type="monotone"
                  dataKey="irradianceWm2"
                  name="Irradiance (W/m²)"
                  stroke="#f59e0b"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                  fill="none"
                />
                <Area
                  yAxisId="kw"
                  type="monotone"
                  dataKey="pvAcKW"
                  name="PV AC Output (kW)"
                  stroke="#1c6c56"
                  strokeWidth={2.2}
                  fill="url(#pvGrad)"
                />
                <Area
                  yAxisId="kw"
                  type="monotone"
                  dataKey="totalLoadKW"
                  name="Consumed Load (kW)"
                  stroke="#6e56cf"
                  strokeWidth={2}
                  fill="url(#loadGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Bill Reduction Chart */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col">
          <h3 className="text-sm sm:text-base font-semibold text-slate-900">
            Monthly Bill Comparison
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Bringing unit bill to {config.targetBillPercent}% of current value
          </p>
          <div className="h-[210px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={billChartData} margin={{ top: 8, right: 10, left: 6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis width={52} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(v: number) => [formatMoney(v, config.currency), 'Bill']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={56}>
                  {billChartData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Estimated Monthly Savings</span>
            <span className="font-bold text-emerald-700 text-sm">
              {formatMoney(calc.monthlySavings, config.currency)} / mo
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
