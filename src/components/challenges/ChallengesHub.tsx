import React, { useMemo, useState } from 'react';
import { CURATED_CHALLENGES } from '../../data/challengesCatalog';
import { useWellness } from '../../context/WellnessContext';
import {
  ChallengeCategory,
  ChallengeDayStep,
  ChallengeStepStudio,
  GuidedChallenge,
} from '../../types/wellness';
import {
  buildCustomChallenge,
  computeCalmLevel,
  getChallengeDayStatus,
  getNextUnlockedDayNumber,
  getTodayLocalIso,
  STUDIO_TARGET_MAP,
  validateChallengeSuggestion,
} from '../../utils/challengeEngine';
import { audioEngine } from '../../utils/audioEngine';
import {
  CalmButton,
  ConfirmDialog,
  InputField,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  SurfaceCard,
} from '../ui/Primitives';
import {
  ZenCheckIcon,
  ZenChevronRightIcon,
  ZenPlayIcon,
  ZenPlusIcon,
  ZenSproutIcon,
  ZenTargetIcon,
} from '../ui/ZenIcons';

type HubFilter = 'all' | 'curated' | 'custom' | 'completed';

const STUDIO_OPTIONS: ChallengeStepStudio[] = [
  'Breathing',
  'Mood',
  'Journal',
  'Yoga',
  'Sound',
  'Sleep',
  'Meditation',
  'Habit',
  'Affirmation',
  'Goals',
];

const CATEGORY_OPTIONS: ChallengeCategory[] = [
  'Starter',
  'Sleep',
  'Calm',
  'Focus',
  'Habits',
  'Custom',
];

export const ChallengesHub: React.FC = () => {
  const {
    view,
    profile,
    navigate,
    selectedChallengeId,
    setSelectedChallengeId,
    activeChallenge,
    completedChallenges,
    customChallenges,
    challengeXp,
    startChallenge,
    pauseActiveChallenge,
    resumeActiveChallenge,
    completeChallengeDayAction,
    createCustomChallenge,
    deleteCustomChallenge,
    setSelectedBreathingId,
    setSelectedYogaId,
    setSelectedMeditationId,
    showToast,
  } = useWellness();

  const [hubFilter, setHubFilter] = useState<HubFilter>('all');
  const [confirmSwitchId, setConfirmSwitchId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create Custom Challenge form state
  const [cTitle, setCTitle] = useState('');
  const [cTagline, setCTagline] = useState('');
  const [cCategory, setCCategory] = useState<ChallengeCategory>('Custom');
  const [cDuration, setCDuration] = useState<7 | 14 | 21>(7);
  const [cStartNow, setCStartNow] = useState(true);
  const [cSteps, setCSteps] = useState<
    Array<{ title: string; studio: ChallengeStepStudio; durationMinutes: number }>
  >(() =>
    Array.from({ length: 7 }, (_, idx) => ({
      title: '',
      studio: STUDIO_OPTIONS[idx % STUDIO_OPTIONS.length],
      durationMinutes: 4,
    }))
  );
  const [cError, setCError] = useState<string | null>(null);

  // Suggest Challenge form state
  const [sTitle, setSTitle] = useState('');
  const [sDuration, setSDuration] = useState<7 | 14 | 21>(7);
  const [sCategory, setSCategory] = useState<ChallengeCategory>('Calm');
  const [sWhy, setSWhy] = useState('');
  const [sSampleDay, setSSampleDay] = useState('');
  const [sBusy, setSBusy] = useState(false);
  const [sError, setSError] = useState<string | null>(null);
  const [sSuccess, setSSuccess] = useState<string | null>(null);

  const todayIso = getTodayLocalIso(new Date());
  const allChallenges = useMemo(
    () => [...CURATED_CHALLENGES, ...customChallenges],
    [customChallenges]
  );
  const levelInfo = computeCalmLevel(challengeXp);
  const activeChallengeObj = activeChallenge
    ? allChallenges.find((c) => c.id === activeChallenge.challengeId) || null
    : null;

  const launchDayStep = (step: ChallengeDayStep) => {
    audioEngine.unlockAudio();
    if (step.targetView === 'breathing-setup' && step.targetId) {
      setSelectedBreathingId(step.targetId);
    } else if (step.targetView === 'yoga-details' && step.targetId) {
      setSelectedYogaId(step.targetId);
    } else if (step.targetView === 'meditation-details' && step.targetId) {
      setSelectedMeditationId(step.targetId);
    }
    navigate(step.targetView, { tab: 'practice', id: step.targetId });
  };

  const handleRequestStart = (challengeId: string) => {
    if (
      activeChallenge &&
      activeChallenge.challengeId !== challengeId &&
      activeChallenge.completedDays.length > 0
    ) {
      setConfirmSwitchId(challengeId);
      return;
    }
    startChallenge(challengeId);
    navigate('challenge-detail', { tab: 'practice', id: challengeId });
  };

  const syncStepCount = (nextDur: 7 | 14 | 21) => {
    setCDuration(nextDur);
    setCSteps((prev) => {
      const next = prev.slice(0, nextDur);
      while (next.length < nextDur) {
        const idx = next.length;
        next.push({
          title: '',
          studio: STUDIO_OPTIONS[idx % STUDIO_OPTIONS.length],
          durationMinutes: 4,
        });
      }
      return next;
    });
  };

  // --- Screen: Create Custom Challenge ---
  if (view === 'challenge-create') {
    const handleCreateSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      setCError(null);
      const built = buildCustomChallenge({
        title: cTitle,
        tagline: cTagline,
        category: cCategory,
        durationDays: cDuration,
        steps: cSteps,
      });
      if (!built.ok) {
        setCError(built.error);
        return;
      }
      createCustomChallenge(built.challenge, cStartNow);
      setCTitle('');
      setCTagline('');
      navigate('challenge-detail', { tab: 'practice', id: built.challenge.id });
    };

    return (
      <div className="max-w-2xl space-y-5">
        <SectionHeading
          title="Create Your Challenge"
          subtitle="Build a personal 7-, 14-, or 21-day rhythm tailored to your life. Leave any day title blank for a gentle auto-fill."
          onBack={() => navigate('challenges-hub', { tab: 'practice' })}
        />

        <form onSubmit={handleCreateSubmit} className="space-y-5">
          <SurfaceCard className="space-y-4">
            <InputField
              label="Challenge title"
              value={cTitle}
              onChange={(e) => setCTitle(e.target.value)}
              placeholder="e.g. 7-Day Calm Mornings"
              maxLength={60}
              required
            />
            <InputField
              label="Short tagline (optional)"
              value={cTagline}
              onChange={(e) => setCTagline(e.target.value)}
              placeholder="One line describing your intention"
              maxLength={90}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--pc-charcoal)] mb-1.5">
                  Duration
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([7, 14, 21] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => syncStepCount(d)}
                      className={`min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                        cDuration === d
                          ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                          : 'bg-[var(--pc-surface)] text-[var(--pc-charcoal)] border-[var(--pc-border)] hover:bg-[var(--pc-hover)]'
                      }`}
                    >
                      {d} Days
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--pc-charcoal)] mb-1.5">
                  Focus
                </label>
                <select
                  value={cCategory}
                  onChange={(e) => setCCategory(e.target.value as ChallengeCategory)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--pc-border)] bg-[var(--pc-surface)] text-sm text-[var(--pc-charcoal)]"
                >
                  {CATEGORY_OPTIONS.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[var(--pc-charcoal)] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={cStartNow}
                onChange={(e) => setCStartNow(e.target.checked)}
                className="w-4 h-4 accent-[var(--pc-action)]"
              />
              Start this challenge immediately as my active focus
            </label>
          </SurfaceCard>

          <SurfaceCard className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--pc-charcoal)]">
                Daily Steps ({cDuration} days)
              </h3>
              <p className="text-xs text-[var(--pc-muted)] mt-0.5">
                Pick the studio for each day. Days unlock one at a time so progress stays calm and steady.
              </p>
            </div>
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {cSteps.map((step, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-xl bg-[var(--pc-mist)]/60 border border-[var(--pc-border)]/70 items-center"
                >
                  <div className="sm:col-span-2 text-xs font-semibold text-[var(--pc-accent)]">
                    Day {idx + 1}
                  </div>
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      value={step.title}
                      onChange={(e) =>
                        setCSteps((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, title: e.target.value } : s))
                        )
                      }
                      placeholder={`Auto: ${step.studio} pause`}
                      maxLength={60}
                      aria-label={`Day ${idx + 1} title`}
                      className="w-full min-h-[36px] px-2.5 rounded-lg border border-[var(--pc-border)] bg-[var(--pc-surface)] text-xs text-[var(--pc-charcoal)]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={step.studio}
                      aria-label={`Day ${idx + 1} studio`}
                      onChange={(e) => {
                        const nextStudio = e.target.value as ChallengeStepStudio;
                        setCSteps((prev) =>
                          prev.map((s, i) =>
                            i === idx
                              ? {
                                  ...s,
                                  studio: nextStudio,
                                  durationMinutes: STUDIO_TARGET_MAP[nextStudio].defaultMinutes,
                                }
                              : s
                          )
                        );
                      }}
                      className="w-full min-h-[36px] px-2 rounded-lg border border-[var(--pc-border)] bg-[var(--pc-surface)] text-xs text-[var(--pc-charcoal)]"
                    >
                      {STUDIO_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={step.durationMinutes}
                      aria-label={`Day ${idx + 1} minutes`}
                      onChange={(e) =>
                        setCSteps((prev) =>
                          prev.map((s, i) =>
                            i === idx
                              ? {
                                  ...s,
                                  durationMinutes: Math.max(1, Math.min(60, Number(e.target.value) || 4)),
                                }
                              : s
                          )
                        )
                      }
                      className="w-full min-h-[36px] px-2 rounded-lg border border-[var(--pc-border)] bg-[var(--pc-surface)] text-xs text-[var(--pc-charcoal)]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>

          {cError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {cError}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <PrimaryButton type="submit">Save Challenge</PrimaryButton>
            <CalmButton type="button" onClick={() => navigate('challenges-hub', { tab: 'practice' })}>
              Cancel
            </CalmButton>
          </div>
        </form>
      </div>
    );
  }

  // --- Screen: Suggest a Challenge ---
  if (view === 'challenge-suggest') {
    const handleSuggestSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setSError(null);
      setSSuccess(null);
      const check = validateChallengeSuggestion({
        title: sTitle,
        durationDays: sDuration,
        category: sCategory,
        why: sWhy,
        sampleDay: sSampleDay,
      });
      if (!check.ok) {
        setSError(check.error);
        return;
      }

      setSBusy(true);
      try {
        const res = await fetch('/api/challenges/suggestions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-actor': profile.name || 'Sanctuary Member',
          },
          body: JSON.stringify({
            ...check.data,
            submittedBy: profile.name || 'Sanctuary Member',
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setSError(data.error || 'Could not submit suggestion right now.');
          return;
        }
        setSSuccess(
          `Thank you! "${check.data.title}" was sent to the Udo team for review.`
        );
        setSTitle('');
        setSWhy('');
        setSSampleDay('');
        showToast('Challenge suggestion submitted!', 'success');
      } catch {
        setSError('Network error while sending your suggestion. Please try again.');
      } finally {
        setSBusy(false);
      }
    };

    return (
      <div className="max-w-2xl space-y-5">
        <SectionHeading
          title="Suggest a Challenge"
          subtitle="Have an idea that would help newcomers or the community? Share it — admins review every suggestion."
          onBack={() => navigate('challenges-hub', { tab: 'practice' })}
        />

        <form onSubmit={handleSuggestSubmit}>
          <SurfaceCard className="space-y-4">
            <InputField
              label="Challenge idea title"
              value={sTitle}
              onChange={(e) => setSTitle(e.target.value)}
              placeholder="e.g. 7-Day Digital Sunset"
              maxLength={80}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--pc-charcoal)] mb-1.5">
                  Suggested length
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([7, 14, 21] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setSDuration(d)}
                      className={`min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer ${
                        sDuration === d
                          ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                          : 'bg-[var(--pc-surface)] text-[var(--pc-charcoal)] border-[var(--pc-border)]'
                      }`}
                    >
                      {d} Days
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--pc-charcoal)] mb-1.5">
                  Category
                </label>
                <select
                  value={sCategory}
                  onChange={(e) => setSCategory(e.target.value as ChallengeCategory)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--pc-border)] bg-[var(--pc-surface)] text-sm text-[var(--pc-charcoal)]"
                >
                  {CATEGORY_OPTIONS.filter((c) => c !== 'Custom').map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--pc-charcoal)] mb-1.5">
                Why would this help people?
              </label>
              <textarea
                value={sWhy}
                onChange={(e) => setSWhy(e.target.value)}
                rows={3}
                maxLength={400}
                placeholder="Describe who this helps and what shift you hope they feel by the final day..."
                className="w-full p-3 rounded-xl border border-[var(--pc-border)] bg-[var(--pc-surface)] text-sm text-[var(--pc-charcoal)]"
                required
              />
            </div>

            <InputField
              label="Sample Day 1 step (optional)"
              value={sSampleDay}
              onChange={(e) => setSSampleDay(e.target.value)}
              placeholder="e.g. Put phone across the room & breathe 4-7-8 for 4 minutes"
              maxLength={200}
            />

            {sError && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {sError}
              </div>
            )}
            {sSuccess && (
              <div
                role="status"
                className="p-3 rounded-xl bg-[var(--pc-mist)] border border-[var(--pc-accent)]/40 text-xs text-[var(--pc-charcoal)]"
              >
                {sSuccess}
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-1">
              <PrimaryButton type="submit" disabled={sBusy}>
                {sBusy ? 'Submitting…' : 'Submit Suggestion'}
              </PrimaryButton>
              <CalmButton type="button" onClick={() => navigate('challenges-hub', { tab: 'practice' })}>
                Back to Challenges
              </CalmButton>
            </div>
          </SurfaceCard>
        </form>
      </div>
    );
  }

  // --- Screen: Challenge Detail (Stepping-stone 1-day-at-a-time path) ---
  if (view === 'challenge-detail') {
    const challenge: GuidedChallenge =
      allChallenges.find((c) => c.id === selectedChallengeId) || CURATED_CHALLENGES[0];
    const isActive = activeChallenge?.challengeId === challenge.id;
    const isCompletedBefore = completedChallenges.some((rec) => rec.challengeId === challenge.id);
    const activeForThis = isActive ? activeChallenge : null;
    const nextInfo = getNextUnlockedDayNumber(challenge, activeForThis, todayIso);
    const progressPct = Math.round((nextInfo.completedCount / challenge.durationDays) * 100);
    const totalXp = challenge.durationDays * challenge.xpPerDay + challenge.completionBonusXp;

    return (
      <div className="max-w-3xl space-y-5">
        <SectionHeading
          title={challenge.title}
          subtitle={challenge.tagline}
          onBack={() => navigate('challenges-hub', { tab: 'practice' })}
        />

        <SurfaceCard className="bg-[var(--pc-mist)]/80 space-y-4">
          <p className="text-sm text-[var(--pc-charcoal)] leading-relaxed">{challenge.description}</p>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)]/70 p-2.5">
              <div className="text-xs text-[var(--pc-muted)]">Length</div>
              <div className="text-sm font-semibold text-[var(--pc-charcoal)]">
                {challenge.durationDays} days
              </div>
            </div>
            <div className="rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)]/70 p-2.5">
              <div className="text-[11px] text-[var(--pc-muted)]">Badge</div>
              <div className="text-xs font-semibold text-[var(--pc-charcoal)] leading-tight mt-0.5">
                {challenge.badgeName}
              </div>
            </div>
            <div className="rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)]/70 p-2.5">
              <div className="text-xs text-[var(--pc-muted)]">Total Reward</div>
              <div className="text-sm font-semibold text-[var(--pc-accent)]">+{totalXp} XP</div>
            </div>
          </div>

          {isActive && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--pc-muted)]">
                <span>
                  {nextInfo.completedCount} of {challenge.durationDays} days completed
                  {activeChallenge?.isPaused ? ' · Paused' : ''}
                </span>
                <span className="font-semibold text-[var(--pc-charcoal)]">{progressPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--pc-surface)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--pc-action)] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5 pt-1">
            {!isActive ? (
              <PrimaryButton onClick={() => handleRequestStart(challenge.id)}>
                <ZenPlayIcon filled className="w-4 h-4" />
                {isCompletedBefore ? 'Restart Challenge' : 'Start Challenge'}
              </PrimaryButton>
            ) : activeChallenge?.isPaused ? (
              <PrimaryButton onClick={resumeActiveChallenge}>Resume Challenge</PrimaryButton>
            ) : (
              <>
                {nextInfo.day && nextInfo.status === 'unlocked' && (
                  <PrimaryButton onClick={() => launchDayStep(nextInfo.day!)}>
                    <ZenPlayIcon filled className="w-4 h-4" />
                    Start Day {nextInfo.day.dayNumber}
                  </PrimaryButton>
                )}
                <CalmButton onClick={pauseActiveChallenge}>Pause Gently</CalmButton>
              </>
            )}
            {challenge.isCustom && (
              <button
                type="button"
                onClick={() => setConfirmDeleteId(challenge.id)}
                className="min-h-[42px] px-3 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
              >
                Delete Custom
              </button>
            )}
          </div>
        </SurfaceCard>

        {isCompletedBefore && !isActive && (
          <SurfaceCard className="border-[var(--pc-accent)]/40 bg-[var(--pc-mist)]/60 flex items-center gap-3">
            <ZenSproutIcon className="w-6 h-6 text-[var(--pc-accent)] shrink-0" />
            <div className="text-xs text-[var(--pc-charcoal)]">
              <strong>Badge earned:</strong> {challenge.badgeName}. You already finished this journey!
            </div>
          </SurfaceCard>
        )}

        {/* Stepping-stone Path */}
        <div className="space-y-2.5" data-testid="challenge-day-list">
          {challenge.days.map((step) => {
            const status = getChallengeDayStatus(step.dayNumber, activeForThis, todayIso);
            const isUnlocked = status === 'unlocked';
            const isDone = status === 'completed';
            const isTomorrow = status === 'locked-until-tomorrow';

            return (
              <SurfaceCard
                key={step.dayNumber}
                padding="sm"
                className={`space-y-2.5 ${
                  isUnlocked && isActive
                    ? 'border-[var(--pc-action)] ring-1 ring-[var(--pc-action)]/25'
                    : isDone
                    ? 'bg-[var(--pc-mist)]/45'
                    : 'opacity-80'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        isDone
                          ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)]'
                          : isUnlocked && isActive
                          ? 'bg-[var(--pc-mist)] text-[var(--pc-action)] border border-[var(--pc-action)]'
                          : 'bg-[var(--pc-hover)] text-[var(--pc-muted)]'
                      }`}
                    >
                      {isDone ? <ZenCheckIcon className="w-4 h-4" /> : step.dayNumber}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[var(--pc-accent)]">
                        Day {step.dayNumber} · {step.studio} · {step.durationMinutes} min
                      </div>
                      <div className="text-sm font-semibold text-[var(--pc-charcoal)]">
                        {step.title}
                      </div>
                      <div className="text-xs text-[var(--pc-muted)]">{step.subtitle}</div>
                      {step.tip && (isUnlocked || isDone) && (
                        <p className="text-[11px] text-[var(--pc-muted)] italic mt-1">{step.tip}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {isDone && (
                      <span className="text-xs font-semibold text-[var(--pc-accent)]">
                        Done (+{challenge.xpPerDay} XP)
                      </span>
                    )}
                    {isTomorrow && isActive && (
                      <span className="text-xs text-[var(--pc-muted)]">Unlocks tomorrow</span>
                    )}
                    {!isActive && !isDone && (
                      <span className="text-[11px] text-[var(--pc-muted)]">
                        {step.dayNumber === 1 ? 'Day 1 preview' : '1 day at a time'}
                      </span>
                    )}
                    {isActive && isUnlocked && !activeChallenge?.isPaused && (
                      <>
                        <SecondaryButton onClick={() => launchDayStep(step)}>
                          Launch
                        </SecondaryButton>
                        <PrimaryButton
                          data-testid={`complete-day-${step.dayNumber}`}
                          onClick={() => completeChallengeDayAction(challenge.id, step.dayNumber)}
                        >
                          Complete Day {step.dayNumber}
                        </PrimaryButton>
                      </>
                    )}
                  </div>
                </div>
              </SurfaceCard>
            );
          })}
        </div>

        <ConfirmDialog
          open={Boolean(confirmSwitchId)}
          title="Switch active challenge?"
          description="You focus on one challenge at a time. Switching now will replace your current in-progress challenge with a fresh Day 1."
          confirmLabel="Switch Challenge"
          onConfirm={() => {
            if (confirmSwitchId) {
              startChallenge(confirmSwitchId);
              setSelectedChallengeId(confirmSwitchId);
            }
            setConfirmSwitchId(null);
          }}
          onCancel={() => setConfirmSwitchId(null)}
        />

        <ConfirmDialog
          open={Boolean(confirmDeleteId)}
          title="Delete custom challenge?"
          description="This removes your personal challenge from this device. Earned badges and Calm XP stay safe."
          confirmLabel="Delete"
          onConfirm={() => {
            if (confirmDeleteId) {
              deleteCustomChallenge(confirmDeleteId);
              navigate('challenges-hub', { tab: 'practice' });
            }
            setConfirmDeleteId(null);
          }}
          onCancel={() => setConfirmDeleteId(null)}
        />
      </div>
    );
  }

  // --- Screen: Challenges Hub (Main browser) ---
  const filteredChallenges = allChallenges.filter((c) => {
    if (hubFilter === 'curated') return !c.isCustom;
    if (hubFilter === 'custom') return Boolean(c.isCustom);
    if (hubFilter === 'completed') return completedChallenges.some((r) => r.challengeId === c.id);
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <SectionHeading
          title="Guided Challenges"
          subtitle="Clear, day-by-day journeys to jump-start your calm — one steady step a day."
        />
        <div className="flex flex-wrap gap-2 shrink-0">
          <PrimaryButton
            onClick={() => navigate('challenge-create', { tab: 'practice' })}
            data-testid="open-create-challenge"
          >
            <ZenPlusIcon className="w-4 h-4" />
            Create Challenge
          </PrimaryButton>
          <SecondaryButton
            onClick={() => navigate('challenge-suggest', { tab: 'practice' })}
            data-testid="open-suggest-challenge"
          >
            Suggest Idea
          </SecondaryButton>
        </div>
      </div>

      {/* Hybrid Rewards Bar: Calm Level + XP + Earned Badges */}
      <SurfaceCard className="bg-[var(--pc-mist)]/75 space-y-3" data-testid="calm-level-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-[var(--pc-action)] text-[var(--pc-action-fg)] flex items-center justify-center text-sm font-bold shrink-0">
              {levelInfo.level}
            </span>
            <div>
              <div className="text-sm font-semibold text-[var(--pc-charcoal)]">
                Level {levelInfo.level} · {levelInfo.title}
              </div>
              <div className="text-xs text-[var(--pc-muted)]">
                {levelInfo.totalXp} Calm XP
                {levelInfo.nextLevelXp !== null ? ` · ${levelInfo.nextLevelXp - levelInfo.totalXp} XP to next level` : ' · Max sanctuary level'}
                {' · '}
                {completedChallenges.length} badge{completedChallenges.length === 1 ? '' : 's'} earned
              </div>
            </div>
          </div>
          {activeChallengeObj && (
            <SecondaryButton
              onClick={() => navigate('challenge-detail', { tab: 'practice', id: activeChallengeObj.id })}
            >
              Open Active Quest
            </SecondaryButton>
          )}
        </div>
        <div className="h-2 rounded-full bg-[var(--pc-surface)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--pc-action)] transition-all duration-300"
            style={{ width: `${levelInfo.progressPct}%` }}
          />
        </div>
      </SurfaceCard>

      {/* Filter Tabs */}
      <div className="grid grid-cols-4 gap-1.5 max-w-md p-1 rounded-xl bg-[var(--pc-mist)] border border-[var(--pc-border)]">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'curated', label: 'Curated' },
            { id: 'custom', label: 'Mine' },
            { id: 'completed', label: 'Earned' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setHubFilter(tab.id)}
            className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              hubFilter === tab.id
                ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)]'
                : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Challenge Cards */}
      {filteredChallenges.length === 0 ? (
        <SurfaceCard className="text-center space-y-2 py-8">
          <ZenTargetIcon className="w-7 h-7 text-[var(--pc-muted)] mx-auto" />
          <div className="text-sm font-semibold text-[var(--pc-charcoal)]">
            {hubFilter === 'custom'
              ? 'No custom challenges yet'
              : 'No completed challenge badges yet'}
          </div>
          <p className="text-xs text-[var(--pc-muted)] max-w-sm mx-auto">
            {hubFilter === 'custom'
              ? 'Build a personal 7-, 14-, or 21-day plan around your schedule.'
              : 'Start 7-Day Change Your Life and finish one calm day at a time to earn your first badge.'}
          </p>
        </SurfaceCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredChallenges.map((ch) => {
            const isActive = activeChallenge?.challengeId === ch.id;
            const doneCount = isActive ? activeChallenge!.completedDays.length : 0;
            const earned = completedChallenges.some((r) => r.challengeId === ch.id);
            const totalXp = ch.durationDays * ch.xpPerDay + ch.completionBonusXp;

            return (
              <SurfaceCard
                key={ch.id}
                className={`flex flex-col justify-between gap-4 ${
                  ch.featured ? 'border-[var(--pc-accent)]/50 bg-[var(--pc-mist)]/45' : ''
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--pc-accent)]">
                    <span>
                      {ch.featured ? 'Recommended Starter · ' : ch.isCustom ? 'Custom · ' : ''}
                      {ch.category} · {ch.durationDays} Days
                    </span>
                    {earned && <span className="text-[var(--pc-action)]">Badge earned</span>}
                    {isActive && !earned && (
                      <span className="text-[var(--pc-action)]">
                        {doneCount}/{ch.durationDays} done
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[var(--pc-charcoal)] leading-snug">
                    {ch.title}
                  </h3>
                  <p className="text-xs text-[var(--pc-muted)] leading-relaxed">{ch.tagline}</p>
                  <div className="text-[11px] text-[var(--pc-muted)] pt-0.5">
                    Badge: <strong className="text-[var(--pc-charcoal)]">{ch.badgeName}</strong> · +{totalXp} Calm XP
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--pc-border)]/70">
                  <button
                    type="button"
                    onClick={() => navigate('challenge-detail', { tab: 'practice', id: ch.id })}
                    className="min-h-[40px] inline-flex items-center gap-1 text-xs font-semibold text-[var(--pc-action)] hover:underline cursor-pointer"
                  >
                    {isActive ? 'Continue Journey' : 'View Day Path'}
                    <ZenChevronRightIcon className="w-4 h-4" />
                  </button>
                  {!isActive && (
                    <SecondaryButton onClick={() => handleRequestStart(ch.id)}>
                      {earned ? 'Restart' : 'Start'}
                    </SecondaryButton>
                  )}
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmSwitchId)}
        title="Switch active challenge?"
        description="You focus on one challenge at a time. Switching now will replace your current in-progress challenge with a fresh Day 1."
        confirmLabel="Switch Challenge"
        onConfirm={() => {
          if (confirmSwitchId) {
            startChallenge(confirmSwitchId);
            navigate('challenge-detail', { tab: 'practice', id: confirmSwitchId });
          }
          setConfirmSwitchId(null);
        }}
        onCancel={() => setConfirmSwitchId(null)}
      />
    </div>
  );
};
