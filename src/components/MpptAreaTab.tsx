import React from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  MapPin,
  Maximize2,
  Sun,
  XCircle,
} from 'lucide-react';
import {
  INVERTER_PRESETS,
  LOCATION_PRESETS,
  PANEL_PRESETS,
  ROOF_TYPE_META,
  WEATHER_FACTORS,
} from '../data/presets';
import { getEffectiveLocation } from '../engine/solarEngine';
import { RoofType, SolarCalculationResult, SystemConfig } from '../types/solar';
import { RoofLayoutSvg } from './RoofLayoutSvg';

interface MpptAreaTabProps {
  calc: SolarCalculationResult;
  config: SystemConfig;
  onConfigChange: (patch: Partial<SystemConfig>) => void;
}

export const MpptAreaTab: React.FC<MpptAreaTabProps> = ({ calc, config, onConfigChange }) => {
  const loc = getEffectiveLocation(config);

  const handleLocationChange = (locId: string) => {
    const preset = LOCATION_PRESETS.find((l) => l.id === locId);
    if (!preset) return;
    onConfigChange({
      locationId: locId,
      discomId: preset.discom === 'Custom' ? config.discomId : preset.discom,
      tiltAngleDeg: Math.round(Math.max(10, Math.min(35, preset.latitude))),
      ...(locId !== 'custom'
        ? {
            tariffRate: preset.defaultTariff,
            fixedCharge: preset.defaultFixedCharge,
            exportRate: preset.exportRate,
          }
        : {}),
    });
  };

  return (
    <div className="space-y-5">
      {/* Location, Irradiance & Maximum Sunlight Availability */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
        <div className="flex items-center gap-2.5 mb-4">
          <span className="h-8 w-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
            <MapPin className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Location, Solar Irradiance & Maximum Sunlight Window
            </h3>
            <p className="text-xs text-slate-500">
              Consumed power vs generation uses site GHI (kWh/m²/day), temperature extremes, and daylight availability.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">City / Site Location (East &amp; NE India)</label>
            <select
              value={config.locationId}
              onChange={(e) => handleLocationChange(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl"
            >
              {(['West Bengal', 'Eastern India', 'North East India', 'Other India'] as const).map((region) => (
                <optgroup
                  key={region}
                  label={region === 'North East India' ? 'North East India (₹85.8k Subsidy)' : region}
                >
                  {LOCATION_PRESETS.filter((l) => l.region === region).map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} — {l.ghi} PSH
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Weather / Season</label>
            <select
              value={config.weatherCondition}
              onChange={(e) =>
                onConfigChange({ weatherCondition: e.target.value as SystemConfig['weatherCondition'] })
              }
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl"
            >
              {Object.entries(WEATHER_FACTORS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label} ({Math.round(v.factor * 100)}%)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Performance Ratio (PR)
            </label>
            <div className="flex items-center gap-2 pt-1.5">
              <input
                type="range"
                min={0.62}
                max={0.86}
                step={0.01}
                value={config.performanceRatio}
                onChange={(e) => onConfigChange({ performanceRatio: Number(e.target.value) })}
                className="flex-1 accent-brand-600 h-1.5 bg-slate-200 rounded-lg"
              />
              <span className="text-xs font-bold text-slate-800 w-10 text-right">
                {config.performanceRatio.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-2.5 flex flex-col justify-center">
            <div className="text-[11px] font-semibold text-amber-800">Effective Irradiance & Sun Hrs</div>
            <div className="text-base font-bold text-amber-900">
              {calc.effectiveGHI.toFixed(2)} kWh/m²/day
            </div>
            <div className="text-[10px] text-amber-700">
              Daylight {calc.daylightDurationHrs.toFixed(1)}h · Peak {calc.effectiveSunWindowLabel}
            </div>
          </div>
        </div>

        {/* Custom location fields */}
        {config.locationId === 'custom' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-4 pt-4 border-t border-slate-100">
            {[
              { label: 'Latitude (°N)', key: 'customLatitude', step: 0.1 },
              { label: 'GHI (kWh/m²/d)', key: 'customGhi', step: 0.05 },
              { label: 'Min Temp (°C)', key: 'customMinTemp', step: 1 },
              { label: 'Max Temp (°C)', key: 'customMaxTemp', step: 1 },
              { label: 'Sunrise (hr)', key: 'customSunrise', step: 0.25 },
              { label: 'Sunset (hr)', key: 'customSunset', step: 0.25 },
            ].map((f) => (
              <div key={f.key}>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">{f.label}</label>
                <input
                  type="number"
                  step={f.step}
                  value={config[f.key as keyof SystemConfig] as number}
                  onChange={(e) => onConfigChange({ [f.key]: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-xs">
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="text-slate-500 block text-[11px]">Site Latitude</span>
            <span className="font-bold text-slate-800">{loc.latitude.toFixed(2)}° N</span>
          </div>
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="text-slate-500 block text-[11px]">Min / Max Ambient</span>
            <span className="font-bold text-slate-800">
              {loc.minTempC}°C / {loc.maxTempC}°C
            </span>
          </div>
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="text-slate-500 block text-[11px]">Required for {config.targetBillPercent}% Bill</span>
            <span className="font-bold text-brand-700">{calc.requiredPvKWp.toFixed(2)} kWp</span>
          </div>
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="text-slate-500 block text-[11px]">Full 100% Offset Size</span>
            <span className="font-bold text-slate-800">{calc.fullOffsetPvKWp.toFixed(2)} kWp</span>
          </div>
        </div>
      </div>

      {/* PV Modules + Inverter / Hybrid PCS Selection */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Solar Panel Config */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3.5">
            <span className="h-8 w-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
              <Sun className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Solar Panel Sizing & Specs</h3>
              <p className="text-[11px] text-slate-500">Auto-sized quantity based on target units & irradiance</p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Panel Model</label>
              <select
                value={config.panelPresetId}
                onChange={(e) => onConfigChange({ panelPresetId: e.target.value })}
                className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl"
              >
                {PANEL_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.technology} (Voc {p.voc}V, Vmp {p.vmp}V)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div>
                <div className="text-xs font-semibold text-slate-800">Auto-Calculate Panel Quantity</div>
                <div className="text-[11px] text-slate-500">
                  Matches {100 - config.targetBillPercent}% unit offset requirement
                </div>
              </div>
              <input
                type="checkbox"
                checked={config.autoPanelCount}
                onChange={(e) =>
                  onConfigChange({
                    autoPanelCount: e.target.checked,
                    manualPanelCount: calc.panelCount,
                  })
                }
                className="accent-brand-600 h-4 w-4"
              />
            </div>

            {!config.autoPanelCount && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Manual Panel Quantity
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={config.manualPanelCount}
                  onChange={(e) =>
                    onConfigChange({ manualPanelCount: Math.max(1, Number(e.target.value)) })
                  }
                  className="w-full px-3 py-2 text-sm font-bold bg-brand-50/40 border border-brand-200 rounded-xl"
                />
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5 text-xs pt-1">
              <div className="bg-brand-50 rounded-xl p-2.5 text-center border border-brand-100">
                <span className="text-[10px] text-brand-700 font-semibold block">Quantity</span>
                <span className="text-lg font-bold text-brand-900">{calc.panelCount}</span>
              </div>
              <div className="bg-brand-50 rounded-xl p-2.5 text-center border border-brand-100">
                <span className="text-[10px] text-brand-700 font-semibold block">Total DC kWp</span>
                <span className="text-lg font-bold text-brand-900">{calc.actualPvKWp.toFixed(2)}</span>
              </div>
              <div className="bg-brand-50 rounded-xl p-2.5 text-center border border-brand-100">
                <span className="text-[10px] text-brand-700 font-semibold block">Est. Monthly</span>
                <span className="text-lg font-bold text-brand-900">{Math.round(calc.monthlyGenerationKWh)} u</span>
              </div>
            </div>

            <div className="text-[11px] text-slate-500 grid grid-cols-2 gap-1 pt-1">
              <span>Voc / Vmp (STC): <strong>{calc.selectedPanel.voc}V / {calc.selectedPanel.vmp}V</strong></span>
              <span>Isc / Imp (STC): <strong>{calc.selectedPanel.isc}A / {calc.selectedPanel.imp}A</strong></span>
              <span>Voc @ {loc.minTempC}°C (cold): <strong>{calc.vocColdV.toFixed(2)}V</strong></span>
              <span>Vmp @ {calc.tCellHotC.toFixed(0)}°C cell: <strong>{calc.vmpHotV.toFixed(2)}V</strong></span>
            </div>
          </div>
        </div>

        {/* Inverter / Hybrid PCS Config */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3.5">
            <span className="h-8 w-8 rounded-lg bg-pcs-50 text-pcs-700 flex items-center justify-center">
              <Cpu className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Inverter / Hybrid PCS Selection</h3>
              <p className="text-[11px] text-slate-500">MPPT voltage range & DC/AC ratio verification</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div>
                <div className="text-xs font-semibold text-slate-800">Auto-Select Best Fit Inverter</div>
                <div className="text-[11px] text-slate-500">Targets ~1.15–1.30 DC/AC ratio</div>
              </div>
              <input
                type="checkbox"
                checked={config.autoInverter}
                onChange={(e) =>
                  onConfigChange({
                    autoInverter: e.target.checked,
                    inverterPresetId: calc.selectedInverter.id,
                    inverterQty: calc.inverterCount,
                  })
                }
                className="accent-pcs-600 h-4 w-4"
              />
            </div>

            {!config.autoInverter && (
              <div className="grid grid-cols-4 gap-2.5">
                <div className="col-span-3">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">PCS / Inverter Model</label>
                  <select
                    value={config.inverterPresetId}
                    onChange={(e) => onConfigChange({ inverterPresetId: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    {INVERTER_PRESETS.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.name} · {inv.mpptCount} MPPT ({inv.mpptMinV}–{inv.mpptMaxV}V)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Qty</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={config.inverterQty}
                    onChange={(e) =>
                      onConfigChange({ inverterQty: Math.max(1, Number(e.target.value)) })
                    }
                    className="w-full px-2.5 py-2 text-xs font-bold text-center bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5 text-xs pt-1">
              <div className="bg-pcs-50 rounded-xl p-2.5 text-center border border-pcs-100">
                <span className="text-[10px] text-pcs-700 font-semibold block">Total AC</span>
                <span className="text-lg font-bold text-pcs-700">{calc.totalInverterAcKW} kW</span>
              </div>
              <div className="bg-pcs-50 rounded-xl p-2.5 text-center border border-pcs-100">
                <span className="text-[10px] text-pcs-700 font-semibold block">DC / AC Ratio</span>
                <span className={`text-lg font-bold ${calc.dcAcRatio > 1.5 ? 'text-rose-600' : calc.dcAcRatio > 1.3 ? 'text-amber-600' : 'text-emerald-700'}`}>
                  {calc.dcAcRatio.toFixed(2)}
                </span>
              </div>
              <div className="bg-pcs-50 rounded-xl p-2.5 text-center border border-pcs-100">
                <span className="text-[10px] text-pcs-700 font-semibold block">Series Limit</span>
                <span className="text-lg font-bold text-pcs-700">
                  {calc.minPanelsPerString}–{Math.min(calc.optMaxPanelsPerString, calc.absMaxPanelsPerString)}
                </span>
              </div>
            </div>

            <div className="text-[11px] text-slate-500 grid grid-cols-2 gap-1 pt-1">
              <span>MPPT Range: <strong>{calc.selectedInverter.mpptMinV}–{calc.selectedInverter.mpptMaxV} V</strong></span>
              <span>Max DC Input: <strong>{calc.selectedInverter.maxDcV} V</strong></span>
              <span>Max Imp / Isc: <strong>{calc.selectedInverter.maxMpptCurrentA}A / {calc.selectedInverter.maxIscA}A</strong></span>
              <span>Phase / Eff.: <strong>{calc.selectedInverter.phase} / {calc.selectedInverter.efficiency}%</strong></span>
            </div>
          </div>
        </div>
      </div>

      {/* MPPT String Allocation Matrix */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              MPPT String Sizing & Allocation Report
            </h3>
            <p className="text-xs text-slate-500">
              Safe series panels per string: <strong>{calc.minPanelsPerString}</strong> (min at {calc.tCellHotC.toFixed(0)}°C) to{' '}
              <strong>{Math.min(calc.absMaxPanelsPerString, calc.optMaxPanelsPerString)}</strong> (max at {loc.minTempC}°C).
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
              calc.mpptOverallStatus === 'ok'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : calc.mpptOverallStatus === 'warn'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
          >
            {calc.mpptOverallStatus === 'ok' ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : calc.mpptOverallStatus === 'warn' ? (
              <AlertTriangle className="h-3.5 w-3.5" />
            ) : (
              <XCircle className="h-3.5 w-3.5" />
            )}
            MPPT {calc.mpptOverallStatus === 'ok' ? 'All Checks Passed' : calc.mpptOverallStatus === 'warn' ? 'Review Warnings' : 'Limit Violated'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {calc.mpptAllocations.map((m) => (
            <div
              key={m.mpptIndex}
              className={`rounded-xl border p-3.5 ${
                m.status === 'ok'
                  ? 'border-emerald-200 bg-emerald-50/30'
                  : m.status === 'warn'
                  ? 'border-amber-200 bg-amber-50/40'
                  : 'border-rose-200 bg-rose-50/40'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-900">MPPT Tracker #{m.mpptIndex}</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                    m.status === 'ok'
                      ? 'bg-emerald-100 text-emerald-800'
                      : m.status === 'warn'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {m.status}
                </span>
              </div>
              {m.totalPanels > 0 ? (
                <>
                  <div className="text-sm font-bold text-slate-900 mb-2">
                    {m.parallelStrings} string{m.parallelStrings > 1 ? 's' : ''} × {m.panelsInSeries} panels ({m.totalPanels} total · {m.dcPowerKW.toFixed(2)} kWp)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
                    <div>Voc (cold): <strong className="text-slate-800">{m.stringVocColdV.toFixed(1)} V</strong></div>
                    <div>Vmp (hot): <strong className="text-slate-800">{m.stringVmpHotV.toFixed(1)} V</strong></div>
                    <div>Vmp (STC): <strong className="text-slate-800">{m.stringVmpStcV.toFixed(1)} V</strong></div>
                    <div>Imp / Isc: <strong className="text-slate-800">{m.totalCurrentImpA.toFixed(1)} / {m.totalCurrentIscA.toFixed(1)} A</strong></div>
                  </div>
                </>
              ) : (
                <div className="text-xs text-slate-500 italic">Spare tracker (0 panels assigned)</div>
              )}
              {m.issues.length > 0 && (
                <ul className="mt-2 pt-2 border-t border-slate-200/70 space-y-1 text-[11px] text-slate-700">
                  {m.issues.map((iss, i) => (
                    <li key={i}>• {iss}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Battery Bank Sizing + Roof Area Requirement */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Battery Bank */}
        <div className={`bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm ${!calc.batteryEnabled ? 'opacity-70' : ''}`}>
          <div className="flex items-center justify-between mb-3.5">
            <div className="flex items-center gap-2">
              <span className="h-8 w-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
                <BatteryCharging className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Battery Storage Bank</h3>
                <p className="text-[11px] text-slate-500">
                  {calc.batteryEnabled ? 'Active in Hybrid & Off-Grid modes' : 'Switch to Hybrid/Off-Grid to enable storage'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Chemistry</label>
              <select
                value={config.batteryChemistry}
                disabled={!calc.batteryEnabled}
                onChange={(e) => {
                  const chem = e.target.value as SystemConfig['batteryChemistry'];
                  onConfigChange({
                    batteryChemistry: chem,
                    batteryVoltage: chem === 'LFP' ? 51.2 : 48,
                    batteryDod: chem === 'LFP' ? 0.9 : 0.55,
                    batteryEfficiency: chem === 'LFP' ? 0.92 : 0.8,
                  });
                }}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              >
                <option value="LFP">LFP (LiFePO4 — Smart BMS)</option>
                <option value="Lead-Acid">Tubular Lead-Acid (C10)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Module Size (kWh)</label>
              <input
                type="number"
                step={0.12}
                min={1.2}
                disabled={!calc.batteryEnabled}
                value={config.batteryModuleKWh}
                onChange={(e) => onConfigChange({ batteryModuleKWh: Math.max(1, Number(e.target.value)) })}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Backup Autonomy (hrs)</label>
              <input
                type="number"
                min={1}
                max={24}
                disabled={!calc.batteryEnabled}
                value={config.backupAutonomyHours}
                onChange={(e) => onConfigChange({ backupAutonomyHours: Math.max(1, Number(e.target.value)) })}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Modules (Auto/Manual)</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={40}
                  disabled={!calc.batteryEnabled || config.autoBattery}
                  value={config.autoBattery ? calc.batteryModuleCount : config.manualBatteryModules}
                  onChange={(e) => onConfigChange({ manualBatteryModules: Math.max(1, Number(e.target.value)) })}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl disabled:opacity-60"
                />
                <label className="text-[10px] flex items-center gap-1 shrink-0 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!calc.batteryEnabled}
                    checked={config.autoBattery}
                    onChange={(e) =>
                      onConfigChange({
                        autoBattery: e.target.checked,
                        manualBatteryModules: calc.batteryModuleCount,
                      })
                    }
                    className="accent-brand-600"
                  />
                  Auto
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-4 text-center text-xs">
            <div className="bg-brand-50 border border-brand-100 rounded-xl p-2.5">
              <span className="text-[10px] text-brand-700 block">Total Capacity</span>
              <strong className="text-sm text-brand-900">{calc.batteryTotalKWh.toFixed(2)} kWh</strong>
            </div>
            <div className="bg-brand-50 border border-brand-100 rounded-xl p-2.5">
              <span className="text-[10px] text-brand-700 block">Rating ({config.batteryVoltage}V)</span>
              <strong className="text-sm text-brand-900">{Math.round(calc.batteryAh)} Ah</strong>
            </div>
            <div className="bg-brand-50 border border-brand-100 rounded-xl p-2.5">
              <span className="text-[10px] text-brand-700 block">Est. Backup</span>
              <strong className="text-sm text-brand-900">{calc.estimatedBackupHours.toFixed(1)} hrs</strong>
            </div>
          </div>
        </div>

        {/* Roof & Area Requirement */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3.5">
            <span className="h-8 w-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Maximize2 className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Area Requirement & Mounting</h3>
              <p className="text-[11px] text-slate-500">Shadow-free row pitch & structure layout</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs mb-3">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Mounting / Roof Type</label>
              <select
                value={config.roofType}
                onChange={(e) => {
                  const rt = e.target.value as RoofType;
                  onConfigChange({
                    roofType: rt,
                    tiltAngleDeg: ROOF_TYPE_META[rt]?.defaultTilt ?? 20,
                  });
                }}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              >
                {Object.entries(ROOF_TYPE_META).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Tilt Angle ({config.tiltAngleDeg}°)
              </label>
              <input
                type="range"
                min={5}
                max={38}
                value={config.tiltAngleDeg}
                onChange={(e) => onConfigChange({ tiltAngleDeg: Number(e.target.value) })}
                className="w-full accent-brand-600 mt-2 h-1.5 bg-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mb-3 text-center text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2">
              <span className="text-[10px] text-slate-500 block">Module Footprint</span>
              <strong className="text-slate-900">{Math.round(calc.moduleFootprintSqFt)} sq.ft</strong>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2">
              <span className="text-[10px] text-emerald-700 block">Shadow-Free Req.</span>
              <strong className="text-emerald-900">{Math.round(calc.grossAreaSqFt)} sq.ft</strong>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2">
              <span className="text-[10px] text-slate-500 block">Area (m²) / Pitch</span>
              <strong className="text-slate-900">{calc.grossAreaSqM.toFixed(0)} m² / {calc.rowPitchM.toFixed(1)}m</strong>
            </div>
          </div>

          <RoofLayoutSvg calc={calc} config={config} />
        </div>
      </div>
    </div>
  );
};
