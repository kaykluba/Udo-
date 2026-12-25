import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useWellness } from '../../context/WellnessContext';
import {
  computeAnimatedCountValue,
  computeRippleOrigin,
  resolveShouldReduceMotion,
} from '../../utils/wellnessLogic';

export const CALM_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const SOFT_SPRING = { type: 'spring' as const, stiffness: 360, damping: 30, mass: 0.9 };

/**
 * Returns true when either the in-app accessibility toggle OR the OS prefers-reduced-motion setting is active.
 */
export function useIsReducedMotion(): boolean {
  const { preferences } = useWellness();
  const inApp = Boolean(preferences.accessibility?.reducedMotion);
  const [systemReduced, setSystemReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setSystemReduced(event.matches);
    setSystemReduced(mq.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  return resolveShouldReduceMotion(inApp, systemReduced);
}

interface RevealGlideProps {
  children: React.ReactNode;
  delay?: number;
  distance?: number;
  className?: string;
}

/**
 * Gentle compositor-only fade and upward glide for cards and sections.
 * Content occupies its final footprint immediately and snaps cleanly under Reduced Motion.
 */
export const RevealGlide: React.FC<RevealGlideProps> = ({
  children,
  delay = 0,
  distance = 10,
  className = '',
}) => {
  const reduced = useIsReducedMotion();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: distance }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, delay, ease: CALM_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface AnimatedCounterProps {
  value: number;
  durationMs?: number;
  suffix?: string;
  className?: string;
}

/**
 * Smoothly counts integer KPI values upward using requestAnimationFrame and locked tabular numerals.
 * Resolves immediately to the final value when Reduced Motion is active.
 */
export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  durationMs = 640,
  suffix = '',
  className = '',
}) => {
  const reduced = useIsReducedMotion();
  const [display, setDisplay] = useState<number>(() => (reduced ? Math.round(value) : 0));
  const prevValueRef = useRef<number>(reduced ? Math.round(value) : 0);

  useEffect(() => {
    const safeTarget = Math.round(Number.isFinite(value) ? value : 0);
    if (reduced || durationMs <= 0) {
      prevValueRef.current = safeTarget;
      setDisplay(safeTarget);
      return;
    }

    const startVal = prevValueRef.current;
    const delta = safeTarget - startVal;
    if (delta === 0) {
      setDisplay(safeTarget);
      return;
    }

    let rafId = 0;
    const startedAt = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / durationMs);
      const easedDelta = computeAnimatedCountValue(delta, progress, false);
      setDisplay(startVal + easedDelta);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevValueRef.current = safeTarget;
        setDisplay(safeTarget);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [value, durationMs, reduced]);

  return (
    <span className={`tabular-nums ${className}`}>
      {display}
      {suffix}
    </span>
  );
};

interface AnimatedProgressBarProps {
  percent: number;
  trackClassName?: string;
  fillClassName?: string;
  delay?: number;
  label?: string;
}

/**
 * GPU-composited progress bar sweeping horizontally via transform: scaleX from the left edge.
 */
export const AnimatedProgressBar: React.FC<AnimatedProgressBarProps> = ({
  percent,
  trackClassName = 'h-2 rounded-full bg-[var(--pc-mist)] overflow-hidden',
  fillClassName = 'h-full w-full rounded-full bg-[var(--pc-action)] origin-left',
  delay = 0.08,
  label,
}) => {
  const reduced = useIsReducedMotion();
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const scaleTarget = clamped / 100;

  return (
    <div
      className={trackClassName}
      role={label ? 'progressbar' : undefined}
      aria-label={label}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? 100 : undefined}
      aria-valuenow={label ? Math.round(clamped) : undefined}
    >
      {reduced ? (
        <div
          className={fillClassName}
          style={{ transform: `scaleX(${scaleTarget})` }}
        />
      ) : (
        <motion.div
          className={fillClassName}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: scaleTarget }}
          transition={{ duration: 0.62, delay, ease: CALM_EASE }}
        />
      )}
    </div>
  );
};

interface RippleInstance {
  id: number;
  x: number;
  y: number;
  size: number;
}

/**
 * Lightweight coordinate-based tactile press ripple generator clipped by parent overflow-hidden.
 * Automatically disabled under Reduced Motion.
 */
export function usePressRipple() {
  const reduced = useIsReducedMotion();
  const [ripples, setRipples] = useState<RippleInstance[]>([]);
  const idRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timer of timersRef.current) {
        window.clearTimeout(timer);
      }
      timersRef.current = [];
    };
  }, []);

  const triggerRipple = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (reduced) return;
      const el = event.currentTarget;
      const rect = el.getBoundingClientRect();
      const { x, y, size } = computeRippleOrigin(event.clientX, event.clientY, rect);
      const id = ++idRef.current;
      setRipples((prev) => [...prev.slice(-2), { id, x, y, size }]);
      const timer = window.setTimeout(() => {
        setRipples((prev) => prev.filter((item) => item.id !== id));
      }, 520);
      timersRef.current.push(timer);
    },
    [reduced]
  );

  return { ripples, triggerRipple };
}

export const RippleLayer: React.FC<{
  ripples: RippleInstance[];
  tone?: 'light' | 'accent';
}> = ({ ripples, tone = 'accent' }) => {
  if (ripples.length === 0) return null;
  const colorClass =
    tone === 'light'
      ? 'bg-white/28'
      : 'bg-[var(--pc-accent)]/20 dark:bg-[#D4AF37]/24';

  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      {ripples.map((r) => (
        <span
          key={r.id}
          className={`absolute rounded-full udo-tap-ripple ${colorClass}`}
          style={{
            left: `${r.x - r.size / 2}px`,
            top: `${r.y - r.size / 2}px`,
            width: `${r.size}px`,
            height: `${r.size}px`,
          }}
        />
      ))}
    </span>
  );
};
