import { ElementTheme } from '../types/wellness';

export interface RosePetalPalette {
  deepShadow: string;
  midVelvet: string;
  upperCrimson: string;
  rimHighlight: string;
  heartGlow: string;
  sepalColor: string;
}

export function getRosePetalPalette(element: ElementTheme = 'earth'): RosePetalPalette {
  if (element === 'water') {
    return {
      deepShadow: '#4D0C2A',
      midVelvet: '#B02558',
      upperCrimson: '#E04D7F',
      rimHighlight: '#FFA3C0',
      heartGlow: '#FFE6B8',
      sepalColor: '#1E5F5B',
    };
  }
  if (element === 'air') {
    return {
      deepShadow: '#460B35',
      midVelvet: '#A62467',
      upperCrimson: '#D84E93',
      rimHighlight: '#FFABD4',
      heartGlow: '#FFE9C4',
      sepalColor: '#245859',
    };
  }
  if (element === 'fire') {
    return {
      deepShadow: '#3D020D',
      midVelvet: '#B3102B',
      upperCrimson: '#E02442',
      rimHighlight: '#FF7589',
      heartGlow: '#FFE5AD',
      sepalColor: '#1F543D',
    };
  }
  // Default ('earth'): Rich botanical velvet rose with warm sunlit crimson-coral lips
  return {
    deepShadow: '#3A020E',
    midVelvet: '#9E0D28',
    upperCrimson: '#D61E40',
    rimHighlight: '#F7657E',
    heartGlow: '#FFE8B8',
    sepalColor: '#1E5742',
  };
}

export interface RosePetalSpec {
  id: number;
  layer: number; // 0 = innermost heart, 4 = outermost guard petals
  layerNorm: number; // 0..1
  azimuthRad: number;
  baseRadius: number;
  baseY: number;
  length: number;
  width: number;
  pitchClosedDeg: number;
  pitchOpenDeg: number;
  twist: number;
}

export interface ProjectedPoint2D {
  x: number;
  y: number;
}

export interface ProjectedRosePetal {
  id: number;
  layer: number;
  cameraDepth: number;
  openAmount: number;
  lightFactor: number; // 0..1 illumination from top-front light
  outline: ProjectedPoint2D[];
  baseCenter: ProjectedPoint2D;
  tipCenter: ProjectedPoint2D;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-5, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Botanical outer-to-inner staggered rose petal opening curve (observed from reference video):
 * - Outermost guard petals unfurl first as bloom increases from 0 -> 0.66
 * - Mid petals follow cleanly from 0.16 -> 0.84
 * - Innermost spiral heart opens last from 0.32 -> 1.0 (and tucks in first on exhale)
 */
export function computeStaggeredPetalOpen(layerNorm: number, bloom01: number): number {
  const start = (1 - layerNorm) * 0.34;
  const end = 1 - layerNorm * 0.34;
  return smoothstep(start, end, clamp01(bloom01));
}

const LAYER_CONFIGS = [
  { count: 5, baseRadius: 0.08, baseY: 0.28, length: 0.52, width: 0.48, pitchClosed: 3, pitchOpen: 19 },
  { count: 5, baseRadius: 0.15, baseY: 0.2, length: 0.68, width: 0.62, pitchClosed: 6, pitchOpen: 34 },
  { count: 6, baseRadius: 0.23, baseY: 0.12, length: 0.84, width: 0.78, pitchClosed: 9, pitchOpen: 49 },
  { count: 6, baseRadius: 0.31, baseY: 0.04, length: 0.98, width: 0.94, pitchClosed: 12, pitchOpen: 63 },
  { count: 6, baseRadius: 0.38, baseY: -0.04, length: 1.1, width: 1.06, pitchClosed: 14, pitchOpen: 75 },
] as const;

export function buildRosePetalSpecs(): RosePetalSpec[] {
  const specs: RosePetalSpec[] = [];
  const goldenAngle = (137.507764 * Math.PI) / 180;
  let id = 0;

  LAYER_CONFIGS.forEach((cfg, layerIdx) => {
    const layerNorm = layerIdx / (LAYER_CONFIGS.length - 1);
    const layerOffset = layerIdx * goldenAngle * 1.12;
    for (let i = 0; i < cfg.count; i++) {
      const stepRad = (Math.PI * 2) / cfg.count;
      const jitter = Math.sin((id + 1) * 2.31) * 0.07;
      const azimuthRad = layerOffset + i * stepRad + jitter;
      specs.push({
        id,
        layer: layerIdx,
        layerNorm,
        azimuthRad,
        baseRadius: cfg.baseRadius,
        baseY: cfg.baseY,
        length: cfg.length * (0.96 + 0.07 * Math.cos(id * 1.7)),
        width: cfg.width * (0.96 + 0.07 * Math.sin(id * 1.9)),
        pitchClosedDeg: cfg.pitchClosed,
        pitchOpenDeg: cfg.pitchOpen,
        // Consistent clockwise spiral imbrication like a real rosebud
        twist: 1,
      });
      id++;
    }
  });

  return specs;
}

const DEFAULT_ROSE_SPECS = buildRosePetalSpecs();

/**
 * Evaluates a single 3D curved rose petal surface point (u in [-1, 1], v in [0, 1])
 * and transforms it into world space around the stem axis.
 */
function evaluatePetalPoint3D(
  spec: RosePetalSpec,
  open: number,
  u: number,
  v: number
): { x: number; y: number; z: number } {
  // Narrower rolled blade when closed (tall pointed bud) -> broad unrolled heart-crested blade when open
  const lateralUnroll = lerp(0.64, 1.05, open);
  const budPointTaper = lerp(1 - 0.34 * Math.pow(v, 1.8), 1, open);
  const profile = Math.pow(Math.sin(Math.min(1, v * 0.9 + 0.08) * Math.PI * 0.88), 0.62);
  const topLipNotch = 1 - 0.055 * Math.exp(-u * u * 14) * smoothstep(0.75, 1, v);
  const halfW = spec.width * 0.54 * (0.16 + 0.84 * profile) * lateralUnroll * budPointTaper;

  const pitchRad = (lerp(spec.pitchClosedDeg, spec.pitchOpenDeg, open) * Math.PI) / 180;

  // Spine flexion:
  // Closed (open=0): curves gently inward toward a pointed bud tip (goblet silhouette)
  // Open (open=1): gracefully reflexes outward at the upper petal lip without curling underneath
  const closedInward = -(1 - open) * 0.36 * Math.pow(v, 1.35);
  const openReflex = open * 0.28 * Math.pow(Math.max(0, v - 0.5) / 0.5, 1.45);
  const localTilt = pitchRad + closedInward + openReflex;

  // Radial swell at mid-bud belly + vertical height along curved spine
  const budBelly = (1 - open) * 0.11 * Math.sin(v * Math.PI);
  const s = v * spec.length * topLipNotch;
  const rAlong = spec.baseRadius + budBelly + Math.sin(localTilt) * s * 0.95;
  const yAlong = spec.baseY + Math.cos(localTilt) * s;

  // Crosswise cupping + clockwise imbricate spiral overlap (one edge tucks inside, opposite edge wraps over)
  const cupCurve = -0.16 * spec.width * (1 - u * u) * Math.sin(v * Math.PI) * (1 - 0.28 * open);
  const spiralOffset = spec.twist * u * lerp(0.14, 0.05, open) * v;
  const spiralTwistAz = spec.azimuthRad + spec.twist * v * lerp(0.28, 0.06, open);

  const cosA = Math.cos(spiralTwistAz);
  const sinA = Math.sin(spiralTwistAz);

  const lateralX = u * halfW;
  const rTotal = rAlong + cupCurve + spiralOffset;
  const x = cosA * lateralX + sinA * rTotal;
  const z = -sinA * lateralX + cosA * rTotal;
  const y = yAlong;

  return { x, y, z };
}

/**
 * Projects all 28 3D rose petals into 2D screen coordinates with perspective & depth sorting
 * for crisp 60fps Canvas rendering.
 */
export function projectRosePetals(
  bloom01: number,
  centerX: number,
  centerY: number,
  worldScalePx: number,
  specs: RosePetalSpec[] = DEFAULT_ROSE_SPECS
): ProjectedRosePetal[] {
  const b = clamp01(bloom01);

  // Camera elevates smoothly from 22 deg (tall bud profile + sepals) to 68 deg (lush overhead spiral bloom)
  const camElevRad = (lerp(22, 68, b) * Math.PI) / 180;
  const cosE = Math.cos(camElevRad);
  const sinE = Math.sin(camElevRad);
  const camDist = 6.2;
  // Keeps the rose centered inside the Flower of Life heart from tall closed bud to wide open bloom
  const centerBiasY = lerp(0.46, 0.14, b);

  const project = (p: { x: number; y: number; z: number }): ProjectedPoint2D & { depth: number } => {
    const py = p.y - centerBiasY;
    const camY = py * cosE - p.z * sinE;
    const camZ = py * sinE + p.z * cosE;
    const persp = camDist / (camDist - camZ * 0.5);
    return {
      x: centerX + p.x * worldScalePx * persp,
      y: centerY - camY * worldScalePx * persp,
      depth: camZ,
    };
  };

  const projected: ProjectedRosePetal[] = specs.map((spec) => {
    const open = computeStaggeredPetalOpen(spec.layerNorm, b);

    // Sample perimeter outline: left edge (v: 0->1), upper lip (u: -1->1), right edge (v: 1->0)
    const outline: ProjectedPoint2D[] = [];
    const vSteps = 6;
    for (let i = 0; i <= vSteps; i++) {
      const v = i / vSteps;
      const pt = project(evaluatePetalPoint3D(spec, open, -1, v));
      outline.push({ x: pt.x, y: pt.y });
    }
    const uSteps = 6;
    for (let i = 1; i < uSteps; i++) {
      const u = -1 + (2 * i) / uSteps;
      const pt = project(evaluatePetalPoint3D(spec, open, u, 1));
      outline.push({ x: pt.x, y: pt.y });
    }
    for (let i = vSteps; i >= 0; i--) {
      const v = i / vSteps;
      const pt = project(evaluatePetalPoint3D(spec, open, 1, v));
      outline.push({ x: pt.x, y: pt.y });
    }

    const base3d = evaluatePetalPoint3D(spec, open, 0, 0.08);
    const mid3d = evaluatePetalPoint3D(spec, open, 0, 0.52);
    const tip3d = evaluatePetalPoint3D(spec, open, 0, 0.96);

    const baseProj = project(base3d);
    const midProj = project(mid3d);
    const tipProj = project(tip3d);

    // Subtle directional lighting from upper-left-front
    const lightDot = clamp01(0.52 + 0.34 * (mid3d.x * -0.45 + mid3d.z * 0.45 + open * 0.42));

    return {
      id: spec.id,
      layer: spec.layer,
      cameraDepth: midProj.depth * 0.72 + tipProj.depth * 0.28,
      openAmount: open,
      lightFactor: lightDot,
      outline,
      baseCenter: { x: baseProj.x, y: baseProj.y },
      tipCenter: { x: tipProj.x, y: tipProj.y },
    };
  });

  // Painter's algorithm: farthest depth drawn first -> closest depth drawn last
  projected.sort((a, c) => a.cameraDepth - c.cameraDepth);
  return projected;
}

/**
 * Projects 5 delicate calyx sepals cradling the OUTSIDE of the rosebud base.
 */
export function projectRoseSepals(
  bloom01: number,
  centerX: number,
  centerY: number,
  worldScalePx: number
): ProjectedPoint2D[][] {
  const b = clamp01(bloom01);
  const camElevRad = (lerp(22, 68, b) * Math.PI) / 180;
  const cosE = Math.cos(camElevRad);
  const sinE = Math.sin(camElevRad);
  const camDist = 6.2;
  const centerBiasY = lerp(0.46, 0.14, b);

  const sepals: (ProjectedPoint2D[] & { depth?: number })[] = [];
  for (let i = 0; i < 5; i++) {
    const az = (i * Math.PI * 2) / 5 + 0.38;
    const cosA = Math.cos(az);
    const sinA = Math.sin(az);
    const pts: ProjectedPoint2D[] = [];
    const tilt = (lerp(42, 124, smoothstep(0, 0.56, b)) * Math.PI) / 180;

    const addPt = (u: number, v: number) => {
      const halfW = 0.2 * (1 - Math.pow(v, 1.35)) * (0.45 + 0.55 * Math.sin(v * Math.PI * 0.85));
      const s = v * 0.82;
      // Cup around lower bud calyx (0.40..0.78) and flare outward cleanly at tips
      const r = 0.36 + Math.sin(tilt) * s + 0.18 * v * v;
      const y = -0.18 + Math.cos(tilt) * s - 0.14 * v * v - centerBiasY;
      const lx = u * halfW;
      const wx = cosA * lx + sinA * r;
      const wz = -sinA * lx + cosA * r;
      const camY = y * cosE - wz * sinE;
      const camZ = y * sinE + wz * cosE;
      const persp = camDist / (camDist - camZ * 0.5);
      pts.push({
        x: centerX + wx * worldScalePx * persp,
        y: centerY - camY * worldScalePx * persp,
      });
    };

    for (let k = 0; k <= 4; k++) addPt(-1, k / 4);
    for (let k = 3; k >= 0; k--) addPt(1, k / 4);
    sepals.push(pts);
  }
  return sepals;
}


