import React, { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, Sun, Moon, Sunrise, Sunset } from 'lucide-react';
import { LoadItem, SolarCalculationResult, SystemConfig } from '../types/solar';
import { getSnapshotAtHour } from '../engine/solarEngine';

interface BlockDiagramProps {
  calc: SolarCalculationResult;
  loads: LoadItem[];
  config: SystemConfig;
  onSimHourChange: (hour: number) => void;
  compact?: boolean;
}

function summarizeLoadLines(items: LoadItem[], maxLines = 3): string[] {
  if (!items.length) return ['No loads assigned'];
  const names = items.map((i) => i.name);
  if (names.length <= maxLines) return names;
  const lines: string[] = [];
  let current = '';
  for (const name of names) {
    const short = name.replace(/\s*\([^)]*\)/g, '').trim();
    if (!current) current = short;
    else if ((current + ', ' + short).length <= 24) current += ', ' + short;
    else {
      lines.push(current);
      current = short;
    }
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines - 1);
    kept.push(`+${items.length - kept.join(', ').split(', ').length} more items`);
    return kept;
  }
  return lines;
}

export const BlockDiagram: React.FC<BlockDiagramProps> = ({
  calc,
  loads,
  config,
  onSimHourChange,
  compact = false,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      onSimHourChange(Number(((config.simHour + 0.25) % 24).toFixed(2)));
    }, 300);
    return () => window.clearInterval(id);
  }, [playing, config.simHour, onSimHourChange]);

  const snap = getSnapshotAtHour(calc.hourlyProfile, config.simHour);
  const backedUpLoads = loads.filter((l) => l.backedUp);
  const nonBackupLoads = loads.filter((l) => !l.backedUp);

  const backedUpLines = summarizeLoadLines(backedUpLoads, 3);
  const nonBackupLines = summarizeLoadLines(nonBackupLoads, 2);

  const isHybrid = config.systemMode === 'hybrid';
  const isOnGrid = config.systemMode === 'ongrid';
  const isOffGrid = config.systemMode === 'offgrid';

  const pvActive = snap.pvDcKW > 0.05;
  const battCharging = calc.batteryEnabled && snap.batteryPowerKW > 0.05;
  const battDischarging = calc.batteryEnabled && snap.batteryPowerKW < -0.05;
  const gridExporting = !isOffGrid && snap.gridPowerKW < -0.05;
  const gridImporting = !isOffGrid && snap.gridPowerKW > 0.05;

  const isDaylight = snap.irradianceWm2 > 30;
  const pcsLabel =
    config.systemMode === 'hybrid'
      ? 'Hybrid PCS'
      : config.systemMode === 'ongrid'
      ? 'On-Grid Inverter'
      : 'Off-Grid Inverter';
  const gridVoltageLabel =
    calc.selectedInverter.phase === '3-Phase'
      ? `LT supply, ${calc.selectedInverter.gridVoltage} V 3-Ph`
      : `LT supply, ${calc.selectedInverter.gridVoltage} V 1-Ph`;

  const dcFuseA = Math.max(15, Math.ceil((calc.selectedPanel.isc * 1.56) / 5) * 5);
  const battBreakerA = Math.max(
    100,
    Math.ceil((calc.totalInverterAcKW * 1000) / Math.max(12, config.batteryVoltage) / 25) * 25
  );

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const raw = serializer.serializeToString(svgRef.current);
    const blob = new Blob([raw], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Hybrid_Solar_Block_Diagram_${calc.actualPvKWp.toFixed(2)}kWp.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden print-break-inside-avoid print-shadow-none">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5 border-b border-slate-100 bg-slate-50/70">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${
              isDaylight ? 'bg-amber-100 text-amber-700' : 'bg-indigo-100 text-indigo-700'
            }`}
          >
            {isDaylight ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </span>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 leading-tight">
              Real-Time {pcsLabel} Block Diagram
            </h3>
            <p className="text-xs text-slate-500">
              Live power-flow simulation at <span className="font-semibold text-slate-700">{snap.label}</span>
              {' · '}Irradiance:{' '}
              <span className="font-semibold text-amber-700">{snap.irradianceWm2} W/m²</span>
              {' · '}PV Output:{' '}
              <span className="font-semibold text-brand-700">{snap.pvAcKW.toFixed(2)} kW</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
              gridExporting
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : battDischarging
                ? 'bg-pcs-50 text-pcs-700 border-pcs-200'
                : gridImporting
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
            {gridExporting
              ? `Exporting ${Math.abs(snap.gridPowerKW).toFixed(2)} kW`
              : battDischarging
              ? `Battery Supply ${Math.abs(snap.batteryPowerKW).toFixed(2)} kW`
              : gridImporting
              ? `Grid Import ${snap.gridPowerKW.toFixed(2)} kW`
              : isOffGrid
              ? 'Islanded Off-Grid'
              : 'Balanced Zero Export'}
          </span>

          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition"
            title="Download block diagram as SVG"
          >
            <Download className="h-3.5 w-3.5" />
            SVG
          </button>
        </div>
      </div>

      {/* Main SVG Architecture Diagram */}
      <div className="w-full overflow-x-auto bg-white p-2 sm:p-4">
        <svg
          ref={svgRef}
          viewBox="0 0 980 650"
          className={`w-full ${compact ? 'max-h-[430px]' : 'max-h-[620px]'} h-auto min-w-[680px] mx-auto block`}
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Dynamic Hybrid Solar PV System Architecture Block Diagram"
        >
          <defs>
            <marker id="arr-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="#64748b" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </marker>
            <marker id="arr-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="#186a52" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </marker>
            <marker id="arr-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </marker>
            <marker id="arr-purple" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="#5b42b8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </marker>
          </defs>

          {/* Subtle clean background grid */}
          <rect x="0" y="0" width="980" height="650" rx="12" fill="#fcfdfe" />

          {/* Status strip at top-left inside SVG for downloaded SVGs */}
          <g>
            <rect x="28" y="16" width="380" height="26" rx="13" fill="#f1f5f9" stroke="#e2e8f0" />
            <circle cx="44" cy="29" r="5" fill={isDaylight ? '#f59e0b' : '#6366f1'} />
            <text x="56" y="33" fontSize="11.5" fontWeight="600" fill="#334155">
              {snap.label}  ·  {snap.irradianceWm2} W/m²  ·  {config.systemMode.toUpperCase()}  ·  DF {calc.effectiveDiversityFactor.toFixed(2)}
            </text>
          </g>

          {/* ================= POWER FLOW CONNECTORS (UNDER BOXES) ================= */}

          {/* 1. Solar PV Array -> DC Protection */}
          <line x1="130" y1="126" x2="130" y2="168" stroke={pvActive ? '#186a52' : '#94a3b8'} strokeWidth="2.2" markerEnd={pvActive ? 'url(#arr-green)' : 'url(#arr-muted)'} />
          {pvActive && (
            <line x1="130" y1="126" x2="130" y2="168" stroke="#34d399" strokeWidth="2.5" className="power-flow-fwd" />
          )}

          {/* 2. DC Protection -> Hybrid PCS (PV DC in) */}
          <line x1="232" y1="205" x2="282" y2="205" stroke={pvActive ? '#186a52' : '#94a3b8'} strokeWidth="2.2" markerEnd={pvActive ? 'url(#arr-green)' : 'url(#arr-muted)'} />
          {pvActive && (
            <line x1="232" y1="205" x2="282" y2="205" stroke="#34d399" strokeWidth="2.5" className="power-flow-fwd" />
          )}

          {/* 3. Battery <-> Battery Breaker <-> Hybrid PCS */}
          <g opacity={calc.batteryEnabled ? 1 : 0.28}>
            <line
              x1="130"
              y1="382"
              x2="130"
              y2="424"
              stroke={battCharging || battDischarging ? '#186a52' : '#94a3b8'}
              strokeWidth="2.2"
              markerStart={battCharging ? 'url(#arr-green)' : 'url(#arr-muted)'}
              markerEnd={battDischarging ? 'url(#arr-green)' : 'url(#arr-muted)'}
            />
            {(battCharging || battDischarging) && (
              <line
                x1="130"
                y1="382"
                x2="130"
                y2="424"
                stroke={battCharging ? '#34d399' : '#6ee7b7'}
                strokeWidth="2.6"
                className={battCharging ? 'power-flow-fwd' : 'power-flow-rev'}
              />
            )}

            <line
              x1="232"
              y1="352"
              x2="282"
              y2="352"
              stroke={battCharging || battDischarging ? '#186a52' : '#94a3b8'}
              strokeWidth="2.2"
              markerStart={battCharging ? 'url(#arr-green)' : 'url(#arr-muted)'}
              markerEnd={battDischarging ? 'url(#arr-green)' : 'url(#arr-muted)'}
            />
            {(battCharging || battDischarging) && (
              <line
                x1="232"
                y1="352"
                x2="282"
                y2="352"
                stroke={battCharging ? '#34d399' : '#6ee7b7'}
                strokeWidth="2.6"
                className={battCharging ? 'power-flow-rev' : 'power-flow-fwd'}
              />
            )}
          </g>

          {/* 4. Grid <-> Net Meter <-> Main DB <-> Gen. Meter <-> Hybrid PCS */}
          <g opacity={isOffGrid ? 0.25 : 1}>
            {/* Grid -> Net Meter */}
            <line
              x1="828"
              y1="86"
              x2="828"
              y2="112"
              stroke={gridExporting ? '#186a52' : gridImporting ? '#b45309' : '#94a3b8'}
              strokeWidth="2.2"
              markerStart={gridExporting ? 'url(#arr-green)' : 'url(#arr-muted)'}
              markerEnd={gridImporting ? 'url(#arr-amber)' : 'url(#arr-muted)'}
            />
            {(gridExporting || gridImporting) && (
              <line
                x1="828"
                y1="86"
                x2="828"
                y2="112"
                stroke={gridExporting ? '#34d399' : '#f59e0b'}
                strokeWidth="2.6"
                className={gridImporting ? 'power-flow-fwd' : 'power-flow-rev'}
              />
            )}

            {/* Net Meter <-> Main DB */}
            <line
              x1="828"
              y1="176"
              x2="828"
              y2="206"
              stroke={gridExporting ? '#186a52' : gridImporting ? '#b45309' : '#94a3b8'}
              strokeWidth="2.2"
              markerStart={gridExporting ? 'url(#arr-green)' : 'url(#arr-muted)'}
              markerEnd={gridImporting ? 'url(#arr-amber)' : 'url(#arr-muted)'}
            />
            {(gridExporting || gridImporting) && (
              <line
                x1="828"
                y1="176"
                x2="828"
                y2="206"
                stroke={gridExporting ? '#34d399' : '#f59e0b'}
                strokeWidth="2.6"
                className={gridImporting ? 'power-flow-fwd' : 'power-flow-rev'}
              />
            )}

            {/* PCS AC Grid <-> Gen. Meter */}
            <line
              x1="466"
              y1="238"
              x2="512"
              y2="238"
              stroke={gridExporting ? '#186a52' : gridImporting ? '#b45309' : '#94a3b8'}
              strokeWidth="2.2"
              markerStart={gridImporting ? 'url(#arr-amber)' : 'url(#arr-muted)'}
              markerEnd={gridExporting ? 'url(#arr-green)' : 'url(#arr-muted)'}
            />
            {(gridExporting || gridImporting) && (
              <line
                x1="466"
                y1="238"
                x2="512"
                y2="238"
                stroke={gridExporting ? '#34d399' : '#f59e0b'}
                strokeWidth="2.6"
                className={gridExporting ? 'power-flow-fwd' : 'power-flow-rev'}
              />
            )}

            {/* Gen. Meter <-> Main DB */}
            <line
              x1="642"
              y1="238"
              x2="704"
              y2="238"
              stroke={gridExporting ? '#186a52' : gridImporting ? '#b45309' : '#94a3b8'}
              strokeWidth="2.2"
              markerStart={gridImporting ? 'url(#arr-amber)' : 'url(#arr-muted)'}
              markerEnd={gridExporting ? 'url(#arr-green)' : 'url(#arr-muted)'}
            />
            {(gridExporting || gridImporting) && (
              <line
                x1="642"
                y1="238"
                x2="704"
                y2="238"
                stroke={gridExporting ? '#34d399' : '#f59e0b'}
                strokeWidth="2.6"
                className={gridExporting ? 'power-flow-fwd' : 'power-flow-rev'}
              />
            )}

            {/* Main DB -> Non-backup Load */}
            <line
              x1="828"
              y1="270"
              x2="828"
              y2="300"
              stroke={snap.nonBackupLoadKW > 0.05 ? '#5b42b8' : '#94a3b8'}
              strokeWidth="2.2"
              markerEnd={snap.nonBackupLoadKW > 0.05 ? 'url(#arr-purple)' : 'url(#arr-muted)'}
            />
            {snap.nonBackupLoadKW > 0.05 && (
              <line x1="828" y1="270" x2="828" y2="300" stroke="#a78bfa" strokeWidth="2.4" className="power-flow-fwd" />
            )}
          </g>

          {/* 5. Hybrid PCS AC Backup -> Backup DB -> Backed-up Loads */}
          <g opacity={isOnGrid ? 0.35 : 1}>
            <line
              x1="466"
              y1="430"
              x2="704"
              y2="430"
              stroke={snap.backupLoadKW > 0.05 ? '#5b42b8' : '#94a3b8'}
              strokeWidth="2.2"
              markerEnd={snap.backupLoadKW > 0.05 ? 'url(#arr-purple)' : 'url(#arr-muted)'}
            />
            {snap.backupLoadKW > 0.05 && (
              <line x1="466" y1="430" x2="704" y2="430" stroke="#a78bfa" strokeWidth="2.4" className="power-flow-fwd" />
            )}

            <line
              x1="828"
              y1="462"
              x2="828"
              y2="494"
              stroke={snap.backupLoadKW > 0.05 ? '#5b42b8' : '#94a3b8'}
              strokeWidth="2.2"
              markerEnd={snap.backupLoadKW > 0.05 ? 'url(#arr-purple)' : 'url(#arr-muted)'}
            />
            {snap.backupLoadKW > 0.05 && (
              <line x1="828" y1="462" x2="828" y2="494" stroke="#a78bfa" strokeWidth="2.4" className="power-flow-fwd" />
            )}
          </g>

          {/* 6. CONTROL & COMMUNICATION (DASHED LINES) */}
          <line x1="374" y1="484" x2="374" y2="528" stroke="#8b95a5" strokeWidth="1.6" strokeDasharray="5 5" />
          <line x1="232" y1="560" x2="282" y2="560" stroke="#8b95a5" strokeWidth="1.6" strokeDasharray="5 5" />
          {calc.batteryEnabled && (
            <path d="M 232 456 L 260 456 L 260 544 L 282 544" fill="none" stroke="#8b95a5" strokeWidth="1.6" strokeDasharray="5 5" />
          )}

          {/* ================= COMPONENT BOXES ================= */}

          {/* Solar PV Array */}
          <g>
            <rect x="28" y="54" width="204" height="72" rx="10" fill="#e6f5ef" stroke="#5db094" strokeWidth="1.6" />
            <text x="130" y="83" textAnchor="middle" fontSize="15.5" fontWeight="700" fill="#135743">
              Solar PV array
            </text>
            <text x="130" y="105" textAnchor="middle" fontSize="12.5" fontWeight="500" fill="#1e6f57">
              {calc.actualPvKWp.toFixed(2)} kWp, {calc.panelCount} panels ({calc.selectedPanel.wattage} W)
            </text>
          </g>

          {/* DC Protection */}
          <g>
            <rect x="28" y="170" width="204" height="68" rx="10" fill="#e6f5ef" stroke="#5db094" strokeWidth="1.6" />
            <text x="130" y="199" textAnchor="middle" fontSize="15.5" fontWeight="700" fill="#135743">
              DC protection
            </text>
            <text x="130" y="220" textAnchor="middle" fontSize="12.5" fill="#1e6f57">
              Isolator, Type-II SPD, {dcFuseA}A fuse
            </text>
          </g>

          {/* Battery Breaker */}
          <g opacity={calc.batteryEnabled ? 1 : 0.35}>
            <rect x="28" y="322" width="204" height="60" rx="10" fill="#e6f5ef" stroke="#5db094" strokeWidth="1.6" />
            <text x="130" y="350" textAnchor="middle" fontSize="15" fontWeight="700" fill="#135743">
              Battery breaker
            </text>
            <text x="130" y="369" textAnchor="middle" fontSize="11.5" fill="#1e6f57">
              {calc.batteryEnabled ? `DC MCCB ${battBreakerA} A` : 'N/A (On-Grid mode)'}
            </text>
          </g>

          {/* LFP Battery */}
          <g opacity={calc.batteryEnabled ? 1 : 0.35}>
            <rect x="28" y="424" width="204" height="82" rx="10" fill="#e6f5ef" stroke="#5db094" strokeWidth="1.6" />
            <text x="130" y="451" textAnchor="middle" fontSize="15" fontWeight="700" fill="#135743">
              {config.batteryChemistry === 'LFP' ? 'LFP battery' : 'Lead-acid bank'}
            </text>
            <text x="130" y="471" textAnchor="middle" fontSize="12.5" fill="#1e6f57">
              {calc.batteryEnabled
                ? `${calc.batteryTotalKWh.toFixed(2)} kWh, ${config.batteryVoltage} V`
                : 'No storage selected'}
            </text>
            <text x="130" y="490" textAnchor="middle" fontSize="11.5" fill="#1e6f57">
              {calc.batteryEnabled
                ? `${config.batteryChemistry === 'LFP' ? 'BMS built in' : 'C10 Solar'} · SoC ${snap.batterySocPct}%`
                : 'Enable Hybrid / Off-Grid'}
            </text>
            {/* Mini SoC bar */}
            {calc.batteryEnabled && (
              <g>
                <rect x="54" y="496" width="152" height="5" rx="2.5" fill="#c6e8dc" />
                <rect
                  x="54"
                  y="496"
                  width={Math.max(4, (152 * snap.batterySocPct) / 100)}
                  height="5"
                  rx="2.5"
                  fill={snap.batterySocPct > 30 ? '#1c6c56' : '#d97706'}
                />
              </g>
            )}
          </g>

          {/* Cloud App */}
          <g>
            <rect x="28" y="528" width="204" height="64" rx="10" fill="#f1f5f9" stroke="#b6c0cc" strokeWidth="1.5" />
            <text x="130" y="556" textAnchor="middle" fontSize="15" fontWeight="700" fill="#334155">
              Cloud app
            </text>
            <text x="130" y="576" textAnchor="middle" fontSize="12" fill="#64748b">
              Remote monitoring (Web/Mobile)
            </text>
          </g>

          {/* Hybrid PCS Center Block */}
          <g>
            <rect x="282" y="138" width="184" height="346" rx="12" fill="#efecfc" stroke="#8f7ee0" strokeWidth="1.8" />
            <text x="374" y="276" textAnchor="middle" fontSize="16" fontWeight="700" fill="#46329e">
              {pcsLabel}
            </text>
            <text x="374" y="297" textAnchor="middle" fontSize="12" fontWeight="600" fill="#5b42b8">
              {calc.inverterCount > 1 ? `${calc.inverterCount}× ${calc.selectedInverter.acKW} kW` : `${calc.totalInverterAcKW} kW`}
              {isHybrid ? ', two-way' : isOnGrid ? ', grid-tie' : ', standalone'}
            </text>
            <text x="374" y="314" textAnchor="middle" fontSize="11.2" fill="#5b42b8">
              {calc.selectedInverter.mpptCount * calc.inverterCount} MPPT · DC/AC {calc.dcAcRatio.toFixed(2)}
            </text>
            <text x="374" y="330" textAnchor="middle" fontSize="11.2" fill="#6d56c4">
              {calc.selectedInverter.phase} · {calc.selectedInverter.efficiency}% eff.
            </text>

            {/* Terminal labels */}
            <text x="294" y="210" fontSize="12" fontWeight="600" fill="#5b42b8">PV DC in</text>
            <text x="454" y="242" textAnchor="end" fontSize="12" fontWeight="600" fill="#5b42b8">AC grid</text>
            <text x="294" y="356" fontSize="12" fontWeight="600" fill="#5b42b8">Battery DC</text>
            <text x="454" y="434" textAnchor="end" fontSize="12" fontWeight="600" fill="#5b42b8">AC backup</text>
          </g>

          {/* EMS */}
          <g>
            <rect x="282" y="528" width="184" height="64" rx="10" fill="#efecfc" stroke="#8f7ee0" strokeWidth="1.6" />
            <text x="374" y="556" textAnchor="middle" fontSize="15.5" fontWeight="700" fill="#46329e">
              EMS
            </text>
            <text x="374" y="576" textAnchor="middle" fontSize="12" fill="#5b42b8">
              Control + logging · MPPT {calc.mpptOverallStatus.toUpperCase()}
            </text>
          </g>

          {/* Gen. Meter */}
          <g opacity={isOffGrid ? 0.25 : 1}>
            <rect x="512" y="206" width="130" height="64" rx="10" fill="#f1f5f9" stroke="#b6c0cc" strokeWidth="1.5" />
            <text x="577" y="234" textAnchor="middle" fontSize="14.5" fontWeight="700" fill="#334155">
              Gen. meter
            </text>
            <text x="577" y="254" textAnchor="middle" fontSize="12" fill="#64748b">
              PV output ({Math.round(calc.monthlyGenerationKWh)} u/mo)
            </text>
          </g>

          {/* Grid / LT Supply */}
          <g opacity={isOffGrid ? 0.25 : 1}>
            <rect x="704" y="26" width="248" height="60" rx="10" fill="#f1f5f9" stroke="#b6c0cc" strokeWidth="1.5" />
            <text x="828" y="53" textAnchor="middle" fontSize="15" fontWeight="700" fill="#334155">
              Utility Grid
            </text>
            <text x="828" y="72" textAnchor="middle" fontSize="12" fill="#64748b">
              {gridVoltageLabel}
            </text>
          </g>

          {/* Net Meter */}
          <g opacity={isOffGrid ? 0.25 : 1}>
            <rect x="704" y="112" width="248" height="64" rx="10" fill="#f1f5f9" stroke="#b6c0cc" strokeWidth="1.5" />
            <text x="828" y="140" textAnchor="middle" fontSize="15" fontWeight="700" fill="#334155">
              {config.meteringType === 'gross' ? 'Gross meter' : 'Net meter'}
            </text>
            <text x="828" y="160" textAnchor="middle" fontSize="12" fill="#64748b">
              Bidirectional, {config.discomId}
            </text>
          </g>

          {/* Main DB */}
          <g opacity={isOffGrid ? 0.25 : 1}>
            <rect x="704" y="206" width="248" height="64" rx="10" fill="#f1f5f9" stroke="#b6c0cc" strokeWidth="1.5" />
            <text x="828" y="234" textAnchor="middle" fontSize="15" fontWeight="700" fill="#334155">
              Main DB
            </text>
            <text x="828" y="254" textAnchor="middle" fontSize="12" fill="#64748b">
              MCCB, RCCB, SPD
            </text>
          </g>

          {/* Non-backup Load */}
          <g opacity={isOffGrid ? 0.25 : 1}>
            <rect x="704" y="300" width="248" height="74" rx="10" fill="#f1f5f9" stroke="#b6c0cc" strokeWidth="1.5" />
            <text x="828" y="324" textAnchor="middle" fontSize="14.5" fontWeight="700" fill="#334155">
              Non-backup load ({calc.nonBackupConnectedKW.toFixed(2)} kW)
            </text>
            {nonBackupLines.map((line, idx) => (
              <text key={idx} x="828" y={343 + idx * 16} textAnchor="middle" fontSize="11.5" fill="#64748b">
                {line}
              </text>
            ))}
          </g>

          {/* Backup DB */}
          <g opacity={isOnGrid ? 0.35 : 1}>
            <rect x="704" y="398" width="248" height="64" rx="10" fill="#f1f5f9" stroke="#b6c0cc" strokeWidth="1.5" />
            <text x="828" y="426" textAnchor="middle" fontSize="15" fontWeight="700" fill="#334155">
              Backup DB
            </text>
            <text x="828" y="446" textAnchor="middle" fontSize="12" fill="#64748b">
              {isOnGrid ? 'Disabled in On-Grid mode' : 'Protected critical feeder'}
            </text>
          </g>

          {/* Backed-up Loads */}
          <g opacity={isOnGrid ? 0.35 : 1}>
            <rect x="704" y="494" width="248" height="98" rx="10" fill="#f1f5f9" stroke="#b6c0cc" strokeWidth="1.5" />
            <text x="828" y="519" textAnchor="middle" fontSize="14.5" fontWeight="700" fill="#334155">
              Backed-up loads ({calc.backupConnectedKW.toFixed(2)} kW)
            </text>
            {backedUpLines.map((line, idx) => (
              <text key={idx} x="828" y={540 + idx * 17} textAnchor="middle" fontSize="11.5" fill="#64748b">
                {line}
              </text>
            ))}
          </g>

          {/* ================= LIVE POWER BADGES (ON TOP) ================= */}
          {/* PV Live kW pill */}
          <g>
            <rect x="142" y="135" width="76" height="22" rx="11" fill={pvActive ? '#186a52' : '#94a3b8'} />
            <text x="180" y="150" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#ffffff">
              {snap.pvDcKW.toFixed(2)} kW DC
            </text>
          </g>

          {/* Battery Live kW pill */}
          {calc.batteryEnabled && (
            <g>
              <rect
                x="140"
                y="392"
                width="92"
                height="22"
                rx="11"
                fill={battCharging ? '#0f766e' : battDischarging ? '#5b42b8' : '#94a3b8'}
              />
              <text x="186" y="407" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#ffffff">
                {battCharging
                  ? `CHG ${snap.batteryPowerKW.toFixed(2)} kW`
                  : battDischarging
                  ? `DIS ${Math.abs(snap.batteryPowerKW).toFixed(2)} kW`
                  : 'IDLE 0.0 kW'}
              </text>
            </g>
          )}

          {/* Grid Live kW pill */}
          {!isOffGrid && (
            <g>
              <rect
                x="634"
                y="196"
                width="82"
                height="22"
                rx="11"
                fill={gridExporting ? '#15803d' : gridImporting ? '#b45309' : '#64748b'}
              />
              <text x="675" y="211" textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff">
                {gridExporting
                  ? `EXP ${Math.abs(snap.gridPowerKW).toFixed(2)} kW`
                  : gridImporting
                  ? `IMP ${snap.gridPowerKW.toFixed(2)} kW`
                  : '0.00 kW'}
              </text>
            </g>
          )}

          {/* Backup Feeder Live kW pill */}
          {!isOnGrid && (
            <g>
              <rect x="542" y="419" width="84" height="22" rx="11" fill="#5b42b8" />
              <text x="584" y="434" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#ffffff">
                {snap.backupLoadKW.toFixed(2)} kW AC
              </text>
            </g>
          )}

          {/* Non-backup Live kW pill */}
          {!isOffGrid && (
            <g>
              <rect x="840" y="274" width="66" height="20" rx="10" fill="#475569" />
              <text x="873" y="288" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#ffffff">
                {snap.nonBackupLoadKW.toFixed(2)} kW
              </text>
            </g>
          )}

          {/* Off-grid disconnect badge */}
          {isOffGrid && (
            <g>
              <rect x="514" y="128" width="144" height="30" rx="8" fill="#fef2f2" stroke="#fca5a5" />
              <text x="586" y="147" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#b91c1c">
                GRID DISCONNECTED
              </text>
            </g>
          )}

          {/* ================= LEGEND ================= */}
          <g transform="translate(28, 618)">
            <line x1="0" y1="6" x2="36" y2="6" stroke="#475569" strokeWidth="2" markerEnd="url(#arr-muted)" />
            <text x="44" y="10" fontSize="12" fill="#475569">Power flow (animated = live direction)</text>

            <line x1="275" y1="6" x2="315" y2="6" stroke="#64748b" strokeWidth="1.6" strokeDasharray="5 4" />
            <text x="323" y="10" fontSize="12" fill="#475569">Control and communication</text>

            <circle cx="510" cy="6" r="5" fill="#186a52" />
            <text x="520" y="10" fontSize="12" fill="#475569">Solar / Export</text>

            <circle cx="622" cy="6" r="5" fill="#b45309" />
            <text x="632" y="10" fontSize="12" fill="#475569">Grid Import</text>

            <circle cx="722" cy="6" r="5" fill="#5b42b8" />
            <text x="732" y="10" fontSize="12" fill="#475569">Load / Backup</text>
          </g>
        </svg>
      </div>

      {/* Interactive Time-of-Day Scrubber */}
      <div className="px-4 py-3 sm:px-5 border-t border-slate-100 bg-slate-50/70 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-600 hover:bg-brand-700 text-white transition shadow-sm"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? 'Pause' : 'Simulate Day'}
            </button>
            <div className="flex items-center gap-1">
              {[
                { label: '06:30', h: 6.5, icon: Sunrise },
                { label: '12:00', h: 12, icon: Sun },
                { label: '17:30', h: 17.5, icon: Sunset },
                { label: '21:00', h: 21, icon: Moon },
              ].map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    onSimHourChange(t.h);
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition ${
                    Math.abs(config.simHour - t.h) < 0.4
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <t.icon className="h-3 w-3" />
                  <span className="hidden md:inline">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 flex items-center gap-3">
            <span className="text-[11px] font-medium text-slate-500 w-10">00:00</span>
            <input
              type="range"
              min={0}
              max={23.75}
              step={0.25}
              value={config.simHour}
              onChange={(e) => {
                setPlaying(false);
                onSimHourChange(Number(e.target.value));
              }}
              className="flex-1 accent-brand-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
              aria-label="Simulate time of day"
            />
            <span className="text-[11px] font-medium text-slate-500 w-10 text-right">23:45</span>
          </div>
        </div>
      </div>
    </div>
  );
};
