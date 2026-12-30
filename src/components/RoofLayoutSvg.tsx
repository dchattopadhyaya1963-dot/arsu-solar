import React from 'react';
import { SolarCalculationResult, SystemConfig } from '../types/solar';

interface RoofLayoutSvgProps {
  calc: SolarCalculationResult;
  config: SystemConfig;
}

export const RoofLayoutSvg: React.FC<RoofLayoutSvgProps> = ({ calc, config }) => {
  const rows = calc.suggestedRows;
  const cols = calc.suggestedCols;
  const total = calc.panelCount;

  const padX = 36;
  const padY = 34;
  const pW = 36;
  const pH = 54;
  const gapX = 6;
  const gapY = Math.round(16 + (config.tiltAngleDeg / 30) * 18); // visual row spacing for shadow-free pitch

  const arrayW = cols * pW + Math.max(0, cols - 1) * gapX;
  const arrayH = rows * pH + Math.max(0, rows - 1) * gapY;
  const svgW = Math.max(360, arrayW + padX * 2);
  const svgH = Math.max(190, arrayH + padY * 2 + 26);

  const panels: React.ReactNode[] = [];
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (idx >= total) break;
      const x = padX + c * (pW + gapX) + (arrayW < svgW - padX * 2 ? (svgW - padX * 2 - arrayW) / 2 : 0);
      const y = padY + r * (pH + gapY);
      panels.push(
        <g key={idx}>
          {/* Shadow strip behind row */}
          <rect
            x={x}
            y={y + pH - 2}
            width={pW}
            height={Math.min(gapY - 3, 10)}
            fill="#94a3b8"
            opacity="0.22"
            rx="1"
          />
          <rect
            x={x}
            y={y}
            width={pW}
            height={pH}
            rx="2.5"
            fill="#1e3a5f"
            stroke="#38bdf8"
            strokeWidth="1.2"
          />
          <line x1={x + pW / 2} y1={y} x2={x + pW / 2} y2={y + pH} stroke="#7dd3fc" strokeWidth="0.6" opacity="0.55" />
          <line x1={x} y1={y + pH / 3} x2={x + pW} y2={y + pH / 3} stroke="#7dd3fc" strokeWidth="0.5" opacity="0.45" />
          <line x1={x} y1={y + (2 * pH) / 3} x2={x + pW} y2={y + (2 * pH) / 3} stroke="#7dd3fc" strokeWidth="0.5" opacity="0.45" />
        </g>
      );
      idx++;
    }
  }

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 overflow-x-auto">
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full max-h-[260px] h-auto mx-auto block"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="6" y="6" width={svgW - 12} height={svgH - 12} rx="10" fill="#f8fafc" stroke="#cbd5e1" strokeDasharray="6 4" />
        <text x="18" y="24" fontSize="11" fontWeight="600" fill="#475569">
          Suggested Layout: {rows} row{rows > 1 ? 's' : ''} × {cols} col{cols > 1 ? 's' : ''} ({total} panels · {calc.actualPvKWp.toFixed(2)} kWp)
        </text>
        <g transform={`translate(${svgW - 44}, 24)`}>
          <circle cx="14" cy="0" r="12" fill="#e2e8f0" />
          <text x="14" y="3.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">N↑</text>
        </g>
        {panels}
        <text x={svgW / 2} y={svgH - 16} textAnchor="middle" fontSize="11" fill="#64748b">
          Row Pitch: {calc.rowPitchM.toFixed(2)} m · Tilt: {config.tiltAngleDeg}° · Shadow-Free Gross Area: {calc.grossAreaSqFt.toFixed(0)} sq.ft ({calc.grossAreaSqM.toFixed(1)} m²)
        </text>
      </svg>
    </div>
  );
};
