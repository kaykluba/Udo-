import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { computeNearestCarouselIndex } from '../../utils/wellnessLogic';

interface SnapCarouselProps {
  children: React.ReactNode[];
  ariaLabel: string;
  /** Tailwind width classes for each slide on mobile (default shows a peeking next card). */
  slideClassName?: string;
  /** Desktop grid override so wide viewports can fan items into balanced columns. */
  desktopGridClassName?: string;
  className?: string;
  dotAriaPrefix?: string;
}

/**
 * Horizontal scroll-snap carousel on mobile with clickable dot indicators,
 * optional arrow controls, and automatic transition to a balanced grid on wider viewports.
 */
export const SnapCarousel: React.FC<SnapCarouselProps> = ({
  children,
  ariaLabel,
  slideClassName = 'w-[84%] sm:w-[68%]',
  desktopGridClassName = 'md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-5 md:overflow-visible md:px-0 md:mx-0 md:pb-0',
  className = '',
  dotAriaPrefix = 'Slide',
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const total = children.length;

  const updateActiveFromScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track || total <= 1) return;
    const firstSlide = track.children[0] as HTMLElement | undefined;
    if (!firstSlide) return;
    const secondSlide = track.children[1] as HTMLElement | undefined;
    const stride = secondSlide
      ? secondSlide.offsetLeft - firstSlide.offsetLeft
      : firstSlide.offsetWidth + 12;
    const nextIdx = computeNearestCarouselIndex(track.scrollLeft, stride, total);
    setActiveIndex(nextIdx);
  }, [total]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let rafId = 0;
    const onScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateActiveFromScroll);
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      track.removeEventListener('scroll', onScroll);
    };
  }, [updateActiveFromScroll]);

  const scrollToIndex = useCallback(
    (index: number) => {
      const track = trackRef.current;
      if (!track || total === 0) return;
      const clamped = Math.max(0, Math.min(total - 1, index));
      const target = track.children[clamped] as HTMLElement | undefined;
      if (!target) return;
      track.scrollTo({
        left: target.offsetLeft - track.offsetLeft,
        behavior: 'smooth',
      });
      setActiveIndex(clamped);
    },
    [total]
  );

  if (total === 0) return null;

  return (
    <div className={className} role="region" aria-roledescription="carousel" aria-label={ariaLabel}>
      <div
        ref={trackRef}
        className={`flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth -mx-4 px-4 pb-2 [&::-webkit-scrollbar]:hidden ${desktopGridClassName}`}
        style={{ scrollbarWidth: 'none' }}
      >
        {children.map((child, idx) => (
          <div
            key={idx}
            className={`shrink-0 snap-start md:w-auto md:shrink ${slideClassName}`}
            aria-roledescription="slide"
            aria-label={`${dotAriaPrefix} ${idx + 1} of ${total}`}
          >
            {child}
          </div>
        ))}
      </div>

      {total > 1 && (
        <div className="mt-2.5 flex items-center justify-between gap-3 md:hidden">
          <button
            type="button"
            onClick={() => scrollToIndex(activeIndex - 1)}
            disabled={activeIndex === 0}
            aria-label="Previous slide"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--pc-border)] bg-[var(--pc-surface)] text-[var(--pc-charcoal)] transition-colors hover:bg-[var(--pc-hover)] disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div
            className="flex items-center justify-center gap-1"
            role="tablist"
            aria-label={`${ariaLabel} slides`}
          >
            {children.map((_, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`${dotAriaPrefix} ${idx + 1}`}
                  onClick={() => scrollToIndex(idx)}
                  className="inline-flex h-11 min-w-[36px] items-center justify-center px-1 cursor-pointer"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-all duration-200 ${
                      active
                        ? 'w-6 bg-[var(--pc-action)]'
                        : 'w-1.5 bg-[var(--pc-muted)]/40'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollToIndex(activeIndex + 1)}
            disabled={activeIndex === total - 1}
            aria-label="Next slide"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--pc-border)] bg-[var(--pc-surface)] text-[var(--pc-charcoal)] transition-colors hover:bg-[var(--pc-hover)] disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};

interface CollapsibleSectionProps {
  id?: string;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  badge?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
  headerAction?: React.ReactNode;
}

/**
 * Balanced accordion panel with a minimum 56px header touch target,
 * smooth compositor height reveal, and accessible aria-expanded state.
 */
export const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  id,
  title,
  subtitle,
  icon,
  badge,
  defaultOpen = false,
  children,
  className = '',
  headerAction,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = id ? `${id}-panel` : undefined;

  return (
    <section
      id={id}
      className={`overflow-hidden rounded-2xl border border-[var(--pc-border)] bg-[var(--pc-surface)] shadow-xs ${className}`}
    >
      <div className="flex items-center justify-between gap-2 px-4 sm:px-5">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex min-h-[56px] flex-1 min-w-0 items-center gap-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pc-accent)]/40 rounded-xl cursor-pointer"
        >
          {icon && (
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--pc-mist)] text-[var(--pc-action)]">
              {icon}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 min-w-0">
              <span className="truncate font-display text-lg font-medium leading-snug text-[var(--pc-charcoal)]">
                {title}
              </span>
              {badge && (
                <span className="shrink-0 text-[11px] font-medium text-[var(--pc-muted)]">
                  {badge}
                </span>
              )}
            </span>
            {subtitle && (
              <span className="mt-0.5 block truncate text-xs text-[var(--pc-muted)]">
                {subtitle}
              </span>
            )}
          </span>
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--pc-muted)]">
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </span>
        </button>
        {headerAction && <div className="shrink-0">{headerAction}</div>}
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-[var(--pc-border)] px-4 py-4 sm:px-5 sm:py-5">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
