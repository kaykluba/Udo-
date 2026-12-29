import test from 'node:test';
import assert from 'node:assert/strict';
import { CURATED_CHALLENGES } from '../data/challengesCatalog';
import {
  buildChallengeReminderSnippet,
  buildCustomChallenge,
  completeChallengeDay,
  computeCalmLevel,
  getChallengeDayStatus,
  validateChallengeSuggestion,
} from './challengeEngine';

test('computeCalmLevel maps XP accurately across sanctuary levels', () => {
  const s1 = computeCalmLevel(0);
  assert.equal(s1.level, 1);
  assert.equal(s1.title, 'Seedling');
  assert.equal(s1.progressPct, 0);

  const s2 = computeCalmLevel(175);
  assert.equal(s2.level, 2);
  assert.equal(s2.title, 'Settler');
  assert.equal(s2.progressPct, 50);

  const max = computeCalmLevel(1500);
  assert.equal(max.level, 6);
  assert.equal(max.progressPct, 100);
  assert.equal(max.nextLevelXp, null);
});

test('strict 1-day-at-a-time pacing allows Day 1, blocks Day 2 same day, unlocks next calendar day', () => {
  const c = CURATED_CHALLENGES[0]; // 7-Day Change Your Life
  const start = {
    challengeId: c.id,
    startedAtIso: '2026-12-26T08:00:00Z',
    completedDays: [],
    lastCompletedDateIso: null,
  };

  assert.equal(getChallengeDayStatus(1, start, '2026-12-26'), 'unlocked');
  assert.equal(getChallengeDayStatus(2, start, '2026-12-26'), 'locked');

  // Cannot skip ahead to Day 2
  const skip = completeChallengeDay(c, start, 2, '2026-12-26');
  assert.equal(skip.ok, false);

  // Complete Day 1
  const d1 = completeChallengeDay(c, start, 1, '2026-12-26');
  assert.equal(d1.ok, true);
  assert.equal(d1.xpEarned, 25);
  assert.equal(d1.isChallengeComplete, false);

  // Day 2 locked on SAME calendar day
  assert.equal(getChallengeDayStatus(2, d1.nextActive, '2026-12-26'), 'locked-until-tomorrow');
  const sameDay = completeChallengeDay(c, d1.nextActive, 2, '2026-12-26');
  assert.equal(sameDay.ok, false);

  // Day 2 unlocks tomorrow (or later if catching up!)
  assert.equal(getChallengeDayStatus(2, d1.nextActive, '2026-12-27'), 'unlocked');
  assert.equal(getChallengeDayStatus(2, d1.nextActive, '2026-12-29'), 'unlocked');
});

test('completing the final day awards bonus XP and returns a completion record', () => {
  const c = CURATED_CHALLENGES[0];
  const almostDone = {
    challengeId: c.id,
    startedAtIso: '2026-12-19T08:00:00Z',
    completedDays: [1, 2, 3, 4, 5, 6],
    lastCompletedDateIso: '2026-12-25',
  };
  const fin = completeChallengeDay(c, almostDone, 7, '2026-12-26');
  assert.equal(fin.ok, true);
  assert.equal(fin.isChallengeComplete, true);
  assert.equal(fin.nextActive, null);
  assert.equal(fin.xpEarned, 125); // 25 + 100 bonus
  assert.equal(fin.completedRecord?.badgeName, 'Sanctuary Spark');
  assert.equal(fin.completedRecord?.totalXpEarned, 275);
});

test('buildCustomChallenge creates valid 7/14/21-day challenges and validates title', () => {
  const bad = buildCustomChallenge({ title: 'ab', category: 'Custom', durationDays: 7 });
  assert.equal(bad.ok, false);

  const good = buildCustomChallenge({
    title: 'Morning Calm Sprint',
    category: 'Focus',
    durationDays: 14,
    steps: [{ title: 'Deep Breath Start', studio: 'Breathing', durationMinutes: 5 }],
  });
  assert.equal(good.ok, true);
  if (good.ok) {
    assert.equal(good.challenge.durationDays, 14);
    assert.equal(good.challenge.days.length, 14);
    assert.equal(good.challenge.days[0].title, 'Deep Breath Start');
    assert.equal(good.challenge.isCustom, true);
  }
});

test('validateChallengeSuggestion enforces minimum fields and normalizes duration', () => {
  assert.equal(validateChallengeSuggestion({ title: 'Hi', why: 'Too short' }).ok, false);
  const ok = validateChallengeSuggestion({
    title: 'Digital Sunset 7',
    durationDays: 14,
    category: 'Sleep',
    why: 'Helps people put down their phone one hour before bed.',
    sampleDay: 'Turn off screens and play rain audio',
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.data.durationDays, 14);
    assert.equal(ok.data.category, 'Sleep');
  }
});

test('buildChallengeReminderSnippet surfaces unlocked day and hides when waiting for tomorrow', () => {
  const c = CURATED_CHALLENGES[0];
  const unlockedState = {
    challengeId: c.id,
    startedAtIso: '2026-12-25T08:00:00Z',
    completedDays: [1],
    lastCompletedDateIso: '2026-12-25',
  };
  const snippet = buildChallengeReminderSnippet(c, unlockedState, '2026-12-26');
  assert.ok(snippet);
  assert.equal(snippet.title, 'Name How You Feel');

  const waiting = buildChallengeReminderSnippet(c, { ...unlockedState, lastCompletedDateIso: '2026-12-26' }, '2026-12-26');
  assert.equal(waiting, null);
});
