import React from 'react';
import { GUIDED_VIDEO_LESSONS, SANCTUARY_IMAGES } from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { evaluateSanctuaryStage, evaluateVideoUnlocks } from '../../utils/wellnessLogic';
import { ResilientImage, SectionHeading, SurfaceCard } from '../ui/Primitives';
import { RevealGlide, RippleLayer, usePressRipple } from '../ui/MotionPrimitives';
import {
  ZenArrowRightIcon,
  ZenBowlIcon,
  ZenBreathIcon,
  ZenHorizonIcon,
  ZenMoonIcon,
  ZenSproutIcon,
  ZenVideoIcon,
  ZenYogaIcon,
} from '../ui/ZenIcons';

export const PracticeHub: React.FC = () => {
  const {
    navigate,
    completedSessions,
    journalEntries,
    savedMixes,
    habits,
    personalGoals,
    watchedVideoIds,
    preferences,
  } = useWellness();

  const stage = evaluateSanctuaryStage(
    completedSessions,
    journalEntries,
    savedMixes,
    habits,
    preferences.elementTheme || 'earth',
    personalGoals
  );
  const unlockedVideoCount = evaluateVideoUnlocks(
    GUIDED_VIDEO_LESSONS,
    stage.mindfulPoints,
    watchedVideoIds
  ).filter((v) => v.unlocked).length;

  const studios = [
    {
      title: 'Breathing Studio',
      subtitle: 'Guided box breathing, extended exhale, 4–7–8, and synchronized organic visuals with voice cues.',
      meta: '8 practices · 3–10 min',
      icon: ZenBreathIcon,
      view: 'breathing-home' as const,
      image: SANCTUARY_IMAGES.welcome,
    },
    {
      title: 'Yoga Studio',
      subtitle: 'Hatha, Restorative, Chair Yoga, Vinyasa, and Yin with animated posture demonstrations.',
      meta: '5 styles · Posture guide + modifications',
      icon: ZenYogaIcon,
      view: 'yoga-home' as const,
      image: SANCTUARY_IMAGES.yoga,
    },
    {
      title: 'Meditation Studio',
      subtitle: 'Mindfulness, body scan, loving-kindness, and silent sanctuary bell with spoken narration.',
      meta: '6 categories · Audio + transcript',
      icon: ZenHorizonIcon,
      view: 'meditation-home' as const,
      image: SANCTUARY_IMAGES.meditation,
    },
    {
      title: 'Sound Studio',
      subtitle: '19 hybrid stems (Fulani flute, kora, oud, mbira, balafon, udu, felt piano, stereo rain & night) with Call & Response melodies.',
      meta: '6 albums · Story Circle mixer',
      icon: ZenBowlIcon,
      view: 'sound-home' as const,
      image: SANCTUARY_IMAGES.sound,
    },
    {
      title: 'Sleep Studio',
      subtitle: 'Nocturnal Monsoon & Midnight Canopy albums, 12 night stems, 3 Hz Delta drift, and gentle fade-out.',
      meta: 'Sleep albums · Fade-out timer',
      icon: ZenMoonIcon,
      view: 'sleep-home' as const,
      image: SANCTUARY_IMAGES.sleep,
    },
    {
      title: 'Guided Video Vault',
      subtitle: 'Fullscreen atmospheric lessons unlocked step-by-step as you practice, journal, and accomplish goals.',
      meta: `${unlockedVideoCount}/${GUIDED_VIDEO_LESSONS.length} lessons unlocked · Fullscreen canvas`,
      icon: ZenVideoIcon,
      view: 'videos-library' as const,
      image: SANCTUARY_IMAGES.albumWaters,
    },
  ];

  const [featuredStudio, ...secondaryStudios] = studios;
  const { ripples: heroRipples, triggerRipple: triggerHeroRipple } = usePressRipple();

  return (
    <div className="space-y-5">
      <SectionHeading
        title="Practice Studios"
        subtitle="Choose a studio for your body, breath, or evening rest."
      />

      <button
        type="button"
        onClick={() => navigate('challenges-hub', { tab: 'practice' })}
        className="w-full text-left rounded-2xl border border-[var(--pc-accent)]/40 bg-[var(--pc-mist)]/80 px-4 py-3.5 flex items-center justify-between gap-3 hover:border-[var(--pc-action)] transition-colors cursor-pointer"
      >
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--pc-accent)]">
            Guided Paths · 7 / 14 / 21 Days
          </div>
          <div className="text-sm sm:text-base font-display font-semibold text-[var(--pc-charcoal)] truncate">
            7-Day Change Your Life &amp; Custom Challenges
          </div>
          <p className="text-xs text-[var(--pc-muted)] truncate">
            One calm step a day — earn Calm XP, unlock badges, or create your own.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--pc-action)] shrink-0">
          Explore
          <ZenArrowRightIcon className="w-4 h-4" />
        </span>
      </button>

      {/* Featured Hero Studio */}
      <RevealGlide delay={0.04}>
        <button
          type="button"
          onPointerDown={triggerHeroRipple}
          onClick={() => navigate(featuredStudio.view, { tab: 'practice' })}
          className="group relative w-full text-left rounded-2xl overflow-hidden bg-[var(--pc-surface)] border border-[var(--pc-border)] hover:border-[#B38B32]/50 dark:hover:border-[#D4AF37]/50 hover:shadow-lg hover:shadow-black/5 dark:hover:shadow-black/25 active:scale-[0.99] transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B3B2B] dark:focus-visible:outline-[#D4AF37]"
        >
          <RippleLayer ripples={heroRipples} tone="accent" />
          <div className="h-44 sm:h-52 overflow-hidden relative">
            <ResilientImage
              src={featuredStudio.image}
              alt={featuredStudio.title}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[var(--pc-surface)] from-18% via-[var(--pc-surface)]/82 via-55% to-transparent"
              aria-hidden="true"
            />
          </div>
          <div className="relative -mt-12 px-4 pb-4 sm:px-6 sm:pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-medium text-[var(--pc-accent)]">
                Featured · {featuredStudio.meta}
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--pc-charcoal)] mt-0.5 flex items-center gap-2.5">
                <span className="inline-flex zen-anim-breathe shrink-0">
                  <featuredStudio.icon className="w-6 h-6 text-[var(--pc-accent)]" />
                </span>
                <span className="truncate">{featuredStudio.title}</span>
              </h3>
              <p className="text-xs sm:text-sm text-[var(--pc-muted)] mt-1 leading-relaxed line-clamp-2 max-w-xl">
                {featuredStudio.subtitle}
              </p>
            </div>
            <div className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[var(--pc-action)] text-[var(--pc-action-fg)] text-xs sm:text-sm font-semibold shrink-0 shadow-xs transition-colors group-hover:bg-[var(--pc-action-hover)]">
              <span>Enter studio</span>
              <ZenArrowRightIcon className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </div>
          </div>
        </button>
      </RevealGlide>

      {/* Symmetrical 6-tile Grid (3x2 mobile, 2x3 desktop) */}
      <RevealGlide delay={0.1}>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {secondaryStudios.map((s) => (
            <button
              key={s.title}
              type="button"
              onClick={() => navigate(s.view, { tab: 'practice' })}
              className="group min-w-0 text-left rounded-2xl overflow-hidden bg-[var(--pc-surface)] border border-[var(--pc-border)] hover:border-[#B38B32]/50 dark:hover:border-[#D4AF37]/50 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] transition-all duration-200 flex flex-col cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B3B2B] dark:focus-visible:outline-[#D4AF37]"
            >
              <div className="h-28 sm:h-36 overflow-hidden relative shrink-0">
                <ResilientImage
                  src={s.image}
                  alt={s.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[var(--pc-surface)] via-[var(--pc-surface)]/25 to-transparent"
                  aria-hidden="true"
                />
              </div>
              <div className="relative -mt-4 px-3 pb-3.5 pt-1 sm:px-4 sm:pb-4 flex-1 flex flex-col justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[var(--pc-accent)] mb-1">
                    <s.icon className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-translate-y-0.5" />
                    <span className="text-[11px] font-medium text-[var(--pc-muted)] truncate">
                      {s.meta.split('·')[0].trim()}
                    </span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-semibold text-[var(--pc-charcoal)] leading-tight line-clamp-2">
                    {s.title}
                  </h3>
                </div>
                <div className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--pc-action)] dark:text-[var(--pc-accent)] min-h-[24px]">
                  <span>Open</span>
                  <ZenArrowRightIcon className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </div>
              </div>
            </button>
          ))}

          {/* 6th equal tile: Craving & Habit Care */}
          <button
            type="button"
            onClick={() => navigate('habit-craving', { tab: 'home' })}
            className="group min-w-0 text-left rounded-2xl overflow-hidden bg-[var(--pc-mist)]/85 border border-[var(--pc-border)] hover:border-[#B38B32]/50 dark:hover:border-[#D4AF37]/50 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] transition-all duration-200 flex flex-col justify-between p-3.5 sm:p-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B3B2B] dark:focus-visible:outline-[#D4AF37]"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] flex items-center justify-center text-[var(--pc-cyan-ink)] transition-transform duration-200 group-hover:scale-105">
                <ZenSproutIcon className="w-5 h-5 transition-transform duration-200 group-hover:-translate-y-0.5" />
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[var(--pc-accent)]">
                  Quick Calm
                </div>
                <h3 className="font-display text-lg sm:text-xl font-semibold text-[var(--pc-charcoal)] leading-tight mt-0.5">
                  Craving &amp; Habit Care
                </h3>
                <p className="text-[11px] sm:text-xs text-[var(--pc-muted)] mt-1 line-clamp-2 leading-snug">
                  60-second breath reset &amp; grounding.
                </p>
              </div>
            </div>
            <div className="mt-3 inline-flex items-center justify-center gap-1.5 min-h-[44px] w-full px-3 rounded-xl bg-[var(--pc-action)] text-[var(--pc-action-fg)] group-hover:bg-[var(--pc-action-hover)] text-xs font-semibold shadow-xs transition-colors">
              <span>Open Support</span>
            </div>
          </button>
        </div>
      </RevealGlide>
    </div>
  );
};
