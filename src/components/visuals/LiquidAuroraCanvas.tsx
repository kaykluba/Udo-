import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AURORA_PALETTES, AuroraThemeId } from '../../utils/wellnessLogic';
import { normalizeErrorInput, recordAppError } from '../../utils/errorLogStore';

interface LiquidAuroraCanvasProps {
  paletteId: AuroraThemeId;
  breathIntensity?: number; // 0..1
  energy?: number; // 0..1
  paused?: boolean;
  reducedMotion?: boolean;
}

function isSoftwareGlContext(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
  if (!gl) return true;
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software Rasterizer|Mesa OffScreen|Subzero|WebKit WebGL/i.test(renderer);
  } catch {
    return false;
  }
}

function createSoftParticleTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.55)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;

  varying vec2 vUv;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uTilt;
  uniform float uBreath;
  uniform float uEnergy;
  uniform vec3 uColorBase;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = rot * p * 1.95;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = max(0.5, uResolution.x / max(1.0, uResolution.y));
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

    float t = uTime * (0.14 + uEnergy * 0.08);
    vec2 tiltShift = uTilt * 0.14;

    float q = fbm(p * 1.35 + vec2(t * 0.45, -t * 0.3) + tiltShift);
    float r = fbm(p * 1.7 + vec2(q * 1.6 - t * 0.25, q * 1.2 + t * 0.35));

    // Three organic fluid aurora metaballs responding gently to breathing phase
    float pulse = 0.86 + uBreath * 0.28;
    vec2 c1 = vec2(sin(t * 0.65) * 0.34, cos(t * 0.52) * 0.24) + tiltShift * 0.6;
    vec2 c2 = vec2(cos(t * 0.48 + 1.8) * 0.38, sin(t * 0.61 + 0.9) * 0.28) - tiltShift * 0.5;
    vec2 c3 = vec2(sin(t * 0.37 + 3.1) * 0.26, cos(t * 0.44 + 2.4) * 0.34);

    float d1 = exp(-dot(p - c1, p - c1) * (2.6 / pulse));
    float d2 = exp(-dot(p - c2, p - c2) * (2.4 / pulse));
    float d3 = exp(-dot(p - c3, p - c3) * (3.1 / (0.9 + uBreath * 0.22)));

    vec3 col = uColorBase;
    col = mix(col, uColorA, clamp(d1 * 0.85 + r * 0.42, 0.0, 1.0));
    col = mix(col, uColorB, clamp(d2 * 0.78 + q * 0.34, 0.0, 1.0));
    col = mix(col, uColorC, clamp(d3 * (0.55 + uBreath * 0.35), 0.0, 0.92));

    // Subtle organic contour shimmer
    float ribbon = smoothstep(0.46, 0.86, sin((r + q) * 4.5 + t) * 0.5 + 0.5);
    col += uColorC * ribbon * (0.06 + uBreath * 0.07);

    // Gentle readability vignette so bright white session typography stays >=4.5:1
    float edgeDist = length((uv - 0.5) * vec2(1.15, 1.25));
    float vignette = smoothstep(0.95, 0.18, edgeDist);
    col *= mix(0.68, 0.94, vignette);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const LiquidAuroraCanvas: React.FC<LiquidAuroraCanvasProps> = ({
  paletteId,
  breathIntensity = 0.5,
  energy = 0.45,
  paused = false,
  reducedMotion = false,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglFallback, setWebglFallback] = useState(false);

  const dynamicRef = useRef({
    paletteId,
    breathIntensity,
    energy,
    paused,
    reducedMotion,
    targetTiltX: 0,
    targetTiltY: 0,
  });

  useEffect(() => {
    dynamicRef.current.paletteId = paletteId;
    dynamicRef.current.breathIntensity = breathIntensity;
    dynamicRef.current.energy = energy;
    dynamicRef.current.paused = paused;
    dynamicRef.current.reducedMotion = reducedMotion;
  }, [paletteId, breathIntensity, energy, paused, reducedMotion]);

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return;

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * -2;
      dynamicRef.current.targetTiltX = Math.max(-1, Math.min(1, nx));
      dynamicRef.current.targetTiltY = Math.max(-1, Math.min(1, ny));
    };

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      dynamicRef.current.targetTiltX = Math.max(-1, Math.min(1, e.gamma / 30));
      dynamicRef.current.targetTiltY = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('deviceorientation', handleOrientation, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion) return;
    const mountEl = mountRef.current;
    if (!mountEl) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: 'default',
        alpha: false,
      });
    } catch (err) {
      const normalized = normalizeErrorInput(err, 'WebGL renderer initialization failed');
      recordAppError({
        severity: 'warning',
        source: 'webgl',
        message: normalized.message,
        stack: normalized.stack,
      });
      setWebglFallback(true);
      return;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = isSoftwareGlContext(gl);
    const initialW = Math.max(320, mountEl.clientWidth || window.innerWidth || 390);
    const initialH = Math.max(320, mountEl.clientHeight || window.innerHeight || 844);

    // Lower internal render scale on soft aurora backdrop to protect audio thread & battery
    renderer.setPixelRatio(isSoftwareGl ? 0.5 : Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(initialW, initialH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, initialW / initialH, 0.1, 20);
    camera.position.z = 3.2;

    const orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const initSpec = AURORA_PALETTES[dynamicRef.current.paletteId];
    const colorBase = new THREE.Color(initSpec.baseHex);
    const colorA = new THREE.Color(initSpec.primaryHex);
    const colorB = new THREE.Color(initSpec.secondaryHex);
    const colorC = new THREE.Color(initSpec.accentHex);

    const targetColorBase = new THREE.Color(initSpec.baseHex);
    const targetColorA = new THREE.Color(initSpec.primaryHex);
    const targetColorB = new THREE.Color(initSpec.secondaryHex);
    const targetColorC = new THREE.Color(initSpec.accentHex);

    const uniforms = {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(initialW, initialH) },
      uTilt: { value: new THREE.Vector2(0, 0) },
      uBreath: { value: dynamicRef.current.breathIntensity },
      uEnergy: { value: dynamicRef.current.energy },
      uColorBase: { value: colorBase },
      uColorA: { value: colorA },
      uColorB: { value: colorB },
      uColorC: { value: colorC },
    };

    const backdropScene = new THREE.Scene();
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const quadMat = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      depthWrite: false,
      depthTest: false,
    });
    const quadMesh = new THREE.Mesh(quadGeo, quadMat);
    backdropScene.add(quadMesh);

    // Subtle floating organic depth spores
    const particleCount = isSoftwareGl ? 24 : 52;
    const positions = new Float32Array(particleCount * 3);
    const speeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 4.4;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 4.2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 1.8;
      speeds[i] = 0.08 + Math.random() * 0.14;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleTex = createSoftParticleTexture();
    const particleMat = new THREE.PointsMaterial({
      size: 0.14,
      map: particleTex ?? undefined,
      color: new THREE.Color('#ffffff'),
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    renderer.autoClear = false;

    let disposed = false;
    let contextLost = false;
    let rafId = 0;
    let lastTime = performance.now();
    let simTime = 0;
    let activePaletteId = dynamicRef.current.paletteId;

    const handleResize = () => {
      if (disposed) return;
      const w = Math.max(320, mountEl.clientWidth || window.innerWidth || 390);
      const h = Math.max(320, mountEl.clientHeight || window.innerHeight || 844);
      renderer.setSize(w, h);
      uniforms.uResolution.value.set(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(mountEl);
    window.addEventListener('resize', handleResize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      setWebglFallback(true);
      recordAppError({
        severity: 'warning',
        source: 'webgl',
        message: 'WebGL context lost during immersive stage; switched to serene CSS aurora fallback.',
      });
    };
    const onContextRestored = () => {
      contextLost = false;
      setWebglFallback(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const afterDraw = (next: () => void) => {
      if (!isSoftwareGl) {
        rafId = window.requestAnimationFrame(next);
        return;
      }
      const gl2 = gl as WebGL2RenderingContext;
      const sync = typeof gl2.fenceSync === 'function' ? gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        rafId = window.requestAnimationFrame(next);
        return;
      }
      gl.flush();
      const started = performance.now();
      const poll = () => {
        if (disposed) {
          gl2.deleteSync(sync);
          return;
        }
        const status = gl2.clientWaitSync(sync, 0, 0);
        if (
          status === gl2.ALREADY_SIGNALED ||
          status === gl2.CONDITION_SATISFIED ||
          performance.now() - started > 80
        ) {
          gl2.deleteSync(sync);
          rafId = window.requestAnimationFrame(next);
        } else {
          window.setTimeout(poll, 16);
        }
      };
      window.setTimeout(poll, 16);
    };

    let hiddenPaused = false;
    const renderLoop = (now: number) => {
      if (disposed) return;
      if (document.visibilityState === 'hidden') {
        hiddenPaused = true;
        rafId = 0;
        return;
      }
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      const dyn = dynamicRef.current;
      if (!dyn.paused) {
        simTime += dt;
      }

      if (dyn.paletteId !== activePaletteId) {
        activePaletteId = dyn.paletteId;
        const nextSpec = AURORA_PALETTES[activePaletteId];
        targetColorBase.set(nextSpec.baseHex);
        targetColorA.set(nextSpec.primaryHex);
        targetColorB.set(nextSpec.secondaryHex);
        targetColorC.set(nextSpec.accentHex);
      }

      const dampLambda = 3.2;
      colorBase.lerp(targetColorBase, 1 - Math.exp(-dampLambda * dt));
      colorA.lerp(targetColorA, 1 - Math.exp(-dampLambda * dt));
      colorB.lerp(targetColorB, 1 - Math.exp(-dampLambda * dt));
      colorC.lerp(targetColorC, 1 - Math.exp(-dampLambda * dt));

      uniforms.uTime.value = simTime;
      uniforms.uBreath.value = THREE.MathUtils.damp(
        uniforms.uBreath.value,
        dyn.breathIntensity,
        4.5,
        dt
      );
      uniforms.uEnergy.value = THREE.MathUtils.damp(uniforms.uEnergy.value, dyn.energy, 3.5, dt);
      uniforms.uTilt.value.x = THREE.MathUtils.damp(
        uniforms.uTilt.value.x,
        dyn.targetTiltX,
        4.0,
        dt
      );
      uniforms.uTilt.value.y = THREE.MathUtils.damp(
        uniforms.uTilt.value.y,
        dyn.targetTiltY,
        4.0,
        dt
      );

      if (!dyn.paused) {
        const attr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < particleCount; i++) {
          arr[i * 3 + 1] += speeds[i] * dt * (0.65 + uniforms.uBreath.value * 0.55);
          arr[i * 3] += Math.sin(simTime * 0.4 + i) * dt * 0.05;
          if (arr[i * 3 + 1] > 2.2) {
            arr[i * 3 + 1] = -2.2;
          }
        }
        attr.needsUpdate = true;
        particles.rotation.y = uniforms.uTilt.value.x * 0.08;
        particles.rotation.x = -uniforms.uTilt.value.y * 0.06;
      }

      if (!contextLost) {
        renderer.clear();
        renderer.render(backdropScene, orthoCamera);
        renderer.clearDepth();
        renderer.render(scene, camera);
      }

      afterDraw(() => renderLoop(performance.now()));
    };

    const onVisibilityChange = () => {
      if (disposed) return;
      if (document.visibilityState === 'hidden') {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        hiddenPaused = true;
      } else if (hiddenPaused) {
        hiddenPaused = false;
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(renderLoop);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    rafId = window.requestAnimationFrame(renderLoop);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      quadGeo.dispose();
      quadMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      particleTex?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    };
  }, [reducedMotion]);

  const fallbackSpec = AURORA_PALETTES[paletteId];

  if (reducedMotion || webglFallback) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 transition-colors duration-700"
        style={{
          background: `radial-gradient(circle at 25% 25%, ${fallbackSpec.primaryHex} 0%, transparent 62%), radial-gradient(circle at 78% 75%, ${fallbackSpec.secondaryHex} 0%, transparent 60%), linear-gradient(155deg, ${fallbackSpec.baseHex} 0%, ${fallbackSpec.primaryHex} 58%, ${fallbackSpec.secondaryHex} 100%)`,
        }}
      />
    );
  }

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      data-aurora-palette={paletteId}
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
};
