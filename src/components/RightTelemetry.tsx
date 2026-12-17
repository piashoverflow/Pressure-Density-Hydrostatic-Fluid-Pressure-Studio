import React from 'react';
import {
  BRICK_SPECS,
  EGG_SPECS,
  FLUIDS,
  GRAVITY,
  LabModule,
  Language,
  MATERIALS,
  Module1State,
  Module2State,
  Module3State,
  NAIL_AREAS_CM2,
  P_ATM_PA,
  SHOE_AREAS_CM2,
  formatPressure,
  getActiveModule1AreaCm2,
} from '../types/physics';
import { t } from '../i18n/translations';
import { PressureGauge } from './PressureGauge';
import { computeCrushMetrics } from './Module3Canvas';
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Minimize2, Minus } from 'lucide-react';

interface RightTelemetryProps {
  activeModule: LabModule;
  lang: Language;
  m1: Module1State;
  m2: Module2State;
  m3: Module3State;
}

export const RightTelemetry: React.FC<RightTelemetryProps> = ({
  activeModule,
  lang,
  m1,
  m2,
  m3,
}) => {
  const tr = t(lang);

  const renderModule1Telemetry = () => {
    const areaCm2 = getActiveModule1AreaCm2(m1);
    const areaM2 = areaCm2 / 10000;
    const pressurePa = m1.forceN / areaM2;
    const fmt = formatPressure(pressurePa);

    // Baseline comparison ratio
    let baseAreaCm2: number = BRICK_SPECS.areasCm2.flat;
    if (m1.scenario === 'nail') baseAreaCm2 = NAIL_AREAS_CM2.blunt;
    if (m1.scenario === 'snowshoe') baseAreaCm2 = SHOE_AREAS_CM2.snowshoe;
    const ratio = baseAreaCm2 / areaCm2;

    // Logarithmic gauge normalization for huge dynamic range (Pa to MPa)
    const logNorm = Math.min(1, Math.max(0.04, (Math.log10(Math.max(100, pressurePa)) - 2) / 6.5));

    const insightText =
      m1.scenario === 'brick'
        ? tr.m1.insightBrick
        : m1.scenario === 'nail'
          ? tr.m1.insightNail
          : tr.m1.insightSnowshoe;

    return (
      <div className="divide-y divide-sky-100">
        {/* Live Pressure Gauge */}
        <div className="pb-4">
          <PressureGauge
            label={tr.m1.pressureGauge}
            valueText={fmt.value}
            unit={fmt.unit}
            subText={`${fmt.kpa} kPa  ·  ${Math.round(pressurePa).toLocaleString('en-US')} Pa`}
            normalized={logNorm}
            accentColor="#059669"
          />
        </div>

        {/* Contact Area & Relative Multiplier */}
        <div className="py-4 space-y-2.5">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold text-slate-600">{tr.m1.areaReadout}</span>
            <span className="font-mono-num text-sm font-bold text-slate-950">
              {areaCm2 < 1 ? areaCm2.toFixed(3) : areaCm2.toFixed(1)} cm²
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold text-slate-600">SI (m²)</span>
            <span className="font-mono-num text-xs font-bold text-slate-800">
              {areaM2 < 0.0001 ? areaM2.toExponential(2) : areaM2.toFixed(5)} m²
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold text-slate-600">{tr.m1.ratioLabel}</span>
            <span className="font-mono-num text-sm font-bold text-emerald-700">
              {ratio >= 10 ? `${ratio.toFixed(0)}×` : `${ratio.toFixed(2)}×`}
            </span>
          </div>
        </div>

        {/* Live Equation Substitution */}
        <div className="py-4 space-y-2">
          <div className="text-xs font-bold text-slate-600">{tr.m1.equationTitle}</div>
          <div className="bg-sky-50/90 rounded-xl p-3 font-mono-num text-xs text-slate-900 space-y-1.5">
            <div className="font-bold text-slate-700">P = F / A</div>
            <div className="text-slate-700">
              P = {m1.forceN.toFixed(1)} N /{' '}
              {areaM2 < 0.0001 ? areaM2.toExponential(2) : areaM2.toFixed(5)} m²
            </div>
            <div className="text-sm font-bold text-emerald-700 pt-1 border-t border-sky-200/80">
              = {fmt.value} {fmt.unit}
            </div>
          </div>
        </div>

        {/* Dimensions & Concept Insight */}
        <div className="pt-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-600">{tr.m1.dimensionTitle}</span>
            <span className="font-mono-num font-bold text-slate-950">[ML⁻¹T⁻²]</span>
          </div>
          <div className="text-xs font-medium text-slate-600">{tr.m1.dimensionText}</div>
          <p className="text-xs text-slate-700 leading-relaxed pt-1">{insightText}</p>
        </div>
      </div>
    );
  };

  const renderModule2Telemetry = () => {
    const isEgg = m2.experiment === 'egg';
    const isCustom = m2.selectedMaterial === 'custom';
    const spec = MATERIALS.find((m) => m.id === m2.selectedMaterial);

    const volumeCm3 = isCustom ? m2.customVolumeCm3 : 1000;
    const volumeM3 = volumeCm3 / 1_000_000;
    const densityKgM3 = isEgg
      ? m2.liquidDensityKgM3
      : isCustom
        ? m2.customMassKg / volumeM3
        : spec?.densityKgM3 ?? 1000;
    const massKg = isCustom ? m2.customMassKg : densityKgM3 * volumeM3;
    const densityGCm3 = densityKgM3 / 1000;
    const specificGravity = densityKgM3 / 1000;

    // Gauge normalization
    const gaugeNorm = isEgg
      ? (m2.liquidDensityKgM3 - 980) / (1260 - 980)
      : Math.min(1, Math.pow(densityKgM3 / 19300, 0.45));

    const floatState =
      Math.abs(densityKgM3 - m2.liquidDensityKgM3) < 10
        ? 'neutral'
        : densityKgM3 < m2.liquidDensityKgM3
          ? 'float'
          : 'sink';

    const freshEggFloats = m2.liquidDensityKgM3 >= EGG_SPECS.freshDensity;

    return (
      <div className="divide-y divide-sky-100">
        {/* Live Density Gauge */}
        <div className="pb-4">
          <PressureGauge
            label={isEgg ? tr.m2.salinityLabel : tr.m2.densityReadout}
            valueText={Math.round(densityKgM3).toLocaleString('en-US')}
            unit="kg/m³"
            subText={`${densityGCm3.toFixed(3)} g/cm³  ·  SG = ${specificGravity.toFixed(2)}`}
            normalized={gaugeNorm}
            accentColor="#059669"
          />
        </div>

        {/* Float / Sink Status */}
        <div className="py-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-600">{tr.m2.statusTitle}</div>
          {!isEgg ? (
            <div
              className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold border ${
                floatState === 'float'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : floatState === 'sink'
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-sky-50 text-sky-900 border-sky-200'
              }`}
            >
              {floatState === 'float' ? (
                <ArrowUp className="w-4 h-4 shrink-0" />
              ) : floatState === 'sink' ? (
                <ArrowDown className="w-4 h-4 shrink-0" />
              ) : (
                <Minus className="w-4 h-4 shrink-0" />
              )}
              <span>
                {floatState === 'float'
                  ? tr.m2.statusFloat
                  : floatState === 'sink'
                    ? tr.m2.statusSink
                    : tr.m2.statusNeutral}
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              <div
                className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold border ${
                  freshEggFloats
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                <span>{tr.m2.freshEggStatus}</span>
                <span className="flex items-center gap-1 shrink-0">
                  {freshEggFloats ? (
                    <ArrowUp className="w-3.5 h-3.5" />
                  ) : (
                    <ArrowDown className="w-3.5 h-3.5" />
                  )}
                  {freshEggFloats ? tr.m2.canvasLabels.floating : tr.m2.canvasLabels.sunk}
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                <span>{tr.m2.rottenEggStatus}</span>
                <span className="flex items-center gap-1 shrink-0">
                  <ArrowUp className="w-3.5 h-3.5" />
                  {tr.m2.canvasLabels.floating}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Equation & Unit Conversion */}
        <div className="py-4 space-y-2">
          <div className="text-xs font-bold text-slate-600">{tr.m2.equationTitle}</div>
          <div className="bg-sky-50/90 rounded-xl p-3 font-mono-num text-xs text-slate-900 space-y-1.5">
            {!isEgg ? (
              <>
                <div className="font-bold text-slate-700">ρ = m / V</div>
                <div>
                  ρ = {massKg.toFixed(2)} kg / {volumeM3.toFixed(4)} m³
                </div>
                <div className="text-sm font-bold text-emerald-700 pt-1 border-t border-sky-200/80">
                  = {Math.round(densityKgM3)} kg/m³ ({densityGCm3.toFixed(2)} g/cm³)
                </div>
              </>
            ) : (
              <>
                <div className="font-bold text-slate-700">F_b = ρ_liq · V · g</div>
                <div>ρ_liq = {m2.liquidDensityKgM3} kg/m³</div>
                <div className="text-sm font-bold text-emerald-700 pt-1 border-t border-sky-200/80">
                  {freshEggFloats ? 'ρ_liq ≥ 1030 → Fresh Egg Floats' : 'ρ_liq < 1030 → Fresh Egg Sinks'}
                </div>
              </>
            )}
          </div>
          <div className="font-mono-num text-[11px] font-semibold text-slate-600">
            {tr.m2.conversionNote}
          </div>
        </div>

        {/* Dimensions & Insight */}
        <div className="pt-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-600">{tr.m2.dimensionTitle}</span>
            <span className="font-mono-num font-bold text-slate-950">[ML⁻³]</span>
          </div>
          <div className="text-xs font-medium text-slate-600">{tr.m2.dimensionText}</div>
          <p className="text-xs text-slate-700 leading-relaxed pt-1">
            {isEgg ? tr.m2.insightEgg : tr.m2.insightComparator}
          </p>
        </div>
      </div>
    );
  };

  const renderModule3Telemetry = () => {
    const fluid = FLUIDS.find((f) => f.id === m3.fluidId) ?? FLUIDS[1];
    const h = Math.max(0, Math.min(m3.tankHeightM, m3.probeDepthM));
    const gaugePa = h * fluid.densityKgM3 * GRAVITY;
    const absPa = P_ATM_PA + gaugePa;
    const activePa = m3.includeAtmosphere ? absPa : gaugePa;
    const activeKpa = activePa / 1000;
    const probeJetSpeed = Math.sqrt(2 * GRAVITY * h);

    const maxTankPa = m3.tankHeightM * fluid.densityKgM3 * GRAVITY;
    const { volRatio, crushFactor, status } = computeCrushMetrics(gaugePa, maxTankPa);
    const volPct = Math.round(volRatio * 100);
    const crushPct = Math.round(crushFactor * 100);

    const maxScalePa =
      10 * fluid.densityKgM3 * GRAVITY + (m3.includeAtmosphere ? P_ATM_PA : 0);
    const gaugeNorm = Math.min(1, activePa / Math.max(1, maxScalePa));

    // Compact Live SVG P vs h Graph coordinates
    const svgW = 286;
    const svgH = 158;
    const padL = 38;
    const padR = 14;
    const padT = 14;
    const padB = 26;
    const gw = svgW - padL - padR;
    const gh = svgH - padT - padB;

    const maxFluidPAt10 =
      (10 * fluid.densityKgM3 * GRAVITY + (m3.includeAtmosphere ? P_ATM_PA : 0)) / 1000;
    let yMaxKpa = 140;
    if (maxFluidPAt10 > 1000) yMaxKpa = 1600;
    else if (maxFluidPAt10 > 220) yMaxKpa = 260;
    else if (maxFluidPAt10 > 140) yMaxKpa = 240;

    const xToSvg = (depthM: number) => padL + (depthM / 10) * gw;
    const yToSvg = (pKpa: number) => padT + gh - (Math.min(yMaxKpa, pKpa) / yMaxKpa) * gh;

    const pStartKpa = m3.includeAtmosphere ? P_ATM_PA / 1000 : 0;
    const pAtHKpa = pStartKpa + (m3.tankHeightM * fluid.densityKgM3 * GRAVITY) / 1000;
    const pAt10Kpa = pStartKpa + (10 * fluid.densityKgM3 * GRAVITY) / 1000;
    const waterAt10Kpa = pStartKpa + (10 * 1000 * GRAVITY) / 1000;

    const dotX = xToSvg(h);
    const dotY = yToSvg(activeKpa);

    const nozzleFracs = [0.25, 0.55, 0.85];

    return (
      <div className="divide-y divide-sky-100">
        {/* Live Hydrostatic Pressure Gauge */}
        <div className="pb-4">
          <PressureGauge
            label={m3.includeAtmosphere ? tr.m3.absolutePressure : tr.m3.gaugePressure}
            valueText={activeKpa.toFixed(2)}
            unit="kPa"
            subText={`${Math.round(activePa).toLocaleString('en-US')} Pa  ·  ${(absPa / P_ATM_PA).toFixed(2)} atm`}
            normalized={gaugeNorm}
            accentColor={status === 'crushed' ? '#e11d48' : '#059669'}
          />
        </div>

        {/* Object Compression & Crush Telemetry */}
        <div className="py-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-600">{tr.m3.deformationTitle}</div>
          <div
            className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border ${
              status === 'crushed'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : status === 'buckling'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            {status === 'crushed' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : status === 'buckling' ? (
              <Minimize2 className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{tr.m3.crushStatuses[status]}</span>
          </div>

          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-semibold text-slate-600">{tr.m3.remainingVolume}</span>
              <span className="font-mono-num font-bold text-slate-950">{volPct}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-sky-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-150 ${
                  status === 'crushed'
                    ? 'bg-rose-600'
                    : status === 'buckling'
                      ? 'bg-amber-500'
                      : 'bg-emerald-600'
                }`}
                style={{ width: `${Math.max(8, volPct)}%` }}
              />
            </div>
            <div className="flex items-baseline justify-between text-[11px] text-slate-500 font-mono-num">
              <span>{tr.m3.crushLevel}</span>
              <span className="font-bold text-slate-800">{crushPct}%</span>
            </div>
          </div>
        </div>

        {/* Live P vs h Linear Graph (moved cleanly here so main canvas stays spacious) */}
        <div className="py-4 space-y-2">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-bold text-slate-600">
              {tr.m3.canvasLabels.graphTitle}
            </span>
            <span className="font-mono-num text-[10px] font-semibold text-slate-500">
              ρg = {((fluid.densityKgM3 * GRAVITY) / 1000).toFixed(1)} kPa/m
            </span>
          </div>
          <div className="bg-sky-50/70 border border-sky-200 rounded-xl p-2">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto block"
              role="img"
              aria-label={tr.m3.canvasLabels.graphTitle}
            >
              {/* Plot background */}
              <rect x={padL} y={padT} width={gw} height={gh} fill="#ffffff" rx="4" />

              {/* Horizontal Grid Lines & Y ticks */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const val = yMaxKpa * frac;
                const py = yToSvg(val);
                return (
                  <g key={frac}>
                    <line
                      x1={padL}
                      y1={py}
                      x2={padL + gw}
                      y2={py}
                      stroke="#e0f2fe"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 5}
                      y={py + 3}
                      textAnchor="end"
                      fill="#475569"
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {Math.round(val)}
                    </text>
                  </g>
                );
              })}

              {/* Vertical Grid Lines & X ticks */}
              {[0, 2, 4, 6, 8, 10].map((ht) => {
                const px = xToSvg(ht);
                return (
                  <g key={ht}>
                    <line
                      x1={px}
                      y1={padT}
                      x2={px}
                      y2={padT + gh}
                      stroke="#e0f2fe"
                      strokeWidth="1"
                    />
                    <text
                      x={px}
                      y={padT + gh + 12}
                      textAnchor="middle"
                      fill="#475569"
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {ht}m
                    </text>
                  </g>
                );
              })}

              {/* Valid tank depth shaded zone */}
              <rect
                x={padL}
                y={padT}
                width={Math.max(0, xToSvg(m3.tankHeightM) - padL)}
                height={gh}
                fill="rgba(14, 165, 233, 0.06)"
              />

              {/* Atmospheric baseline */}
              {m3.includeAtmosphere && (
                <line
                  x1={padL}
                  y1={yToSvg(P_ATM_PA / 1000)}
                  x2={padL + gw}
                  y2={yToSvg(P_ATM_PA / 1000)}
                  stroke="#94a3b8"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              )}

              {/* Water reference dashed line when another liquid is active */}
              {fluid.id !== 'water' && (
                <line
                  x1={xToSvg(0)}
                  y1={yToSvg(pStartKpa)}
                  x2={xToSvg(10)}
                  y2={yToSvg(waterAt10Kpa)}
                  stroke="#0284c7"
                  strokeOpacity="0.4"
                  strokeDasharray="4 3"
                  strokeWidth="1.4"
                />
              )}

              {/* Faint extension beyond H to 10m */}
              <line
                x1={xToSvg(m3.tankHeightM)}
                y1={yToSvg(pAtHKpa)}
                x2={xToSvg(10)}
                y2={yToSvg(pAt10Kpa)}
                stroke={fluid.lineColor}
                strokeOpacity="0.35"
                strokeDasharray="3 3"
                strokeWidth="1.8"
              />

              {/* Solid linear hydrostatic plot up to H */}
              <line
                x1={xToSvg(0)}
                y1={yToSvg(pStartKpa)}
                x2={xToSvg(m3.tankHeightM)}
                y2={yToSvg(pAtHKpa)}
                stroke={fluid.lineColor}
                strokeWidth="2.4"
                strokeLinecap="round"
              />

              {/* Live crosshair drop lines */}
              <line
                x1={dotX}
                y1={padT + gh}
                x2={dotX}
                y2={dotY}
                stroke="#059669"
                strokeDasharray="2 2"
                strokeWidth="1.2"
              />
              <line
                x1={padL}
                y1={dotY}
                x2={dotX}
                y2={dotY}
                stroke="#059669"
                strokeDasharray="2 2"
                strokeWidth="1.2"
              />

              {/* Axes border */}
              <polyline
                points={`${padL},${padT} ${padL},${padT + gh} ${padL + gw},${padT + gh}`}
                fill="none"
                stroke="#0f172a"
                strokeWidth="1.4"
              />

              {/* Glowing live data point */}
              <circle
                cx={dotX}
                cy={dotY}
                r="7"
                fill={status === 'crushed' ? 'rgba(225,29,72,0.22)' : 'rgba(5,150,105,0.22)'}
              />
              <circle
                cx={dotX}
                cy={dotY}
                r="4"
                fill={status === 'crushed' ? '#e11d48' : '#059669'}
                stroke="#ffffff"
                strokeWidth="1.6"
              />

              {/* Axis captions */}
              <text
                x={padL + gw / 2}
                y={svgH - 2}
                textAnchor="middle"
                fill="#334155"
                fontSize="9.5"
                fontWeight="700"
              >
                {tr.m3.canvasLabels.depthAxis} → {tr.m3.canvasLabels.pressureAxis}
              </text>
            </svg>
          </div>
        </div>

        {/* Step-by-Step Hydrostatic Equation */}
        <div className="py-4 space-y-2">
          <div className="text-xs font-bold text-slate-600">{tr.m3.equationTitle}</div>
          <div className="bg-sky-50/90 rounded-xl p-3 font-mono-num text-xs text-slate-900 space-y-1.5">
            <div className="font-bold text-slate-700">
              {m3.includeAtmosphere ? 'P_abs = P_atm + h · ρ · g' : 'P_gauge = h · ρ · g'}
            </div>
            <div>
              {m3.includeAtmosphere ? '101.33 kPa + ' : ''}
              {h.toFixed(2)} × {fluid.densityKgM3} × 9.8
            </div>
            <div className="text-sm font-bold text-emerald-700 pt-1 border-t border-sky-200/80">
              = {activeKpa.toFixed(2)} kPa
            </div>
          </div>
        </div>

        {/* Active Nozzle Jet Speeds & Shape Independence Note */}
        <div className="pt-4 space-y-2">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-semibold text-slate-600">{tr.m3.probeJetSpeed}</span>
            <span className="font-mono-num font-bold text-sky-700">
              {probeJetSpeed.toFixed(2)} m/s
            </span>
          </div>
          <div className="text-xs font-bold text-slate-600 pt-1">{tr.m3.jetSpeedTitle}</div>
          <div className="space-y-1">
            {nozzleFracs.map((nf, idx) => {
              const dM = m3.tankHeightM * nf;
              const v = Math.sqrt(2 * GRAVITY * dM);
              const open = m3.nozzlesOpen[idx];
              return (
                <div
                  key={idx}
                  className={`flex items-center justify-between text-xs ${
                    open ? 'text-slate-900 font-semibold' : 'text-slate-400'
                  }`}
                >
                  <span>{tr.m3.nozzleNames[idx]}</span>
                  <span className="font-mono-num">{open ? `${v.toFixed(2)} m/s` : '—'}</span>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-slate-700 leading-relaxed pt-2 border-t border-sky-100">
            {tr.m3.shapeIndependenceNote}
          </p>
        </div>
      </div>
    );
  };

  return (
    <aside className="w-full lg:w-[330px] lg:shrink-0 bg-white/95 backdrop-blur-sm border border-sky-200 shadow-sm rounded-2xl p-5 flex flex-col lg:max-h-[calc(100vh-116px)] lg:overflow-y-auto studio-scroll">
      <div className="mb-4 pb-3 border-b border-sky-100">
        <h2 className="font-display text-sm font-bold text-slate-950">{tr.telemetryTitle}</h2>
      </div>

      {activeModule === 'pressure' && renderModule1Telemetry()}
      {activeModule === 'density' && renderModule2Telemetry()}
      {activeModule === 'hydrostatic' && renderModule3Telemetry()}
    </aside>
  );
};
