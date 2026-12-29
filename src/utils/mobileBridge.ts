import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';
import { UserPreferences } from '../types/wellness';
import { buildReminderNotificationContent, parseReminderTimeHHMM } from './wellnessLogic';
import {
  buildSmartReminderCopy,
  formatMinutesSinceMidnight,
  isWithinQuietHours,
  normalizeReminderSettings,
  parseHHMM,
} from './reminderEngine';

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, cb: () => void) => void;
}

interface WakeLockCapableNavigator {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

class MobileCapabilitiesBridge {
  private wakeLockReasons = new Set<string>();
  private wakeSentinel: WakeLockSentinelLike | null = null;
  private visibilityListenerBound = false;
  private webReminderTimer: number | null = null;

  public isNativeApp(): boolean {
    try {
      return Capacitor.isNativePlatform();
    } catch {
      return false;
    }
  }

  private ensureVisibilityListener() {
    if (this.visibilityListenerBound || typeof document === 'undefined') return;
    this.visibilityListenerBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.wakeLockReasons.size > 0) {
        void this.requestPlatformWakeLock();
      }
    });
  }

  private async requestPlatformWakeLock(): Promise<boolean> {
    if (typeof navigator === 'undefined') return false;
    const nav = navigator as unknown as WakeLockCapableNavigator;
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') {
      return false;
    }
    if (this.wakeSentinel && !this.wakeSentinel.released) {
      return true;
    }
    try {
      const sentinel = await nav.wakeLock.request('screen');
      this.wakeSentinel = sentinel;
      sentinel.addEventListener?.('release', () => {
        if (this.wakeSentinel === sentinel) {
          this.wakeSentinel = null;
        }
      });
      return true;
    } catch {
      // Expected if browser tab is hidden, battery saver denies wake lock, or headless browser lacks API
      return false;
    }
  }

  public async acquireWakeLock(reason: string): Promise<boolean> {
    this.wakeLockReasons.add(reason);
    this.ensureVisibilityListener();
    return this.requestPlatformWakeLock();
  }

  public async releaseWakeLock(reason?: string): Promise<void> {
    if (reason) {
      this.wakeLockReasons.delete(reason);
    } else {
      this.wakeLockReasons.clear();
    }

    if (this.wakeLockReasons.size === 0 && this.wakeSentinel) {
      try {
        await this.wakeSentinel.release();
      } catch {
        // Ignore release errors
      }
      this.wakeSentinel = null;
    }
  }

  public hasActiveWakeLock(): boolean {
    return this.wakeLockReasons.size > 0;
  }

  public updateMediaSessionMetadata(opts: {
    title: string;
    artist?: string;
    album?: string;
    artworkUrl?: string;
  }): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const MediaMeta = (window as unknown as { MediaMetadata?: typeof MediaMetadata }).MediaMetadata;
      if (MediaMeta) {
        navigator.mediaSession.metadata = new MediaMeta({
          title: opts.title,
          artist: opts.artist || 'Udo Sanctuary',
          album: opts.album || 'Mindful Practice',
          artwork: [
            {
              src: opts.artworkUrl || '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
            },
          ],
        });
      }
    } catch {
      // Ignore MediaSession errors on unsupported platforms
    }
  }

  public setMediaSessionPlaybackState(state: 'playing' | 'paused' | 'none'): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = state;
    } catch {
      // Ignore
    }
  }

  public registerMediaSessionHandlers(handlers: {
    onPlay?: () => void;
    onPause?: () => void;
    onStop?: () => void;
    onPrevTrack?: () => void;
    onNextTrack?: () => void;
  }): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const bind = (action: MediaSessionAction, fn?: () => void) => {
      try {
        ms.setActionHandler(action, fn || null);
      } catch {
        // Action unsupported on platform
      }
    };
    bind('play', handlers.onPlay);
    bind('pause', handlers.onPause);
    bind('stop', handlers.onStop);
    bind('previoustrack', handlers.onPrevTrack);
    bind('nexttrack', handlers.onNextTrack);
  }

  public clearMediaSession(): void {
    this.setMediaSessionPlaybackState('none');
    this.registerMediaSessionHandlers({});
  }

  public async triggerGentleHaptic(): Promise<void> {
    if (this.isNativeApp()) {
      try {
        await Haptics.impact({ style: ImpactStyle.Light });
        return;
      } catch {
        // Fallback to web vibration
      }
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(24);
      } catch {
        // Ignore
      }
    }
  }

  public async syncNativeSystemChrome(isDark: boolean, surfaceHex?: string): Promise<void> {
    if (!this.isNativeApp()) return;
    try {
      await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
      if (surfaceHex) {
        await StatusBar.setBackgroundColor({ color: surfaceHex });
      }
    } catch {
      // Ignore on web/unsupported Capacitor shells
    }
  }

  public async getNotificationPermissionStatus(): Promise<
    'granted' | 'denied' | 'default' | 'unsupported'
  > {
    if (this.isNativeApp()) {
      try {
        const res = await LocalNotifications.checkPermissions();
        if (res.display === 'granted') return 'granted';
        if (res.display === 'denied') return 'denied';
        return 'default';
      } catch {
        return 'unsupported';
      }
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return window.Notification.permission;
  }

  public async requestNotificationPermission(): Promise<
    'granted' | 'denied' | 'default' | 'unsupported'
  > {
    if (this.isNativeApp()) {
      try {
        const res = await LocalNotifications.requestPermissions();
        if (res.display === 'granted') return 'granted';
        if (res.display === 'denied') return 'denied';
        return 'default';
      } catch {
        return 'unsupported';
      }
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    try {
      return await window.Notification.requestPermission();
    } catch {
      return window.Notification.permission;
    }
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const buffer = new ArrayBuffer(rawData.length);
    const output = new Uint8Array(buffer);
    for (let i = 0; i < rawData.length; i += 1) {
      output[i] = rawData.charCodeAt(i);
    }
    return output;
  }

  public isWebPushSupported(): boolean {
    if (typeof window === 'undefined' || this.isNativeApp()) return false;
    return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  }

  private async getPushSwRegistration(): Promise<ServiceWorkerRegistration | null> {
    if (!this.isWebPushSupported()) return null;
    try {
      const existing = await navigator.serviceWorker.getRegistration('/udo-push/');
      if (existing) return existing;
      return await navigator.serviceWorker.register('/push-sw.js', { scope: '/udo-push/' });
    } catch {
      return null;
    }
  }

  public async getWebPushSubscription(): Promise<PushSubscription | null> {
    if (!this.isWebPushSupported()) return null;
    try {
      const reg = await navigator.serviceWorker.getRegistration('/udo-push/');
      if (!reg) return null;
      return await reg.pushManager.getSubscription();
    } catch {
      return null;
    }
  }

  public async subscribeWebPush(
    prefs: UserPreferences['notifications'],
    activity: { currentStreak: number; lastActivityDateIso: string | null }
  ): Promise<{ ok: boolean; endpoint?: string; message: string }> {
    if (!this.isWebPushSupported()) {
      return {
        ok: false,
        message: 'Background web push is not supported in this browser — local reminders stay active.',
      };
    }

    const perm = await this.requestNotificationPermission();
    if (perm !== 'granted') {
      return {
        ok: false,
        message:
          perm === 'denied'
            ? 'Notifications are blocked in browser settings. Enable them to receive background alerts.'
            : 'Notification permission was not granted.',
      };
    }

    try {
      const keyRes = await fetch('/api/push/public-key');
      if (!keyRes.ok) {
        return { ok: false, message: 'Background push server is currently unavailable.' };
      }
      const keyData = (await keyRes.json()) as { publicKey?: string };
      if (!keyData.publicKey) {
        return { ok: false, message: 'Push public key missing from server.' };
      }

      const reg = await this.getPushSwRegistration();
      if (!reg) {
        return { ok: false, message: 'Could not register the background push service worker.' };
      }

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: this.urlBase64ToUint8Array(keyData.publicKey),
        });
      }

      const norm = normalizeReminderSettings(prefs);
      const saveRes = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscription: sub.toJSON(),
          timezoneOffsetMinutes: new Date().getTimezoneOffset(),
          enabled: true,
          discreetLockScreen: norm.discreetLockScreen,
          tone: norm.tone,
          alarms: norm.customAlarms,
          streakRescueEnabled: norm.streakRescueEnabled,
          streakRescueTime: norm.streakRescueTime,
          quietHoursEnabled: norm.quietHoursEnabled,
          quietHoursStart: norm.quietHoursStart,
          quietHoursEnd: norm.quietHoursEnd,
          currentStreak: activity.currentStreak,
          lastActivityDateIso: activity.lastActivityDateIso,
        }),
      });

      if (!saveRes.ok) {
        return { ok: false, message: 'Could not save background push subscription.' };
      }

      return {
        ok: true,
        endpoint: sub.endpoint,
        message: 'Background push enabled — reminders arrive even when the browser is closed.',
      };
    } catch {
      return {
        ok: false,
        message: 'Could not enable background push on this browser. Local reminders still work.',
      };
    }
  }

  public async syncWebPushActivity(
    prefs: UserPreferences['notifications'],
    activity: { currentStreak: number; lastActivityDateIso: string | null }
  ): Promise<void> {
    if (!this.isWebPushSupported()) return;
    try {
      const sub = await this.getWebPushSubscription();
      if (!sub) return;
      const norm = normalizeReminderSettings(prefs);
      await fetch('/api/push/activity', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: sub.endpoint,
          enabled: norm.customAlarms.some((a) => a.enabled) || norm.streakRescueEnabled,
          discreetLockScreen: norm.discreetLockScreen,
          tone: norm.tone,
          alarms: norm.customAlarms,
          streakRescueEnabled: norm.streakRescueEnabled,
          streakRescueTime: norm.streakRescueTime,
          quietHoursEnabled: norm.quietHoursEnabled,
          quietHoursStart: norm.quietHoursStart,
          quietHoursEnd: norm.quietHoursEnd,
          currentStreak: activity.currentStreak,
          lastActivityDateIso: activity.lastActivityDateIso,
        }),
      });
    } catch {
      // Silent best-effort sync
    }
  }

  public async unsubscribeWebPush(): Promise<{ ok: boolean; message: string }> {
    if (!this.isWebPushSupported()) {
      return { ok: true, message: 'Background push is off.' };
    }
    try {
      const sub = await this.getWebPushSubscription();
      if (sub) {
        await fetch('/api/push/unsubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => {});
        await sub.unsubscribe().catch(() => {});
      }
      return { ok: true, message: 'Background push disabled. Local and in-app nudges stay ready.' };
    } catch {
      return { ok: false, message: 'Could not cleanly disable background push.' };
    }
  }

  public async syncScheduledReminders(
    prefs: UserPreferences['notifications'],
    streakContext?: { currentStreak?: number; practicedToday?: boolean; daysSinceLastActivity?: number | null }
  ): Promise<{
    scheduledCount: number;
    permission: 'granted' | 'denied' | 'default' | 'unsupported';
    mode: 'native' | 'web' | 'quiet';
  }> {
    if (this.webReminderTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.webReminderTimer);
      this.webReminderTimer = null;
    }

    const norm = normalizeReminderSettings(prefs);
    const activeAlarms = norm.customAlarms.filter((a) => a.enabled);
    const totalWanted = activeAlarms.length + (norm.streakRescueEnabled ? 1 : 0);

    if (this.isNativeApp()) {
      try {
        await LocalNotifications.cancel({
          notifications: [
            { id: 101 },
            { id: 102 },
            { id: 103 },
            { id: 104 },
            { id: 105 },
            { id: 106 },
            { id: 199 },
          ],
        });
      } catch {
        // Ignore if none scheduled yet
      }
    }

    const permission = await this.getNotificationPermissionStatus();
    if (totalWanted === 0) {
      return { scheduledCount: 0, permission, mode: 'quiet' };
    }

    const streakDays = streakContext?.currentStreak || 0;
    const daysAway = streakContext?.daysSinceLastActivity ?? 0;

    if (this.isNativeApp() && permission === 'granted') {
      try {
        const notifications = activeAlarms.slice(0, 6).map((alarm, idx) => {
          const { hour, minute } = parseHHMM(alarm.time, norm.reminderTime);
          const content = buildSmartReminderCopy({
            kind: alarm.kind,
            tone: norm.tone,
            discreetLockScreen: norm.discreetLockScreen,
            streakDays,
            daysSinceLastActivity: daysAway,
          });
          return {
            id: 101 + idx,
            title: content.title,
            body: content.body,
            schedule: {
              on: { hour, minute },
              repeats: true,
              allowWhileIdle: true,
            },
          };
        });

        if (norm.streakRescueEnabled && !streakContext?.practicedToday) {
          const { hour, minute } = parseHHMM(norm.streakRescueTime, '20:00');
          if (
            !norm.quietHoursEnabled ||
            !isWithinQuietHours(hour, minute, norm.quietHoursStart, norm.quietHoursEnd)
          ) {
            const rescueCopy = buildSmartReminderCopy({
              kind: 'streak',
              tone: norm.tone,
              discreetLockScreen: norm.discreetLockScreen,
              streakDays,
              daysSinceLastActivity: daysAway,
              tier: 'streak-at-risk',
            });
            notifications.push({
              id: 199,
              title: rescueCopy.title,
              body: rescueCopy.body,
              schedule: {
                on: { hour, minute },
                repeats: true,
                allowWhileIdle: true,
              },
            });
          }
        }

        await LocalNotifications.schedule({ notifications });
        return { scheduledCount: notifications.length, permission, mode: 'native' };
      } catch {
        return { scheduledCount: 0, permission, mode: 'native' };
      }
    }

    // Active-tab browser fallback timer: pick the soonest enabled alarm (or streak rescue)
    if (typeof window !== 'undefined' && permission === 'granted') {
      const now = new Date();
      const candidates: Array<{ time: Date; kind: 'daily' | 'session' | 'habit' | 'sleep' | 'streak' }> = [];

      const pushCandidate = (hhmm: string, kind: 'daily' | 'session' | 'habit' | 'sleep' | 'streak') => {
        const { hour, minute } = parseReminderTimeHHMM(hhmm);
        if (
          norm.quietHoursEnabled &&
          isWithinQuietHours(hour, minute, norm.quietHoursStart, norm.quietHoursEnd)
        ) {
          return;
        }
        const candidate = new Date(now);
        candidate.setHours(hour, minute, 0, 0);
        if (candidate.getTime() <= now.getTime()) {
          if (streakContext?.practicedToday && kind === 'streak') {
            candidate.setDate(candidate.getDate() + 1);
          } else {
            candidate.setDate(candidate.getDate() + 1);
          }
        } else if (streakContext?.practicedToday && formatMinutesSinceMidnight(hour, minute) >= 0) {
          candidate.setDate(candidate.getDate() + 1);
        }
        candidates.push({ time: candidate, kind });
      };

      for (const alarm of activeAlarms) {
        pushCandidate(alarm.time, alarm.kind);
      }
      if (norm.streakRescueEnabled) {
        pushCandidate(norm.streakRescueTime, 'streak');
      }

      candidates.sort((a, b) => a.time.getTime() - b.time.getTime());
      const nextItem = candidates[0];
      if (nextItem) {
        const delayMs = Math.max(1000, Math.min(2147483640, nextItem.time.getTime() - now.getTime()));
        const content = buildSmartReminderCopy({
          kind: nextItem.kind,
          tone: norm.tone,
          discreetLockScreen: norm.discreetLockScreen,
          streakDays,
          daysSinceLastActivity: daysAway,
          tier: nextItem.kind === 'streak' ? 'streak-at-risk' : undefined,
        });
        this.webReminderTimer = window.setTimeout(() => {
          void this.dispatchWebNotification(content.title, content.body);
        }, delayMs);
      }
    }

    return {
      scheduledCount: permission === 'granted' ? totalWanted : 0,
      permission,
      mode: 'web',
    };
  }

  private async dispatchWebNotification(title: string, body: string): Promise<boolean> {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    if (window.Notification.permission !== 'granted') return false;
    try {
      if ('serviceWorker' in navigator) {
        const pushReg = await navigator.serviceWorker.getRegistration('/udo-push/');
        if (pushReg && typeof pushReg.showNotification === 'function') {
          await pushReg.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
          });
          return true;
        }
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
          });
          return true;
        }
      }
      new window.Notification(title, {
        body,
        icon: '/pwa-192x192.png',
      });
      return true;
    } catch {
      return false;
    }
  }

  public async sendTestNotification(
    discreetLockScreen: boolean,
    opts?: {
      tone?: 'gentle' | 'warm' | 'playful';
      streakDays?: number;
      tier?: 'preferred' | 'streak-at-risk';
    }
  ): Promise<{ delivered: boolean; mode: 'native' | 'web' | 'push' | 'preview'; message: string }> {
    const content = opts?.tone
      ? buildSmartReminderCopy({
          kind: opts.tier === 'streak-at-risk' ? 'streak' : 'daily',
          tone: opts.tone,
          discreetLockScreen,
          streakDays: opts.streakDays ?? 3,
          tier: opts.tier ?? 'streak-at-risk',
        })
      : buildReminderNotificationContent('daily', discreetLockScreen);

    let permission = await this.getNotificationPermissionStatus();
    if (permission === 'default') {
      permission = await this.requestNotificationPermission();
    }

    if (this.isNativeApp() && permission === 'granted') {
      try {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: 999,
              title: content.title,
              body: content.body,
              schedule: { at: new Date(Date.now() + 800) },
            },
          ],
        });
        return {
          delivered: true,
          mode: 'native',
          message: `Test alert scheduled: "${content.title} — ${content.body}"`,
        };
      } catch {
        // Fall through
      }
    }

    // Try real Web Push round-trip first if subscribed
    if (this.isWebPushSupported()) {
      const sub = await this.getWebPushSubscription();
      if (sub) {
        try {
          const pushRes = await fetch('/api/push/test', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              endpoint: sub.endpoint,
              tone: opts?.tone || 'warm',
              discreetLockScreen,
              streakDays: opts?.streakDays ?? 3,
            }),
          });
          if (pushRes.ok) {
            return {
              delivered: true,
              mode: 'push',
              message: `Background push delivered: "${content.title} — ${content.body}"`,
            };
          }
        } catch {
          // Fall through to local notification
        }
      }
    }

    if (permission === 'granted') {
      const ok = await this.dispatchWebNotification(content.title, content.body);
      if (ok) {
        return {
          delivered: true,
          mode: 'web',
          message: `Notification sent: "${content.title} — ${content.body}"`,
        };
      }
    }

    return {
      delivered: false,
      mode: 'preview',
      message:
        permission === 'denied'
          ? `Browser notifications are blocked. Preview: "${content.title} — ${content.body}"`
          : `Preview: "${content.title} — ${content.body}"`,
    };
  }
}

export const mobileBridge = new MobileCapabilitiesBridge();

/**
 * Acquires Screen Wake Lock while an active studio or practice stage is running,
 * and releases cleanly when paused or unmounted.
 */
export function useWakeLock(active: boolean, reason: string): void {
  useEffect(() => {
    if (!active) {
      void mobileBridge.releaseWakeLock(reason);
      return;
    }
    void mobileBridge.acquireWakeLock(reason);
    return () => {
      void mobileBridge.releaseWakeLock(reason);
    };
  }, [active, reason]);
}

/**
 * Registers MediaSession metadata, playback state, and lock-screen hardware controls
 * for active fullscreen studios and audio/video journeys.
 */
export function useMediaSession(opts: {
  active: boolean;
  isPlaying: boolean;
  title: string;
  artist?: string;
  album?: string;
  onPlay?: () => void;
  onPause?: () => void;
  onStop?: () => void;
  onPrevTrack?: () => void;
  onNextTrack?: () => void;
}): void {
  const { active, isPlaying, title, artist, album, onPlay, onPause, onStop, onPrevTrack, onNextTrack } =
    opts;
  const handlersRef = useRef({ onPlay, onPause, onStop, onPrevTrack, onNextTrack });
  handlersRef.current = { onPlay, onPause, onStop, onPrevTrack, onNextTrack };
  const hasPrev = Boolean(onPrevTrack);
  const hasNext = Boolean(onNextTrack);

  useEffect(() => {
    if (!active) {
      mobileBridge.clearMediaSession();
      return;
    }
    mobileBridge.updateMediaSessionMetadata({ title, artist, album });
    mobileBridge.setMediaSessionPlaybackState(isPlaying ? 'playing' : 'paused');
    mobileBridge.registerMediaSessionHandlers({
      onPlay: () => handlersRef.current.onPlay?.(),
      onPause: () => handlersRef.current.onPause?.(),
      onStop: () => handlersRef.current.onStop?.(),
      onPrevTrack: hasPrev ? () => handlersRef.current.onPrevTrack?.() : undefined,
      onNextTrack: hasNext ? () => handlersRef.current.onNextTrack?.() : undefined,
    });
    return () => {
      mobileBridge.clearMediaSession();
    };
  }, [active, isPlaying, title, artist, album, hasPrev, hasNext]);
}

/**
 * Resets page scroll position to the top across window, documentElement, and body
 * so tab switches and route transitions always open from the beginning of the view.
 */
export function resetViewportScroll(): void {
  if (typeof window === 'undefined') return;
  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  } catch {
    window.scrollTo(0, 0);
  }
  if (document.documentElement) {
    document.documentElement.scrollTop = 0;
  }
  if (document.body) {
    document.body.scrollTop = 0;
  }
}

