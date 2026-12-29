import { CompletedSession, JournalEntry, ReminderAlarmSlot, ReminderTone, UserPreferences } from '../types/wellness';

export type ReminderKind = 'daily' | 'session' | 'habit' | 'sleep' | 'streak';

export type NudgeTier =
  | 'done'
  | 'fresh'
  | 'preferred'
  | 'streak-at-risk'
  | 'missed-1'
  | 'missed-2'
  | 'backoff';

export interface ReminderSettingsNormalized {
  dailyReminders: boolean;
  scheduledSessions: boolean;
  habitReminders: boolean;
  reminderTime: string;
  discreetLockScreen: boolean;
  tone: ReminderTone;
  streakRescueEnabled: boolean;
  streakRescueTime: string;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  customAlarms: ReminderAlarmSlot[];
  pushSubscribed: boolean;
  lastNudgeDismissedDate?: string;
}

export interface StreakNudgeContext {
  localDateIso: string;
  practicedToday: boolean;
  currentStreak: number;
  daysSinceLastActivity: number | null;
  graceDaysRemaining: number;
  graceDaysUsed: number;
  tier: NudgeTier;
}

export interface ReminderCopy {
  title: string;
  body: string;
  urgency: 'calm' | 'nudge' | 'rescue';
  tier: NudgeTier;
  tag: string;
}

export interface InAppNudgeState {
  visible: boolean;
  tier: NudgeTier;
  urgency: 'calm' | 'nudge' | 'rescue';
  title: string;
  body: string;
  ctaLabel: string;
  ctaView: 'breathing-active' | 'sleep-home' | 'habit-dashboard' | 'meditation-home';
  badgeLabel: string;
}

export interface PushSubscriptionRecord {
  id: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  timezoneOffsetMinutes: number; // JS Date.prototype.getTimezoneOffset() (UTC - local)
  enabled: boolean;
  discreetLockScreen: boolean;
  tone: ReminderTone;
  alarms: ReminderAlarmSlot[];
  streakRescueEnabled: boolean;
  streakRescueTime: string;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  currentStreak: number;
  lastActivityDateIso: string | null;
  lastSentKeys: string[]; // `${localDateIso}:${slotKey}`
  updatedAt: string;
}

export const DEFAULT_CUSTOM_ALARMS: ReminderAlarmSlot[] = [
  {
    id: 'morning-breath',
    label: 'Morning Breath',
    time: '08:30',
    enabled: true,
    kind: 'daily',
  },
  {
    id: 'midday-reset',
    label: 'Midday Reset',
    time: '14:00',
    enabled: false,
    kind: 'session',
  },
  {
    id: 'evening-winddown',
    label: 'Evening Wind-Down',
    time: '21:00',
    enabled: false,
    kind: 'sleep',
  },
];

export function parseHHMM(timeStr: string | undefined, fallback = '08:30'): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec((timeStr || '').trim());
  if (!match) {
    const fb = /^(\d{1,2}):(\d{2})$/.exec(fallback) || [null, '8', '30'];
    return { hour: Number(fb[1]), minute: Number(fb[2]) };
  }
  return {
    hour: Math.max(0, Math.min(23, Number(match[1]))),
    minute: Math.max(0, Math.min(59, Number(match[2]))),
  };
}

export function formatMinutesSinceMidnight(hour: number, minute: number): number {
  return Math.max(0, Math.min(1439, hour * 60 + minute));
}

export function toLocalDateIso(nowMs: number, timezoneOffsetMinutes: number): string {
  // timezoneOffsetMinutes matches Date.prototype.getTimezoneOffset(): UTC - local
  const localMs = nowMs - timezoneOffsetMinutes * 60_000;
  return new Date(localMs).toISOString().slice(0, 10);
}

export function getLocalHourMinute(nowMs: number, timezoneOffsetMinutes: number): { hour: number; minute: number } {
  const localMs = nowMs - timezoneOffsetMinutes * 60_000;
  const d = new Date(localMs);
  return { hour: d.getUTCHours(), minute: d.getUTCMinutes() };
}

export function normalizeReminderSettings(
  raw?: Partial<UserPreferences['notifications']> | null
): ReminderSettingsNormalized {
  const reminderTime = typeof raw?.reminderTime === 'string' && /^\d{1,2}:\d{2}$/.test(raw.reminderTime.trim())
    ? raw.reminderTime.trim()
    : '08:30';
  const rawAlarms = Array.isArray(raw?.customAlarms) && raw.customAlarms.length > 0
    ? raw.customAlarms
    : DEFAULT_CUSTOM_ALARMS.map((slot) =>
        slot.id === 'morning-breath'
          ? { ...slot, time: reminderTime, enabled: raw?.dailyReminders ?? true }
          : { ...slot }
      );
  const safeAlarms: ReminderAlarmSlot[] = rawAlarms
    .filter((a) => a && typeof a.id === 'string' && typeof a.time === 'string')
    .slice(0, 6)
    .map((a) => {
      const { hour, minute } = parseHHMM(a.time, '08:30');
      const padded = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      return {
        id: a.id.slice(0, 48),
        label: (a.label || 'Reminder').trim().slice(0, 40),
        time: padded,
        enabled: Boolean(a.enabled),
        kind: (['daily', 'session', 'habit', 'sleep'].includes(a.kind) ? a.kind : 'daily') as ReminderAlarmSlot['kind'],
      };
    });

  const tone: ReminderTone =
    raw?.tone === 'gentle' || raw?.tone === 'warm' || raw?.tone === 'playful' ? raw.tone : 'warm';

  return {
    dailyReminders: raw?.dailyReminders ?? true,
    scheduledSessions: raw?.scheduledSessions ?? false,
    habitReminders: raw?.habitReminders ?? true,
    reminderTime,
    discreetLockScreen: raw?.discreetLockScreen ?? true,
    tone,
    streakRescueEnabled: raw?.streakRescueEnabled ?? true,
    streakRescueTime: typeof raw?.streakRescueTime === 'string' ? raw.streakRescueTime : '20:00',
    quietHoursEnabled: raw?.quietHoursEnabled ?? true,
    quietHoursStart: typeof raw?.quietHoursStart === 'string' ? raw.quietHoursStart : '22:30',
    quietHoursEnd: typeof raw?.quietHoursEnd === 'string' ? raw.quietHoursEnd : '07:00',
    customAlarms: safeAlarms,
    pushSubscribed: Boolean(raw?.pushSubscribed),
    lastNudgeDismissedDate: raw?.lastNudgeDismissedDate,
  };
}

/**
 * Checks whether a local (hour, minute) falls inside [startHHMM, endHHMM).
 * Correctly handles overnight spans such as 22:30 → 07:00.
 */
export function isWithinQuietHours(
  hour: number,
  minute: number,
  startHHMM: string,
  endHHMM: string
): boolean {
  const start = parseHHMM(startHHMM, '22:30');
  const end = parseHHMM(endHHMM, '07:00');
  const currentMin = formatMinutesSinceMidnight(hour, minute);
  const startMin = formatMinutesSinceMidnight(start.hour, start.minute);
  const endMin = formatMinutesSinceMidnight(end.hour, end.minute);
  if (startMin === endMin) return false;
  if (startMin < endMin) {
    return currentMin >= startMin && currentMin < endMin;
  }
  return currentMin >= startMin || currentMin < endMin;
}

export function diffDaysIso(laterIso: string, earlierIso: string): number {
  const a = new Date(`${laterIso.slice(0, 10)}T12:00:00Z`).getTime();
  const b = new Date(`${earlierIso.slice(0, 10)}T12:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((a - b) / 86_400_000);
}

/**
 * Builds the latest activity date + streak nudge context across sessions, journals, and moods.
 */
export function computeStreakNudgeContext(
  sessions: Pick<CompletedSession, 'completedAt'>[],
  journalEntries: Pick<JournalEntry, 'createdAt'>[],
  moodLog: { date: string }[],
  now = new Date(),
  streakRescueTime = '20:00'
): StreakNudgeContext {
  const activeDates = new Set<string>();
  for (const s of sessions) if (s.completedAt) activeDates.add(s.completedAt.slice(0, 10));
  for (const j of journalEntries) if (j.createdAt) activeDates.add(j.createdAt.slice(0, 10));
  for (const m of moodLog) if (m.date) activeDates.add(m.date.slice(0, 10));

  const tzOffset = now.getTimezoneOffset();
  const localDateIso = toLocalDateIso(now.getTime(), tzOffset);
  const practicedToday = activeDates.has(localDateIso);
  const sorted = Array.from(activeDates).sort();
  const lastActivityDate = sorted.length > 0 ? sorted[sorted.length - 1] : null;
  const daysSinceLastActivity = lastActivityDate ? Math.max(0, diffDaysIso(localDateIso, lastActivityDate)) : null;

  // Compute compassionate streak (2 rest/grace days inside rolling window)
  const maxGrace = 2;
  const refTime = new Date(`${localDateIso}T12:00:00Z`).getTime();
  let cursor = practicedToday ? refTime : refTime - 86_400_000;
  let currentStreak = 0;
  let graceUsed = 0;
  let pendingGrace = 0;

  for (let i = 0; i < 365; i += 1) {
    const iso = new Date(cursor).toISOString().slice(0, 10);
    if (activeDates.has(iso)) {
      graceUsed += pendingGrace;
      pendingGrace = 0;
      currentStreak += 1;
    } else if (graceUsed + pendingGrace < maxGrace) {
      pendingGrace += 1;
    } else {
      break;
    }
    cursor -= 86_400_000;
  }

  const graceDaysRemaining = Math.max(0, maxGrace - graceUsed);
  const { hour, minute } = getLocalHourMinute(now.getTime(), tzOffset);
  const rescue = parseHHMM(streakRescueTime, '20:00');
  const isRescueWindow =
    formatMinutesSinceMidnight(hour, minute) >= formatMinutesSinceMidnight(rescue.hour, rescue.minute) - 120;

  let tier: NudgeTier = 'preferred';
  if (practicedToday) {
    tier = 'done';
  } else if (daysSinceLastActivity === null) {
    tier = 'fresh';
  } else if (daysSinceLastActivity >= 3) {
    tier = 'backoff';
  } else if (daysSinceLastActivity === 2) {
    tier = 'missed-2';
  } else if (daysSinceLastActivity === 1 && isRescueWindow && currentStreak > 0) {
    tier = 'streak-at-risk';
  } else if (daysSinceLastActivity === 1 && currentStreak > 0) {
    tier = 'preferred';
  } else if (daysSinceLastActivity === 1) {
    tier = 'missed-1';
  }

  return {
    localDateIso,
    practicedToday,
    currentStreak,
    daysSinceLastActivity,
    graceDaysRemaining,
    graceDaysUsed: graceUsed,
    tier,
  };
}

export function buildSmartReminderCopy(opts: {
  kind: ReminderKind;
  tone: ReminderTone;
  discreetLockScreen: boolean;
  streakDays?: number;
  daysSinceLastActivity?: number | null;
  tier?: NudgeTier;
}): ReminderCopy {
  const { kind, tone, discreetLockScreen } = opts;
  const streak = Math.max(0, Math.round(opts.streakDays || 0));
  const daysAway = opts.daysSinceLastActivity ?? 0;
  const tier: NudgeTier =
    opts.tier ||
    (kind === 'streak'
      ? 'streak-at-risk'
      : daysAway >= 3
      ? 'backoff'
      : daysAway >= 2
      ? 'missed-2'
      : 'preferred');

  // Strict privacy guard when discreet lock-screen phrasing is on
  const safeKind: ReminderKind = discreetLockScreen && kind === 'habit' ? 'daily' : kind;

  if (tier === 'streak-at-risk' || safeKind === 'streak') {
    if (tone === 'playful') {
      return {
        title: streak > 0 ? `Udo · Don't let ${streak} day${streak === 1 ? '' : 's'} drift` : 'Udo · Your rose is side-eyeing you',
        body:
          streak > 0
            ? `Your ${streak}-day calm streak is hanging by a thread. One 60-second breath saves it — no excuses.`
            : 'You almost skipped today. Two slow breaths take less time than scrolling.',
        urgency: 'rescue',
        tier: 'streak-at-risk',
        tag: 'udo-streak-rescue',
      };
    }
    if (tone === 'warm') {
      return {
        title: streak > 0 ? `Udo · Keep your ${streak}-day rhythm alive` : 'Udo · Still time for one pause',
        body:
          streak > 0
            ? `Evening check-in: even one quick breathing round keeps your ${streak}-day streak glowing.`
            : 'Before the day wraps up, gift yourself two quiet minutes to exhale.',
        urgency: 'rescue',
        tier: 'streak-at-risk',
        tag: 'udo-streak-rescue',
      };
    }
    return {
      title: 'Udo · Quiet Evening Pause',
      body: 'There is still room for one unhurried breath before tonight.',
      urgency: 'calm',
      tier: 'streak-at-risk',
      tag: 'udo-streak-rescue',
    };
  }

  if (tier === 'missed-2' || tier === 'missed-1') {
    if (tone === 'playful') {
      return {
        title: 'Udo · We saved your cushion',
        body:
          streak > 0
            ? `Your ${streak}-day streak used a rest day. Come back for 60 seconds before the rose starts sighing.`
            : 'Missed yesterday? Happens to everyone. One minute right now flips the script.',
        urgency: 'nudge',
        tier,
        tag: 'udo-missed-nudge',
      };
    }
    if (tone === 'warm') {
      return {
        title: streak > 0 ? `Udo · ${streak}-day streak protected` : 'Udo · Ready for a fresh pause?',
        body:
          streak > 0
            ? 'Your compassionate rest day held your spot. Drop in for a quick breath today.'
            : 'We kept your sanctuary warm. A short soundscape or breath is waiting.',
        urgency: 'nudge',
        tier,
        tag: 'udo-missed-nudge',
      };
    }
    return {
      title: 'Udo Sanctuary',
      body: 'Whenever you have a minute, a quiet space is waiting for you.',
      urgency: 'calm',
      tier,
      tag: 'udo-missed-nudge',
    };
  }

  if (tier === 'backoff') {
    if (tone === 'playful') {
      return {
        title: 'Udo · Still alive over there?',
        body: 'It has been a few days since your last breath. We promise we will not lecture — just drop in for 1 minute.',
        urgency: 'nudge',
        tier: 'backoff',
        tag: 'udo-comeback',
      };
    }
    if (tone === 'warm') {
      return {
        title: 'Udo · A gentle welcome back',
        body: `It has been ${Math.max(3, daysAway)} days. Start fresh with one easy 2-minute pause.`,
        urgency: 'calm',
        tier: 'backoff',
        tag: 'udo-comeback',
      };
    }
    return {
      title: 'Udo · Quiet Check-In',
      body: 'A calm space is always open when you are ready to return.',
      urgency: 'calm',
      tier: 'backoff',
      tag: 'udo-comeback',
    };
  }

  // Regular scheduled alarms (preferred / fresh)
  if (safeKind === 'sleep') {
    return {
      title: 'Udo · Evening Wind-Down',
      body:
        tone === 'playful'
          ? 'Put the loud apps to bed. Soft rain and sleep sounds are calling.'
          : 'Dim the lights and unwind with calming night sounds or slow breathing.',
      urgency: 'calm',
      tier,
      tag: 'udo-alarm-sleep',
    };
  }
  if (safeKind === 'session') {
    return {
      title: 'Udo · Midday Reset',
      body:
        tone === 'playful'
          ? 'Your shoulders just crept up toward your ears. Take a 2-minute reset.'
          : 'Step back for a short guided breathing, yoga, or sound pause.',
      urgency: 'nudge',
      tier,
      tag: 'udo-alarm-session',
    };
  }
  if (safeKind === 'habit' && !discreetLockScreen) {
    return {
      title: 'Udo · Habit Check-In',
      body:
        tone === 'playful'
          ? 'Quick honesty check: log today’s habit win before midnight steals it.'
          : 'Log your daily habit reflection or craving support check-in.',
      urgency: 'nudge',
      tier,
      tag: 'udo-alarm-habit',
    };
  }

  if (tone === 'playful') {
    return {
      title: streak > 0 ? `Udo · Day ${streak + 1} is calling` : 'Udo · Time for your quick calm',
      body:
        streak > 0
          ? `Do not ghost your ${streak}-day streak. Three slow breaths right now keeps the crown.`
          : 'Two minutes of calm beats two hours of tension. Ready to start?',
      urgency: 'nudge',
      tier,
      tag: 'udo-alarm-daily',
    };
  }
  if (tone === 'warm') {
    return {
      title: streak > 0 ? `Udo · Quiet Pause (Day ${streak + 1})` : 'Udo · Quiet Pause',
      body:
        streak > 0
          ? `Keep your ${streak}-day rhythm flowing with a slow, unhurried breath.`
          : 'Take three slow, unhurried breaths today.',
      urgency: 'calm',
      tier,
      tag: 'udo-alarm-daily',
    };
  }
  return {
    title: 'Udo · Quiet Pause',
    body: 'Take three slow, unhurried breaths today.',
    urgency: 'calm',
    tier,
    tag: 'udo-alarm-daily',
  };
}

/**
 * Decides whether to show the subtle, dismissible in-app streak/reminder card on Home.
 */
export function evaluateInAppStreakBanner(
  ctx: StreakNudgeContext,
  settings: ReminderSettingsNormalized,
  now = new Date()
): InAppNudgeState {
  const hidden: InAppNudgeState = {
    visible: false,
    tier: ctx.tier,
    urgency: 'calm',
    title: '',
    body: '',
    ctaLabel: 'Breathe 2 min',
    ctaView: 'breathing-active',
    badgeLabel: '',
  };

  if (ctx.practicedToday) return hidden;
  if (settings.lastNudgeDismissedDate === ctx.localDateIso) return hidden;

  const { hour, minute } = getLocalHourMinute(now.getTime(), now.getTimezoneOffset());
  const nowMin = formatMinutesSinceMidnight(hour, minute);
  const preferred = parseHHMM(settings.reminderTime, '08:30');
  const preferredMin = formatMinutesSinceMidnight(preferred.hour, preferred.minute);
  const rescue = parseHHMM(settings.streakRescueTime, '20:00');
  const rescueMin = formatMinutesSinceMidnight(rescue.hour, rescue.minute);

  // Show when: evening rescue window, missed 1–2+ days, or past preferred reminder time
  const shouldShow =
    ctx.tier === 'streak-at-risk' ||
    ctx.tier === 'missed-1' ||
    ctx.tier === 'missed-2' ||
    ctx.tier === 'backoff' ||
    (settings.dailyReminders && nowMin >= preferredMin) ||
    (settings.streakRescueEnabled && nowMin >= rescueMin - 120);

  if (!shouldShow) return hidden;

  const kind: ReminderKind = ctx.tier === 'streak-at-risk' ? 'streak' : 'daily';
  const copy = buildSmartReminderCopy({
    kind,
    tone: settings.tone,
    discreetLockScreen: settings.discreetLockScreen,
    streakDays: ctx.currentStreak,
    daysSinceLastActivity: ctx.daysSinceLastActivity,
    tier: ctx.tier,
  });

  const badgeLabel =
    ctx.tier === 'streak-at-risk' && ctx.currentStreak > 0
      ? `${ctx.currentStreak}-day streak at risk`
      : ctx.tier === 'missed-2' && ctx.currentStreak > 0
      ? `Rest day used · ${ctx.graceDaysRemaining} left`
      : ctx.tier === 'backoff'
      ? `${Math.max(3, ctx.daysSinceLastActivity || 3)} days away`
      : ctx.currentStreak > 0
      ? `${ctx.currentStreak}-day streak`
      : 'Daily nudge';

  return {
    visible: true,
    tier: ctx.tier,
    urgency: copy.urgency,
    title: copy.title.replace(/^Udo ·\s*/, ''),
    body: copy.body,
    ctaLabel: ctx.tier === 'streak-at-risk' ? 'Save Streak' : 'Quick Breath',
    ctaView: 'breathing-active',
    badgeLabel,
  };
}

/**
 * Pure server-side scheduler evaluator for background Web Push delivery.
 * Checks quiet hours, already-completed today, backoff cadence, duplicate slot guards,
 * and matches enabled alarm slots OR evening streak rescue within a tolerance window.
 */
export function evaluateScheduledPushForRecord(
  record: PushSubscriptionRecord,
  nowMs: number,
  windowMinutes = 10
): { shouldSend: boolean; slotKey?: string; copy?: ReminderCopy } {
  if (!record.enabled) return { shouldSend: false };

  const localDateIso = toLocalDateIso(nowMs, record.timezoneOffsetMinutes);
  const { hour, minute } = getLocalHourMinute(nowMs, record.timezoneOffsetMinutes);
  const nowMin = formatMinutesSinceMidnight(hour, minute);

  // Already checked in today? Never nag.
  if (record.lastActivityDateIso && record.lastActivityDateIso.slice(0, 10) === localDateIso) {
    return { shouldSend: false };
  }

  // Respect quiet hours
  if (
    record.quietHoursEnabled &&
    isWithinQuietHours(hour, minute, record.quietHoursStart, record.quietHoursEnd)
  ) {
    return { shouldSend: false };
  }

  const daysSince = record.lastActivityDateIso
    ? Math.max(0, diffDaysIso(localDateIso, record.lastActivityDateIso))
    : null;

  // Back-off: when away 3+ days, only nudge every 3rd day so users don't mute notifications
  if (daysSince !== null && daysSince >= 3 && daysSince % 3 !== 0) {
    return { shouldSend: false };
  }

  const isInWindow = (hhmm: string): boolean => {
    const parsed = parseHHMM(hhmm, '08:30');
    const target = formatMinutesSinceMidnight(parsed.hour, parsed.minute);
    const diff = nowMin - target;
    return diff >= 0 && diff < windowMinutes;
  };

  const sentSet = new Set(record.lastSentKeys || []);

  // Priority 1: Streak Rescue evening nudge
  if (record.streakRescueEnabled && isInWindow(record.streakRescueTime)) {
    const slotKey = `${localDateIso}:streak-rescue`;
    if (!sentSet.has(slotKey)) {
      return {
        shouldSend: true,
        slotKey,
        copy: buildSmartReminderCopy({
          kind: 'streak',
          tone: record.tone,
          discreetLockScreen: record.discreetLockScreen,
          streakDays: record.currentStreak,
          daysSinceLastActivity: daysSince,
          tier: daysSince !== null && daysSince >= 3 ? 'backoff' : 'streak-at-risk',
        }),
      };
    }
  }

  // Priority 2: Custom enabled alarm slots
  for (const alarm of record.alarms || []) {
    if (!alarm.enabled) continue;
    if (!isInWindow(alarm.time)) continue;
    const slotKey = `${localDateIso}:${alarm.id}`;
    if (sentSet.has(slotKey)) continue;
    const tier: NudgeTier =
      daysSince === null
        ? 'fresh'
        : daysSince >= 3
        ? 'backoff'
        : daysSince === 2
        ? 'missed-2'
        : 'preferred';
    return {
      shouldSend: true,
      slotKey,
      copy: buildSmartReminderCopy({
        kind: alarm.kind,
        tone: record.tone,
        discreetLockScreen: record.discreetLockScreen,
        streakDays: record.currentStreak,
        daysSinceLastActivity: daysSince,
        tier,
      }),
    };
  }

  return { shouldSend: false };
}

/**
 * Formats a concise human-readable summary of active reminders for Profile Settings list rows.
 */
export function summarizeReminderSchedule(raw?: Partial<UserPreferences['notifications']> | null): string {
  const s = normalizeReminderSettings(raw);
  const enabledAlarms = s.customAlarms.filter((a) => a.enabled);
  if (enabledAlarms.length === 0 && !s.streakRescueEnabled) {
    return 'Quiet mode';
  }
  const parts: string[] = [];
  if (enabledAlarms.length === 1) {
    parts.push(`${enabledAlarms[0].label} ${enabledAlarms[0].time}`);
  } else if (enabledAlarms.length > 1) {
    parts.push(`${enabledAlarms.length} alarms`);
  }
  if (s.streakRescueEnabled) {
    parts.push(`rescue ${s.streakRescueTime}`);
  }
  if (s.pushSubscribed) {
    parts.push('push on');
  }
  return parts.join(' · ');
}
