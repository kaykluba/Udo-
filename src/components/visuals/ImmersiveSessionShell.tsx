import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useWakeLock } from '../../utils/mobileBridge';
import { AuroraThemeId } from '../../utils/wellnessLogic';
import { ZenChevronLeftIcon, ZenCloseIcon } from '../ui/ZenIcons';
import { LiquidAuroraCanvas } from './LiquidAuroraCanvas';

interface SwipeDotsConfig {
  count: number;
  activeIndex: number;
  onSelect?: (index: number) => void;
  labelPrefix?: string;
}

interface ImmersiveSessionShellProps {
  paletteId: AuroraThemeId;
  breathIntensity?: number;
  energy?: number;
  paused?: boolean;
  reducedMotion?: boolean;
  onBack: () => void;
  backLabel?: string;
  topCenter?: React.ReactNode;
  topRight?: React.ReactNode;
  stageBackdrop?: React.ReactNode;
  children: React.ReactNode;
  bottomControls?: React.ReactNode;
  footerNote?: React.ReactNode;
  swipeDots?: SwipeDotsConfig;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  sheetOpen?: boolean;
  onCloseSheet?: () => void;
  sheetTitle?: string;
  sheetContent?: React.ReactNode;
  autoHideMs?: number;
  showBottomBack?: boolean;
  wakeLockReason?: string;
  dataAttributes?: Record<string, string | undefined>;
}

/**
 * Full-viewport (100dvh) distraction-free session stage over the real-time WebGL liquid aurora.
 * Hides navigation chrome, auto-fades HUD controls after inactivity while running,
 * and avoids CSS backdrop-filter over the WebGL canvas for 60fps mobile & software WebGL smoothness.
 */
export const ImmersiveSessionShell: React.FC<ImmersiveSessionShellProps> = ({
  paletteId,
  breathIntensity = 0.5,
  energy = 0.45,
  paused = false,
  reducedMotion = false,
  onBack,
  backLabel = 'Go back',
  topCenter,
  topRight,
  stageBackdrop,
  children,
  bottomControls,
  footerNote,
  swipeDots,
  onSwipeLeft,
  onSwipeRight,
  sheetOpen = false,
  onCloseSheet,
  sheetTitle = 'Session Controls',
  sheetContent,
  autoHideMs = 3200,
  showBottomBack = true,
  wakeLockReason = 'immersive-session',
  dataAttributes,
}) => {
  const [controlsVisible, setControlsVisible] = useState(true);
  const timerRef = useRef<number | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number; ignored: boolean } | null>(null);
  const lastMoveWakeRef = useRef<number>(0);

  useWakeLock(!paused, wakeLockReason);

  const scheduleHide = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (paused || sheetOpen) {
      setControlsVisible(true);
      return;
    }
    timerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, autoHideMs);
  }, [paused, sheetOpen, autoHideMs]);

  const wakeControls = useCallback(() => {
    setControlsVisible(true);
    scheduleHide();
  }, [scheduleHide]);

  useEffect(() => {
    setControlsVisible(true);
    scheduleHide();
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [scheduleHide]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sheetOpen && onCloseSheet) {
        onCloseSheet();
        return;
      }
      wakeControls();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sheetOpen, onCloseSheet, wakeControls]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    wakeControls();
    const target = e.target as HTMLElement | null;
    const isInteractive = Boolean(
      target?.closest('button, input, select, textarea, a, [role="slider"]')
    );
    swipeStartRef.current = { x: e.clientX, y: e.clientY, ignored: isInteractive };
  };

  const handlePointerMove = () => {
    const now = Date.now();
    if (now - lastMoveWakeRef.current > 240) {
      lastMoveWakeRef.current = now;
      wakeControls();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || start.ignored || sheetOpen) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      if (dx < 0) {
        onSwipeLeft?.();
      } else {
        onSwipeRight?.();
      }
    }
  };

  const chromeVisibilityClass = controlsVisible
    ? 'opacity-100 translate-y-0 pointer-events-auto'
    : 'opacity-0 translate-y-1 pointer-events-none';

  const topChromeVisibilityClass = controlsVisible
    ? 'opacity-100 translate-y-0 pointer-events-auto'
    : 'opacity-0 -translate-y-1 pointer-events-none';

  return (
    <div
      data-immersive-shell="true"
      data-controls-visible={controlsVisible ? 'true' : 'false'}
      {...dataAttributes}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className="fixed inset-0 z-50 h-[100dvh] w-full overflow-hidden flex flex-col justify-between text-white select-none touch-pan-y"
    >
      {/* Real-time 60fps Three.js Liquid Aurora WebGL Canvas */}
      <LiquidAuroraCanvas
        paletteId={paletteId}
        breathIntensity={breathIntensity}
        energy={energy}
        paused={paused}
        reducedMotion={reducedMotion}
      />

      {/* Optional Full-Bleed Gradient-Blended Backdrop */}
      {stageBackdrop}

      {/* Safe-area top chrome (auto-fades cleanly when immersed) */}
      <header
        className={`relative z-20 flex items-center justify-between gap-3 px-4 sm:px-8 pt-[max(0.65rem,env(safe-area-inset-top))] transition-all duration-500 ${topChromeVisibilityClass}`}
      >
        <button
          type="button"
          onClick={onBack}
          className={`${
            showBottomBack ? 'hidden lg:inline-flex' : 'inline-flex'
          } items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-black/28 hover:bg-black/42 border border-white/20 text-sm font-semibold text-white transition-colors cursor-pointer shrink-0`}
        >
          <ZenChevronLeftIcon className="w-4 h-4" />
          <span>{backLabel}</span>
        </button>

        {topCenter && <div className="min-w-0 flex-1 text-center">{topCenter}</div>}

        {topRight ? <div className="shrink-0">{topRight}</div> : <div className="w-16 shrink-0" />}
      </header>

      {/* Pure centered distraction-free practice stage (clipped horizontally to prevent mobile scrollbar overlays) */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-8 py-1 sm:py-2 min-h-0 overflow-x-hidden overflow-y-auto">
        {children}
      </main>

      {/* Bottom control dock & optional swipe indicator dots */}
      <footer className="relative z-20 px-3 sm:px-8 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-1.5 sm:space-y-2.5 bg-gradient-to-t from-black/55 via-black/20 to-transparent pt-2 sm:pt-4">
        {swipeDots && swipeDots.count > 1 && (
          <div
            className="flex items-center justify-center gap-1"
            role="tablist"
            aria-label="Atmosphere worlds"
          >
            {Array.from({ length: swipeDots.count }).map((_, idx) => {
              const active = idx === swipeDots.activeIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`${swipeDots.labelPrefix || 'World'} ${idx + 1}`}
                  onClick={() => swipeDots.onSelect?.(idx)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`h-2.5 rounded-full transition-all duration-200 ${
                      active ? 'w-7 bg-white' : 'w-2.5 bg-white/45 hover:bg-white/70'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        )}

        {(bottomControls || showBottomBack) && (
          <div
            className={`transition-all duration-500 flex flex-col items-center gap-1.5 sm:gap-2.5 ${chromeVisibilityClass}`}
          >
            {bottomControls}
            {showBottomBack && (
              <div className="lg:hidden w-full max-w-2xl flex items-center justify-center">
                <button
                  type="button"
                  data-testid="immersive-bottom-back"
                  onClick={onBack}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-1.5 rounded-full bg-black/42 hover:bg-black/60 border border-white/25 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ZenChevronLeftIcon className="w-4 h-4" />
                  <span>{backLabel === 'Go back' ? 'Back' : backLabel}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {footerNote && (
          <div
            className={`text-center text-[11px] text-white/75 transition-opacity duration-500 ${
              controlsVisible ? 'opacity-90' : 'opacity-0'
            }`}
          >
            {footerNote}
          </div>
        )}
      </footer>

      {/* Slide-up solid-surface control drawer (never uses backdrop-blur over WebGL) */}
      {sheetOpen && sheetContent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={sheetTitle}
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/55"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onCloseSheet?.();
            }
          }}
        >
          <div className="w-full max-w-2xl mx-auto rounded-t-[28px] bg-[#13112E] text-white border-t border-white/20 shadow-2xl max-h-[82dvh] flex flex-col">
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-white/12 shrink-0">
              <h3 className="font-display text-2xl font-semibold text-white">{sheetTitle}</h3>
              <button
                type="button"
                aria-label="Close controls"
                onClick={onCloseSheet}
                className="min-h-[48px] min-w-[48px] rounded-full bg-white/12 hover:bg-white/22 flex items-center justify-center text-white cursor-pointer transition-colors"
              >
                <ZenCloseIcon className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {sheetContent}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
