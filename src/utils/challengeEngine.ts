import {
  ActiveChallengeState,
  ChallengeCategory,
  ChallengeDayStep,
  ChallengeStepStudio,
  CompletedChallengeRecord,
  GuidedChallenge,
  StudioView,
} from '../types/wellness';

export type ChallengeDayUnlockStatus = 'completed' | 'unlocked' | 'locked-until-tomorrow' | 'locked';

export interface CalmLevelInfo {
  level: number;
  title: string;
  totalXp: number;
  levelFloorXp: number;
  nextLevelXp: number | null;
  progressPct: number;
}

export const CALM_LEVEL_TIERS: Array<{ level: number; minXp: number; title: string }> = [
  { level: 1, minXp: 0, title: 'Seedling' },
  { level: 2, minXp: 100, title: 'Settler' },
  { level: 3, minXp: 250, title: 'Steady' },
  { level: 4, minXp: 450, title: 'Rooted' },
  { level: 5, minXp: 700, title: 'Luminous' },
  { level: 6, minXp: 1000, title: 'Sanctuary Guide' },
];

export const STUDIO_TARGET_MAP: Record<
  ChallengeStepStudio,
  { targetView: StudioView; defaultId?: string; defaultSubtitle: string; defaultMinutes: number }
> = {
  Breathing: {
    targetView: 'breathing-setup',
    defaultId: 'box-breathing',
    defaultSubtitle: 'Guided box breathing rhythm',
    defaultMinutes: 4,
  },
  Yoga: {
    targetView: 'yoga-details',
    defaultId: 'hatha-foundations',
    defaultSubtitle: 'Gentle mindful movement',
    defaultMinutes: 8,
  },
  Meditation: {
    targetView: 'meditation-details',
    defaultId: 'mindful-clarity',
    defaultSubtitle: 'Guided stillness practice',
    defaultMinutes: 6,
  },
  Sound: {
    targetView: 'sound-home',
    defaultSubtitle: 'Restorative 8D ambient soundscape',
    defaultMinutes: 10,
  },
  Sleep: {
    targetView: 'sleep-home',
    defaultSubtitle: 'Evening wind-down audio ritual',
    defaultMinutes: 15,
  },
  Journal: {
    targetView: 'journal-new',
    defaultSubtitle: 'Quiet written reflection',
    defaultMinutes: 4,
  },
  Habit: {
    targetView: 'habit-dashboard',
    defaultSubtitle: 'Discreet habit intention check-in',
    defaultMinutes: 3,
  },
  Affirmation: {
    targetView: 'affirmation-builder',
    defaultSubtitle: 'Craft a grounded daily affirmation',
    defaultMinutes: 2,
  },
  Goals: {
    targetView: 'goals-home',
    defaultSubtitle: 'One small step on a personal goal',
    defaultMinutes: 4,
  },
  Mood: {
    targetView: 'mood-checkin',
    defaultSubtitle: 'Notice how your body feels right now',
    defaultMinutes: 1,
  },
};

export function getTodayLocalIso(now = new Date()): string {
  const offsetMs = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

export function computeCalmLevel(rawXp: number): CalmLevelInfo {
  const totalXp = Math.max(0, Math.round(Number.isFinite(rawXp) ? rawXp : 0));
  let current = CALM_LEVEL_TIERS[0];
  let next: { level: number; minXp: number; title: string } | null = null;

  for (let i = 0; i < CALM_LEVEL_TIERS.length; i += 1) {
    if (totalXp >= CALM_LEVEL_TIERS[i].minXp) {
      current = CALM_LEVEL_TIERS[i];
      next = CALM_LEVEL_TIERS[i + 1] || null;
    }
  }

  const progressPct = next
    ? Math.max(
        0,
        Math.min(100, Math.round(((totalXp - current.minXp) / (next.minXp - current.minXp)) * 100))
      )
    : 100;

  return {
    level: current.level,
    title: current.title,
    totalXp,
    levelFloorXp: current.minXp,
    nextLevelXp: next ? next.minXp : null,
    progressPct,
  };
}

/**
 * Enforces strict 1-day-at-a-time pacing (with catch-up allowed if a calendar day is missed):
 * - Already completed days -> 'completed'
 * - Next sequential day:
 *     - 'unlocked' if no days done yet OR last completed calendar day is before todayLocalIso
 *     - 'locked-until-tomorrow' if the user already completed a day today
 * - All later days -> 'locked'
 */
export function getChallengeDayStatus(
  dayNumber: number,
  activeState: ActiveChallengeState | null | undefined,
  todayLocalIso: string
): ChallengeDayUnlockStatus {
  if (!activeState) {
    return dayNumber === 1 ? 'unlocked' : 'locked';
  }
  const doneSet = new Set(activeState.completedDays || []);
  if (doneSet.has(dayNumber)) return 'completed';

  const maxCompleted = doneSet.size > 0 ? Math.max(...doneSet) : 0;
  const nextDay = maxCompleted + 1;

  if (dayNumber !== nextDay) {
    return 'locked';
  }
  if (!activeState.lastCompletedDateIso) {
    return 'unlocked';
  }
  return activeState.lastCompletedDateIso < todayLocalIso ? 'unlocked' : 'locked-until-tomorrow';
}

export function getNextUnlockedDayNumber(
  challenge: GuidedChallenge,
  activeState: ActiveChallengeState | null | undefined,
  todayLocalIso: string
): { day: ChallengeDayStep | null; status: ChallengeDayUnlockStatus; completedCount: number } {
  const completedCount = activeState
    ? new Set(activeState.completedDays.filter((d) => d >= 1 && d <= challenge.durationDays)).size
    : 0;
  if (completedCount >= challenge.durationDays) {
    return { day: null, status: 'completed', completedCount };
  }
  const nextDayNum = completedCount + 1;
  const day = challenge.days.find((d) => d.dayNumber === nextDayNum) || challenge.days[0] || null;
  const status = day ? getChallengeDayStatus(day.dayNumber, activeState, todayLocalIso) : 'locked';
  return { day, status, completedCount };
}

export function completeChallengeDay(
  challenge: GuidedChallenge,
  activeState: ActiveChallengeState | null,
  dayNumber: number,
  todayLocalIso: string,
  nowIso = new Date().toISOString()
): {
  ok: boolean;
  error?: string;
  nextActive: ActiveChallengeState | null;
  xpEarned: number;
  isChallengeComplete: boolean;
  completedRecord?: CompletedChallengeRecord;
} {
  if (!activeState || activeState.challengeId !== challenge.id) {
    return {
      ok: false,
      error: 'Start this challenge first before completing a day.',
      nextActive: activeState,
      xpEarned: 0,
      isChallengeComplete: false,
    };
  }

  const status = getChallengeDayStatus(dayNumber, activeState, todayLocalIso);
  if (status === 'completed') {
    return {
      ok: false,
      error: `Day ${dayNumber} is already completed.`,
      nextActive: activeState,
      xpEarned: 0,
      isChallengeComplete: false,
    };
  }
  if (status === 'locked-until-tomorrow') {
    return {
      ok: false,
      error: `Beautiful work today! Day ${dayNumber} unlocks tomorrow to keep a steady rhythm.`,
      nextActive: activeState,
      xpEarned: 0,
      isChallengeComplete: false,
    };
  }
  if (status === 'locked') {
    return {
      ok: false,
      error: 'Complete the earlier day first — one calm step at a time.',
      nextActive: activeState,
      xpEarned: 0,
      isChallengeComplete: false,
    };
  }

  const updatedDays = Array.from(new Set([...activeState.completedDays, dayNumber])).sort((a, b) => a - b);
  const isComplete = updatedDays.length >= challenge.durationDays;
  const xpEarned = challenge.xpPerDay + (isComplete ? challenge.completionBonusXp : 0);

  if (isComplete) {
    const totalXpEarned = challenge.durationDays * challenge.xpPerDay + challenge.completionBonusXp;
    return {
      ok: true,
      nextActive: null,
      xpEarned,
      isChallengeComplete: true,
      completedRecord: {
        challengeId: challenge.id,
        title: challenge.title,
        badgeName: challenge.badgeName,
        durationDays: challenge.durationDays,
        completedAtIso: nowIso,
        totalXpEarned,
      },
    };
  }

  return {
    ok: true,
    nextActive: {
      ...activeState,
      completedDays: updatedDays,
      lastCompletedDateIso: todayLocalIso,
      isPaused: false,
    },
    xpEarned,
    isChallengeComplete: false,
  };
}

export interface CustomChallengeInput {
  title: string;
  tagline?: string;
  category: ChallengeCategory;
  durationDays: 7 | 14 | 21;
  steps?: Array<{
    title: string;
    studio: ChallengeStepStudio;
    durationMinutes: number;
  }>;
}

const DEFAULT_CUSTOM_ROTATION: ChallengeStepStudio[] = [
  'Breathing',
  'Mood',
  'Journal',
  'Yoga',
  'Sound',
  'Meditation',
  'Affirmation',
];

export function buildCustomChallenge(
  input: CustomChallengeInput,
  nowIso = new Date().toISOString()
): { ok: true; challenge: GuidedChallenge } | { ok: false; error: string } {
  const cleanTitle = (input.title || '').trim().slice(0, 60);
  if (cleanTitle.length < 3) {
    return { ok: false, error: 'Give your challenge a title (at least 3 characters).' };
  }
  const durationDays: 7 | 14 | 21 =
    input.durationDays === 14 || input.durationDays === 21 ? input.durationDays : 7;

  const days: ChallengeDayStep[] = [];
  for (let i = 0; i < durationDays; i += 1) {
    const rawStep = input.steps?.[i];
    const studio: ChallengeStepStudio =
      rawStep && rawStep.studio in STUDIO_TARGET_MAP
        ? rawStep.studio
        : DEFAULT_CUSTOM_ROTATION[i % DEFAULT_CUSTOM_ROTATION.length];
    const meta = STUDIO_TARGET_MAP[studio];
    const cleanStepTitle = rawStep?.title?.trim().slice(0, 60) || `Day ${i + 1}: ${studio} Pause`;
    const mins = Number.isFinite(rawStep?.durationMinutes)
      ? Math.max(1, Math.min(60, Math.round(Number(rawStep?.durationMinutes))))
      : meta.defaultMinutes;
    days.push({
      dayNumber: i + 1,
      title: cleanStepTitle,
      subtitle: meta.defaultSubtitle,
      durationMinutes: mins,
      studio,
      targetView: meta.targetView,
      targetId: meta.defaultId,
    });
  }

  const slug = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const badgeName = `${cleanTitle.split(' ').slice(0, 2).join(' ')} Finisher`;
  return {
    ok: true,
    challenge: {
      id: slug,
      title: cleanTitle,
      tagline: (input.tagline || '').trim().slice(0, 90) || `Your personal ${durationDays}-day calm rhythm`,
      description: `A custom ${durationDays}-day journey created by you — one mindful day at a time.`,
      category: input.category || 'Custom',
      durationDays,
      difficulty: durationDays >= 14 ? 'Balanced' : 'Gentle',
      badgeName,
      xpPerDay: 25,
      completionBonusXp: durationDays === 21 ? 200 : durationDays === 14 ? 150 : 100,
      isCustom: true,
      createdAt: nowIso,
      days,
    },
  };
}

export function validateChallengeSuggestion(input: {
  title?: unknown;
  durationDays?: unknown;
  category?: unknown;
  why?: unknown;
  sampleDay?: unknown;
}):
  | {
      ok: true;
      data: {
        title: string;
        durationDays: 7 | 14 | 21;
        category: ChallengeCategory;
        why: string;
        sampleDay: string;
      };
    }
  | { ok: false; error: string } {
  const title = typeof input.title === 'string' ? input.title.trim().slice(0, 80) : '';
  const why = typeof input.why === 'string' ? input.why.trim().slice(0, 400) : '';
  const sampleDay = typeof input.sampleDay === 'string' ? input.sampleDay.trim().slice(0, 200) : '';
  const rawDur = Number(input.durationDays);
  const durationDays: 7 | 14 | 21 = rawDur === 14 ? 14 : rawDur === 21 ? 21 : 7;
  const allowedCategories: ChallengeCategory[] = ['Starter', 'Sleep', 'Calm', 'Focus', 'Habits', 'Custom'];
  const category =
    typeof input.category === 'string' && allowedCategories.includes(input.category as ChallengeCategory)
      ? (input.category as ChallengeCategory)
      : 'Calm';

  if (title.length < 4) {
    return { ok: false, error: 'Please share a challenge title (at least 4 characters).' };
  }
  if (why.length < 10) {
    return { ok: false, error: 'Tell us briefly who this challenge helps (at least 10 characters).' };
  }
  return {
    ok: true,
    data: { title, durationDays, category, why, sampleDay },
  };
}

export function buildChallengeReminderSnippet(
  challenge: GuidedChallenge | null,
  activeState: ActiveChallengeState | null,
  todayLocalIso: string
): { badge: string; title: string; body: string } | null {
  if (!challenge || !activeState || activeState.challengeId !== challenge.id || activeState.isPaused) {
    return null;
  }
  const info = getNextUnlockedDayNumber(challenge, activeState, todayLocalIso);
  if (!info.day || info.status !== 'unlocked') {
    return null;
  }
  return {
    badge: `Day ${info.day.dayNumber} of ${challenge.durationDays} · ${challenge.title}`,
    title: info.day.title,
    body: `${info.day.studio} · ${info.day.durationMinutes} min today to stay on track and earn +${challenge.xpPerDay} Calm XP.`,
  };
}
