import React from 'react';
import { ZenHeadphonesIcon } from '../ui/ZenIcons';

interface HeadphoneTipBannerProps {
  variant?: 'surface' | 'night' | 'overlay';
  title?: string;
  message?: string;
  className?: string;
}

/**
 * Calm editorial listening tip encouraging headphones for the cleanest,
 * richest stereo depth, 8D spatial placement, and gentle binaural clarity.
 */
export const HeadphoneTipBanner: React.FC<HeadphoneTipBannerProps> = ({
  variant = 'surface',
  title = 'Best experienced with headphones',
  message = 'For the cleanest, richest stereo depth, 8D spatial immersion, and gentle low-end warmth, put on headphones and keep volume comfortable.',
  className = '',
}) => {
  const styles =
    variant === 'night'
      ? {
          wrap: 'bg-[#0E251C] border-[#D4AF37]/25 text-[#F3F1EA]',
          iconWrap: 'bg-[#132E22] border-[#D4AF37]/30 text-[#D4AF37]',
          title: 'text-[#F3F1EA]',
          text: 'text-[#B4C4BC]',
        }
      : variant === 'overlay'
      ? {
          wrap: 'bg-black/26 border-white/18 text-white backdrop-blur-md',
          iconWrap: 'bg-white/15 border-white/25 text-white',
          title: 'text-white',
          text: 'text-white/82',
        }
      : {
          wrap: 'bg-[var(--pc-mist)]/65 border-[var(--pc-border)] text-[var(--pc-charcoal)]',
          iconWrap: 'bg-[var(--pc-surface)] border-[var(--pc-border)] text-[var(--pc-accent)]',
          title: 'text-[var(--pc-charcoal)]',
          text: 'text-[var(--pc-muted)]',
        };

  return (
    <div
      role="note"
      data-testid="headphone-advisory-banner"
      className={`flex items-start gap-3 rounded-2xl border px-4 py-3 ${styles.wrap} ${className}`}
    >
      <div
        className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${styles.iconWrap}`}
        aria-hidden="true"
      >
        <ZenHeadphonesIcon className="w-[18px] h-[18px]" animated />
      </div>
      <div className="min-w-0 space-y-0.5">
        <div className={`text-xs font-semibold leading-snug ${styles.title}`}>{title}</div>
        <p className={`text-xs leading-relaxed ${styles.text}`}>{message}</p>
      </div>
    </div>
  );
};
