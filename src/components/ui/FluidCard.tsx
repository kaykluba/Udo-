import React from 'react';
import { SoundTrack } from '../../types/wellness';
import { SOUND_STEM_ICON_MAP, ZenArrowRightIcon } from './ZenIcons';

export interface FluidCardProps {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'warm' | 'cool';
  onAction?: () => void;
  actionLabel?: string;
  className?: string;
  padding?: 'sm' | 'md' | 'lg';
}

/**
 * Frontify-proportioned card fused with subtle element-tinted layered fluid gradients
 * and an optional high-contrast circular arrow button.
 */
export const FluidCard: React.FC<FluidCardProps> = ({
  children,
  variant = 'primary',
  onAction,
  actionLabel = 'Open',
  className = '',
  padding = 'md',
}) => {
  const padClass = padding === 'sm' ? 'p-4' : padding === 'lg' ? 'p-6 sm:p-8' : 'p-5 sm:p-6';

  const gradientByVariant: Record<NonNullable<FluidCardProps['variant']>, string> = {
    primary: 'linear-gradient(135deg, var(--pc-fluid-a) 0%, var(--pc-fluid-b) 55%, var(--pc-fluid-c) 100%)',
    secondary: 'linear-gradient(145deg, var(--pc-fluid-b) 0%, var(--pc-fluid-a) 60%, var(--pc-plum) 100%)',
    warm: 'linear-gradient(135deg, var(--pc-fluid-c) 0%, var(--pc-fluid-a) 65%, var(--pc-fluid-b) 100%)',
    cool: 'linear-gradient(140deg, var(--pc-fluid-a) 0%, var(--pc-cyan) 58%, var(--pc-fluid-c) 100%)',
  };

  return (
    <div
      className={`relative overflow-hidden rounded-[26px] text-[var(--pc-fluid-card-fg)] shadow-lg shadow-black/10 dark:shadow-black/35 transition-transform duration-200 ${
        onAction ? 'hover:-translate-y-0.5' : ''
      } ${padClass} ${className}`}
      style={{ background: gradientByVariant[variant] }}
    >
      {/* Layered animated liquid gradient blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-14 -right-10 w-52 h-52 rounded-full opacity-40 blur-xl udo-liquid-float"
        style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.45) 0%, transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-10 w-56 h-56 rounded-full opacity-35 blur-2xl udo-liquid-float-alt"
        style={{ background: 'radial-gradient(circle, var(--pc-fluid-c) 0%, transparent 72%)' }}
      />

      <div className="relative z-10 flex flex-col h-full justify-between gap-4">
        <div className="min-w-0">{children}</div>
        {onAction && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onAction}
              aria-label={actionLabel}
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white text-[#16133B] shadow-md transition-transform duration-150 hover:scale-105 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <ZenArrowRightIcon className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export interface SoundIconTileProps {
  sound: SoundTrack;
  volume: number; // 0..1
  onToggle: () => void;
  onVolumeChange: (nextVolume: number) => void;
}

/**
 * Animated nature/animal/instrument sound stem tile with an SVG radial volume ring.
 * Designed for high legibility (elderly-friendly contrast, labels, and large 44px+ hit targets).
 */
export const SoundIconTile: React.FC<SoundIconTileProps> = ({
  sound,
  volume,
  onToggle,
  onVolumeChange,
}) => {
  const Icon = SOUND_STEM_ICON_MAP[sound.id];
  const active = volume > 0.01;
  const pct = Math.round(volume * 100);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, volume)));

  return (
    <div
      className={`rounded-2xl border p-4 flex flex-col items-center text-center transition-all duration-200 ${
        active
          ? 'bg-[var(--pc-active-card)] border-[var(--pc-accent)] shadow-sm'
          : 'bg-[var(--pc-surface)] border-[var(--pc-border)] hover:border-[var(--pc-accent)]/45'
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={active}
        aria-label={`${sound.title} (${active ? `${pct}% active, tap to mute` : 'off, tap to layer'})`}
        className="group relative flex flex-col items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pc-accent)] rounded-2xl p-1"
      >
        <div className="relative w-20 h-20 flex items-center justify-center">
          <svg viewBox="0 0 84 84" className="w-20 h-20 -rotate-90" aria-hidden="true">
            <circle
              cx="42"
              cy="42"
              r={radius}
              fill="none"
              stroke="var(--pc-mist)"
              strokeWidth="5"
            />
            <circle
              cx="42"
              cy="42"
              r={radius}
              fill="none"
              stroke="var(--pc-accent)"
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-300"
            />
          </svg>
          <div
            className={`absolute inset-2.5 rounded-full flex items-center justify-center transition-colors ${
              active
                ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] shadow-sm'
                : 'bg-[var(--pc-mist)]/70 text-[var(--pc-charcoal)] group-hover:bg-[var(--pc-hover)]'
            }`}
          >
            <Icon className="w-8 h-8" animated={active} />
          </div>
        </div>

        <span className="mt-2.5 text-sm font-semibold text-[var(--pc-charcoal)] leading-snug">
          {sound.title}
        </span>
        <span
          className={`mt-0.5 text-xs font-mono-tabular ${
            active ? 'text-[var(--pc-accent)] font-semibold' : 'text-[var(--pc-muted)]'
          }`}
        >
          {active ? `${pct}%` : 'Tap to add'}
        </span>
      </button>

      {/* Accessible Ring Level Slider */}
      <div className="w-full mt-3 pt-2.5 border-t border-[var(--pc-border)]">
        <label className="sr-only" htmlFor={`ring-vol-${sound.id}`}>
          {sound.title} volume
        </label>
        <input
          id={`ring-vol-${sound.id}`}
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
          className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-[var(--pc-mist)] accent-[var(--pc-action)]"
        />
      </div>
    </div>
  );
};
