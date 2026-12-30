export type SystemMode = 'hybrid' | 'ongrid' | 'offgrid';
export type UserSegment = 'residential' | 'industrial';
export type RegionGroup = 'West Bengal' | 'Eastern India' | 'North East India' | 'Other India';
export type LoadCategory =
  | 'Cooling / HVAC'
  | 'Lighting'
  | 'Refrigeration'
  | 'Motors / Machinery'
  | 'IT / Electronics'
  | 'Pumps / Heating'
  | 'Ventilation'
  | 'Other';

export type WeatherCondition = 'clear' | 'typical' | 'monsoon' | 'winter';
export type RoofType = 'rcc_elevated' | 'rcc_low_tilt' | 'metal_shed' | 'ground_mount' | 'carport';
export type MeteringType = 'net' | 'gross';
export type BatteryChemistry = 'LFP' | 'Lead-Acid';

export interface LoadItem {
  id: string;
  name: string;
  category: LoadCategory;
  qty: number;
  /** Total installed kW for all units of this item combined */
  installedKW: number;
  dailyHours: number;
  /** Coincident demand / usage factor (0.1 - 1.0) */
  demandFactor: number;
  powerFactor: number;
  /** True = connected to Backup DB (protected feeder); False = Main DB only */
  backedUp: boolean;
}

export interface LocationPreset {
  id: string;
  name: string;
  region: RegionGroup;
  state: string;
  discom: string;
  specialCategorySubsidy?: boolean; // 10% higher PM Surya Ghar (up to ₹85,800) for NE states + Sikkim
  latitude: number;
  /** Annual average GHI in kWh/m2/day (same numerically as Peak Sun Hours) */
  ghi: number;
  minTempC: number;
  maxTempC: number;
  sunriseHour: number;
  sunsetHour: number;
  defaultTariff: number;
  defaultFixedCharge: number;
  exportRate: number;
  sanctionedLimitRatio: number; // max PV kWp / sanctioned load kW
}

export interface PanelPreset {
  id: string;
  name: string;
  technology: string;
  wattage: number; // Wp
  voc: number; // V
  vmp: number; // V
  isc: number; // A
  imp: number; // A
  tempCoeffVoc: number; // %/C (negative)
  tempCoeffVmp: number; // %/C (negative)
  noct: number; // C
  lengthMm: number;
  widthMm: number;
  efficiency: number; // %
  warrantyYears: number;
  unitPrice: number; // INR
}

export interface InverterPreset {
  id: string;
  name: string;
  type: SystemMode;
  acKW: number;
  maxDcKW: number;
  phase: '1-Phase' | '3-Phase';
  gridVoltage: number; // 230 or 415
  mpptCount: number;
  mpptMinV: number;
  mpptMaxV: number;
  maxDcV: number;
  maxMpptCurrentA: number;
  maxIscA: number;
  efficiency: number; // %
  batteryVoltage: number; // 48 / 51.2 / 0
  unitPrice: number; // INR
}

export interface DiscomPreset {
  id: string;
  name: string;
  region: RegionGroup;
  state: string;
  meteringType: MeteringType;
  maxPvToSanctionedRatio: number;
  maxNetMeterKW?: number; // e.g., 500 kW for WBERC (WBSEDCL/CESC)
  minThreePhaseKW: number;
  bankingPeriod: 'Annual' | 'Monthly' | 'Semi-Annual';
  exportCreditRate: number; // INR/kWh
  requiresGenMeter: boolean;
  requiresCeigAboveKW: number;
  regulationNote?: string;
}

export interface BomItem {
  id: string;
  category: string;
  description: string;
  spec: string;
  qty: number;
  unit: string;
  unitPrice: number;
  gstPercent: number;
  isCustom?: boolean;
}

export interface ClientInfo {
  quoteRef: string;
  date: string;
  validDays: number;
  clientName: string;
  companyOrHome: string;
  phone: string;
  email: string;
  siteAddress: string;
  preparedBy: string;
  vendorName: string;
  notes: string;
}

export interface BusinessProfile {
  companyName: string;
  tagline: string;
  logoDataUrl: string | null;
  gstin: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  defaultEngineer: string;
  quotePrefix: string;
}

export interface ComponentRates {
  /** Keyed by panel preset id -> price per panel */
  panelPrices: Record<string, number>;
  /** Keyed by inverter preset id -> price per unit */
  inverterPrices: Record<string, number>;
  lfpPerKWh: number;
  leadAcidPerKWh: number;
  /** Keyed by roof type -> structure cost per kWp */
  structCostPerKW: Record<string, number>;
  installCostPerKW: number;
  netMeter1Ph: number;
  netMeter3Ph: number;
  emsKit: number;
}

export interface SystemConfig {
  segment: UserSegment;
  systemMode: SystemMode;
  currency: '₹' | '$' | '€';
  // Billing & target
  lastMonthUnits: number; // kWh
  billingDays: number;
  tariffRate: number; // per kWh
  fixedCharge: number; // monthly fixed charge
  targetBillPercent: number; // default 30 -> reduce bill TO 30% of original
  sanctionedLoadKW: number;
  // Diversity override
  useManualDiversity: boolean;
  manualDiversityFactor: number;
  // Location & sun
  locationId: string;
  customGhi: number;
  customMinTemp: number;
  customMaxTemp: number;
  customLatitude: number;
  customSunrise: number;
  customSunset: number;
  weatherCondition: WeatherCondition;
  performanceRatio: number; // 0.65 - 0.88
  // Equipment
  panelPresetId: string;
  autoPanelCount: boolean;
  manualPanelCount: number;
  inverterPresetId: string;
  autoInverter: boolean;
  inverterQty: number;
  // Battery
  batteryChemistry: BatteryChemistry;
  batteryModuleKWh: number;
  batteryVoltage: number;
  autoBattery: boolean;
  manualBatteryModules: number;
  backupAutonomyHours: number;
  batteryDod: number; // 0.5 - 0.92
  batteryEfficiency: number; // 0.78 - 0.95
  // Net metering
  discomId: string;
  meteringType: MeteringType;
  exportRate: number;
  // Area & mounting
  roofType: RoofType;
  tiltAngleDeg: number;
  azimuthDeg: number;
  // Commercial / Financials
  applySubsidy: boolean;
  subsidyMode: 'pm_surya_ghar' | 'custom';
  customSubsidyAmount: number;
  tariffEscalationPct: number; // %/yr
  maintenancePctPerYr: number; // % of capex/yr
  // Real-time simulation
  simHour: number; // 0 - 23.75
}

export interface HourlyDataPoint {
  hour: number;
  label: string;
  irradianceWm2: number;
  pvDcKW: number;
  pvAcKW: number;
  totalLoadKW: number;
  backupLoadKW: number;
  nonBackupLoadKW: number;
  batteryPowerKW: number; // + charging, - discharging
  batterySocPct: number;
  gridPowerKW: number; // + importing, - exporting
  selfConsumedKW: number;
  clippedKW: number;
}

export interface MpptStringAllocation {
  mpptIndex: number;
  panelsInSeries: number;
  parallelStrings: number;
  totalPanels: number;
  stringVocColdV: number;
  stringVmpHotV: number;
  stringVmpStcV: number;
  totalCurrentImpA: number;
  totalCurrentIscA: number;
  dcPowerKW: number;
  status: 'ok' | 'warn' | 'fail';
  issues: string[];
}

export interface SolarCalculationResult {
  // Load & diversity
  totalConnectedKW: number;
  totalConnectedKVA: number;
  backupConnectedKW: number;
  nonBackupConnectedKW: number;
  coincidentPeakDemandKW: number;
  calculatedDiversityFactor: number;
  effectiveDiversityFactor: number;
  loadFactorPct: number;
  avgLoadKW: number;
  estimatedMonthlyFromLoadsKWh: number;
  actualMonthlyUnitsKWh: number;
  // Irradiance & sun window
  effectiveGHI: number;
  peakSunHours: number;
  daylightDurationHrs: number;
  effectiveSunWindowLabel: string;
  weatherFactor: number;
  // Sizing
  originalMonthlyBill: number;
  targetRemainingBill: number;
  targetRemainingUnitsKWh: number;
  requiredOffsetUnitsKWh: number;
  dailySolarTargetKWh: number;
  requiredPvKWp: number;
  fullOffsetPvKWp: number;
  panelCount: number;
  actualPvKWp: number;
  // Inverter & MPPT
  selectedInverter: InverterPreset;
  selectedPanel: PanelPreset;
  inverterCount: number;
  totalInverterAcKW: number;
  dcAcRatio: number;
  vocColdV: number;
  vmpHotV: number;
  tCellHotC: number;
  minPanelsPerString: number;
  optMaxPanelsPerString: number;
  absMaxPanelsPerString: number;
  mpptAllocations: MpptStringAllocation[];
  mpptOverallStatus: 'ok' | 'warn' | 'fail';
  // Battery
  batteryEnabled: boolean;
  batteryModuleCount: number;
  batteryTotalKWh: number;
  batteryUsableKWh: number;
  batteryAh: number;
  estimatedBackupHours: number;
  // Energy & Net Metering
  monthlyGenerationKWh: number;
  dailyGenerationKWh: number;
  annualGenerationKWh: number;
  directSelfConsumptionKWh: number;
  batteryShiftedKWh: number;
  gridExportKWh: number;
  gridImportKWh: number;
  netBilledUnitsKWh: number;
  selfConsumptionPct: number;
  gridIndependencePct: number;
  energyBillBefore: number;
  energyBillAfter: number;
  newMonthlyBill: number;
  newBillPercentOfOriginal: number;
  monthlySavings: number;
  annualSavings: number;
  annualExportCredit: number;
  annualSurplusKWh: number;
  // Area & Mounting
  moduleFootprintSqM: number;
  moduleFootprintSqFt: number;
  grossAreaSqM: number;
  grossAreaSqFt: number;
  rowPitchM: number;
  suggestedRows: number;
  suggestedCols: number;
  // Compliance checks
  complianceChecks: { label: string; detail: string; status: 'pass' | 'warn' | 'fail' }[];
  // Hourly simulation
  hourlyProfile: HourlyDataPoint[];
  // Financials
  subsidyAmount: number;
  isSpecialCategoryState: boolean;
  subsidyTierLabel: string;
  co2OffsetTonsPerYr: number;
  treesEquivalent: number;
}
