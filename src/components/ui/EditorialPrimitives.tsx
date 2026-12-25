import React from 'react';
import { ResilientImage } from './Primitives';
import { AnimatedCounter } from './MotionPrimitives';
import { ZenHeartIcon, ZenPlayIcon } from './ZenIcons';

export type SanctuaryTone = 'emerald' | 'twilight' | 'cedar' | 'lotus' | 'sage';

export const ATMOSPHERE_TONES: Record<
  SanctuaryTone,
  {
    overlayGradient: string;
    backdropWash: string;
  }
> = {
  emerald: {
    overlayGradient:
      'from-[#0D2118]/94 via-[#1B3B2B]/74 to-[#2E6150]/20',
    backdropWash:
      'bg-gradient-to-b from-[#1B3B2B]/14 via-transparent to-transparent dark:from-[#1B3B2B]/48',
  },
  twilight: {
    overlayGradient:
      'from-[#0A1822]/94 via-[#163447]/74 to-[#407088]/22',
    backdropWash:
      'bg-gradient-to-b from-[#1B3A4B]/14 via-transparent to-transparent dark:from-[#102A3A]/48',
  },
  cedar: {
    overlayGradient:
      'from-[#241A12]/94 via-[#4A3525]/72 to-[#9E7B2B]/22',
    backdropWash:
      'bg-gradient-to-b from-[#9E7B2B]/12 via-transparent to-transparent dark:from-[#3D2B1F]/44',
  },
  lotus: {
    overlayGradient:
      'from-[#14261D]/94 via-[#2F4F42]/72 to-[#8C6D2E]/22',
    backdropWash:
      'bg-gradient-to-b from-[#2F4F42]/14 via-transparent to-transparent dark:from-[#1C352A]/46',
  },
  sage: {
    overlayGradient:
      'from-[#0E2421]/94 via-[#1E4740]/72 to-[#5E9480]/20',
    backdropWash:
      'bg-gradient-to-b from-[#2E6150]/14 via-transparent to-transparent dark:from-[#16362E]/46',
  },
};

interface EditorialPosterCardProps {
  image: string;
  imageAlt: string;
  title: string;
  subtitle: string;
  metadata: string;
  actionLabel: string;
  authorLabel?: string;
  tone?: SanctuaryTone;
  onAction: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  compact?: boolean;
}

/**
 * Full-bleed gradient-blended poster card:
 * photography breathes across the upper visual zone and dissolves smoothly into saturated contrast scrims.
 */
export const EditorialPosterCard: React.FC<EditorialPosterCardProps> = ({
  image,
  imageAlt,
  title,
  subtitle,
  metadata,
  actionLabel,
  authorLabel,
  tone = 'emerald',
  onAction,
  isFavorite,
  onToggleFavorite,
  compact = false,
}) => {
  const toneStyles = ATMOSPHERE_TONES[tone];

  return (
    <article
      className={`group relative rounded-3xl overflow-hidden border border-[var(--pc-border)] shadow-md transition-transform duration-200 hover:-translate-y-0.5 ${
        compact ? 'min-h-[280px] sm:min-h-[300px]' : 'min-h-[320px] sm:min-h-[360px]'
      } flex flex-col justify-end`}
    >
      {/* Background photography */}
      <ResilientImage
        src={image}
        alt={imageAlt}
        className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
      />
      {/* Soft top transparency letting photography shine, melting smoothly into crisp contrast scrim */}
      <div
        className={`absolute inset-0 bg-gradient-to-t ${toneStyles.overlayGradient}`}
        aria-hidden="true"
      />
      <div
        className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/65 via-black/25 to-transparent"
        aria-hidden="true"
      />

      {/* Optional top-right favorite button */}
      {onToggleFavorite && (
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-label={isFavorite ? `Remove ${title} from favorites` : `Add ${title} to favorites`}
          aria-pressed={isFavorite}
          className="absolute top-4 right-4 z-20 min-h-[46px] min-w-[46px] rounded-full bg-black/40 hover:bg-black/60 border border-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
        >
          <ZenHeartIcon
            filled={Boolean(isFavorite)}
            className={`w-5 h-5 ${isFavorite ? 'text-[#D4AF37]' : ''}`}
          />
        </button>
      )}

      {/* Editorial Content anchored smoothly at bottom */}
      <div className="relative z-10 p-6 sm:p-8 pt-20 space-y-3 text-white">
        <div className="text-xs text-[#E8D5A3] font-semibold tracking-wide">{metadata}</div>

        <h3 className="font-display text-2xl sm:text-3xl font-semibold leading-tight text-white max-w-xl">
          {title}
        </h3>

        <p className="text-sm text-white/90 leading-relaxed line-clamp-2 max-w-xl">
          {subtitle}
        </p>

        <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onAction}
              className="inline-flex items-center gap-2 min-h-[48px] px-6 py-2.5 rounded-full bg-[#F7F5EF] text-[#14261D] hover:bg-[#E7EBE6] text-sm font-semibold shadow-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <ZenPlayIcon filled className="w-4 h-4" />
              <span>{actionLabel}</span>
            </button>
            {authorLabel && (
              <span className="text-xs text-white/85 whitespace-nowrap">{authorLabel}</span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};

interface FullBleedStageBackdropProps {
  image: string;
  alt: string;
  heightClass?: string;
}

/**
 * Full-bleed edge-to-edge backdrop for full-screen immersive players.
 * Dissolves smoothly downward via a CSS mask-image gradient directly into the WebGL liquid aurora
 * with zero hard rectangular card edges and zero backdrop-filter overhead.
 */
export const FullBleedStageBackdrop: React.FC<FullBleedStageBackdropProps> = ({
  image,
  alt,
  heightClass = 'h-[62dvh] sm:h-[68dvh]',
}) => {
  return (
    <div
      data-testid="fullbleed-stage-backdrop"
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 top-0 ${heightClass} z-[5] overflow-hidden select-none`}
      style={{
        maskImage:
          'linear-gradient(to bottom, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.82) 45%, rgba(0,0,0,0.34) 76%, rgba(0,0,0,0) 100%)',
        WebkitMaskImage:
          'linear-gradient(to bottom, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.82) 45%, rgba(0,0,0,0.34) 76%, rgba(0,0,0,0) 100%)',
      }}
    >
      <ResilientImage
        src={image}
        alt={alt}
        className="w-full h-full object-cover object-center scale-[1.02]"
      />
      {/* Top safety darkening scrim keeping Go Back, title & timer >= 4.5:1 legible */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/48 via-black/15 to-black/55" />
    </div>
  );
};

interface GradientHeroBannerProps {
  image: string;
  imageAlt: string;
  children: React.ReactNode;
  variant?: 'surface' | 'sleep' | 'dark';
  minHeightClass?: string;
  className?: string;
}

/**
 * Large seamless hero surface where photography spans the container and melts smoothly
 * into the surface gradient horizontally on desktop and vertically on mobile (zero hard split seam).
 */
export const GradientHeroBanner: React.FC<GradientHeroBannerProps> = ({
  image,
  imageAlt,
  children,
  variant = 'surface',
  minHeightClass = 'min-h-[320px] sm:min-h-[360px]',
  className = '',
}) => {
  const isSleep = variant === 'sleep';
  const isDark = variant === 'dark';

  const borderClass = isSleep
    ? 'border-[#D4AF37]/25 bg-[#0E251C]'
    : isDark
    ? 'border-white/15 bg-[#0B1F17]'
    : 'border-[var(--pc-border)] bg-[var(--pc-surface)]';

  const desktopScrim = isSleep
    ? 'bg-gradient-to-t from-[#0E251C] from-20% via-[#0E251C]/88 via-55% to-[#0E251C]/10 md:bg-gradient-to-r md:from-[#0E251C] md:from-28% md:via-[#0E251C]/88 md:via-56% md:to-transparent'
    : isDark
    ? 'bg-gradient-to-t from-[#0B1F17] from-20% via-[#0B1F17]/82 via-55% to-black/15 md:bg-gradient-to-r md:from-[#0B1F17] md:from-28% md:via-[#0B1F17]/82 md:via-56% md:to-transparent'
    : 'bg-gradient-to-t from-[var(--pc-surface)] from-20% via-[var(--pc-surface)]/92 via-55% to-transparent md:bg-gradient-to-r md:from-[var(--pc-surface)] md:from-28% md:via-[var(--pc-surface)]/90 md:via-56% md:to-transparent';

  return (
    <div
      className={`relative rounded-3xl overflow-hidden border shadow-md flex flex-col justify-end md:justify-center ${borderClass} ${minHeightClass} ${className}`}
    >
      {/* Full-bleed photography spanning container so there is never an internal seam */}
      <div className="absolute inset-0 overflow-hidden">
        <ResilientImage
          src={image}
          alt={imageAlt}
          className="w-full h-full object-cover object-center"
        />
      </div>

      {/* Multi-stop gradient dissolving photography cleanly into surface typography zone */}
      <div className={`absolute inset-0 pointer-events-none ${desktopScrim}`} aria-hidden="true" />
      <div
        className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/15 to-transparent pointer-events-none md:hidden"
        aria-hidden="true"
      />

      {/* Content occupies spacious readable zone without clipping */}
      <div className="relative z-10 w-full md:max-w-[66%] p-6 sm:p-8 pt-40 md:pt-8">{children}</div>
    </div>
  );
};

interface MoodAuraMedallionProps {
  mindfulDays: number;
  label?: string;
  elementLabel?: string;
}

/**
 * Translucent multi-ring organic aura badge harmonized with the active elemental sanctuary palette.
 */
export const MoodAuraMedallion: React.FC<MoodAuraMedallionProps> = ({
  mindfulDays,
  label,
  elementLabel,
}) => {
  return (
    <div className="flex flex-col items-center text-center py-2">
      <div className="relative w-40 h-40 flex items-center justify-center">
        {/* Soft breathing ambient glow behind medallion */}
        <div
          className="absolute -inset-3 rounded-full blur-2xl udo-emblem-glow pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, var(--pc-aura-2) 0%, var(--pc-aura-1) 48%, transparent 74%)',
          }}
          aria-hidden="true"
        />
        {/* Layered organic translucent aura rings */}
        <div
          className="absolute inset-0 rounded-full border border-[var(--pc-accent)]/35 sanctuary-drift"
          style={{
            background:
              'linear-gradient(45deg, var(--pc-aura-2) 0%, var(--pc-aura-1) 55%, transparent 100%)',
          }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-2 rounded-[44%] border border-[var(--pc-cyan)]/40 rotate-12"
          style={{
            background:
              'linear-gradient(225deg, var(--pc-aura-1) 0%, transparent 55%, var(--pc-aura-2) 100%)',
          }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-3.5 rounded-[47%] border border-[var(--pc-border)] -rotate-12 bg-[var(--pc-surface)]/75 backdrop-blur-md shadow-inner"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col items-center justify-center">
          <span className="font-mono-tabular text-4xl font-semibold text-[var(--pc-charcoal)]">
            <AnimatedCounter value={mindfulDays} />
          </span>
        </div>
      </div>
      {elementLabel && (
        <div className="text-xs font-medium text-[var(--pc-accent)] mt-1">{elementLabel}</div>
      )}
      <p className="text-sm font-medium text-[var(--pc-charcoal)] mt-1.5">
        {label ||
          `You practiced mindfully across ${mindfulDays} ${mindfulDays === 1 ? 'day' : 'days'}`}
      </p>
    </div>
  );
};

