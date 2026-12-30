import {
  DISCOM_PRESETS,
  INVERTER_PRESETS,
  LOCATION_PRESETS,
  PANEL_PRESETS,
  ROOF_TYPE_META,
  WEATHER_FACTORS,
} from '../data/presets';
import {
  HourlyDataPoint,
  LoadItem,
  MpptStringAllocation,
  SolarCalculationResult,
  SystemConfig,
} from '../types/solar';

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function formatHour(h: number): string {
  const hrs = Math.floor(h) % 24;
  const mins = Math.round((h - Math.floor(h)) * 60);
  const hh = String(hrs).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getEffectiveLocation(config: SystemConfig) {
  const preset = LOCATION_PRESETS.find((l) => l.id === config.locationId) ?? LOCATION_PRESETS[0];
  if (config.locationId === 'custom') {
    return {
      ...preset,
      ghi: config.customGhi,
      minTempC: config.customMinTemp,
      maxTempC: config.customMaxTemp,
      latitude: config.customLatitude,
      sunriseHour: config.customSunrise,
      sunsetHour: config.customSunset,
    };
  }
  return preset;
}

export function getEffectiveDiscom(config: SystemConfig) {
  return DISCOM_PRESETS.find((d) => d.id === config.discomId) ?? DISCOM_PRESETS[0];
}

export function calculateSolarSystem(
  loads: LoadItem[],
  config: SystemConfig
): SolarCalculationResult {
  const loc = getEffectiveLocation(config);
  const discom = getEffectiveDiscom(config);
  const panel = PANEL_PRESETS.find((p) => p.id === config.panelPresetId) ?? PANEL_PRESETS[1];
  const weatherFactor = WEATHER_FACTORS[config.weatherCondition]?.factor ?? 1.0;

  // ---------------------------------------------------------------------------
  // 1. LOAD SCHEDULE, POWER FACTOR & DIVERSITY FACTOR
  // ---------------------------------------------------------------------------
  const totalConnectedKW = loads.reduce((sum, l) => sum + Math.max(0, l.installedKW), 0);
  const totalConnectedKVA = loads.reduce(
    (sum, l) => sum + Math.max(0, l.installedKW) / clamp(l.powerFactor || 0.9, 0.5, 1),
    0
  );
  const backupConnectedKW = loads
    .filter((l) => l.backedUp)
    .reduce((sum, l) => sum + Math.max(0, l.installedKW), 0);
  const nonBackupConnectedKW = Math.max(0, totalConnectedKW - backupConnectedKW);

  // Coincident maximum demand from per-item demand/simultaneity factors
  const rawCoincidentKW = loads.reduce(
    (sum, l) => sum + Math.max(0, l.installedKW) * clamp(l.demandFactor || 0.75, 0.1, 1.0),
    0
  );
  const calculatedDiversityFactor =
    rawCoincidentKW > 0 ? Math.max(1.0, totalConnectedKW / rawCoincidentKW) : 1.0;
  const effectiveDiversityFactor = config.useManualDiversity
    ? clamp(config.manualDiversityFactor, 1.0, 5.0)
    : calculatedDiversityFactor;
  const coincidentPeakDemandKW =
    effectiveDiversityFactor > 0 ? totalConnectedKW / effectiveDiversityFactor : 0;

  const estimatedDailyFromLoadsKWh = loads.reduce(
    (sum, l) =>
      sum +
      Math.max(0, l.installedKW) *
        Math.max(0, l.dailyHours) *
        clamp(l.demandFactor || 0.75, 0.1, 1.0),
    0
  );
  const billingDays = Math.max(1, config.billingDays || 30);
  const estimatedMonthlyFromLoadsKWh = estimatedDailyFromLoadsKWh * billingDays;
  const actualMonthlyUnitsKWh = Math.max(0, config.lastMonthUnits);
  const avgLoadKW = actualMonthlyUnitsKWh / (billingDays * 24);
  const loadFactorPct =
    coincidentPeakDemandKW > 0 ? clamp((avgLoadKW / coincidentPeakDemandKW) * 100, 0, 100) : 0;

  // ---------------------------------------------------------------------------
  // 2. IRRADIANCE & MAXIMUM SUNLIGHT AVAILABILITY
  // ---------------------------------------------------------------------------
  const effectiveGHI = Math.max(1.0, loc.ghi * weatherFactor);
  const peakSunHours = effectiveGHI; // kWh/m2/day numerically equals PSH at 1000 W/m2
  const daylightDurationHrs = Math.max(4, loc.sunsetHour - loc.sunriseHour);
  // Effective peak generation window is typically centered 55-65% around solar noon
  const solarNoon = (loc.sunriseHour + loc.sunsetHour) / 2;
  const peakHalfWindow = Math.min(daylightDurationHrs * 0.28, peakSunHours * 0.58);
  const effectiveSunWindowLabel = `${formatHour(solarNoon - peakHalfWindow)} – ${formatHour(
    solarNoon + peakHalfWindow
  )}`;

  // ---------------------------------------------------------------------------
  // 3. TARGET BILL REDUCTION (DEFAULT: BRING BILL TO 30% OF ORIGINAL)
  // ---------------------------------------------------------------------------
  const targetBillPct = clamp(config.targetBillPercent, 0, 95);
  const energyBillBefore = actualMonthlyUnitsKWh * config.tariffRate;
  const originalMonthlyBill = energyBillBefore + config.fixedCharge;

  // Target is bringing the UNIT BILL to e.g. 30% of its value
  const targetRemainingUnitsKWh = actualMonthlyUnitsKWh * (targetBillPct / 100);
  const targetRemainingBill = targetRemainingUnitsKWh * config.tariffRate + config.fixedCharge;
  const requiredOffsetUnitsKWh = Math.max(0, actualMonthlyUnitsKWh - targetRemainingUnitsKWh);
  const dailySolarTargetKWh = requiredOffsetUnitsKWh / billingDays;

  const pr = clamp(config.performanceRatio, 0.55, 0.9);
  const offGridLossFactor = config.systemMode === 'offgrid' ? 1 / clamp(config.batteryEfficiency, 0.72, 0.96) : 1.0;

  const requiredPvKWp =
    effectiveGHI * pr > 0 ? (dailySolarTargetKWh * offGridLossFactor) / (effectiveGHI * pr) : 0;
  const fullOffsetPvKWp =
    effectiveGHI * pr > 0
      ? ((actualMonthlyUnitsKWh / billingDays) * offGridLossFactor) / (effectiveGHI * pr)
      : 0;

  const autoPanels = Math.max(1, Math.ceil((requiredPvKWp * 1000) / panel.wattage));
  const panelCount = config.autoPanelCount
    ? autoPanels
    : Math.max(1, Math.round(config.manualPanelCount));
  const actualPvKWp = (panelCount * panel.wattage) / 1000;

  // ---------------------------------------------------------------------------
  // 4. INVERTER (HYBRID PCS) SELECTION & MPPT STRING SIZING
  // ---------------------------------------------------------------------------
  let selectedInverter =
    INVERTER_PRESETS.find((inv) => inv.id === config.inverterPresetId) ?? INVERTER_PRESETS[1];
  let inverterCount = Math.max(1, config.inverterQty || 1);

  if (config.autoInverter) {
    // Target DC/AC ratio ~1.15 - 1.35 for best economics & low clipping
    const idealAcKW = Math.max(actualPvKWp / 1.25, config.systemMode === 'offgrid' ? backupConnectedKW * 0.85 : 0);
    const singleFit = INVERTER_PRESETS.find((inv) => inv.acKW >= idealAcKW);
    if (singleFit) {
      selectedInverter = singleFit;
      inverterCount = 1;
    } else {
      selectedInverter = INVERTER_PRESETS[INVERTER_PRESETS.length - 1];
      inverterCount = Math.ceil(idealAcKW / selectedInverter.acKW);
    }
  }

  const totalInverterAcKW = selectedInverter.acKW * inverterCount;
  const dcAcRatio = totalInverterAcKW > 0 ? actualPvKWp / totalInverterAcKW : 0;

  // Temperature-corrected module voltages
  const vocColdV =
    panel.voc * (1 + (panel.tempCoeffVoc / 100) * (loc.minTempC - 25));
  const tCellHotC = loc.maxTempC + ((panel.noct - 20) / 800) * 1000;
  const vmpHotV =
    panel.vmp * (1 + (panel.tempCoeffVmp / 100) * (tCellHotC - 25));

  const absMaxPanelsPerString = Math.max(1, Math.floor(selectedInverter.maxDcV / vocColdV));
  const optMaxPanelsPerString = Math.max(1, Math.floor(selectedInverter.mpptMaxV / vmpHotV));
  const minPanelsPerString = Math.max(1, Math.ceil(selectedInverter.mpptMinV / vmpHotV));

  // Allocate total panels across available MPPT trackers evenly
  const totalMppts = selectedInverter.mpptCount * inverterCount;
  const mpptAllocations: MpptStringAllocation[] = [];
  let remainingPanels = panelCount;
  const safeMaxPerString = Math.min(absMaxPanelsPerString, optMaxPanelsPerString);

  for (let m = 0; m < totalMppts; m++) {
    const mpptsLeft = totalMppts - m;
    const share = Math.ceil(remainingPanels / mpptsLeft);
    const allocatedPanels = Math.min(remainingPanels, Math.max(0, share));
    remainingPanels -= allocatedPanels;

    if (allocatedPanels === 0) {
      mpptAllocations.push({
        mpptIndex: m + 1,
        panelsInSeries: 0,
        parallelStrings: 0,
        totalPanels: 0,
        stringVocColdV: 0,
        stringVmpHotV: 0,
        stringVmpStcV: 0,
        totalCurrentImpA: 0,
        totalCurrentIscA: 0,
        dcPowerKW: 0,
        status: 'ok',
        issues: ['Unused / Spare MPPT tracker'],
      });
      continue;
    }

    // Choose parallel strings (1 or 2) so series count stays inside MPPT & maxDC voltage
    let parallelStrings = 1;
    if (allocatedPanels > safeMaxPerString) {
      parallelStrings = Math.ceil(allocatedPanels / Math.max(1, safeMaxPerString));
    }
    const panelsInSeries = Math.ceil(allocatedPanels / parallelStrings);

    const stringVocColdV = panelsInSeries * vocColdV;
    const stringVmpHotV = panelsInSeries * vmpHotV;
    const stringVmpStcV = panelsInSeries * panel.vmp;
    const totalCurrentImpA = parallelStrings * panel.imp;
    const totalCurrentIscA = parallelStrings * panel.isc;
    const dcPowerKW = (allocatedPanels * panel.wattage) / 1000;

    const issues: string[] = [];
    let status: 'ok' | 'warn' | 'fail' = 'ok';

    if (stringVocColdV > selectedInverter.maxDcV) {
      status = 'fail';
      issues.push(
        `Cold Voc (${stringVocColdV.toFixed(1)} V) exceeds max DC input (${selectedInverter.maxDcV} V)!`
      );
    } else if (stringVocColdV > selectedInverter.maxDcV * 0.94) {
      status = 'warn';
      issues.push(`Cold Voc (${stringVocColdV.toFixed(1)} V) is close to max DC limit.`);
    }

    if (stringVmpHotV < selectedInverter.mpptMinV) {
      status = 'fail';
      issues.push(
        `Hot Vmp (${stringVmpHotV.toFixed(1)} V) falls below MPPT min (${selectedInverter.mpptMinV} V).`
      );
    } else if (stringVmpHotV > selectedInverter.mpptMaxV) {
      if ((status as string) !== 'fail') status = 'warn';
      issues.push(
        `Hot Vmp (${stringVmpHotV.toFixed(1)} V) exceeds MPPT upper range (${selectedInverter.mpptMaxV} V).`
      );
    }

    if (totalCurrentIscA > selectedInverter.maxIscA) {
      status = 'fail';
      issues.push(
        `Isc (${totalCurrentIscA.toFixed(1)} A) exceeds MPPT max Isc (${selectedInverter.maxIscA} A).`
      );
    } else if (totalCurrentImpA > selectedInverter.maxMpptCurrentA) {
      if ((status as string) !== 'fail') status = 'warn';
      issues.push(
        `Imp (${totalCurrentImpA.toFixed(1)} A) slightly exceeds rated MPPT current (${selectedInverter.maxMpptCurrentA} A) — minor current clipping possible.`
      );
    }

    if (allocatedPanels % parallelStrings !== 0 && parallelStrings > 1) {
      if ((status as string) !== 'fail') status = 'warn';
      issues.push('Unbalanced parallel strings on this MPPT — prefer equal panel counts.');
    }

    mpptAllocations.push({
      mpptIndex: m + 1,
      panelsInSeries,
      parallelStrings,
      totalPanels: allocatedPanels,
      stringVocColdV,
      stringVmpHotV,
      stringVmpStcV,
      totalCurrentImpA,
      totalCurrentIscA,
      dcPowerKW,
      status,
      issues,
    });
  }

  const mpptOverallStatus: 'ok' | 'warn' | 'fail' = mpptAllocations.some((a) => a.status === 'fail')
    ? 'fail'
    : mpptAllocations.some((a) => a.status === 'warn')
    ? 'warn'
    : 'ok';

  // ---------------------------------------------------------------------------
  // 5. BATTERY STORAGE SIZING (HYBRID / OFF-GRID)
  // ---------------------------------------------------------------------------
  const batteryEnabled = config.systemMode !== 'ongrid';
  const defaultModuleKWh = Math.max(1.2, config.batteryModuleKWh || 5.12);
  const batteryVoltage = config.batteryVoltage || 51.2;
  const dod = clamp(config.batteryDod || 0.9, 0.4, 0.95);
  const battEff = clamp(config.batteryEfficiency || 0.92, 0.75, 0.98);

  // Avg critical load during backup outage (use ~65% of backed-up connected load via diversity)
  const backupAvgDrawKW =
    backupConnectedKW > 0
      ? Math.max(0.4, backupConnectedKW / Math.max(1.15, effectiveDiversityFactor * 0.85))
      : Math.max(0.5, totalConnectedKW * 0.4);

  let batteryModuleCount = 0;
  if (batteryEnabled) {
    const requiredEnergyKWh =
      (backupAvgDrawKW * Math.max(1, config.backupAutonomyHours)) / (dod * battEff);
    batteryModuleCount = config.autoBattery
      ? Math.max(1, Math.ceil(requiredEnergyKWh / defaultModuleKWh))
      : Math.max(1, Math.round(config.manualBatteryModules));
  }

  const batteryTotalKWh = batteryEnabled ? batteryModuleCount * defaultModuleKWh : 0;
  const batteryUsableKWh = batteryTotalKWh * dod;
  const batteryAh = batteryVoltage > 0 ? (batteryTotalKWh * 1000) / batteryVoltage : 0;
  const estimatedBackupHours =
    batteryEnabled && backupAvgDrawKW > 0 ? (batteryUsableKWh * battEff) / backupAvgDrawKW : 0;

  // ---------------------------------------------------------------------------
  // 6. 24-HOUR IRRADIANCE & REAL-TIME POWER DISPATCH SIMULATION
  // ---------------------------------------------------------------------------
  // Build normalized diurnal load shape matching residential vs industrial profile
  const dailyConsumedKWh = actualMonthlyUnitsKWh / billingDays;
  const rawLoadShape = (h: number): number => {
    if (config.segment === 'industrial') {
      // Shift work peak 08:30 - 18:30, low overnight base load
      if (h >= 9 && h <= 18) return 1.55 + 0.25 * Math.sin(((h - 9) / 9) * Math.PI);
      if ((h >= 7 && h < 9) || (h > 18 && h <= 20)) return 0.95;
      return 0.3;
    }
    // Residential: morning peak (7-9), steady afternoon AC (12-16), evening peak (18-23)
    const morning = 0.55 * Math.exp(-Math.pow((h - 8) / 1.8, 2));
    const midday = 0.72 * Math.exp(-Math.pow((h - 14) / 2.8, 2));
    const evening = 1.05 * Math.exp(-Math.pow((h - 20.5) / 2.6, 2));
    return 0.38 + morning + midday + evening;
  };

  // Use 15-min steps (96 points) internally? Hourly (24 points) or 0.5h (48 points) is super crisp
  const stepHours = 0.5;
  const steps = Math.round(24 / stepHours);

  // Normalize irradiance curve so integral over day equals effectiveGHI (kWh/m2/day)
  let rawIrrSum = 0;
  for (let i = 0; i < steps; i++) {
    const h = i * stepHours;
    if (h > loc.sunriseHour && h < loc.sunsetHour) {
      const x = (h - loc.sunriseHour) / (loc.sunsetHour - loc.sunriseHour);
      rawIrrSum += Math.pow(Math.sin(Math.PI * x), 1.35) * stepHours;
    }
  }
  const irrScaleWm2 = rawIrrSum > 0 ? (effectiveGHI * 1000) / rawIrrSum : 0;

  let rawLoadSum = 0;
  for (let i = 0; i < steps; i++) {
    rawLoadSum += rawLoadShape(i * stepHours) * stepHours;
  }
  const loadScale = rawLoadSum > 0 ? dailyConsumedKWh / rawLoadSum : 0;

  const backupShare = totalConnectedKW > 0 ? clamp(backupConnectedKW / totalConnectedKW, 0.2, 1.0) : 0.6;
  const invEff = clamp((selectedInverter.efficiency || 97.6) / 100, 0.9, 0.99);

  // Run 2 cycles so battery SoC stabilizes smoothly across midnight
  let socKWh = batteryEnabled ? batteryTotalKWh * 0.45 : 0;
  const minSocKWh = batteryTotalKWh * (1 - dod);
  const maxChargeKW = batteryEnabled ? Math.min(totalInverterAcKW, batteryTotalKWh * 0.5) : 0;
  const maxDischargeKW = batteryEnabled ? Math.min(totalInverterAcKW, batteryTotalKWh * 0.6) : 0;

  let hourlyProfile: HourlyDataPoint[] = [];
  let sumGenKWh = 0;
  let sumDirectSelfKWh = 0;
  let sumBattShiftedKWh = 0;
  let sumExportKWh = 0;
  let sumImportKWh = 0;

  for (let pass = 0; pass < 2; pass++) {
    hourlyProfile = [];
    sumGenKWh = 0;
    sumDirectSelfKWh = 0;
    sumBattShiftedKWh = 0;
    sumExportKWh = 0;
    sumImportKWh = 0;

    for (let i = 0; i < steps; i++) {
      const h = i * stepHours;
      let irradianceWm2 = 0;
      if (h > loc.sunriseHour && h < loc.sunsetHour) {
        const x = (h - loc.sunriseHour) / (loc.sunsetHour - loc.sunriseHour);
        irradianceWm2 = irrScaleWm2 * Math.pow(Math.sin(Math.PI * x), 1.35);
      }
      // PR already includes DC->AC losses; add back invEff to get DC estimate
      const pvDcKW = actualPvKWp * (irradianceWm2 / 1000) * (pr / invEff);
      const pvAcRawKW = pvDcKW * invEff;
      const pvAcKW = Math.min(pvAcRawKW, totalInverterAcKW);
      const clippedKW = Math.max(0, pvAcRawKW - totalInverterAcKW);

      const totalLoadKW = rawLoadShape(h) * loadScale;
      const backupLoadKW = totalLoadKW * backupShare;
      const nonBackupLoadKW = totalLoadKW - backupLoadKW;

      const directSelfKW = Math.min(pvAcKW, totalLoadKW);
      let surplusKW = Math.max(0, pvAcKW - totalLoadKW);
      let deficitKW = Math.max(0, totalLoadKW - pvAcKW);

      let batteryPowerKW = 0; // + charge, - discharge
      let gridPowerKW = 0; // + import, - export
      let battServedLoadKW = 0;

      if (batteryEnabled) {
        if (surplusKW > 0 && socKWh < batteryTotalKWh) {
          const roomKW = (batteryTotalKWh - socKWh) / (stepHours * Math.sqrt(battEff));
          const chgKW = Math.min(surplusKW, maxChargeKW, Math.max(0, roomKW));
          batteryPowerKW = chgKW;
          socKWh = Math.min(batteryTotalKWh, socKWh + chgKW * stepHours * Math.sqrt(battEff));
          surplusKW -= chgKW;
        } else if (deficitKW > 0 && socKWh > minSocKWh) {
          const availKW = ((socKWh - minSocKWh) * Math.sqrt(battEff)) / stepHours;
          const disKW = Math.min(deficitKW, maxDischargeKW, Math.max(0, availKW));
          batteryPowerKW = -disKW;
          battServedLoadKW = disKW;
          socKWh = Math.max(minSocKWh, socKWh - (disKW * stepHours) / Math.sqrt(battEff));
          deficitKW -= disKW;
        }
      }

      if (config.systemMode === 'offgrid') {
        gridPowerKW = 0; // No grid tie in off-grid
      } else {
        if (surplusKW > 0) gridPowerKW = -surplusKW;
        else if (deficitKW > 0) gridPowerKW = deficitKW;
      }

      if (pass === 1) {
        sumGenKWh += pvAcKW * stepHours;
        sumDirectSelfKWh += directSelfKW * stepHours;
        sumBattShiftedKWh += battServedLoadKW * stepHours;
        if (gridPowerKW < 0) sumExportKWh += Math.abs(gridPowerKW) * stepHours;
        if (gridPowerKW > 0) sumImportKWh += gridPowerKW * stepHours;

        // Push every full hour (24 crisp points) plus half-hour sim lookup
        if (Math.abs(h % 1) < 0.01) {
          hourlyProfile.push({
            hour: h,
            label: formatHour(h),
            irradianceWm2: Math.round(irradianceWm2),
            pvDcKW: Number(pvDcKW.toFixed(2)),
            pvAcKW: Number(pvAcKW.toFixed(2)),
            totalLoadKW: Number(totalLoadKW.toFixed(2)),
            backupLoadKW: Number(backupLoadKW.toFixed(2)),
            nonBackupLoadKW: Number(nonBackupLoadKW.toFixed(2)),
            batteryPowerKW: Number(batteryPowerKW.toFixed(2)),
            batterySocPct:
              batteryTotalKWh > 0 ? Math.round((socKWh / batteryTotalKWh) * 100) : 0,
            gridPowerKW: Number(gridPowerKW.toFixed(2)),
            selfConsumedKW: Number((directSelfKW + battServedLoadKW).toFixed(2)),
            clippedKW: Number(clippedKW.toFixed(2)),
          });
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 7. MONTHLY NET METERING & BILL REDUCTION
  // ---------------------------------------------------------------------------
  const dailyGenerationKWh = sumGenKWh;
  const monthlyGenerationKWh = dailyGenerationKWh * billingDays;
  const annualGenerationKWh = dailyGenerationKWh * 365;

  const directSelfConsumptionKWh = sumDirectSelfKWh * billingDays;
  const batteryShiftedKWh = sumBattShiftedKWh * billingDays;
  const gridExportKWh = config.systemMode === 'offgrid' ? 0 : sumExportKWh * billingDays;
  const gridImportKWh = config.systemMode === 'offgrid' ? 0 : sumImportKWh * billingDays;

  const totalSelfConsumedKWh = directSelfConsumptionKWh + batteryShiftedKWh;
  const selfConsumptionPct =
    monthlyGenerationKWh > 0 ? clamp((totalSelfConsumedKWh / monthlyGenerationKWh) * 100, 0, 100) : 0;
  const gridIndependencePct =
    actualMonthlyUnitsKWh > 0
      ? clamp((totalSelfConsumedKWh / actualMonthlyUnitsKWh) * 100, 0, 100)
      : 0;

  let netBilledUnitsKWh = 0;
  let energyBillAfter = 0;
  let annualSurplusKWh = 0;
  let annualExportCredit = 0;

  if (config.systemMode === 'offgrid') {
    netBilledUnitsKWh = 0;
    energyBillAfter = 0;
  } else if (config.meteringType === 'net') {
    netBilledUnitsKWh = Math.max(0, gridImportKWh - gridExportKWh);
    const monthlySurplus = Math.max(0, gridExportKWh - gridImportKWh);
    annualSurplusKWh = monthlySurplus * 12;
    annualExportCredit = annualSurplusKWh * config.exportRate;
    energyBillAfter = netBilledUnitsKWh * config.tariffRate;
  } else {
    // Gross metering: buy all import at retail tariff, sell all solar at feed-in rate
    netBilledUnitsKWh = actualMonthlyUnitsKWh;
    energyBillAfter = Math.max(
      0,
      actualMonthlyUnitsKWh * config.tariffRate - monthlyGenerationKWh * config.exportRate
    );
    annualExportCredit = annualGenerationKWh * config.exportRate;
  }

  const newMonthlyBill =
    config.systemMode === 'offgrid' ? 0 : energyBillAfter + config.fixedCharge;
  const newBillPercentOfOriginal =
    energyBillBefore > 0 ? (energyBillAfter / energyBillBefore) * 100 : 0;
  const monthlySavings = Math.max(0, originalMonthlyBill - newMonthlyBill);
  const annualSavings = monthlySavings * 12 + annualExportCredit;

  // ---------------------------------------------------------------------------
  // 8. ROOF / GROUND AREA REQUIREMENT & SHADOW-FREE ROW PITCH
  // ---------------------------------------------------------------------------
  const panelAreaSqM = (panel.lengthMm / 1000) * (panel.widthMm / 1000);
  const moduleFootprintSqM = panelAreaSqM * panelCount;
  const moduleFootprintSqFt = moduleFootprintSqM * 10.7639;

  const tiltRad = (clamp(config.tiltAngleDeg, 0, 50) * Math.PI) / 180;
  // Minimum solar altitude at winter solstice (~9:00 AM / 3:00 PM conservative shadow rule)
  const sunElevDeg = clamp(90 - Math.abs(loc.latitude) - 23.44, 18, 60);
  const sunElevRad = (sunElevDeg * Math.PI) / 180;
  const panelH = panel.lengthMm / 1000;
  const rowPitchM =
    config.roofType === 'metal_shed'
      ? panelH + 0.15
      : panelH * (Math.cos(tiltRad) + Math.sin(tiltRad) / Math.tan(sunElevRad));

  const roofMeta = ROOF_TYPE_META[config.roofType] ?? ROOF_TYPE_META.rcc_elevated;
  const grossAreaSqM = Math.max(
    moduleFootprintSqM * roofMeta.areaMultiplier,
    actualPvKWp * (config.roofType === 'metal_shed' ? 7.4 : config.roofType === 'ground_mount' ? 11.0 : 9.3)
  );
  const grossAreaSqFt = grossAreaSqM * 10.7639;

  const suggestedCols = Math.max(1, Math.min(panelCount, Math.ceil(Math.sqrt(panelCount * 1.45))));
  const suggestedRows = Math.ceil(panelCount / suggestedCols);

  // ---------------------------------------------------------------------------
  // 9. NET METERING & DISCOM COMPLIANCE CHECKLIST
  // ---------------------------------------------------------------------------
  const maxPermissibleByLoad = config.sanctionedLoadKW * discom.maxPvToSanctionedRatio;
  const maxPermissiblePvKW = discom.maxNetMeterKW
    ? Math.min(maxPermissibleByLoad, discom.maxNetMeterKW)
    : maxPermissibleByLoad;
  const complianceChecks: { label: string; detail: string; status: 'pass' | 'warn' | 'fail' }[] = [];

  if (config.systemMode === 'offgrid') {
    complianceChecks.push({
      label: 'Off-Grid Standalone Architecture',
      detail: 'No DISCOM net metering application or export relay required.',
      status: 'pass',
    });
  } else {
    complianceChecks.push({
      label: `Sanctioned Load & Net-Meter Cap (${discom.id})`,
      detail: `PV ${actualPvKWp.toFixed(2)} kWp vs max ${maxPermissiblePvKW.toFixed(1)} kWp (${Math.round(
        discom.maxPvToSanctionedRatio * 100
      )}% of ${config.sanctionedLoadKW} kW sanctioned load${
        discom.maxNetMeterKW ? `, cap ${discom.maxNetMeterKW} kW` : ''
      }). ${actualPvKWp <= 10 && (discom.id === 'WBSEDCL' || discom.id === 'CESC') ? 'Eligible for WBERC 2025 fast-track auto-approval (≤10 kW).' : ''}`,
      status:
        actualPvKWp <= maxPermissiblePvKW
          ? 'pass'
          : actualPvKWp <= maxPermissiblePvKW * 1.15
          ? 'warn'
          : 'fail',
    });

    complianceChecks.push({
      label: 'Phase Supply Compatibility',
      detail:
        totalInverterAcKW >= discom.minThreePhaseKW && selectedInverter.phase === '1-Phase'
          ? `PCS is ${totalInverterAcKW} kW 1-Phase; ${discom.id} typically mandates 3-Phase above ${discom.minThreePhaseKW} kW.`
          : `${selectedInverter.phase} (${selectedInverter.gridVoltage} V) aligns with ${totalInverterAcKW} kW AC rating.`,
      status:
        totalInverterAcKW >= discom.minThreePhaseKW && selectedInverter.phase === '1-Phase'
          ? 'warn'
          : 'pass',
    });

    complianceChecks.push({
      label: 'Bidirectional Net & Gen. Meter',
      detail: discom.requiresGenMeter
        ? `Required: 1× Bidirectional Net Meter + 1× Solar Generation Meter (BIS/DLMS compliant).`
        : `Required: 1× Bidirectional Net Meter.`,
      status: 'pass',
    });

    complianceChecks.push({
      label: 'CEIG / Electrical Inspector Approval',
      detail:
        actualPvKWp > discom.requiresCeigAboveKW
          ? `Required (> ${discom.requiresCeigAboveKW} kWp): submit SLD, earthing test & PCS anti-islanding certificate.`
          : `Not mandatory below ${discom.requiresCeigAboveKW} kWp (DISCOM technical feasibility applies).`,
      status: actualPvKWp > discom.requiresCeigAboveKW ? 'warn' : 'pass',
    });
  }

  complianceChecks.push({
    label: 'DC/AC Inverter Sizing Ratio',
    detail: `Ratio is ${dcAcRatio.toFixed(2)} (${actualPvKWp.toFixed(2)} kWp DC / ${totalInverterAcKW.toFixed(
      1
    )} kW AC). Optimal band: 1.00–1.30.`,
    status: dcAcRatio <= 1.3 ? 'pass' : dcAcRatio <= 1.5 ? 'warn' : 'fail',
  });

  complianceChecks.push({
    label: 'MPPT String Voltage & Current',
    detail:
      mpptOverallStatus === 'ok'
        ? `All strings inside safe Voc (${selectedInverter.maxDcV} V) & MPPT (${selectedInverter.mpptMinV}–${selectedInverter.mpptMaxV} V) limits.`
        : mpptOverallStatus === 'warn'
        ? 'Strings work with minor warnings — check MPPT tab for optimization.'
        : 'String limit violated! Adjust panel count or inverter model in MPPT tab.',
    status: mpptOverallStatus === 'ok' ? 'pass' : mpptOverallStatus === 'warn' ? 'warn' : 'fail',
  });

  // ---------------------------------------------------------------------------
  // 10. SUBSIDY & ENVIRONMENTAL IMPACT (East / NE Special Category aware)
  // ---------------------------------------------------------------------------
  const isSpecialCategoryState = Boolean(loc.specialCategorySubsidy);
  let subsidyAmount = 0;
  let subsidyTierLabel = 'No subsidy applied';

  if (config.applySubsidy && config.segment === 'residential' && config.systemMode !== 'offgrid') {
    if (config.subsidyMode === 'pm_surya_ghar') {
      // PM Surya Ghar (India):
      // Standard states (WB, Odisha, Bihar, Jharkhand, etc.): ₹30,000/kW (up to 2 kW), ₹18,000 (3rd kW), cap ₹78,000
      // NE Special Category States (+Sikkim): +10% -> ₹33,000/kW (up to 2 kW), ₹19,800 (3rd kW), cap ₹85,800
      const r12 = isSpecialCategoryState ? 33000 : 30000;
      const r3 = isSpecialCategoryState ? 19800 : 18000;
      const cap = isSpecialCategoryState ? 85800 : 78000;
      if (actualPvKWp <= 2) subsidyAmount = Math.round(actualPvKWp * r12);
      else if (actualPvKWp < 3) subsidyAmount = Math.round(2 * r12 + (actualPvKWp - 2) * r3);
      else subsidyAmount = cap;
      subsidyTierLabel = isSpecialCategoryState
        ? `PM Surya Ghar NE Special (max ₹85,800)`
        : `PM Surya Ghar Standard (max ₹78,000)`;
    } else {
      subsidyAmount = Math.max(0, config.customSubsidyAmount);
      subsidyTierLabel = 'Custom subsidy';
    }
  }

  // India CEA average grid emission factor ~0.82 kg CO2/kWh
  const co2OffsetTonsPerYr = (annualGenerationKWh * 0.82) / 1000;
  const treesEquivalent = Math.round((co2OffsetTonsPerYr * 1000) / 21.77);

  return {
    totalConnectedKW,
    totalConnectedKVA,
    backupConnectedKW,
    nonBackupConnectedKW,
    coincidentPeakDemandKW,
    calculatedDiversityFactor,
    effectiveDiversityFactor,
    loadFactorPct,
    avgLoadKW,
    estimatedMonthlyFromLoadsKWh,
    actualMonthlyUnitsKWh,
    effectiveGHI,
    peakSunHours,
    daylightDurationHrs,
    effectiveSunWindowLabel,
    weatherFactor,
    originalMonthlyBill,
    targetRemainingBill,
    targetRemainingUnitsKWh,
    requiredOffsetUnitsKWh,
    dailySolarTargetKWh,
    requiredPvKWp,
    fullOffsetPvKWp,
    panelCount,
    actualPvKWp,
    selectedInverter,
    selectedPanel: panel,
    inverterCount,
    totalInverterAcKW,
    dcAcRatio,
    vocColdV,
    vmpHotV,
    tCellHotC,
    minPanelsPerString,
    optMaxPanelsPerString,
    absMaxPanelsPerString,
    mpptAllocations,
    mpptOverallStatus,
    batteryEnabled,
    batteryModuleCount,
    batteryTotalKWh,
    batteryUsableKWh,
    batteryAh,
    estimatedBackupHours,
    monthlyGenerationKWh,
    dailyGenerationKWh,
    annualGenerationKWh,
    directSelfConsumptionKWh,
    batteryShiftedKWh,
    gridExportKWh,
    gridImportKWh,
    netBilledUnitsKWh,
    selfConsumptionPct,
    gridIndependencePct,
    energyBillBefore,
    energyBillAfter,
    newMonthlyBill,
    newBillPercentOfOriginal,
    monthlySavings,
    annualSavings,
    annualExportCredit,
    annualSurplusKWh,
    moduleFootprintSqM,
    moduleFootprintSqFt,
    grossAreaSqM,
    grossAreaSqFt,
    rowPitchM,
    suggestedRows,
    suggestedCols,
    complianceChecks,
    hourlyProfile,
    subsidyAmount,
    isSpecialCategoryState,
    subsidyTierLabel,
    co2OffsetTonsPerYr,
    treesEquivalent,
  };
}

/** Smoothly interpolate an hourly profile snapshot at any fractional hour (0 - 23.75) */
export function getSnapshotAtHour(
  hourlyProfile: HourlyDataPoint[],
  simHour: number
): HourlyDataPoint {
  if (!hourlyProfile.length) {
    return {
      hour: simHour,
      label: formatHour(simHour),
      irradianceWm2: 0,
      pvDcKW: 0,
      pvAcKW: 0,
      totalLoadKW: 0,
      backupLoadKW: 0,
      nonBackupLoadKW: 0,
      batteryPowerKW: 0,
      batterySocPct: 0,
      gridPowerKW: 0,
      selfConsumedKW: 0,
      clippedKW: 0,
    };
  }
  const h = ((simHour % 24) + 24) % 24;
  const i0 = Math.floor(h) % 24;
  const i1 = (i0 + 1) % 24;
  const t = h - Math.floor(h);
  const a = hourlyProfile[i0];
  const b = hourlyProfile[i1];
  const lerp = (x: number, y: number) => x + (y - x) * t;
  return {
    hour: h,
    label: formatHour(h),
    irradianceWm2: Math.round(lerp(a.irradianceWm2, b.irradianceWm2)),
    pvDcKW: Number(lerp(a.pvDcKW, b.pvDcKW).toFixed(2)),
    pvAcKW: Number(lerp(a.pvAcKW, b.pvAcKW).toFixed(2)),
    totalLoadKW: Number(lerp(a.totalLoadKW, b.totalLoadKW).toFixed(2)),
    backupLoadKW: Number(lerp(a.backupLoadKW, b.backupLoadKW).toFixed(2)),
    nonBackupLoadKW: Number(lerp(a.nonBackupLoadKW, b.nonBackupLoadKW).toFixed(2)),
    batteryPowerKW: Number(lerp(a.batteryPowerKW, b.batteryPowerKW).toFixed(2)),
    batterySocPct: Math.round(lerp(a.batterySocPct, b.batterySocPct)),
    gridPowerKW: Number(lerp(a.gridPowerKW, b.gridPowerKW).toFixed(2)),
    selfConsumedKW: Number(lerp(a.selfConsumedKW, b.selfConsumedKW).toFixed(2)),
    clippedKW: Number(lerp(a.clippedKW, b.clippedKW).toFixed(2)),
  };
}
