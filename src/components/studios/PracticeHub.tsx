import React from 'react';
import { GUIDED_VIDEO_LESSONS, SANCTUARY_IMAGES } from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { evaluateSanctuaryStage, evaluateVideoUnlocks } from '../../utils/wellnessLogic';
import { ResilientImage, SectionHeading, SurfaceCard } from '../ui/Primitives';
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
      subtitle: '13 procedural stems (rain, thunder, frogs, crickets, bowls), 5 multi-track beat tapes, 528/696/40/6/3 Hz, and 6+ layer mixer.',
      meta: '5 albums · 6+ layer live mixer',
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

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Practice Studios"
        subtitle="Choose a studio for your body, breath, or evening rest."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {studios.map((s) => (
          <button
            key={s.title}
            type="button"
            onClick={() => navigate(s.view, { tab: 'practice' })}
            className="group text-left rounded-2xl overflow-hidden bg-[var(--pc-surface)] border border-[var(--pc-border)] hover:border-[#B38B32]/50 dark:hover:border-[#D4AF37]/50 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/5 dark:hover:shadow-black/25 transition-all duration-200 flex flex-col cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B3B2B] dark:focus-visible:outline-[#D4AF37]"
          >
            <div className="h-52 sm:h-56 overflow-hidden relative">
              <ResilientImage
                src={s.image}
                alt={s.title}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[var(--pc-surface)] via-[var(--pc-surface)]/30 to-transparent"
                aria-hidden="true"
              />
            </div>
            <div className="relative -mt-6 p-5 pt-2 flex-1 flex flex-col justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-[var(--pc-muted)]">{s.meta}</div>
                <h3 className="font-display text-2xl font-semibold text-[var(--pc-charcoal)] mt-1 flex items-center gap-2.5">
                  <s.icon className="w-6 h-6 text-[var(--pc-accent)]" />
                  <span>{s.title}</span>
                </h3>
                <p className="text-xs text-[var(--pc-muted)] mt-2 leading-relaxed">{s.subtitle}</p>
              </div>
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--pc-action)] dark:text-[var(--pc-accent)]">
                <span>Enter studio</span>
                <ZenArrowRightIcon className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </div>
            </div>
          </button>
        ))}

        <SurfaceCard elevated interactive className="flex flex-col justify-between gap-4 bg-[var(--pc-mist)]/80">
          <div>
            <ZenSproutIcon className="w-7 h-7 text-[var(--pc-cyan-ink)] mb-2" />
            <div className="text-xs font-semibold text-[var(--pc-accent)]">Compassionate Support</div>
            <h3 className="font-display text-2xl font-semibold text-[var(--pc-charcoal)] mt-1">
              Craving &amp; Habit Care
            </h3>
            <p className="text-xs text-[var(--pc-muted)] mt-2 leading-relaxed">
              Need calm support right now? Launch a 60-second breath reset or 5-4-3-2-1 grounding
              immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('habit-craving', { tab: 'home' })}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[var(--pc-action)] text-[var(--pc-action-fg)] hover:bg-[var(--pc-action-hover)] text-sm font-semibold shadow-md transition-colors cursor-pointer"
          >
            Open Craving Support
          </button>
        </SurfaceCard>
      </div>
    </div>
  );
};
