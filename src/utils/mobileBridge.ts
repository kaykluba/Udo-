import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';
import { UserPreferences } from '../types/wellness';
import { buildReminderNotificationContent, parseReminderTimeHHMM } from './wellnessLogic';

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

  public async syncScheduledReminders(
    prefs: UserPreferences['notifications']
  ): Promise<{
    scheduledCount: number;
    permission: 'granted' | 'denied' | 'default' | 'unsupported';
    mode: 'native' | 'web' | 'quiet';
  }> {
    if (this.webReminderTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.webReminderTimer);
      this.webReminderTimer = null;
    }

    const activeKinds: ('daily' | 'session' | 'habit')[] = [];
    if (prefs.dailyReminders) activeKinds.push('daily');
    if (prefs.scheduledSessions) activeKinds.push('session');
    if (prefs.habitReminders) activeKinds.push('habit');

    if (this.isNativeApp()) {
      try {
        await LocalNotifications.cancel({
          notifications: [{ id: 101 }, { id: 102 }, { id: 103 }],
        });
      } catch {
        // Ignore if none scheduled yet
      }
    }

    const permission = await this.getNotificationPermissionStatus();
    if (activeKinds.length === 0) {
      return { scheduledCount: 0, permission, mode: 'quiet' };
    }

    const { hour, minute } = parseReminderTimeHHMM(prefs.reminderTime);

    if (this.isNativeApp() && permission === 'granted') {
      try {
        const notifications = activeKinds.map((kind, idx) => {
          const content = buildReminderNotificationContent(kind, prefs.discreetLockScreen);
          return {
            id: 101 + idx,
            title: content.title,
            body: content.body,
            schedule: {
              on: {
                hour,
                minute: (minute + idx * 5) % 60,
              },
              repeats: true,
              allowWhileIdle: true,
            },
          };
        });
        await LocalNotifications.schedule({ notifications });
        return { scheduledCount: notifications.length, permission, mode: 'native' };
      } catch {
        return { scheduledCount: 0, permission, mode: 'native' };
      }
    }

    // Browser PWA scheduling: queue next occurrence while page/worker stays open
    if (typeof window !== 'undefined' && permission === 'granted') {
      const now = new Date();
      const next = new Date();
      next.setHours(hour, minute, 0, 0);
      if (next.getTime() <= now.getTime()) {
        next.setDate(next.getDate() + 1);
      }
      const delayMs = Math.max(1000, Math.min(2147483640, next.getTime() - now.getTime()));
      const primaryKind = activeKinds[0];
      const content = buildReminderNotificationContent(primaryKind, prefs.discreetLockScreen);
      this.webReminderTimer = window.setTimeout(() => {
        void this.dispatchWebNotification(content.title, content.body);
      }, delayMs);
    }

    return {
      scheduledCount: permission === 'granted' ? activeKinds.length : 0,
      permission,
      mode: 'web',
    };
  }

  private async dispatchWebNotification(title: string, body: string): Promise<boolean> {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    if (window.Notification.permission !== 'granted') return false;
    try {
      if ('serviceWorker' in navigator) {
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
    discreetLockScreen: boolean
  ): Promise<{ delivered: boolean; mode: 'native' | 'web' | 'preview'; message: string }> {
    const content = buildReminderNotificationContent('daily', discreetLockScreen);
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
          : `Preview (notifications ready in installed mobile app): "${content.title} — ${content.body}"`,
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

