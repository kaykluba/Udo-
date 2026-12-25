import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { TOUR_STEPS } from '../../data/beginnerGuide';
import { useWellness } from '../../context/WellnessContext';
import {
  clampTourStepIndex,
  computeSpotlightCardPosition,
  SpotlightRectInput,
} from '../../utils/wellnessLogic';
import { UdoLogoMark } from '../ui/UdoLogo';
import { ZenArrowRightIcon, ZenChevronLeftIcon, ZenCloseIcon } from '../ui/ZenIcons';

function findVisibleTourTarget(tourId: string | null): HTMLElement | null {
  if (!tourId || typeof document === 'undefined') return null;
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour-id="${tourId}"]`));
  for (const el of nodes) {
    const rect = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    if (
      rect.width > 0 &&
      rect.height > 0 &&
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      style.opacity !== '0'
    ) {
      return el;
    }
  }
  return null;
}

export const GuidedWalkthroughOverlay: React.FC = () => {
  const {
    tourOpen,
    tourStepIndex,
    setTourStepIndex,
    completeWalkthrough,
    skipWalkthrough,
  } = useWellness();

  const safeIndex = clampTourStepIndex(tourStepIndex, TOUR_STEPS.length);
  const step = TOUR_STEPS[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === TOUR_STEPS.length - 1;

  const [targetRect, setTargetRect] = useState<SpotlightRectInput | null>(null);
  const [viewport, setViewport] = useState({ width: 390, height: 844 });
  const [cardHeight, setCardHeight] = useState(258);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const measure = useCallback(() => {
    if (typeof window === 'undefined') return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });

    if (!tourOpen || !step.targetTourId) {
      setTargetRect(null);
      return;
    }

    const el = findVisibleTourTarget(step.targetTourId);
    if (!el) {
      setTargetRect(null);
      return;
    }

    const rect = el.getBoundingClientRect();
    const pad = 6;
    const clampedTop = Math.max(4, rect.top - pad);
    const clampedLeft = Math.max(4, rect.left - pad);
    const width = Math.min(window.innerWidth - clampedLeft - 4, rect.width + pad * 2);
    const height = Math.min(window.innerHeight - clampedTop - 4, rect.height + pad * 2);
    setTargetRect({ top: clampedTop, left: clampedLeft, width, height });
  }, [tourOpen, step.targetTourId]);

  useEffect(() => {
    if (!tourOpen) return;

    const el = findVisibleTourTarget(step.targetTourId);
    if (el) {
      const r = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      const isFixedAncestor = (() => {
        let cur: HTMLElement | null = el;
        while (cur) {
          if (window.getComputedStyle(cur).position === 'fixed') return true;
          cur = cur.parentElement;
        }
        return false;
      })();

      if (!isFixedAncestor && (r.top < 76 || r.bottom > window.innerHeight - 104)) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      if (style.position === 'static') {
        // Keep measurement reactive during smooth scroll
      }
    }

    const rafId = window.requestAnimationFrame(measure);
    const t1 = window.setTimeout(measure, 180);
    const t2 = window.setTimeout(measure, 420);

    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [tourOpen, step.targetTourId, measure]);

  useLayoutEffect(() => {
    if (cardRef.current) {
      const measured = cardRef.current.offsetHeight;
      if (measured > 100 && Math.abs(measured - cardHeight) > 4) {
        setCardHeight(measured);
      }
    }
  }, [safeIndex, tourOpen, viewport.width, cardHeight]);

  useEffect(() => {
    if (!tourOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        skipWalkthrough();
      } else if (e.key === 'ArrowRight') {
        if (isLast) completeWalkthrough(false);
        else setTourStepIndex(safeIndex + 1);
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        setTourStepIndex(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tourOpen, isFirst, isLast, safeIndex, setTourStepIndex, completeWalkthrough, skipWalkthrough]);

  const placement = computeSpotlightCardPosition({
    target: targetRect,
    viewportWidth: viewport.width,
    viewportHeight: viewport.height,
    estimatedCardHeight: cardHeight,
    topSafeOffset: 16,
    bottomSafeOffset: 16,
    margin: 16,
  });

  const cutoutRadius = targetRect
    ? Math.min(20, Math.round(Math.min(targetRect.width, targetRect.height) / 2))
    : 18;

  return (
    <AnimatePresence>
      {tourOpen && (
        <motion.div
          key="udo-guided-walkthrough"
          data-testid="guided-walkthrough-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[70]"
          role="dialog"
          aria-modal="true"
          aria-label={`Guided walkthrough step ${safeIndex + 1} of ${TOUR_STEPS.length}: ${step.title}`}
        >
          {/* SVG dimmed backdrop with crisp rounded cutout around the real UI element */}
          <svg
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-auto"
            viewBox={`0 0 ${viewport.width} ${viewport.height}`}
            preserveAspectRatio="none"
          >
            <defs>
              <mask id="udo-spotlight-mask">
                <rect x="0" y="0" width={viewport.width} height={viewport.height} fill="white" />
                {targetRect && (
                  <rect
                    x={targetRect.left}
                    y={targetRect.top}
                    width={targetRect.width}
                    height={targetRect.height}
                    rx={cutoutRadius}
                    ry={cutoutRadius}
                    fill="black"
                  />
                )}
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width={viewport.width}
              height={viewport.height}
              fill="rgba(8, 19, 14, 0.68)"
              mask="url(#udo-spotlight-mask)"
              onClick={skipWalkthrough}
            />
          </svg>

          {/* Luminous antique-gold halo ring framing the spotlighted control */}
          {targetRect && (
            <motion.div
              aria-hidden="true"
              initial={false}
              animate={{
                top: targetRect.top,
                left: targetRect.left,
                width: targetRect.width,
                height: targetRect.height,
                borderRadius: cutoutRadius,
              }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="fixed pointer-events-none border-2 border-[#D4AF37] shadow-[0_0_0_4px_rgba(212,175,55,0.22),0_0_28px_rgba(212,175,55,0.45)]"
            />
          )}

          {/* Frosted Glass Coaching Card */}
          <motion.div
            ref={cardRef}
            key={step.id}
            data-testid="guided-walkthrough-card"
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            style={{
              top: placement.top,
              left: placement.left,
              width: placement.width,
            }}
            className="fixed z-10 rounded-[26px] bg-[var(--pc-surface)]/95 dark:bg-[#13241C]/95 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 dark:border-white/15 p-5 shadow-[0_22px_54px_-12px_rgba(6,18,12,0.52),inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[0_24px_60px_-10px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(255,255,255,0.12)] space-y-4"
          >
            {/* Header meta row: Step progress & Skip button */}
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono-tabular text-xs font-semibold text-[var(--pc-accent)] tracking-wide">
                Step {safeIndex + 1} of {TOUR_STEPS.length}
              </span>
              <button
                type="button"
                data-testid="tour-skip-btn"
                onClick={skipWalkthrough}
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 -mr-1.5 rounded-full text-xs font-medium text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)] hover:bg-[var(--pc-mist)]/70 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Skip</span>
                <ZenCloseIcon className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Step Title & Friendly Copy */}
            <div className="space-y-2">
              {isLast && (
                <div className="pb-1">
                  <UdoLogoMark size="md" />
                </div>
              )}
              <h2 className="font-display text-xl sm:text-[22px] font-semibold text-[var(--pc-charcoal)] leading-tight text-balance">
                {step.title}
              </h2>
              <p className="text-sm text-[var(--pc-charcoal)]/85 leading-relaxed">
                {step.description}
              </p>
              <p className="text-xs text-[var(--pc-muted)] leading-relaxed pt-0.5">
                {step.tip}
              </p>
            </div>

            {/* Compact Progress Bar */}
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {TOUR_STEPS.map((s, idx) => (
                <span
                  key={s.id}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    idx === safeIndex
                      ? 'w-6 bg-[var(--pc-action)] dark:bg-[#D4AF37]'
                      : idx < safeIndex
                        ? 'w-2.5 bg-[var(--pc-accent)]/60'
                        : 'w-2 bg-[var(--pc-border)]'
                  }`}
                />
              ))}
            </div>

            {/* Action Buttons (48px thumb-friendly targets) */}
            {isLast ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  data-testid="tour-open-help-btn"
                  onClick={() => completeWalkthrough(true)}
                  className="inline-flex items-center justify-center min-h-[46px] px-4 rounded-[18px] border border-[var(--pc-border)] bg-[var(--pc-mist)]/80 hover:bg-[var(--pc-hover)] text-sm font-semibold text-[var(--pc-charcoal)] whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
                >
                  Open Help Guide
                </button>
                <button
                  type="button"
                  data-testid="tour-finish-btn"
                  onClick={() => completeWalkthrough(false)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 rounded-[18px] bg-[var(--pc-action)] text-[var(--pc-action-fg)] hover:bg-[var(--pc-action-hover)] text-sm font-semibold whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer shadow-sm"
                >
                  <span>Start Using Udo</span>
                  <ZenArrowRightIcon className="w-4 h-4 shrink-0" />
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={isFirst}
                  data-testid="tour-prev-btn"
                  onClick={() => setTourStepIndex(safeIndex - 1)}
                  className="inline-flex items-center justify-center gap-1 min-h-[46px] px-3.5 rounded-[18px] border border-[var(--pc-border)] bg-[var(--pc-mist)]/75 hover:bg-[var(--pc-hover)] text-sm font-semibold text-[var(--pc-charcoal)] whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition-transform cursor-pointer"
                >
                  <ZenChevronLeftIcon className="w-4 h-4 shrink-0" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  data-testid="tour-next-btn"
                  onClick={() => setTourStepIndex(safeIndex + 1)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 rounded-[18px] bg-[var(--pc-action)] text-[var(--pc-action-fg)] hover:bg-[var(--pc-action-hover)] text-sm font-semibold whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer shadow-sm"
                >
                  <span>Next</span>
                  <ZenArrowRightIcon className="w-4 h-4 shrink-0" />
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
