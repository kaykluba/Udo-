import React, { useState } from 'react';

export const UDO_LOGO_SRC = '/src/assets/images/udo_circular_logo_1798151843530.jpg';

const SIZE_MAP = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-14 h-14',
} as const;

/**
 * Circular Udo sanctuary emblem: deep botanical emerald medallion with antique gold
 * open enso breath circle, lotus sprout, and luminous dawn crescent.
 */
export const UdoLogoMark: React.FC<{
  size?: keyof typeof SIZE_MAP;
  className?: string;
  ambientGlow?: boolean;
}> = ({ size = 'sm', className = '', ambientGlow = false }) => {
  const [failed, setFailed] = useState(false);

  const glowLayer = ambientGlow ? (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -inset-1.5 rounded-full udo-emblem-glow"
      style={{
        background:
          'radial-gradient(circle, rgba(212,175,55,0.42) 0%, rgba(27,59,43,0.22) 52%, transparent 74%)',
      }}
    />
  ) : null;

  if (failed) {
    return (
      <span className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
        {glowLayer}
        <span
          aria-hidden="true"
          className={`${SIZE_MAP[size]} relative z-10 rounded-full bg-[#142A20] border border-[#D4AF37]/45 inline-flex items-center justify-center shadow-sm`}
        >
          <svg viewBox="0 0 36 36" className="w-[74%] h-[74%]" fill="none">
            <path
              d="M25.5 9.2A11.5 11.5 0 1 1 10.5 9.2"
              stroke="#D4AF37"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="18" cy="7.5" r="2" fill="#F4ECCE" />
            <path
              d="M18 24V15.5M18 20.5C15.2 20 13.5 18 13.5 15.8M18 20.5C20.8 20 22.5 18 22.5 15.8"
              stroke="#A4C7B3"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        </span>
      </span>
    );
  }

  return (
    <span className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      {glowLayer}
      <span
        className={`${SIZE_MAP[size]} relative z-10 rounded-full overflow-hidden inline-flex items-center justify-center bg-[#142A20] ring-1 ring-[#D4AF37]/40 shadow-sm`}
      >
        <img
          src={UDO_LOGO_SRC}
          alt=""
          aria-hidden="true"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover scale-[1.06]"
        />
      </span>
    </span>
  );
};
