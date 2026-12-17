import React, { useEffect, useRef } from 'react';
import {
  EGG_SPECS,
  Language,
  MATERIALS,
  MaterialId,
  Module2State,
} from '../types/physics';
import { t } from '../i18n/translations';

interface Module2CanvasProps {
  state: Module2State;
  lang: Language;
  onSelectMaterial: (id: MaterialId) => void;
  onTriggerDrop: () => void;
}

interface SaltParticle {
  x: number;
  y: number;
  vy: number;
  size: number;
  alpha: number;
}

interface RackHitbox {
  id: MaterialId;
  x: number;
  y: number;
  w: number;
  h: number;
}

function drawVectorArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y1: number,
  y2: number,
  color: string,
  label: string,
  labelSide: 'left' | 'right'
) {
  const dir = y2 > y1 ? 1 : -1;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y1);
  ctx.lineTo(x, y2);
  ctx.stroke();

  const hs = 7;
  ctx.beginPath();
  ctx.moveTo(x, y2);
  ctx.lineTo(x - hs * 0.7, y2 - dir * hs);
  ctx.lineTo(x + hs * 0.7, y2 - dir * hs);
  ctx.closePath();
  ctx.fill();

  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.textAlign = labelSide === 'left' ? 'right' : 'left';
  ctx.fillText(label, x + (labelSide === 'left' ? -8 : 8), (y1 + y2) / 2 + 4);
  ctx.restore();
}

export const Module2Canvas: React.FC<Module2CanvasProps> = ({
  state,
  lang,
  onSelectMaterial,
  onTriggerDrop,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const langRef = useRef(lang);
  const rackHitboxesRef = useRef<RackHitbox[]>([]);

  // Physics & animation state for both experiments
  const simRef = useRef({
    time: 0,
    panDepress: 6,
    displayedMassKg: 7.87,
    // Egg physics in normalized beaker depth [0 = above meniscus, 0.22 = surface, 1.0 = bottom]
    freshY: 0.85,
    freshVy: 0,
    rottenY: 0.26,
    rottenVy: 0,
    lastDropTrigger: -1,
    lastLiquidDensity: 1000,
    saltParticles: [] as SaltParticle[],
    splashWave: 0,
  });

  useEffect(() => {
    const prev = stateRef.current;
    stateRef.current = state;

    // Spawn falling salt crystals when liquid density rises
    if (state.experiment === 'egg' && state.liquidDensityKgM3 > prev.liquidDensityKgM3) {
      const count = Math.min(28, Math.ceil((state.liquidDensityKgM3 - prev.liquidDensityKgM3) * 0.6));
      for (let i = 0; i < count; i++) {
        simRef.current.saltParticles.push({
          x: 0.15 + Math.random() * 0.7,
          y: -0.05 - Math.random() * 0.12,
          vy: 0.25 + Math.random() * 0.25,
          size: 2 + Math.random() * 2.2,
          alpha: 0.95,
        });
      }
    }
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
    let lastTime = performance.now();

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

    const drawGrid = () => {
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
    };

    const drawMaterialCube = (
      cx: number,
      bottomY: number,
      sidePx: number,
      matId: MaterialId,
      density: number,
      showParticles: boolean,
      labelText: string
    ) => {
      const spec = MATERIALS.find((m) => m.id === matId);
      const baseColor = spec?.color ?? '#10b981';
      const accentColor = spec?.accentColor ?? '#6ee7b7';
      const strokeColor = spec?.strokeColor ?? '#047857';

      const dx = sidePx * 0.24;
      const dy = sidePx * 0.18;
      const left = cx - sidePx / 2;
      const top = bottomY - sidePx;

      // Top isometric face
      ctx.beginPath();
      ctx.moveTo(left, top);
      ctx.lineTo(left + dx, top - dy);
      ctx.lineTo(left + sidePx + dx, top - dy);
      ctx.lineTo(left + sidePx, top);
      ctx.closePath();
      ctx.fillStyle = accentColor;
      ctx.fill();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Right isometric face
      ctx.beginPath();
      ctx.moveTo(left + sidePx, top);
      ctx.lineTo(left + sidePx + dx, top - dy);
      ctx.lineTo(left + sidePx + dx, bottomY - dy);
      ctx.lineTo(left + sidePx, bottomY);
      ctx.closePath();
      ctx.fillStyle = strokeColor;
      ctx.globalAlpha = 0.78;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();

      // Front face
      const grad = ctx.createLinearGradient(left, top, left + sidePx, bottomY);
      grad.addColorStop(0, accentColor);
      grad.addColorStop(0.55, baseColor);
      grad.addColorStop(1, baseColor);
      ctx.fillStyle = grad;
      ctx.fillRect(left, top, sidePx, sidePx);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(left, top, sidePx, sidePx);

      // Material texture details or particle packing dots
      if (showParticles) {
        const normD = Math.min(1, Math.pow(density / 19300, 0.45));
        const gridN = Math.max(3, Math.min(10, Math.round(3 + normD * 7)));
        const pad = 12;
        const step = (sidePx - pad * 2) / Math.max(1, gridN - 1);
        ctx.fillStyle =
          matId === 'iron' || matId === 'gold' ? 'rgba(15, 23, 42, 0.55)' : 'rgba(15, 23, 42, 0.38)';
        for (let r = 0; r < gridN; r++) {
          for (let c = 0; c < gridN; c++) {
            ctx.beginPath();
            ctx.arc(left + pad + c * step, top + pad + r * step, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (matId === 'ice' || matId === 'water') {
        // Glassy sheen lines
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(left + 12, top + 28);
        ctx.lineTo(left + 28, top + 12);
        ctx.moveTo(left + 14, top + 46);
        ctx.lineTo(left + 46, top + 14);
        ctx.stroke();
      }

      // Dimension callout along cube edge
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 12px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(labelText, cx, top - dy - 10);
    };

    const drawComparatorScene = (s: Module2State, tr: ReturnType<typeof t>) => {
      const sim = simRef.current;
      const isCustom = s.selectedMaterial === 'custom';
      const spec = MATERIALS.find((m) => m.id === s.selectedMaterial);

      const volumeCm3 = isCustom ? s.customVolumeCm3 : 1000;
      const density = isCustom
        ? s.customMassKg / (volumeCm3 / 1_000_000)
        : spec?.densityKgM3 ?? 1000;
      const massKg = isCustom ? s.customMassKg : density * (volumeCm3 / 1_000_000);

      // Smoothly animate scale depression & LCD readout
      const targetDepress = Math.min(20, 2 + Math.pow(massKg / 19.3, 0.65) * 18);
      sim.panDepress += (targetDepress - sim.panDepress) * 0.14;
      sim.displayedMassKg += (massKg - sim.displayedMassKg) * 0.18;

      const splitX = width * 0.56;

      // Scene Title
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 15px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(tr.m2.experiments.comparator, 26, 32);

      // LEFT ZONE: Digital Precision Lab Scale
      const scaleCx = splitX * 0.52;
      const baseBottomY = height - 42;
      const baseH = 92;
      const baseW = Math.min(250, splitX - 54);
      const baseTopY = baseBottomY - baseH;
      const panY = baseTopY - 24 + sim.panDepress;
      const panW = baseW * 0.86;

      // Scale table surface shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
      ctx.beginPath();
      ctx.ellipse(scaleCx, baseBottomY + 4, baseW * 0.54, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Scale neck / load cell piston
      ctx.fillStyle = '#64748b';
      ctx.fillRect(scaleCx - 16, panY + 6, 32, baseTopY - panY);

      // Stainless weighing pan
      const panGrad = ctx.createLinearGradient(scaleCx - panW / 2, panY, scaleCx + panW / 2, panY);
      panGrad.addColorStop(0, '#94a3b8');
      panGrad.addColorStop(0.5, '#f1f5f9');
      panGrad.addColorStop(1, '#64748b');
      ctx.fillStyle = panGrad;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(scaleCx - panW / 2, panY, panW, 11, 5);
      ctx.fill();
      ctx.stroke();

      // Scale main body
      const bodyGrad = ctx.createLinearGradient(0, baseTopY, 0, baseBottomY);
      bodyGrad.addColorStop(0, '#f8fafc');
      bodyGrad.addColorStop(1, '#e2e8f0');
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(scaleCx - baseW / 2, baseTopY, baseW, baseH, 14);
      ctx.fill();
      ctx.stroke();

      // Digital LCD Screen inside scale body
      const lcdW = baseW - 36;
      const lcdH = 48;
      const lcdX = scaleCx - lcdW / 2;
      const lcdY = baseTopY + 18;
      ctx.fillStyle = '#064e3b';
      ctx.beginPath();
      ctx.roundRect(lcdX, lcdY, lcdW, lcdH, 8);
      ctx.fill();
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // LCD Mass readout
      ctx.fillStyle = '#a7f3d0';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${sim.displayedMassKg.toFixed(2)} kg`, scaleCx, lcdY + 24);
      ctx.fillStyle = '#6ee7b7';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText(
        `${Math.round(sim.displayedMassKg * 1000).toLocaleString('en-US')} g  ·  V = ${volumeCm3} cm³`,
        scaleCx,
        lcdY + 41
      );

      // Scale caption
      ctx.fillStyle = '#475569';
      ctx.font = '600 11px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tr.m2.canvasLabels.digitalScale, scaleCx, baseBottomY - 8);

      // Material cube sitting on the pan
      const sideScale = Math.cbrt(volumeCm3 / 1000);
      const cubeSide = Math.max(72, Math.min(132, 108 * sideScale));
      const matName = isCustom
        ? tr.m2.customMaterial
        : langRef.current === 'bn'
          ? spec!.nameBn
          : spec!.nameEn;
      drawMaterialCube(
        scaleCx,
        panY,
        cubeSide,
        s.selectedMaterial,
        density,
        s.showParticlesOrCutaway,
        `${matName} (${Math.round(density)} kg/m³)`
      );

      // RIGHT ZONE: Side-by-Side Equal-Volume (1000 cm³) Material Rack
      const rackX = splitX + 10;
      const rackW = width - rackX - 24;
      const rackTopY = 58;
      const rackH = height - 88;

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(rackX, rackTopY, rackW, rackH, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 13px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(tr.m2.canvasLabels.equalVolTitle, rackX + 14, rackTopY + 26);

      const hitboxes: RackHitbox[] = [];
      const rowStartY = rackTopY + 42;
      const rowH = (rackH - 54) / MATERIALS.length;

      MATERIALS.forEach((m, idx) => {
        const ry = rowStartY + idx * rowH;
        const isSelected = s.selectedMaterial === m.id;
        const itemMassKg = m.densityKgM3 * 0.001; // for 1000 cm^3

        hitboxes.push({ id: m.id, x: rackX + 8, y: ry + 2, w: rackW - 16, h: rowH - 6 });

        if (isSelected) {
          ctx.fillStyle = '#ecfdf5';
          ctx.strokeStyle = '#059669';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(rackX + 8, ry + 2, rackW - 16, rowH - 6, 9);
          ctx.fill();
          ctx.stroke();
        }

        // Mini cube icon
        const boxSize = Math.min(26, rowH - 18);
        const bx = rackX + 18;
        const by = ry + (rowH - boxSize) / 2 - 2;
        ctx.fillStyle = m.color;
        ctx.strokeStyle = m.strokeColor;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(bx, by, boxSize, boxSize, 4);
        ctx.fill();
        ctx.stroke();

        // Name & bar
        const textX = bx + boxSize + 12;
        const barMaxW = Math.max(40, rackW - (textX - rackX) - 24);
        ctx.fillStyle = '#0f172a';
        ctx.font = '700 12px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(langRef.current === 'bn' ? m.nameBn : m.nameEn, textX, ry + rowH * 0.42);

        ctx.fillStyle = '#047857';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`${itemMassKg.toFixed(2)} kg`, rackX + rackW - 16, ry + rowH * 0.42);

        // Scaled mass bar (sqrt scale so Cork 0.24 kg and Gold 19.3 kg are both clearly legible)
        const barY = ry + rowH * 0.62;
        const barH = 7;
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.roundRect(textX, barY, barMaxW, barH, 4);
        ctx.fill();

        const barW = Math.max(8, Math.pow(itemMassKg / 19.3, 0.5) * barMaxW);
        ctx.fillStyle = isSelected ? '#059669' : '#0284c7';
        ctx.beginPath();
        ctx.roundRect(textX, barY, barW, barH, 4);
        ctx.fill();
      });

      rackHitboxesRef.current = hitboxes;
    };

    const stepEggPhysics = (dt: number, s: Module2State) => {
      const sim = simRef.current;

      // Reset eggs to drop from above when dropTrigger increments
      if (sim.lastDropTrigger !== s.dropTrigger) {
        sim.lastDropTrigger = s.dropTrigger;
        sim.freshY = 0.05;
        sim.freshVy = 0.2;
        sim.rottenY = 0.05;
        sim.rottenVy = 0.2;
        sim.splashWave = 1.0;
      }

      const surfaceY = 0.22; // normalized water surface height
      const eggHalfH = 0.075;
      const bottomLimit = 0.90;

      const updateOneEgg = (y: number, vy: number, rhoEgg: number) => {
        // Compute fraction of egg submerged below water surface
        const topOfEgg = y - eggHalfH;
        const botOfEgg = y + eggHalfH;
        let subFrac = 0;
        if (botOfEgg > surfaceY) {
          subFrac = Math.min(1, (botOfEgg - surfaceY) / (2 * eggHalfH));
        }
        // Net vertical acceleration (downward positive): g * (1 - (rho_liq / rho_egg) * subFrac)
        const gSim = 1.85;
        const accel = gSim * (1 - (s.liquidDensityKgM3 / rhoEgg) * subFrac);

        // Drag is stronger in fluid than in air
        const drag = subFrac > 0 ? 3.8 * subFrac + 0.4 : 0.35;
        let nextVy = vy + (accel - drag * vy) * dt;
        let nextY = y + nextVy * dt;

        // Splash ripple when crossing meniscus downward
        if (y < surfaceY && nextY >= surfaceY && nextVy > 0.25) {
          sim.splashWave = Math.min(1.4, sim.splashWave + 0.7);
        }

        // Bottom glass floor collision
        if (nextY > bottomLimit) {
          nextY = bottomLimit;
          if (nextVy > 0) nextVy = -nextVy * 0.18;
        }
        // Top ceiling guard
        if (nextY < 0.04) {
          nextY = 0.04;
          if (nextVy < 0) nextVy = 0;
        }
        return { y: nextY, vy: nextVy, topOfEgg, subFrac };
      };

      const fresh = updateOneEgg(sim.freshY, sim.freshVy, EGG_SPECS.freshDensity);
      sim.freshY = fresh.y;
      sim.freshVy = fresh.vy;

      const rotten = updateOneEgg(sim.rottenY, sim.rottenVy, EGG_SPECS.rottenDensity);
      sim.rottenY = rotten.y;
      sim.rottenVy = rotten.vy;

      sim.splashWave *= Math.pow(0.25, dt);

      // Step falling salt particles
      for (let i = sim.saltParticles.length - 1; i >= 0; i--) {
        const p = sim.saltParticles[i];
        p.y += p.vy * dt;
        p.alpha -= dt * 0.48;
        if (p.alpha <= 0 || p.y > 0.95) {
          sim.saltParticles.splice(i, 1);
        }
      }
    };

    const drawEggShape = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      isRotten: boolean,
      showCutaway: boolean
    ) => {
      ctx.save();
      ctx.translate(cx, cy);

      // Authentic ovoid egg contour
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.1) {
        const taper = 1 - 0.16 * Math.sin(a); // slightly narrower on one pole
        const px = Math.cos(a) * rx * taper;
        const py = Math.sin(a) * ry;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const grad = ctx.createRadialGradient(-rx * 0.3, -ry * 0.25, 4, 0, 0, ry * 1.2);
      if (isRotten) {
        grad.addColorStop(0, '#fefce8');
        grad.addColorStop(0.65, '#e7e5d0');
        grad.addColorStop(1, '#c4b998');
      } else {
        grad.addColorStop(0, '#fff7ed');
        grad.addColorStop(0.65, '#f5d0a9');
        grad.addColorStop(1, '#d49a6a');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = isRotten ? '#857756' : '#9a5b32';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Internal cutaway showing yolk or gas pocket
      if (showCutaway) {
        ctx.save();
        ctx.clip();
        if (isRotten) {
          // Large internal gas pocket at top of rotten egg
          ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 2]);
          ctx.beginPath();
          ctx.ellipse(0, -ry * 0.48, rx * 0.72, ry * 0.38, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          // Shrunken dark yolk
          ctx.fillStyle = 'rgba(180, 150, 60, 0.55)';
          ctx.beginPath();
          ctx.arc(0, ry * 0.2, rx * 0.36, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Fresh dense yolk + tiny air cell
          ctx.fillStyle = 'rgba(245, 158, 11, 0.52)';
          ctx.beginPath();
          ctx.arc(0, 4, rx * 0.46, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    };

    const drawEggScene = (s: Module2State, tr: ReturnType<typeof t>) => {
      const sim = simRef.current;

      // Header
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 15px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(tr.m2.experiments.egg, 26, 32);

      const saltPct = Math.round(
        ((s.liquidDensityKgM3 - EGG_SPECS.minLiquidDensity) /
          (EGG_SPECS.maxLiquidDensity - EGG_SPECS.minLiquidDensity)) *
          100
      );
      ctx.fillStyle = '#047857';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(
        `ρ_liq = ${s.liquidDensityKgM3} kg/m³ (${tr.m2.canvasLabels.saltLevel}: ${saltPct}%)`,
        width - 26,
        32
      );

      // Beaker geometry
      const beakerW = Math.min(430, width - 90);
      const beakerX = (width - beakerW) / 2;
      const beakerTopY = 74;
      const beakerBottomY = height - 52;
      const beakerH = beakerBottomY - beakerTopY;
      const surfaceY = beakerTopY + beakerH * 0.22;

      // Salinity color blend (0 = sky blue water, 1 = rich Dead Sea emerald-teal brine)
      const salNorm =
        (s.liquidDensityKgM3 - EGG_SPECS.minLiquidDensity) /
        (EGG_SPECS.maxLiquidDensity - EGG_SPECS.minLiquidDensity);
      const topR = Math.round(125 - salNorm * 45);
      const topG = Math.round(211 - salNorm * 10);
      const topB = Math.round(252 - salNorm * 58);
      const botR = Math.round(14 - salNorm * 4);
      const botG = Math.round(165 - salNorm * 22);
      const botB = Math.round(233 - salNorm * 85);

      // Draw liquid body with gentle meniscus wave
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(beakerX + 4, beakerBottomY - 4);
      ctx.lineTo(beakerX + 4, surfaceY);
      const waveAmp = 2.5 + sim.splashWave * 7;
      for (let wx = 0; wx <= beakerW - 8; wx += 10) {
        const wy = surfaceY + Math.sin(sim.time * 3.5 + wx * 0.035) * waveAmp;
        ctx.lineTo(beakerX + 4 + wx, wy);
      }
      ctx.lineTo(beakerX + beakerW - 4, beakerBottomY - 4);
      ctx.closePath();

      const liqGrad = ctx.createLinearGradient(0, surfaceY, 0, beakerBottomY);
      liqGrad.addColorStop(0, `rgba(${topR}, ${topG}, ${topB}, 0.48)`);
      liqGrad.addColorStop(1, `rgba(${botR}, ${botG}, ${botB}, 0.72)`);
      ctx.fillStyle = liqGrad;
      ctx.fill();

      // Suspended salt sparkles proportional to salinity
      if (salNorm > 0.04) {
        const sparkleCount = Math.round(salNorm * 65);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        for (let i = 0; i < sparkleCount; i++) {
          const sx = beakerX + 14 + (((i * 97) % 100) / 100) * (beakerW - 28);
          const sy =
            surfaceY +
            16 +
            ((((i * 53 + Math.sin(sim.time + i) * 3) % 100) + 100) % 100) /
              100 *
              (beakerH * 0.72);
          ctx.beginPath();
          ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Falling dissolving salt crystals
      for (const p of sim.saltParticles) {
        const px = beakerX + p.x * beakerW;
        const py = beakerTopY + p.y * beakerH;
        ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
        ctx.strokeStyle = `rgba(148, 163, 184, ${p.alpha * 0.6})`;
        ctx.fillRect(px, py, p.size, p.size);
        ctx.strokeRect(px, py, p.size, p.size);
      }

      // Draw Fresh Egg (Left) and Rotten Egg (Right)
      const freshCx = beakerX + beakerW * 0.31;
      const rottenCx = beakerX + beakerW * 0.69;
      const freshCy = beakerTopY + sim.freshY * beakerH;
      const rottenCy = beakerTopY + sim.rottenY * beakerH;
      const eggRx = 28;
      const eggRy = 38;

      drawEggShape(ctx, freshCx, freshCy, eggRx, eggRy, false, s.showParticlesOrCutaway);
      drawEggShape(ctx, rottenCx, rottenCy, eggRx, eggRy, true, s.showParticlesOrCutaway);

      // Force Vectors (Weight W down vs Buoyancy F_b up)
      const freshFbLen = Math.min(54, 24 * (s.liquidDensityKgM3 / EGG_SPECS.freshDensity));
      const rottenFbLen = Math.min(54, 24 * (s.liquidDensityKgM3 / EGG_SPECS.rottenDensity));
      drawVectorArrow(ctx, freshCx - eggRx - 10, freshCy, freshCy + 34, '#0f172a', 'W', 'left');
      drawVectorArrow(ctx, freshCx - eggRx - 10, freshCy, freshCy - freshFbLen, '#059669', 'F_b', 'left');

      drawVectorArrow(ctx, rottenCx + eggRx + 10, rottenCy, rottenCy + 30, '#0f172a', 'W', 'right');
      drawVectorArrow(ctx, rottenCx + eggRx + 10, rottenCy, rottenCy - rottenFbLen, '#059669', 'F_b', 'right');

      // Labels directly on/near eggs
      const freshFloats = s.liquidDensityKgM3 >= EGG_SPECS.freshDensity;
      ctx.textAlign = 'center';
      ctx.font = '700 12px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(tr.m2.canvasLabels.freshEgg, freshCx, freshCy + eggRy + 16);
      ctx.fillText(tr.m2.canvasLabels.rottenEgg, rottenCx, rottenCy + eggRy + 16);

      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillStyle = freshFloats ? '#047857' : '#be123c';
      ctx.fillText(
        `1030 kg/m³ · ${freshFloats ? tr.m2.canvasLabels.floating : tr.m2.canvasLabels.sunk}`,
        freshCx,
        freshCy + eggRy + 31
      );
      ctx.fillStyle = '#047857';
      ctx.fillText(
        `920 kg/m³ · ${tr.m2.canvasLabels.floating}`,
        rottenCx,
        rottenCy + eggRy + 31
      );

      // Beaker Glass Rim & Graduation Ticks
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(beakerX - 8, beakerTopY);
      ctx.lineTo(beakerX, beakerTopY + 10);
      ctx.lineTo(beakerX, beakerBottomY - 12);
      ctx.quadraticCurveTo(beakerX, beakerBottomY, beakerX + 12, beakerBottomY);
      ctx.lineTo(beakerX + beakerW - 12, beakerBottomY);
      ctx.quadraticCurveTo(beakerX + beakerW, beakerBottomY, beakerX + beakerW, beakerBottomY - 12);
      ctx.lineTo(beakerX + beakerW, beakerTopY + 10);
      ctx.lineTo(beakerX + beakerW + 8, beakerTopY);
      ctx.stroke();

      // Graduation marks along left wall (mL)
      ctx.strokeStyle = '#0369a1';
      ctx.fillStyle = '#0369a1';
      ctx.lineWidth = 1.4;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      for (let ml = 200; ml <= 1000; ml += 200) {
        const frac = 1 - ml / 1150;
        const gy = beakerTopY + frac * beakerH;
        ctx.beginPath();
        ctx.moveTo(beakerX, gy);
        ctx.lineTo(beakerX + 12, gy);
        ctx.stroke();
        ctx.fillText(`${ml} mL`, beakerX - 6, gy + 3);
      }

      // Caption at bottom
      ctx.fillStyle = '#475569';
      ctx.font = '600 12px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tr.m2.canvasLabels.beakerTitle, width * 0.5, height - 18);
    };

    const render = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      simRef.current.time += dt;

      drawGrid();
      const s = stateRef.current;
      const tr = t(langRef.current);

      if (s.experiment === 'comparator') {
        drawComparatorScene(s, tr);
      } else {
        stepEggPhysics(dt, s);
        drawEggScene(s, tr);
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
    const y = e.clientY - rect.top;

    if (state.experiment === 'comparator') {
      for (const box of rackHitboxesRef.current) {
        if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
          onSelectMaterial(box.id);
          return;
        }
      }
    } else {
      onTriggerDrop();
    }
  };

  return (
    <div className="relative w-full h-full min-h-[480px] rounded-2xl overflow-hidden bg-white border border-sky-200 shadow-sm">
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        className="block w-full h-full cursor-pointer"
        aria-label="Module 2 Density and Buoyancy Interactive Canvas"
      />
    </div>
  );
};
