import React from 'react';
import { BatteryCharging, Printer, Sun, Zap } from 'lucide-react';
import { LoadItem, SolarCalculationResult, SystemConfig } from '../types/solar';
import { getSnapshotAtHour } from '../engine/solarEngine';
import { BlockDiagram } from './BlockDiagram';

interface DiagramTabProps {
  calc: SolarCalculationResult;
  loads: LoadItem[];
  config: SystemConfig;
  onConfigChange: (patch: Partial<SystemConfig>) => void;
}

export const DiagramTab: React.FC<DiagramTabProps> = ({
  calc,
  loads,
  config,
  onConfigChange,
}) => {
  const snap = getSnapshotAtHour(calc.hourlyProfile, config.simHour);

  return (
    <div className="space-y-5">
      {/* Live Snapshot Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Irradiance ({snap.label})</span>
            <Sun className="h-4 w-4 text-amber-500" />
          </div>
          <div className="text-xl font-bold text-slate-900">{snap.irradianceWm2} <span className="text-xs font-medium text-slate-500">W/m²</span></div>
          <div className="text-[11px] text-slate-500">PV Output: {snap.pvAcKW.toFixed(2)} kW AC</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Total Load Draw</span>
            <Zap className="h-4 w-4 text-pcs-600" />
          </div>
          <div className="text-xl font-bold text-slate-900">{snap.totalLoadKW.toFixed(2)} <span className="text-xs font-medium text-slate-500">kW</span></div>
          <div className="text-[11px] text-slate-500">
            Backup {snap.backupLoadKW.toFixed(2)} · Non-bk {snap.nonBackupLoadKW.toFixed(2)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Battery Flow</span>
            <BatteryCharging className="h-4 w-4 text-brand-600" />
          </div>
          <div className="text-xl font-bold text-slate-900">
            {calc.batteryEnabled ? `${snap.batterySocPct}%` : 'N/A'}
          </div>
          <div className="text-[11px] text-slate-500">
            {!calc.batteryEnabled
              ? 'On-Grid mode (no battery)'
              : snap.batteryPowerKW > 0.05
              ? `Charging +${snap.batteryPowerKW.toFixed(2)} kW`
              : snap.batteryPowerKW < -0.05
              ? `Discharging ${snap.batteryPowerKW.toFixed(2)} kW`
              : 'Standby / Idle'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-500 mb-1">Grid Exchange</div>
            <div className="text-xl font-bold text-slate-900">
              {config.systemMode === 'offgrid'
                ? 'Islanded'
                : `${Math.abs(snap.gridPowerKW).toFixed(2)} kW`}
            </div>
            <div className="text-[11px] text-slate-500">
              {config.systemMode === 'offgrid'
                ? 'No utility tie'
                : snap.gridPowerKW < -0.05
                ? `Exporting to ${config.discomId}`
                : snap.gridPowerKW > 0.05
                ? `Importing from ${config.discomId}`
                : 'Balanced'}
            </div>
          </div>
        </div>
      </div>

      {/* Main Full-Width Block Diagram */}
      <BlockDiagram
        calc={calc}
        loads={loads}
        config={config}
        onSimHourChange={(h) => onConfigChange({ simHour: h })}
      />

      {/* Hourly Dispatch Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-slate-100">
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900">
              24-Hour Dispatch & Irradiance Log
            </h3>
            <p className="text-xs text-slate-500">Click any row to jump the live block diagram to that hour.</p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition no-print"
          >
            <Printer className="h-3.5 w-3.5" /> Print Diagram
          </button>
        </div>

        <div className="overflow-x-auto max-h-[340px]">
          <table className="w-full text-xs text-left min-w-[680px]">
            <thead className="sticky top-0 bg-slate-50 text-slate-600 uppercase text-[10px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2 px-4">Time</th>
                <th className="py-2 px-2 text-right">Irradiance (W/m²)</th>
                <th className="py-2 px-2 text-right">PV AC (kW)</th>
                <th className="py-2 px-2 text-right">Load (kW)</th>
                <th className="py-2 px-2 text-right">Battery (kW)</th>
                <th className="py-2 px-2 text-right">SoC (%)</th>
                <th className="py-2 px-4 text-right">Grid (+Imp / -Exp)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {calc.hourlyProfile.map((row) => {
                const isActive = Math.abs(config.simHour - row.hour) < 0.5;
                return (
                  <tr
                    key={row.hour}
                    onClick={() => onConfigChange({ simHour: row.hour })}
                    className={`cursor-pointer transition ${
                      isActive ? 'bg-brand-50 font-semibold' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-1.5 px-4">{row.label}</td>
                    <td className="py-1.5 px-2 text-right text-amber-700">{row.irradianceWm2}</td>
                    <td className="py-1.5 px-2 text-right text-brand-700">{row.pvAcKW.toFixed(2)}</td>
                    <td className="py-1.5 px-2 text-right text-pcs-700">{row.totalLoadKW.toFixed(2)}</td>
                    <td className="py-1.5 px-2 text-right">
                      {row.batteryPowerKW > 0 ? `+${row.batteryPowerKW.toFixed(2)}` : row.batteryPowerKW.toFixed(2)}
                    </td>
                    <td className="py-1.5 px-2 text-right">{calc.batteryEnabled ? `${row.batterySocPct}%` : '—'}</td>
                    <td
                      className={`py-1.5 px-4 text-right font-medium ${
                        row.gridPowerKW < -0.05
                          ? 'text-emerald-700'
                          : row.gridPowerKW > 0.05
                          ? 'text-amber-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {config.systemMode === 'offgrid'
                        ? '0.00'
                        : row.gridPowerKW < -0.05
                        ? `${row.gridPowerKW.toFixed(2)} (EXP)`
                        : row.gridPowerKW > 0.05
                        ? `+${row.gridPowerKW.toFixed(2)} (IMP)`
                        : '0.00'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
