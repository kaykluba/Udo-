import React, { useEffect, useMemo, useRef } from 'react';
import { useWellness } from '../../context/WellnessContext';
import { BreathingPattern, BreathingVisualMode } from '../../types/wellness';
import {
  computeBreathingFrameMetrics,
  ELEMENTAL_THEME_META,
  getBreathingPhaseAtSecond,
} from '../../utils/wellnessLogic';
import {
  getRosePetalPalette,
  ProjectedPoint2D,
  projectRosePetals,
  projectRoseSepals,
  RosePetalPalette,
} from '../../utils/roseGeometry';

interface BreathworkVisualizerProps {
  pattern: BreathingPattern;
  visualMode: BreathingVisualMode;
  isRunning: boolean;
  noHoldMode: boolean;
  elapsedAnchorSeconds: number;
  resetToken: string;
  displayOverride?: {
    centerText: string;
    subLabel?: string;
    bloom01?: number;
  };
}

interface FlowerCircleCoord {
  cx: number;
  cy: number;
  key: string;
}

/**
 * Generates the sacred Flower of Life overlapping circle centers inside radius R = 3 * r
 * so clipping to R yields complete outer petal arcs right up to the boundary ring.
 */
function buildFlowerOfLifeCircles(center: number, r: number): FlowerCircleCoord[] {
  const circles: FlowerCircleCoord[] = [{ cx: center, cy: center, key: 'fol-0' }];
  const addRing = (dist: number, count: number, offsetDeg: number, prefix: string) => {
    for (let i = 0; i < count; i++) {
      const rad = ((offsetDeg + (360 / count) * i) * Math.PI) / 180;
      circles.push({
        cx: Number((center + dist * Math.cos(rad)).toFixed(2)),
        cy: Number((center + dist * Math.sin(rad)).toFixed(2)),
        key: `${prefix}-${i}`,
      });
    }
  };

  addRing(r, 6, 0, 'fol-r1');
  addRing(Math.sqrt(3) * r, 6, 30, 'fol-r2a');
  addRing(2 * r, 6, 0, 'fol-r2b');
  // Outer rim seed circles (clipped by boundary circle R = 3 * r)
  addRing(3 * r, 6, 0, 'fol-r3a');
  addRing(Math.sqrt(7) * r, 6, 19.1066, 'fol-r3b');
  addRing(Math.sqrt(7) * r, 6, -19.1066, 'fol-r3c');

  return circles;
}

function traceSmoothClosedPolygon(ctx: CanvasRenderingContext2D, pts: ProjectedPoint2D[]) {
  if (pts.length < 3) return;
  ctx.beginPath();
  const last = pts[pts.length - 1];
  const first = pts[0];
  ctx.moveTo((last.x + first.x) * 0.5, (last.y + first.y) * 0.5);
  for (let i = 0; i < pts.length; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];
    ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) * 0.5, (curr.y + next.y) * 0.5);
  }
  ctx.closePath();
}

function draw3DRoseFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bloom01: number,
  palette: RosePetalPalette
) {
  ctx.clearRect(0, 0, width, height);

  const cx = width * 0.5;
  const cy = height * 0.5;
  // Proportioned so at full open bloom (~60% diameter), the outer ~35% of the Flower of Life radiates clearly around it
  const worldScale = Math.min(width, height) * 0.194;

  // Soft grounded ambient shadow beneath the rose inside the Flower of Life
  const shadowGrad = ctx.createRadialGradient(
    cx,
    cy + worldScale * 0.16,
    worldScale * 0.14,
    cx,
    cy + worldScale * 0.16,
    worldScale * (0.95 + bloom01 * 0.78)
  );
  shadowGrad.addColorStop(0, 'rgba(6, 16, 44, 0.44)');
  shadowGrad.addColorStop(0.65, 'rgba(6, 16, 44, 0.16)');
  shadowGrad.addColorStop(1, 'rgba(6, 16, 44, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.arc(cx, cy + worldScale * 0.14, worldScale * (0.95 + bloom01 * 0.78), 0, Math.PI * 2);
  ctx.fill();

  // Calyx sepals cupping the underside & rim of the closed rosebud (fold away smoothly as bloom opens)
  if (bloom01 < 0.56) {
    const sepalAlpha = Math.max(0, 1 - bloom01 * 1.85) * 0.94;
    const sepals = projectRoseSepals(bloom01, cx, cy, worldScale);
    ctx.save();
    ctx.globalAlpha = sepalAlpha;
    for (const pts of sepals) {
      traceSmoothClosedPolygon(ctx, pts);
      const basePt = pts[0];
      const tipPt = pts[4];
      const sepalGrad = ctx.createLinearGradient(basePt.x, basePt.y, tipPt.x, tipPt.y);
      sepalGrad.addColorStop(0, '#0D291D');
      sepalGrad.addColorStop(0.55, palette.sepalColor);
      sepalGrad.addColorStop(1, '#479C77');
      ctx.fillStyle = sepalGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(167, 243, 208, 0.34)';
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 28 depth-sorted 3D curved rose petals (outer guard petals open first, inner spiral opens last)
  const petals = projectRosePetals(bloom01, cx, cy, worldScale);
  for (const petal of petals) {
    traceSmoothClosedPolygon(ctx, petal.outline);

    const grad = ctx.createLinearGradient(
      petal.baseCenter.x,
      petal.baseCenter.y,
      petal.tipCenter.x,
      petal.tipCenter.y
    );
    grad.addColorStop(0, palette.deepShadow);
    grad.addColorStop(0.42, palette.midVelvet);
    grad.addColorStop(0.82, palette.upperCrimson);
    grad.addColorStop(
      1,
      petal.openAmount > 0.25 || petal.lightFactor > 0.52 ? palette.rimHighlight : palette.upperCrimson
    );

    ctx.save();
    ctx.shadowColor = 'rgba(18, 0, 8, 0.48)';
    ctx.shadowBlur = 4.5 + petal.openAmount * 4;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1.8;
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    // Subtle sunlit velvety rim highlight along curled edges so folded layers read crisply
    const edgeAlpha = 0.16 + 0.26 * petal.lightFactor * (0.35 + 0.65 * petal.openAmount);
    ctx.strokeStyle = `rgba(255, 204, 214, ${edgeAlpha.toFixed(3)})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Subtle deep velvet heart glow keeping the luminous white countdown numeral crisp in all phases
  const heartRadius = worldScale * (0.44 + bloom01 * 0.18);
  const heartGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, heartRadius);
  heartGrad.addColorStop(0, 'rgba(42, 4, 14, 0.72)');
  heartGrad.addColorStop(0.55, 'rgba(72, 6, 22, 0.36)');
  heartGrad.addColorStop(1, 'rgba(72, 6, 22, 0)');
  ctx.fillStyle = heartGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, heartRadius, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * 60fps requestAnimationFrame breathwork visualizer featuring a 3D projected rosebud
 * unfurling outer-to-inner on Inhale and closing inner-to-outer on Exhale over sacred
 * Flower of Life geometry (zero rolling rotation).
 */
export const BreathworkVisualizer: React.FC<BreathworkVisualizerProps> = ({
  pattern,
  visualMode,
  isRunning,
  noHoldMode,
  elapsedAnchorSeconds,
  resetToken,
  displayOverride,
}) => {
  const { preferences } = useWellness();
  const elementTheme = preferences.elementTheme || 'earth';
  const elementMeta = ELEMENTAL_THEME_META[elementTheme];

  const folStageRef = useRef<SVGGElement | null>(null);
  const bgFolRef = useRef<SVGSVGElement | null>(null);
  const haloRef = useRef<HTMLDivElement | null>(null);
  const rippleRef = useRef<HTMLDivElement | null>(null);
  const roseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const roseHeartOverlayRef = useRef<HTMLDivElement | null>(null);
  const circleArcRef = useRef<SVGCircleElement | null>(null);
  const circleDotRef = useRef<SVGGElement | null>(null);
  const waveFrontRef = useRef<SVGPathElement | null>(null);
  const waveBackRef = useRef<SVGPathElement | null>(null);
  const lanternOuterRef = useRef<HTMLDivElement | null>(null);
  const lanternInnerRef = useRef<HTMLDivElement | null>(null);
  const staticBarRef = useRef<HTMLDivElement | null>(null);
  const countdownRef = useRef<HTMLSpanElement | null>(null);
  const subLabelRef = useRef<HTMLSpanElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const anchorRef = useRef<number>(elapsedAnchorSeconds);
  anchorRef.current = elapsedAnchorSeconds;
  const overrideRef = useRef(displayOverride);
  overrideRef.current = displayOverride;

  const initialPhase = getBreathingPhaseAtSecond(pattern, elapsedAnchorSeconds, noHoldMode);
  const folCircles = useMemo(() => buildFlowerOfLifeCircles(160, 38.6667), []);
  const bgFolCircles = useMemo(() => buildFlowerOfLifeCircles(300, 74), []);
  const rosePalette = useMemo(() => getRosePetalPalette(elementTheme), [elementTheme]);

  useEffect(() => {
    const startPerf = performance.now();
    const baseElapsed = anchorRef.current;

    const applyFrame = (elapsed: number) => {
      const m = computeBreathingFrameMetrics(pattern, elapsed, noHoldMode);
      const ov = overrideRef.current;
      const effectiveBloom =
        ov && typeof ov.bloom01 === 'number' ? Math.max(0, Math.min(1, ov.bloom01)) : m.bloom01;
      const effectiveProgress =
        ov && typeof ov.bloom01 === 'number' ? effectiveBloom : m.phaseState.progress01;
      const effectiveHaloScale =
        ov && typeof ov.bloom01 === 'number' ? 0.92 + effectiveBloom * 0.22 : m.haloScale;

      if (countdownRef.current) {
        const nextText = ov ? ov.centerText : String(m.phaseState.phaseRemaining);
        if (countdownRef.current.textContent !== nextText) {
          countdownRef.current.textContent = nextText;
        }
      }
      if (subLabelRef.current) {
        const nextSub = ov?.subLabel ?? m.phaseState.label;
        if (subLabelRef.current.textContent !== nextSub) {
          subLabelRef.current.textContent = nextSub;
        }
      }
      if (containerRef.current) {
        containerRef.current.setAttribute('data-rose-bloom', effectiveBloom.toFixed(3));
      }

      if (visualMode === 'sphere') {
        const b = effectiveBloom;

        if (haloRef.current) {
          haloRef.current.style.transform = `scale(${effectiveHaloScale.toFixed(4)})`;
          haloRef.current.style.opacity = (0.76 + b * 0.24).toFixed(3);
        }
        if (rippleRef.current) {
          rippleRef.current.style.transform = `scale(${m.rippleScale.toFixed(4)})`;
          rippleRef.current.style.opacity = m.rippleOpacity.toFixed(3);
        }
        if (folStageRef.current) {
          const folScale = 0.965 + b * 0.045;
          folStageRef.current.setAttribute(
            'transform',
            `translate(160 160) scale(${folScale.toFixed(4)}) translate(-160 -160)`
          );
          folStageRef.current.style.opacity = (0.82 + b * 0.18).toFixed(3);
        }
        if (bgFolRef.current) {
          bgFolRef.current.style.transform = `scale(${(0.96 + b * 0.05).toFixed(4)})`;
        }

        const canvas = roseCanvasRef.current;
        if (canvas) {
          const cssW = canvas.clientWidth || 320;
          const cssH = canvas.clientHeight || 320;
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const targetW = Math.round(cssW * dpr);
          const targetH = Math.round(cssH * dpr);
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            draw3DRoseFrame(ctx, cssW, cssH, b, rosePalette);
          }
        }

        if (roseHeartOverlayRef.current) {
          const numScale = 0.9 + b * 0.14;
          roseHeartOverlayRef.current.style.transform = `scale(${numScale.toFixed(4)})`;
        }
      } else if (visualMode === 'circle') {
        if (circleArcRef.current) {
          const offset = 352 * (1 - effectiveProgress);
          circleArcRef.current.style.strokeDashoffset = offset.toFixed(2);
        }
        if (circleDotRef.current) {
          circleDotRef.current.setAttribute(
            'transform',
            `rotate(${(effectiveProgress * 360).toFixed(2)} 70 70)`
          );
        }
      } else if (visualMode === 'wave') {
        const rise = overrideRef.current?.bloom01 !== undefined ? effectiveBloom * 100 : m.waveRisePct;
        const y = 200 - rise * 1.9;
        const dx = m.waveOffsetPx;
        if (waveFrontRef.current) {
          waveFrontRef.current.setAttribute(
            'd',
            `M -30 ${y.toFixed(1)} Q ${(35 + dx).toFixed(1)} ${(y - 16).toFixed(1)} ${(95 + dx).toFixed(1)} ${y.toFixed(1)} T 230 ${y.toFixed(1)} L 230 215 L -30 215 Z`
          );
        }
        if (waveBackRef.current) {
          waveBackRef.current.setAttribute(
            'd',
            `M -30 ${(y + 7).toFixed(1)} Q ${(55 - dx).toFixed(1)} ${(y + 20).toFixed(1)} ${(115 - dx).toFixed(1)} ${(y + 5).toFixed(1)} T 230 ${(y + 7).toFixed(1)} L 230 215 L -30 215 Z`
          );
        }
      } else if (visualMode === 'light') {
        const lanternScale =
          overrideRef.current?.bloom01 !== undefined ? 0.85 + effectiveBloom * 0.35 : m.scale;
        if (lanternOuterRef.current) {
          lanternOuterRef.current.style.transform = `scale(${(lanternScale * 1.12).toFixed(4)})`;
        }
        if (lanternInnerRef.current) {
          lanternInnerRef.current.style.transform = `scale(${lanternScale.toFixed(4)})`;
        }
      } else if (visualMode === 'static') {
        if (staticBarRef.current) {
          staticBarRef.current.style.width = `${Math.round(effectiveProgress * 100)}%`;
        }
      }
    };

    applyFrame(baseElapsed);

    if (!isRunning || visualMode === 'static' || displayOverride) {
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      const elapsed = baseElapsed + (now - startPerf) / 1000;
      applyFrame(elapsed);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [
    pattern,
    visualMode,
    isRunning,
    noHoldMode,
    resetToken,
    rosePalette,
    displayOverride?.centerText,
    displayOverride?.subLabel,
    displayOverride?.bloom01,
  ]);

  const tideGradId = `tideGrad-${elementMeta.id}`;

  return (
    <div
      ref={containerRef}
      className="relative z-10 flex items-center justify-center w-72 h-72 sm:w-[340px] sm:h-[340px]"
      data-testid={`breathing-visual-${visualMode}`}
      data-element-visual={elementMeta.id}
    >
      {visualMode === 'sphere' && (
        <div className="relative flex items-center justify-center w-full h-full">
          {/* Concentric Wide Flower of Life Background Lattice Centered Directly on the Rose */}
          <svg
            ref={bgFolRef}
            viewBox="0 0 600 600"
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] sm:w-[700px] sm:h-[700px] opacity-[0.11] will-change-transform"
            aria-hidden="true"
          >
            <defs>
              <clipPath id="udoBgFolClip">
                <circle cx="300" cy="300" r="222" />
              </clipPath>
              <radialGradient id="udoBgFolFade" cx="50%" cy="50%" r="50%">
                <stop offset="45%" stopColor="#FFF7DC" stopOpacity="0.95" />
                <stop offset="85%" stopColor="#FFF7DC" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#FFF7DC" stopOpacity="0" />
              </radialGradient>
            </defs>
            <g fill="none" stroke="url(#udoBgFolFade)">
              <circle cx="300" cy="300" r="275" strokeOpacity="0.45" strokeWidth="0.9" />
              <circle
                cx="300"
                cy="300"
                r="248"
                strokeOpacity="0.38"
                strokeWidth="0.9"
                strokeDasharray="4 8"
              />
              <circle cx="300" cy="300" r="222" strokeOpacity="0.55" strokeWidth="1" />
              <g clipPath="url(#udoBgFolClip)" strokeWidth="0.95" strokeOpacity="0.72">
                {bgFolCircles.map((c) => (
                  <circle key={`bg-${c.key}`} cx={c.cx} cy={c.cy} r="74" />
                ))}
              </g>
            </g>
          </svg>

          {/* Warm Luminous Golden-Ivory Center Aura Behind Flower of Life & Rose */}
          <div
            ref={haloRef}
            className="pointer-events-none absolute inset-0 rounded-full will-change-transform"
            style={{
              background:
                'radial-gradient(circle, rgba(255, 248, 220, 0.56) 0%, rgba(253, 230, 138, 0.28) 36%, rgba(56, 139, 248, 0.14) 64%, transparent 80%)',
            }}
            aria-hidden="true"
          />

          {/* Subtle Harmonic Breath Ripple Ring */}
          <div
            ref={rippleRef}
            className="pointer-events-none absolute inset-1 rounded-full will-change-transform"
            style={{
              border: '1px solid rgba(255, 246, 214, 0.32)',
              opacity: 0.24,
            }}
            aria-hidden="true"
          />

          {/* Sacred Flower of Life Mandala Backdrop */}
          <svg
            viewBox="0 0 320 320"
            className="relative z-10 w-full h-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <clipPath id="udoFolClip">
                <circle cx="160" cy="160" r="116" />
              </clipPath>

              <radialGradient id="udoFolGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFF8E1" stopOpacity="0.62" />
                <stop offset="48%" stopColor="#FDE68A" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
              </radialGradient>

              <radialGradient id="udoMoteGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
                <stop offset="42%" stopColor="#FFF6D6" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Outer Guide Halo Rings & Floating Light Motes */}
            <g>
              <circle
                cx="160"
                cy="160"
                r="153"
                fill="none"
                stroke="#FFF6D6"
                strokeOpacity="0.22"
                strokeWidth="1"
              />
              <circle
                cx="160"
                cy="160"
                r="138"
                fill="none"
                stroke="#FFF6D6"
                strokeOpacity="0.38"
                strokeWidth="1"
                strokeDasharray="3.5 5.5"
              />
              <circle cx="28" cy="68" r="5" fill="url(#udoMoteGlow)" opacity="0.72" />
              <circle cx="292" cy="58" r="3.5" fill="url(#udoMoteGlow)" opacity="0.78" />
              <circle cx="302" cy="240" r="6" fill="url(#udoMoteGlow)" opacity="0.65" />
              <circle cx="40" cy="270" r="4" fill="url(#udoMoteGlow)" opacity="0.68" />
              <circle cx="232" cy="22" r="2.8" fill="url(#udoMoteGlow)" opacity="0.82" />
              <circle cx="92" cy="300" r="3.2" fill="url(#udoMoteGlow)" opacity="0.62" />
            </g>

            {/* Sacred Flower of Life Geometry Group (Prominent Luminous Halo Around Rose) */}
            <g ref={folStageRef} style={{ opacity: 0.94 }}>
              <circle cx="160" cy="160" r="116" fill="url(#udoFolGlow)" />

              {/* Outer Double Circular Enclosure */}
              <circle
                cx="160"
                cy="160"
                r="119.5"
                fill="none"
                stroke="#FFF5D6"
                strokeOpacity="0.6"
                strokeWidth="1.25"
              />
              <circle
                cx="160"
                cy="160"
                r="116"
                fill="none"
                stroke="#FFF5D6"
                strokeOpacity="0.78"
                strokeWidth="1.2"
              />

              {/* 37-Circle Sacred Flower of Life Lattice */}
              <g clipPath="url(#udoFolClip)" fill="none" stroke="#FFF5D6" strokeWidth="1.15" strokeOpacity="0.72">
                {folCircles.map((c) => (
                  <circle key={c.key} cx={c.cx} cy={c.cy} r="38.6667" />
                ))}
              </g>
            </g>
          </svg>

          {/* 3D Projected Botanical Rose Canvas (Unfurls Outer-to-Inner on Inhale, Closes on Exhale) */}
          <canvas
            ref={roseCanvasRef}
            data-testid="rose-canvas"
            className="pointer-events-none absolute inset-0 z-[15] w-full h-full"
            aria-hidden="true"
          />

          {/* Crisp Countdown Numeral Inside the Luminous Heart of the Rose */}
          <div
            ref={roseHeartOverlayRef}
            className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center will-change-transform"
          >
            <span
              ref={countdownRef}
              className="font-display text-4xl sm:text-[42px] font-semibold text-[#FFFDF7] tabular-nums drop-shadow-[0_2px_10px_rgba(45,1,10,0.92)]"
            >
              {initialPhase.phaseRemaining}
            </span>
          </div>
        </div>
      )}

      {visualMode === 'circle' && (
        <div className="relative flex items-center justify-center w-60 h-60">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90" aria-hidden="true">
            <circle
              cx="70"
              cy="70"
              r="56"
              fill="none"
              stroke="rgba(255, 255, 255, 0.22)"
              strokeWidth="4"
            />
            <circle
              cx="70"
              cy="70"
              r="45"
              fill="none"
              stroke="#FFF5D6"
              strokeOpacity="0.38"
              strokeWidth="1.5"
              strokeDasharray="3 5"
            />
            <circle
              ref={circleArcRef}
              cx="70"
              cy="70"
              r="56"
              fill="none"
              stroke="#FFF5D6"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeDasharray={352}
              strokeDashoffset={352 * (1 - initialPhase.progress01)}
            />
            <g ref={circleDotRef} transform="rotate(0 70 70)">
              <circle cx="126" cy="70" r="4" fill="#FDE68A" />
            </g>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              ref={countdownRef}
              className="font-mono-tabular text-3xl font-semibold text-white"
            >
              {initialPhase.phaseRemaining}
            </span>
            <span ref={subLabelRef} className="text-xs text-white/85 mt-1">
              {initialPhase.label}
            </span>
          </div>
        </div>
      )}

      {visualMode === 'wave' && (
        <div className="w-56 h-56 rounded-full border border-white/25 overflow-hidden relative bg-white/10 flex items-center justify-center shadow-inner">
          <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id={tideGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={elementMeta.petalPrimary} stopOpacity="0.78" />
                <stop offset="50%" stopColor={elementMeta.petalSecondary} stopOpacity="0.86" />
                <stop offset="100%" stopColor={elementMeta.petalDeep} stopOpacity="0.96" />
              </linearGradient>
            </defs>
            <path
              ref={waveFrontRef}
              d="M -30 110 Q 35 94 95 110 T 230 110 L 230 215 L -30 215 Z"
              fill={`url(#${tideGradId})`}
            />
            <path
              ref={waveBackRef}
              d="M -30 117 Q 55 130 115 115 T 230 117 L 230 215 L -30 215 Z"
              fill={elementMeta.coreTo}
              fillOpacity="0.35"
            />
          </svg>
          <span
            ref={countdownRef}
            className="relative z-10 font-mono-tabular text-3xl font-semibold text-[#F6F4EE] drop-shadow"
          >
            {initialPhase.phaseRemaining}
          </span>
        </div>
      )}

      {visualMode === 'light' && (
        <div className="relative flex items-center justify-center w-60 h-60">
          <div
            ref={lanternOuterRef}
            className="absolute inset-2 rounded-full will-change-transform"
            style={{
              background: `radial-gradient(circle, ${elementMeta.petalPrimary}66 0%, ${elementMeta.haloTint} 54%, transparent 76%)`,
            }}
            aria-hidden="true"
          />
          <div
            ref={lanternInnerRef}
            className="w-44 h-44 rounded-full flex items-center justify-center will-change-transform"
            style={{
              background: `radial-gradient(circle, ${elementMeta.petalPrimary}CC 0%, ${elementMeta.petalSecondary}88 60%, ${elementMeta.petalDeep}29 100%)`,
            }}
          >
            <span
              ref={countdownRef}
              className="font-mono-tabular text-3xl font-semibold text-[#F6F4EE] drop-shadow-xs"
            >
              {initialPhase.phaseRemaining}
            </span>
          </div>
        </div>
      )}

      {visualMode === 'static' && (
        <div className="w-52 h-40 rounded-2xl border border-white/25 bg-black/25 flex flex-col items-center justify-center p-4">
          <span
            ref={countdownRef}
            className="font-mono-tabular text-4xl font-semibold text-white"
          >
            {initialPhase.phaseRemaining}
          </span>
          <div className="w-full h-2 rounded-full bg-white/20 mt-4 overflow-hidden">
            <div
              ref={staticBarRef}
              className="h-full bg-[#FFF5D6]"
              style={{ width: `${Math.round(initialPhase.progress01 * 100)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
