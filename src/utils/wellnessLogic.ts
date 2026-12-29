import {
  AffirmationMode,
  AudioAlbum,
  BreathingPattern,
  BreathingPhaseName,
  CompletedSession,
  CurrencyCode,
  ElementTheme,
  EvaluatedMilestone,
  ExperienceLevel,
  GuidedVideoLesson,
  HabitPlan,
  JournalEntry,
  JournalNotebookId,
  MilestoneTierLevel,
  MindfulRhythmSummary,
  MoodId,
  PersonalGoal,
  RecentActivityItem,
  SanctuaryBackupEnvelope,
  SanctuaryMission,
  SanctuaryStageInfo,
  SavedAffirmation,
  SavedSoundMix,
  SoundLayerConfig,
  SpatialAudioMode,
  UnlockableFeatureSpec,
  VoiceNarratorId,
  WeeklyActivityDay,
  WeeklyActivitySummary,
  ZodiacSign,
} from '../types/wellness';

export interface BreathingPhaseState {
  phase: BreathingPhaseName;
  label: string;
  instruction: string;
  phaseDuration: number;
  phaseElapsed: number;
  phaseRemaining: number;
  progress01: number;
  cycleNumber: number;
}

export function getBreathingPhaseAtSecond(
  pattern: BreathingPattern,
  elapsedSeconds: number,
  noHoldAlternative = false
): BreathingPhaseState {
  const raw = pattern.timings;
  const timings = noHoldAlternative
    ? {
        inhale: raw.inhale,
        hold: 0,
        exhale: raw.exhale,
        holdAfter: 0,
      }
    : raw;

  const { inhale, hold, exhale, holdAfter } = timings;
  const cycleLength = Math.max(1, inhale + hold + exhale + holdAfter);
  const safeElapsed = Math.max(0, elapsedSeconds);
  const cycleNumber = Math.floor(safeElapsed / cycleLength) + 1;
  const pos = safeElapsed % cycleLength;

  if (pos < inhale) {
    return {
      phase: 'inhale',
      label: 'Inhale',
      instruction: 'Breathe in gently through your nose',
      phaseDuration: inhale,
      phaseElapsed: pos,
      phaseRemaining: Math.max(1, Math.ceil(inhale - pos)),
      progress01: inhale > 0 ? pos / inhale : 1,
      cycleNumber,
    };
  }

  if (pos < inhale + hold) {
    const p = pos - inhale;
    return {
      phase: 'hold',
      label: 'Hold',
      instruction: 'Rest softly with lungs comfortably full',
      phaseDuration: hold,
      phaseElapsed: p,
      phaseRemaining: Math.max(1, Math.ceil(hold - p)),
      progress01: hold > 0 ? p / hold : 1,
      cycleNumber,
    };
  }

  if (pos < inhale + hold + exhale) {
    const p = pos - inhale - hold;
    return {
      phase: 'exhale',
      label: 'Exhale',
      instruction: 'Release slowly and soften your shoulders',
      phaseDuration: exhale,
      phaseElapsed: p,
      phaseRemaining: Math.max(1, Math.ceil(exhale - p)),
      progress01: exhale > 0 ? p / exhale : 1,
      cycleNumber,
    };
  }

  const p = pos - inhale - hold - exhale;
  return {
    phase: 'holdAfter',
    label: 'Rest',
    instruction: 'Pause quietly before the next breath',
    phaseDuration: holdAfter,
    phaseElapsed: p,
    phaseRemaining: Math.max(1, Math.ceil(holdAfter - p)),
    progress01: holdAfter > 0 ? p / holdAfter : 1,
    cycleNumber,
  };
}

export interface BreathingEncouragementStep {
  windowLabel: string;
  title: string;
  description: string;
}

export interface BreathingEncouragementPlan {
  headline: string;
  praise: string;
  closingNote: string;
  milestoneBadge: string;
  spokenClosingCue: string;
  nextSuggestion: {
    id: string;
    title: string;
    reason: string;
    durationMinutes: number;
  };
  steps: BreathingEncouragementStep[];
}

export function buildBreathingEncouragementPlan(params: {
  pattern: BreathingPattern;
  allPatterns: BreathingPattern[];
  durationMinutes: number;
  completedCycles: number;
  totalBreathingSessions: number;
  userName?: string;
  finishedEarly?: boolean;
}): BreathingEncouragementPlan {
  const {
    pattern,
    allPatterns,
    durationMinutes,
    completedCycles,
    totalBreathingSessions,
    userName,
    finishedEarly = false,
  } = params;

  const trimmedName = (userName || '').trim();
  const hasPersonalName = trimmedName.length > 0 && trimmedName.toLowerCase() !== 'friend';
  const firstName = hasPersonalName ? trimmedName.split(/\s+/)[0] : '';

  const safeMinutes = Math.max(1, Math.round(durationMinutes));
  const safeCycles = Math.max(1, Math.floor(completedCycles));
  const sessionCount = Math.max(1, Math.floor(totalBreathingSessions));

  const headline = hasPersonalName ? `Well done, ${firstName}!` : 'Well done!';

  const milestoneBadge =
    sessionCount === 1
      ? 'First Breath Ritual'
      : sessionCount < 5
      ? `Building Rhythm · Session ${sessionCount}`
      : sessionCount < 15
      ? `Steady Sanctuary · Session ${sessionCount}`
      : `Grounded Practice · Session ${sessionCount}`;

  const cyclePhrase = `${safeCycles} ${safeCycles === 1 ? 'cycle' : 'cycles'}`;
  const minutePhrase = `${safeMinutes} ${safeMinutes === 1 ? 'minute' : 'minutes'}`;

  const praise = finishedEarly
    ? `Even a brief pause matters. You honored yourself with ${minutePhrase} of ${pattern.title} (${cyclePhrase}). Every single breath you choose slowly builds calm.`
    : `You stayed present for the full ${minutePhrase} of ${pattern.title}, completing ${cyclePhrase} with care. That kind of quiet consistency is worth celebrating.`;

  const categoryCopy: Record<
    BreathingPattern['category'],
    { closing: string; laterTitle: string; laterDesc: string; nowDesc: string }
  > = {
    Calm: {
      closing: 'You do not have to carry the whole day in your shoulders. This softer pace is always one breath away.',
      laterTitle: 'Take 3 grounding breaths',
      laterDesc: 'Before your next message or task switch, exhale slowly once to reset your nervous system.',
      nowDesc: 'Unclench your jaw, drop your shoulders away from your ears, and take one natural unforced breath.',
    },
    Focus: {
      closing: 'Your attention is clearer when you move steadily instead of rushing. Trust this calm momentum.',
      laterTitle: 'Start one focused block',
      laterDesc: 'Choose one priority for the next 20 minutes and pause for two slow breaths before checking your phone.',
      nowDesc: 'Rest your eyes softly on one still point in the room and notice your mind feeling steadier.',
    },
    Sleep: {
      closing: 'Let yourself ease down without forcing sleep. Rest begins the moment your breathing softens.',
      laterTitle: 'Protect your wind-down cue',
      laterDesc: 'Dim one light tonight and repeat 4 gentle cycles right after getting into bed.',
      nowDesc: 'Keep your gaze soft, loosen your hands, and sip a little water if you need it before resting.',
    },
    Energy: {
      closing: 'Steady energy comes from balance, not pressure. Carry this clear rhythm into what comes next.',
      laterTitle: 'Midday posture & breath check',
      laterDesc: 'When afternoon energy dips, stand up tall for 60 seconds and take 5 balanced nasal breaths.',
      nowDesc: 'Roll your shoulders back once, lift your sternum gently, and notice the warmth and clarity in your chest.',
    },
    'Craving Relief': {
      closing: 'Riding out a wave proves your strength is greater than any urge. Be proud of pausing first.',
      laterTitle: 'Use the 60-second pause',
      laterDesc: 'If an urge returns later today, tell yourself you will take 3 slow exhales before deciding anything.',
      nowDesc: 'Place one hand on your chest or belly and acknowledge that you chose care over impulse right now.',
    },
  };

  const copy = categoryCopy[pattern.category];

  const fallbackNext = allPatterns.find((p) => p.id !== pattern.id) || pattern;
  const recommendedByCategory: Record<BreathingPattern['category'], BreathingPattern | undefined> = {
    Calm: allPatterns.find((p) => p.id !== pattern.id && (p.category === 'Focus' || p.category === 'Calm')),
    Focus: allPatterns.find((p) => p.id !== pattern.id && (p.category === 'Calm' || p.category === 'Energy')),
    Sleep: allPatterns.find((p) => p.id !== pattern.id && (p.category === 'Calm' || p.category === 'Sleep')),
    Energy: allPatterns.find((p) => p.id !== pattern.id && (p.category === 'Focus' || p.category === 'Calm')),
    'Craving Relief': allPatterns.find((p) => p.id !== pattern.id && p.category === 'Calm'),
  };
  const nextPattern = recommendedByCategory[pattern.category] || fallbackNext;
  const suggestedDuration = Math.max(
    1,
    Math.min(10, finishedEarly ? Math.max(1, safeMinutes) : nextPattern.defaultMinutes)
  );
  const nextReason =
    nextPattern.id === pattern.id
      ? 'Repeat this familiar rhythm tomorrow to reinforce your habit.'
      : `A gentle ${nextPattern.category.toLowerCase()} rhythm to pair with ${pattern.title}.`;

  const spokenClosingCue = hasPersonalName
    ? `Well done, ${firstName}. Let your breathing return to its natural rhythm, and take a moment to feel proud of making space for yourself.`
    : 'Well done. Let your breathing return to its natural rhythm, and take a moment to feel proud of making space for yourself.';

  return {
    headline,
    praise,
    closingNote: copy.closing,
    milestoneBadge,
    spokenClosingCue,
    nextSuggestion: {
      id: nextPattern.id,
      title: nextPattern.title,
      reason: nextReason,
      durationMinutes: suggestedDuration,
    },
    steps: [
      {
        windowLabel: 'Right now',
        title: 'Notice what shifted',
        description: copy.nowDesc,
      },
      {
        windowLabel: 'Later today',
        title: copy.laterTitle,
        description: copy.laterDesc,
      },
      {
        windowLabel: 'Next session',
        title: `${nextPattern.title} (${suggestedDuration} min)`,
        description: nextReason,
      },
    ],
  };
}

export interface DailyRecommendation {
  studio: 'Breathing' | 'Yoga' | 'Meditation' | 'Sound' | 'Sleep' | 'Habit';
  targetId: string;
  title: string;
  durationLabel: string;
  reason: string;
  ctaLabel: string;
}

export function getDailyRecommendation(
  mood: MoodId | null,
  interests: string[],
  level: ExperienceLevel
): DailyRecommendation {
  if (mood === 'craving') {
    return {
      studio: 'Habit',
      targetId: 'craving-support',
      title: 'Immediate Craving Relief & Grounding',
      durationLabel: '3 min',
      reason: 'Recommended right now to help a craving crest and pass gently without pressure.',
      ctaLabel: 'Open Craving Support',
    };
  }

  if (mood === 'anxious' || mood === 'stressed') {
    return {
      studio: 'Breathing',
      targetId: 'extended-exhale',
      title: 'Extended Exhale (4–8)',
      durationLabel: '5 min',
      reason: 'Longer, unhurried exhales help signal safety and settle an overactive nervous system.',
      ctaLabel: 'Start Breathing',
    };
  }

  if (mood === 'tired') {
    return {
      studio: 'Yoga',
      targetId: 'restorative-evening',
      title: 'Restorative Unwind',
      durationLabel: '10 min',
      reason: 'Gentle supported postures restore physical ease without draining your energy.',
      ctaLabel: 'Open Yoga Studio',
    };
  }

  if (mood === 'unmotivated') {
    return {
      studio: 'Meditation',
      targetId: 'mindful-clarity',
      title: 'Gentle Presence & Reset',
      durationLabel: '5 min',
      reason: 'A brief non-judgmental check-in helps clear mental fog one breath at a time.',
      ctaLabel: 'Begin Meditation',
    };
  }

  if (interests.includes('Better sleep')) {
    return {
      studio: 'Sleep',
      targetId: 'rain',
      title: 'Evening Rain & Wind-Down',
      durationLabel: '15 min',
      reason: 'Tailored to your goal of deeper rest with soft twilight audio and gentle fade-out.',
      ctaLabel: 'Open Sleep Studio',
    };
  }

  return {
    studio: 'Breathing',
    targetId: 'box-breathing',
    title: level === 'Beginner' ? 'Calm Box Breathing' : 'Balanced Box Breathing',
    durationLabel: level === 'Beginner' ? '3 min' : '5 min',
    reason: 'Selected for steady emotional balance and calm focus today.',
    ctaLabel: 'Start Session',
  };
}

export function calculateHabitJourneyDays(
  plan: Pick<HabitPlan, 'startDate' | 'setbacks' | 'checkInDates'>,
  referenceDateIso: string
): {
  totalDaysElapsed: number;
  daysSinceLastReset: number;
  mindfulCheckIns: number;
} {
  const start = new Date(`${plan.startDate}T00:00:00Z`).getTime();
  const ref = new Date(`${referenceDateIso}T00:00:00Z`).getTime();
  const msPerDay = 86400000;
  const totalDaysElapsed = Math.max(0, Math.floor((ref - start) / msPerDay));

  let latestAnchor = start;
  for (const s of plan.setbacks) {
    const t = new Date(`${s.date}T00:00:00Z`).getTime();
    if (!Number.isNaN(t) && t > latestAnchor && t <= ref) {
      latestAnchor = t;
    }
  }
  const daysSinceLastReset = Math.max(0, Math.floor((ref - latestAnchor) / msPerDay));

  return {
    totalDaysElapsed,
    daysSinceLastReset,
    mindfulCheckIns: plan.checkInDates.length,
  };
}

export function estimateSmokeFreeSavings(
  plan: HabitPlan,
  referenceDateIso: string
): { estimatedSaved: number; currency: CurrencyCode; cigarettesAvoidedEstimate: number } | null {
  if (!plan.smokingBaseline) return null;
  const { daysSinceLastReset } = calculateHabitJourneyDays(plan, referenceDateIso);
  const { cigarettesPerDay, costPerPack, cigarettesPerPack, currency } = plan.smokingBaseline;
  const safePerPack = Math.max(1, cigarettesPerPack);
  const factor = plan.goalMode === 'reduce' ? 0.5 : plan.goalMode === 'observe' ? 0 : 1;
  const cigarettesAvoidedEstimate = Math.round(daysSinceLastReset * cigarettesPerDay * factor);
  const estimatedSaved = Number(
    ((cigarettesAvoidedEstimate / safePerPack) * costPerPack).toFixed(2)
  );
  return { estimatedSaved, currency, cigarettesAvoidedEstimate };
}

export interface CurrencyMeta {
  code: CurrencyCode;
  name: string;
  symbol: string;
  oneTimeAmounts: [number, number, number];
  monthlySupport: number;
  yearlySupport: number;
  defaultPackPrice: number;
  zeroDecimals?: boolean;
}

export const CURRENCY_CATALOG: Record<CurrencyCode, CurrencyMeta> = {
  USD: {
    code: 'USD',
    name: 'US Dollar',
    symbol: '$',
    oneTimeAmounts: [5, 15, 30],
    monthlySupport: 5,
    yearlySupport: 48,
    defaultPackPrice: 10,
  },
  EUR: {
    code: 'EUR',
    name: 'Euro',
    symbol: '€',
    oneTimeAmounts: [5, 14, 28],
    monthlySupport: 5,
    yearlySupport: 45,
    defaultPackPrice: 10,
  },
  GBP: {
    code: 'GBP',
    name: 'British Pound',
    symbol: '£',
    oneTimeAmounts: [4, 12, 24],
    monthlySupport: 4,
    yearlySupport: 39,
    defaultPackPrice: 12,
  },
  CAD: {
    code: 'CAD',
    name: 'Canadian Dollar',
    symbol: 'C$',
    oneTimeAmounts: [7, 20, 40],
    monthlySupport: 7,
    yearlySupport: 65,
    defaultPackPrice: 15,
  },
  AUD: {
    code: 'AUD',
    name: 'Australian Dollar',
    symbol: 'A$',
    oneTimeAmounts: [8, 22, 45],
    monthlySupport: 8,
    yearlySupport: 72,
    defaultPackPrice: 35,
  },
  JPY: {
    code: 'JPY',
    name: 'Japanese Yen',
    symbol: '¥',
    oneTimeAmounts: [750, 2200, 4500],
    monthlySupport: 750,
    yearlySupport: 7200,
    defaultPackPrice: 600,
    zeroDecimals: true,
  },
  INR: {
    code: 'INR',
    name: 'Indian Rupee',
    symbol: '₹',
    oneTimeAmounts: [400, 1200, 2500],
    monthlySupport: 400,
    yearlySupport: 3800,
    defaultPackPrice: 350,
  },
  ZAR: {
    code: 'ZAR',
    name: 'South African Rand',
    symbol: 'R',
    oneTimeAmounts: [90, 270, 540],
    monthlySupport: 90,
    yearlySupport: 860,
    defaultPackPrice: 65,
  },
  NGN: {
    code: 'NGN',
    name: 'Nigerian Naira',
    symbol: '₦',
    oneTimeAmounts: [2500, 5000, 15000],
    monthlySupport: 3000,
    yearlySupport: 30000,
    defaultPackPrice: 2500,
  },
};

export const CURRENCY_OPTIONS: CurrencyMeta[] = Object.values(CURRENCY_CATALOG);

export function getSupportTiersForCurrency(currency: CurrencyCode): CurrencyMeta {
  return CURRENCY_CATALOG[currency] || CURRENCY_CATALOG.USD;
}

export function formatCurrencyValue(amount: number, currency: CurrencyCode): string {
  const meta = getSupportTiersForCurrency(currency);
  const rounded = meta.zeroDecimals ? Math.round(amount) : amount;
  return `${meta.symbol}${rounded.toLocaleString('en-US', {
    minimumFractionDigits: meta.zeroDecimals || rounded % 1 === 0 ? 0 : 2,
    maximumFractionDigits: meta.zeroDecimals ? 0 : 2,
  })}`;
}

export interface NormalizedSoundMix {
  layers: SoundLayerConfig[];
  pureToneId: string | 'none';
  pureToneVolume: number;
  binauralId: string | 'none';
  binauralVolume: number;
  timerMinutes: number;
}

export function normalizeSavedMix(mix: SavedSoundMix): NormalizedSoundMix {
  const seen = new Set<string>();
  const layers: SoundLayerConfig[] = [];

  if (Array.isArray(mix.layers) && mix.layers.length > 0) {
    for (const l of mix.layers) {
      if (!seen.has(l.id)) {
        seen.add(l.id);
        layers.push({ id: l.id, volume: Math.max(0, Math.min(1, l.volume)) });
      }
    }
  } else {
    if (mix.primaryId) {
      seen.add(mix.primaryId);
      layers.push({
        id: mix.primaryId,
        volume: Math.max(0, Math.min(1, mix.primaryVolume ?? 0.65)),
      });
    }
    if (mix.secondaryId && mix.secondaryId !== 'none' && !seen.has(mix.secondaryId)) {
      seen.add(mix.secondaryId);
      layers.push({
        id: mix.secondaryId,
        volume: Math.max(0, Math.min(1, mix.secondaryVolume ?? 0.35)),
      });
    }
  }

  if (layers.length === 0) {
    layers.push({ id: 'rain', volume: 0.6 });
  }

  return {
    layers,
    pureToneId: mix.pureToneId || 'none',
    pureToneVolume: Math.max(0, Math.min(1, mix.pureToneVolume ?? 0.25)),
    binauralId: mix.binauralId || 'none',
    binauralVolume: Math.max(0, Math.min(1, mix.binauralVolume ?? 0.25)),
    timerMinutes: Math.max(1, mix.timerMinutes || 15),
  };
}

export function getNextAlbumTrackIndex(
  album: Pick<AudioAlbum, 'tracks'>,
  currentIndex: number,
  loop = false
): number | null {
  if (album.tracks.length === 0) return null;
  const next = currentIndex + 1;
  if (next < album.tracks.length) return next;
  return loop ? 0 : null;
}

export type AudioTimerTransitionAction =
  | 'idle'
  | 'tick'
  | 'begin-fade-end'
  | 'begin-fade-track'
  | 'advance-track'
  | 'finish-session';

export interface AudioTimerEvaluation {
  action: AudioTimerTransitionAction;
  fadeDurationSeconds: number;
}

/**
 * Pure state-transition evaluator for unified 1-second audio countdowns.
 * Ensures only a single clock drives fades, track advances, and session completion
 * without dual-timer drift or stale timeout race conditions.
 */
export function evaluateAudioTimerStep(params: {
  isPlaying: boolean;
  isPaused: boolean;
  timerMinutes: number;
  remainingSeconds: number;
  fadeOut: boolean;
  hasNextTrack: boolean;
  alreadyFadingCurrentPhase: boolean;
  fadeWindowSeconds?: number;
}): AudioTimerEvaluation {
  const {
    isPlaying,
    isPaused,
    timerMinutes,
    remainingSeconds,
    fadeOut,
    hasNextTrack,
    alreadyFadingCurrentPhase,
    fadeWindowSeconds = 4,
  } = params;

  if (!isPlaying || isPaused || timerMinutes <= 0) {
    return { action: 'idle', fadeDurationSeconds: 0 };
  }

  if (remainingSeconds <= 0) {
    return {
      action: hasNextTrack ? 'advance-track' : 'finish-session',
      fadeDurationSeconds: 0,
    };
  }

  if (fadeOut && !alreadyFadingCurrentPhase) {
    if (hasNextTrack && remainingSeconds <= 2) {
      return {
        action: 'begin-fade-track',
        fadeDurationSeconds: Math.max(0.8, remainingSeconds),
      };
    }
    if (!hasNextTrack && remainingSeconds <= fadeWindowSeconds) {
      return {
        action: 'begin-fade-end',
        fadeDurationSeconds: Math.max(1, Math.min(fadeWindowSeconds, remainingSeconds)),
      };
    }
  }

  return { action: 'tick', fadeDurationSeconds: 0 };
}

export function filterJournalEntries(
  entries: JournalEntry[],
  query: string,
  moodFilter: MoodId | 'all',
  notebookFilter: JournalNotebookId | 'all' = 'all',
  goalIdFilter: string | 'all' = 'all'
): JournalEntry[] {
  const q = query.trim().toLowerCase();
  return [...entries]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .filter((entry) => {
      const entryNotebook: JournalNotebookId = entry.notebook || 'freeform';
      if (notebookFilter !== 'all' && entryNotebook !== notebookFilter) {
        return false;
      }
      if (moodFilter !== 'all' && entry.mood !== moodFilter) {
        return false;
      }
      if (goalIdFilter !== 'all' && entry.linkedGoalId !== goalIdFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.body.toLowerCase().includes(q) ||
        (entry.promptUsed || '').toLowerCase().includes(q) ||
        entry.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
}

export function calculateProgressSummary(sessions: CompletedSession[]): {
  totalSessions: number;
  totalMinutes: number;
  byStudio: Record<'Breathing' | 'Yoga' | 'Meditation' | 'Sound' | 'Sleep', number>;
} {
  const byStudio: Record<'Breathing' | 'Yoga' | 'Meditation' | 'Sound' | 'Sleep', number> = {
    Breathing: 0,
    Yoga: 0,
    Meditation: 0,
    Sound: 0,
    Sleep: 0,
  };

  let totalMinutes = 0;
  for (const s of sessions) {
    totalMinutes += s.durationMinutes;
    byStudio[s.studio] = (byStudio[s.studio] || 0) + s.durationMinutes;
  }

  return {
    totalSessions: sessions.length,
    totalMinutes,
    byStudio,
  };
}

export function deduplicateBySyncId<T extends { id: string; clientSyncId?: string }>(
  existing: T[],
  incoming: T[]
): T[] {
  const seenKeys = new Set<string>();
  const result: T[] = [];
  for (const item of [...existing, ...incoming]) {
    const key = item.clientSyncId || item.id;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      result.push(item);
    }
  }
  return result;
}

export interface ElementalThemeMeta {
  id: ElementTheme;
  name: string;
  sanctuaryTitle: string;
  subtitle: string;
  signs: string;
  darkSwatch: string;
  darkAccent: string;
  lightSwatch: string;
  lightAccent: string;
  petalPrimary: string;
  petalSecondary: string;
  petalDeep: string;
  coreFrom: string;
  coreVia: string;
  coreTo: string;
  haloTint: string;
  goldTint: string;
}

export const ELEMENTAL_THEME_META: Record<ElementTheme, ElementalThemeMeta> = {
  earth: {
    id: 'earth',
    name: 'Earth',
    sanctuaryTitle: 'Botanical Emerald',
    subtitle: 'Sunlit alabaster paper, deep botanical green, and antique gold',
    signs: 'Taurus · Virgo · Capricorn',
    darkSwatch: '#111613',
    darkAccent: '#D4AF37',
    lightSwatch: '#FBFBF9',
    lightAccent: '#1B3B2B',
    petalPrimary: '#2D5A43',
    petalSecondary: '#9E7B2B',
    petalDeep: '#12281D',
    coreFrom: '#3B7255',
    coreVia: '#1B3B2B',
    coreTo: '#0D1C14',
    haloTint: 'rgba(27, 59, 43, 0.22)',
    goldTint: 'rgba(212, 175, 55, 0.18)',
  },
  water: {
    id: 'water',
    name: 'Water',
    sanctuaryTitle: 'Ocean Aurora',
    subtitle: 'Crisp lagoon sky, electric cyan wave, and deep cobalt',
    signs: 'Cancer · Scorpio · Pisces',
    darkSwatch: '#09182D',
    darkAccent: '#5CE1FF',
    lightSwatch: '#EFF8FF',
    lightAccent: '#0B7AE3',
    petalPrimary: '#38BDF8',
    petalSecondary: '#818CF8',
    petalDeep: '#0B4B8F',
    coreFrom: '#22D3EE',
    coreVia: '#0EA5E9',
    coreTo: '#0A2756',
    haloTint: 'rgba(14, 165, 233, 0.24)',
    goldTint: 'rgba(56, 189, 248, 0.18)',
  },
  air: {
    id: 'air',
    name: 'Air',
    sanctuaryTitle: 'Lilac Prism',
    subtitle: 'Cloud lilac daylight, orchid glow, and crisp indigo ink',
    signs: 'Gemini · Libra · Aquarius',
    darkSwatch: '#15122B',
    darkAccent: '#D8B4FE',
    lightSwatch: '#F7F3FF',
    lightAccent: '#7E3AF2',
    petalPrimary: '#C084FC',
    petalSecondary: '#60A5FA',
    petalDeep: '#4C1D95',
    coreFrom: '#A855F7',
    coreVia: '#6366F1',
    coreTo: '#1E1B4B',
    haloTint: 'rgba(168, 85, 247, 0.22)',
    goldTint: 'rgba(96, 165, 250, 0.18)',
  },
  fire: {
    id: 'fire',
    name: 'Fire',
    sanctuaryTitle: 'Sunset Rose',
    subtitle: 'Warm blush quartz, radiant rose-magenta, and golden coral',
    signs: 'Aries · Leo · Sagittarius',
    darkSwatch: '#210F1E',
    darkAccent: '#FF85B3',
    lightSwatch: '#FFF3F7',
    lightAccent: '#D62976',
    petalPrimary: '#FB7185',
    petalSecondary: '#F59E0B',
    petalDeep: '#881337',
    coreFrom: '#F43F5E',
    coreVia: '#E11D48',
    coreTo: '#3B0724',
    haloTint: 'rgba(244, 63, 94, 0.24)',
    goldTint: 'rgba(245, 158, 11, 0.18)',
  },
};

export interface ZodiacProfileInfo {
  sign: ZodiacSign;
  element: ElementTheme;
  elementName: string;
  sanctuaryTitle: string;
  ageYears: number;
  isAdult: boolean;
}

export function calculateZodiacAndElement(
  dobIso: string,
  referenceDateIso = new Date().toISOString().slice(0, 10)
): ZodiacProfileInfo | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobIso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return null;

  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  const refMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(referenceDateIso.trim());
  if (!refMatch) return null;
  const refYear = Number(refMatch[1]);
  const refMonth = Number(refMatch[2]);
  const refDay = Number(refMatch[3]);
  const refDate = new Date(Date.UTC(refYear, refMonth - 1, refDay));
  if (parsed.getTime() > refDate.getTime()) return null;

  let ageYears = refYear - year;
  if (refMonth < month || (refMonth === month && refDay < day)) {
    ageYears -= 1;
  }

  let sign: ZodiacSign;
  let element: ElementTheme;
  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) {
    sign = 'Aries';
    element = 'fire';
  } else if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) {
    sign = 'Taurus';
    element = 'earth';
  } else if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) {
    sign = 'Gemini';
    element = 'air';
  } else if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) {
    sign = 'Cancer';
    element = 'water';
  } else if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) {
    sign = 'Leo';
    element = 'fire';
  } else if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) {
    sign = 'Virgo';
    element = 'earth';
  } else if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) {
    sign = 'Libra';
    element = 'air';
  } else if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) {
    sign = 'Scorpio';
    element = 'water';
  } else if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) {
    sign = 'Sagittarius';
    element = 'fire';
  } else if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) {
    sign = 'Capricorn';
    element = 'earth';
  } else if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) {
    sign = 'Aquarius';
    element = 'air';
  } else {
    sign = 'Pisces';
    element = 'water';
  }

  const meta = ELEMENTAL_THEME_META[element];
  return {
    sign,
    element,
    elementName: meta.name,
    sanctuaryTitle: meta.sanctuaryTitle,
    ageYears,
    isAdult: ageYears >= 18,
  };
}

export function validateAccountForm(
  email: string,
  password: string,
  acceptedTerms: boolean,
  ageConfirmed = true,
  birthDate?: string,
  requireBirthDate = false,
  referenceDateIso = new Date().toISOString().slice(0, 10)
): { valid: boolean; error?: string } {
  const trimmedEmail = email.trim();
  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }
  if (password.length < 6) {
    return { valid: false, error: 'Password must be at least 6 characters.' };
  }
  const trimmedDob = (birthDate || '').trim();
  if (requireBirthDate && !trimmedDob) {
    return { valid: false, error: 'Please enter your date of birth to continue.' };
  }
  if (trimmedDob) {
    const zodiac = calculateZodiacAndElement(trimmedDob, referenceDateIso);
    if (!zodiac) {
      return { valid: false, error: 'Please enter a valid date of birth.' };
    }
    if (!zodiac.isAdult) {
      return { valid: false, error: 'You must be 18 years or older to create an account.' };
    }
  } else if (!ageConfirmed) {
    return { valid: false, error: 'Please confirm you are 18 years or older to continue.' };
  }
  if (!acceptedTerms) {
    return { valid: false, error: 'Please acknowledge the Privacy & Terms notice to continue.' };
  }
  return { valid: true };
}

export function formatTimeMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface WeekDaySlot {
  dayLabel: string;
  dayOfMonth: number;
  dateIso: string;
  dayNumber: number; // 1 (Mon) .. 7 (Sun)
  isToday: boolean;
}

export function getCurrentWeekDays(referenceDateIso: string): WeekDaySlot[] {
  const base = new Date(`${referenceDateIso}T12:00:00Z`);
  const utcDay = base.getUTCDay(); // 0 = Sun .. 6 = Sat
  const mondayOffset = utcDay === 0 ? -6 : 1 - utcDay;
  const monday = new Date(base.getTime() + mondayOffset * 86400000);
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return labels.map((dayLabel, idx) => {
    const dt = new Date(monday.getTime() + idx * 86400000);
    const dateIso = dt.toISOString().slice(0, 10);
    return {
      dayLabel,
      dayOfMonth: dt.getUTCDate(),
      dateIso,
      dayNumber: idx + 1,
      isToday: dateIso === referenceDateIso,
    };
  });
}

export function countMindfulDays(
  sessions: Pick<CompletedSession, 'completedAt'>[],
  journalEntries: Pick<JournalEntry, 'createdAt'>[],
  moodLog: { date: string }[]
): number {
  const days = new Set<string>();
  for (const s of sessions) {
    if (s.completedAt) days.add(s.completedAt.slice(0, 10));
  }
  for (const j of journalEntries) {
    if (j.createdAt) days.add(j.createdAt.slice(0, 10));
  }
  for (const m of moodLog) {
    if (m.date) days.add(m.date.slice(0, 10));
  }
  return days.size;
}

export function toggleIdInList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
}

export function pushRecentItem(
  recents: RecentActivityItem[],
  item: Omit<RecentActivityItem, 'playedAt'>,
  playedAtIso: string,
  maxItems = 12
): RecentActivityItem[] {
  const next: RecentActivityItem = { ...item, playedAt: playedAtIso };
  return [next, ...recents.filter((r) => !(r.id === item.id && r.kind === item.kind))].slice(
    0,
    maxItems
  );
}

export interface BreathingFrameMetrics {
  phaseState: BreathingPhaseState;
  scale: number;
  bloom01: number;
  petalScale: number;
  petalSpread: number;
  petalRotateDeg: number;
  haloScale: number;
  rippleScale: number;
  rippleOpacity: number;
  orbitDeg: number;
  waveOffsetPx: number;
  waveRisePct: number;
}

export function computeBreathingFrameMetrics(
  pattern: BreathingPattern,
  elapsedSeconds: number,
  noHoldAlternative = false
): BreathingFrameMetrics {
  const phaseState = getBreathingPhaseAtSecond(pattern, elapsedSeconds, noHoldAlternative);
  const p = Math.max(0, Math.min(1, phaseState.progress01));
  const ease = 0.5 - 0.5 * Math.cos(Math.PI * p);

  let normalizedBreath = 0; // 0 = softly closed bud, 1 = full open bloom
  let rippleScale = 1.0;
  let rippleOpacity = 0;

  if (phaseState.phase === 'inhale') {
    normalizedBreath = ease;
    rippleScale = 0.94 + 0.1 * ease;
    rippleOpacity = 0.16 + 0.2 * ease;
  } else if (phaseState.phase === 'hold') {
    // Gentle organic poise while holding so the open rose feels alive, never frozen
    const holdWave = Math.sin(p * Math.PI * 2) * 0.015;
    normalizedBreath = 1 + holdWave;
    rippleScale = 1.04 + 0.08 * Math.sin(p * Math.PI);
    rippleOpacity = 0.34 * (1 - p * 0.5);
  } else if (phaseState.phase === 'exhale') {
    normalizedBreath = 1 - ease;
    rippleScale = 1.04 - 0.1 * ease;
    rippleOpacity = 0.26 * (1 - ease * 0.68);
  } else {
    const restWave = Math.sin(p * Math.PI) * 0.01;
    normalizedBreath = restWave;
    rippleScale = 0.92 + 0.03 * p;
    rippleOpacity = 0.14;
  }

  const bloom01 = Math.max(0, Math.min(1, normalizedBreath));
  const scale = 0.72 + 0.28 * normalizedBreath;
  const petalScale = 0.66 + 0.36 * normalizedBreath;
  const petalSpread = 16 + 22 * normalizedBreath;
  // Zero rolling spin: the rose opens and closes gracefully in place
  const petalRotateDeg = 0;
  const haloScale = 0.92 + 0.16 * normalizedBreath;

  const { inhale, hold, exhale, holdAfter } = noHoldAlternative
    ? { ...pattern.timings, hold: 0, holdAfter: 0 }
    : pattern.timings;
  const cycleLength = Math.max(1, inhale + hold + exhale + holdAfter);
  const orbitDeg = (((elapsedSeconds % cycleLength) / cycleLength) * 360) % 360;

  const waveOffsetPx = Math.sin(elapsedSeconds * 1.4) * 18 + p * 12;
  const waveRisePct = 24 + normalizedBreath * 56;

  return {
    phaseState,
    scale,
    bloom01,
    petalScale,
    petalSpread,
    petalRotateDeg,
    haloScale,
    rippleScale,
    rippleOpacity,
    orbitDeg,
    waveOffsetPx,
    waveRisePct,
  };
}

export interface VoiceNarratorMeta {
  id: VoiceNarratorId;
  name: string;
  tone: string;
  accent: string;
  sampleLine: string;
}

export const VOICE_NARRATOR_CATALOG: VoiceNarratorMeta[] = [
  {
    id: 'af_heart',
    name: 'Aria · Heart',
    tone: 'Warm, soothing & grounded',
    accent: 'North American',
    sampleLine: 'Welcome back. Rest your shoulders, and take a slow, gentle breath in.',
  },
  {
    id: 'af_bella',
    name: 'Bella · Velvet',
    tone: 'Soft, melodic & unhurried',
    accent: 'North American',
    sampleLine: 'Let each exhale release the rush of the hour. You are safe to slow down.',
  },
  {
    id: 'af_nicole',
    name: 'Nicole · Twilight Whisper',
    tone: 'Quiet, airy sleep narration',
    accent: 'North American',
    sampleLine: 'Close your eyes softly. Notice the stillness settling around you tonight.',
  },
  {
    id: 'bf_emma',
    name: 'Emma · Serene',
    tone: 'Clear, poised & gentle',
    accent: 'British',
    sampleLine: 'Bring steady awareness to your posture and allow the breath to move naturally.',
  },
  {
    id: 'am_michael',
    name: 'Michael · Grounded Baritone',
    tone: 'Calm, resonant & reassuring',
    accent: 'North American',
    sampleLine: 'Feel the ground steady beneath you. Breathe in quietly, and soften on the exhale.',
  },
  {
    id: 'bm_george',
    name: 'George · Fireside',
    tone: 'Warm evening poise',
    accent: 'British',
    sampleLine: 'There is nothing you need to solve in this moment. Simply rest with one breath.',
  },
];

export function calculateMindfulRhythm(
  sessions: Pick<CompletedSession, 'completedAt'>[],
  journalEntries: Pick<JournalEntry, 'createdAt'>[],
  moodLog: { date: string }[],
  referenceDateIso = new Date().toISOString().slice(0, 10)
): MindfulRhythmSummary {
  const activeSet = new Set<string>();
  for (const s of sessions) {
    if (s.completedAt) activeSet.add(s.completedAt.slice(0, 10));
  }
  for (const j of journalEntries) {
    if (j.createdAt) activeSet.add(j.createdAt.slice(0, 10));
  }
  for (const m of moodLog) {
    if (m.date) activeSet.add(m.date.slice(0, 10));
  }

  const weekDates = new Set(getCurrentWeekDays(referenceDateIso).map((d) => d.dateIso));
  let activeDaysThisWeek = 0;
  for (const d of weekDates) {
    if (activeSet.has(d)) activeDaysThisWeek += 1;
  }

  const practicedToday = activeSet.has(referenceDateIso);
  const msPerDay = 86400000;
  const refTime = new Date(`${referenceDateIso}T12:00:00Z`).getTime();

  // Compassionate streak: if not practiced today yet, anchor from yesterday without punishing morning absence.
  // Up to 2 missed rest days are gently bridged inside any rolling rhythm run.
  const maxGrace = 2;
  let cursor = practicedToday ? refTime : refTime - msPerDay;
  let currentRhythmDays = 0;
  let graceUsed = 0;
  let pendingGrace = 0;

  for (let i = 0; i < 365; i += 1) {
    const iso = new Date(cursor).toISOString().slice(0, 10);
    if (activeSet.has(iso)) {
      graceUsed += pendingGrace;
      pendingGrace = 0;
      currentRhythmDays += 1;
    } else if (graceUsed + pendingGrace < maxGrace) {
      pendingGrace += 1;
    } else {
      break;
    }
    cursor -= msPerDay;
  }

  // Compute historical best compassionate streak across sorted dates
  const sortedDates = Array.from(activeSet).sort();
  let bestRhythmDays = currentRhythmDays;
  if (sortedDates.length > 0) {
    let runCount = 1;
    let runGrace = 0;
    for (let i = 1; i < sortedDates.length; i += 1) {
      const prevT = new Date(`${sortedDates[i - 1]}T12:00:00Z`).getTime();
      const currT = new Date(`${sortedDates[i]}T12:00:00Z`).getTime();
      const missedDays = Math.max(0, Math.round((currT - prevT) / msPerDay) - 1);
      if (runGrace + missedDays <= maxGrace) {
        runGrace += missedDays;
        runCount += 1;
      } else {
        runCount = 1;
        runGrace = 0;
      }
      if (runCount > bestRhythmDays) bestRhythmDays = runCount;
    }
  }

  return {
    totalMindfulDays: activeSet.size,
    activeDaysThisWeek,
    currentRhythmDays,
    bestRhythmDays,
    gracePassesRemaining: Math.max(0, maxGrace - graceUsed),
    gracePassesUsedRecently: graceUsed,
    practicedToday,
  };
}

export function evaluateSanctuaryStage(
  sessions: CompletedSession[],
  journalEntries: JournalEntry[],
  savedMixes: SavedSoundMix[],
  habits: HabitPlan[],
  element: ElementTheme,
  personalGoals: PersonalGoal[] = []
): SanctuaryStageInfo {
  const totalMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const totalCheckIns = habits.reduce((acc, h) => acc + h.checkInDates.length, 0);
  const completedGoalSteps = personalGoals.reduce(
    (acc, goal) => acc + goal.steps.filter((step) => step.completed).length,
    0
  );
  const accomplishedGoals = personalGoals.filter((goal) => goal.status === 'accomplished').length;

  const mindfulPoints =
    totalMinutes * 2 +
    sessions.length * 10 +
    journalEntries.length * 15 +
    savedMixes.length * 12 +
    totalCheckIns * 12 +
    completedGoalSteps * 12 +
    accomplishedGoals * 35;

  const fourthTitle: Record<ElementTheme, string> = {
    earth: 'Ancient Canopy',
    water: 'Deep Lagoon',
    air: 'High Horizon',
    fire: 'Warm Hearth',
  };
  const fifthTitle: Record<ElementTheme, string> = {
    earth: 'Forest Keeper',
    water: 'Tide Guardian',
    air: 'Sky Weaver',
    fire: 'Ember Keeper',
  };

  const stages = [
    { min: 0, next: 100, name: 'Quiet Seed', sub: 'Opening your calm daily space.' },
    { min: 100, next: 250, name: 'First Sprout', sub: 'Gentle habits are beginning to root.' },
    { min: 250, next: 500, name: 'Sanctuary Bloom', sub: 'Steady moments of breath, rest, and clarity.' },
    { min: 500, next: 900, name: fourthTitle[element], sub: 'Grounded resilience across mind and body.' },
    { min: 900, next: null, name: fifthTitle[element], sub: 'An enduring personal refuge built one day at a time.' },
  ];

  let idx = 0;
  for (let i = 0; i < stages.length; i += 1) {
    if (mindfulPoints >= stages[i].min) idx = i;
  }

  const stage = stages[idx];
  const progressPct =
    stage.next === null
      ? 100
      : Math.min(100, Math.round(((mindfulPoints - stage.min) / (stage.next - stage.min)) * 100));

  return {
    stageIndex: idx + 1,
    stageName: stage.name,
    subtitle: stage.sub,
    mindfulPoints,
    nextStagePoints: stage.next,
    progressPct,
  };
}

function tierForValue(value: number, thresholds: [number, number, number]): {
  tier: MilestoneTierLevel;
  nextTarget: number | null;
  progressPct: number;
} {
  const [bronze, silver, gold] = thresholds;
  if (value >= gold) {
    return { tier: 'Gold', nextTarget: null, progressPct: 100 };
  }
  if (value >= silver) {
    return {
      tier: 'Silver',
      nextTarget: gold,
      progressPct: Math.min(100, Math.round((value / gold) * 100)),
    };
  }
  if (value >= bronze) {
    return {
      tier: 'Bronze',
      nextTarget: silver,
      progressPct: Math.min(100, Math.round((value / silver) * 100)),
    };
  }
  return {
    tier: 'Seed',
    nextTarget: bronze,
    progressPct: Math.min(100, Math.round((value / Math.max(1, bronze)) * 100)),
  };
}

export function evaluateMilestones(
  sessions: CompletedSession[],
  journalEntries: JournalEntry[],
  savedMixes: SavedSoundMix[],
  habits: HabitPlan[],
  moodLog: { date: string }[],
  referenceDateIso = new Date().toISOString().slice(0, 10)
): EvaluatedMilestone[] {
  const summary = calculateProgressSummary(sessions);
  const rhythm = calculateMindfulRhythm(sessions, journalEntries, moodLog, referenceDateIso);

  const countStudio = (studio: CompletedSession['studio']) =>
    sessions.filter((s) => s.studio === studio).length;

  const breathSessions = countStudio('Breathing');
  const yogaSessions = countStudio('Yoga');
  const medSessions = countStudio('Meditation');
  const sleepSessions = countStudio('Sleep');
  const distinctStudios = new Set(sessions.map((s) => s.studio)).size;
  const distinctNotebooks = new Set(
    journalEntries.map((j) => j.notebook || 'freeform')
  ).size;
  const habitCheckIns = habits.reduce((acc, h) => acc + h.checkInDates.length, 0);

  const specs: {
    id: string;
    title: string;
    domain: EvaluatedMilestone['domain'];
    description: string;
    current: number;
    unit: string;
    thresholds: [number, number, number];
  }[] = [
    {
      id: 'gentle-breather',
      title: 'Gentle Breather',
      domain: 'Breathing & Yoga',
      description: 'Complete guided breathwork sessions to anchor your nervous system.',
      current: breathSessions,
      unit: 'sessions',
      thresholds: [1, 5, 15],
    },
    {
      id: 'calm-lungs',
      title: 'Steady Air',
      domain: 'Breathing & Yoga',
      description: 'Accumulate intentional breathing minutes across all patterns.',
      current: summary.byStudio.Breathing,
      unit: 'min',
      thresholds: [10, 35, 90],
    },
    {
      id: 'mindful-mover',
      title: 'Mindful Mover',
      domain: 'Breathing & Yoga',
      description: 'Complete restorative, hatha, or chair yoga sequences.',
      current: yogaSessions,
      unit: 'sessions',
      thresholds: [1, 5, 15],
    },
    {
      id: 'steadfast-mat',
      title: 'Steadfast Mat',
      domain: 'Breathing & Yoga',
      description: 'Spend unhurried time lengthening and softening on the mat.',
      current: summary.byStudio.Yoga,
      unit: 'min',
      thresholds: [15, 60, 180],
    },
    {
      id: 'breath-and-body',
      title: 'Breath & Posture',
      domain: 'Breathing & Yoga',
      description: 'Combine Breathing and Yoga sessions in a balanced practice.',
      current: breathSessions + yogaSessions,
      unit: 'sessions',
      thresholds: [2, 8, 20],
    },
    {
      id: 'practice-anchor',
      title: 'Steady Rhythm',
      domain: 'Breathing & Yoga',
      description: 'Complete mindful sessions across any sanctuary studio.',
      current: sessions.length,
      unit: 'sessions',
      thresholds: [3, 12, 30],
    },
    {
      id: 'stillness-seeker',
      title: 'Stillness Seeker',
      domain: 'Stillness & Sleep',
      description: 'Complete guided or silent sessions inside Meditation Studio.',
      current: medSessions,
      unit: 'sessions',
      thresholds: [1, 5, 15],
    },
    {
      id: 'quiet-anchor',
      title: 'Quiet Anchor',
      domain: 'Stillness & Sleep',
      description: 'Build cumulative minutes of seated mindfulness and body scans.',
      current: summary.byStudio.Meditation,
      unit: 'min',
      thresholds: [10, 45, 120],
    },
    {
      id: 'night-sanctuary',
      title: 'Night Sanctuary',
      domain: 'Stillness & Sleep',
      description: 'Wind down gently with Sleep Studio journeys and sound fades.',
      current: sleepSessions,
      unit: 'sessions',
      thresholds: [1, 5, 15],
    },
    {
      id: 'sound-alchemist',
      title: 'Sound Alchemist',
      domain: 'Stillness & Sleep',
      description: 'Craft and save personal multi-layer soundscape & frequency mixes.',
      current: savedMixes.length,
      unit: 'mixes',
      thresholds: [2, 5, 10],
    },
    {
      id: 'sonic-rest',
      title: 'Acoustic Rest',
      domain: 'Stillness & Sleep',
      description: 'Spend restorative minutes listening across Sound and Sleep.',
      current: summary.byStudio.Sound + summary.byStudio.Sleep,
      unit: 'min',
      thresholds: [15, 60, 180],
    },
    {
      id: 'studio-explorer',
      title: 'Sanctuary Explorer',
      domain: 'Stillness & Sleep',
      description: 'Explore practices across Breathing, Yoga, Meditation, Sound, and Sleep.',
      current: distinctStudios,
      unit: 'studios',
      thresholds: [2, 4, 5],
    },
    {
      id: 'private-reflector',
      title: 'Private Reflector',
      domain: 'Reflection & Habits',
      description: 'Save honest personal reflections inside your encrypted-feel local journal.',
      current: journalEntries.length,
      unit: 'entries',
      thresholds: [1, 5, 15],
    },
    {
      id: 'notebook-scribe',
      title: 'Five Notebooks',
      domain: 'Reflection & Habits',
      description: 'Explore Gratitude, Dream Log, Craving, Stoic, and Freeform notebooks.',
      current: distinctNotebooks,
      unit: 'notebooks',
      thresholds: [2, 3, 5],
    },
    {
      id: 'emotional-attunement',
      title: 'Self-Attunement',
      domain: 'Reflection & Habits',
      description: 'Check in gently with how you feel across different days.',
      current: moodLog.length,
      unit: 'check-ins',
      thresholds: [2, 7, 21],
    },
    {
      id: 'compassionate-path',
      title: 'Compassionate Path',
      domain: 'Reflection & Habits',
      description: 'Record calm habit transformation check-in days at your own pace.',
      current: habitCheckIns,
      unit: 'days',
      thresholds: [3, 10, 30],
    },
    {
      id: 'rhythm-keeper',
      title: 'Gentle Cadence',
      domain: 'Reflection & Habits',
      description: 'Practice mindfully across separate calendar days with rest protection.',
      current: rhythm.totalMindfulDays,
      unit: 'days',
      thresholds: [3, 10, 25],
    },
    {
      id: 'deep-sanctuary',
      title: 'Deep Sanctuary',
      domain: 'Reflection & Habits',
      description: 'Reach lifetime mindful practice minutes across every studio.',
      current: summary.totalMinutes,
      unit: 'min',
      thresholds: [30, 120, 300],
    },
  ];

  return specs.map((spec) => {
    const evalTier = tierForValue(spec.current, spec.thresholds);
    return {
      ...spec,
      tier: evalTier.tier,
      nextTarget: evalTier.nextTarget,
      progressPct: evalTier.progressPct,
    };
  });
}

const TIER_RANK: Record<MilestoneTierLevel, number> = {
  Seed: 0,
  Bronze: 1,
  Silver: 2,
  Gold: 3,
};

export function findNewlyUnlockedMilestones(
  before: EvaluatedMilestone[],
  after: EvaluatedMilestone[]
): EvaluatedMilestone[] {
  const beforeMap = new Map(before.map((m) => [m.id, m.tier]));
  return after.filter((m) => TIER_RANK[m.tier] > TIER_RANK[beforeMap.get(m.id) || 'Seed']);
}

export function buildAffirmationSentence(mode: AffirmationMode, words: string[]): string {
  const cleaned = words.map((w) => w.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return mode === 'today-am'
      ? 'Today, I am steady and at ease.'
      : 'I leave behind yesterday’s noise.';
  }
  const joined =
    cleaned.length === 1
      ? cleaned[0]
      : cleaned.length === 2
      ? `${cleaned[0]} and ${cleaned[1]}`
      : `${cleaned.slice(0, -1).join(', ')}, and ${cleaned[cleaned.length - 1]}`;
  return mode === 'today-am' ? `Today, I am ${joined}.` : `I leave behind ${joined}.`;
}

export function calculateWeeklyActivityBars(
  sessions: Pick<CompletedSession, 'completedAt' | 'durationMinutes'>[],
  journalEntries: Pick<JournalEntry, 'createdAt'>[],
  moodLog: { date: string }[],
  referenceDateIso = new Date().toISOString().slice(0, 10)
): WeeklyActivitySummary {
  const ref = new Date(`${referenceDateIso}T12:00:00Z`);
  const sunOffset = ref.getUTCDay(); // 0 = Sun .. 6 = Sat
  const sunday = new Date(ref);
  sunday.setUTCDate(ref.getUTCDate() - sunOffset);

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const days: WeeklyActivityDay[] = [];

  for (let i = 0; i < 7; i += 1) {
    const cur = new Date(sunday);
    cur.setUTCDate(sunday.getUTCDate() + i);
    const dateIso = cur.toISOString().slice(0, 10);
    const daySessions = sessions.filter((s) => s.completedAt?.slice(0, 10) === dateIso);
    const sessionMins = daySessions.reduce((sum, s) => sum + Math.max(0, s.durationMinutes), 0);
    const journalCount = journalEntries.filter((j) => j.createdAt?.slice(0, 10) === dateIso).length;
    const moodCount = moodLog.filter((m) => m.date?.slice(0, 10) === dateIso).length;

    const totalForDay = sessionMins + journalCount * 4 + (sessionMins === 0 && moodCount > 0 ? 3 : 0);
    days.push({
      dateIso,
      dayLabel: dateIso === referenceDateIso ? 'Today' : dayNames[i],
      minutes: totalForDay,
      sessionsCount: daySessions.length + journalCount,
      isToday: dateIso === referenceDateIso,
    });
  }

  const totalMinutes = days.reduce((sum, d) => sum + d.minutes, 0);
  const dailyAverageMinutes = Math.round(totalMinutes / 7);
  const maxMinutes = Math.max(20, ...days.map((d) => d.minutes));

  return {
    days,
    totalMinutes,
    dailyAverageMinutes,
    maxMinutes,
  };
}

export function evaluateDailyMissions(
  sessions: Pick<CompletedSession, 'studio' | 'durationMinutes' | 'completedAt'>[],
  journalEntries: Pick<JournalEntry, 'createdAt'>[],
  savedMixes: SavedSoundMix[],
  affirmations: SavedAffirmation[],
  moodLog: { date: string }[],
  habits: HabitPlan[],
  referenceDateIso = new Date().toISOString().slice(0, 10)
): SanctuaryMission[] {
  const breathingToday = sessions.some(
    (s) => s.studio === 'Breathing' && s.completedAt?.slice(0, 10) === referenceDateIso
  );
  const affirmationDone = affirmations.length > 0;
  const customMixCount = savedMixes.filter((m) => (m.layers?.length || 0) >= 2).length;
  const calmCheckInDone =
    moodLog.some((m) => m.date?.slice(0, 10) === referenceDateIso) ||
    journalEntries.some((j) => j.createdAt?.slice(0, 10) === referenceDateIso);
  const sleepOrHabitDone =
    sessions.some((s) => s.studio === 'Sleep') ||
    habits.some((h) => h.checkInDates.includes(referenceDateIso));

  return [
    {
      id: 'mission-breath',
      title: 'Pause for a steady breath',
      subtitle: 'Complete any 2–5 minute guided breathing session today.',
      ctaLabel: breathingToday ? 'Breathe again' : 'Start breath',
      targetView: 'breathing-active',
      targetTab: 'practice',
      completed: breathingToday,
      progressLabel: breathingToday ? 'Completed today' : '0 / 1 session',
      badgeId: 'lamp',
    },
    {
      id: 'mission-affirmation',
      title: 'Craft today’s affirmation',
      subtitle: 'Pick 2 grounded words in the affirmation chip builder.',
      ctaLabel: affirmationDone ? 'Create another' : 'Pick words',
      targetView: 'affirmation-builder',
      targetTab: 'home',
      completed: affirmationDone,
      progressLabel: affirmationDone ? `${affirmations.length} saved` : '0 / 1 crafted',
      badgeId: 'flower',
    },
    {
      id: 'mission-sound-mix',
      title: 'Layer nature & melody',
      subtitle: 'Mix rain, crickets, wind, or owls in the visual Sound Studio.',
      ctaLabel: 'Open mixer',
      targetView: 'sound-mixer',
      targetTab: 'practice',
      completed: customMixCount >= 2,
      progressLabel: `${Math.min(2, customMixCount)} / 2 mixes`,
      badgeId: 'tree',
    },
    {
      id: 'mission-evening-rest',
      title: 'Evening rest & reflection',
      subtitle: 'Check in with your mood, sleep soundscape, or habit step.',
      ctaLabel: sleepOrHabitDone && calmCheckInDone ? 'Revisit rest' : 'Check in',
      targetView: calmCheckInDone ? 'sleep-home' : 'mood-checkin',
      targetTab: calmCheckInDone ? 'practice' : 'home',
      completed: calmCheckInDone || sleepOrHabitDone,
      progressLabel: calmCheckInDone || sleepOrHabitDone ? 'Active today' : 'Waiting gently',
      badgeId: 'moon',
    },
  ];
}

export interface SpatialModeMeta {
  id: SpatialAudioMode;
  label: string;
  shortLabel: string;
  description: string;
}

export const SPATIAL_AUDIO_MODES: SpatialModeMeta[] = [
  {
    id: 'awareness-orbit',
    label: 'Awareness Orb',
    shortLabel: 'Awareness',
    description:
      'Living binaural bubble sweeps close across your brow, past each ear, over your crown, and deep behind your neck to anchor present-moment awareness.',
  },
  {
    id: 'stage-3d',
    label: 'Natural 3D Stage',
    shortLabel: '3D Stage',
    description:
      'Places owls overhead, frogs and crickets along the meadow rim, and singing bowls gliding in slow calming arcs with real depth.',
  },
  {
    id: 'swirl-360',
    label: 'Gentle 360° Swirl',
    shortLabel: '360° Swirl',
    description:
      'Rotates active stems smoothly in a full binaural 360-degree halo with front-to-back ear warmth for deep 8D immersion.',
  },
  {
    id: 'warm-drift',
    label: 'Warm Room Drift',
    shortLabel: 'Warm Drift',
    description:
      'Soft forward horizon sway paired with lush acoustic room reflections—gentle for sleep and speaker listening.',
  },
];

export interface SpatialNodePosition {
  x: number; // +right / -left
  y: number; // +above / -below
  z: number; // -front / +behind (Web Audio listener faces -Z)
  azimuthDeg: number; // 0 = front, +90 = right, +-180 = back, -90 = left
  distance: number;
  radarX: number; // normalized [-1..1] for top-down radar (+right)
  radarY: number; // normalized [-1..1] for top-down radar (-front/up, +back/down)
}

interface StageAnchor {
  baseDeg: number;
  elevation: number;
  radius: number;
  swayDeg: number;
  periodSec: number;
}

const STAGE_ANCHORS: Record<string, StageAnchor> = {
  rain: { baseDeg: -38, elevation: 0.55, radius: 1.45, swayDeg: 28, periodSec: 22 },
  thunder: { baseDeg: 135, elevation: 0.72, radius: 2.15, swayDeg: 45, periodSec: 32 },
  frogs: { baseDeg: -115, elevation: -0.35, radius: 1.75, swayDeg: 24, periodSec: 19 },
  crickets: { baseDeg: 108, elevation: -0.18, radius: 1.65, swayDeg: 32, periodSec: 17 },
  owls: { baseDeg: 58, elevation: 0.85, radius: 1.95, swayDeg: 36, periodSec: 26 },
  wind: { baseDeg: -65, elevation: 0.42, radius: 1.7, swayDeg: 68, periodSec: 21 },
  water: { baseDeg: 42, elevation: -0.22, radius: 1.5, swayDeg: 24, periodSec: 24 },
  ocean: { baseDeg: 0, elevation: -0.12, radius: 1.75, swayDeg: 55, periodSec: 20 },
  forest: { baseDeg: -145, elevation: 0.35, radius: 1.85, swayDeg: 40, periodSec: 27 },
  fireplace: { baseDeg: -26, elevation: -0.3, radius: 1.25, swayDeg: 14, periodSec: 25 },
  bowls: { baseDeg: 0, elevation: 0.16, radius: 1.45, swayDeg: 180, periodSec: 22 },
  instrumental: { baseDeg: 24, elevation: 0.12, radius: 1.55, swayDeg: 180, periodSec: 28 },
  kalimba: { baseDeg: -42, elevation: 0.18, radius: 1.38, swayDeg: 58, periodSec: 21 },
  kora: { baseDeg: 46, elevation: 0.24, radius: 1.48, swayDeg: 64, periodSec: 25 },
  balafon: { baseDeg: -16, elevation: -0.06, radius: 1.42, swayDeg: 40, periodSec: 23 },
  flute: { baseDeg: -56, elevation: 0.34, radius: 1.44, swayDeg: 46, periodSec: 24 },
  oud: { baseDeg: 62, elevation: 0.14, radius: 1.46, swayDeg: 48, periodSec: 26 },
  udu: { baseDeg: 14, elevation: -0.32, radius: 1.28, swayDeg: 22, periodSec: 28 },
  night: { baseDeg: 180, elevation: 0.25, radius: 1.85, swayDeg: 50, periodSec: 30 },
  __pureTone__: { baseDeg: 0, elevation: 0.28, radius: 1.35, swayDeg: 120, periodSec: 24 },
  __breathCue__: { baseDeg: 0, elevation: 0.22, radius: 1.2, swayDeg: 55, periodSec: 16 },
  __breathTick__: { baseDeg: 28, elevation: 0.1, radius: 1.25, swayDeg: 65, periodSec: 12 },
  __voiceHalo__: { baseDeg: 0, elevation: 0.08, radius: 1.05, swayDeg: 12, periodSec: 20 },
};

function normalizeDegSigned(deg: number): number {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  if (d === -180) d = 180;
  return d;
}

export function computeSpatialPosition(
  sourceId: string,
  stemIndex: number,
  totalStems: number,
  elapsedSec: number,
  mode: SpatialAudioMode,
  enabled: boolean
): SpatialNodePosition {
  if (!enabled) {
    return {
      x: 0,
      y: 0,
      z: -1,
      azimuthDeg: 0,
      distance: 1,
      radarX: 0,
      radarY: -0.42,
    };
  }

  const safeCount = Math.max(1, totalStems);
  const safeIdx = Math.max(0, stemIndex);
  const t = Math.max(0, elapsedSec);

  let azimuthDeg = 0;
  let elevation = 0;
  let radius = 1.5;

  if (mode === 'awareness-orbit') {
    // Signature spiritual awareness bubble: intentional figure-8 / crown-to-horizon sweep
    // that breathes close past your ear/brow (~0.72) and dissolves far behind your neck (~2.25)
    const slotOffset = (safeIdx / safeCount) * 360;
    const period = 12.5 + (safeIdx % 3) * 2.2;
    const phase = (t / period) * Math.PI * 2 + (safeIdx * 2 * Math.PI) / safeCount;
    const rawDeg = slotOffset + (t / period) * 360 + Math.sin(phase * 0.5) * 18;
    azimuthDeg = normalizeDegSigned(rawDeg);
    elevation = 0.22 + Math.sin(phase * 2) * 0.48;
    radius = 1.48 - Math.cos(phase) * 0.72; // 0.76 intimate front ↔ 2.20 deep back horizon
  } else if (mode === 'swirl-360') {
    const slotOffset = (safeIdx / safeCount) * 360;
    const period = 13.5 + (safeIdx % 3) * 2.6;
    const rawDeg = slotOffset + (t / period) * 360;
    azimuthDeg = normalizeDegSigned(rawDeg);
    elevation = Math.sin(t * 0.45 + safeIdx * 1.1) * 0.42;
    radius = 1.42 + ((safeIdx % 3) * 0.16) + Math.sin(t * 0.32 + safeIdx) * 0.28;
  } else if (mode === 'warm-drift') {
    const spread = safeCount > 1 ? ((safeIdx / (safeCount - 1)) - 0.5) * 64 : 0;
    const sway = Math.sin((t / 14) * Math.PI * 2 + safeIdx * 1.3) * 38;
    azimuthDeg = normalizeDegSigned(spread + sway);
    elevation = 0.08 + Math.cos(t * 0.28 + safeIdx) * 0.14;
    radius = 1.35 + (safeIdx % 2) * 0.22;
  } else {
    // 'stage-3d' — curated spatial soundstage with wider living motion
    const anchor = STAGE_ANCHORS[sourceId] || {
      baseDeg: ((safeIdx / safeCount) * 300) - 150,
      elevation: 0.15,
      radius: 1.6,
      swayDeg: 58,
      periodSec: 18,
    };
    if (anchor.swayDeg >= 175) {
      // Orbiting harmonic instruments (bowls, harmonium) glide noticeably around head
      const raw = anchor.baseDeg + (t / (anchor.periodSec * 0.78)) * 360 + safeIdx * 40;
      azimuthDeg = normalizeDegSigned(raw);
    } else {
      const liveSway = Math.max(42, Math.min(92, anchor.swayDeg * 1.45));
      const sway =
        Math.sin((t / (anchor.periodSec * 0.8)) * Math.PI * 2 + safeIdx * 0.9) * liveSway;
      azimuthDeg = normalizeDegSigned(anchor.baseDeg + sway);
    }
    elevation = anchor.elevation + Math.sin(t * 0.34 + safeIdx) * 0.14;
    radius = Math.max(0.95, anchor.radius + Math.sin(t * 0.24 + safeIdx * 1.2) * 0.25);
  }

  const rad = (azimuthDeg * Math.PI) / 180;
  // Web Audio listener faces -Z, +X is right, +Y is up
  const x = Number((Math.sin(rad) * radius).toFixed(4));
  const z = Number((-Math.cos(rad) * radius).toFixed(4));
  const y = Number(elevation.toFixed(4));

  // Normalize into [-1..1] unit circle scaled cleanly by radius (max ~2.25)
  const normScale = Math.min(0.92, Math.max(0.38, radius / 2.3));
  const radarX = Number((Math.sin(rad) * normScale).toFixed(4));
  const radarY = Number((-Math.cos(rad) * normScale).toFixed(4));

  return {
    x,
    y,
    z,
    azimuthDeg: Math.round(azimuthDeg),
    distance: Number(radius.toFixed(2)),
    radarX,
    radarY,
  };
}

export type AuroraThemeId =
  | 'waves'
  | 'rain'
  | 'classic'
  | 'night'
  | 'breath'
  | 'meditation'
  | 'yoga'
  | 'sleep';

export interface AuroraPaletteSpec {
  id: AuroraThemeId;
  label: string;
  baseHex: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
}

export const AURORA_PALETTES: Record<AuroraThemeId, AuroraPaletteSpec> = {
  breath: {
    id: 'breath',
    label: 'Sapphire Breath',
    baseHex: '#0A3B8E',
    primaryHex: '#186ED4',
    secondaryHex: '#0E4DA4',
    accentHex: '#3B97F2',
  },
  waves: {
    id: 'waves',
    label: 'Waves',
    baseHex: '#0B52B8',
    primaryHex: '#0EA5E9',
    secondaryHex: '#2563EB',
    accentHex: '#22D3EE',
  },
  rain: {
    id: 'rain',
    label: 'Rain',
    baseHex: '#3730A3',
    primaryHex: '#6366F1',
    secondaryHex: '#0284C7',
    accentHex: '#A78BFA',
  },
  classic: {
    id: 'classic',
    label: 'Classic',
    baseHex: '#831843',
    primaryHex: '#E84A93',
    secondaryHex: '#9333EA',
    accentHex: '#FB923C',
  },
  night: {
    id: 'night',
    label: 'Night Meadow',
    baseHex: '#0F172A',
    primaryHex: '#312E81',
    secondaryHex: '#4C1D95',
    accentHex: '#2DD4BF',
  },
  meditation: {
    id: 'meditation',
    label: 'Aurora Stillness',
    baseHex: '#2E1065',
    primaryHex: '#6D28D9',
    secondaryHex: '#0D9488',
    accentHex: '#C084FC',
  },
  yoga: {
    id: 'yoga',
    label: 'Studio Flow',
    baseHex: '#312E81',
    primaryHex: '#5E4CE6',
    secondaryHex: '#059669',
    accentHex: '#F472B6',
  },
  sleep: {
    id: 'sleep',
    label: 'Midnight Drift',
    baseHex: '#090D1E',
    primaryHex: '#1E1B4B',
    secondaryHex: '#0E7490',
    accentHex: '#818CF8',
  },
};

export function computeBreathVisualIntensity(
  phase: BreathingPhaseName,
  progress01: number
): number {
  const p = Math.max(0, Math.min(1, progress01));
  const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  if (phase === 'inhale') {
    return Number((0.25 + eased * 0.75).toFixed(4));
  }
  if (phase === 'hold') {
    return 1.0;
  }
  if (phase === 'exhale') {
    return Number((1.0 - eased * 0.75).toFixed(4));
  }
  return 0.25;
}

export function cycleWorldIndex(currentIndex: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  const safeCurrent = Number.isFinite(currentIndex) ? Math.trunc(currentIndex) : 0;
  const safeDelta = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  return (((safeCurrent + safeDelta) % count) + count) % count;
}

export interface GoalProgressSummary {
  completedSteps: number;
  totalSteps: number;
  progressPct: number;
  isAccomplished: boolean;
}

export function computeGoalProgress(
  goal: Pick<PersonalGoal, 'steps' | 'status'>
): GoalProgressSummary {
  const totalSteps = goal.steps.length;
  const completedSteps = goal.steps.filter((s) => s.completed).length;
  if (goal.status === 'accomplished') {
    return {
      completedSteps,
      totalSteps,
      progressPct: 100,
      isAccomplished: true,
    };
  }
  const progressPct =
    totalSteps === 0 ? 0 : Math.min(100, Math.round((completedSteps / totalSteps) * 100));
  return {
    completedSteps,
    totalSteps,
    progressPct,
    isAccomplished: false,
  };
}

export interface EvaluatedVideoLesson extends GuidedVideoLesson {
  unlocked: boolean;
  watched: boolean;
  remainingPoints: number;
  progressPct: number;
}

export function evaluateVideoUnlocks(
  lessons: GuidedVideoLesson[],
  currentPoints: number,
  watchedVideoIds: string[] = []
): EvaluatedVideoLesson[] {
  const safePts = Math.max(0, Math.round(currentPoints));
  return lessons.map((lesson) => {
    const unlocked = safePts >= lesson.minPointsToUnlock;
    const remainingPoints = Math.max(0, lesson.minPointsToUnlock - safePts);
    const progressPct =
      lesson.minPointsToUnlock <= 0
        ? 100
        : Math.min(100, Math.round((safePts / lesson.minPointsToUnlock) * 100));
    return {
      ...lesson,
      unlocked,
      watched: watchedVideoIds.includes(lesson.id),
      remainingPoints,
      progressPct,
    };
  });
}

export interface EvaluatedFeatureUnlock extends UnlockableFeatureSpec {
  unlocked: boolean;
  remainingPoints: number;
  progressPct: number;
}

export function evaluateFeatureUnlocks(
  features: UnlockableFeatureSpec[],
  currentPoints: number
): EvaluatedFeatureUnlock[] {
  const safePts = Math.max(0, Math.round(currentPoints));
  return features.map((feature) => {
    const unlocked = safePts >= feature.minPointsToUnlock;
    const remainingPoints = Math.max(0, feature.minPointsToUnlock - safePts);
    const progressPct =
      feature.minPointsToUnlock <= 0
        ? 100
        : Math.min(100, Math.round((safePts / feature.minPointsToUnlock) * 100));
    return {
      ...feature,
      unlocked,
      remainingPoints,
      progressPct,
    };
  });
}

export interface NextUnlockPreview {
  kind: 'video' | 'feature';
  id: string;
  title: string;
  remainingPoints: number;
  targetPoints: number;
  progressPct: number;
}

export function getNextUnlockPreview(
  lessons: GuidedVideoLesson[],
  features: UnlockableFeatureSpec[],
  currentPoints: number
): NextUnlockPreview | null {
  const safePts = Math.max(0, Math.round(currentPoints));
  const lockedCandidates: NextUnlockPreview[] = [
    ...lessons
      .filter((l) => safePts < l.minPointsToUnlock)
      .map((l) => ({
        kind: 'video' as const,
        id: l.id,
        title: l.title,
        remainingPoints: l.minPointsToUnlock - safePts,
        targetPoints: l.minPointsToUnlock,
        progressPct: Math.min(100, Math.round((safePts / l.minPointsToUnlock) * 100)),
      })),
    ...features
      .filter((f) => safePts < f.minPointsToUnlock)
      .map((f) => ({
        kind: 'feature' as const,
        id: f.id,
        title: f.title,
        remainingPoints: f.minPointsToUnlock - safePts,
        targetPoints: f.minPointsToUnlock,
        progressPct: Math.min(100, Math.round((safePts / f.minPointsToUnlock) * 100)),
      })),
  ];

  if (lockedCandidates.length === 0) return null;
  lockedCandidates.sort((a, b) => a.remainingPoints - b.remainingPoints);
  return lockedCandidates[0];
}

export function formatJournalMarkdownExport(
  entries: JournalEntry[],
  goals: PersonalGoal[],
  profileName = 'Friend'
): string {
  const goalMap = new Map(goals.map((g) => [g.id, g.title]));
  const lines: string[] = [
    `# Udo Life Chronicle — ${profileName}`,
    `Exported ${new Date().toISOString().slice(0, 10)}`,
    '',
    '## Personal Goals',
    '',
  ];

  if (goals.length === 0) {
    lines.push('_No personal goals recorded yet._', '');
  } else {
    for (const goal of goals) {
      const stats = computeGoalProgress(goal);
      lines.push(
        `### ${goal.title} (${goal.status === 'accomplished' ? 'Accomplished' : `${stats.progressPct}%`})`
      );
      lines.push(`- Category: ${goal.category}${goal.targetDate ? ` · Target: ${goal.targetDate}` : ''}`);
      if (goal.why) lines.push(`- Why: ${goal.why}`);
      for (const step of goal.steps) {
        lines.push(`- [${step.completed ? 'x' : ' '}] ${step.title}`);
      }
      lines.push('');
    }
  }

  lines.push('## Life Journal Entries', '');
  const sorted = [...entries].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  if (sorted.length === 0) {
    lines.push('_No journal entries recorded yet._', '');
  } else {
    for (const entry of sorted) {
      const dateLabel = entry.createdAt.slice(0, 10);
      const linkedTitle = entry.linkedGoalId ? goalMap.get(entry.linkedGoalId) : undefined;
      lines.push(`### ${entry.title} (${dateLabel})`);
      lines.push(
        `- Notebook: ${entry.notebook || 'freeform'} · Mood: ${entry.mood}${
          entry.momentType ? ` · Moment: ${entry.momentType}` : ''
        }${linkedTitle ? ` · Goal: ${linkedTitle}` : ''}`
      );
      if (entry.promptUsed) lines.push(`> Prompt: ${entry.promptUsed}`);
      lines.push('');
      lines.push(entry.body);
      if (entry.tags.length > 0) {
        lines.push('', `Tags: ${entry.tags.join(', ')}`);
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}

export const DEFAULT_OPEN_SOURCE_DONATION_URL = 'https://opencollective.com/udo-sanctuary';

export function validateDonationUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter a donation or sponsor URL.' };
  }
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'https:') {
      return { valid: false, error: 'Donation link must use a secure https:// address.' };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { valid: false, error: 'Please enter a valid domain name (e.g. opencollective.com).' };
    }
    return { valid: true, normalizedUrl: parsed.toString() };
  } catch {
    return { valid: false, error: 'Please enter a valid web link (e.g. https://ko-fi.com/udo).' };
  }
}

export function buildReminderNotificationContent(
  kind: 'daily' | 'session' | 'habit',
  discreetLockScreen: boolean
): { title: string; body: string } {
  if (discreetLockScreen) {
    if (kind === 'habit') {
      return {
        title: 'Udo · Quiet Check-In',
        body: 'Time for a brief evening pause and gentle reflection.',
      };
    }
    if (kind === 'session') {
      return {
        title: 'Udo Sanctuary',
        body: 'A calm five-minute space is ready whenever you are.',
      };
    }
    return {
      title: 'Udo · Quiet Pause',
      body: 'Take three slow, unhurried breaths today.',
    };
  }

  if (kind === 'habit') {
    return {
      title: 'Udo · Habit Check-In',
      body: 'Log your daily habit reflection or craving support check-in.',
    };
  }
  if (kind === 'session') {
    return {
      title: 'Udo · Guided Practice',
      body: 'Your scheduled breathing, yoga, or meditation session is ready.',
    };
  }
  return {
    title: 'Udo · Daily Calm & Journal',
    body: 'Pause for a quick breath and capture a moment in your life journal.',
  };
}

export function parseReminderTimeHHMM(timeStr: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec((timeStr || '').trim());
  if (!match) return { hour: 8, minute: 30 };
  const hour = Math.max(0, Math.min(23, Number(match[1])));
  const minute = Math.max(0, Math.min(59, Number(match[2])));
  return { hour, minute };
}

export function validateAndParseBackupPayload(rawJson: string): {
  valid: boolean;
  data?: SanctuaryBackupEnvelope;
  summary?: {
    journals: number;
    goals: number;
    sessions: number;
    habits: number;
    mixes: number;
  };
  error?: string;
} {
  if (!rawJson.trim()) {
    return { valid: false, error: 'Selected backup file is empty.' };
  }
  try {
    const parsed = JSON.parse(rawJson) as Partial<SanctuaryBackupEnvelope>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { valid: false, error: 'Backup file format is invalid.' };
    }
    if (!parsed.profile || typeof parsed.profile.name !== 'string') {
      return { valid: false, error: 'Backup file is missing Udo sanctuary profile data.' };
    }
    const journalEntries = Array.isArray(parsed.journalEntries) ? parsed.journalEntries : [];
    const personalGoals = Array.isArray(parsed.personalGoals) ? parsed.personalGoals : [];
    const completedSessions = Array.isArray(parsed.completedSessions) ? parsed.completedSessions : [];
    const habits = Array.isArray(parsed.habits) ? parsed.habits : [];
    const savedMixes = Array.isArray(parsed.savedMixes) ? parsed.savedMixes : [];

    const data: SanctuaryBackupEnvelope = {
      schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      profile: {
        ...parsed.profile,
        onboarded: true,
      },
      preferences: parsed.preferences as SanctuaryBackupEnvelope['preferences'],
      habits,
      personalGoals,
      watchedVideoIds: Array.isArray(parsed.watchedVideoIds) ? parsed.watchedVideoIds : [],
      journalEntries,
      completedSessions,
      savedMixes,
      affirmations: Array.isArray(parsed.affirmations) ? parsed.affirmations : [],
    };

    return {
      valid: true,
      data,
      summary: {
        journals: journalEntries.length,
        goals: personalGoals.length,
        sessions: completedSessions.length,
        habits: habits.length,
        mixes: savedMixes.length,
      },
    };
  } catch {
    return { valid: false, error: 'Could not read backup file. Ensure it is a valid Udo JSON export.' };
  }
}

export function clampTourStepIndex(index: number, totalSteps: number): number {
  if (totalSteps <= 0) return 0;
  return Math.max(0, Math.min(totalSteps - 1, Math.floor(index)));
}

export interface GlossarySearchableItem {
  term: string;
  category: string;
  plainMeaning: string;
  whereSeen: string;
}

export function filterGlossaryTerms<T extends GlossarySearchableItem>(
  terms: T[],
  query: string,
  category: string = 'All'
): T[] {
  const normalizedCategory = category.trim().toLowerCase();
  const normalizedQuery = query.trim().toLowerCase();

  return terms.filter((entry) => {
    const matchesCategory =
      !normalizedCategory ||
      normalizedCategory === 'all' ||
      entry.category.toLowerCase() === normalizedCategory;
    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;
    return (
      entry.term.toLowerCase().includes(normalizedQuery) ||
      entry.plainMeaning.toLowerCase().includes(normalizedQuery) ||
      entry.whereSeen.toLowerCase().includes(normalizedQuery) ||
      entry.category.toLowerCase().includes(normalizedQuery)
    );
  });
}

export interface SpotlightRectInput {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface SpotlightCardPlacement {
  mode: 'above' | 'below' | 'center';
  top: number;
  left: number;
  width: number;
}

export function computeSpotlightCardPosition(params: {
  target: SpotlightRectInput | null;
  viewportWidth: number;
  viewportHeight: number;
  estimatedCardHeight?: number;
  bottomSafeOffset?: number;
  topSafeOffset?: number;
  margin?: number;
}): SpotlightCardPlacement {
  const margin = params.margin ?? 16;
  const cardHeight = params.estimatedCardHeight ?? 232;
  const maxCardWidth = Math.min(392, Math.max(260, params.viewportWidth - margin * 2));
  const centeredLeft = Math.round((params.viewportWidth - maxCardWidth) / 2);

  if (!params.target || params.target.width <= 0 || params.target.height <= 0) {
    return {
      mode: 'center',
      top: Math.max(margin, Math.round((params.viewportHeight - cardHeight) / 2)),
      left: centeredLeft,
      width: maxCardWidth,
    };
  }

  const topSafe = params.topSafeOffset ?? margin;
  const bottomSafe = params.bottomSafeOffset ?? margin;
  const spaceAbove = params.target.top - topSafe - 14;
  const spaceBelow =
    params.viewportHeight - bottomSafe - (params.target.top + params.target.height) - 14;

  // Prefer horizontal alignment near target on wide screens, centered on mobile
  const isWide = params.viewportWidth >= 1024;
  let left = centeredLeft;
  if (isWide) {
    const targetRight = params.target.left + params.target.width;
    if (params.target.left < params.viewportWidth * 0.3 && targetRight + 24 + maxCardWidth <= params.viewportWidth - margin) {
      // Desktop sidebar item: float right next to it
      left = Math.round(targetRight + 24);
      const alignedTop = Math.max(
        topSafe,
        Math.min(
          params.viewportHeight - bottomSafe - cardHeight,
          Math.round(params.target.top - 12)
        )
      );
      return { mode: 'below', top: alignedTop, left, width: maxCardWidth };
    }
    left = Math.max(
      margin,
      Math.min(params.viewportWidth - maxCardWidth - margin, Math.round(params.target.left))
    );
  }

  if (spaceBelow >= cardHeight || (spaceBelow >= spaceAbove && spaceBelow >= 170)) {
    const rawTop = params.target.top + params.target.height + 14;
    const clampedTop = Math.max(
      topSafe,
      Math.min(params.viewportHeight - bottomSafe - cardHeight, Math.round(rawTop))
    );
    return { mode: 'below', top: clampedTop, left, width: maxCardWidth };
  }

  if (spaceAbove >= 160) {
    const rawTop = params.target.top - 14 - cardHeight;
    const clampedTop = Math.max(
      topSafe,
      Math.min(params.viewportHeight - bottomSafe - cardHeight, Math.round(rawTop))
    );
    return { mode: 'above', top: clampedTop, left, width: maxCardWidth };
  }

  return {
    mode: 'center',
    top: Math.max(topSafe, Math.round((params.viewportHeight - cardHeight) / 2)),
    left: centeredLeft,
    width: maxCardWidth,
  };
}

/**
 * Computes the nearest clamped carousel slide index given a horizontal scroll offset and slide stride.
 */
export function computeNearestCarouselIndex(
  scrollLeft: number,
  slideStride: number,
  totalSlides: number
): number {
  if (!Number.isFinite(totalSlides) || totalSlides <= 1) return 0;
  if (!Number.isFinite(slideStride) || slideStride <= 0) return 0;
  const safeScroll = Number.isFinite(scrollLeft) ? Math.max(0, scrollLeft) : 0;
  const rawIndex = Math.round(safeScroll / slideStride);
  return Math.max(0, Math.min(totalSlides - 1, rawIndex));
}

/**
 * Calm cubic ease-out curve clamped strictly to [0, 1].
 */
export function computeEaseOutCubic(progress: number): number {
  if (!Number.isFinite(progress)) return 0;
  const t = Math.max(0, Math.min(1, progress));
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Resolves an animated integer counter value for a normalized progress [0, 1],
 * immediately snapping to the target when reduced motion is enabled or complete.
 */
export function computeAnimatedCountValue(
  target: number,
  progress: number,
  reducedMotion = false
): number {
  const safeTarget = Number.isFinite(target) ? Math.round(target) : 0;
  if (reducedMotion || !Number.isFinite(progress) || progress >= 1) {
    return safeTarget;
  }
  if (progress <= 0) return 0;
  return Math.round(safeTarget * computeEaseOutCubic(progress));
}

/**
 * Combines the user's in-app accessibility toggle with the OS prefers-reduced-motion setting.
 */
export function resolveShouldReduceMotion(
  inAppReducedMotion: boolean,
  systemReducedMotion: boolean
): boolean {
  return Boolean(inAppReducedMotion || systemReducedMotion);
}

/**
 * Computes safe coordinates and diameter for a subtle tactile press ripple inside an element rect.
 */
export function computeRippleOrigin(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number }
): { x: number; y: number; size: number } {
  const w = Math.max(1, Number.isFinite(rect.width) ? rect.width : 1);
  const h = Math.max(1, Number.isFinite(rect.height) ? rect.height : 1);
  const rawX = Number.isFinite(clientX) ? clientX - rect.left : w / 2;
  const rawY = Number.isFinite(clientY) ? clientY - rect.top : h / 2;
  const x = Math.max(0, Math.min(w, rawX));
  const y = Math.max(0, Math.min(h, rawY));
  const size = Math.round(Math.max(w, h) * 1.45);
  return { x, y, size };
}

export const PRIMARY_TAB_ORDER = ['home', 'explore', 'practice', 'progress', 'profile'] as const;
export type TabTransitionDirection = -1 | 0 | 1;

/**
 * Returns the 0-based spatial position of a primary tab, or -1 if unknown.
 */
export function getTabIndex(tab: string): number {
  return (PRIMARY_TAB_ORDER as readonly string[]).indexOf(tab);
}

/**
 * Computes signed navigation direction between two primary tabs:
 * +1 moving right, -1 moving left, 0 staying within the same tab (sub-view drill-down).
 */
export function computeTabTransitionDirection(
  prevTab: string,
  nextTab: string
): TabTransitionDirection {
  const prevIdx = getTabIndex(prevTab);
  const nextIdx = getTabIndex(nextTab);
  if (prevIdx < 0 || nextIdx < 0 || prevIdx === nextIdx) return 0;
  return nextIdx > prevIdx ? 1 : -1;
}

/**
 * Resolves compositor-only horizontal/vertical offsets and subtle scale settle
 * for directional tab transitions while snapping cleanly under Reduced Motion.
 */
export function computeDirectionalSlideOffsets(
  direction: TabTransitionDirection,
  isMobile: boolean,
  reducedMotion = false
): {
  enterX: number;
  exitX: number;
  enterY: number;
  exitY: number;
  enterScale: number;
  headingOffsetX: number;
} {
  if (reducedMotion) {
    return { enterX: 0, exitX: 0, enterY: 0, exitY: 0, enterScale: 1, headingOffsetX: 0 };
  }
  if (direction === 0) {
    return { enterX: 0, exitX: 0, enterY: 10, exitY: -6, enterScale: 0.992, headingOffsetX: 0 };
  }
  const distance = isMobile ? 32 : 44;
  const headingDistance = isMobile ? 14 : 18;
  return {
    enterX: direction * distance,
    exitX: direction * -Math.round(distance * 0.72),
    enterY: 0,
    exitY: 0,
    enterScale: 0.985,
    headingOffsetX: direction * headingDistance,
  };
}





