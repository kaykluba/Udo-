import React from 'react';
import {
  BREATHING_PATTERNS,
  DAILY_INSPIRATIONS,
  MOOD_OPTIONS,
  SANCTUARY_IMAGES,
  WEEKLY_JOURNEYS,
} from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import { WeeklyJourneyDayPlan } from '../../types/wellness';
import { audioEngine } from '../../utils/audioEngine';
import {
  calculateMindfulRhythm,
  calculateProgressSummary,
  evaluateSanctuaryStage,
  getCurrentWeekDays,
  getDailyRecommendation,
} from '../../utils/wellnessLogic';
import { EditorialPosterCard, GradientHeroBanner } from '../ui/EditorialPrimitives';
import {
  CalmButton,
  PrimaryButton,
  ResilientImage,
  SanctuaryAura,
  SecondaryButton,
  SectionHeading,
  SurfaceCard,
} from '../ui/Primitives';
import {
  ZenBowlIcon,
  ZenBreathIcon,
  ZenChevronRightIcon,
  ZenDawnStarIcon,
  ZenMoonIcon,
  ZenPlayIcon,
  ZenPlusIcon,
  ZenSproutIcon,
  ZenTargetIcon,
  ZenVideoIcon,
} from '../ui/ZenIcons';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export const HomeDashboard: React.FC = () => {
  const {
    profile,
    preferences,
    view,
    todayMood,
    setTodayMood,
    activeJourneyId,
    setActiveJourneyId,
    selectedJourneyDay,
    setSelectedJourneyDay,
    continueSession,
    completedSessions,
    journalEntries,
    savedMixes,
    habits,
    moodLog,
    personalGoals,
    navigate,
    setSelectedBreathingId,
    setSelectedYogaId,
    setSelectedMeditationId,
    setSelectedAlbumId,
    setAlbumReturnView,
    startAlbumTrack,
    toggleFavorite,
    showToast,
  } = useWellness();

  const dailyRec = getDailyRecommendation(
    todayMood,
    preferences.interests,
    preferences.experienceLevel
  );
  const progress = calculateProgressSummary(completedSessions);
  const rhythm = calculateMindfulRhythm(completedSessions, journalEntries, moodLog);
  const stage = evaluateSanctuaryStage(
    completedSessions,
    journalEntries,
    savedMixes,
    habits,
    preferences.elementTheme || 'earth',
    personalGoals
  );
  const todayIso = new Date().toISOString().slice(0, 10);
  const inspiration = DAILY_INSPIRATIONS[new Date().getDate() % DAILY_INSPIRATIONS.length];

  const weekDays = getCurrentWeekDays(todayIso);
  const activeJourney =
    WEEKLY_JOURNEYS.find((j) => j.id === activeJourneyId) || WEEKLY_JOURNEYS[0];
  const dayPlan =
    activeJourney.days.find((d) => d.dayNumber === selectedJourneyDay) || activeJourney.days[0];

  const recImage =
    dailyRec.studio === 'Yoga'
      ? SANCTUARY_IMAGES.yoga
      : dailyRec.studio === 'Sleep'
      ? SANCTUARY_IMAGES.sleep
      : dailyRec.studio === 'Meditation'
      ? SANCTUARY_IMAGES.meditation
      : SANCTUARY_IMAGES.welcome;

  const handleOpenRecommendation = () => {
    if (dailyRec.studio === 'Habit') {
      navigate('habit-craving', { tab: 'home' });
    } else if (dailyRec.studio === 'Breathing') {
      setSelectedBreathingId(dailyRec.targetId);
      navigate('breathing-setup', { tab: 'practice', id: dailyRec.targetId });
    } else if (dailyRec.studio === 'Yoga') {
      setSelectedYogaId(dailyRec.targetId);
      navigate('yoga-details', { tab: 'practice', id: dailyRec.targetId });
    } else if (dailyRec.studio === 'Meditation') {
      setSelectedMeditationId(dailyRec.targetId);
      navigate('meditation-details', { tab: 'practice', id: dailyRec.targetId });
    } else if (dailyRec.studio === 'Sleep') {
      navigate('sleep-home', { tab: 'practice' });
    }
  };

  const handleLaunchJourneyDay = (plan: WeeklyJourneyDayPlan) => {
    if (plan.targetView === 'sound-album-details') {
      setAlbumReturnView('dashboard');
      setSelectedAlbumId(plan.targetId);
      if (typeof plan.trackIndex === 'number') {
        startAlbumTrack(plan.targetId, plan.trackIndex, { fadeOut: true });
        navigate('sleep-player', { tab: 'practice' });
        return;
      }
      navigate('sound-album-details', { tab: 'practice', id: plan.targetId });
      return;
    }
    navigate(plan.targetView, { tab: 'practice', id: plan.targetId });
  };

  useMobileThumbBar(
    view === 'mood-checkin'
      ? {
          back: { label: 'Back', onClick: () => navigate('dashboard', { tab: 'home' }) },
        }
      : view === 'daily-recommendation'
        ? {
            back: { label: 'Back', onClick: () => navigate('dashboard', { tab: 'home' }) },
            primary: {
              label: dailyRec.ctaLabel,
              icon: <ZenPlayIcon filled className="w-4 h-4" />,
              onClick: () => {
                audioEngine.unlockAudio();
                handleOpenRecommendation();
              },
            },
          }
        : null
  );

  // Screen 10 — Mood Check-in
  if (view === 'mood-checkin') {
    return (
      <div className="space-y-6">
        <SectionHeading
          title="How are you feeling today?"
          subtitle="There is no right or wrong answer. Selecting a mood gently tailors today’s suggestion."
          onBack={() => navigate('dashboard', { tab: 'home' })}
          hideBackOnMobile
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {MOOD_OPTIONS.map((m) => {
            const active = todayMood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setTodayMood(m.id);
                  if (m.id === 'craving') {
                    showToast('Let’s take this moment one gentle breath at a time.', 'calm');
                    navigate('habit-craving', { tab: 'home' });
                  } else {
                    showToast(`Mood noted: ${m.label}.`, 'success');
                    navigate('daily-recommendation', { tab: 'home' });
                  }
                }}
                className={`text-left p-5 rounded-2xl border transition-all duration-200 cursor-pointer min-h-[84px] ${
                  active
                    ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                    : 'bg-[var(--pc-surface)] text-[var(--pc-charcoal)] border-[var(--pc-border)] hover:bg-[var(--pc-hover)] hover:border-[var(--pc-accent)]/45'
                }`}
              >
                <div className="font-medium text-base">{m.label}</div>
                <div className={`text-xs mt-1 ${active ? 'opacity-85' : 'text-[var(--pc-muted)]'}`}>
                  {m.description}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Screen 11 — Daily Recommendation Detail
  if (view === 'daily-recommendation') {
    return (
      <div className="space-y-6">
        <SectionHeading
          title="Today’s tailored invitation"
          subtitle="Chosen thoughtfully around your current mood and preferred pace."
          onBack={() => navigate('dashboard', { tab: 'home' })}
          hideBackOnMobile
        />
        <GradientHeroBanner image={recImage} imageAlt={dailyRec.title} variant="surface">
          <div className="space-y-4">
            <div className="text-xs font-semibold text-[var(--pc-accent)]">
              {dailyRec.studio} <span aria-hidden="true">·</span> {dailyRec.durationLabel}
            </div>
            <h3 className="font-display text-2xl sm:text-[32px] font-semibold text-[var(--pc-charcoal)] leading-tight">
              {dailyRec.title}
            </h3>
            <p className="text-sm sm:text-base text-[var(--pc-muted)] leading-relaxed">
              {dailyRec.reason}
            </p>
            <div className="hidden lg:flex flex-wrap gap-3 pt-1">
              <PrimaryButton
                onClick={() => {
                  audioEngine.unlockAudio();
                  handleOpenRecommendation();
                }}
              >
                <ZenPlayIcon filled className="w-5 h-5" />
                {dailyRec.ctaLabel}
              </PrimaryButton>
              <CalmButton onClick={() => navigate('dashboard', { tab: 'home' })}>
                Back to Today
              </CalmButton>
            </div>
          </div>
        </GradientHeroBanner>
      </div>
    );
  }

  // Screen 09 — Streamlined Daily Home Flow (~2–2.5 calm mobile screens)
  const currentMoodObj = MOOD_OPTIONS.find((m) => m.id === todayMood);
  const favIds = preferences.favoriteIds || [];

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Greeting + Compact 1-Tap Mood Check-in */}
      <header className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pc-accent)]">
              {new Date().toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </p>
            <h1 className="font-display text-3xl sm:text-[42px] font-semibold leading-tight text-[var(--pc-charcoal)] mt-1">
              {getGreeting()}, {profile.name || 'Friend'}
            </h1>
          </div>
          <div className="hidden lg:flex items-center gap-2.5">
            <CalmButton onClick={() => navigate('habit-craving', { tab: 'home' })}>
              <ZenSproutIcon className="w-5 h-5 text-[var(--pc-cyan-ink)]" />
              Craving Support
            </CalmButton>
            <SecondaryButton onClick={() => navigate('daily-recommendation', { tab: 'home' })}>
              Why Today Fits
            </SecondaryButton>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('mood-checkin', { tab: 'home' })}
          className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[var(--pc-surface)] border border-[var(--pc-border)] hover:border-[var(--pc-accent)]/50 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
        >
          <span className="text-sm font-medium text-[var(--pc-charcoal)] truncate">
            {currentMoodObj
              ? `Feeling ${currentMoodObj.label.toLowerCase()} today`
              : 'How are you feeling today?'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--pc-accent)] shrink-0 whitespace-nowrap">
            <span>{currentMoodObj ? 'Update' : 'Check in'}</span>
            <ZenPlusIcon className="w-4 h-4" />
          </span>
        </button>
      </header>

      {/* Primary Daily Focus Poster + Quick 3-Minute Breath & Resume */}
      <section aria-labelledby="todays-suggestions-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8">
          <h2 id="todays-suggestions-heading" className="sr-only">
            Today’s Sanctuary Focus
          </h2>
          <EditorialPosterCard
            image={recImage}
            imageAlt={dailyRec.title}
            metadata={`${dailyRec.studio} · ${currentMoodObj ? currentMoodObj.label : 'Daily pick'}`}
            title={dailyRec.title}
            subtitle={dailyRec.reason}
            actionLabel={dailyRec.durationLabel}
            authorLabel="Udo Guide"
            tone={dailyRec.studio === 'Sleep' ? 'twilight' : 'emerald'}
            onAction={() => {
              audioEngine.unlockAudio();
              handleOpenRecommendation();
            }}
            isFavorite={favIds.includes(dailyRec.targetId)}
            onToggleFavorite={() => toggleFavorite(dailyRec.targetId, dailyRec.title)}
          />
        </div>

        <div className="lg:col-span-4 flex flex-col gap-4">
          <SurfaceCard
            elevated
            className="relative overflow-hidden flex-1 flex flex-col justify-between bg-[var(--pc-mist)]/80"
          >
            <SanctuaryAura />
            <div className="relative z-10">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--pc-accent)]">
                  Quick Reset
                </span>
                <ZenBreathIcon className="w-5 h-5 text-[var(--pc-action)]" />
              </div>
              <h3 className="font-display text-2xl font-semibold leading-snug text-[var(--pc-charcoal)] mt-2">
                3-Minute Quick Breath
              </h3>
              <p className="text-sm text-[var(--pc-muted)] mt-1.5 leading-relaxed">
                Settle your shoulders with a guided chime and 3-second start ritual.
              </p>
            </div>
            <div className="relative z-10 mt-5">
              <PrimaryButton
                fullWidth
                onClick={() => {
                  audioEngine.unlockAudio();
                  setSelectedBreathingId(BREATHING_PATTERNS[0].id);
                  navigate('breathing-active', { tab: 'practice', id: BREATHING_PATTERNS[0].id });
                }}
              >
                <ZenPlayIcon filled className="w-5 h-5" />
                Breathe Now
              </PrimaryButton>
            </div>
          </SurfaceCard>

          {continueSession && (
            <SurfaceCard padding="sm" className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-[var(--pc-muted)]">Continue</div>
                <div className="text-sm font-semibold text-[var(--pc-charcoal)] truncate">
                  {continueSession.title}
                </div>
              </div>
              <SecondaryButton
                onClick={() => {
                  audioEngine.unlockAudio();
                  navigate(continueSession.view, { tab: 'practice', id: continueSession.id });
                }}
              >
                Resume
              </SecondaryButton>
            </SurfaceCard>
          )}
        </div>
      </section>

      {/* Compact Weekly Journey Peek */}
      <section aria-labelledby="weekly-journey-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="weekly-journey-heading"
              className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]"
            >
              {activeJourney.title}
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--pc-mist)] border border-[var(--pc-border)]">
            {WEEKLY_JOURNEYS.map((j) => {
              const active = j.id === activeJourney.id;
              return (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => setActiveJourneyId(j.id)}
                  className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)]'
                      : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
                  }`}
                >
                  {j.title.split(' ')[0]}
                </button>
              );
            })}
          </div>
        </div>

        <SurfaceCard padding="sm" className="space-y-3">
          {/* Full-width 7-day selector so every pill stays >= 44px wide on 390px screens */}
          <div className="grid grid-cols-7 gap-1">
            {weekDays.map((slot) => {
              const selected = slot.dayNumber === dayPlan.dayNumber;
              return (
                <button
                  key={slot.dateIso}
                  type="button"
                  onClick={() => setSelectedJourneyDay(slot.dayNumber)}
                  aria-pressed={selected}
                  className={`w-full min-w-[44px] flex flex-col items-center justify-center py-2.5 rounded-xl min-h-[56px] transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] shadow-sm'
                      : slot.isToday
                      ? 'bg-[var(--pc-mist)] text-[var(--pc-charcoal)]'
                      : 'text-[var(--pc-muted)] hover:bg-[var(--pc-hover)]'
                  }`}
                >
                  <span className="text-[11px] font-medium leading-none">{slot.dayLabel}</span>
                  <span className="font-mono-tabular text-sm font-semibold mt-1 leading-none">
                    {slot.dayOfMonth}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleLaunchJourneyDay(dayPlan)}
            className="w-full relative overflow-hidden rounded-2xl border border-[var(--pc-border)] p-4 min-h-[96px] flex items-center justify-between gap-4 text-left bg-[var(--pc-surface)] hover:border-[var(--pc-accent)]/45 transition-colors cursor-pointer group"
          >
            <div
              className="absolute inset-0 overflow-hidden pointer-events-none"
              style={{
                maskImage:
                  'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0.45) 52%, rgba(0,0,0,1) 82%)',
                WebkitMaskImage:
                  'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0.45) 52%, rgba(0,0,0,1) 82%)',
              }}
            >
              <ResilientImage
                src={activeJourney.coverImage}
                alt={activeJourney.title}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </div>
            <div
              className="absolute inset-0 bg-gradient-to-r from-[var(--pc-surface)] from-25% via-[var(--pc-surface)]/82 via-55% to-transparent pointer-events-none"
              aria-hidden="true"
            />
            <div className="relative z-10 min-w-0">
              <div className="text-xs font-semibold text-[var(--pc-accent)]">
                Day {dayPlan.dayNumber} · {dayPlan.durationMinutes} min
              </div>
              <div className="font-display text-xl font-semibold text-[var(--pc-charcoal)] truncate mt-0.5">
                {dayPlan.title}
              </div>
            </div>
            <div className="relative z-10 w-11 h-11 rounded-full bg-[var(--pc-action)] text-[var(--pc-action-fg)] flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
              <ZenChevronRightIcon className="w-5 h-5" />
            </div>
          </button>
        </SurfaceCard>
      </section>

      {/* Quiet Reflection Quote */}
      <section
        aria-label="Daily reflection quote"
        className="py-4 px-2 text-center max-w-xl mx-auto space-y-2.5"
      >
        <ZenDawnStarIcon className="w-5 h-5 text-[var(--pc-accent)] mx-auto" />
        <blockquote className="font-display text-2xl font-medium text-[var(--pc-charcoal)] leading-snug">
          “{inspiration.quote}”
        </blockquote>
        <p className="text-xs sm:text-sm text-[var(--pc-muted)]">{inspiration.reflection}</p>
      </section>

      {/* Quiet Links to Full Tools & Progress */}
      <footer className="pt-3 border-t border-[var(--pc-border)] space-y-2">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => navigate('sleep-home', { tab: 'practice' })}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--pc-border)] bg-[var(--pc-surface)] hover:border-[var(--pc-accent)]/45 flex items-center justify-center gap-2 text-xs font-medium text-[var(--pc-charcoal)] cursor-pointer transition-colors"
          >
            <ZenMoonIcon className="w-4 h-4 text-[var(--pc-accent)] shrink-0" />
            <span className="truncate">Sleep Sanctuary</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('sound-mixer', { tab: 'practice' })}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--pc-border)] bg-[var(--pc-surface)] hover:border-[var(--pc-accent)]/45 flex items-center justify-center gap-2 text-xs font-medium text-[var(--pc-charcoal)] cursor-pointer transition-colors"
          >
            <ZenBowlIcon className="w-4 h-4 text-[var(--pc-accent)] shrink-0" />
            <span className="truncate">Sound Mixer</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('goals-home', { tab: 'progress' })}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--pc-border)] bg-[var(--pc-surface)] hover:border-[var(--pc-accent)]/45 flex items-center justify-center gap-2 text-xs font-medium text-[var(--pc-charcoal)] cursor-pointer transition-colors"
          >
            <ZenTargetIcon className="w-4 h-4 text-[var(--pc-accent)] shrink-0" />
            <span className="truncate">Personal Goals</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('videos-library', { tab: 'practice' })}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--pc-border)] bg-[var(--pc-surface)] hover:border-[var(--pc-accent)]/45 flex items-center justify-center gap-2 text-xs font-medium text-[var(--pc-charcoal)] cursor-pointer transition-colors"
          >
            <ZenVideoIcon className="w-4 h-4 text-[var(--pc-accent)] shrink-0" />
            <span className="truncate">Guided Videos</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => navigate('progress-dashboard', { tab: 'progress' })}
          className="w-full min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--pc-muted)] hover:text-[var(--pc-accent)] tabular-nums cursor-pointer transition-colors"
        >
          <span>
            {rhythm.currentRhythmDays}-day rhythm · {stage.stageName} · {progress.totalSessions}{' '}
            sessions
          </span>
          <ZenChevronRightIcon className="w-4 h-4" />
        </button>
      </footer>
    </div>
  );
};
