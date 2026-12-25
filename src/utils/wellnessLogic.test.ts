import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AURORA_PALETTES,
  AuroraThemeId,
  buildAffirmationSentence,
  buildBreathingEncouragementPlan,
  buildReminderNotificationContent,
  calculateHabitJourneyDays,
  calculateMindfulRhythm,
  calculateProgressSummary,
  calculateWeeklyActivityBars,
  calculateZodiacAndElement,
  clampTourStepIndex,
  computeAnimatedCountValue,
  computeBreathVisualIntensity,
  computeBreathingFrameMetrics,
  computeDirectionalSlideOffsets,
  computeEaseOutCubic,
  computeGoalProgress,
  computeNearestCarouselIndex,
  computeRippleOrigin,
  computeSpatialPosition,
  computeSpotlightCardPosition,
  computeTabTransitionDirection,
  countMindfulDays,
  cycleWorldIndex,
  deduplicateBySyncId,
  estimateSmokeFreeSavings,
  evaluateAudioTimerStep,
  evaluateDailyMissions,
  evaluateFeatureUnlocks,
  evaluateMilestones,
  evaluateSanctuaryStage,
  evaluateVideoUnlocks,
  filterGlossaryTerms,
  filterJournalEntries,
  findNewlyUnlockedMilestones,
  formatCurrencyValue,
  formatJournalMarkdownExport,
  formatTimeMMSS,
  getBreathingPhaseAtSecond,
  getCurrentWeekDays,
  getDailyRecommendation,
  getNextAlbumTrackIndex,
  getNextUnlockPreview,
  getSupportTiersForCurrency,
  getTabIndex,
  normalizeSavedMix,
  parseReminderTimeHHMM,
  pushRecentItem,
  resolveShouldReduceMotion,
  toggleIdInList,
  validateAccountForm,
  validateAndParseBackupPayload,
  validateDonationUrl,
} from './wellnessLogic';
import {
  buildRosePetalSpecs,
  computeStaggeredPetalOpen,
  getRosePetalPalette,
  projectRosePetals,
  projectRoseSepals,
} from './roseGeometry';
import {
  AudioAlbum,
  BreathingPattern,
  CompletedSession,
  GuidedVideoLesson,
  HabitPlan,
  JournalEntry,
  PersonalGoal,
  SavedSoundMix,
  UnlockableFeatureSpec,
} from '../types/wellness';

const boxPattern: BreathingPattern = {
  id: 'box',
  title: 'Box Breathing',
  category: 'Calm',
  level: 'Beginner',
  defaultMinutes: 3,
  purpose: 'Calm balance',
  limitations: 'Not a medical treatment',
  suitability: 'Beginners',
  instructions: [],
  safetyNote: 'Stay comfortable',
  timings: { inhale: 4, hold: 4, exhale: 4, holdAfter: 4 },
};

test('getBreathingPhaseAtSecond tracks phases and supports no-hold alternative', () => {
  const p1 = getBreathingPhaseAtSecond(boxPattern, 1.5);
  assert.equal(p1.phase, 'inhale');
  assert.equal(p1.cycleNumber, 1);

  const p2 = getBreathingPhaseAtSecond(boxPattern, 5);
  assert.equal(p2.phase, 'hold');

  // With no-hold alternative enabled, second 5 falls inside exhale
  const pNoHold = getBreathingPhaseAtSecond(boxPattern, 5, true);
  assert.equal(pNoHold.phase, 'exhale');
});

test('getDailyRecommendation prioritizes craving support when experiencing a craving', () => {
  const rec = getDailyRecommendation('craving', ['Relaxation'], 'Beginner');
  assert.equal(rec.studio, 'Habit');
  assert.equal(rec.targetId, 'craving-support');
});

test('calculateHabitJourneyDays preserves total history while tracking post-setback days', () => {
  const result = calculateHabitJourneyDays(
    {
      startDate: '2026-11-20',
      setbacks: [{ id: 's1', date: '2026-11-28', trigger: 'Work', reflection: 'Stressful evening', nextStep: 'Walk' }],
      checkInDates: ['2026-11-29', '2026-11-30'],
    },
    '2026-12-04'
  );
  assert.equal(result.totalDaysElapsed, 14);
  assert.equal(result.daysSinceLastReset, 6);
  assert.equal(result.mindfulCheckIns, 2);
});

test('estimateSmokeFreeSavings computes estimate accurately in NGN', () => {
  const plan: HabitPlan = {
    id: 'h1',
    category: 'Smoking',
    title: 'Smoke-Free Living',
    goalMode: 'quit',
    goal: 'Breathe freely',
    startDate: '2026-11-24',
    motivation: 'Energy',
    approach: 'Fresh start',
    copingStrategy: 'Walk',
    smokingBaseline: {
      cigarettesPerDay: 10,
      costPerPack: 2000,
      cigarettesPerPack: 20,
      currency: 'NGN',
    },
    checkInDates: [],
    setbacks: [],
    cravingReflections: [],
  };
  const est = estimateSmokeFreeSavings(plan, '2026-12-04');
  assert.ok(est);
  assert.equal(est.cigarettesAvoidedEstimate, 100);
  assert.equal(est.estimatedSaved, 10000);
  assert.equal(formatCurrencyValue(est.estimatedSaved, 'NGN'), '₦10,000');
});

test('deduplicateBySyncId prevents duplicate records during offline sync', () => {
  const existing: CompletedSession[] = [
    { id: 's1', clientSyncId: 'sync-1', studio: 'Breathing', title: 'Box', durationMinutes: 3, completedAt: '2026-12-04' },
  ];
  const incoming: CompletedSession[] = [
    { id: 's1-dup', clientSyncId: 'sync-1', studio: 'Breathing', title: 'Box', durationMinutes: 3, completedAt: '2026-12-04' },
    { id: 's2', clientSyncId: 'sync-2', studio: 'Yoga', title: 'Hatha', durationMinutes: 10, completedAt: '2026-12-04' },
  ];
  const merged = deduplicateBySyncId(existing, incoming);
  assert.equal(merged.length, 2);
});

test('filterJournalEntries sorts newest first and matches query and mood', () => {
  const entries: JournalEntry[] = [
    { id: '1', createdAt: '2026-12-01T10:00:00Z', mood: 'calm', title: 'Morning walk', body: 'Quiet air', tags: ['nature'] },
    { id: '2', createdAt: '2026-12-03T10:00:00Z', mood: 'stressed', title: 'Work rush', body: 'Used box breathing', tags: ['breath'] },
  ];
  const filtered = filterJournalEntries(entries, 'breathing', 'all');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, '2');
});

test('calculateProgressSummary aggregates session minutes per studio', () => {
  const sessions: CompletedSession[] = [
    { id: '1', studio: 'Breathing', title: 'Box', durationMinutes: 5, completedAt: '2026-12-04' },
    { id: '2', studio: 'Yoga', title: 'Hatha', durationMinutes: 15, completedAt: '2026-12-04' },
  ];
  const summary = calculateProgressSummary(sessions);
  assert.equal(summary.totalSessions, 2);
  assert.equal(summary.totalMinutes, 20);
  assert.equal(summary.byStudio.Breathing, 5);
  assert.equal(summary.byStudio.Yoga, 15);
});

test('validateAccountForm enforces valid email, password length, age confirmation, and terms', () => {
  assert.equal(validateAccountForm('bad-email', '123456', true, true).valid, false);
  assert.equal(validateAccountForm('maya@example.com', '123', true, true).valid, false);
  assert.equal(validateAccountForm('maya@example.com', '123456', true, false).valid, false);
  assert.equal(validateAccountForm('maya@example.com', '123456', false, true).valid, false);
  assert.equal(validateAccountForm('maya@example.com', '123456', true, true).valid, true);
});

test('formatTimeMMSS formats seconds with zero padding', () => {
  assert.equal(formatTimeMMSS(65), '01:05');
  assert.equal(formatTimeMMSS(0), '00:00');
});

test('normalizeSavedMix handles 6+ layer mixes and migrates legacy 2-layer mixes', () => {
  const modern: SavedSoundMix = {
    id: 'm6',
    name: 'Marsh Night',
    layers: [
      { id: 'rain', volume: 0.7 },
      { id: 'thunder', volume: 0.45 },
      { id: 'frogs', volume: 0.4 },
      { id: 'crickets', volume: 0.35 },
      { id: 'owls', volume: 0.25 },
      { id: 'bowls', volume: 0.3 },
    ],
    pureToneId: 'tone-528',
    pureToneVolume: 0.22,
    binauralId: 'delta-3',
    binauralVolume: 0.2,
    timerMinutes: 30,
  };
  const normModern = normalizeSavedMix(modern);
  assert.equal(normModern.layers.length, 6);
  assert.equal(normModern.pureToneId, 'tone-528');
  assert.equal(normModern.binauralId, 'delta-3');

  const legacy: SavedSoundMix = {
    id: 'old-mix',
    name: 'Old Rain',
    primaryId: 'rain',
    primaryVolume: 0.6,
    secondaryId: 'bowls',
    secondaryVolume: 0.4,
    binauralId: 'theta-6',
    binauralVolume: 0.25,
    timerMinutes: 15,
  };
  const normLegacy = normalizeSavedMix(legacy);
  assert.equal(normLegacy.layers.length, 2);
  assert.equal(normLegacy.layers[0].id, 'rain');
  assert.equal(normLegacy.layers[1].id, 'bowls');
});

test('getNextAlbumTrackIndex steps through tracks and respects loop option', () => {
  const album: Pick<AudioAlbum, 'tracks'> = {
    tracks: [
      { id: 't1', title: 'Track 1', description: '', durationMinutes: 10, layers: [{ id: 'rain', volume: 0.6 }] },
      { id: 't2', title: 'Track 2', description: '', durationMinutes: 12, layers: [{ id: 'night', volume: 0.6 }] },
    ],
  };
  assert.equal(getNextAlbumTrackIndex(album, 0, false), 1);
  assert.equal(getNextAlbumTrackIndex(album, 1, false), null);
  assert.equal(getNextAlbumTrackIndex(album, 1, true), 0);
});

test('filterJournalEntries filters by notebook and defaults legacy entries to freeform', () => {
  const entries: JournalEntry[] = [
    { id: '1', createdAt: '2026-12-01T10:00:00Z', mood: 'calm', title: 'Legacy Freeform', body: 'Open note', tags: [] },
    { id: '2', createdAt: '2026-12-02T10:00:00Z', notebook: 'gratitude', mood: 'happy', title: 'Small Joys', body: 'Warm tea', tags: ['joy'] },
    { id: '3', createdAt: '2026-12-03T10:00:00Z', notebook: 'sleep', mood: 'tired', title: 'Deep Sleep', body: 'Slept 7h', tags: ['rest'] },
  ];
  assert.equal(filterJournalEntries(entries, '', 'all', 'freeform').length, 1);
  assert.equal(filterJournalEntries(entries, '', 'all', 'gratitude')[0].id, '2');
  assert.equal(filterJournalEntries(entries, '', 'all', 'sleep')[0].id, '3');
});

test('getCurrentWeekDays returns Mon-Sun with accurate isToday flag', () => {
  // 2026-12-05 is a Saturday
  const week = getCurrentWeekDays('2026-12-05');
  assert.equal(week.length, 7);
  assert.equal(week[0].dayLabel, 'Mon');
  assert.equal(week[0].dateIso, '2026-11-30');
  assert.equal(week[5].dayLabel, 'Sat');
  assert.equal(week[5].dayOfMonth, 5);
  assert.equal(week[5].isToday, true);
  assert.equal(week[6].dayLabel, 'Sun');
  assert.equal(week[6].dateIso, '2026-12-06');
});

test('countMindfulDays counts unique dates across sessions, journals, and mood logs', () => {
  const days = countMindfulDays(
    [
      { completedAt: '2026-12-01T08:00:00Z' },
      { completedAt: '2026-12-01T21:00:00Z' },
      { completedAt: '2026-12-02T09:00:00Z' },
    ],
    [{ createdAt: '2026-12-02T20:00:00Z' }, { createdAt: '2026-12-04T07:00:00Z' }],
    [{ date: '2026-12-05' }]
  );
  assert.equal(days, 4);
});

test('toggleIdInList and pushRecentItem manage favorites and deduplicated recents', () => {
  const toggledOn = toggleIdInList(['a'], 'b');
  assert.deepEqual(toggledOn, ['b', 'a']);
  const toggledOff = toggleIdInList(toggledOn, 'a');
  assert.deepEqual(toggledOff, ['b']);

  const first = pushRecentItem(
    [],
    {
      id: 'album-1',
      kind: 'Album',
      title: 'Nocturnal Monsoon',
      subtitle: 'Sleep Album',
      targetView: 'sound-album-details',
      targetId: 'album-1',
    },
    '2026-12-05T00:00:00Z'
  );
  const movedToTop = pushRecentItem(
    [
      ...first,
      {
        id: 'med-1',
        kind: 'Meditation',
        title: 'Reset',
        subtitle: '5 min',
        targetView: 'meditation-details',
        targetId: 'med-1',
        playedAt: '2026-12-04T12:00:00Z',
      },
    ],
    {
      id: 'med-1',
      kind: 'Meditation',
      title: 'Reset',
      subtitle: '5 min',
      targetView: 'meditation-details',
      targetId: 'med-1',
    },
    '2026-12-05T01:00:00Z'
  );
  assert.equal(movedToTop.length, 2);
  assert.equal(movedToTop[0].id, 'med-1');
});

test('computeBreathingFrameMetrics smoothly expands on inhale and orbits across full cycle', () => {
  const start = computeBreathingFrameMetrics(boxPattern, 0);
  const midInhale = computeBreathingFrameMetrics(boxPattern, 2);
  const fullHold = computeBreathingFrameMetrics(boxPattern, 5);
  const endExhale = computeBreathingFrameMetrics(boxPattern, 11.99);

  assert.equal(start.phaseState.phase, 'inhale');
  assert.ok(midInhale.scale > start.scale);
  assert.ok(fullHold.scale > midInhale.scale);
  assert.ok(midInhale.bloom01 > start.bloom01);
  assert.ok(fullHold.bloom01 >= 0.98);
  assert.ok(endExhale.bloom01 < midInhale.bloom01);
  assert.equal(midInhale.petalRotateDeg, 0);
  assert.equal(endExhale.phaseState.phase, 'exhale');
  assert.ok(endExhale.orbitDeg > midInhale.orbitDeg);
});

test('calculateZodiacAndElement maps all four elements and verifies 18+ age accurately', () => {
  const pisces = calculateZodiacAndElement('1996-03-04', '2026-12-05');
  assert.ok(pisces);
  assert.equal(pisces.sign, 'Pisces');
  assert.equal(pisces.element, 'water');
  assert.equal(pisces.sanctuaryTitle, 'Ocean Aurora');
  assert.equal(pisces.isAdult, true);

  const taurus = calculateZodiacAndElement('1994-05-10', '2026-12-05');
  assert.equal(taurus?.sign, 'Taurus');
  assert.equal(taurus?.element, 'earth');

  const libra = calculateZodiacAndElement('1998-10-12', '2026-12-05');
  assert.equal(libra?.sign, 'Libra');
  assert.equal(libra?.element, 'air');

  const leo = calculateZodiacAndElement('1992-08-08', '2026-12-05');
  assert.equal(leo?.sign, 'Leo');
  assert.equal(leo?.element, 'fire');

  const minor = calculateZodiacAndElement('2010-04-15', '2026-12-05');
  assert.ok(minor);
  assert.equal(minor.isAdult, false);

  assert.equal(calculateZodiacAndElement('2026-02-31', '2026-12-05'), null);
  assert.equal(
    validateAccountForm('adaeze@example.com', '123456', true, true, '2010-04-15', true, '2026-12-05')
      .valid,
    false
  );
  assert.equal(
    validateAccountForm('jordan@example.com', '123456', true, true, '1996-03-04', true, '2026-12-05')
      .valid,
    true
  );
});

test('multi-currency catalog formats USD default and international equivalents cleanly', () => {
  assert.equal(formatCurrencyValue(15, 'USD'), '$15');
  assert.equal(formatCurrencyValue(14.5, 'EUR'), '€14.50');
  assert.equal(formatCurrencyValue(12, 'GBP'), '£12');
  assert.equal(formatCurrencyValue(750, 'JPY'), '¥750');
  assert.equal(getSupportTiersForCurrency('USD').monthlySupport, 5);
  assert.deepEqual(getSupportTiersForCurrency('EUR').oneTimeAmounts, [5, 14, 28]);
});

test('calculateMindfulRhythm bridges up to 2 missed grace days without breaking rhythm', () => {
  const rhythm = calculateMindfulRhythm(
    [
      { completedAt: '2026-12-04T09:00:00Z' },
      { completedAt: '2026-12-02T09:00:00Z' }, // Dec 3 skipped (1 grace pass)
      { completedAt: '2026-12-01T09:00:00Z' },
    ],
    [],
    [{ date: '2026-12-05' }],
    '2026-12-05'
  );
  assert.equal(rhythm.totalMindfulDays, 4);
  assert.equal(rhythm.currentRhythmDays, 4);
  assert.equal(rhythm.gracePassesUsedRecently, 1);
  assert.equal(rhythm.gracePassesRemaining, 1);
  assert.equal(rhythm.practicedToday, true);

  const morningRestBridge = calculateMindfulRhythm(
    [
      { completedAt: '2026-12-03T09:00:00Z' },
      { completedAt: '2026-12-02T09:00:00Z' },
      { completedAt: '2026-12-01T09:00:00Z' },
    ],
    [],
    [],
    '2026-12-05' // Dec 4 rested, Dec 5 not practiced yet
  );
  assert.equal(morningRestBridge.currentRhythmDays, 3);
  assert.equal(morningRestBridge.gracePassesUsedRecently, 1);
  assert.equal(morningRestBridge.gracePassesRemaining, 1);
  assert.equal(morningRestBridge.practicedToday, false);
});

test('evaluateSanctuaryStage and evaluateMilestones compute 18 tiered milestones and unlocks', () => {
  const baseSessions: CompletedSession[] = [];
  const before = evaluateMilestones(baseSessions, [], [], [], [], '2026-12-05');
  assert.equal(before.length, 18);
  assert.equal(before.find((m) => m.id === 'gentle-breather')?.tier, 'Seed');

  const afterSessions: CompletedSession[] = [
    { id: 's1', studio: 'Breathing', title: 'Box', durationMinutes: 12, completedAt: '2026-12-05T08:00:00Z' },
    { id: 's2', studio: 'Meditation', title: 'Calm', durationMinutes: 15, completedAt: '2026-12-05T09:00:00Z' },
  ];
  const after = evaluateMilestones(afterSessions, [], [], [], [], '2026-12-05');
  const unlocks = findNewlyUnlockedMilestones(before, after);
  assert.ok(unlocks.some((u) => u.id === 'gentle-breather' && u.tier === 'Bronze'));
  assert.ok(unlocks.some((u) => u.id === 'stillness-seeker' && u.tier === 'Bronze'));

  const waterStage = evaluateSanctuaryStage(
    Array.from({ length: 10 }, (_, idx) => ({
      id: `st-${idx}`,
      studio: 'Meditation' as const,
      title: 'Deep Calm',
      durationMinutes: 25,
      completedAt: '2026-12-05',
    })),
    [],
    [],
    [],
    'water'
  );
  assert.equal(waterStage.stageName, 'Deep Lagoon');
});

test('buildAffirmationSentence formats today-am and leave-behind phrases cleanly', () => {
  assert.equal(
    buildAffirmationSentence('today-am', []),
    'Today, I am steady and at ease.'
  );
  assert.equal(
    buildAffirmationSentence('today-am', ['grounded', 'hopeful']),
    'Today, I am grounded and hopeful.'
  );
  assert.equal(
    buildAffirmationSentence('leave-behind', ['criticism', 'rush']),
    'I leave behind criticism and rush.'
  );
});

test('calculateWeeklyActivityBars computes 7 Sun-Sat bars and daily average', () => {
  // 2026-12-08 is Tuesday; week starts Sun 2026-12-06
  const summary = calculateWeeklyActivityBars(
    [
      { completedAt: '2026-12-06T08:00:00Z', durationMinutes: 10 },
      { completedAt: '2026-12-08T09:00:00Z', durationMinutes: 12 },
    ],
    [{ createdAt: '2026-12-08T10:00:00Z' }],
    [{ date: '2026-12-07' }],
    '2026-12-08'
  );
  assert.equal(summary.days.length, 7);
  assert.equal(summary.days[0].dayLabel, 'Sun');
  assert.equal(summary.days[0].minutes, 10);
  assert.equal(summary.days[1].minutes, 3); // mood check-in day without session
  assert.equal(summary.days[2].dayLabel, 'Today');
  assert.equal(summary.days[2].minutes, 16); // 12 + 4 journal bonus
  assert.equal(summary.totalMinutes, 29);
  assert.equal(summary.dailyAverageMinutes, 4);
});

test('evaluateDailyMissions reflects today sessions, affirmations, mixes, and check-ins', () => {
  const initial = evaluateDailyMissions([], [], [], [], [], [], '2026-12-08');
  assert.equal(initial.length, 4);
  assert.equal(initial.every((m) => !m.completed), true);

  const active = evaluateDailyMissions(
    [{ studio: 'Breathing', durationMinutes: 5, completedAt: '2026-12-08T08:00:00Z' }],
    [],
    [
      {
        id: 'm1',
        name: 'Rain',
        layers: [{ id: 'rain', volume: 0.6 }, { id: 'crickets', volume: 0.4 }],
        binauralId: 'none',
        binauralVolume: 0,
        timerMinutes: 15,
      },
      {
        id: 'm2',
        name: 'Owl',
        layers: [{ id: 'owls', volume: 0.5 }, { id: 'wind', volume: 0.4 }],
        binauralId: 'none',
        binauralVolume: 0,
        timerMinutes: 20,
      },
    ],
    [
      {
        id: 'a1',
        mode: 'today-am',
        words: ['calm', 'present'],
        sentence: 'Today, I am calm and present.',
        createdAt: '2026-12-08T08:05:00Z',
      },
    ],
    [{ date: '2026-12-08' }],
    [],
    '2026-12-08'
  );
  assert.equal(active.every((m) => m.completed), true);
});

test('computeSpatialPosition returns bounded 3D coordinates for all 3 8D modes and center fallback when disabled', () => {
  const disabled = computeSpatialPosition('rain', 0, 3, 5, 'swirl-360', false);
  assert.equal(disabled.x, 0);
  assert.equal(disabled.z, -1);
  assert.equal(disabled.azimuthDeg, 0);

  // 360 Swirl spaces multiple stems evenly and completes full rotation over period
  const swirl0 = computeSpatialPosition('rain', 0, 3, 0, 'swirl-360', true);
  const swirl1 = computeSpatialPosition('frogs', 1, 3, 0, 'swirl-360', true);
  const swirlLater = computeSpatialPosition('rain', 0, 3, 6, 'swirl-360', true);
  assert.notEqual(swirl0.azimuthDeg, swirl1.azimuthDeg);
  assert.notEqual(swirl0.azimuthDeg, swirlLater.azimuthDeg);
  assert.ok(swirl0.distance >= 1 && swirl0.distance <= 2.5);

  // Natural 3D Stage elevates owls higher than frogs and keeps warm-drift gentler laterally
  const owlStage = computeSpatialPosition('owls', 0, 2, 1, 'stage-3d', true);
  const frogStage = computeSpatialPosition('frogs', 1, 2, 1, 'stage-3d', true);
  assert.ok(owlStage.y > frogStage.y);

  const driftSingle = computeSpatialPosition('ocean', 0, 1, 3.75, 'warm-drift', true);
  assert.ok(Math.abs(driftSingle.azimuthDeg) <= 45);
});

test('AURORA_PALETTES, computeBreathVisualIntensity, and cycleWorldIndex drive the fullscreen WebGL stage cleanly', () => {
  const expectedIds: AuroraThemeId[] = [
    'breath',
    'waves',
    'rain',
    'classic',
    'night',
    'meditation',
    'yoga',
    'sleep',
  ];
  for (const id of expectedIds) {
    const spec = AURORA_PALETTES[id];
    assert.ok(spec);
    assert.match(spec.baseHex, /^#[0-9A-Fa-f]{6}$/);
    assert.match(spec.primaryHex, /^#[0-9A-Fa-f]{6}$/);
    assert.match(spec.secondaryHex, /^#[0-9A-Fa-f]{6}$/);
    assert.match(spec.accentHex, /^#[0-9A-Fa-f]{6}$/);
  }

  const inhaleStart = computeBreathVisualIntensity('inhale', 0);
  const inhaleMid = computeBreathVisualIntensity('inhale', 0.5);
  const holdVal = computeBreathVisualIntensity('hold', 0.4);
  const exhaleEnd = computeBreathVisualIntensity('exhale', 1);
  const restVal = computeBreathVisualIntensity('holdAfter', 0.5);
  assert.equal(inhaleStart, 0.25);
  assert.ok(inhaleMid > inhaleStart && inhaleMid < holdVal);
  assert.equal(holdVal, 1);
  assert.equal(exhaleEnd, 0.25);
  assert.equal(restVal, 0.25);

  assert.equal(cycleWorldIndex(0, -1, 4), 3);
  assert.equal(cycleWorldIndex(3, 1, 4), 0);
  assert.equal(cycleWorldIndex(1, 2, 4), 3);
  assert.equal(cycleWorldIndex(2, -5, 4), 1);
});

test('computeGoalProgress and evaluateSanctuaryStage reward goal steps and accomplished goals', () => {
  const goal: PersonalGoal = {
    id: 'g-1',
    title: 'Calm Mornings',
    category: 'Mind & Calm',
    why: 'Start steady',
    createdAt: '2026-12-01T08:00:00Z',
    status: 'active',
    steps: [
      { id: 'st-1', title: 'Breathe 3m', completed: true },
      { id: 'st-2', title: 'Journal', completed: false },
    ],
  };

  const activeStats = computeGoalProgress(goal);
  assert.equal(activeStats.completedSteps, 1);
  assert.equal(activeStats.totalSteps, 2);
  assert.equal(activeStats.progressPct, 50);
  assert.equal(activeStats.isAccomplished, false);

  const stageActive = evaluateSanctuaryStage([], [], [], [], 'earth', [goal]);
  assert.equal(stageActive.mindfulPoints, 12);

  const accomplishedGoal: PersonalGoal = {
    ...goal,
    status: 'accomplished',
    steps: goal.steps.map((s) => ({ ...s, completed: true })),
  };
  const accomplishedStats = computeGoalProgress(accomplishedGoal);
  assert.equal(accomplishedStats.progressPct, 100);
  assert.equal(accomplishedStats.isAccomplished, true);

  const stageDone = evaluateSanctuaryStage([], [], [], [], 'earth', [accomplishedGoal]);
  assert.equal(stageDone.mindfulPoints, 24 + 35);
});

test('evaluateVideoUnlocks, evaluateFeatureUnlocks, and getNextUnlockPreview track progressive unlocks', () => {
  const lessons: GuidedVideoLesson[] = [
    {
      id: 'v1',
      order: 1,
      title: 'Intro Breath',
      subtitle: 'Open',
      instructor: 'Amara',
      category: 'Breath & Calm',
      durationMinutes: 4,
      durationSeconds: 240,
      minPointsToUnlock: 0,
      unlockHint: 'Open',
      scene: 'dawn-breath',
      soundLayers: [{ id: 'rain', volume: 0.5 }],
      cues: [],
    },
    {
      id: 'v2',
      order: 2,
      title: 'Deep Focus',
      subtitle: 'Locked',
      instructor: 'Kofi',
      category: '8D Focus',
      durationMinutes: 6,
      durationSeconds: 360,
      minPointsToUnlock: 270,
      unlockHint: '270 pts',
      scene: 'spatial-focus',
      soundLayers: [{ id: 'water', volume: 0.5 }],
      cues: [],
    },
  ];
  const features: UnlockableFeatureSpec[] = [
    {
      id: 'life-export',
      title: 'Life Chronicle Export',
      description: 'Export MD',
      minPointsToUnlock: 200,
      rewardActionLabel: 'Export',
    },
    {
      id: 'dawn-gold-canvas',
      title: 'Dawn Gold Canvas',
      description: 'Palette',
      minPointsToUnlock: 250,
      rewardActionLabel: 'Use',
    },
  ];

  const videosAt220 = evaluateVideoUnlocks(lessons, 220, ['v1']);
  assert.equal(videosAt220[0].unlocked, true);
  assert.equal(videosAt220[0].watched, true);
  assert.equal(videosAt220[1].unlocked, false);
  assert.equal(videosAt220[1].remainingPoints, 50);

  const featuresAt220 = evaluateFeatureUnlocks(features, 220);
  assert.equal(featuresAt220[0].unlocked, true);
  assert.equal(featuresAt220[1].unlocked, false);
  assert.equal(featuresAt220[1].remainingPoints, 30);

  const next = getNextUnlockPreview(lessons, features, 220);
  assert.ok(next);
  assert.equal(next.id, 'dawn-gold-canvas');
  assert.equal(next.remainingPoints, 30);

  assert.equal(getNextUnlockPreview(lessons, features, 500), null);
});

test('filterJournalEntries supports goalIdFilter and formatJournalMarkdownExport builds clean archive', () => {
  const goals: PersonalGoal[] = [
    {
      id: 'goal-a',
      title: 'Morning Calm',
      category: 'Mind & Calm',
      why: 'Steady mornings',
      createdAt: '2026-12-01T08:00:00Z',
      status: 'active',
      steps: [{ id: 's1', title: 'Breathe 3m', completed: true }],
    },
  ];
  const entries: JournalEntry[] = [
    {
      id: 'e1',
      createdAt: '2026-12-04T08:00:00Z',
      notebook: 'life-chapters',
      mood: 'calm',
      title: 'First calm morning',
      body: 'Breathed before checking messages.',
      tags: ['morning'],
      linkedGoalId: 'goal-a',
      momentType: 'breakthrough',
    },
    {
      id: 'e2',
      createdAt: '2026-12-03T21:00:00Z',
      notebook: 'sleep',
      mood: 'tired',
      title: 'Rain sleep',
      body: 'Slept peacefully.',
      tags: ['sleep'],
    },
  ];

  const linkedOnly = filterJournalEntries(entries, '', 'all', 'all', 'goal-a');
  assert.equal(linkedOnly.length, 1);
  assert.equal(linkedOnly[0].id, 'e1');

  const md = formatJournalMarkdownExport(entries, goals, 'Jordan');
  assert.match(md, /# Udo Life Chronicle — Jordan/);
  assert.match(md, /### Morning Calm \(100%\)/);
  assert.match(md, /- \[x\] Breathe 3m/);
  assert.match(md, /First calm morning/);
  assert.match(md, /Goal: Morning Calm/);
});

test('validateDonationUrl normalizes HTTPS pledge URLs and rejects unsafe links', () => {
  const ok = validateDonationUrl('opencollective.com/udo-sanctuary');
  assert.equal(ok.valid, true);
  assert.equal(ok.normalizedUrl, 'https://opencollective.com/udo-sanctuary');

  assert.equal(validateDonationUrl('http://insecure.example.com').valid, false);
  assert.equal(validateDonationUrl('javascript:alert(1)').valid, false);
  assert.equal(validateDonationUrl('   ').valid, false);
});

test('buildReminderNotificationContent respects discreet lock-screen privacy and parses HH:MM', () => {
  const discreet = buildReminderNotificationContent('habit', true);
  assert.equal(discreet.title.includes('Habit'), false);
  assert.equal(discreet.body.toLowerCase().includes('craving'), false);

  const explicit = buildReminderNotificationContent('habit', false);
  assert.equal(explicit.title, 'Udo · Habit Check-In');

  assert.deepEqual(parseReminderTimeHHMM('21:45'), { hour: 21, minute: 45 });
  assert.deepEqual(parseReminderTimeHHMM('invalid'), { hour: 8, minute: 30 });
});

test('validateAndParseBackupPayload validates and summarizes portable JSON sanctuary exports', () => {
  assert.equal(validateAndParseBackupPayload('').valid, false);
  assert.equal(validateAndParseBackupPayload('{bad json').valid, false);
  assert.equal(validateAndParseBackupPayload(JSON.stringify({ foo: 'bar' })).valid, false);

  const validJson = JSON.stringify({
    exportedAt: '2026-12-09T00:00:00Z',
    profile: { name: 'Maya', email: 'local@udo.sanctuary', ageConfirmed: true, onboarded: true, role: 'Member', joinedAt: '2026-12-01' },
    journalEntries: [{ id: 'j1', createdAt: '2026-12-09T00:00:00Z', mood: 'calm', title: 'Test', body: 'Calm', tags: [] }],
    personalGoals: [{ id: 'g1', title: 'Rest', category: 'Sleep & Rest', why: 'Energy', createdAt: '2026-12-09T00:00:00Z', status: 'active', steps: [] }],
    completedSessions: [],
    habits: [],
    savedMixes: [],
  });
  const parsed = validateAndParseBackupPayload(validJson);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.summary?.journals, 1);
  assert.equal(parsed.summary?.goals, 1);
  assert.equal(parsed.data?.profile.name, 'Maya');
});

test('roseGeometry unfurls outer petals before inner heart and sorts 3D petals back-to-front', () => {
  const specs = buildRosePetalSpecs();
  assert.equal(specs.length, 28);

  // Outer guard petals (layerNorm=1) start opening immediately; inner heart (layerNorm=0) waits
  const outerEarly = computeStaggeredPetalOpen(1, 0.32);
  const innerEarly = computeStaggeredPetalOpen(0, 0.32);
  assert.ok(outerEarly > 0.35);
  assert.equal(innerEarly, 0);

  // Closed bud (bloom=0) -> all petals 0; Full bloom (bloom=1) -> all petals 1
  assert.equal(computeStaggeredPetalOpen(0, 0), 0);
  assert.equal(computeStaggeredPetalOpen(1, 0), 0);
  assert.equal(computeStaggeredPetalOpen(0, 1), 1);
  assert.equal(computeStaggeredPetalOpen(1, 1), 1);

  const budPetals = projectRosePetals(0, 170, 170, 56);
  const openPetals = projectRosePetals(1, 170, 170, 56);
  assert.equal(budPetals.length, 28);
  assert.equal(openPetals.length, 28);

  for (let i = 1; i < budPetals.length; i++) {
    assert.ok(budPetals[i].cameraDepth >= budPetals[i - 1].cameraDepth);
    assert.ok(openPetals[i].cameraDepth >= openPetals[i - 1].cameraDepth);
  }
  for (const p of openPetals) {
    assert.ok(p.outline.length >= 12);
    for (const pt of p.outline) {
      assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
    }
  }

  // Sepals cradle the closed bud and tuck away when open
  const sepals = projectRoseSepals(0, 170, 170, 56);
  assert.equal(sepals.length, 5);

  for (const el of ['earth', 'water', 'air', 'fire'] as const) {
    const pal = getRosePetalPalette(el);
    assert.match(pal.deepShadow, /^#[0-9A-Fa-f]{6}$/);
    assert.match(pal.midVelvet, /^#[0-9A-Fa-f]{6}$/);
    assert.match(pal.upperCrimson, /^#[0-9A-Fa-f]{6}$/);
    assert.match(pal.rimHighlight, /^#[0-9A-Fa-f]{6}$/);
    assert.match(pal.sepalColor, /^#[0-9A-Fa-f]{6}$/);
  }
});

test('evaluateAudioTimerStep coordinates gentle fade-outs, track advances, and clean session endings without dual-timer drift', () => {
  // Paused or stopped -> idle
  assert.equal(
    evaluateAudioTimerStep({
      isPlaying: true,
      isPaused: true,
      timerMinutes: 15,
      remainingSeconds: 2,
      fadeOut: true,
      hasNextTrack: false,
      alreadyFadingCurrentPhase: false,
    }).action,
    'idle'
  );

  // Mid-track -> tick
  assert.equal(
    evaluateAudioTimerStep({
      isPlaying: true,
      isPaused: false,
      timerMinutes: 15,
      remainingSeconds: 45,
      fadeOut: true,
      hasNextTrack: false,
      alreadyFadingCurrentPhase: false,
    }).action,
    'tick'
  );

  // Entering 4s fade window on final track -> begin-fade-end once
  const beginFinalFade = evaluateAudioTimerStep({
    isPlaying: true,
    isPaused: false,
    timerMinutes: 15,
    remainingSeconds: 4,
    fadeOut: true,
    hasNextTrack: false,
    alreadyFadingCurrentPhase: false,
  });
  assert.equal(beginFinalFade.action, 'begin-fade-end');
  assert.equal(beginFinalFade.fadeDurationSeconds, 4);

  // Subsequent ticks inside fade window do not double-trigger fade
  assert.equal(
    evaluateAudioTimerStep({
      isPlaying: true,
      isPaused: false,
      timerMinutes: 15,
      remainingSeconds: 3,
      fadeOut: true,
      hasNextTrack: false,
      alreadyFadingCurrentPhase: true,
    }).action,
    'tick'
  );

  // Multi-track album dips gently at 2s before advancing
  const trackDip = evaluateAudioTimerStep({
    isPlaying: true,
    isPaused: false,
    timerMinutes: 15,
    remainingSeconds: 2,
    fadeOut: true,
    hasNextTrack: true,
    alreadyFadingCurrentPhase: false,
  });
  assert.equal(trackDip.action, 'begin-fade-track');
  assert.equal(trackDip.fadeDurationSeconds, 2);

  // 0s with next track -> advance-track; 0s on final track -> finish-session
  assert.equal(
    evaluateAudioTimerStep({
      isPlaying: true,
      isPaused: false,
      timerMinutes: 15,
      remainingSeconds: 0,
      fadeOut: true,
      hasNextTrack: true,
      alreadyFadingCurrentPhase: true,
    }).action,
    'advance-track'
  );
  assert.equal(
    evaluateAudioTimerStep({
      isPlaying: true,
      isPaused: false,
      timerMinutes: 15,
      remainingSeconds: 0,
      fadeOut: true,
      hasNextTrack: false,
      alreadyFadingCurrentPhase: true,
    }).action,
    'finish-session'
  );
});

test('buildBreathingEncouragementPlan creates personalized praise, early-finish care, milestones, and 3-step plan across all categories', () => {
  const patterns: BreathingPattern[] = (
    ['Calm', 'Focus', 'Sleep', 'Energy', 'Craving Relief'] as const
  ).map((cat, idx) => ({
    ...boxPattern,
    id: `pat-${idx}`,
    title: `${cat} Pattern`,
    category: cat,
    defaultMinutes: 3 + idx,
  }));

  // Personalized full completion (first session)
  const firstRun = buildBreathingEncouragementPlan({
    pattern: patterns[0],
    allPatterns: patterns,
    durationMinutes: 5,
    completedCycles: 12,
    totalBreathingSessions: 1,
    userName: 'Maya Angelou',
    finishedEarly: false,
  });
  assert.equal(firstRun.headline, 'Well done, Maya!');
  assert.equal(firstRun.milestoneBadge, 'First Breath Ritual');
  assert.match(firstRun.praise, /full 5 minutes/i);
  assert.match(firstRun.praise, /12 cycles/i);
  assert.match(firstRun.spokenClosingCue, /Well done, Maya/i);
  assert.equal(firstRun.steps.length, 3);
  assert.deepEqual(
    firstRun.steps.map((s) => s.windowLabel),
    ['Right now', 'Later today', 'Next session']
  );
  assert.notEqual(firstRun.nextSuggestion.id, patterns[0].id);

  // Default 'Friend' fallback + compassionate early-finish copy + milestone progression
  const earlyRun = buildBreathingEncouragementPlan({
    pattern: patterns[4],
    allPatterns: patterns,
    durationMinutes: 1,
    completedCycles: 1,
    totalBreathingSessions: 6,
    userName: 'Friend',
    finishedEarly: true,
  });
  assert.equal(earlyRun.headline, 'Well done!');
  assert.equal(earlyRun.milestoneBadge, 'Steady Sanctuary · Session 6');
  assert.match(earlyRun.praise, /brief pause matters/i);
  assert.match(earlyRun.praise, /1 minute/i);
  assert.match(earlyRun.praise, /1 cycle\b/i);
  assert.equal(earlyRun.spokenClosingCue.startsWith('Well done.'), true);

  // All 5 categories return valid non-empty closing notes and steps
  for (const pat of patterns) {
    const plan = buildBreathingEncouragementPlan({
      pattern: pat,
      allPatterns: patterns,
      durationMinutes: pat.defaultMinutes,
      completedCycles: 4,
      totalBreathingSessions: 18,
    });
    assert.equal(plan.milestoneBadge, 'Grounded Practice · Session 18');
    assert.ok(plan.closingNote.length > 20);
    assert.equal(plan.steps.length, 3);
    assert.ok(plan.nextSuggestion.durationMinutes >= 1 && plan.nextSuggestion.durationMinutes <= 10);
  }
});

test('clampTourStepIndex, filterGlossaryTerms, and computeSpotlightCardPosition handle mobile, desktop, and empty states safely', () => {
  // Tour step bounds clamping
  assert.equal(clampTourStepIndex(-3, 7), 0);
  assert.equal(clampTourStepIndex(0, 7), 0);
  assert.equal(clampTourStepIndex(3.8, 7), 3);
  assert.equal(clampTourStepIndex(15, 7), 6);
  assert.equal(clampTourStepIndex(2, 0), 0);

  // Glossary filtering by query & category
  const sampleGlossary = [
    { term: 'Box Breathing', category: 'Wellness', plainMeaning: 'Four equal breathing steps.', whereSeen: 'Breathing Studio' },
    { term: 'Hz (Hertz)', category: 'Audio', plainMeaning: 'Tone vibration speed per second.', whereSeen: 'Sound Mixer' },
    { term: 'JSON Backup (.json)', category: 'Privacy & Backups', plainMeaning: 'Portable save file for your vault.', whereSeen: 'Profile' },
  ];
  assert.equal(filterGlossaryTerms(sampleGlossary, '').length, 3);
  assert.equal(filterGlossaryTerms(sampleGlossary, 'hertz')[0]?.term, 'Hz (Hertz)');
  assert.equal(filterGlossaryTerms(sampleGlossary, '', 'Privacy & Backups').length, 1);
  assert.equal(filterGlossaryTerms(sampleGlossary, 'portable', 'Audio').length, 0);
  assert.equal(filterGlossaryTerms(sampleGlossary, 'box', 'ALL').length, 1);

  // Mobile spotlight above floating bottom nav places coaching card cleanly above target
  const mobileBottom = computeSpotlightCardPosition({
    target: { top: 768, left: 165, width: 64, height: 60 },
    viewportWidth: 390,
    viewportHeight: 844,
    estimatedCardHeight: 230,
    bottomSafeOffset: 16,
    topSafeOffset: 64,
  });
  assert.equal(mobileBottom.mode, 'above');
  assert.ok(mobileBottom.top + 230 <= 768);
  assert.ok(mobileBottom.left >= 16 && mobileBottom.left + mobileBottom.width <= 374);

  // Mobile top header target places coaching card below target
  const mobileTop = computeSpotlightCardPosition({
    target: { top: 8, left: 334, width: 44, height: 44 },
    viewportWidth: 390,
    viewportHeight: 844,
    estimatedCardHeight: 230,
    bottomSafeOffset: 86,
    topSafeOffset: 8,
  });
  assert.equal(mobileTop.mode, 'below');
  assert.ok(mobileTop.top >= 52);

  // Desktop sidebar target floats to the right of the sidebar
  const desktopSidebar = computeSpotlightCardPosition({
    target: { top: 180, left: 20, width: 216, height: 44 },
    viewportWidth: 1440,
    viewportHeight: 900,
    estimatedCardHeight: 230,
  });
  assert.ok(desktopSidebar.left >= 256);

  // Missing target centers gracefully
  const centered = computeSpotlightCardPosition({
    target: null,
    viewportWidth: 390,
    viewportHeight: 844,
    estimatedCardHeight: 220,
  });
  assert.equal(centered.mode, 'center');
});

test('computeNearestCarouselIndex clamps scroll positions accurately across slides', () => {
  assert.equal(computeNearestCarouselIndex(0, 320, 3), 0);
  assert.equal(computeNearestCarouselIndex(180, 320, 3), 1);
  assert.equal(computeNearestCarouselIndex(610, 320, 3), 2);
  assert.equal(computeNearestCarouselIndex(1200, 320, 3), 2);
  assert.equal(computeNearestCarouselIndex(-40, 320, 3), 0);
  assert.equal(computeNearestCarouselIndex(200, 0, 3), 0);
  assert.equal(computeNearestCarouselIndex(200, 320, 1), 0);
});

test('motion helpers ease counters smoothly, honor reduced motion, and clamp ripple origins', () => {
  assert.equal(computeEaseOutCubic(-0.5), 0);
  assert.equal(computeEaseOutCubic(0), 0);
  assert.ok(computeEaseOutCubic(0.5) > 0.8);
  assert.equal(computeEaseOutCubic(1.5), 1);

  assert.equal(computeAnimatedCountValue(100, 0, false), 0);
  assert.ok(computeAnimatedCountValue(100, 0.5, false) > 80);
  assert.equal(computeAnimatedCountValue(100, 1, false), 100);
  assert.equal(computeAnimatedCountValue(100, 0.1, true), 100);

  assert.equal(resolveShouldReduceMotion(false, false), false);
  assert.equal(resolveShouldReduceMotion(true, false), true);
  assert.equal(resolveShouldReduceMotion(false, true), true);
  assert.equal(resolveShouldReduceMotion(true, true), true);

  const ripple = computeRippleOrigin(140, 60, { left: 100, top: 40, width: 120, height: 48 });
  assert.equal(ripple.x, 40);
  assert.equal(ripple.y, 20);
  assert.ok(ripple.size >= 120);

  const clampedRipple = computeRippleOrigin(999, -50, { left: 0, top: 0, width: 80, height: 40 });
  assert.equal(clampedRipple.x, 80);
  assert.equal(clampedRipple.y, 0);
});

test('directional tab transition helpers compute signed left/right slides, sub-view depth, and reduced motion', () => {
  assert.equal(getTabIndex('home'), 0);
  assert.equal(getTabIndex('practice'), 2);
  assert.equal(getTabIndex('profile'), 4);
  assert.equal(getTabIndex('unknown'), -1);

  assert.equal(computeTabTransitionDirection('home', 'practice'), 1);
  assert.equal(computeTabTransitionDirection('profile', 'explore'), -1);
  assert.equal(computeTabTransitionDirection('practice', 'practice'), 0);
  assert.equal(computeTabTransitionDirection('home', 'missing'), 0);

  const mobileRight = computeDirectionalSlideOffsets(1, true, false);
  assert.equal(mobileRight.enterX, 32);
  assert.ok(mobileRight.exitX < 0);
  assert.equal(mobileRight.enterScale, 0.985);
  assert.equal(mobileRight.headingOffsetX, 14);

  const desktopLeft = computeDirectionalSlideOffsets(-1, false, false);
  assert.equal(desktopLeft.enterX, -44);
  assert.ok(desktopLeft.exitX > 0);
  assert.equal(desktopLeft.headingOffsetX, -18);

  const subView = computeDirectionalSlideOffsets(0, true, false);
  assert.equal(subView.enterX, 0);
  assert.ok(subView.enterY > 0);

  const reduced = computeDirectionalSlideOffsets(1, true, true);
  assert.equal(reduced.enterX, 0);
  assert.equal(reduced.exitX, 0);
  assert.equal(reduced.enterY, 0);
  assert.equal(reduced.enterScale, 1);
  assert.equal(reduced.headingOffsetX, 0);
});








