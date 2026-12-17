import React, { useEffect, useRef } from 'react';
import {
  BRICK_SPECS,
  Language,
  Module1State,
  NAIL_AREAS_CM2,
  SHOE_AREAS_CM2,
  formatPressure,
  getActiveModule1AreaCm2,
} from '../types/physics';
import { t } from '../i18n/translations';

interface Module1CanvasProps {
  state: Module1State;
  lang: Language;
  onSelectBrickOrientation: (o: Module1State['brickOrientation']) => void;
  onSelectNailFocus: (f: Module1State['nailFocus']) => void;
  onSelectShoeFocus: (f: Module1State['shoeFocus']) => void;
}

interface SandGrain {
  x: number;
  y: number;
  r: number;
  shade: string;
}

// Deterministic pseudo-random generator for stable sand grain texture
function createSandGrains(count: number): SandGrain[] {
  const grains: SandGrain[] = [];
  const shades = ['#d9a05b', '#c68b44', '#e8bb7d', '#b87a35', '#f3d2a2'];
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    grains.push({
      x: rand(),
      y: rand(),
      r: 0.8 + rand() * 1.5,
      shade: shades[Math.floor(rand() * shades.length)],
    });
  }
  return grains;
}

const SAND_GRAINS = createSandGrains(420);

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 2.5,
  headSize = 8
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headSize * Math.cos(angle - Math.PI / 6), y2 - headSize * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - headSize * Math.cos(angle + Math.PI / 6), y2 - headSize * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export const Module1Canvas: React.FC<Module1CanvasProps> = ({
  state,
  lang,
  onSelectBrickOrientation,
  onSelectNailFocus,
  onSelectShoeFocus,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const langRef = useRef(lang);

  // Smooth spring/lerp animation targets
  const animRef = useRef({
    indentPx: 14,
    brickW: 210,
    brickH: 72,
    nailSharpDepth: 32,
    nailBluntDepth: 3,
    snowshoeDepth: 8,
    heelDepth: 68,
    pulse: 0,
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
    let width = 800;
    let height = 560;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(320, rect.width);
      height = Math.max(460, rect.height);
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

    const drawGridBackground = () => {
      ctx.fillStyle = '#f8fcff';
      ctx.fillRect(0, 0, width, height);

      // Subtle scientific coordinate grid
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
    };

    const drawBrickScene = (s: Module1State, tr: ReturnType<typeof t>) => {
      const activeAreaCm2 = getActiveModule1AreaCm2(s);
      const areaM2 = activeAreaCm2 / 10000;
      const pressurePa = s.forceN / areaM2;

      // Target visual dimensions for the brick
      let targetW = 210;
      let targetH = 66;
      if (s.customAreaEnabled) {
        // Scale width smoothly with custom area
        const normA = Math.max(0, Math.min(1, (s.areaCm2 - 40) / 360));
        targetW = 86 + normA * 150;
        targetH = 148 - normA * 76;
      } else if (s.brickOrientation === 'flat') {
        targetW = 220;
        targetH = 66;
      } else if (s.brickOrientation === 'side') {
        targetW = 166;
        targetH = 104;
      } else {
        targetW = 94;
        targetH = 186;
      }

      // Compute realistic physical sand indentation (clamped visually to trough depth)
      // At flat 24.5N (817 Pa) -> ~14px, upright 24.5N (2722 Pa) -> ~46px, at 250N upright -> ~115px
      const rawIndent = Math.min(118, Math.max(8, Math.pow(pressurePa / 817, 0.72) * 16));
      const a = animRef.current;
      a.indentPx += (rawIndent - a.indentPx) * 0.12;
      a.brickW += (targetW - a.brickW) * 0.14;
      a.brickH += (targetH - a.brickH) * 0.14;

      const troughMarginX = Math.max(36, width * 0.08);
      const troughX = troughMarginX;
      const troughW = width - troughMarginX * 2;
      const sandSurfaceY = height * 0.57;
      const troughBottomY = height - 46;
      const sandDepthTotal = troughBottomY - sandSurfaceY;
      const cx = width * 0.5;
      const brickLeft = cx - a.brickW / 2;
      const brickRight = cx + a.brickW / 2;
      const brickBottomY = sandSurfaceY + Math.min(a.indentPx, sandDepthTotal - 26);
      const brickTopY = brickBottomY - a.brickH;

      // Header label on canvas
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 15px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(tr.m1.scenarios.brick, troughX, 32);

      // Right-top live comparison badge text (unboxed clean typography)
      const flatPressure = s.forceN / (BRICK_SPECS.areasCm2.flat / 10000);
      const ratio = pressurePa / flatPressure;
      ctx.fillStyle = '#047857';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(
        `${tr.m1.canvasLabels.pressureComparison}: ${ratio.toFixed(2)}×`,
        troughX + troughW,
        32
      );

      // 1. Deformable Sand Bed Contour with displaced side mounds
      const moundH = Math.min(26, a.indentPx * 0.34);
      const moundSpread = 58;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(troughX + 4, troughBottomY - 4);
      ctx.lineTo(troughX + 4, sandSurfaceY);

      // Left surface rising into displaced mound near brick edge
      const leftMoundStart = Math.max(troughX + 12, brickLeft - moundSpread);
      ctx.lineTo(leftMoundStart, sandSurfaceY);
      ctx.bezierCurveTo(
        leftMoundStart + moundSpread * 0.45,
        sandSurfaceY,
        brickLeft - 14,
        sandSurfaceY - moundH,
        brickLeft - 2,
        sandSurfaceY - moundH * 0.85
      );
      // Drop into brick trench
      ctx.lineTo(brickLeft + 2, brickBottomY);
      ctx.lineTo(brickRight - 2, brickBottomY);
      // Rise into right displaced mound
      const rightMoundEnd = Math.min(troughX + troughW - 12, brickRight + moundSpread);
      ctx.lineTo(brickRight + 2, sandSurfaceY - moundH * 0.85);
      ctx.bezierCurveTo(
        brickRight + 14,
        sandSurfaceY - moundH,
        rightMoundEnd - moundSpread * 0.45,
        sandSurfaceY,
        rightMoundEnd,
        sandSurfaceY
      );
      ctx.lineTo(troughX + troughW - 4, sandSurfaceY);
      ctx.lineTo(troughX + troughW - 4, troughBottomY - 4);
      ctx.closePath();

      const sandGrad = ctx.createLinearGradient(0, sandSurfaceY - 20, 0, troughBottomY);
      sandGrad.addColorStop(0, '#f3d19c');
      sandGrad.addColorStop(0.45, '#e2b26c');
      sandGrad.addColorStop(1, '#c58f49');
      ctx.fillStyle = sandGrad;
      ctx.fill();

      // Clip sand grains & stress heatmap inside the sand profile
      ctx.clip();

      // Concentrated pressure stress zone beneath brick in the sand
      const stressIntensity = Math.min(1, pressurePa / 5500);
      const stressGrad = ctx.createRadialGradient(
        cx,
        brickBottomY,
        8,
        cx,
        brickBottomY + 26,
        a.brickW * 0.72 + 45
      );
      stressGrad.addColorStop(0, `rgba(5, 150, 105, ${0.22 + stressIntensity * 0.36})`);
      stressGrad.addColorStop(0.6, `rgba(16, 185, 129, ${0.08 + stressIntensity * 0.14})`);
      stressGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = stressGrad;
      ctx.fillRect(troughX, sandSurfaceY - 30, troughW, sandDepthTotal + 40);

      // Granular sand particles
      for (let i = 0; i < SAND_GRAINS.length; i++) {
        const g = SAND_GRAINS[i];
        const gx = troughX + 8 + g.x * (troughW - 16);
        const gy = sandSurfaceY - 22 + g.y * (sandDepthTotal + 18);
        ctx.fillStyle = g.shade;
        ctx.beginPath();
        ctx.arc(gx, gy, g.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Sand surface hairline
      ctx.strokeStyle = '#a87434';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(troughX + 4, sandSurfaceY);
      ctx.lineTo(leftMoundStart, sandSurfaceY);
      ctx.bezierCurveTo(
        leftMoundStart + moundSpread * 0.45,
        sandSurfaceY,
        brickLeft - 14,
        sandSurfaceY - moundH,
        brickLeft - 2,
        sandSurfaceY - moundH * 0.85
      );
      ctx.moveTo(brickRight + 2, sandSurfaceY - moundH * 0.85);
      ctx.bezierCurveTo(
        brickRight + 14,
        sandSurfaceY - moundH,
        rightMoundEnd - moundSpread * 0.45,
        sandSurfaceY,
        rightMoundEnd,
        sandSurfaceY
      );
      ctx.lineTo(troughX + troughW - 4, sandSurfaceY);
      ctx.stroke();

      // Original sand baseline dashed reference
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(troughX + 6, sandSurfaceY);
      ctx.lineTo(troughX + troughW - 6, sandSurfaceY);
      ctx.stroke();
      ctx.restore();

      // 2. Draw Clay Brick with subtle 3D isometric top bevel
      const bevelY = 14;
      const bevelX = 12;

      // Top face (3D)
      ctx.beginPath();
      ctx.moveTo(brickLeft, brickTopY);
      ctx.lineTo(brickLeft + bevelX, brickTopY - bevelY);
      ctx.lineTo(brickRight + bevelX, brickTopY - bevelY);
      ctx.lineTo(brickRight, brickTopY);
      ctx.closePath();
      ctx.fillStyle = '#dc6b4a';
      ctx.fill();
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Right side face (3D)
      ctx.beginPath();
      ctx.moveTo(brickRight, brickTopY);
      ctx.lineTo(brickRight + bevelX, brickTopY - bevelY);
      ctx.lineTo(brickRight + bevelX, brickBottomY - bevelY);
      ctx.lineTo(brickRight, brickBottomY);
      ctx.closePath();
      ctx.fillStyle = '#9a3412';
      ctx.fill();
      ctx.stroke();

      // Front clay face
      const brickGrad = ctx.createLinearGradient(brickLeft, brickTopY, brickRight, brickBottomY);
      brickGrad.addColorStop(0, '#c2410c');
      brickGrad.addColorStop(0.5, '#b43c12');
      brickGrad.addColorStop(1, '#9a3412');
      ctx.fillStyle = brickGrad;
      ctx.fillRect(brickLeft, brickTopY, a.brickW, a.brickH);
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(brickLeft, brickTopY, a.brickW, a.brickH);

      // Recessed inner frog/stamp rectangle on clay brick
      if (a.brickW > 70 && a.brickH > 46) {
        ctx.strokeStyle = 'rgba(255, 237, 213, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(brickLeft + 10, brickTopY + 10, a.brickW - 20, a.brickH - 20);
      }

      // Label inside brick
      ctx.fillStyle = '#fff7ed';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`A = ${activeAreaCm2.toFixed(1)} cm²`, cx, brickTopY + a.brickH / 2 - 4);
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#fed7aa';
      ctx.fillText(`F = ${s.forceN.toFixed(1)} N`, cx, brickTopY + a.brickH / 2 + 14);

      // 3. Applied Downward Normal Force Arrow above the brick
      const forceArrowLen = 36 + (s.forceN / 250) * 34;
      const forceTopY = Math.max(48, brickTopY - bevelY - forceArrowLen - 6);
      drawArrow(ctx, cx, forceTopY, cx, brickTopY - bevelY - 3, '#0f172a', 4, 11);

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`F = ${s.forceN.toFixed(1)} N`, cx + 12, forceTopY + forceArrowLen * 0.52);

      // 4. Concentrated Emerald Stress Vectors beneath contact area
      if (s.showVectors) {
        const arrowCount = Math.max(3, Math.min(9, Math.round(a.brickW / 24)));
        const arrowLen = Math.min(64, 18 + Math.pow(pressurePa / 817, 0.55) * 20);
        const pad = 12;
        const span = Math.max(16, a.brickW - pad * 2);

        for (let i = 0; i < arrowCount; i++) {
          const frac = arrowCount === 1 ? 0.5 : i / (arrowCount - 1);
          const ax = brickLeft + pad + frac * span;
          const pulseOffset = Math.sin(a.pulse * 3 + i * 0.5) * 2;
          drawArrow(
            ctx,
            ax,
            brickBottomY + 4,
            ax,
            Math.min(troughBottomY - 10, brickBottomY + 4 + arrowLen + pulseOffset),
            '#059669',
            2.4,
            7
          );
        }
      }

      // 5. Calibrated Acrylic Trough Outline & Depth Ruler
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(troughX, sandSurfaceY - 46);
      ctx.lineTo(troughX, troughBottomY);
      ctx.lineTo(troughX + troughW, troughBottomY);
      ctx.lineTo(troughX + troughW, sandSurfaceY - 46);
      ctx.stroke();

      // Ruler ticks on left glass wall (cm depth below original sand level)
      const pxPerCm = (troughBottomY - sandSurfaceY) / 10;
      ctx.fillStyle = '#0369a1';
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = 1.2;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      for (let cm = 0; cm <= 10; cm += 2) {
        const ry = sandSurfaceY + cm * pxPerCm;
        ctx.beginPath();
        ctx.moveTo(troughX, ry);
        ctx.lineTo(troughX + 10, ry);
        ctx.stroke();
        ctx.fillText(`${cm}`, troughX - 6, ry + 3.5);
      }

      // Indentation caliper bracket on the right of the brick
      const indentCm = (brickBottomY - sandSurfaceY) / pxPerCm;
      const caliperX = Math.min(troughX + troughW - 68, brickRight + 34);
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(caliperX, sandSurfaceY);
      ctx.lineTo(caliperX, brickBottomY);
      ctx.moveTo(caliperX - 5, sandSurfaceY);
      ctx.lineTo(caliperX + 5, sandSurfaceY);
      ctx.moveTo(caliperX - 5, brickBottomY);
      ctx.lineTo(caliperX + 5, brickBottomY);
      ctx.stroke();

      ctx.fillStyle = '#065f46';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        `${tr.m1.canvasLabels.depth}: ${indentCm.toFixed(1)} cm`,
        caliperX + 9,
        (sandSurfaceY + brickBottomY) / 2 + 4
      );

      // Trough caption at bottom
      ctx.fillStyle = '#475569';
      ctx.font = '600 12px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tr.m1.canvasLabels.sandBed, cx, height - 18);
    };

    const drawNailScene = (s: Module1State, tr: ReturnType<typeof t>) => {
      const marginX = Math.max(30, width * 0.06);
      const blockW = width - marginX * 2;
      const blockTopY = height * 0.56;
      const blockH = height - blockTopY - 46;
      const leftCx = width * 0.31;
      const rightCx = width * 0.69;

      const sharpP = s.forceN / (NAIL_AREAS_CM2.sharp / 10000);
      const bluntP = s.forceN / (NAIL_AREAS_CM2.blunt / 10000);

      const targetSharpDepth = Math.min(blockH * 0.72, 22 + (s.forceN / 250) * (blockH * 0.54));
      const targetBluntDepth = Math.min(8, 1.5 + (s.forceN / 250) * 5);

      const a = animRef.current;
      a.nailSharpDepth += (targetSharpDepth - a.nailSharpDepth) * 0.14;
      a.nailBluntDepth += (targetBluntDepth - a.nailBluntDepth) * 0.14;

      // Header
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 15px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(tr.m1.scenarios.nail, marginX, 32);
      ctx.fillStyle = '#047857';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('P_sharp = 100 × P_blunt', width - marginX, 32);

      // Active focus highlight frames
      const drawFocusFrame = (cxPos: number, active: boolean) => {
        if (!active) return;
        ctx.save();
        ctx.strokeStyle = '#059669';
        ctx.fillStyle = 'rgba(5, 150, 105, 0.05)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        const fw = Math.min(220, width * 0.36);
        ctx.beginPath();
        ctx.roundRect(cxPos - fw / 2, 48, fw, height - 88, 14);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };
      drawFocusFrame(leftCx, s.nailFocus === 'sharp');
      drawFocusFrame(rightCx, s.nailFocus === 'blunt');

      // Wooden / Cork test block
      const woodGrad = ctx.createLinearGradient(0, blockTopY, 0, blockTopY + blockH);
      woodGrad.addColorStop(0, '#d6a46e');
      woodGrad.addColorStop(0.5, '#c48d55');
      woodGrad.addColorStop(1, '#a9713b');
      ctx.fillStyle = woodGrad;
      ctx.beginPath();
      ctx.roundRect(marginX, blockTopY, blockW, blockH, 8);
      ctx.fill();
      ctx.strokeStyle = '#78481d';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Wood grain lines
      ctx.strokeStyle = 'rgba(120, 72, 29, 0.22)';
      ctx.lineWidth = 1.2;
      for (let y = blockTopY + 14; y < blockTopY + blockH - 8; y += 16) {
        ctx.beginPath();
        ctx.moveTo(marginX + 6, y);
        ctx.bezierCurveTo(
          marginX + blockW * 0.33,
          y + Math.sin(y) * 5,
          marginX + blockW * 0.66,
          y - Math.sin(y) * 5,
          marginX + blockW - 6,
          y
        );
        ctx.stroke();
      }

      // Radial stress ripples under sharp pin inside wood
      const tipY = blockTopY + a.nailSharpDepth;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(marginX, blockTopY, blockW, blockH, 8);
      ctx.clip();

      for (let r = 1; r <= 4; r++) {
        const radius = r * 18 + ((a.pulse * 12) % 18);
        ctx.strokeStyle = `rgba(5, 150, 105, ${Math.max(0, 0.55 - r * 0.12)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(leftCx, tipY, radius, 0, Math.PI);
        ctx.stroke();
      }

      // Penetration cavity for sharp pin
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(leftCx - 6, blockTopY);
      ctx.lineTo(leftCx, tipY + 2);
      ctx.lineTo(leftCx + 6, blockTopY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // LEFT: Sharp Pin (pointing down)
      const pinShaftH = 112;
      const pinTopY = tipY - pinShaftH;
      const steelGrad = ctx.createLinearGradient(leftCx - 10, 0, leftCx + 10, 0);
      steelGrad.addColorStop(0, '#64748b');
      steelGrad.addColorStop(0.45, '#f1f5f9');
      steelGrad.addColorStop(1, '#334155');
      ctx.fillStyle = steelGrad;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.5;

      // Pin head
      ctx.beginPath();
      ctx.roundRect(leftCx - 22, pinTopY, 44, 11, 3);
      ctx.fill();
      ctx.stroke();
      // Pin shaft + sharp taper
      ctx.beginPath();
      ctx.moveTo(leftCx - 6, pinTopY + 11);
      ctx.lineTo(leftCx + 6, pinTopY + 11);
      ctx.lineTo(leftCx + 5, tipY - 26);
      ctx.lineTo(leftCx, tipY);
      ctx.lineTo(leftCx - 5, tipY - 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // RIGHT: Blunt Flat-Head Nail (flat head pressing against wood)
      const bluntBottomY = blockTopY + a.nailBluntDepth;
      const bluntTopY = bluntBottomY - pinShaftH;
      ctx.fillStyle = steelGrad;
      // Flat wide base pressing on wood
      ctx.beginPath();
      ctx.roundRect(rightCx - 28, bluntBottomY - 12, 56, 12, 3);
      ctx.fill();
      ctx.stroke();
      // Shaft going up
      ctx.beginPath();
      ctx.rect(rightCx - 7, bluntTopY + 16, 14, pinShaftH - 28);
      ctx.fill();
      ctx.stroke();
      // Top cap where force pushes
      ctx.beginPath();
      ctx.roundRect(rightCx - 16, bluntTopY + 6, 32, 10, 3);
      ctx.fill();
      ctx.stroke();

      // Equal Force Arrows pressing on both
      const fLen = 32 + (s.forceN / 250) * 26;
      drawArrow(ctx, leftCx, Math.max(58, pinTopY - fLen - 4), leftCx, pinTopY - 4, '#0f172a', 3.5, 10);
      drawArrow(ctx, rightCx, Math.max(58, bluntTopY - fLen + 2), rightCx, bluntTopY + 2, '#0f172a', 3.5, 10);

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`F = ${s.forceN.toFixed(1)} N`, leftCx, Math.max(52, pinTopY - fLen - 10));
      ctx.fillText(`F = ${s.forceN.toFixed(1)} N`, rightCx, Math.max(52, bluntTopY - fLen - 4));

      // Emerald Stress Vectors
      if (s.showVectors) {
        // Concentrated high-intensity arrows under sharp tip
        drawArrow(ctx, leftCx, tipY + 4, leftCx, Math.min(blockTopY + blockH - 12, tipY + 56), '#059669', 3.5, 9);
        drawArrow(ctx, leftCx - 6, tipY + 4, leftCx - 16, Math.min(blockTopY + blockH - 14, tipY + 42), '#059669', 2.2, 7);
        drawArrow(ctx, leftCx + 6, tipY + 4, leftCx + 16, Math.min(blockTopY + blockH - 14, tipY + 42), '#059669', 2.2, 7);

        // Spread-out short low-intensity arrows under blunt flat head
        for (let i = -2; i <= 2; i++) {
          const bx = rightCx + i * 11;
          drawArrow(ctx, bx, bluntBottomY + 4, bx, bluntBottomY + 20, '#10b981', 1.8, 5);
        }
      }

      // Labels & live pressures below each apparatus
      const sharpFmt = formatPressure(sharpP);
      const bluntFmt = formatPressure(bluntP);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 13px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(tr.m1.canvasLabels.sharpTip, leftCx, blockTopY + blockH - 34);
      ctx.fillText(tr.m1.canvasLabels.bluntHead, rightCx, blockTopY + blockH - 34);

      ctx.fillStyle = '#065f46';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText(`A = 0.2 mm² · ${sharpFmt.value} ${sharpFmt.unit}`, leftCx, blockTopY + blockH - 14);
      ctx.fillText(`A = 20 mm² · ${bluntFmt.value} ${bluntFmt.unit}`, rightCx, blockTopY + blockH - 14);

      ctx.fillStyle = '#475569';
      ctx.font = '600 12px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(tr.m1.canvasLabels.woodBlock, width * 0.5, height - 16);
    };

    const drawSnowshoeScene = (s: Module1State, tr: ReturnType<typeof t>) => {
      const marginX = Math.max(30, width * 0.06);
      const bedW = width - marginX * 2;
      const snowTopY = height * 0.56;
      const snowBottomY = height - 44;
      const snowH = snowBottomY - snowTopY;
      const leftCx = width * 0.31;
      const rightCx = width * 0.69;

      const shoeP = s.forceN / (SHOE_AREAS_CM2.snowshoe / 10000);
      const heelP = s.forceN / (SHOE_AREAS_CM2.heel / 10000);

      const targetShoeDepth = Math.min(18, 3 + (s.forceN / 250) * 12);
      const targetHeelDepth = Math.min(snowH * 0.78, 28 + (s.forceN / 250) * (snowH * 0.52));

      const a = animRef.current;
      a.snowshoeDepth += (targetShoeDepth - a.snowshoeDepth) * 0.14;
      a.heelDepth += (targetHeelDepth - a.heelDepth) * 0.14;

      // Title
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 15px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(tr.m1.scenarios.snowshoe, marginX, 32);
      ctx.fillStyle = '#047857';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('P_heel = 300 × P_snowshoe', width - marginX, 32);

      // Focus highlights
      const drawFocus = (cxPos: number, active: boolean) => {
        if (!active) return;
        ctx.save();
        ctx.strokeStyle = '#059669';
        ctx.fillStyle = 'rgba(5, 150, 105, 0.05)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        const fw = Math.min(230, width * 0.38);
        ctx.beginPath();
        ctx.roundRect(cxPos - fw / 2, 48, fw, height - 88, 14);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };
      drawFocus(leftCx, s.shoeFocus === 'snowshoe');
      drawFocus(rightCx, s.shoeFocus === 'heel');

      // Deformable Snow Bed
      const shoeHalfW = 74;
      const heelHalfW = 10;
      const shoeBottomY = snowTopY + a.snowshoeDepth;
      const heelBottomY = snowTopY + a.heelDepth;

      ctx.beginPath();
      ctx.moveTo(marginX, snowBottomY);
      ctx.lineTo(marginX, snowTopY);
      ctx.lineTo(leftCx - shoeHalfW - 18, snowTopY);
      ctx.quadraticCurveTo(leftCx - shoeHalfW - 4, snowTopY, leftCx - shoeHalfW, shoeBottomY);
      ctx.lineTo(leftCx + shoeHalfW, shoeBottomY);
      ctx.quadraticCurveTo(leftCx + shoeHalfW + 4, snowTopY, leftCx + shoeHalfW + 18, snowTopY);
      ctx.lineTo(rightCx - heelHalfW - 18, snowTopY);
      ctx.lineTo(rightCx - heelHalfW, heelBottomY);
      ctx.lineTo(rightCx + heelHalfW, heelBottomY);
      ctx.lineTo(rightCx + heelHalfW + 18, snowTopY);
      ctx.lineTo(marginX + bedW, snowTopY);
      ctx.lineTo(marginX + bedW, snowBottomY);
      ctx.closePath();

      const snowGrad = ctx.createLinearGradient(0, snowTopY, 0, snowBottomY);
      snowGrad.addColorStop(0, '#f0f9ff');
      snowGrad.addColorStop(0.5, '#dbeafe');
      snowGrad.addColorStop(1, '#bfdbfe');
      ctx.fillStyle = snowGrad;
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.stroke();

      // LEFT: Wide Snowshoe
      ctx.fillStyle = '#0f766e';
      ctx.strokeStyle = '#134e4a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(leftCx - shoeHalfW, shoeBottomY - 12, shoeHalfW * 2, 12, 6);
      ctx.fill();
      ctx.stroke();

      // Boot sitting on snowshoe
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(leftCx - 30, shoeBottomY - 58, 52, 46, [10, 10, 3, 3]);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(leftCx + 10, shoeBottomY - 34, 34, 22, [4, 12, 3, 3]);
      ctx.fill();

      // RIGHT: Narrow Heel
      ctx.fillStyle = '#be123c';
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = 1.8;
      // Narrow stiletto spike
      ctx.beginPath();
      ctx.moveTo(rightCx - 7, heelBottomY - 62);
      ctx.lineTo(rightCx + 7, heelBottomY - 62);
      ctx.lineTo(rightCx + 4, heelBottomY);
      ctx.lineTo(rightCx - 4, heelBottomY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Upper shoe silhouette
      ctx.beginPath();
      ctx.moveTo(rightCx - 12, heelBottomY - 62);
      ctx.lineTo(rightCx + 44, heelBottomY - 36);
      ctx.quadraticCurveTo(rightCx + 62, heelBottomY - 26, rightCx + 42, heelBottomY - 22);
      ctx.lineTo(rightCx + 10, heelBottomY - 40);
      ctx.lineTo(rightCx - 12, heelBottomY - 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Force Arrows
      const fLen = 30 + (s.forceN / 250) * 26;
      drawArrow(ctx, leftCx, Math.max(58, shoeBottomY - 62 - fLen), leftCx, shoeBottomY - 62, '#0f172a', 3.5, 10);
      drawArrow(ctx, rightCx, Math.max(58, heelBottomY - 68 - fLen), rightCx, heelBottomY - 68, '#0f172a', 3.5, 10);

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`F = ${s.forceN.toFixed(1)} N`, leftCx, Math.max(52, shoeBottomY - 68 - fLen));
      ctx.fillText(`F = ${s.forceN.toFixed(1)} N`, rightCx, Math.max(52, heelBottomY - 74 - fLen));

      // Emerald Stress Arrows
      if (s.showVectors) {
        for (let i = -3; i <= 3; i++) {
          const sx = leftCx + i * 20;
          drawArrow(ctx, sx, shoeBottomY + 4, sx, shoeBottomY + 20, '#10b981', 1.8, 5);
        }
        drawArrow(ctx, rightCx, heelBottomY + 4, rightCx, Math.min(snowBottomY - 10, heelBottomY + 46), '#059669', 3.4, 9);
        drawArrow(ctx, rightCx - 5, heelBottomY + 4, rightCx - 15, Math.min(snowBottomY - 12, heelBottomY + 34), '#059669', 2, 6);
        drawArrow(ctx, rightCx + 5, heelBottomY + 4, rightCx + 15, Math.min(snowBottomY - 12, heelBottomY + 34), '#059669', 2, 6);
      }

      // Readouts
      const shoeFmt = formatPressure(shoeP);
      const heelFmt = formatPressure(heelP);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 13px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(tr.m1.canvasLabels.snowshoe, leftCx, snowBottomY - 34);
      ctx.fillText(tr.m1.canvasLabels.narrowHeel, rightCx, snowBottomY - 34);

      ctx.fillStyle = '#065f46';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText(`450 cm² · ${shoeFmt.value} ${shoeFmt.unit}`, leftCx, snowBottomY - 14);
      ctx.fillText(`1.5 cm² · ${heelFmt.value} ${heelFmt.unit}`, rightCx, snowBottomY - 14);

      ctx.fillStyle = '#475569';
      ctx.font = '600 12px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(tr.m1.canvasLabels.snowSurface, width * 0.5, height - 16);
    };

    const render = () => {
      animRef.current.pulse += 0.04;
      drawGridBackground();
      const s = stateRef.current;
      const tr = t(langRef.current);

      if (s.scenario === 'brick') {
        drawBrickScene(s, tr);
      } else if (s.scenario === 'nail') {
        drawNailScene(s, tr);
      } else {
        drawSnowshoeScene(s, tr);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const normX = x / rect.width;

    if (state.scenario === 'brick') {
      const order: Module1State['brickOrientation'][] = ['flat', 'side', 'upright'];
      const next = order[(order.indexOf(state.brickOrientation) + 1) % order.length];
      onSelectBrickOrientation(next);
    } else if (state.scenario === 'nail') {
      onSelectNailFocus(normX < 0.5 ? 'sharp' : 'blunt');
    } else {
      onSelectShoeFocus(normX < 0.5 ? 'snowshoe' : 'heel');
    }
  };

  return (
    <div className="relative w-full h-full min-h-[480px] rounded-2xl overflow-hidden bg-white border border-sky-200 shadow-sm">
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        className="block w-full h-full cursor-pointer"
        aria-label="Module 1 Pressure and Contact Area Interactive Canvas"
      />
    </div>
  );
};
