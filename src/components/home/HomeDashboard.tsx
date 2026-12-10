import React, { useState } from 'react';
import {
  AUDIO_ALBUMS,
  BREATHING_PATTERNS,
  DAILY_INSPIRATIONS,
  GUIDED_VIDEO_LESSONS,
  MEDITATION_SESSIONS,
  MOOD_OPTIONS,
  SANCTUARY_IMAGES,
  UNLOCKABLE_FEATURES,
  WEEKLY_JOURNEYS,
  YOGA_PROGRAMMES,
} from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import { WeeklyJourneyDayPlan } from '../../types/wellness';
import { audioEngine } from '../../utils/audioEngine';
import {
  calculateMindfulRhythm,
  calculateProgressSummary,
  calculateWeeklyActivityBars,
  computeGoalProgress,
  evaluateMilestones,
  evaluateSanctuaryStage,
  evaluateVideoUnlocks,
  getCurrentWeekDays,
  getDailyRecommendation,
  getNextUnlockPreview,
} from '../../utils/wellnessLogic';
import { EditorialPosterCard, GradientHeroBanner } from '../ui/EditorialPrimitives';
import { FluidCard } from '../ui/FluidCard';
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
  ZenArrowRightIcon,
  ZenBowlIcon,
  ZenBreathIcon,
  ZenChevronRightIcon,
  ZenDawnStarIcon,
  ZenHexBadgeArtwork,
  ZenHorizonIcon,
  ZenJournalIcon,
  ZenMoonIcon,
  ZenPlayIcon,
  ZenPlusIcon,
  ZenSproutIcon,
  ZenTargetIcon,
  ZenVideoIcon,
  ZenYogaIcon,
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
    affirmations,
    habits,
    moodLog,
    personalGoals,
    watchedVideoIds,
    navigate,
    setSelectedBreathingId,
    setSelectedYogaId,
    setSelectedMeditationId,
    setSelectedAlbumId,
    setSelectedGoalId,
    setAlbumReturnView,
    startAlbumTrack,
    toggleFavorite,
    toggleGoalStep,
    showToast,
  } = useWellness();

  const [selectedActivityDate, setSelectedActivityDate] = useState<string | null>(null);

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
  const videoUnlocks = evaluateVideoUnlocks(
    GUIDED_VIDEO_LESSONS,
    stage.mindfulPoints,
    watchedVideoIds
  );
  const unlockedVideoCount = videoUnlocks.filter((v) => v.unlocked).length;
  const nextUnlock = getNextUnlockPreview(
    GUIDED_VIDEO_LESSONS,
    UNLOCKABLE_FEATURES,
    stage.mindfulPoints
  );
  const topActiveGoal =
    personalGoals.find((g) => g.status === 'active') || personalGoals[0] || null;
  const topGoalProgress = topActiveGoal ? computeGoalProgress(topActiveGoal) : null;
  const topGoalNextStep = topActiveGoal?.steps.find((s) => !s.completed) || null;
  const todayIso = new Date().toISOString().slice(0, 10);
  const weeklyActivity = calculateWeeklyActivityBars(
    completedSessions,
    journalEntries,
    moodLog,
    todayIso
  );
  const milestones = evaluateMilestones(
    completedSessions,
    journalEntries,
    savedMixes,
    habits,
    moodLog,
    todayIso
  );
  const unlockedBadgesCount = milestones.filter((m) => m.tier !== 'Seed').length;
  const latestAffirmation = affirmations[0];
  const inspiration = DAILY_INSPIRATIONS[new Date().getDate() % DAILY_INSPIRATIONS.length];

  const weekDays = getCurrentWeekDays(todayIso);
  const activeJourney =
    WEEKLY_JOURNEYS.find((j) => j.id === activeJourneyId) || WEEKLY_JOURNEYS[0];
  const dayPlan =
    activeJourney.days.find((d) => d.dayNumber === selectedJourneyDay) || activeJourney.days[0];
  const activeBarDay =
    weeklyActivity.days.find((d) => d.dateIso === selectedActivityDate) ||
    weeklyActivity.days.find((d) => d.isToday) ||
    weeklyActivity.days[weeklyActivity.days.length - 1];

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
            <div className="flex flex-wrap gap-3 pt-1">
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

  // Screen 09 — Today Home Dashboard (Zen-inspired editorial layout)
  const currentMoodObj = MOOD_OPTIONS.find((m) => m.id === todayMood);
  const favIds = preferences.favoriteIds || [];
  const featuredAlbum = AUDIO_ALBUMS[0];
  const recommendedYoga =
    YOGA_PROGRAMMES.find((y) => y.level === preferences.experienceLevel) || YOGA_PROGRAMMES[0];
  const recommendedMed = MEDITATION_SESSIONS[0];

  return (
    <div className="space-y-8">
      {/* Header Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-[var(--pc-border)]/70">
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
        <div className="flex flex-wrap items-center gap-2.5">
          <CalmButton onClick={() => navigate('habit-craving', { tab: 'home' })}>
            <ZenSproutIcon className="w-5 h-5 text-[var(--pc-cyan-ink)]" />
            Craving Support
          </CalmButton>
          <SecondaryButton onClick={() => navigate('daily-recommendation', { tab: 'home' })}>
            Why Today Fits
          </SecondaryButton>
        </div>
      </div>

      {/* Primary Focal Anchor: Today's Suggestion Poster + Quick 3-Min Reset */}
      <section aria-labelledby="todays-suggestions-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2
            id="todays-suggestions-heading"
            className="font-display text-2xl sm:text-[26px] font-semibold text-[var(--pc-charcoal)]"
          >
            Today’s Sanctuary Focus
          </h2>
          <span className="text-xs font-medium text-[var(--pc-muted)]">Tailored to your mood</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-8">
            <EditorialPosterCard
              image={recImage}
              imageAlt={dailyRec.title}
              metadata={`${dailyRec.studio} · Tailored for ${currentMoodObj ? currentMoodObj.label : 'today'}`}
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
              className="relative overflow-hidden flex-1 flex flex-col justify-between bg-[var(--pc-mist)]/85"
            >
              <SanctuaryAura />
              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--pc-accent)]">
                    Immediate Reset
                  </span>
                  <ZenBreathIcon className="w-6 h-6 text-[var(--pc-action)]" />
                </div>
                <h3 className="font-display text-2xl sm:text-[26px] font-semibold leading-snug text-[var(--pc-charcoal)] mt-2.5">
                  3-Minute Quick Breath
                </h3>
                <p className="text-sm text-[var(--pc-muted)] mt-2 leading-relaxed">
                  Launch our Crimson Rose breather over sacred Flower of Life geometry with rhythmic audio pacing.
                </p>
              </div>
              <div className="relative z-10 mt-6">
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
                  <div className="text-xs text-[var(--pc-muted)]">Continue session</div>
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
        </div>
      </section>

      {/* Weekly Journey 7-Day Strip + Coupled Today's Practice Card */}
      <section aria-labelledby="weekly-journey-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2
              id="weekly-journey-heading"
              className="font-display text-2xl sm:text-[26px] font-semibold text-[var(--pc-charcoal)]"
            >
              Weekly Journey:
            </h2>
            <span className="font-display text-xl sm:text-2xl font-medium text-[var(--pc-accent)]">
              {activeJourney.title}
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--pc-mist)] border border-[var(--pc-border)]">
            {WEEKLY_JOURNEYS.map((j) => {
              const active = j.id === activeJourney.id;
              return (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => setActiveJourneyId(j.id)}
                  className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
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

        {/* Mon - Sun Interactive Strip */}
        <SurfaceCard padding="sm" className="space-y-4">
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {weekDays.map((slot) => {
              const selected = slot.dayNumber === dayPlan.dayNumber;
              return (
                <button
                  key={slot.dateIso}
                  type="button"
                  onClick={() => setSelectedJourneyDay(slot.dayNumber)}
                  aria-pressed={selected}
                  className={`w-full max-w-[68px] mx-auto flex flex-col items-center justify-center py-2.5 px-1 rounded-2xl min-h-[60px] transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] shadow-sm'
                      : slot.isToday
                      ? 'bg-[var(--pc-mist)] text-[var(--pc-charcoal)]'
                      : 'text-[var(--pc-muted)] hover:bg-[var(--pc-hover)]'
                  }`}
                >
                  <span className="text-[11px] font-medium">{slot.dayLabel}</span>
                  <span className="font-mono-tabular text-sm font-semibold mt-0.5">
                    {slot.dayOfMonth}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Coupled Today's Practice Launcher */}
          <button
            type="button"
            onClick={() => handleLaunchJourneyDay(dayPlan)}
            className="w-full relative overflow-hidden rounded-2xl border border-[var(--pc-border)] p-4 sm:p-5 min-h-[120px] flex items-center justify-between gap-4 text-left bg-[var(--pc-surface)] hover:border-[var(--pc-accent)]/45 transition-colors cursor-pointer group"
          >
            <div
              className="absolute inset-0 overflow-hidden pointer-events-none"
              style={{
                maskImage:
                  'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0.45) 48%, rgba(0,0,0,1) 78%)',
                WebkitMaskImage:
                  'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0.45) 48%, rgba(0,0,0,1) 78%)',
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
            <div className="relative z-10 min-w-0 max-w-xl">
              <div className="text-xs font-semibold text-[var(--pc-accent)]">
                Today’s Practice · Day {dayPlan.dayNumber} · {dayPlan.durationMinutes} min
              </div>
              <div className="font-display text-xl sm:text-2xl font-semibold text-[var(--pc-charcoal)] truncate mt-0.5">
                {dayPlan.title}
              </div>
              <div className="text-xs sm:text-sm text-[var(--pc-muted)] truncate mt-0.5">
                {dayPlan.subtitle}
              </div>
            </div>
            <div className="relative z-10 w-11 h-11 rounded-full bg-[var(--pc-action)] text-[var(--pc-action-fg)] flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform">
              <ZenChevronRightIcon className="w-5 h-5" />
            </div>
          </button>
        </SurfaceCard>
      </section>

      {/* Personal Goal + Guided Video Unlock Spotlight */}
      <section aria-labelledby="goals-unlocks-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <SurfaceCard className="lg:col-span-7 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--pc-accent)] flex items-center gap-1.5">
                <ZenTargetIcon className="w-4 h-4" />
                <span>Personal Goal Focus</span>
              </div>
              <h2
                id="goals-unlocks-heading"
                className="font-display text-2xl font-semibold text-[var(--pc-charcoal)] mt-1 truncate"
              >
                {topActiveGoal ? topActiveGoal.title : 'Set Your Next Personal Goal'}
              </h2>
              <p className="text-xs text-[var(--pc-muted)] mt-1 line-clamp-2">
                {topActiveGoal
                  ? topActiveGoal.why
                  : 'Turn calm habits into clear milestones and link life journal reflections.'}
              </p>
            </div>
            {topGoalProgress && (
              <span className="font-mono-tabular text-xl font-semibold text-[var(--pc-charcoal)] shrink-0">
                {topGoalProgress.progressPct}%
              </span>
            )}
          </div>

          {topGoalProgress && (
            <div className="h-2 rounded-full bg-[var(--pc-mist)] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[var(--pc-action)] to-[var(--pc-accent)] transition-all duration-500"
                style={{ width: `${topGoalProgress.progressPct}%` }}
              />
            </div>
          )}

          {topActiveGoal && topGoalNextStep && (
            <button
              type="button"
              onClick={() => toggleGoalStep(topActiveGoal.id, topGoalNextStep.id)}
              className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--pc-mist)]/65 hover:bg-[var(--pc-hover)] border border-[var(--pc-border)] text-left cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="w-5 h-5 rounded-md border border-[var(--pc-action)]/60 bg-[var(--pc-surface)] shrink-0" />
                <span className="text-xs font-medium text-[var(--pc-charcoal)] truncate">
                  Next step: {topGoalNextStep.title}
                </span>
              </span>
              <span className="font-mono-tabular text-[11px] font-semibold text-[var(--pc-accent)] shrink-0">
                +12 pts
              </span>
            </button>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <CalmButton
              onClick={() => {
                if (topActiveGoal) {
                  setSelectedGoalId(topActiveGoal.id);
                  navigate('goals-detail', { tab: 'progress', id: topActiveGoal.id });
                } else {
                  navigate('goals-create', { tab: 'progress' });
                }
              }}
            >
              {topActiveGoal ? 'Open Goal Details' : 'Create Goal'}
            </CalmButton>
            <button
              type="button"
              onClick={() => navigate('goals-home', { tab: 'progress' })}
              className="inline-flex items-center min-h-[44px] px-2 -mr-2 text-xs font-semibold text-[var(--pc-accent)] hover:underline cursor-pointer"
            >
              All Personal Goals ({personalGoals.length}) →
            </button>
          </div>
        </SurfaceCard>

        <SurfaceCard elevated className="lg:col-span-5 flex flex-col justify-between gap-4 bg-[var(--pc-mist)]/65">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--pc-accent)] flex items-center gap-1.5">
                <ZenVideoIcon className="w-4 h-4" />
                <span>Guided Videos &amp; Unlocks</span>
              </span>
              <span className="font-mono-tabular text-xs font-semibold text-[var(--pc-charcoal)]">
                {unlockedVideoCount}/{GUIDED_VIDEO_LESSONS.length} unlocked
              </span>
            </div>
            <h3 className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]">
              {nextUnlock ? `Next: ${nextUnlock.title}` : 'All Sanctuary Unlocks Ready'}
            </h3>
            <p className="text-xs text-[var(--pc-muted)] leading-relaxed">
              {nextUnlock
                ? `${stage.mindfulPoints} Sanctuary Points earned — only ${nextUnlock.remainingPoints} pts left to unlock.`
                : `${stage.mindfulPoints} Sanctuary Points earned — every guided film and tool is unlocked.`}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="h-2 rounded-full bg-[var(--pc-surface)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--pc-accent)] transition-all duration-500"
                style={{
                  width: `${nextUnlock ? nextUnlock.progressPct : 100}%`,
                }}
              />
            </div>
          </div>

          <PrimaryButton fullWidth onClick={() => navigate('videos-library', { tab: 'practice' })}>
            <ZenVideoIcon className="w-5 h-5" />
            Watch Guided Videos
          </PrimaryButton>
        </SurfaceCard>
      </section>

      {/* Frontify Modular Row: Weekly Mindful Balance Chart + Compact Badges Strip */}
      <section aria-labelledby="weekly-rhythm-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <SurfaceCard className="lg:col-span-8 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2
                id="weekly-rhythm-heading"
                className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]"
              >
                Time in Sanctuary This Week
              </h2>
              <p className="text-xs text-[var(--pc-muted)] mt-0.5">
                Tap any day to inspect your breath, reflection, and listening rhythm.
              </p>
            </div>
            <div className="text-right">
              <div className="font-mono-tabular text-2xl font-semibold text-[var(--pc-charcoal)]">
                {weeklyActivity.dailyAverageMinutes} min
              </div>
              <div className="text-xs text-[var(--pc-muted)]">daily average</div>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2.5 items-end h-36 pt-3">
            {weeklyActivity.days.map((day) => {
              const heightPct =
                day.minutes > 0
                  ? Math.max(18, Math.round((day.minutes / weeklyActivity.maxMinutes) * 100))
                  : 10;
              const isSelected = activeBarDay?.dateIso === day.dateIso;
              return (
                <button
                  key={day.dateIso}
                  type="button"
                  onClick={() => setSelectedActivityDate(day.dateIso)}
                  aria-pressed={isSelected}
                  aria-label={`${day.dayLabel}: ${day.minutes} mindful minutes`}
                  className="flex flex-col items-center justify-end h-full gap-2 group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pc-accent)] rounded-xl"
                >
                  <div className="w-full max-w-[36px] h-24 rounded-full bg-[var(--pc-mist)]/80 p-1 flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-full transition-all duration-300 ${
                        day.minutes > 0
                          ? isSelected
                            ? 'bg-[var(--pc-action)] shadow-sm'
                            : 'bg-gradient-to-t from-[var(--pc-fluid-a)] to-[var(--pc-fluid-b)] opacity-85 group-hover:opacity-100'
                          : 'bg-[var(--pc-border)]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      isSelected ? 'text-[var(--pc-charcoal)] font-semibold' : 'text-[var(--pc-muted)]'
                    }`}
                  >
                    {day.dayLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {activeBarDay && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--pc-border)] text-xs text-[var(--pc-muted)]">
              <span>
                <strong className="text-[var(--pc-charcoal)] font-semibold">{activeBarDay.dayLabel}</strong>{' '}
                · <span className="tabular-nums">{activeBarDay.minutes} mindful min</span>
              </span>
              <span className="tabular-nums">
                {activeBarDay.sessionsCount} {activeBarDay.sessionsCount === 1 ? 'activity' : 'activities'} recorded
              </span>
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard className="lg:col-span-4 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]">
                Badges & Missions
              </h3>
              <p className="text-xs text-[var(--pc-muted)] mt-0.5">
                Playful illustrated honors unlocked through gentle consistency.
              </p>
            </div>
            <span className="font-mono-tabular text-sm font-semibold text-[var(--pc-accent)]">
              {unlockedBadgesCount}/{milestones.length}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 place-items-center py-2">
            <ZenHexBadgeArtwork badgeId="house" unlocked={unlockedBadgesCount >= 1} size="sm" />
            <ZenHexBadgeArtwork badgeId="tree" unlocked={unlockedBadgesCount >= 3} size="sm" />
            <ZenHexBadgeArtwork badgeId="lamp" unlocked={unlockedBadgesCount >= 5} size="sm" />
            <ZenHexBadgeArtwork badgeId="moon" unlocked={unlockedBadgesCount >= 8} size="sm" />
          </div>

          <SecondaryButton
            fullWidth
            onClick={() => navigate('progress-missions', { tab: 'progress' })}
          >
            Explore Missions & Badges
          </SecondaryButton>
        </SurfaceCard>
      </section>

      {/* Pause & Reset Fluid Gradient Cards (Affirmations, Fluid Breather, Soothing Sound Mixer) */}
      <section aria-labelledby="pause-reset-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2
            id="pause-reset-heading"
            className="font-display text-2xl sm:text-[26px] font-semibold text-[var(--pc-charcoal)]"
          >
            Pause & Reset
          </h2>
          <span className="text-xs font-medium text-[var(--pc-muted)]">Fluid interactive tools</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          <FluidCard
            variant="primary"
            actionLabel="Open Affirmation Word-Chip Builder"
            onAction={() => navigate('affirmation-builder', { tab: 'home' })}
          >
            <div className="space-y-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider opacity-85">
                Affirmation Builder
              </span>
              <h3 className="font-display text-2xl sm:text-[26px] font-semibold leading-snug">
                Today, I am...
              </h3>
              <p className="text-sm opacity-90 leading-relaxed">
                {latestAffirmation
                  ? `Saved: “${latestAffirmation.sentence}”`
                  : 'Drag or tap tactile word chips to craft a grounding statement for your day.'}
              </p>
            </div>
          </FluidCard>

          <FluidCard
            variant="secondary"
            actionLabel="Launch Full-Screen Fluid Breather"
            onAction={() => {
              audioEngine.unlockAudio();
              setSelectedBreathingId(BREATHING_PATTERNS[0].id);
              navigate('breathing-active', { tab: 'practice', id: BREATHING_PATTERNS[0].id });
            }}
          >
            <div className="space-y-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider opacity-85">
                Fluid Pacer
              </span>
              <h3 className="font-display text-2xl sm:text-[26px] font-semibold leading-snug">
                Breathe evenly
              </h3>
              <p className="text-sm opacity-90 leading-relaxed">
                Enter our luminous liquid-gradient breathing player with rhythmic chimes and voice cues.
              </p>
            </div>
          </FluidCard>

          <FluidCard
            variant="warm"
            actionLabel="Open Visual Icon Sound Mixer"
            onAction={() => navigate('sound-mixer', { tab: 'practice' })}
          >
            <div className="space-y-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider opacity-85">
                Visual Mixer
              </span>
              <h3 className="font-display text-2xl sm:text-[26px] font-semibold leading-snug">
                Soothing sounds
              </h3>
              <p className="text-sm opacity-90 leading-relaxed">
                Tap rain, crickets, wind, frogs, or owls to layer nature effortlessly over calming melodies.
              </p>
            </div>
          </FluidCard>
        </div>
      </section>

      {/* Quiet Slim Mood Check-In Bar */}
      <button
        type="button"
        onClick={() => navigate('mood-checkin', { tab: 'home' })}
        className="w-full min-h-[56px] px-5 py-3 rounded-full bg-[var(--pc-surface)] border border-[var(--pc-border)] hover:border-[var(--pc-accent)]/55 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer shadow-sm"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-sm font-semibold text-[var(--pc-charcoal)]">
            How are you feeling today?
          </span>
          {currentMoodObj && (
            <span className="text-xs text-[var(--pc-muted)] truncate">
              · Currently {currentMoodObj.label}
            </span>
          )}
        </div>
        <ZenPlusIcon className="w-5 h-5 text-[var(--pc-accent)] shrink-0" />
      </button>

      {/* Spacious Centered Daily Reflection Quote */}
      <section
        aria-label="Daily reflection quote"
        className="py-6 sm:py-8 px-4 text-center max-w-2xl mx-auto space-y-4"
      >
        <ZenDawnStarIcon className="w-6 h-6 text-[var(--pc-accent)] mx-auto" />
        <blockquote className="font-display text-2xl sm:text-3xl font-medium text-[var(--pc-charcoal)] leading-snug">
          “{inspiration.quote}”
        </blockquote>
        <div className="w-12 h-0.5 bg-[var(--pc-accent)]/50 mx-auto rounded-full" />
        <p className="text-sm text-[var(--pc-muted)]">{inspiration.reflection}</p>
      </section>

      {/* Clear Quick Doors to Studios & Journals */}
      <section aria-labelledby="quick-doors-heading" className="space-y-3">
        <h2
          id="quick-doors-heading"
          className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]"
        >
          Quick Sanctuary Doors
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => {
              setSelectedYogaId(recommendedYoga.id);
              navigate('yoga-details', { tab: 'practice', id: recommendedYoga.id });
            }}
            className="text-left p-5 rounded-2xl bg-[var(--pc-surface)] border border-[var(--pc-border)] hover:border-[var(--pc-accent)]/55 hover:-translate-y-0.5 transition-all cursor-pointer shadow-xs"
          >
            <div className="text-xs font-semibold text-[var(--pc-muted)] flex items-center gap-2">
              <ZenYogaIcon className="w-5 h-5 text-[var(--pc-accent)]" />
              <span>Yoga · {recommendedYoga.durationMinutes}m</span>
            </div>
            <div className="font-display text-xl font-semibold text-[var(--pc-charcoal)] mt-2">
              {recommendedYoga.title}
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedMeditationId(recommendedMed.id);
              navigate('meditation-details', { tab: 'practice', id: recommendedMed.id });
            }}
            className="text-left p-5 rounded-2xl bg-[var(--pc-surface)] border border-[var(--pc-border)] hover:border-[var(--pc-accent)]/55 hover:-translate-y-0.5 transition-all cursor-pointer shadow-xs"
          >
            <div className="text-xs font-semibold text-[var(--pc-muted)] flex items-center gap-2">
              <ZenHorizonIcon className="w-5 h-5 text-[var(--pc-accent)]" />
              <span>Meditation · {recommendedMed.durationMinutes}m</span>
            </div>
            <div className="font-display text-xl font-semibold text-[var(--pc-charcoal)] mt-2">
              {recommendedMed.title}
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setAlbumReturnView('dashboard');
              setSelectedAlbumId(featuredAlbum.id);
              navigate('sound-album-details', { tab: 'practice', id: featuredAlbum.id });
            }}
            className="text-left p-5 rounded-2xl bg-[var(--pc-surface)] border border-[var(--pc-border)] hover:border-[var(--pc-accent)]/55 hover:-translate-y-0.5 transition-all cursor-pointer shadow-xs"
          >
            <div className="text-xs font-semibold text-[var(--pc-muted)] flex items-center gap-2">
              <ZenMoonIcon className="w-5 h-5 text-[var(--pc-accent)]" />
              <span>Sleep Album · {featuredAlbum.tracks.length} tracks</span>
            </div>
            <div className="font-display text-xl font-semibold text-[var(--pc-charcoal)] mt-2">
              {featuredAlbum.title}
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('journal-home', { tab: 'explore' })}
            className="text-left p-5 rounded-2xl bg-[var(--pc-surface)] border border-[var(--pc-border)] hover:border-[var(--pc-accent)]/55 hover:-translate-y-0.5 transition-all cursor-pointer shadow-xs"
          >
            <div className="text-xs font-semibold text-[var(--pc-muted)] flex items-center gap-2">
              <ZenJournalIcon className="w-5 h-5 text-[var(--pc-accent)]" />
              <span>5 Guided Notebooks</span>
            </div>
            <div className="font-display text-xl font-semibold text-[var(--pc-charcoal)] mt-2 flex items-center justify-between">
              <span>Personal Journal</span>
              <ZenArrowRightIcon className="w-5 h-5 text-[var(--pc-accent)]" />
            </div>
          </button>
        </div>
      </section>

      {/* Subtle Progress Link Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--pc-border)] text-xs text-[var(--pc-muted)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <button
            type="button"
            onClick={() => navigate('goals-home', { tab: 'progress' })}
            className="inline-flex items-center min-h-[44px] px-1 gap-2 hover:text-[var(--pc-charcoal)] cursor-pointer font-medium"
          >
            <ZenTargetIcon className="w-4 h-4" />
            Personal Goals
          </button>
          <button
            type="button"
            onClick={() => navigate('videos-library', { tab: 'practice' })}
            className="inline-flex items-center min-h-[44px] px-1 gap-2 hover:text-[var(--pc-charcoal)] cursor-pointer font-medium"
          >
            <ZenVideoIcon className="w-4 h-4" />
            Guided Videos
          </button>
          <button
            type="button"
            onClick={() => navigate('sound-home', { tab: 'practice' })}
            className="inline-flex items-center min-h-[44px] px-1 gap-2 hover:text-[var(--pc-charcoal)] cursor-pointer font-medium"
          >
            <ZenBowlIcon className="w-4 h-4" />
            Sound Mixer
          </button>
          <button
            type="button"
            onClick={() => navigate('habit-dashboard', { tab: 'home' })}
            className="inline-flex items-center min-h-[44px] px-1 gap-2 hover:text-[var(--pc-charcoal)] cursor-pointer font-medium"
          >
            <ZenSproutIcon className="w-4 h-4" />
            Habit Journey
          </button>
        </div>
        <button
          type="button"
          onClick={() => navigate('progress-dashboard', { tab: 'progress' })}
          className="inline-flex items-center min-h-[44px] px-1 tabular-nums font-medium hover:text-[var(--pc-accent)] cursor-pointer"
        >
          {rhythm.currentRhythmDays}-day rhythm · {stage.stageName} · {progress.totalSessions} sessions →
        </button>
      </div>
    </div>
  );
};
