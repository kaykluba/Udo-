import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import * as webpush from 'web-push';
import { ReminderAlarmSlot, ReminderTone } from '../types/wellness.ts';
import {
  PushSubscriptionRecord,
  buildSmartReminderCopy,
  evaluateScheduledPushForRecord,
  parseHHMM,
} from './reminderEngine.ts';

interface VapidKeys {
  publicKey: string;
  privateKey: string;
  subject: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const VAPID_FILE = path.join(DATA_DIR, 'vapid-keys.json');
const SUBS_FILE = path.join(DATA_DIR, 'push-subscriptions.json');
const MAX_SUBSCRIPTIONS = 1000;
const MAX_SENT_KEYS_PER_SUB = 32;

let vapidKeys: VapidKeys | null = null;
let subscriptions: PushSubscriptionRecord[] = [];
let schedulerTimer: NodeJS.Timeout | null = null;
let initialized = false;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadOrCreateVapidKeys(): VapidKeys {
  const envPub = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPriv = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:reminders@udo.sanctuary').trim();

  if (envPub && envPriv) {
    return { publicKey: envPub, privateKey: envPriv, subject };
  }

  try {
    if (fs.existsSync(VAPID_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf8')) as Partial<VapidKeys>;
      if (parsed.publicKey && parsed.privateKey) {
        return {
          publicKey: parsed.publicKey,
          privateKey: parsed.privateKey,
          subject: parsed.subject || subject,
        };
      }
    }
  } catch {
    // Regenerate cleanly if file is unreadable
  }

  const generated = webpush.generateVAPIDKeys();
  const created: VapidKeys = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject,
  };
  try {
    ensureDataDir();
    fs.writeFileSync(VAPID_FILE, JSON.stringify(created, null, 2), { mode: 0o600 });
  } catch {
    // Keep in memory if filesystem is read-only
  }
  return created;
}

function loadSubscriptions(): PushSubscriptionRecord[] {
  try {
    if (fs.existsSync(SUBS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SUBS_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        return parsed.slice(0, MAX_SUBSCRIPTIONS);
      }
    }
  } catch {
    // Ignore corrupted file
  }
  return [];
}

function saveSubscriptions(): void {
  try {
    ensureDataDir();
    fs.writeFileSync(SUBS_FILE, JSON.stringify(subscriptions, null, 2), { mode: 0o600 });
  } catch {
    // Ignore read-only filesystem
  }
}

export function initPushService(): void {
  if (initialized) return;
  initialized = true;
  vapidKeys = loadOrCreateVapidKeys();
  webpush.setVapidDetails(vapidKeys.subject, vapidKeys.publicKey, vapidKeys.privateKey);
  subscriptions = loadSubscriptions();

  // Check every 60s for due reminders (quiet hours, backoff, deduped per local date + slot)
  if (!schedulerTimer) {
    schedulerTimer = setInterval(() => {
      void runPushSchedulerTick();
    }, 60_000);
    if (typeof schedulerTimer.unref === 'function') {
      schedulerTimer.unref();
    }
  }
}

export function getPublicVapidKey(): string {
  initPushService();
  return vapidKeys?.publicKey || '';
}

export function getPushStats(): { activeCount: number } {
  initPushService();
  return { activeCount: subscriptions.filter((s) => s.enabled).length };
}

function sanitizeEndpoint(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:') return null;
    return u.toString();
  } catch {
    return null;
  }
}

function sanitizeHHMM(raw: unknown, fallback: string): string {
  const { hour, minute } = parseHHMM(typeof raw === 'string' ? raw : fallback, fallback);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function sanitizeAlarms(raw: unknown): ReminderAlarmSlot[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 6)
    .map((item, idx) => ({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim().slice(0, 48)
          : `alarm-${idx + 1}`,
      label:
        typeof item.label === 'string' && item.label.trim()
          ? item.label.trim().slice(0, 40)
          : 'Reminder',
      time: sanitizeHHMM(item.time, '08:30'),
      enabled: Boolean(item.enabled),
      kind:
        item.kind === 'daily' || item.kind === 'session' || item.kind === 'habit' || item.kind === 'sleep'
          ? item.kind
          : 'daily',
    }));
}

function hashEndpoint(endpoint: string): string {
  return crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 24);
}

export function upsertPushSubscription(body: Record<string, unknown>):
  | { ok: true; id: string; activeCount: number }
  | { ok: false; error: string } {
  initPushService();
  const subRaw = body.subscription as Record<string, unknown> | undefined;
  const endpoint = sanitizeEndpoint(subRaw?.endpoint);
  const keysRaw = subRaw?.keys as Record<string, unknown> | undefined;
  const p256dh = typeof keysRaw?.p256dh === 'string' ? keysRaw.p256dh.trim().slice(0, 512) : '';
  const auth = typeof keysRaw?.auth === 'string' ? keysRaw.auth.trim().slice(0, 256) : '';

  if (!endpoint || !p256dh || !auth) {
    return { ok: false, error: 'A valid Web Push subscription (HTTPS endpoint, p256dh, auth) is required.' };
  }

  const rawTz = Number(body.timezoneOffsetMinutes);
  const timezoneOffsetMinutes = Number.isFinite(rawTz)
    ? Math.max(-840, Math.min(840, Math.round(rawTz)))
    : 0;
  const toneRaw = body.tone;
  const tone: ReminderTone =
    toneRaw === 'gentle' || toneRaw === 'warm' || toneRaw === 'playful' ? toneRaw : 'warm';
  const rawStreak = Number(body.currentStreak);
  const currentStreak = Number.isFinite(rawStreak) ? Math.max(0, Math.min(3650, Math.round(rawStreak))) : 0;
  const lastActivityDateIso =
    typeof body.lastActivityDateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.lastActivityDateIso)
      ? body.lastActivityDateIso
      : null;

  const id = hashEndpoint(endpoint);
  const existingIdx = subscriptions.findIndex((s) => s.id === id);
  const existingSent = existingIdx >= 0 ? subscriptions[existingIdx].lastSentKeys : [];

  const record: PushSubscriptionRecord = {
    id,
    endpoint,
    keys: { p256dh, auth },
    timezoneOffsetMinutes,
    enabled: body.enabled !== false,
    discreetLockScreen: body.discreetLockScreen !== false,
    tone,
    alarms: sanitizeAlarms(body.alarms),
    streakRescueEnabled: body.streakRescueEnabled !== false,
    streakRescueTime: sanitizeHHMM(body.streakRescueTime, '20:00'),
    quietHoursEnabled: body.quietHoursEnabled !== false,
    quietHoursStart: sanitizeHHMM(body.quietHoursStart, '22:30'),
    quietHoursEnd: sanitizeHHMM(body.quietHoursEnd, '07:00'),
    currentStreak,
    lastActivityDateIso,
    lastSentKeys: existingSent,
    updatedAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    subscriptions[existingIdx] = record;
  } else {
    subscriptions.unshift(record);
    if (subscriptions.length > MAX_SUBSCRIPTIONS) {
      subscriptions.length = MAX_SUBSCRIPTIONS;
    }
  }
  saveSubscriptions();
  return { ok: true, id, activeCount: subscriptions.filter((s) => s.enabled).length };
}

export function updatePushActivityState(body: Record<string, unknown>): { ok: boolean; updated: boolean } {
  initPushService();
  const endpoint = sanitizeEndpoint(body.endpoint);
  if (!endpoint) return { ok: false, updated: false };
  const id = hashEndpoint(endpoint);
  const idx = subscriptions.findIndex((s) => s.id === id);
  if (idx < 0) return { ok: true, updated: false };

  const cur = subscriptions[idx];
  const rawStreak = Number(body.currentStreak);
  const currentStreak = Number.isFinite(rawStreak)
    ? Math.max(0, Math.min(3650, Math.round(rawStreak)))
    : cur.currentStreak;
  const lastActivityDateIso =
    typeof body.lastActivityDateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.lastActivityDateIso)
      ? body.lastActivityDateIso
      : cur.lastActivityDateIso;

  subscriptions[idx] = {
    ...cur,
    currentStreak,
    lastActivityDateIso,
    tone:
      body.tone === 'gentle' || body.tone === 'warm' || body.tone === 'playful' ? body.tone : cur.tone,
    discreetLockScreen:
      typeof body.discreetLockScreen === 'boolean' ? body.discreetLockScreen : cur.discreetLockScreen,
    alarms: Array.isArray(body.alarms) ? sanitizeAlarms(body.alarms) : cur.alarms,
    streakRescueEnabled:
      typeof body.streakRescueEnabled === 'boolean' ? body.streakRescueEnabled : cur.streakRescueEnabled,
    streakRescueTime:
      typeof body.streakRescueTime === 'string'
        ? sanitizeHHMM(body.streakRescueTime, cur.streakRescueTime)
        : cur.streakRescueTime,
    quietHoursEnabled:
      typeof body.quietHoursEnabled === 'boolean' ? body.quietHoursEnabled : cur.quietHoursEnabled,
    quietHoursStart:
      typeof body.quietHoursStart === 'string'
        ? sanitizeHHMM(body.quietHoursStart, cur.quietHoursStart)
        : cur.quietHoursStart,
    quietHoursEnd:
      typeof body.quietHoursEnd === 'string'
        ? sanitizeHHMM(body.quietHoursEnd, cur.quietHoursEnd)
        : cur.quietHoursEnd,
    enabled: typeof body.enabled === 'boolean' ? body.enabled : cur.enabled,
    updatedAt: new Date().toISOString(),
  };
  saveSubscriptions();
  return { ok: true, updated: true };
}

export function removePushSubscription(endpointRaw: unknown): { ok: boolean; removed: boolean } {
  initPushService();
  const endpoint = sanitizeEndpoint(endpointRaw);
  if (!endpoint) return { ok: false, removed: false };
  const id = hashEndpoint(endpoint);
  const before = subscriptions.length;
  subscriptions = subscriptions.filter((s) => s.id !== id);
  const removed = subscriptions.length < before;
  if (removed) saveSubscriptions();
  return { ok: true, removed };
}

export async function sendTestPush(
  endpointRaw: unknown,
  tone: ReminderTone = 'warm',
  discreetLockScreen = true,
  streakDays = 3
): Promise<{ ok: boolean; error?: string }> {
  initPushService();
  const endpoint = sanitizeEndpoint(endpointRaw);
  if (!endpoint) return { ok: false, error: 'Valid push subscription endpoint required.' };
  const record = subscriptions.find((s) => s.id === hashEndpoint(endpoint));
  if (!record) return { ok: false, error: 'Device subscription not found. Enable background push first.' };

  const copy = buildSmartReminderCopy({
    kind: 'streak',
    tone,
    discreetLockScreen,
    streakDays,
    tier: 'streak-at-risk',
  });

  try {
    await webpush.sendNotification(
      { endpoint: record.endpoint, keys: record.keys },
      JSON.stringify({ title: copy.title, body: copy.body, tag: 'udo-push-test', url: '/' })
    );
    return { ok: true };
  } catch (err: unknown) {
    const statusCode = (err as { statusCode?: number })?.statusCode;
    if (statusCode === 404 || statusCode === 410) {
      subscriptions = subscriptions.filter((s) => s.id !== record.id);
      saveSubscriptions();
    }
    return { ok: false, error: 'Push service rejected delivery for this device.' };
  }
}

export async function runPushSchedulerTick(nowMs = Date.now()): Promise<{ sent: number; pruned: number }> {
  initPushService();
  let sent = 0;
  let pruned = 0;
  let dirty = false;
  const expiredIds = new Set<string>();

  for (const record of subscriptions) {
    const evalRes = evaluateScheduledPushForRecord(record, nowMs, 10);
    if (!evalRes.shouldSend || !evalRes.slotKey || !evalRes.copy) continue;

    try {
      await webpush.sendNotification(
        { endpoint: record.endpoint, keys: record.keys },
        JSON.stringify({
          title: evalRes.copy.title,
          body: evalRes.copy.body,
          tag: evalRes.copy.tag,
          url: '/',
        })
      );
      record.lastSentKeys = [evalRes.slotKey, ...(record.lastSentKeys || [])].slice(
        0,
        MAX_SENT_KEYS_PER_SUB
      );
      record.updatedAt = new Date().toISOString();
      sent += 1;
      dirty = true;
    } catch (err: unknown) {
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        expiredIds.add(record.id);
        pruned += 1;
        dirty = true;
      }
    }
  }

  if (expiredIds.size > 0) {
    subscriptions = subscriptions.filter((s) => !expiredIds.has(s.id));
  }
  if (dirty) saveSubscriptions();
  return { sent, pruned };
}
