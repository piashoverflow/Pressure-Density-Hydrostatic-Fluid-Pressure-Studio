import React, { useEffect, useRef } from 'react';
import {
  FLUIDS,
  GRAVITY,
  Language,
  Module3State,
  P_ATM_PA,
  SubmersibleObjectId,
  VesselShape,
} from '../types/physics';
import { t } from '../i18n/translations';

interface Module3CanvasProps {
  state: Module3State;
  lang: Language;
  onUpdateProbe: (depthM: number, xNorm: number) => void;
  onToggleNozzle: (index: 0 | 1 | 2) => void;
}

interface LayoutMetrics {
  width: number;
  height: number;
  tankBottomY: number;
  tankTopY: number;
  pxPerMeter: number;
  tankCenterX: number;
  nozzleCenters: Array<{ x: number; y: number; index: 0 | 1 | 2 }>;
  objectScreenX: number;
  objectScreenY: number;
}

interface Bubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  alpha: number;
}

function getVesselHalfWidths(
  shape: VesselShape,
  yFracFromTop: number,
  maxHalfW: number
): { left: number; right: number } {
  if (shape === 'narrow') {
    const hw = Math.max(48, maxHalfW * 0.56);
    return { left: hw, right: hw };
  }
  if (shape === 'funnel') {
    const topHw = maxHalfW * 1.12;
    const botHw = maxHalfW * 0.72;
    const hw = topHw - yFracFromTop * (topHw - botHw);
    return { left: hw, right: hw };
  }
  return { left: maxHalfW, right: maxHalfW };
}

export function computeCrushMetrics(gaugePa: number, maxTankPa?: number) {
  const safeGauge = Math.max(0, gaugePa);
  const volRatio = P_ATM_PA / (P_ATM_PA + safeGauge);
  // Calibrate gradual crushing against the active liquid's full-tank pressure
  // so dense liquids (e.g., Mercury) deform smoothly across the full depth 0..H
  const refPa = maxTankPa ? Math.max(P_ATM_PA * 1.4, maxTankPa) : P_ATM_PA * 2.5;
  const normalizedPressure = Math.min(1, safeGauge / Math.max(1, refPa));
  const crushFactor = Math.min(1, Math.pow(normalizedPressure, 1.45));
  const status: 'intact' | 'buckling' | 'crushed' =
    crushFactor < 0.22 ? 'intact' : crushFactor < 0.62 ? 'buckling' : 'crushed';
  return { volRatio, crushFactor, status };
}

export const Module3Canvas: React.FC<Module3CanvasProps> = ({
  state,
  lang,
  onUpdateProbe,
  onToggleNozzle,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const langRef = useRef(lang);
  const isDraggingRef = useRef(false);
  const timeRef = useRef(0);
  const smoothCrushRef = useRef(0);
  const bubblesRef = useRef<Bubble[]>([]);
  const metricsRef = useRef<LayoutMetrics>({
    width: 820,
    height: 560,
    tankBottomY: 380,
    tankTopY: 72,
    pxPerMeter: 30,
    tankCenterX: 200,
    nozzleCenters: [],
    objectScreenX: 200,
    objectScreenY: 220,
  });

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 820;
    let height = 560;
    let lastTime = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(340, rect.width);
      height = Math.max(480, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const drawAluminumCan = (
      cx: number,
      cy: number,
      crush: number,
      time: number
    ) => {
      const baseHalfW = 26;
      const baseHalfH = 40;
      const halfH = baseHalfH * (1 - 0.14 * crush);

      // Subtle micro-shudder when heavily crushed
      const jitterX = crush > 0.62 ? Math.sin(time * 42) * (crush - 0.62) * 1.4 : 0;
      const ox = cx + jitterX;

      // Dashed ghost outline of original intact can (V0)
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(cx - baseHalfW, cy - baseHalfH, baseHalfW * 2, baseHalfH * 2, 6);
      ctx.stroke();
      ctx.restore();

      // Crushed aluminum wall contour points (asymmetric realistic inward buckling)
      const pinchL1 = crush * 14;
      const pinchL2 = crush * 17.5;
      const pinchL3 = crush * 10;
      const pinchR1 = crush * 11;
      const pinchR2 = crush * 18.5;
      const pinchR3 = crush * 13.5;

      const topY = cy - halfH;
      const botY = cy + halfH;
      const rimW = baseHalfW * (1 - 0.12 * crush);

      const leftPts: Array<[number, number]> = [
        [ox - rimW, topY + 4],
        [ox - baseHalfW + pinchL1, cy - halfH * 0.42],
        [ox - baseHalfW + pinchL2, cy + halfH * 0.04],
        [ox - baseHalfW + pinchL3, cy + halfH * 0.52],
        [ox - rimW, botY - 4],
      ];

      const rightPts: Array<[number, number]> = [
        [ox + rimW, botY - 4],
        [ox + baseHalfW - pinchR3, cy + halfH * 0.46],
        [ox + baseHalfW - pinchR2, cy - halfH * 0.06],
        [ox + baseHalfW - pinchR1, cy - halfH * 0.48],
        [ox + rimW, topY + 4],
      ];

      // Main metallic crimson can body
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(leftPts[0][0], leftPts[0][1]);
      for (let i = 1; i < leftPts.length; i++) {
        ctx.lineTo(leftPts[i][0], leftPts[i][1]);
      }
      ctx.lineTo(rightPts[0][0], rightPts[0][1]);
      for (let i = 1; i < rightPts.length; i++) {
        ctx.lineTo(rightPts[i][0], rightPts[i][1]);
      }
      ctx.closePath();

      const bodyGrad = ctx.createLinearGradient(ox - baseHalfW, cy, ox + baseHalfW, cy);
      bodyGrad.addColorStop(0, '#991b1b');
      bodyGrad.addColorStop(0.28, '#ef4444');
      bodyGrad.addColorStop(0.52, '#fca5a5');
      bodyGrad.addColorStop(0.74, '#dc2626');
      bodyGrad.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Clip interior for aluminum band + crumple fold shadows & metallic creases
      ctx.save();
      ctx.clip();

      // White/silver decorative stripe around middle of soda can
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.moveTo(ox - baseHalfW, cy - 8 + crush * 5);
      ctx.lineTo(ox + baseHalfW, cy - 12 - crush * 4);
      ctx.lineTo(ox + baseHalfW, cy + 4 - crush * 3);
      ctx.lineTo(ox - baseHalfW, cy + 8 + crush * 4);
      ctx.closePath();
      ctx.fill();

      // Deep crumple crease facets when buckling/crushing
      if (crush > 0.12) {
        const alpha = Math.min(0.75, crush * 0.85);
        // Dark concave dent triangular shadows
        ctx.fillStyle = `rgba(30, 10, 10, ${alpha * 0.55})`;
        ctx.beginPath();
        ctx.moveTo(leftPts[1][0], leftPts[1][1]);
        ctx.lineTo(ox + 2, cy - halfH * 0.14);
        ctx.lineTo(leftPts[2][0], leftPts[2][1]);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(rightPts[2][0], rightPts[2][1]);
        ctx.lineTo(ox - 3, cy + halfH * 0.22);
        ctx.lineTo(rightPts[1][0], rightPts[1][1]);
        ctx.closePath();
        ctx.fill();

        // Sharp metallic fold crease highlights
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.78})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(leftPts[1][0], leftPts[1][1]);
        ctx.lineTo(rightPts[2][0], rightPts[2][1]);
        ctx.moveTo(leftPts[2][0], leftPts[2][1]);
        ctx.lineTo(rightPts[1][0], rightPts[1][1]);
        ctx.stroke();

        ctx.strokeStyle = `rgba(69, 10, 10, ${alpha * 0.8})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(leftPts[2][0], leftPts[2][1]);
        ctx.lineTo(ox + 3, cy - halfH * 0.2);
        ctx.lineTo(rightPts[3][0], rightPts[3][1]);
        ctx.stroke();
      }
      ctx.restore();

      // Can outer stroke
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Metallic silver top and bottom rims
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(ox, topY + 4, rimW, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pull-tab ring on top lid
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(ox + 2, topY + 4, 5, 2.2, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(ox, botY - 4, rimW, 4.5, 0, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const drawPlasticBottle = (cx: number, cy: number, crush: number) => {
      const baseHalfW = 24;
      const baseHalfH = 44;
      const halfH = baseHalfH * (1 - 0.1 * crush);

      // Ghost outline of original bottle
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.30)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(cx - baseHalfW, cy - baseHalfH + 14, baseHalfW * 2, baseHalfH * 2 - 14, 7);
      ctx.stroke();
      ctx.restore();

      const topY = cy - halfH;
      const botY = cy + halfH;
      const neckY = topY + 14;
      const shoulderY = topY + 24;

      const waistPinchL = crush * 16.5;
      const waistPinchR = crush * 15.5;
      const midWaveL = crush * 10;
      const midWaveR = crush * 12;

      ctx.save();
      // Bottle silhouette
      ctx.beginPath();
      ctx.moveTo(cx - 8, neckY);
      ctx.lineTo(cx - baseHalfW + crush * 4, shoulderY);
      ctx.lineTo(cx - baseHalfW + midWaveL, cy - 6);
      ctx.lineTo(cx - baseHalfW + waistPinchL, cy + 8);
      ctx.lineTo(cx - baseHalfW + crush * 7, botY - 6);
      ctx.quadraticCurveTo(cx, botY + 2, cx + baseHalfW - crush * 7, botY - 6);
      ctx.lineTo(cx + baseHalfW - waistPinchR, cy + 4);
      ctx.lineTo(cx + baseHalfW - midWaveR, cy - 10);
      ctx.lineTo(cx + baseHalfW - crush * 4, shoulderY);
      ctx.lineTo(cx + 8, neckY);
      ctx.closePath();

      const petGrad = ctx.createLinearGradient(cx - baseHalfW, cy, cx + baseHalfW, cy);
      petGrad.addColorStop(0, 'rgba(224, 242, 254, 0.90)');
      petGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.96)');
      petGrad.addColorStop(1, 'rgba(186, 230, 253, 0.88)');
      ctx.fillStyle = petGrad;
      ctx.fill();
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Crinkle folds & structural ribs inside bottle
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(2, 132, 199, 0.45)';
      ctx.lineWidth = 1.4;
      for (let ry = -10; ry <= 22; ry += 10) {
        ctx.beginPath();
        ctx.moveTo(cx - baseHalfW, cy + ry + crush * 5);
        ctx.quadraticCurveTo(cx, cy + ry - crush * 7, cx + baseHalfW, cy + ry + crush * 3);
        ctx.stroke();
      }
      if (crush > 0.18) {
        ctx.strokeStyle = `rgba(12, 74, 110, ${Math.min(0.7, crush * 0.85)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - baseHalfW + midWaveL, cy - 6);
        ctx.lineTo(cx + baseHalfW - waistPinchR, cy + 4);
        ctx.moveTo(cx - baseHalfW + waistPinchL, cy + 8);
        ctx.lineTo(cx + baseHalfW - midWaveR, cy - 10);
        ctx.stroke();
      }
      ctx.restore();

      // Threaded blue bottle cap
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cx - 10, topY, 20, 12, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const drawAirBalloon = (
      cx: number,
      cy: number,
      volRatio: number,
      crush: number,
      time: number
    ) => {
      const baseR = 36;
      // Exact 3D Boyle's Law radius scaling r ~ V^(1/3)
      const scale = Math.max(0.42, Math.cbrt(volRatio));
      const rx = baseR * scale * (1 - 0.06 * crush);
      const ry = baseR * scale * (1.08 - 0.04 * crush);

      // Dashed ghost outline of original surface volume V0
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy, baseR, baseR * 1.08, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Glossy rubber balloon
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      const bGrad = ctx.createRadialGradient(
        cx - rx * 0.32,
        cy - ry * 0.32,
        3,
        cx,
        cy,
        ry * 1.15
      );
      bGrad.addColorStop(0, '#fda4af');
      bGrad.addColorStop(0.45, '#f43f5e');
      bGrad.addColorStop(1, '#9f1239');
      ctx.fillStyle = bGrad;
      ctx.fill();
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Animated internal air molecules (pack tighter & zip faster as volume shrinks!)
      ctx.save();
      ctx.clip();
      const speedMult = 1.4 + (1 / Math.max(0.2, volRatio)) * 1.4;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      for (let i = 0; i < 12; i++) {
        const ang1 = time * speedMult + i * 2.1;
        const ang2 = time * speedMult * 0.73 + i * 1.37;
        const mx = cx + Math.sin(ang1) * (rx * 0.68);
        const my = cy + Math.cos(ang2) * (ry * 0.68);
        ctx.beginPath();
        ctx.arc(mx, my, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      // Glossy highlight arc
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.34, cy - ry * 0.3, rx * 0.22, ry * 0.12, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Balloon knot + small submerged brass sinker weight
      ctx.fillStyle = '#9f1239';
      ctx.beginPath();
      ctx.moveTo(cx, cy + ry);
      ctx.lineTo(cx - 5, cy + ry + 6);
      ctx.lineTo(cx + 5, cy + ry + 6);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy + ry + 6);
      ctx.lineTo(cx, cy + ry + 15);
      ctx.stroke();

      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(cx - 6, cy + ry + 15, 12, 8, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const drawSubmersibleObject = (
      type: SubmersibleObjectId,
      cx: number,
      cy: number,
      volRatio: number,
      crush: number,
      time: number
    ) => {
      if (type === 'can') {
        drawAluminumCan(cx, cy, crush, time);
      } else if (type === 'bottle') {
        drawPlasticBottle(cx, cy, crush);
      } else {
        drawAirBalloon(cx, cy, volRatio, crush, time);
      }
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      timeRef.current += dt;
      const time = timeRef.current;

      const s = stateRef.current;
      const tr = t(langRef.current);
      const fluid = FLUIDS.find((f) => f.id === s.fluidId) ?? FLUIDS[1];

      // Background + crisp scientific grid
      ctx.fillStyle = '#f8fcff';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.08)';
      ctx.lineWidth = 1;
      const step = 28;
      ctx.beginPath();
      for (let x = step; x < width; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = step; y < height; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // ==========================================
      // FULL-WIDTH SPACIOUS HYDROSTATIC TANK & JETS
      // ==========================================
      const tankTopY = 74;
      const basinFloorY = height - 56;
      const standPx = Math.max(98, Math.min(138, (basinFloorY - tankTopY) * 0.3));
      const tankBottomY = basinFloorY - standPx;
      const tankTotalH = tankBottomY - tankTopY; // represents 10 m max liquid height
      const pxPerMeter = tankTotalH / 10;
      const standHeightM = 12.0;

      const maxHalfW = Math.max(76, Math.min(118, width * 0.165));
      const tankCenterX = Math.max(maxHalfW + 52, width * 0.25);
      const liquidSurfaceY = tankBottomY - s.tankHeightM * pxPerMeter;

      // Scene Header
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 15px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(tr.m3.canvasLabels.tankTitle, 24, 32);

      const boundsAtY = (yPx: number) => {
        const frac = Math.max(0, Math.min(1, (yPx - tankTopY) / tankTotalH));
        const hw = getVesselHalfWidths(s.vesselShape, frac, maxHalfW);
        return {
          left: tankCenterX - hw.left,
          right: tankCenterX + hw.right,
        };
      };

      const topBounds = boundsAtY(tankTopY);
      const surfBounds = boundsAtY(liquidSurfaceY);
      const botBounds = boundsAtY(tankBottomY);

      // Overhead Winch Gantry Frame above tank
      ctx.save();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(topBounds.left - 12, tankTopY);
      ctx.lineTo(topBounds.left - 12, tankTopY - 22);
      ctx.lineTo(topBounds.right + 12, tankTopY - 22);
      ctx.lineTo(topBounds.right + 12, tankTopY);
      ctx.stroke();
      ctx.restore();

      // Elevated Metallic Laboratory Stand beneath tank
      const standLeft = botBounds.left + 8;
      const standRight = botBounds.right - 8;
      const standTop = tankBottomY + 2;
      ctx.save();
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(botBounds.left - 10, standTop, botBounds.right - botBounds.left + 20, 10, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(standLeft, standTop + 10, 9, basinFloorY - (standTop + 10));
      ctx.fillRect(standRight - 9, standTop + 10, 9, basinFloorY - (standTop + 10));
      ctx.strokeRect(standLeft, standTop + 10, 9, basinFloorY - (standTop + 10));
      ctx.strokeRect(standRight - 9, standTop + 10, 9, basinFloorY - (standTop + 10));

      // Diagonal X cross-brace
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(standLeft + 9, standTop + 16);
      ctx.lineTo(standRight - 9, basinFloorY - 8);
      ctx.moveTo(standRight - 9, standTop + 16);
      ctx.lineTo(standLeft + 9, basinFloorY - 8);
      ctx.stroke();
      ctx.restore();

      // Wide Catch Basin & Horizontal Range Ruler on right of stand
      const basinStartX = botBounds.right + 10;
      const basinEndX = width - 26;
      const basinW = Math.max(140, basinEndX - basinStartX);
      const maxRangeM = 22.5;
      const rangeScalePxPerMeter = basinW / maxRangeM;

      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(botBounds.left - 14, basinFloorY, basinEndX - (botBounds.left - 14), 11);
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(botBounds.left - 14, basinFloorY);
      ctx.lineTo(basinEndX, basinFloorY);
      ctx.stroke();

      // Horizontal range ticks (meters)
      ctx.fillStyle = '#0369a1';
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = 1.1;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (let rm = 4; rm <= 20; rm += 4) {
        const rx = basinStartX + rm * rangeScalePxPerMeter;
        if (rx < basinEndX - 10) {
          ctx.beginPath();
          ctx.moveTo(rx, basinFloorY);
          ctx.lineTo(rx, basinFloorY + 8);
          ctx.stroke();
          ctx.fillText(`${rm}m`, rx, basinFloorY + 21);
        }
      }
      ctx.fillStyle = '#475569';
      ctx.font = '600 11px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tr.m3.canvasLabels.rangeRuler, (basinStartX + basinEndX) / 2, basinFloorY + 37);

      // Liquid Fill inside Vessel
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(botBounds.left, tankBottomY);
      ctx.lineTo(surfBounds.left, liquidSurfaceY);
      const surfW = surfBounds.right - surfBounds.left;
      for (let i = 0; i <= 20; i++) {
        const tFrac = i / 20;
        const wx = surfBounds.left + tFrac * surfW;
        const wy = liquidSurfaceY + Math.sin(time * 3.2 + tFrac * Math.PI * 3.5) * 2.3;
        ctx.lineTo(wx, wy);
      }
      ctx.lineTo(botBounds.right, tankBottomY);
      ctx.closePath();

      const fluidGrad = ctx.createLinearGradient(0, liquidSurfaceY, 0, tankBottomY);
      fluidGrad.addColorStop(0, fluid.fillTop);
      fluidGrad.addColorStop(1, fluid.fillBottom);
      ctx.fillStyle = fluidGrad;
      ctx.fill();

      // Surface meniscus highlight
      ctx.strokeStyle = fluid.surfaceColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const tFrac = i / 20;
        const wx = surfBounds.left + tFrac * surfW;
        const wy = liquidSurfaceY + Math.sin(time * 3.2 + tFrac * Math.PI * 3.5) * 2.3;
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
      ctx.restore();

      // 3 Side Nozzles with Torricelli Parabolic Jets (Bottom shoots farthest!)
      const nozzleFracs = [0.25, 0.55, 0.85] as const;
      const nozzleCenters: LayoutMetrics['nozzleCenters'] = [];

      nozzleFracs.forEach((nf, idx) => {
        const depthM = s.tankHeightM * nf;
        const totalFallM = s.tankHeightM - depthM + standHeightM;
        const ny = liquidSurfaceY + depthM * pxPerMeter;
        const b = boundsAtY(ny);
        const nx = b.right;
        const isOpen = s.nozzlesOpen[idx];
        nozzleCenters.push({ x: nx + 8, y: ny, index: idx as 0 | 1 | 2 });

        if (isOpen && depthM > 0.05) {
          const vExit = Math.sqrt(2 * GRAVITY * depthM);
          const tFlight = Math.sqrt((2 * totalFallM) / GRAVITY);
          const nozzleExitX = nx + 10;
          const dropSpanPx = basinFloorY - ny;

          ctx.save();
          ctx.beginPath();
          const steps = 36;
          let lastX = nozzleExitX;
          let lastY = ny;
          for (let k = 0; k <= steps; k++) {
            const fracT = k / steps;
            const tk = fracT * tFlight;
            const xM = vExit * tk;
            const px = nozzleExitX + xM * rangeScalePxPerMeter;
            const py = ny + fracT * fracT * dropSpanPx;
            if (px > width - 16) break;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
            lastX = px;
            lastY = py;
          }
          ctx.strokeStyle = fluid.jetColor;
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 7 + idx * 1.8;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.globalAlpha = 0.94;
          ctx.lineWidth = 3 + idx * 1.0;
          ctx.stroke();

          // Flowing white velocity streaks along stream
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.88;
          for (let d = 0; d < 9; d++) {
            const fracD = (time * (1.15 + vExit * 0.14) + d / 9) % 1;
            const dpx = nozzleExitX + vExit * (fracD * tFlight) * rangeScalePxPerMeter;
            const dpy = ny + fracD * fracD * dropSpanPx;
            if (dpx < width - 18 && dpy < basinFloorY) {
              ctx.beginPath();
              ctx.arc(dpx, dpy, 2, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          if (lastY >= basinFloorY - 6 && lastX < width - 18) {
            const splashR = 4.5 + ((time * 16 + idx * 4) % 10);
            ctx.strokeStyle = fluid.jetColor;
            ctx.globalAlpha = Math.max(0.2, 1 - splashR / 15);
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.ellipse(lastX, basinFloorY - 1, splashR, 2.8, 0, 0, Math.PI * 2);
            ctx.stroke();

            ctx.globalAlpha = 1;
            ctx.fillStyle = idx === 2 ? '#047857' : '#0369a1';
            ctx.font = '700 11px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            const tagLabels = ['h₁', 'h₂', 'h₃'];
            ctx.fillText(tagLabels[idx], lastX, basinFloorY - 10);
          }
          ctx.restore();
        }

        // Spigot valve
        ctx.fillStyle = isOpen ? '#059669' : '#64748b';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(nx - 2, ny - 5, 13, 10, 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isOpen ? '#10b981' : '#e11d48';
        ctx.beginPath();
        ctx.arc(nx + 4, ny - 8, 3.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // ==========================================
      // SUBMERSIBLE CRUSHABLE OBJECT & ARROWS
      // ==========================================
      const clampedDepth = Math.max(0, Math.min(s.tankHeightM, s.probeDepthM));
      const objY = Math.min(tankBottomY - 46, Math.max(liquidSurfaceY + 8, liquidSurfaceY + clampedDepth * pxPerMeter));
      const objBounds = boundsAtY(objY);
      const innerPad = 36;
      const availW = Math.max(16, objBounds.right - objBounds.left - innerPad * 2);
      const objX = objBounds.left + innerPad + s.probeXNorm * availW;

      const gaugePa = clampedDepth * fluid.densityKgM3 * GRAVITY;
      const maxTankPa = s.tankHeightM * fluid.densityKgM3 * GRAVITY;
      const displayPa = s.includeAtmosphere ? gaugePa + P_ATM_PA : gaugePa;
      const { volRatio, crushFactor, status } = computeCrushMetrics(gaugePa, maxTankPa);

      // Smoothly and gradually animate deformation
      smoothCrushRef.current += (crushFactor - smoothCrushRef.current) * 0.08;
      const animCrush = smoothCrushRef.current;

      // Spawn subtle stress bubbles when crushing intensifies
      if (animCrush > 0.48 && Math.random() < animCrush * 0.22 && bubblesRef.current.length < 18) {
        bubblesRef.current.push({
          x: objX + (Math.random() - 0.5) * 34,
          y: objY - 10 + (Math.random() - 0.5) * 20,
          r: 1.5 + Math.random() * 2.5,
          vy: 28 + Math.random() * 30,
          alpha: 0.78,
        });
      }

      // Draw rising bubbles inside fluid
      for (let i = bubblesRef.current.length - 1; i >= 0; i--) {
        const bub = bubblesRef.current[i];
        bub.y -= bub.vy * dt;
        bub.x += Math.sin(time * 5 + i) * 0.35;
        bub.alpha -= dt * 0.45;
        if (bub.y < liquidSurfaceY + 4 || bub.alpha <= 0) {
          bubblesRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = `rgba(255, 255, 255, ${bub.alpha})`;
        ctx.fillStyle = `rgba(255, 255, 255, ${bub.alpha * 0.35})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bub.x, bub.y, bub.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Horizontal Iso-Pressure Dashed Line across tank
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = status === 'crushed' ? '#e11d48' : '#059669';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(objBounds.left + 3, objY);
      ctx.lineTo(objBounds.right - 3, objY);
      ctx.stroke();
      ctx.restore();

      // Overhead Pulley & Steel Winch Cable holding object
      ctx.save();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(objX, tankTopY - 22, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(objX, tankTopY - 16);
      ctx.lineTo(objX, objY - 38);
      ctx.stroke();
      ctx.restore();

      // Draw the Deforming / Crushing Submersible Object
      drawSubmersibleObject(s.submersibleObject, objX, objY, volRatio, animCrush, time);

      // 8 Omnidirectional Inward Hydrostatic Crushing Pressure Arrows!
      const arrowColor =
        status === 'crushed' ? '#e11d48' : status === 'buckling' ? '#d97706' : '#059669';
      const arrowLen = 10 + animCrush * 22;
      const arrowWidth = 1.8 + animCrush * 1.5;
      const ringRx = s.submersibleObject === 'balloon' ? 40 * Math.max(0.55, Math.cbrt(volRatio)) : 34;
      const ringRy = s.submersibleObject === 'balloon' ? 43 * Math.max(0.55, Math.cbrt(volRatio)) : 45;

      ctx.save();
      ctx.strokeStyle = arrowColor;
      ctx.fillStyle = arrowColor;
      ctx.lineWidth = arrowWidth;
      ctx.lineCap = 'round';

      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        const tipX = objX + dx * (ringRx - animCrush * 6);
        const tipY = objY + dy * (ringRy - animCrush * 4);
        const pulse = Math.sin(time * 5 + i * 0.4) * (1.2 + animCrush * 2);
        const startX = tipX + dx * (arrowLen + pulse);
        const startY = tipY + dy * (arrowLen + pulse);

        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();

        const headAng = Math.atan2(tipY - startY, tipX - startX);
        const hs = 5.5 + animCrush * 2.5;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(tipX - hs * Math.cos(headAng - 0.5), tipY - hs * Math.sin(headAng - 0.5));
        ctx.lineTo(tipX - hs * Math.cos(headAng + 0.5), tipY - hs * Math.sin(headAng + 0.5));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Floating High-Contrast Status Card inside top-right area of canvas
      const statusText = tr.m3.crushStatuses[status];
      const badgeColor =
        status === 'crushed'
          ? { bg: '#fff1f2', border: '#fda4af', text: '#be123c' }
          : status === 'buckling'
            ? { bg: '#fffbeb', border: '#fcd34d', text: '#b45309' }
            : { bg: '#ecfdf5', border: '#6ee7b7', text: '#047857' };

      const cardW = Math.min(248, width * 0.42);
      const cardH = 66;
      const cardX = width - cardW - 22;
      const cardY = 48;

      ctx.save();
      ctx.fillStyle = badgeColor.bg;
      ctx.strokeStyle = badgeColor.border;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = badgeColor.text;
      ctx.font = '700 13px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(statusText, cardX + 12, cardY + 23);

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText(
        `h = ${clampedDepth.toFixed(1)}m · P = ${(displayPa / 1000).toFixed(1)} kPa`,
        cardX + 12,
        cardY + 42
      );
      ctx.fillStyle = '#475569';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText(
        `V/V₀ = ${Math.round(volRatio * 100)}%  ·  Crush = ${Math.round(animCrush * 100)}%`,
        cardX + 12,
        cardY + 58
      );
      ctx.restore();

      // Transparent Glass Vessel Outline
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(topBounds.left, tankTopY);
      ctx.lineTo(botBounds.left, tankBottomY);
      ctx.lineTo(botBounds.right, tankBottomY);
      ctx.lineTo(topBounds.right, tankTopY);
      ctx.stroke();

      // Depth Scale Ruler on Left Wall of Tank
      ctx.fillStyle = '#0369a1';
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = 1.2;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      const maxTicks = Math.floor(s.tankHeightM);
      for (let dm = 0; dm <= maxTicks; dm += maxTicks > 6 ? 2 : 1) {
        const ty = liquidSurfaceY + dm * pxPerMeter;
        const b = boundsAtY(ty);
        ctx.beginPath();
        ctx.moveTo(b.left - 9, ty);
        ctx.lineTo(b.left, ty);
        ctx.stroke();
        ctx.fillText(`${dm}m`, b.left - 12, ty + 3.5);
      }

      // Drag Hint along bottom-left
      ctx.fillStyle = '#475569';
      ctx.font = '600 11.5px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(tr.m3.dragHint, 24, height - 13);

      metricsRef.current = {
        width,
        height,
        tankBottomY,
        tankTopY,
        pxPerMeter,
        tankCenterX,
        nozzleCenters,
        objectScreenX: objX,
        objectScreenY: objY,
      };

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const updateObjectFromPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const m = metricsRef.current;
    const s = stateRef.current;

    const liquidSurfaceY = m.tankBottomY - s.tankHeightM * m.pxPerMeter;
    const rawDepth = (y - liquidSurfaceY) / m.pxPerMeter;
    const clampedDepth = Math.max(0, Math.min(s.tankHeightM, rawDepth));

    const maxHalfW = Math.max(76, Math.min(118, m.width * 0.165));
    const yPx = liquidSurfaceY + clampedDepth * m.pxPerMeter;
    const frac = Math.max(0, Math.min(1, (yPx - m.tankTopY) / (m.tankBottomY - m.tankTopY)));
    const hw = getVesselHalfWidths(s.vesselShape, frac, maxHalfW);
    const left = m.tankCenterX - hw.left + 36;
    const right = m.tankCenterX + hw.right - 36;
    const xNorm = Math.max(0, Math.min(1, (x - left) / Math.max(16, right - left)));

    onUpdateProbe(Number(clampedDepth.toFixed(2)), Number(xNorm.toFixed(3)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const m = metricsRef.current;

    // Check nozzle toggle click first
    for (const nc of m.nozzleCenters) {
      if (Math.hypot(x - nc.x, y - nc.y) <= 18) {
        onToggleNozzle(nc.index);
        return;
      }
    }

    // Grab / drag submersible object anywhere inside tank region
    if (x <= m.tankCenterX + 160) {
      isDraggingRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      updateObjectFromPointer(e.clientX, e.clientY);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current) return;
    updateObjectFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div className="relative w-full h-full min-h-[480px] rounded-2xl overflow-hidden bg-white border border-sky-200 shadow-sm select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="block w-full h-full cursor-grab active:cursor-grabbing touch-none"
        aria-label="Module 3 Hydrostatic Crush Chamber and Multi-Spout Tank Canvas"
      />
    </div>
  );
};
