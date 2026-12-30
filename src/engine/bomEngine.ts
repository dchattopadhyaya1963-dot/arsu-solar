import { DEFAULT_COMPONENT_RATES, ROOF_TYPE_META } from '../data/presets';
import { BomItem, ComponentRates, SolarCalculationResult, SystemConfig } from '../types/solar';

export function generateDefaultBom(
  calc: SolarCalculationResult,
  config: SystemConfig,
  rates: ComponentRates = DEFAULT_COMPONENT_RATES
): BomItem[] {
  const roofMeta = ROOF_TYPE_META[config.roofType] ?? ROOF_TYPE_META.rcc_elevated;
  const kwRounded = Math.max(1, Math.ceil(calc.actualPvKWp));
  const dcCableMeters = Math.round(25 + calc.panelCount * 3.5);
  const acCableMeters = Math.round(18 + calc.totalInverterAcKW * 2.5);
  const earthingPits = calc.actualPvKWp >= 10 ? 4 : 3;

  const panelUnitPrice = rates.panelPrices[calc.selectedPanel.id] ?? calc.selectedPanel.unitPrice;
  const inverterUnitPrice =
    rates.inverterPrices[calc.selectedInverter.id] ?? calc.selectedInverter.unitPrice;
  const structUnitPrice = rates.structCostPerKW[config.roofType] ?? roofMeta.structCostPerKW;

  const items: BomItem[] = [
    {
      id: 'bom-pv',
      category: 'Solar Modules',
      description: `Solar PV Module — ${calc.selectedPanel.name}`,
      spec: `${calc.selectedPanel.technology}, ${calc.selectedPanel.efficiency}% eff., ${calc.selectedPanel.warrantyYears}-yr warranty`,
      qty: calc.panelCount,
      unit: 'Nos.',
      unitPrice: panelUnitPrice,
      gstPercent: 12,
    },
    {
      id: 'bom-pcs',
      category: 'Inverter / PCS',
      description: `${calc.selectedInverter.name}`,
      spec: `${calc.selectedInverter.phase} ${calc.selectedInverter.gridVoltage}V, ${calc.selectedInverter.mpptCount} MPPT, ${calc.selectedInverter.maxDcV}V max DC, IP65`,
      qty: calc.inverterCount,
      unit: 'Nos.',
      unitPrice: inverterUnitPrice,
      gstPercent: 12,
    },
  ];

  if (calc.batteryEnabled && calc.batteryModuleCount > 0) {
    const battUnitPrice =
      config.batteryChemistry === 'LFP'
        ? Math.round(config.batteryModuleKWh * rates.lfpPerKWh)
        : Math.round(config.batteryModuleKWh * rates.leadAcidPerKWh);
    items.push({
      id: 'bom-batt',
      category: 'Battery Bank',
      description: `${config.batteryChemistry === 'LFP' ? 'LFP (LiFePO4)' : 'Tubular Lead-Acid'} Battery Module`,
      spec: `${config.batteryModuleKWh} kWh, ${config.batteryVoltage}V, ${
        config.batteryChemistry === 'LFP' ? 'Built-in Smart BMS, 6000 cycles' : 'C10 Solar Rated'
      }`,
      qty: calc.batteryModuleCount,
      unit: 'Nos.',
      unitPrice: battUnitPrice,
      gstPercent: 18,
    });
    items.push({
      id: 'bom-batt-brk',
      category: 'DC Protection',
      description: 'Battery DC MCCB / Breaker & Rack',
      spec: `${Math.max(100, Math.ceil((calc.totalInverterAcKW * 1000) / config.batteryVoltage / 25) * 25)}A DC breaker + powder-coated rack`,
      qty: 1,
      unit: 'Set',
      unitPrice: 9500,
      gstPercent: 18,
    });
  }

  items.push(
    {
      id: 'bom-mms',
      category: 'Mounting Structure',
      description: `MMS — ${roofMeta.label}`,
      spec: `HDGI / Anodized Aluminium, wind rated 150 km/h, SS304 fasteners, tilt ${config.tiltAngleDeg}°`,
      qty: kwRounded,
      unit: 'kWp',
      unitPrice: structUnitPrice,
      gstPercent: 18,
    },
    {
      id: 'bom-dcdb',
      category: 'DC Protection',
      description: 'DC Distribution Box (DCDB)',
      spec: `${calc.selectedInverter.mpptCount * calc.inverterCount}-in / out, 1000V DC Isolator, Type-II SPD, gPV fuses`,
      qty: 1,
      unit: 'Set',
      unitPrice: calc.actualPvKWp >= 10 ? 12500 : 7200,
      gstPercent: 18,
    },
    {
      id: 'bom-acdb',
      category: 'AC Protection',
      description: 'Main ACDB / Grid Protection Panel',
      spec: `${calc.selectedInverter.phase}, MCCB + 30mA RCCB + Type-II AC SPD`,
      qty: 1,
      unit: 'Set',
      unitPrice: calc.actualPvKWp >= 10 ? 14800 : 8400,
      gstPercent: 18,
    }
  );

  if (calc.batteryEnabled) {
    items.push({
      id: 'bom-bkdb',
      category: 'AC Protection',
      description: 'Backup DB (Protected Feeder Panel)',
      spec: `Changeover + MCB feeder for backed-up critical loads (${calc.backupConnectedKW.toFixed(2)} kW)`,
      qty: 1,
      unit: 'Set',
      unitPrice: 6800,
      gstPercent: 18,
    });
  }

  items.push(
    {
      id: 'bom-dc-cable',
      category: 'Cabling & BoS',
      description: 'Solar DC Cable (UV Resistant, Tinned Cu)',
      spec: `${calc.actualPvKWp >= 15 ? '6' : '4'} sq.mm EN50618, MC4 connectors included`,
      qty: dcCableMeters,
      unit: 'mtr',
      unitPrice: calc.actualPvKWp >= 15 ? 92 : 68,
      gstPercent: 18,
    },
    {
      id: 'bom-ac-cable',
      category: 'Cabling & BoS',
      description: 'AC Power Cable (FRLS / Armoured)',
      spec: `${calc.selectedInverter.phase === '3-Phase' ? '4C' : '3C'} ${
        calc.totalInverterAcKW >= 15 ? '16' : calc.totalInverterAcKW >= 8 ? '10' : '6'
      } sq.mm Copper/Al + conduits`,
      qty: acCableMeters,
      unit: 'mtr',
      unitPrice: calc.totalInverterAcKW >= 15 ? 360 : calc.totalInverterAcKW >= 8 ? 240 : 155,
      gstPercent: 18,
    },
    {
      id: 'bom-earth',
      category: 'Safety & Earthing',
      description: 'Chemical Earthing Kit (AC, DC & LA)',
      spec: '2m Cu-bonded electrode, backfill compound, chamber & GI strip',
      qty: earthingPits,
      unit: 'Kit',
      unitPrice: 3600,
      gstPercent: 18,
    },
    {
      id: 'bom-la',
      category: 'Safety & Earthing',
      description: 'Lightning Arrester (LA)',
      spec: 'Pure copper spike/ESE type with GI mast & down conductor',
      qty: 1,
      unit: 'Set',
      unitPrice: calc.actualPvKWp >= 15 ? 11500 : 5800,
      gstPercent: 18,
    }
  );

  if (config.systemMode !== 'offgrid') {
    items.push({
      id: 'bom-meter',
      category: 'Net Metering',
      description: `Bidirectional Net Meter + Solar Gen. Meter`,
      spec: `${config.discomId} approved, DLMS/BIS compliant, CT/Direct (${calc.selectedInverter.phase})`,
      qty: 1,
      unit: 'Set',
      unitPrice: calc.selectedInverter.phase === '3-Phase' ? rates.netMeter3Ph : rates.netMeter1Ph,
      gstPercent: 18,
    });
  }

  items.push(
    {
      id: 'bom-ems',
      category: 'Monitoring / EMS',
      description: 'EMS Controller & Cloud Monitoring Dongle',
      spec: 'Wi-Fi / 4G data logger, mobile & web app dashboard, real-time alerts',
      qty: 1,
      unit: 'Set',
      unitPrice: rates.emsKit,
      gstPercent: 18,
    },
    {
      id: 'bom-inst',
      category: 'Services',
      description: 'Installation, Commissioning & Liasoning',
      spec: `Turnkey EPC, testing, earthing report${
        config.systemMode !== 'offgrid' ? `, ${config.discomId} net-meter approval` : ''
      }`,
      qty: kwRounded,
      unit: 'kWp',
      unitPrice: rates.installCostPerKW,
      gstPercent: 18,
    }
  );

  return items;
}

export function computeBomTotals(bom: BomItem[], subsidyAmount: number) {
  let subtotal = 0;
  let totalGst = 0;
  for (const item of bom) {
    const lineSub = Math.max(0, item.qty) * Math.max(0, item.unitPrice);
    const lineGst = lineSub * (Math.max(0, item.gstPercent) / 100);
    subtotal += lineSub;
    totalGst += lineGst;
  }
  const grandTotal = subtotal + totalGst;
  const netInvestment = Math.max(0, grandTotal - Math.max(0, subsidyAmount));
  return { subtotal, totalGst, grandTotal, netInvestment };
}

export function formatMoney(amount: number, currency: string = '₹'): string {
  const abs = Math.round(amount);
  const locale = currency === '₹' ? 'en-IN' : 'en-US';
  return `${currency}${abs.toLocaleString(locale)}`;
}

export function exportBomToCsv(
  bom: BomItem[],
  currency: string,
  subsidyAmount: number,
  quoteRef: string
) {
  const headers = ['Category', 'Description', 'Specification', 'Qty', 'Unit', `Unit Price (${currency})`, 'GST %', `Line Subtotal (${currency})`, `GST Amount (${currency})`, `Line Total (${currency})`];
  const rows = bom.map((item) => {
    const sub = item.qty * item.unitPrice;
    const gst = sub * (item.gstPercent / 100);
    const total = sub + gst;
    return [
      item.category,
      `"${item.description.replace(/"/g, '""')}"`,
      `"${item.spec.replace(/"/g, '""')}"`,
      item.qty,
      item.unit,
      item.unitPrice,
      item.gstPercent,
      sub.toFixed(2),
      gst.toFixed(2),
      total.toFixed(2),
    ].join(',');
  });
  const totals = computeBomTotals(bom, subsidyAmount);
  rows.push('');
  rows.push(`,,,,,,,Subtotal,,${totals.subtotal.toFixed(2)}`);
  rows.push(`,,,,,,,Total GST,,${totals.totalGst.toFixed(2)}`);
  rows.push(`,,,,,,,Gross Total,,${totals.grandTotal.toFixed(2)}`);
  if (subsidyAmount > 0) {
    rows.push(`,,,,,,,Subsidy,,-${subsidyAmount.toFixed(2)}`);
  }
  rows.push(`,,,,,,,Net Investment,,${totals.netInvestment.toFixed(2)}`);

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `BOM_${quoteRef || 'Solar_Proposal'}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
