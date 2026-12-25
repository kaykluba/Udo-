import React, { useState } from 'react';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import { MilestoneDomain, MissionBadgeId } from '../../types/wellness';
import { GUIDED_VIDEO_LESSONS } from '../../data/seedCatalog';
import {
  calculateMindfulRhythm,
  calculateProgressSummary,
  computeGoalProgress,
  ELEMENTAL_THEME_META,
  evaluateDailyMissions,
  evaluateMilestones,
  evaluateSanctuaryStage,
  evaluateVideoUnlocks,
} from '../../utils/wellnessLogic';
import {
  CalmButton,
  EmptyState,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  SurfaceCard,
} from '../ui/Primitives';
import {
  AnimatedCounter,
  AnimatedProgressBar,
  RevealGlide,
} from '../ui/MotionPrimitives';
import {
  ZenArrowRightIcon,
  ZenCalendarIcon,
  ZenCheckIcon,
  ZenDawnStarIcon,
  ZenHexBadgeArtwork,
  ZenShieldCheckIcon,
  ZenSproutIcon,
  ZenTargetIcon,
  ZenVideoIcon,
} from '../ui/ZenIcons';

const BADGE_ROTATION: MissionBadgeId[] = ['house', 'tree', 'lamp', 'moon', 'flower', 'hearth'];

const MILESTONE_FILTERS: ('All' | MilestoneDomain)[] = [
  'All',
  'Breathing & Yoga',
  'Stillness & Sleep',
  'Reflection & Habits',
];

export const ProgressView: React.FC = () => {
  const {
    view,
    navigate,
    completedSessions,
    habits,
    journalEntries,
    moodLog,
    savedMixes,
    affirmations,
    personalGoals,
    watchedVideoIds,
    setSelectedGoalId,
    preferences,
  } = useWellness();
  const [period, setPeriod] = useState<'Daily' | 'Weekly' | 'Monthly'>('Weekly');
  const [milestoneFilter, setMilestoneFilter] = useState<'All' | MilestoneDomain>('All');

  const todayIso = new Date().toISOString().slice(0, 10);
  const summary = calculateProgressSummary(completedSessions);
  const rhythm = calculateMindfulRhythm(completedSessions, journalEntries, moodLog, todayIso);
  const elementTheme = preferences.elementTheme || 'earth';
  const elementMeta = ELEMENTAL_THEME_META[elementTheme];
  const stage = evaluateSanctuaryStage(
    completedSessions,
    journalEntries,
    savedMixes,
    habits,
    elementTheme,
    personalGoals
  );
  const videoUnlocks = evaluateVideoUnlocks(
    GUIDED_VIDEO_LESSONS,
    stage.mindfulPoints,
    watchedVideoIds
  );
  const unlockedVideoCount = videoUnlocks.filter((v) => v.unlocked).length;
  const milestones = evaluateMilestones(
    completedSessions,
    journalEntries,
    savedMixes,
    habits,
    moodLog,
    todayIso
  );
  const missions = evaluateDailyMissions(
    completedSessions,
    journalEntries,
    savedMixes,
    affirmations,
    moodLog,
    habits,
    todayIso
  );

  useMobileThumbBar(
    view === 'progress-history'
      ? {
          back: { label: 'Back', onClick: () => navigate('progress-dashboard', { tab: 'progress' }) },
        }
      : view === 'progress-missions'
        ? {
            back: {
              label: 'Back',
              onClick: () => navigate('progress-dashboard', { tab: 'progress' }),
            },
            primary: {
              label: `Milestones (${milestones.filter((m) => m.tier !== 'Seed').length})`,
              icon: <ZenDawnStarIcon className="w-4 h-4" />,
              onClick: () => navigate('progress-achievements', { tab: 'progress' }),
            },
          }
        : view === 'progress-achievements'
          ? {
              back: {
                label: 'Back',
                onClick: () => navigate('progress-dashboard', { tab: 'progress' }),
              },
              primary: {
                label: 'Daily Missions',
                icon: <ZenDawnStarIcon className="w-4 h-4" />,
                onClick: () => navigate('progress-missions', { tab: 'progress' }),
              },
            }
          : null
  );

  // Screen 48 — Activity History
  if (view === 'progress-history') {
    const filtered = completedSessions.filter((s) => {
      const daysAgo = (Date.now() - new Date(s.completedAt).getTime()) / 86400000;
      if (period === 'Daily') return daysAgo <= 1.5;
      if (period === 'Weekly') return daysAgo <= 7;
      return daysAgo <= 31;
    });

    return (
      <div className="space-y-6">
        <SectionHeading
          title="Activity History"
          subtitle="A quiet log of your completed breathing, yoga, meditation, and sleep sessions."
          onBack={() => navigate('progress-dashboard', { tab: 'progress' })}
        />

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--pc-mist)] w-fit">
          {(['Daily', 'Weekly', 'Monthly'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                period === p
                  ? 'bg-[var(--pc-surface)] text-[var(--pc-charcoal)] shadow-xs'
                  : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title={`No sessions recorded in this ${period.toLowerCase()} window`}
            description="Every 3-minute breath or stretch you complete appears here gently."
            actionLabel="Start a Practice"
            onAction={() => navigate('practice-hub', { tab: 'practice' })}
          />
        ) : (
          <SurfaceCard padding="none" className="divide-y divide-[var(--pc-border)]">
            {filtered.map((s) => (
              <div key={s.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[var(--pc-muted)]">
                    {s.studio} · {new Date(s.completedAt).toLocaleDateString()}
                  </div>
                  <div className="text-sm font-medium text-[var(--pc-charcoal)] mt-0.5">
                    {s.title}
                  </div>
                </div>
                <div className="font-mono-tabular text-sm text-[var(--pc-charcoal)]">
                  {s.durationMinutes} min
                </div>
              </div>
            ))}
          </SurfaceCard>
        )}
      </div>
    );
  }

  // Screen 50 — Missions & Illustrated Hexagon Badge Gallery
  if (view === 'progress-missions') {
    const unlockedCount = milestones.filter((m) => m.tier !== 'Seed').length;
    const completedMissionsCount = missions.filter((m) => m.completed).length;

    return (
      <div className="space-y-8">
        <SectionHeading
          title="Missions & Badges"
          subtitle="Gentle daily invitations and illustrated Udo hexagonal honors that grow with your calm rhythm."
          onBack={() => navigate('progress-dashboard', { tab: 'progress' })}
          action={
            <SecondaryButton onClick={() => navigate('progress-achievements', { tab: 'progress' })}>
              <ZenDawnStarIcon className="w-4 h-4" />
              All 18 Milestones ({unlockedCount})
            </SecondaryButton>
          }
        />

        {/* Today's Missions */}
        <section aria-labelledby="daily-missions-heading" className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3
              id="daily-missions-heading"
              className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]"
            >
              Today’s Mindful Missions
            </h3>
            <span className="font-mono-tabular text-xs font-semibold text-[var(--pc-accent)]">
              {completedMissionsCount} / {missions.length} complete
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {missions.map((mission) => (
              <SurfaceCard
                key={mission.id}
                elevated={mission.completed}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <ZenHexBadgeArtwork
                    badgeId={mission.badgeId}
                    unlocked={mission.completed}
                    size="md"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-medium">
                      <span
                        className={
                          mission.completed ? 'text-[var(--pc-cyan-ink)] font-semibold' : 'text-[var(--pc-muted)]'
                        }
                      >
                        {mission.progressLabel}
                      </span>
                      {mission.completed && <ZenCheckIcon className="w-4 h-4 text-[var(--pc-cyan-ink)]" />}
                    </div>
                    <h4 className="font-display text-xl font-semibold text-[var(--pc-charcoal)] leading-snug">
                      {mission.title}
                    </h4>
                    <p className="text-xs text-[var(--pc-muted)] leading-relaxed">{mission.subtitle}</p>
                  </div>
                </div>

                <div className="shrink-0">
                  {mission.completed ? (
                    <CalmButton
                      onClick={() => navigate(mission.targetView, { tab: mission.targetTab })}
                    >
                      {mission.ctaLabel}
                    </CalmButton>
                  ) : (
                    <PrimaryButton
                      onClick={() => navigate(mission.targetView, { tab: mission.targetTab })}
                    >
                      {mission.ctaLabel}
                      <ZenArrowRightIcon className="w-4 h-4" />
                    </PrimaryButton>
                  )}
                </div>
              </SurfaceCard>
            ))}
          </div>
        </section>

        {/* Luminous Hexagonal Badges Gallery */}
        <section aria-labelledby="hex-badge-gallery-heading" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3
                id="hex-badge-gallery-heading"
                className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]"
              >
                Sanctuary Badge Collection
              </h3>
              <p className="text-xs text-[var(--pc-muted)] mt-0.5">
                {unlockedCount} of {milestones.length} badges unlocked across Seed, Bronze, Silver, and Gold.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {milestones.slice(0, 12).map((m, idx) => {
              const unlocked = m.tier !== 'Seed';
              const badgeId = BADGE_ROTATION[idx % BADGE_ROTATION.length];
              return (
                <SurfaceCard
                  key={m.id}
                  className={`flex flex-col items-center text-center gap-3 ${
                    unlocked ? 'border-[var(--pc-accent)]/35' : 'opacity-80'
                  }`}
                >
                  <ZenHexBadgeArtwork badgeId={badgeId} unlocked={unlocked} size="md" />
                  <div className="space-y-1 min-w-0 w-full">
                    <div className="text-sm font-semibold text-[var(--pc-charcoal)] truncate">
                      {m.title}
                    </div>
                    <div
                      className={`text-xs font-mono-tabular ${
                        unlocked ? 'text-[var(--pc-accent)] font-semibold' : 'text-[var(--pc-muted)]'
                      }`}
                    >
                      {m.tier} · {m.progressPct}%
                    </div>
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // Screen 49 — 18-Badge Tiered Milestones Shrine
  if (view === 'progress-achievements') {
    const visibleMilestones = milestones.filter(
      (m) => milestoneFilter === 'All' || m.domain === milestoneFilter
    );
    const unlockedCount = milestones.filter((m) => m.tier !== 'Seed').length;

    return (
      <div className="space-y-6">
        <SectionHeading
          title="Sanctuary Milestones"
          subtitle="Eighteen tiered milestones across Seed, Bronze, Silver, and Gold — honoring every quiet step without pressure."
          onBack={() => navigate('progress-dashboard', { tab: 'progress' })}
          action={
            <SecondaryButton onClick={() => navigate('progress-missions', { tab: 'progress' })}>
              Daily Missions & Gallery
            </SecondaryButton>
          }
        />

        {/* Elemental Stage Banner */}
        <SurfaceCard elevated className="relative overflow-hidden bg-[var(--pc-mist)]/75">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[var(--pc-accent)]">
                {elementMeta.name} Stage {stage.stageIndex} of 5 · {unlockedCount}/{milestones.length} badges begun
              </div>
              <h3 className="font-display text-2xl font-medium text-[var(--pc-charcoal)]">
                {stage.stageName}
              </h3>
              <p className="text-xs text-[var(--pc-muted)]">{stage.subtitle}</p>
            </div>
            <div className="text-left sm:text-right shrink-0">
              <div className="font-mono-tabular text-xl font-semibold text-[var(--pc-charcoal)]">
                {stage.mindfulPoints} pts
              </div>
              <div className="text-xs text-[var(--pc-muted)]">
                {stage.nextStagePoints
                  ? `${stage.nextStagePoints - stage.mindfulPoints} pts to next stage`
                  : 'Highest sanctuary bloom'}
              </div>
            </div>
          </div>
          <div className="w-full h-2 rounded-full bg-[var(--pc-surface)] mt-4 overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--pc-action)] transition-all duration-500"
              style={{ width: `${stage.progressPct}%` }}
            />
          </div>
        </SurfaceCard>

        {/* Domain Filter Bar */}
        <div
          role="tablist"
          aria-label="Milestone domains"
          className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[var(--pc-mist)] w-fit"
        >
          {MILESTONE_FILTERS.map((domain) => {
            const active = milestoneFilter === domain;
            return (
              <button
                key={domain}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setMilestoneFilter(domain)}
                className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--pc-surface)] text-[var(--pc-charcoal)] shadow-xs'
                    : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
                }`}
              >
                {domain === 'All' ? `All (${milestones.length})` : domain}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleMilestones.map((m, idx) => {
            const reached = m.tier !== 'Seed';
            const badgeId = BADGE_ROTATION[idx % BADGE_ROTATION.length];
            return (
              <SurfaceCard
                key={m.id}
                data-testid={`milestone-${m.id}`}
                className={`flex flex-col justify-between gap-4 ${reached ? '' : 'opacity-85'}`}
              >
                <div className="flex items-start gap-3.5">
                  <ZenHexBadgeArtwork badgeId={badgeId} unlocked={reached} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--pc-muted)] truncate">
                        {m.domain}
                      </span>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          m.tier === 'Gold'
                            ? 'text-[var(--pc-accent)]'
                            : reached
                            ? 'text-[var(--pc-cyan-ink)]'
                            : 'text-[var(--pc-muted)]'
                        }`}
                      >
                        {m.tier}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)] mt-1">
                      {m.title}
                    </h3>
                    <p className="text-xs text-[var(--pc-muted)] mt-1 leading-relaxed">
                      {m.description}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono-tabular">
                    <span className="text-[var(--pc-charcoal)]">
                      {m.current}
                      {m.nextTarget ? ` / ${m.nextTarget}` : ''} {m.unit}
                    </span>
                    <span className="text-[var(--pc-muted)]">
                      {m.nextTarget ? `${m.progressPct}%` : 'Complete'}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--pc-mist)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        m.tier === 'Gold' ? 'bg-[var(--pc-accent)]' : 'bg-[var(--pc-action)]'
                      }`}
                      style={{ width: `${m.progressPct}%` }}
                    />
                  </div>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      </div>
    );
  }

  // Screen 47 — Personal Progress Dashboard
  const studioBars: { studio: keyof typeof summary.byStudio; mins: number }[] = [
    { studio: 'Breathing', mins: summary.byStudio.Breathing },
    { studio: 'Yoga', mins: summary.byStudio.Yoga },
    { studio: 'Meditation', mins: summary.byStudio.Meditation },
    { studio: 'Sound', mins: summary.byStudio.Sound },
    { studio: 'Sleep', mins: summary.byStudio.Sleep },
  ];
  const maxMins = Math.max(15, ...studioBars.map((b) => b.mins));
  const unlockedMilestones = milestones.filter((m) => m.tier !== 'Seed').length;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <SectionHeading
          title="Your Growth & Rhythm"
          subtitle="Non-clinical reflection of your consistency across mind, body, and rest."
        />
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:gap-2.5">
          <CalmButton
            onClick={() => navigate('progress-history', { tab: 'progress' })}
            className="w-full sm:w-auto min-w-0 justify-center px-3"
          >
            <ZenCalendarIcon className="w-4 h-4 shrink-0" />
            <span className="truncate">History</span>
          </CalmButton>
          <SecondaryButton
            onClick={() => navigate('progress-missions', { tab: 'progress' })}
            className="w-full sm:w-auto min-w-0 justify-center px-3"
          >
            <ZenDawnStarIcon className="w-4 h-4 shrink-0" />
            <span className="truncate">Missions ({unlockedMilestones})</span>
          </SecondaryButton>
        </div>
      </div>

      {/* Elemental Sanctuary Growth Stage + Mindful Rhythm & Grace Rest Passes */}
      <RevealGlide delay={0.04}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <SurfaceCard elevated className="lg:col-span-7 flex flex-col justify-between gap-4 bg-[var(--pc-mist)]/70">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--pc-accent)]">
                <span className="inline-flex zen-anim-pulse">
                  <ZenDawnStarIcon className="w-4 h-4" />
                </span>
                <span>
                  {elementMeta.name} Sanctuary · Stage {stage.stageIndex} of 5
                </span>
              </div>
              <h3 className="font-display text-2xl font-medium text-[var(--pc-charcoal)] mt-1">
                {stage.stageName}
              </h3>
              <p className="text-xs text-[var(--pc-muted)] mt-1 leading-relaxed">
                {stage.subtitle}
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono-tabular text-xl font-semibold text-[var(--pc-charcoal)]">
                <AnimatedCounter value={stage.mindfulPoints} suffix=" pts" />
              </div>
              <div className="text-[11px] text-[var(--pc-muted)]">
                {stage.nextStagePoints ? `Next: ${stage.nextStagePoints}` : 'Mastered'}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <AnimatedProgressBar
              percent={stage.progressPct}
              trackClassName="h-2 rounded-full bg-[var(--pc-surface)] overflow-hidden"
              fillClassName="h-full w-full rounded-full bg-[var(--pc-action)] origin-left"
              delay={0.12}
              label="Sanctuary stage progress"
            />
            <div className="flex items-center justify-between text-[11px] text-[var(--pc-muted)]">
              <span>{unlockedMilestones} of 18 milestones active</span>
              <button
                type="button"
                onClick={() => navigate('progress-achievements', { tab: 'progress' })}
                className="inline-flex items-center min-h-[44px] px-2 -mr-2 font-medium text-[var(--pc-accent)] hover:underline cursor-pointer"
              >
                Open Milestones Shrine →
              </button>
            </div>
          </div>
        </SurfaceCard>

        <SurfaceCard className="lg:col-span-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--pc-cyan-ink)] flex items-center gap-1.5">
                <ZenShieldCheckIcon className="w-4 h-4" />
                <span>Compassionate Rhythm</span>
              </span>
              <span className="font-mono-tabular text-xs text-[var(--pc-muted)]">
                {rhythm.gracePassesRemaining}/2 Grace Passes left
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono-tabular text-3xl font-semibold text-[var(--pc-charcoal)]">
                <AnimatedCounter value={rhythm.currentRhythmDays} />
              </span>
              <span className="text-sm text-[var(--pc-muted)]">
                day gentle rhythm (best: {rhythm.bestRhythmDays})
              </span>
            </div>
            <p className="text-xs text-[var(--pc-muted)] mt-1.5 leading-relaxed">
              Up to 2 rest days are bridged automatically so life interruptions never erase your
              progress.
            </p>
          </div>
          <div className="pt-2 border-t border-[var(--pc-border)] flex items-center justify-between text-xs text-[var(--pc-muted)]">
            <span>This week: {rhythm.activeDaysThisWeek}/7 mindful days</span>
            <span className="inline-flex items-center gap-1 text-[var(--pc-cyan-ink)]">
              <ZenSproutIcon className="w-3.5 h-3.5" />
              {rhythm.practicedToday ? 'Practiced today' : 'Ready whenever you are'}
            </span>
          </div>
        </SurfaceCard>
      </div>
      </RevealGlide>

      <RevealGlide delay={0.1}>
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <SurfaceCard padding="sm" className="text-center min-w-0">
          <div className="font-mono-tabular text-xl sm:text-3xl font-semibold text-[var(--pc-charcoal)] leading-tight truncate">
            <AnimatedCounter value={summary.totalSessions} />
          </div>
          <div className="text-[11px] sm:text-xs text-[var(--pc-muted)] mt-1 truncate">
            Sessions
          </div>
        </SurfaceCard>
        <SurfaceCard padding="sm" className="text-center min-w-0">
          <div className="font-mono-tabular text-xl sm:text-3xl font-semibold text-[var(--pc-charcoal)] leading-tight truncate">
            <AnimatedCounter value={summary.totalMinutes} suffix="m" />
          </div>
          <div className="text-[11px] sm:text-xs text-[var(--pc-muted)] mt-1 truncate">
            Minutes
          </div>
        </SurfaceCard>
        <SurfaceCard padding="sm" className="text-center min-w-0">
          <div className="font-mono-tabular text-xl sm:text-3xl font-semibold text-[var(--pc-charcoal)] leading-tight truncate">
            <AnimatedCounter value={journalEntries.length} />
          </div>
          <div className="text-[11px] sm:text-xs text-[var(--pc-muted)] mt-1 truncate">
            Journals
          </div>
        </SurfaceCard>
      </div>
      </RevealGlide>

      {/* Studio breakdown */}
      <RevealGlide delay={0.15}>
      <SurfaceCard className="space-y-4">
        <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)]">
          Time spent by studio
        </h3>
        <div className="space-y-3">
          {studioBars.map((row, idx) => (
            <div key={row.studio} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--pc-charcoal)]">{row.studio}</span>
                <span className="font-mono-tabular text-[var(--pc-muted)]">
                  <AnimatedCounter value={row.mins} suffix=" min" />
                </span>
              </div>
              <AnimatedProgressBar
                percent={(row.mins / maxMins) * 100}
                trackClassName="h-2.5 rounded-full bg-[var(--pc-mist)] overflow-hidden"
                fillClassName="h-full w-full rounded-full bg-[var(--pc-action)] origin-left"
                delay={0.12 + idx * 0.05}
                label={`${row.studio} minutes`}
              />
            </div>
          ))}
        </div>
      </SurfaceCard>
      </RevealGlide>

      {/* Personal Goals & Guided Video Unlocks */}
      <SurfaceCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)] flex items-center gap-2">
              <ZenTargetIcon className="w-5 h-5 text-[var(--pc-accent)]" />
              <span>Personal Goals &amp; Video Unlocks</span>
            </h3>
            <p className="text-xs text-[var(--pc-muted)] mt-0.5">
              {unlockedVideoCount}/{GUIDED_VIDEO_LESSONS.length} guided videos unlocked through your practice and goal steps.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 w-full sm:w-auto sm:flex sm:flex-wrap sm:gap-2">
            <CalmButton
              onClick={() => navigate('videos-library', { tab: 'practice' })}
              className="w-full sm:w-auto min-w-0 justify-center px-3"
            >
              <ZenVideoIcon className="w-4 h-4 shrink-0" />
              <span className="truncate">Videos</span>
            </CalmButton>
            <SecondaryButton
              onClick={() => navigate('goals-home', { tab: 'progress' })}
              className="w-full sm:w-auto min-w-0 justify-center px-3"
            >
              <span className="truncate">Personal Goals</span>
            </SecondaryButton>
          </div>
        </div>

        {personalGoals.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {personalGoals.slice(0, 4).map((goal) => {
              const gStats = computeGoalProgress(goal);
              return (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => {
                    setSelectedGoalId(goal.id);
                    navigate('goals-detail', { tab: 'progress', id: goal.id });
                  }}
                  className="text-left p-3.5 rounded-xl bg-[var(--pc-mist)]/60 hover:bg-[var(--pc-hover)] border border-[var(--pc-border)] space-y-2 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[var(--pc-charcoal)] truncate">
                      {goal.title}
                    </span>
                    <span className="font-mono-tabular text-xs font-semibold text-[var(--pc-accent)] shrink-0">
                      {gStats.progressPct}%
                    </span>
                  </div>
                  <AnimatedProgressBar
                    percent={gStats.progressPct}
                    trackClassName="h-1.5 rounded-full bg-[var(--pc-surface)] overflow-hidden"
                    fillClassName="h-full w-full rounded-full bg-[var(--pc-action)] origin-left"
                    delay={0.2}
                    label={`${goal.title} progress`}
                  />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            {preferences.goals.map((g) => (
              <div key={g} className="flex items-center gap-2.5 text-sm text-[var(--pc-charcoal)]">
                <ZenCheckIcon className="w-5 h-5 text-[var(--pc-cyan-ink)]" />
                <span>{g}</span>
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>
    </div>
  );
};

