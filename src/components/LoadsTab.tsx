import React, { useState } from 'react';
import { Building2, Home, Plus, ShieldCheck, Trash2, Zap } from 'lucide-react';
import {
  LoadCategory,
  LoadItem,
  SolarCalculationResult,
  SystemConfig,
  UserSegment,
} from '../types/solar';
import { INDUSTRIAL_DEFAULT_LOADS, RESIDENTIAL_DEFAULT_LOADS } from '../data/presets';
import { formatMoney } from '../engine/bomEngine';

interface LoadsTabProps {
  loads: LoadItem[];
  config: SystemConfig;
  calc: SolarCalculationResult;
  onLoadsChange: (loads: LoadItem[]) => void;
  onConfigChange: (patch: Partial<SystemConfig>) => void;
  onSwitchSegment: (seg: UserSegment) => void;
}

const CATEGORIES: LoadCategory[] = [
  'Cooling / HVAC',
  'Lighting',
  'Refrigeration',
  'Ventilation',
  'Motors / Machinery',
  'IT / Electronics',
  'Pumps / Heating',
  'Other',
];

const QUICK_ITEMS: Partial<Record<UserSegment, Array<Omit<LoadItem, 'id'>>>> = {
  residential: [
    { name: 'Water Heater (Geyser)', category: 'Pumps / Heating', qty: 1, installedKW: 2.0, dailyHours: 1.5, demandFactor: 0.9, powerFactor: 1.0, backedUp: false },
    { name: 'Water Pump (1 HP)', category: 'Pumps / Heating', qty: 1, installedKW: 0.75, dailyHours: 1.5, demandFactor: 0.85, powerFactor: 0.82, backedUp: true },
    { name: 'EV Home Charger (3.3 kW)', category: 'Other', qty: 1, installedKW: 3.3, dailyHours: 3, demandFactor: 0.9, powerFactor: 0.98, backedUp: false },
    { name: 'Wi-Fi, TV & Laptops', category: 'IT / Electronics', qty: 1, installedKW: 0.35, dailyHours: 8, demandFactor: 0.8, powerFactor: 0.95, backedUp: true },
  ],
  industrial: [
    { name: 'Welding Machine', category: 'Motors / Machinery', qty: 2, installedKW: 12.0, dailyHours: 4, demandFactor: 0.5, powerFactor: 0.78, backedUp: false },
    { name: 'Cold Storage Unit', category: 'Refrigeration', qty: 1, installedKW: 10.0, dailyHours: 16, demandFactor: 0.75, powerFactor: 0.86, backedUp: true },
    { name: 'Conveyor / Packaging', category: 'Motors / Machinery', qty: 2, installedKW: 5.5, dailyHours: 8, demandFactor: 0.8, powerFactor: 0.85, backedUp: false },
    { name: 'EV Fleet Charger (AC 7.4 kW)', category: 'Other', qty: 2, installedKW: 14.8, dailyHours: 4, demandFactor: 0.85, powerFactor: 0.98, backedUp: false },
  ],
};

export const LoadsTab: React.FC<LoadsTabProps> = ({
  loads,
  config,
  calc,
  onLoadsChange,
  onConfigChange,
  onSwitchSegment,
}) => {
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<LoadCategory>(
    config.segment === 'industrial' ? 'Motors / Machinery' : 'Cooling / HVAC'
  );
  const [newQty, setNewQty] = useState(1);
  const [newKW, setNewKW] = useState(1.5);
  const [newHours, setNewHours] = useState(6);
  const [newDf, setNewDf] = useState(0.75);
  const [newPf, setNewPf] = useState(config.segment === 'industrial' ? 0.85 : 0.9);
  const [newBackedUp, setNewBackedUp] = useState(true);

  const updateItem = (id: string, patch: Partial<LoadItem>) => {
    onLoadsChange(loads.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeItem = (id: string) => {
    onLoadsChange(loads.filter((item) => item.id !== id));
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || newKW <= 0) return;
    const item: LoadItem = {
      id: `item-${Date.now()}`,
      name: newName.trim(),
      category: newCategory,
      qty: Math.max(1, newQty),
      installedKW: Math.max(0.01, newKW),
      dailyHours: Math.max(0.1, newHours),
      demandFactor: Math.min(1, Math.max(0.1, newDf)),
      powerFactor: Math.min(1, Math.max(0.5, newPf)),
      backedUp: newBackedUp,
    };
    onLoadsChange([...loads, item]);
    setNewName('');
  };

  const handleSyncUnitsFromLoads = () => {
    onConfigChange({ lastMonthUnits: Math.round(calc.estimatedMonthlyFromLoadsKWh) });
  };

  const diffPct =
    calc.actualMonthlyUnitsKWh > 0
      ? ((calc.estimatedMonthlyFromLoadsKWh - calc.actualMonthlyUnitsKWh) /
          calc.actualMonthlyUnitsKWh) *
        100
      : 0;

  return (
    <div className="space-y-5">
      {/* Segment Switcher + Billing Inputs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* User Profile & Billing */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Customer Profile & Last Month Electricity Bill
              </h3>
              <p className="text-xs text-slate-500">
                Enter last month&apos;s consumed units (kWh) and tariff to size solar to bring the unit bill to {config.targetBillPercent}%.
              </p>
            </div>
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => onSwitchSegment('residential')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  config.segment === 'residential'
                    ? 'bg-white text-brand-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Home className="h-3.5 w-3.5" /> Residential
              </button>
              <button
                type="button"
                onClick={() => onSwitchSegment('industrial')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  config.segment === 'industrial'
                    ? 'bg-white text-brand-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" /> Commercial / Industry
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Last Month Units (kWh)
              </label>
              <input
                type="number"
                min={50}
                step={10}
                value={config.lastMonthUnits}
                onChange={(e) => onConfigChange({ lastMonthUnits: Math.max(0, Number(e.target.value)) })}
                className="w-full px-3 py-2 text-sm font-semibold bg-brand-50/40 border border-brand-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Tariff Rate ({config.currency}/kWh)
              </label>
              <input
                type="number"
                min={1}
                step={0.1}
                value={config.tariffRate}
                onChange={(e) => onConfigChange({ tariffRate: Math.max(0, Number(e.target.value)) })}
                className="w-full px-3 py-2 text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Target Remaining Bill (%)
              </label>
              <input
                type="number"
                min={0}
                max={80}
                step={5}
                value={config.targetBillPercent}
                onChange={(e) =>
                  onConfigChange({ targetBillPercent: Math.min(80, Math.max(0, Number(e.target.value))) })
                }
                className="w-full px-3 py-2 text-sm font-semibold bg-amber-50/50 border border-amber-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Fixed Monthly Charge ({config.currency})
              </label>
              <input
                type="number"
                min={0}
                step={10}
                value={config.fixedCharge}
                onChange={(e) => onConfigChange({ fixedCharge: Math.max(0, Number(e.target.value)) })}
                className="w-full px-3 py-2 text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Sanctioned Load (kW)
              </label>
              <input
                type="number"
                min={1}
                step={0.5}
                value={config.sanctionedLoadKW}
                onChange={(e) => onConfigChange({ sanctionedLoadKW: Math.max(1, Number(e.target.value)) })}
                className="w-full px-3 py-2 text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Billing Days / Month
              </label>
              <input
                type="number"
                min={28}
                max={31}
                value={config.billingDays}
                onChange={(e) => onConfigChange({ billingDays: Math.min(31, Math.max(28, Number(e.target.value))) })}
                className="w-full px-3 py-2 text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          {/* Bill Reconciliation Strip */}
          <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="text-slate-500">Load-Estimated Monthly Units: </span>
              <span className="font-bold text-slate-900">
                {Math.round(calc.estimatedMonthlyFromLoadsKWh)} kWh
              </span>
              <span
                className={`ml-2 font-semibold ${
                  Math.abs(diffPct) <= 15 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                ({diffPct >= 0 ? '+' : ''}
                {diffPct.toFixed(0)}% vs billed {config.lastMonthUnits} kWh)
              </span>
            </div>
            <button
              type="button"
              onClick={handleSyncUnitsFromLoads}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-semibold text-slate-700 transition"
            >
              Use Load Estimate as Monthly Units
            </button>
          </div>
        </div>

        {/* Diversity Factor Panel */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="h-8 w-8 rounded-lg bg-pcs-50 text-pcs-700 flex items-center justify-center">
                <Zap className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Diversity Factor & Demand</h3>
                <p className="text-[11px] text-slate-500">DF = Total Connected ÷ Coincident Peak</p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Total Installed Load</span>
                <span className="font-bold text-slate-900">
                  {calc.totalConnectedKW.toFixed(2)} kW ({calc.totalConnectedKVA.toFixed(2)} kVA)
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Backed-up (Critical Feeder)</span>
                <span className="font-semibold text-brand-700">{calc.backupConnectedKW.toFixed(2)} kW</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Non-backup (Main DB Only)</span>
                <span className="font-semibold text-slate-700">{calc.nonBackupConnectedKW.toFixed(2)} kW</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Coincident Peak Demand</span>
                <span className="font-bold text-pcs-700">{calc.coincidentPeakDemandKW.toFixed(2)} kW</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Calculated Diversity Factor</span>
                <span className="font-bold text-slate-900">{calc.calculatedDiversityFactor.toFixed(2)}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Load Factor (avg / peak)</span>
                <span className="font-semibold text-slate-800">{calc.loadFactorPct.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Original Monthly Bill</span>
                <span className="font-bold text-slate-900">
                  {formatMoney(calc.originalMonthlyBill, config.currency)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100">
            <label className="flex items-center justify-between text-xs font-medium text-slate-700 cursor-pointer mb-2">
              <span>Manual Diversity Factor Override</span>
              <input
                type="checkbox"
                checked={config.useManualDiversity}
                onChange={(e) => onConfigChange({ useManualDiversity: e.target.checked })}
                className="accent-pcs-600 h-4 w-4 rounded"
              />
            </label>
            {config.useManualDiversity && (
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={1.0}
                  max={3.5}
                  step={0.05}
                  value={config.manualDiversityFactor}
                  onChange={(e) => onConfigChange({ manualDiversityFactor: Number(e.target.value) })}
                  className="flex-1 accent-pcs-600 h-1.5 bg-slate-200 rounded-lg"
                />
                <span className="text-xs font-bold text-pcs-700 w-10 text-right">
                  {config.manualDiversityFactor.toFixed(2)}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Installed Electrical Items Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Installed Electrical Items & kW Schedule
            </h3>
            <p className="text-xs text-slate-500">
              Enter the total installed kW under each electrical item. Toggle Backup to assign items to the protected Backup DB in the block diagram.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onLoadsChange(
                config.segment === 'industrial' ? INDUSTRIAL_DEFAULT_LOADS : RESIDENTIAL_DEFAULT_LOADS
              )
            }
            className="text-xs font-semibold text-slate-600 hover:text-brand-700 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-brand-300 transition"
          >
            Reset Sample Loads
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 pl-4 pr-2 min-w-[180px]">Electrical Item</th>
                <th className="py-2.5 px-1.5">Category</th>
                <th className="py-2.5 px-1.5 w-14 text-center">Qty</th>
                <th className="py-2.5 px-1.5 w-20 text-center">Inst. kW</th>
                <th className="py-2.5 px-1.5 w-16 text-center">Hrs/d</th>
                <th className="py-2.5 px-1.5 w-16 text-center">DF</th>
                <th className="py-2.5 px-1.5 w-14 text-center">PF</th>
                <th className="py-2.5 px-1.5 w-20 text-center">kWh/mo</th>
                <th className="py-2.5 px-1.5 w-24 text-center">Backup</th>
                <th className="py-2.5 pr-3 pl-1 w-9"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loads.map((item) => {
                const monthlyKWh =
                  item.installedKW * item.dailyHours * item.demandFactor * config.billingDays;
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-2 pl-4 pr-2">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => updateItem(item.id, { name: e.target.value })}
                        className="w-full min-w-[165px] px-2 py-1 rounded-md border border-transparent hover:border-slate-200 focus:border-brand-400 focus:bg-white focus:outline-none font-medium text-slate-800"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <select
                        value={item.category}
                        onChange={(e) =>
                          updateItem(item.id, { category: e.target.value as LoadCategory })
                        }
                        className="max-w-[128px] px-1.5 py-1 rounded-md border border-slate-200 bg-white text-[11px]"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 px-1.5 text-center">
                      <input
                        type="number"
                        min={1}
                        value={item.qty}
                        onChange={(e) => updateItem(item.id, { qty: Math.max(1, Number(e.target.value)) })}
                        className="w-12 text-center px-1 py-1 rounded-md border border-slate-200 bg-white"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-center">
                      <input
                        type="number"
                        min={0.01}
                        step={0.05}
                        value={item.installedKW}
                        onChange={(e) =>
                          updateItem(item.id, { installedKW: Math.max(0.01, Number(e.target.value)) })
                        }
                        className="w-16 text-center px-1 py-1 rounded-md border border-brand-200 bg-brand-50/40 font-semibold text-brand-900"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-center">
                      <input
                        type="number"
                        min={0.25}
                        max={24}
                        step={0.5}
                        value={item.dailyHours}
                        onChange={(e) =>
                          updateItem(item.id, { dailyHours: Math.min(24, Math.max(0.25, Number(e.target.value))) })
                        }
                        className="w-14 text-center px-1 py-1 rounded-md border border-slate-200 bg-white"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-center">
                      <input
                        type="number"
                        min={0.1}
                        max={1.0}
                        step={0.05}
                        value={item.demandFactor}
                        onChange={(e) =>
                          updateItem(item.id, {
                            demandFactor: Math.min(1, Math.max(0.1, Number(e.target.value))),
                          })
                        }
                        className="w-14 text-center px-1 py-1 rounded-md border border-slate-200 bg-white"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-center">
                      <input
                        type="number"
                        min={0.5}
                        max={1.0}
                        step={0.02}
                        value={item.powerFactor}
                        onChange={(e) =>
                          updateItem(item.id, {
                            powerFactor: Math.min(1, Math.max(0.5, Number(e.target.value))),
                          })
                        }
                        className="w-14 text-center px-1 py-1 rounded-md border border-slate-200 bg-white"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-center font-semibold text-slate-700 whitespace-nowrap">
                      {Math.round(monthlyKWh)}
                    </td>
                    <td className="py-2 px-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => updateItem(item.id, { backedUp: !item.backedUp })}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold transition whitespace-nowrap ${
                          item.backedUp
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border border-slate-200'
                        }`}
                      >
                        <ShieldCheck className="h-3 w-3 shrink-0" />
                        {item.backedUp ? 'Backup' : 'Grid'}
                      </button>
                    </td>
                    <td className="py-2 pr-3 pl-1 text-center">
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="text-slate-400 hover:text-rose-600 p-1 transition"
                        title="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-slate-50 border-t border-slate-200 font-bold text-slate-800">
              <tr>
                <td className="py-2.5 px-4" colSpan={3}>Total Installed Load Summary</td>
                <td className="py-2.5 px-2 text-center text-brand-800">
                  {calc.totalConnectedKW.toFixed(2)} kW
                </td>
                <td className="py-2.5 px-2 text-center" colSpan={3}>
                  Peak: {calc.coincidentPeakDemandKW.toFixed(2)} kW (DF {calc.effectiveDiversityFactor.toFixed(2)})
                </td>
                <td className="py-2.5 px-2 text-center">
                  {Math.round(calc.estimatedMonthlyFromLoadsKWh)} kWh
                </td>
                <td className="py-2.5 px-2 text-center text-[11px] font-semibold text-emerald-700" colSpan={2}>
                  {calc.backupConnectedKW.toFixed(2)} kW protected
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Add New Load Item Form */}
        <form onSubmit={handleAdd} className="p-4 bg-slate-50/80 border-t border-slate-200">
          <div className="text-xs font-semibold text-slate-700 mb-2.5">Add Electrical Item</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-9 gap-2 items-end">
            <div className="col-span-2">
              <label className="block text-[10px] text-slate-500 mb-0.5">Item Name</label>
              <input
                type="text"
                placeholder="e.g., Water Pump / Welder"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 mb-0.5">Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as LoadCategory)}
                className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 mb-0.5">Qty</label>
              <input
                type="number"
                min={1}
                value={newQty}
                onChange={(e) => setNewQty(Number(e.target.value))}
                className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 mb-0.5">Total kW</label>
              <input
                type="number"
                min={0.01}
                step={0.05}
                value={newKW}
                onChange={(e) => setNewKW(Number(e.target.value))}
                className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 mb-0.5">Hrs/Day</label>
              <input
                type="number"
                min={0.25}
                max={24}
                step={0.5}
                value={newHours}
                onChange={(e) => setNewHours(Number(e.target.value))}
                className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 mb-0.5">Demand F.</label>
              <input
                type="number"
                min={0.1}
                max={1}
                step={0.05}
                value={newDf}
                onChange={(e) => setNewDf(Number(e.target.value))}
                className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 mb-0.5">PF</label>
              <input
                type="number"
                min={0.5}
                max={1}
                step={0.02}
                value={newPf}
                onChange={(e) => setNewPf(Number(e.target.value))}
                className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setNewBackedUp((v) => !v)}
                className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border ${
                  newBackedUp ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-white text-slate-500 border-slate-200'
                }`}
                title="Assign to Backup DB"
              >
                {newBackedUp ? 'BK' : 'NB'}
              </button>
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold text-slate-500 uppercase mr-1">Quick Add:</span>
            {(QUICK_ITEMS[config.segment] ?? []).map((q) => (
              <button
                key={q.name}
                type="button"
                onClick={() => onLoadsChange([...loads, { ...q, id: `q-${Date.now()}-${Math.random()}` }])}
                className="px-2.5 py-1 rounded-full bg-white border border-slate-200 hover:border-brand-400 hover:text-brand-700 text-[11px] font-medium text-slate-600 transition"
              >
                + {q.name} ({q.installedKW} kW)
              </button>
            ))}
          </div>
        </form>
      </div>
    </div>
  );
};
