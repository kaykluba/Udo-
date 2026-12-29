import React from 'react';
import { MissionBadgeId, SoundSourceId } from '../../types/wellness';

export interface ZenIconProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
  animated?: boolean;
  filled?: boolean;
}

const baseProps = (className: string, props: React.SVGProps<SVGSVGElement>) => ({
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.1,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className: `shrink-0 ${className}`,
  'aria-hidden': true as const,
  ...props,
});

/** Sanctuary Torii / Quiet Roof (Home) */
export const ZenHomeIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M3.5 9.5C7 6.8 17 6.8 20.5 9.5" />
    <path d="M5.5 6.2C9 4.8 15 4.8 18.5 6.2" />
    <path d="M7.5 9.5V19.5M16.5 9.5V19.5" />
    <path d="M5 19.5H19" />
    <circle cx="12" cy="14" r="2.2" className={animated ? 'zen-anim-breathe' : undefined} />
  </svg>
);

/** Lotus Blossom (Explore) */
export const ZenLotusIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path
      d="M12 4C9.7 7.8 9.7 12.2 12 15.5C14.3 12.2 14.3 7.8 12 4Z"
      className={animated ? 'zen-anim-breathe' : undefined}
    />
    <path d="M12 15.5C8.3 14.2 6 10.8 6.4 7.3C9.2 8 11 10.8 12 15.5Z" />
    <path d="M12 15.5C15.7 14.2 18 10.8 17.6 7.3C14.8 8 13 10.8 12 15.5Z" />
    <path d="M4.2 13C6.7 15.8 9.2 16.5 12 16.5C14.8 16.5 17.3 15.8 19.8 13" />
    <path d="M6.5 19.3C9.5 18.4 14.5 18.4 17.5 19.3" />
  </svg>
);

/** Hand-drawn open Ensō circle (Practice) */
export const ZenEnsoIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M18.4 7.1A8.3 8.3 0 1 0 19.9 14.7" />
    <circle cx="12" cy="12" r="2.3" className={animated ? 'zen-anim-breathe' : undefined} />
  </svg>
);

/** Balanced River Stone Cairn (Progress) */
export const ZenStoneIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <rect x="4.5" y="15.5" width="15" height="4.2" rx="2.1" />
    <rect x="6.8" y="10.4" width="10.4" height="3.8" rx="1.9" />
    <rect
      x="9"
      y="5.2"
      width="6"
      height="3.8"
      rx="1.9"
      className={animated ? 'zen-anim-wave' : undefined}
    />
  </svg>
);

/** Quiet Breath Vessel / Sanctuary Person (Profile) */
export const ZenVesselIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <circle cx="12" cy="7.5" r="3.3" className={animated ? 'zen-anim-breathe' : undefined} />
    <path d="M5.2 19.5C6 15.5 8.7 13.5 12 13.5C15.3 13.5 18 15.5 18.8 19.5" />
    <path d="M9.2 19.5H14.8" />
  </svg>
);

/** Organic Breath Ripple (Breathing Studio) */
export const ZenBreathIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path
      d="M4 10.5C6.5 10.5 7.5 6.8 10.5 6.8C12.8 6.8 14 8.4 14 10C14 11.7 12.6 12.8 10.8 12.8H4"
      className={animated ? 'zen-anim-wave' : undefined}
    />
    <path
      d="M4 16.2H16.6C18.5 16.2 20 14.6 20 12.8C20 11 18.5 9.6 16.6 9.6"
      className={animated ? 'zen-anim-pulse' : undefined}
    />
    <path d="M8.5 19.4H14.5" />
  </svg>
);

/** Graceful Yoga Arch (Yoga Studio) */
export const ZenYogaIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <circle cx="12" cy="5.5" r="2.1" className={animated ? 'zen-anim-breathe' : undefined} />
    <path d="M6.2 10.6C8.4 8.9 15.6 8.9 17.8 10.6" />
    <path d="M12 9.4V15.5" />
    <path d="M5.8 19.6C7.8 17 10 15.5 12 15.5C14 15.5 16.2 17 18.2 19.6" />
  </svg>
);

/** Still Lake Horizon (Meditation Studio) */
export const ZenHorizonIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path
      d="M12 5.6A5.2 5.2 0 0 0 6.8 10.8H17.2A5.2 5.2 0 0 0 12 5.6Z"
      className={animated ? 'zen-anim-breathe' : undefined}
    />
    <path d="M3.8 14.5H20.2" />
    <path d="M6.5 17.6H17.5" className={animated ? 'zen-anim-pulse' : undefined} />
    <path d="M9.5 20.5H14.5" />
  </svg>
);

/** Singing Bowl & Resonance (Sound Studio) */
export const ZenBowlIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M4.3 12.6H19.7C19.7 16.8 16.6 19.5 12 19.5C7.4 19.5 4.3 16.8 4.3 12.6Z" />
    <path d="M8.5 19.5H15.5" />
    <path d="M8.4 8.5C10 7.1 14 7.1 15.6 8.5" className={animated ? 'zen-anim-wave' : undefined} />
    <path
      d="M10.4 5.3C11.3 4.5 12.7 4.5 13.6 5.3"
      className={animated ? 'zen-anim-pulse-delay' : undefined}
    />
  </svg>
);

/** Crescent Moon & Quiet Star (Sleep Studio) */
export const ZenMoonIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M17.8 14.9A6.6 6.6 0 0 1 9.1 6.2A7.3 7.3 0 1 0 17.8 14.9Z" />
    <path d="M16.8 5.2V8.6M15.1 6.9H18.5" className={animated ? 'zen-anim-pulse' : undefined} />
  </svg>
);

/** Bamboo / Transformation Sprout (Habit Transformation & Craving Support) */
export const ZenSproutIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M12 20.2V9.5" />
    <g className={animated ? 'zen-anim-sway' : undefined}>
      <path d="M12 12.8C8 12.8 5.8 10.1 5.8 7C9.4 7 12 9 12 12.8Z" />
      <path d="M12 10.1C12 6.7 14.6 4.4 18.2 4.4C18.2 8.1 15.6 10.1 12 10.1Z" />
    </g>
  </svg>
);

/** Minimal Journal & Brush (Personal Journal) */
export const ZenJournalIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <rect x="5.8" y="3.8" width="12.4" height="16.4" rx="2.6" />
    <path d="M9.6 3.8V20.2" />
    <path d="M12.5 9.5H15.6M12.5 13.2H15.6" className={animated ? 'zen-anim-pulse' : undefined} />
  </svg>
);

/** Quiet Sanctuary Dawn Star (Inspiration / Milestones) */
export const ZenDawnStarIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path
      d="M12 3.3C12.9 8.4 15.6 11.1 20.7 12C15.6 12.9 12.9 15.6 12 20.7C11.1 15.6 8.4 12.9 3.3 12C8.4 11.1 11.1 8.4 12 3.3Z"
      className={animated ? 'zen-anim-breathe' : undefined}
    />
  </svg>
);

/** Soft Sanctuary Play Arrow */
export const ZenPlayIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  filled = false,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path
      d="M7.5 5.6C7.5 4.9 8.3 4.5 8.9 4.9L18.4 11.3C19 11.7 19 12.6 18.4 13L8.9 19.1C8.3 19.5 7.5 19.1 7.5 18.4V5.6Z"
      fill={filled ? 'currentColor' : 'none'}
      className={animated ? 'zen-anim-breathe' : undefined}
    />
  </svg>
);

/** Balanced Pause Pillars */
export const ZenPauseIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <rect x="6.5" y="5" width="3.8" height="14" rx="1.9" className={animated ? 'zen-anim-pulse' : undefined} />
    <rect x="13.7" y="5" width="3.8" height="14" rx="1.9" className={animated ? 'zen-anim-pulse-delay' : undefined} />
  </svg>
);

/** River-Stone Soft Stop */
export const ZenStopIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = false,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <rect x="5.8" y="5.8" width="12.4" height="12.4" rx="3.2" className={animated ? 'zen-anim-breathe' : undefined} />
  </svg>
);

/** Acoustic Rewind */
export const ZenSkipBackIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = false,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M6.2 5.5V18.5" />
    <path
      d="M17.8 6.4L10.4 12L17.8 17.6V6.4Z"
      className={animated ? 'zen-anim-breathe' : undefined}
    />
  </svg>
);

/** Acoustic Advance */
export const ZenSkipForwardIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = false,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M17.8 5.5V18.5" />
    <path
      d="M6.2 6.4L13.6 12L6.2 17.6V6.4Z"
      className={animated ? 'zen-anim-breathe' : undefined}
    />
  </svg>
);

/** Graceful Reed Arrow Right */
export const ZenArrowRightIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M4.5 12H19" />
    <path d="M13.5 6.5L19.2 12L13.5 17.5" className={animated ? 'zen-anim-wave' : undefined} />
  </svg>
);

/** Organic Rounded Chevron Left */
export const ZenChevronLeftIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M14.8 5.5L8.5 12L14.8 18.5" />
  </svg>
);

/** Organic Rounded Chevron Right */
export const ZenChevronRightIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M9.2 5.5L15.5 12L9.2 18.5" />
  </svg>
);

/** Botanical Balanced Plus */
export const ZenPlusIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M12 4.8V19.2M4.8 12H19.2" className={animated ? 'zen-anim-breathe' : undefined} />
  </svg>
);

/** High-Visibility Sanctuary Seal Checkmark */
export const ZenCheckIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = false,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M4.8 12.6L9.6 17.4L19.4 6.8" className={animated ? 'zen-anim-breathe' : undefined} />
  </svg>
);

/** Clear Sanctuary Close Mark */
export const ZenCloseIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M6 6L18 18M18 6L6 18" />
  </svg>
);

/** Gentle Sanctuary Refresh Cycle */
export const ZenRefreshIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <g className={animated ? 'zen-anim-sway' : undefined}>
      <path d="M19.2 10.5A7.4 7.4 0 0 0 6.8 6.8L4.6 9" />
      <path d="M4.6 4.8V9H8.8" />
      <path d="M4.8 13.5A7.4 7.4 0 0 0 17.2 17.2L19.4 15" />
      <path d="M19.4 19.2V15H15.2" />
    </g>
  </svg>
);

/** Cyclical Return / Repeat Session */
export const ZenRotateBackIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <g className={animated ? 'zen-anim-sway' : undefined}>
      <path d="M4.6 10.4A7.6 7.6 0 1 1 6.5 17.4" />
      <path d="M4.2 5.4V10.6H9.4" />
    </g>
  </svg>
);

/** Sanctuary Lens Search */
export const ZenSearchIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <circle cx="10.8" cy="10.8" r="6.3" />
    <path d="M15.6 15.6L19.8 19.8" />
    <circle cx="9.2" cy="9.2" r="1.1" className={animated ? 'zen-anim-pulse' : undefined} />
  </svg>
);

/** Warm Sanctuary Heart (Pulse + Fillable) */
export const ZenHeartIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  filled = false,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path
      d="M12 20C12 20 4.5 14.9 4.5 9.4C4.5 6.8 6.6 4.8 9.1 4.8C10.5 4.8 11.4 5.5 12 6.5C12.6 5.5 13.5 4.8 14.9 4.8C17.4 4.8 19.5 6.8 19.5 9.4C19.5 14.9 12 20 12 20Z"
      fill={filled ? 'currentColor' : 'none'}
      className={animated ? 'zen-anim-breathe' : undefined}
    />
  </svg>
);

/** Silk Ribbon Bookmark (Fillable) */
export const ZenBookmarkIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  filled = false,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path
      d="M6.5 4.6C6.5 4 7 3.5 7.6 3.5H16.4C17 3.5 17.5 4 17.5 4.6V20.2L12 16.4L6.5 20.2V4.6Z"
      fill={filled ? 'currentColor' : 'none'}
      className={animated ? 'zen-anim-wave' : undefined}
    />
  </svg>
);

/** Acoustic Resonance Volume On */
export const ZenVolumeOnIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M4.2 9.5H8L12.8 5.2V18.8L8 14.5H4.2V9.5Z" />
    <path d="M16 9.1C17.2 10.5 17.2 13.5 16 14.9" className={animated ? 'zen-anim-pulse' : undefined} />
    <path
      d="M18.6 6.6C20.8 9.5 20.8 14.5 18.6 17.4"
      className={animated ? 'zen-anim-pulse-delay' : undefined}
    />
  </svg>
);

/** Stillness Volume Muted */
export const ZenVolumeOffIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M4.2 9.5H8L12.8 5.2V18.8L8 14.5H4.2V9.5Z" />
    <path d="M16 9.5L20.4 14.5M20.4 9.5L16 14.5" />
  </svg>
);

/** Stone Balance Sliders */
export const ZenSlidersIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M4.5 6.8H19.5M4.5 12H19.5M4.5 17.2H19.5" />
    <circle cx="9" cy="6.8" r="2.1" fill="var(--pc-surface, #fff)" className={animated ? 'zen-anim-pulse' : undefined} />
    <circle cx="15" cy="12" r="2.1" fill="var(--pc-surface, #fff)" className={animated ? 'zen-anim-pulse-delay' : undefined} />
    <circle cx="10.2" cy="17.2" r="2.1" fill="var(--pc-surface, #fff)" />
  </svg>
);

/** Stacked Acoustic Planes (Layers) */
export const ZenLayersIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M12 4L3.8 8.4L12 12.8L20.2 8.4L12 4Z" className={animated ? 'zen-anim-wave' : undefined} />
    <path d="M3.8 12.2L12 16.6L20.2 12.2" />
    <path d="M3.8 16L12 20.2L20.2 16" />
  </svg>
);

/** Harmonic Mandala Disc */
export const ZenDiscIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <circle cx="12" cy="12" r="8.8" />
    <g className={animated ? 'zen-anim-orbit' : undefined}>
      <path d="M12 6.2A5.8 5.8 0 0 1 17.8 12" />
      <path d="M12 17.8A5.8 5.8 0 0 1 6.2 12" />
    </g>
    <circle cx="12" cy="12" r="2.2" />
  </svg>
);

/** Sanctuary Acoustic Headphones */
export const ZenHeadphonesIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M4.5 14V12A7.5 7.5 0 0 1 19.5 12V14" />
    <rect x="4" y="13.2" width="3.8" height="6" rx="1.9" className={animated ? 'zen-anim-pulse' : undefined} />
    <rect x="16.2" y="13.2" width="3.8" height="6" rx="1.9" className={animated ? 'zen-anim-pulse-delay' : undefined} />
  </svg>
);

/** Sanctuary Vault Save */
export const ZenSaveIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M5.5 4.2H15.8L19.5 7.9V18.6C19.5 19.3 19 19.8 18.3 19.8H5.7C5 19.8 4.5 19.3 4.5 18.6V5.4C4.5 4.7 5 4.2 5.5 4.2Z" />
    <path d="M8.5 4.2V8.8H15V4.2" />
    <circle cx="12" cy="14.2" r="2.3" />
  </svg>
);

/** Branching Constellation Share */
export const ZenShareIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <circle cx="17.5" cy="5.8" r="2.5" className={animated ? 'zen-anim-pulse' : undefined} />
    <circle cx="6.5" cy="12" r="2.5" />
    <circle cx="17.5" cy="18.2" r="2.5" className={animated ? 'zen-anim-pulse-delay' : undefined} />
    <path d="M8.7 10.8L15.3 7.1M8.7 13.2L15.3 16.9" />
  </svg>
);

/** Calm Stream Download */
export const ZenDownloadIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <g className={animated ? 'zen-anim-wave' : undefined}>
      <path d="M12 4.2V14.8" />
      <path d="M7.6 10.6L12 15.2L16.4 10.6" />
    </g>
    <path d="M4.5 16.8V18.2C4.5 19.2 5.3 19.8 6.3 19.8H17.7C18.7 19.8 19.5 19.2 19.5 18.2V16.8" />
  </svg>
);

/** Clear Release Vessel (Delete / Clear) */
export const ZenTrashIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M4.5 6.8H19.5" />
    <path d="M9.2 6.8V4.6C9.2 4.1 9.6 3.7 10.1 3.7H13.9C14.4 3.7 14.8 4.1 14.8 4.6V6.8" />
    <path d="M6.8 6.8L7.6 18.4C7.7 19.2 8.3 19.8 9.1 19.8H14.9C15.7 19.8 16.3 19.2 16.4 18.4L17.2 6.8" />
    <path d="M10.2 10.4V16.2M13.8 10.4V16.2" />
  </svg>
);

/** Calligraphy Reed Pen (Edit) */
export const ZenEditIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M13.8 5.4L18.6 10.2L8.4 20.4H3.6V15.6L13.8 5.4Z" />
    <path d="M11.8 7.4L16.6 12.2" className={animated ? 'zen-anim-pulse' : undefined} />
  </svg>
);

/** Guided Transcript Manuscript */
export const ZenTranscriptIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M6.5 3.8H14.8L18.5 7.5V19C18.5 19.7 18 20.2 17.3 20.2H6.5C5.8 20.2 5.3 19.7 5.3 19V5C5.3 4.3 5.8 3.8 6.5 3.8Z" />
    <path d="M8.8 11.2H15.2M8.8 14.8H15.2M8.8 17.8H12.5" className={animated ? 'zen-anim-pulse' : undefined} />
  </svg>
);

/** Open Sanctuary Notebook */
export const ZenBookIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M12 6.8C9.8 5.1 6.2 4.8 3.8 5.5V18.2C6.2 17.5 9.8 17.8 12 19.5C14.2 17.8 17.8 17.5 20.2 18.2V5.5C17.8 4.8 14.2 5.1 12 6.8Z" />
    <path d="M12 6.8V19.5" className={animated ? 'zen-anim-breathe' : undefined} />
  </svg>
);

/** Lunar Rhythm Calendar */
export const ZenCalendarIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <rect x="4" y="5.5" width="16" height="14.5" rx="2.6" />
    <path d="M4 10H20" />
    <path d="M8.2 3.8V7.2M15.8 3.8V7.2" />
    <circle cx="12" cy="14.8" r="1.8" className={animated ? 'zen-anim-breathe' : undefined} />
  </svg>
);

/** Radiant Sanctuary Sun (Theme Light / Warmth) */
export const ZenSunIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <circle cx="12" cy="12" r="4" className={animated ? 'zen-anim-breathe' : undefined} />
    <g className={animated ? 'zen-anim-orbit' : undefined}>
      <path d="M12 3.2V5.2M12 18.8V20.8M3.2 12H5.2M18.8 12H20.8M5.8 5.8L7.2 7.2M16.8 16.8L18.2 18.2M18.2 5.8L16.8 7.2M7.2 16.8L5.8 18.2" />
    </g>
  </svg>
);

/** Quiet Night Theme Moon */
export const ZenMoonThemeIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => <ZenMoonIcon className={className} animated={animated} {...props} />;

/** Protective Sanctuary Shield */
export const ZenShieldIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path
      d="M12 3.6L19 6.6V11.8C19 16.3 15.9 19.4 12 20.8C8.1 19.4 5 16.3 5 11.8V6.6L12 3.6Z"
      className={animated ? 'zen-anim-breathe' : undefined}
    />
  </svg>
);

/** Protective Shield with Verified Seal */
export const ZenShieldCheckIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M12 3.6L19 6.6V11.8C19 16.3 15.9 19.4 12 20.8C8.1 19.4 5 16.3 5 11.8V6.6L12 3.6Z" />
    <path d="M9 12.2L11.2 14.4L15.4 9.8" className={animated ? 'zen-anim-pulse' : undefined} />
  </svg>
);

/** Attentive Sanctuary Beacon Alert */
export const ZenAlertIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <circle cx="12" cy="12" r="8.6" />
    <path d="M12 8V12.8" className={animated ? 'zen-anim-pulse' : undefined} />
    <circle cx="12" cy="16.2" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);

/** Protective Safety Guidance Beacon */
export const ZenShieldAlertIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M12 3.6L19 6.6V11.8C19 16.3 15.9 19.4 12 20.8C8.1 19.4 5 16.3 5 11.8V6.6L12 3.6Z" />
    <path d="M12 8.2V12.5" className={animated ? 'zen-anim-pulse' : undefined} />
    <circle cx="12" cy="15.8" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);

/** Private Sanctuary Padlock */
export const ZenLockIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <rect x="5.5" y="10.5" width="13" height="9.2" rx="2.5" />
    <path d="M8.5 10.5V7.8A3.5 3.5 0 0 1 15.5 7.8V10.5" />
    <circle cx="12" cy="15.1" r="1.3" className={animated ? 'zen-anim-pulse' : undefined} />
  </svg>
);

/** Smooth Orbital Ensō Spinner */
export const ZenSpinnerIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M12 3.8A8.2 8.2 0 1 1 5.6 17.1" className="zen-anim-spin" />
  </svg>
);

/** Sanctuary Chime Bell */
export const ZenBellIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <g className={animated ? 'zen-anim-sway' : undefined}>
      <path d="M6.5 10.5A5.5 5.5 0 0 1 17.5 10.5C17.5 14.2 19 16 19.8 17H4.2C5 16 6.5 14.2 6.5 10.5Z" />
      <path d="M10 19.5A2 2 0 0 0 14 19.5" />
    </g>
  </svg>
);

/** Elderly-Friendly Accessibility Comfort Emblem */
export const ZenAccessibilityIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="8.2" r="1.4" className={animated ? 'zen-anim-breathe' : undefined} />
    <path d="M8.2 11.4H15.8" />
    <path d="M12 11.4V15.2M10 17.4L12 14.8L14 17.4" />
  </svg>
);

/** Sanctuary Exit Threshold */
export const ZenLogOutIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M9.5 4.5H6.2C5.2 4.5 4.5 5.2 4.5 6.2V17.8C4.5 18.8 5.2 19.5 6.2 19.5H9.5" />
    <path d="M10.5 12H19.5" />
    <path d="M15.8 8.2L19.6 12L15.8 15.8" />
  </svg>
);

/** Sanctuary Community Figures */
export const ZenCommunityIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <circle cx="9.2" cy="8.4" r="2.8" className={animated ? 'zen-anim-breathe' : undefined} />
    <path d="M4.2 19.2C4.8 15.8 6.8 14.2 9.2 14.2C11.6 14.2 13.6 15.8 14.2 19.2" />
    <circle cx="15.8" cy="9.4" r="2.2" />
    <path d="M15.6 14.4C17.6 14.7 19.2 16.2 19.8 19.2" />
  </svg>
);

/** Support Helpline Handset */
export const ZenPhoneIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M6.4 4.8H9.2L10.6 8.4L8.6 9.8C9.8 12.2 11.8 14.2 14.2 15.4L15.6 13.4L19.2 14.8V17.6C19.2 18.7 18.3 19.6 17.2 19.5C10.2 18.9 5.1 13.8 4.5 6.8C4.4 5.7 5.3 4.8 6.4 4.8Z" />
    <path d="M14.5 5.4C16.8 5.9 18.1 7.2 18.6 9.5" className={animated ? 'zen-anim-pulse' : undefined} />
  </svg>
);

/** Modular Sanctuary Workspace Grid */
export const ZenSanctuaryGridIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <rect x="4.2" y="4.2" width="6.5" height="6.5" rx="1.8" className={animated ? 'zen-anim-breathe' : undefined} />
    <rect x="13.3" y="4.2" width="6.5" height="6.5" rx="1.8" />
    <rect x="4.2" y="13.3" width="6.5" height="6.5" rx="1.8" />
    <rect x="13.3" y="13.3" width="6.5" height="6.5" rx="1.8" />
  </svg>
);

/** Reviewed Guidance Seal */
export const ZenFileCheckIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M6.5 3.8H14.6L18.5 7.7V19C18.5 19.7 18 20.2 17.3 20.2H6.5C5.8 20.2 5.3 19.7 5.3 19V5C5.3 4.3 5.8 3.8 6.5 3.8Z" />
    <path d="M8.8 13.4L11 15.6L15.4 11" className={animated ? 'zen-anim-pulse' : undefined} />
  </svg>
);

/** Unrolled Sanctuary Scroll (Logs / Guidelines) */
export const ZenScrollIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M7.5 4.2H17.2C18.6 4.2 19.5 5.1 19.5 6.5V17.4C19.5 18.8 18.6 19.8 17.2 19.8H6.5C5.1 19.8 4.2 18.8 4.2 17.4V7.5C4.2 5.7 5.7 4.2 7.5 4.2Z" />
    <path d="M8.6 9.5H15.4M8.6 13.2H15.4M8.6 16.5H12.5" className={animated ? 'zen-anim-pulse' : undefined} />
  </svg>
);

/* ============================================================================
   BESPOKE ANIMATED SOUND STEM ICONS (All 13 Udo Sound Sources — Elderly-Legible)
   ============================================================================ */

/** Gentle Cloud & Animated Raindrops (Rain) */
export const ZenRainIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path
      d="M7.2 13.6H16.9C18.8 13.6 20.2 12.2 20.2 10.4C20.2 8.7 18.9 7.3 17.1 7.2C16.4 5 14.3 3.6 11.9 3.6C9 3.6 6.7 5.8 6.5 8.6C5 8.9 3.8 10.1 3.8 11.6C3.8 12.8 5.2 13.6 7.2 13.6Z"
      className={animated ? 'zen-anim-breathe' : undefined}
    />
    <path d="M8.2 16.2L7.2 19.5" className={animated ? 'zen-anim-rain' : undefined} />
    <path
      d="M12.2 16.4L11.2 20.1"
      className={animated ? 'zen-anim-rain' : undefined}
      style={animated ? { animationDelay: '0.45s' } : undefined}
    />
    <path
      d="M16.2 16.2L15.2 19.5"
      className={animated ? 'zen-anim-rain' : undefined}
      style={animated ? { animationDelay: '0.9s' } : undefined}
    />
  </svg>
);

/** Rolling Thunder Cloud & Luminous Bolt (Thunder) */
export const ZenThunderIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M6.8 13.5H17.3C19.1 13.5 20.4 12.1 20.4 10.4C20.4 8.8 19.1 7.4 17.4 7.3C16.7 5.1 14.6 3.7 12.2 3.7C9.4 3.7 7.1 5.8 6.9 8.5C5.2 8.8 3.9 10 3.9 11.4C3.9 12.7 5.1 13.5 6.8 13.5Z" />
    <path
      d="M12.6 13.5L10.3 17.2H13.7L11.4 21"
      className={animated ? 'zen-anim-pulse' : undefined}
    />
  </svg>
);

/** Layered Rolling Ocean Surf (Ocean) */
export const ZenOceanIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path
      d="M3.5 9.6C5.6 7.8 7.8 7.8 9.9 9.6C12 11.4 14.2 11.4 16.3 9.6C17.8 8.3 19.3 8.1 20.6 9.1"
      className={animated ? 'zen-anim-wave' : undefined}
    />
    <path
      d="M3.5 14.4C5.6 12.6 7.8 12.6 9.9 14.4C12 16.2 14.2 16.2 16.3 14.4C17.8 13.1 19.3 12.9 20.6 13.9"
      className={animated ? 'zen-anim-pulse' : undefined}
    />
    <path d="M5.2 18.8C7.6 17.6 10 17.6 12.4 18.8C14.8 19.9 17.2 19.9 19.4 18.7" />
  </svg>
);

/** Mountain Stream & Water Ripples (Flowing Water) */
export const ZenWaterStreamIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path
      d="M12 3.8C12 3.8 7.2 9.4 7.2 12.9A4.8 4.8 0 0 0 16.8 12.9C16.8 9.4 12 3.8 12 3.8Z"
      className={animated ? 'zen-anim-breathe' : undefined}
    />
    <path d="M4.6 19.3C7.2 18.1 9.6 18.1 12 19.3C14.4 20.5 16.8 20.5 19.4 19.3" className={animated ? 'zen-anim-wave' : undefined} />
  </svg>
);

/** Sweeping Breeze Ribbons (Wind) */
export const ZenWindIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path
      d="M3.8 9H15.2C17.1 9 18.5 7.7 18.5 6.1C18.5 4.6 17.2 3.6 15.7 3.8"
      className={animated ? 'zen-anim-wave' : undefined}
    />
    <path
      d="M3.8 13.2H18.4C20 13.2 21 14.3 21 15.7C21 17.1 19.8 18.1 18.4 17.9"
      className={animated ? 'zen-anim-pulse' : undefined}
    />
    <path d="M5.5 17.4H13.4C14.7 17.4 15.6 18.4 15.6 19.6" />
  </svg>
);

/** Swaying Forest Canopy (Forest) */
export const ZenForestIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <g className={animated ? 'zen-anim-sway' : undefined}>
      <path d="M9.4 4.2L4.6 11.4H7.6L4.2 16.5H14.6L11.2 11.4H14.2L9.4 4.2Z" />
      <path d="M9.4 16.5V20.4" />
    </g>
    <path d="M16.5 7.5L13.5 12.2H15.6L13.4 16.4H19.8L17.6 12.2H19.4L16.5 7.5Z" />
    <path d="M16.5 16.4V20.4" />
  </svg>
);

/** Pond Frog Silhouette with Gentle Vocal Pulse (Frogs) */
export const ZenFrogIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <circle cx="8.6" cy="7.4" r="1.9" />
    <circle cx="15.4" cy="7.4" r="1.9" />
    <path d="M6.8 9.2C5.2 10.6 4.6 12.8 5.2 14.8C5.9 16.9 8.7 18.2 12 18.2C15.3 18.2 18.1 16.9 18.8 14.8C19.4 12.8 18.8 10.6 17.2 9.2" />
    <path
      d="M9.2 13.5C10.8 14.7 13.2 14.7 14.8 13.5"
      className={animated ? 'zen-anim-breathe' : undefined}
    />
    <path d="M4.2 19.6H19.8" />
  </svg>
);

/** Meadow Cricket & Chirping Sound Arcs (Crickets) */
export const ZenCricketIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <ellipse cx="11.5" cy="14.2" rx="5.5" ry="2.6" />
    <path d="M6.4 13.5L4.5 10.2M16.5 12.8L19.6 8.4" />
    <path d="M9.5 16.6L8 19.8M14 16.6L16.5 19.8" />
    <path d="M11 9.5C12.4 8.2 14.6 8.2 16 9.5" className={animated ? 'zen-anim-pulse' : undefined} />
    <path d="M9.4 6.6C11.7 4.7 15.2 4.7 17.5 6.6" className={animated ? 'zen-anim-pulse-delay' : undefined} />
  </svg>
);

/** Wise Night Owl Emblem (Owls) */
export const ZenOwlIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M6.5 5.4L8.6 7.4C10.7 6.6 13.3 6.6 15.4 7.4L17.5 5.4V11.2C17.5 15.8 15 19.2 12 19.8C9 19.2 6.5 15.8 6.5 11.2V5.4Z" />
    <circle cx="9.6" cy="11.2" r="1.4" className={animated ? 'zen-anim-breathe' : undefined} />
    <circle cx="14.4" cy="11.2" r="1.4" className={animated ? 'zen-anim-breathe' : undefined} />
    <path d="M11.2 13.6L12 14.8L12.8 13.6" />
    <path d="M4.5 20.2H19.5" />
  </svg>
);

/** Crackling Hearth Logs & Living Flame (Fireplace) */
export const ZenFireplaceIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path
      d="M12 4C14.8 6.8 16.4 9.5 16.4 12.1C16.4 14.7 14.4 16.5 12 16.5C9.6 16.5 7.6 14.7 7.6 12.1C7.6 9.9 8.8 8 10.6 6.5C10.9 8.1 11.8 8.8 12.8 8.5C12.2 6.8 12 5.4 12 4Z"
      className={animated ? 'zen-anim-breathe' : undefined}
    />
    <path d="M5.2 18.2L18.8 20.2M18.8 18.2L5.2 20.2" />
  </svg>
);

/** Acoustic Strings & Gentle Resonance (Harmonium / Instrumental) */
export const ZenHarmoniumIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M9 17.4V6.4L18.2 4.5V15.5" />
    <circle cx="6.8" cy="17.6" r="2.2" className={animated ? 'zen-anim-breathe' : undefined} />
    <circle cx="16" cy="15.8" r="2.2" className={animated ? 'zen-anim-pulse' : undefined} />
    <path d="M9 9.8L18.2 7.9" />
  </svg>
);

/** Twinkling Constellation Stars & Quiet Horizon (Night) */
export const ZenNightHushIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M16.5 14.8A5.8 5.8 0 0 1 9 7.3A6.4 6.4 0 1 0 16.5 14.8Z" />
    <path d="M16.8 4.4V7.2M15.4 5.8H18.2" className={animated ? 'zen-anim-pulse' : undefined} />
    <path d="M18.8 9.8V11.8M17.8 10.8H19.8" className={animated ? 'zen-anim-pulse-delay' : undefined} />
  </svg>
);

/** Mbira / Kalimba Wooden Thumb Piano Tines */
export const ZenKalimbaIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <rect x="4.5" y="4.5" width="15" height="15" rx="4" />
    <circle cx="12" cy="14.2" r="2.2" className={animated ? 'zen-anim-breathe' : undefined} />
    <path d="M8 4.8V10.6" className={animated ? 'zen-anim-pulse' : undefined} />
    <path d="M10.6 4.8V11.8" className={animated ? 'zen-anim-pulse-delay' : undefined} />
    <path d="M13.4 4.8V11.2" className={animated ? 'zen-anim-pulse' : undefined} />
    <path d="M16 4.8V9.8" className={animated ? 'zen-anim-pulse-delay' : undefined} />
  </svg>
);

/** West African Kora Calabash Harp-Lute */
export const ZenKoraIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <circle cx="12" cy="15" r="5" className={animated ? 'zen-anim-breathe' : undefined} />
    <path d="M12 10V3.5" />
    <path d="M8.5 11.2L12 4.8L15.5 11.2" className={animated ? 'zen-anim-sway' : undefined} />
    <path d="M10.4 12.2L12 7.5L13.6 12.2" />
    <circle cx="12" cy="15.2" r="1.1" />
  </svg>
);

/** Warm Wooden Balafon & Gentle Gourd Pulse */
export const ZenBalafonIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <rect x="4" y="6" width="3" height="12" rx="1.2" className={animated ? 'zen-anim-pulse' : undefined} />
    <rect x="8.6" y="7.4" width="3" height="9.2" rx="1.2" className={animated ? 'zen-anim-pulse-delay' : undefined} />
    <rect x="13.2" y="8.8" width="3" height="6.4" rx="1.2" className={animated ? 'zen-anim-pulse' : undefined} />
    <rect x="17.8" y="10" width="2.6" height="4" rx="1.1" className={animated ? 'zen-anim-pulse-delay' : undefined} />
  </svg>
);

/** Fulani / Bamboo Reed Flute (Tambin) */
export const ZenFluteIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M3.5 16.5L18.5 5.5" className={animated ? 'zen-anim-sway' : undefined} />
    <path d="M5.5 18.5L20.5 7.5" />
    <circle cx="9.2" cy="14.2" r="0.8" />
    <circle cx="12.2" cy="12" r="0.8" />
    <circle cx="15.2" cy="9.8" r="0.8" />
    <path d="M18.8 4.2C20.2 3.8 21 4.6 20.8 6" className={animated ? 'zen-anim-breathe' : undefined} />
  </svg>
);

/** North African Oud Fretless Lute */
export const ZenOudIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path
      d="M8.5 12C5.2 13.5 4.2 17.5 6.8 19.6C9.5 21.7 14 19.8 15 16.2C15.7 13.6 14 11.4 11.5 10.6"
      className={animated ? 'zen-anim-breathe' : undefined}
    />
    <path d="M13 11.2L19.5 4.5" />
    <path d="M18.2 3.4L20.8 6" />
    <circle cx="10.2" cy="15.6" r="1.4" />
  </svg>
);

/** Clay Pot Udu & Talking Drum Heartbeat */
export const ZenUduIcon: React.FC<ZenIconProps> = ({
  className = 'w-6 h-6',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <path d="M9.5 4.5H14.5L13.8 7.6C17.2 8.7 19 11.7 19 14.5C19 18.2 16 20.2 12 20.2C8 20.2 5 18.2 5 14.5C5 11.7 6.8 8.7 10.2 7.6L9.5 4.5Z" />
    <circle cx="13.5" cy="14" r="2.2" className={animated ? 'zen-anim-pulse' : undefined} />
    <path d="M9.5 4.5C9.5 5.2 14.5 5.2 14.5 4.5" />
  </svg>
);

export const SOUND_STEM_ICON_MAP: Record<SoundSourceId, React.FC<ZenIconProps>> = {
  rain: ZenRainIcon,
  thunder: ZenThunderIcon,
  ocean: ZenOceanIcon,
  water: ZenWaterStreamIcon,
  wind: ZenWindIcon,
  forest: ZenForestIcon,
  frogs: ZenFrogIcon,
  crickets: ZenCricketIcon,
  owls: ZenOwlIcon,
  fireplace: ZenFireplaceIcon,
  bowls: ZenBowlIcon,
  instrumental: ZenHarmoniumIcon,
  kalimba: ZenKalimbaIcon,
  kora: ZenKoraIcon,
  balafon: ZenBalafonIcon,
  flute: ZenFluteIcon,
  oud: ZenOudIcon,
  udu: ZenUduIcon,
  night: ZenNightHushIcon,
};

export function getSoundStemIcon(id: string | undefined | null): React.FC<ZenIconProps> {
  if (!id) return ZenBowlIcon;
  return SOUND_STEM_ICON_MAP[id as SoundSourceId] || ZenBowlIcon;
}

/** Live Animated Audio Equalizer Bars for Active Soothing Players */
export const EqualizerBars: React.FC<{
  active?: boolean;
  className?: string;
  barClassName?: string;
}> = ({ active = true, className = '', barClassName = 'bg-current' }) => {
  const heights = [45, 85, 65, 95, 55, 78, 42];
  return (
    <div
      aria-hidden="true"
      className={`inline-flex items-end gap-1 h-6 ${className}`}
    >
      {heights.map((h, i) => (
        <span
          key={i}
          className={`w-1 rounded-full transition-all duration-300 ${barClassName} ${
            active ? 'udo-eq-bar' : 'opacity-45'
          }`}
          style={{
            height: active ? `${h}%` : '28%',
            animationDelay: `${i * 0.13}s`,
          }}
        />
      ))}
    </div>
  );
};

/* ============================================================================
   BESPOKE ILLUSTRATED HEXAGONAL CHARACTER BADGES (Video-Inspired Gallery)
   ============================================================================ */

export const ZenHexBadgeArtwork: React.FC<{
  badgeId: MissionBadgeId;
  unlocked?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ badgeId, unlocked = true, size = 'md', className = '' }) => {
  const sizeClass =
    size === 'sm' ? 'w-12 h-12' : size === 'lg' ? 'w-24 h-24' : 'w-16 h-16';

  const paletteMap: Record<MissionBadgeId, { a: string; b: string; stroke: string; accent: string }> = {
    house: { a: '#6F8CFF', b: '#4CC9F0', stroke: '#2B3A7A', accent: '#FFD166' },
    tree: { a: '#7AE582', b: '#25A18E', stroke: '#195443', accent: '#FFF3B0' },
    lamp: { a: '#FFD166', b: '#F77F00', stroke: '#6B341C', accent: '#FFF8E6' },
    moon: { a: '#9B72FF', b: '#5E60CE', stroke: '#2B236E', accent: '#FDE68A' },
    flower: { a: '#FF9EBB', b: '#FF6B6B', stroke: '#6B243B', accent: '#FFE66D' },
    hearth: { a: '#F4A261', b: '#E76F51', stroke: '#6E2B1C', accent: '#FFF1D0' },
  };

  const p = paletteMap[badgeId];
  const gradId = `udo-hex-${badgeId}-${size}`;

  return (
    <svg
      viewBox="0 0 80 80"
      className={`shrink-0 ${sizeClass} ${unlocked ? '' : 'opacity-50 grayscale-[45%]'} ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="10%" y1="10%" x2="90%" y2="90%">
          <stop offset="0%" stopColor={p.a} />
          <stop offset="100%" stopColor={p.b} />
        </linearGradient>
      </defs>

      {/* Rounded Hexagon Shield */}
      <path
        d="M40 5.5L68.5 21.8C70.5 22.9 71.7 25 71.7 27.3V52.7C71.7 55 70.5 57.1 68.5 58.2L40 74.5L11.5 58.2C9.5 57.1 8.3 55 8.3 52.7V27.3C8.3 25 9.5 22.9 11.5 21.8L40 5.5Z"
        fill={unlocked ? `url(#${gradId})` : 'var(--pc-mist)'}
        stroke={unlocked ? 'rgba(255,255,255,0.65)' : 'var(--pc-border)'}
        strokeWidth="2.4"
        strokeDasharray={unlocked ? undefined : '4 3'}
      />

      {/* Character Illustration inside Hex */}
      {badgeId === 'house' && (
        <g stroke={unlocked ? p.stroke : 'var(--pc-muted)'} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M23 39L40 24L57 39" fill="none" strokeWidth="3.2" />
          <rect x="27" y="38" width="26" height="19" rx="4" fill={unlocked ? '#FFFDF7' : 'var(--pc-surface)'} />
          <circle cx="35" cy="45" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="45" cy="45" r="1.6" fill="currentColor" stroke="none" />
          <path d="M36.5 49.5C38 51.5 42 51.5 43.5 49.5" fill="none" />
          <circle cx="53" cy="24" r="3.2" fill={unlocked ? p.accent : 'var(--pc-mist)'} stroke="none" className={unlocked ? 'zen-anim-pulse' : undefined} />
        </g>
      )}

      {badgeId === 'tree' && (
        <g stroke={unlocked ? p.stroke : 'var(--pc-muted)'} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M40 43V59" strokeWidth="3.4" />
          <circle cx="40" cy="34" r="13.5" fill={unlocked ? p.accent : 'var(--pc-surface)'} />
          <circle cx="35.5" cy="33" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="44.5" cy="33" r="1.5" fill="currentColor" stroke="none" />
          <path d="M36.8 37.5C38.5 39.2 41.5 39.2 43.2 37.5" fill="none" />
          <circle cx="29" cy="28" r="2.4" fill="#FFFFFF" stroke="none" className={unlocked ? 'zen-anim-breathe' : undefined} />
        </g>
      )}

      {badgeId === 'lamp' && (
        <g stroke={unlocked ? p.stroke : 'var(--pc-muted)'} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M28 40L32 24H48L52 40H28Z" fill={unlocked ? p.accent : 'var(--pc-surface)'} />
          <path d="M40 40V55M32 56H48" strokeWidth="3" />
          <circle cx="36.5" cy="32" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="43.5" cy="32" r="1.4" fill="currentColor" stroke="none" />
          <path d="M37.5 35.5C39 37 41 37 42.5 35.5" fill="none" />
          <path d="M40 16V19.5M53 24L56 22M27 24L24 22" fill="none" className={unlocked ? 'zen-anim-pulse' : undefined} />
        </g>
      )}

      {badgeId === 'moon' && (
        <g stroke={unlocked ? p.stroke : 'var(--pc-muted)'} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M47 47.5A12.5 12.5 0 0 1 32.5 33A14 14 0 1 0 47 47.5Z"
            fill={unlocked ? p.accent : 'var(--pc-surface)'}
          />
          <circle cx="33.5" cy="40" r="1.3" fill="currentColor" stroke="none" />
          <path d="M36.5 44C38 45.2 40 45.2 41.5 43.8" fill="none" />
          <path d="M49 27V32M46.5 29.5H51.5" stroke="#FFFFFF" strokeWidth="2.2" className={unlocked ? 'zen-anim-pulse' : undefined} />
        </g>
      )}

      {badgeId === 'flower' && (
        <g stroke={unlocked ? p.stroke : 'var(--pc-muted)'} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M40 44V59" strokeWidth="3" />
          <circle cx="40" cy="24" r="5" fill={unlocked ? '#FFFDF7' : 'var(--pc-surface)'} />
          <circle cx="49" cy="30" r="5" fill={unlocked ? '#FFFDF7' : 'var(--pc-surface)'} />
          <circle cx="46" cy="40" r="5" fill={unlocked ? '#FFFDF7' : 'var(--pc-surface)'} />
          <circle cx="34" cy="40" r="5" fill={unlocked ? '#FFFDF7' : 'var(--pc-surface)'} />
          <circle cx="31" cy="30" r="5" fill={unlocked ? '#FFFDF7' : 'var(--pc-surface)'} />
          <circle cx="40" cy="33" r="6.8" fill={unlocked ? p.accent : 'var(--pc-mist)'} />
          <circle cx="37.8" cy="32" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="42.2" cy="32" r="1.2" fill="currentColor" stroke="none" />
          <path d="M38 35.5C39.2 36.8 40.8 36.8 42 35.5" fill="none" />
        </g>
      )}

      {badgeId === 'hearth' && (
        <g stroke={unlocked ? p.stroke : 'var(--pc-muted)'} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M40 21C47 28 51 34 51 40.5C51 47 46 52 40 52C34 52 29 47 29 40.5C29 35 32 30.5 36.5 27C37.2 30.5 39.2 32 41.5 31.2C40.2 27.5 40 24.2 40 21Z"
            fill={unlocked ? p.accent : 'var(--pc-surface)'}
            className={unlocked ? 'zen-anim-breathe' : undefined}
          />
          <circle cx="37" cy="40.5" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="43" cy="40.5" r="1.4" fill="currentColor" stroke="none" />
          <path d="M37.5 44.5C39 46 41 46 42.5 44.5" fill="none" />
          <path d="M27 56.5H53" strokeWidth="3.2" />
        </g>
      )}
    </svg>
  );
};

/** Concentric Sanctuary North-Star Target (Personal Goals) */
export const ZenTargetIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <circle cx="12" cy="12" r="8.6" />
    <circle cx="12" cy="12" r="5" className={animated ? 'zen-anim-breathe' : undefined} />
    <circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
    <path d="M12 2.4V4.6M12 19.4V21.6M2.4 12H4.6M19.4 12H21.6" />
  </svg>
);

/** Calm Sanctuary Cinema Frame (Guided Video Lessons) */
export const ZenVideoIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <rect x="3.5" y="5.5" width="17" height="13" rx="3" />
    <path
      d="M10.2 9.4L15 12L10.2 14.6V9.4Z"
      fill="currentColor"
      stroke="none"
      className={animated ? 'zen-anim-pulse' : undefined}
    />
  </svg>
);

/** Open Lotus Lock (Unlocked Feature / Video) */
export const ZenUnlockIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <rect x="5" y="10.5" width="14" height="9.5" rx="2.8" />
    <path
      d="M8.5 10.5V7.6C8.5 5.6 10.1 4 12 4C13.7 4 15.1 5.1 15.4 6.7"
      className={animated ? 'zen-anim-wave' : undefined}
    />
    <circle cx="12" cy="15.2" r="1.3" fill="currentColor" stroke="none" />
  </svg>
);

/** Sanctuary Voice Journal Microphone */
export const ZenMicIcon: React.FC<ZenIconProps> = ({
  className = 'w-5 h-5',
  animated = true,
  ...props
}) => (
  <svg {...baseProps(className, props)}>
    <rect x="9" y="3.8" width="6" height="10.2" rx="3" className={animated ? 'zen-anim-breathe' : undefined} />
    <path d="M5.8 11.2A6.2 6.2 0 0 0 18.2 11.2" />
    <path d="M12 17.4V20.5M9 20.5H15" />
  </svg>
);



