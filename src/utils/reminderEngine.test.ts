import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSmartReminderCopy,
  computeStreakNudgeContext,
  evaluateInAppStreakBanner,
  evaluateScheduledPushForRecord,
  isWithinQuietHours,
  normalizeReminderSettings,
  summarizeReminderSchedule,
  PushSubscriptionRecord,
} from './reminderEngine';

test('isWithinQuietHours handles overnight spans and daytime spans cleanly', () => {
  assert.equal(isWithinQuietHours(23, 0, '22:30', '07:00'), true);
  assert.equal(isWithinQuietHours(6, 59, '22:30', '07:00'), true);
  assert.equal(isWithinQuietHours(7, 0, '22:30', '07:00'), false);
  assert.equal(isWithinQuietHours(14, 0, '22:30', '07:00'), false);
  assert.equal(isWithinQuietHours(13, 15, '13:00', '15:00'), true);
  assert.equal(isWithinQuietHours(15, 0, '13:00', '15:00'), false);
  assert.equal(isWithinQuietHours(12, 0, '12:00', '12:00'), false);
});

test('buildSmartReminderCopy respects discreet lock-screen privacy across all tones', () => {
  for (const tone of ['gentle', 'warm', 'playful'] as const) {
    const habitDiscreet = buildSmartReminderCopy({
      kind: 'habit',
      tone,
      discreetLockScreen: true,
      streakDays: 5,
    });
    assert.equal(habitDiscreet.title.toLowerCase().includes('habit'), false);
    assert.equal(habitDiscreet.body.toLowerCase().includes('craving'), false);
    assert.equal(habitDiscreet.body.toLowerCase().includes('alcohol'), false);
  }

  const playfulRescue = buildSmartReminderCopy({
    kind: 'streak',
    tone: 'playful',
    discreetLockScreen: false,
    streakDays: 7,
    tier: 'streak-at-risk',
  });
  assert.equal(playfulRescue.urgency, 'rescue');
  assert.equal(playfulRescue.body.includes('7-day'), true);

  const gentleRescue = buildSmartReminderCopy({
    kind: 'streak',
    tone: 'gentle',
    discreetLockScreen: true,
    streakDays: 7,
    tier: 'streak-at-risk',
  });
  assert.equal(gentleRescue.urgency, 'calm');
});

test('computeStreakNudgeContext detects done, streak-at-risk, missed-2, and backoff tiers', () => {
  const evening = new Date('2026-12-26T19:30:00Z'); // UTC offset 0 in test container
  const doneCtx = computeStreakNudgeContext(
    [{ completedAt: '2026-12-26T10:00:00Z' }],
    [],
    [],
    evening,
    '20:00'
  );
  assert.equal(doneCtx.practicedToday, true);
  assert.equal(doneCtx.tier, 'done');

  const atRiskCtx = computeStreakNudgeContext(
    [
      { completedAt: '2026-12-25T10:00:00Z' },
      { completedAt: '2026-12-24T10:00:00Z' },
    ],
    [],
    [],
    evening,
    '20:00'
  );
  assert.equal(atRiskCtx.practicedToday, false);
  assert.equal(atRiskCtx.currentStreak, 2);
  assert.equal(atRiskCtx.tier, 'streak-at-risk');

  const missed2Ctx = computeStreakNudgeContext(
    [{ completedAt: '2026-12-24T10:00:00Z' }],
    [],
    [],
    evening,
    '20:00'
  );
  assert.equal(missed2Ctx.tier, 'missed-2');
  assert.equal(missed2Ctx.daysSinceLastActivity, 2);

  const backoffCtx = computeStreakNudgeContext(
    [{ completedAt: '2026-12-20T10:00:00Z' }],
    [],
    [],
    evening,
    '20:00'
  );
  assert.equal(backoffCtx.tier, 'backoff');
  assert.equal(backoffCtx.daysSinceLastActivity, 6);
});

test('evaluateInAppStreakBanner hides when practiced today or dismissed today', () => {
  const settings = normalizeReminderSettings({
    dailyReminders: true,
    reminderTime: '08:30',
    streakRescueEnabled: true,
    streakRescueTime: '20:00',
    tone: 'playful',
  });
  const now = new Date('2026-12-26T19:30:00Z');
  const atRiskCtx = computeStreakNudgeContext(
    [{ completedAt: '2026-12-25T09:00:00Z' }],
    [],
    [],
    now,
    '20:00'
  );
  const shown = evaluateInAppStreakBanner(atRiskCtx, settings, now);
  assert.equal(shown.visible, true);
  assert.equal(shown.ctaLabel, 'Save Streak');
  assert.equal(shown.badgeLabel.includes('1-day streak at risk'), true);

  const dismissed = evaluateInAppStreakBanner(
    atRiskCtx,
    { ...settings, lastNudgeDismissedDate: atRiskCtx.localDateIso },
    now
  );
  assert.equal(dismissed.visible, false);
});

test('evaluateScheduledPushForRecord honors quiet hours, check-in today, dedup, and backoff', () => {
  const base: PushSubscriptionRecord = {
    id: 'sub-1',
    endpoint: 'https://push.example/1',
    keys: { p256dh: 'p', auth: 'a' },
    timezoneOffsetMinutes: 0,
    enabled: true,
    discreetLockScreen: true,
    tone: 'playful',
    alarms: [{ id: 'morning-breath', label: 'Morning Breath', time: '08:30', enabled: true, kind: 'daily' }],
    streakRescueEnabled: true,
    streakRescueTime: '20:00',
    quietHoursEnabled: true,
    quietHoursStart: '22:30',
    quietHoursEnd: '07:00',
    currentStreak: 4,
    lastActivityDateIso: '2026-12-25',
    lastSentKeys: [],
    updatedAt: '2026-12-25T10:00:00Z',
  };

  // Fires at 08:32
  const hit = evaluateScheduledPushForRecord(base, Date.parse('2026-12-26T08:32:00Z'));
  assert.equal(hit.shouldSend, true);
  assert.equal(hit.slotKey, '2026-12-26:morning-breath');

  // Deduped if already sent today
  const dedup = evaluateScheduledPushForRecord(
    { ...base, lastSentKeys: ['2026-12-26:morning-breath'] },
    Date.parse('2026-12-26T08:35:00Z')
  );
  assert.equal(dedup.shouldSend, false);

  // Suppressed if practiced today
  const practiced = evaluateScheduledPushForRecord(
    { ...base, lastActivityDateIso: '2026-12-26' },
    Date.parse('2026-12-26T20:02:00Z')
  );
  assert.equal(practiced.shouldSend, false);

  // Fires evening streak rescue at 20:03
  const rescue = evaluateScheduledPushForRecord(base, Date.parse('2026-12-26T20:03:00Z'));
  assert.equal(rescue.shouldSend, true);
  assert.equal(rescue.slotKey, '2026-12-26:streak-rescue');

  // Respects quiet hours even if alarm sits inside quiet window
  const quiet = evaluateScheduledPushForRecord(
    { ...base, alarms: [{ id: 'late', label: 'Late', time: '23:00', enabled: true, kind: 'sleep' }] },
    Date.parse('2026-12-26T23:02:00Z')
  );
  assert.equal(quiet.shouldSend, false);

  // Backoff: away 4 days skips (only sends on multiples of 3)
  const backoffSkip = evaluateScheduledPushForRecord(
    { ...base, lastActivityDateIso: '2026-12-22' },
    Date.parse('2026-12-26T08:32:00Z')
  );
  assert.equal(backoffSkip.shouldSend, false);

  const backoffSend = evaluateScheduledPushForRecord(
    { ...base, lastActivityDateIso: '2026-12-20' },
    Date.parse('2026-12-26T08:32:00Z')
  );
  assert.equal(backoffSend.shouldSend, true);
});

test('summarizeReminderSchedule returns concise readable summary', () => {
  assert.equal(
    summarizeReminderSchedule({
      dailyReminders: true,
      reminderTime: '08:30',
      streakRescueEnabled: true,
      streakRescueTime: '20:00',
      pushSubscribed: true,
    }),
    'Morning Breath 08:30 · rescue 20:00 · push on'
  );
  assert.equal(
    summarizeReminderSchedule({
      customAlarms: [{ id: 'a', label: 'Morning', time: '08:00', enabled: false, kind: 'daily' }],
      streakRescueEnabled: false,
    }),
    'Quiet mode'
  );
});
