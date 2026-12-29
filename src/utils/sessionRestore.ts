import { PrimaryTab, StudioView, UserRole } from '../types/wellness';
import type { AudioPlayerState, JournalDraftState, MixerDraftState } from '../context/WellnessContext';

export const NAV_SESSION_STORAGE_KEY = 'udo_nav_session_v1';

const VALID_PRIMARY_TABS: ReadonlySet<PrimaryTab> = new Set<PrimaryTab>([
  'home',
  'explore',
  'practice',
  'progress',
  'profile',
]);

const VALID_STUDIO_VIEWS: ReadonlySet<StudioView> = new Set<StudioView>([
  'dashboard',
  'mood-checkin',
  'daily-recommendation',
  'affirmation-builder',
  'explore-hub',
  'practice-hub',
  'breathing-home',
  'breathing-library',
  'breathing-details',
  'breathing-setup',
  'breathing-active',
  'breathing-complete',
  'yoga-home',
  'yoga-styles',
  'yoga-details',
  'yoga-prep',
  'yoga-active',
  'yoga-complete',
  'meditation-home',
  'meditation-library',
  'meditation-details',
  'meditation-active',
  'sound-home',
  'sound-library',
  'sound-albums',
  'sound-album-details',
  'sound-binaural',
  'sound-mixer',
  'sound-player',
  'sleep-home',
  'sleep-library',
  'sleep-player',
  'habit-home',
  'habit-select',
  'habit-create',
  'habit-dashboard',
  'habit-craving',
  'habit-craving-reflection',
  'habit-setback',
  'habit-milestone',
  'journal-home',
  'journal-new',
  'journal-history',
  'goals-home',
  'goals-create',
  'goals-detail',
  'videos-library',
  'video-player',
  'progress-dashboard',
  'progress-history',
  'progress-achievements',
  'progress-missions',
  'profile-home',
  'profile-preferences',
  'profile-audio',
  'profile-notifications',
  'profile-accessibility',
  'profile-privacy',
  'profile-support',
  'profile-help',
  'profile-legal',
  'admin-dashboard',
  'admin-content',
  'admin-editor',
  'admin-review',
  'admin-users',
  'admin-logs',
  'admin-errors',
]);

const DEFAULT_VIEW_BY_TAB: Record<PrimaryTab, StudioView> = {
  home: 'dashboard',
  explore: 'explore-hub',
  practice: 'practice-hub',
  progress: 'progress-dashboard',
  profile: 'profile-home',
};

const VALID_JOURNAL_NOTEBOOKS = new Set([
  'gratitude',
  'sleep',
  'craving',
  'reflection',
  'freeform',
]);

export interface PersistedNavSession {
  version: 1;
  savedAt: string;
  activeTab: PrimaryTab;
  view: StudioView;
  history: { tab: PrimaryTab; view: StudioView }[];
  selectedBreathingId?: string;
  selectedYogaId?: string;
  selectedMeditationId?: string;
  selectedHabitId?: string;
  selectedAlbumId?: string;
  selectedWorldId?: string;
  selectedGoalId?: string;
  selectedVideoId?: string;
  albumReturnView?: StudioView;
  editingContentId?: string | null;
  mixerDraft?: MixerDraftState;
  journalDraft?: JournalDraftState;
  audioSnapshot?: AudioPlayerState | null;
}

export function canAccessViewForRole(view: StudioView, role: UserRole): boolean {
  if (view === 'admin-errors') {
    return role === 'Admin' || role === 'SuperAdmin';
  }
  if (view.startsWith('admin-')) {
    return role === 'Admin' || role === 'SuperAdmin' || role === 'Reviewer';
  }
  return true;
}

function asNonEmptyString(val: unknown): string | undefined {
  return typeof val === 'string' && val.trim().length > 0 ? val : undefined;
}

function clampUnit(val: unknown, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.max(0, Math.min(1, n));
}

function isValidTab(val: unknown): val is PrimaryTab {
  return typeof val === 'string' && VALID_PRIMARY_TABS.has(val as PrimaryTab);
}

function isValidView(val: unknown): val is StudioView {
  return typeof val === 'string' && VALID_STUDIO_VIEWS.has(val as StudioView);
}

function sanitizeAudioSnapshot(raw: unknown): AudioPlayerState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.isPlaying !== true) return null;
  if (!Array.isArray(obj.layers)) return null;

  const layers = obj.layers
    .filter(
      (item): item is { id: string; volume: number } =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).id === 'string'
    )
    .map((item) => ({
      id: item.id as AudioPlayerState['layers'][number]['id'],
      volume: clampUnit(item.volume, 0.5),
    }))
    .slice(0, 16);

  const timerMinutes =
    typeof obj.timerMinutes === 'number' && Number.isFinite(obj.timerMinutes)
      ? Math.max(0, Math.min(480, Math.round(obj.timerMinutes)))
      : 15;
  const remainingSeconds =
    typeof obj.remainingSeconds === 'number' && Number.isFinite(obj.remainingSeconds)
      ? Math.max(0, Math.min(480 * 60, Math.round(obj.remainingSeconds)))
      : timerMinutes * 60;

  return {
    // Always restore as paused so mobile browsers don't throw autoplay errors; user taps Play to resume
    isPlaying: true,
    isPaused: true,
    title: asNonEmptyString(obj.title) || 'Restored Soundscape',
    subtitle: asNonEmptyString(obj.subtitle) || 'Tap Play to resume',
    layers,
    primaryId: (asNonEmptyString(obj.primaryId) ||
      layers[0]?.id ||
      'rain') as AudioPlayerState['primaryId'],
    primaryVolume: clampUnit(obj.primaryVolume, layers[0]?.volume ?? 0.65),
    secondaryId: (asNonEmptyString(obj.secondaryId) ||
      layers[1]?.id ||
      'none') as AudioPlayerState['secondaryId'],
    secondaryVolume: clampUnit(obj.secondaryVolume, layers[1]?.volume ?? 0.3),
    pureToneId: asNonEmptyString(obj.pureToneId) || 'none',
    pureToneVolume: clampUnit(obj.pureToneVolume, 0.25),
    binauralId: asNonEmptyString(obj.binauralId) || 'none',
    binauralVolume: clampUnit(obj.binauralVolume, 0.25),
    activeAlbumId: typeof obj.activeAlbumId === 'string' ? obj.activeAlbumId : null,
    activeTrackIndex:
      typeof obj.activeTrackIndex === 'number' &&
      Number.isInteger(obj.activeTrackIndex) &&
      obj.activeTrackIndex >= 0
        ? obj.activeTrackIndex
        : 0,
    timerMinutes,
    remainingSeconds,
    fadeOut: typeof obj.fadeOut === 'boolean' ? obj.fadeOut : true,
  };
}

function sanitizeMixerDraft(raw: unknown): MixerDraftState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.layers)) return undefined;
  const layers = obj.layers
    .filter(
      (item): item is { id: string; volume: number } =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).id === 'string'
    )
    .map((item) => ({
      id: item.id as MixerDraftState['layers'][number]['id'],
      volume: clampUnit(item.volume, 0.5),
    }))
    .slice(0, 16);

  return {
    name: typeof obj.name === 'string' ? obj.name.slice(0, 100) : 'My Mix',
    layers,
    pureToneId: asNonEmptyString(obj.pureToneId) || 'none',
    pureToneVolume: clampUnit(obj.pureToneVolume, 0.26),
    binauralId: asNonEmptyString(obj.binauralId) || 'none',
    binauralVolume: clampUnit(obj.binauralVolume, 0.24),
    timerMinutes:
      typeof obj.timerMinutes === 'number' && Number.isFinite(obj.timerMinutes)
        ? Math.max(0, Math.min(480, Math.round(obj.timerMinutes)))
        : 20,
  };
}

function sanitizeJournalDraft(raw: unknown): JournalDraftState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const notebook =
    typeof obj.notebook === 'string' && VALID_JOURNAL_NOTEBOOKS.has(obj.notebook)
      ? (obj.notebook as JournalDraftState['notebook'])
      : 'gratitude';
  const homeNotebookFilter =
    obj.homeNotebookFilter === 'all' ||
    (typeof obj.homeNotebookFilter === 'string' &&
      VALID_JOURNAL_NOTEBOOKS.has(obj.homeNotebookFilter))
      ? (obj.homeNotebookFilter as JournalDraftState['homeNotebookFilter'])
      : 'all';

  return {
    notebook,
    promptUsed: typeof obj.promptUsed === 'string' ? obj.promptUsed.slice(0, 400) : '',
    homeNotebookFilter,
    linkedGoalId: typeof obj.linkedGoalId === 'string' ? obj.linkedGoalId.slice(0, 120) : '',
    editingEntryId: typeof obj.editingEntryId === 'string' ? obj.editingEntryId : null,
    draftTitle: typeof obj.draftTitle === 'string' ? obj.draftTitle.slice(0, 200) : undefined,
    draftBody: typeof obj.draftBody === 'string' ? obj.draftBody.slice(0, 10000) : undefined,
  };
}

/**
 * Validates and sanitizes a serialized navigation session snapshot so reloading after
 * mobile OS tab eviction restores the exact screen, selected items, drafts, and paused audio.
 */
export function sanitizeRestoredNavSession(
  raw: unknown,
  role: UserRole
): PersistedNavSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) return null;

  const activeTab: PrimaryTab = isValidTab(obj.activeTab) ? obj.activeTab : 'home';
  const rawView: StudioView = isValidView(obj.view) ? obj.view : DEFAULT_VIEW_BY_TAB[activeTab];
  const view: StudioView = canAccessViewForRole(rawView, role)
    ? rawView
    : DEFAULT_VIEW_BY_TAB[activeTab];

  const history: { tab: PrimaryTab; view: StudioView }[] = Array.isArray(obj.history)
    ? obj.history
        .filter(
          (entry): entry is { tab: PrimaryTab; view: StudioView } =>
            Boolean(entry) &&
            typeof entry === 'object' &&
            isValidTab((entry as Record<string, unknown>).tab) &&
            isValidView((entry as Record<string, unknown>).view) &&
            canAccessViewForRole((entry as Record<string, unknown>).view as StudioView, role)
        )
        .slice(-16)
    : [];

  const albumReturnView: StudioView | undefined =
    isValidView(obj.albumReturnView) && canAccessViewForRole(obj.albumReturnView, role)
      ? obj.albumReturnView
      : undefined;

  return {
    version: 1,
    savedAt: typeof obj.savedAt === 'string' ? obj.savedAt : new Date().toISOString(),
    activeTab,
    view,
    history,
    selectedBreathingId: asNonEmptyString(obj.selectedBreathingId),
    selectedYogaId: asNonEmptyString(obj.selectedYogaId),
    selectedMeditationId: asNonEmptyString(obj.selectedMeditationId),
    selectedHabitId: asNonEmptyString(obj.selectedHabitId),
    selectedAlbumId: asNonEmptyString(obj.selectedAlbumId),
    selectedWorldId: asNonEmptyString(obj.selectedWorldId),
    selectedGoalId: asNonEmptyString(obj.selectedGoalId),
    selectedVideoId: asNonEmptyString(obj.selectedVideoId),
    albumReturnView,
    editingContentId:
      typeof obj.editingContentId === 'string' ? obj.editingContentId : null,
    mixerDraft: sanitizeMixerDraft(obj.mixerDraft),
    journalDraft: sanitizeJournalDraft(obj.journalDraft),
    audioSnapshot: sanitizeAudioSnapshot(obj.audioSnapshot),
  };
}

export function loadNavSession(role: UserRole): PersistedNavSession | null {
  if (typeof window === 'undefined') return null;
  const rawString = (() => {
    try {
      return (
        window.sessionStorage?.getItem(NAV_SESSION_STORAGE_KEY) ||
        window.localStorage?.getItem(NAV_SESSION_STORAGE_KEY) ||
        null
      );
    } catch {
      return null;
    }
  })();
  if (!rawString) return null;
  try {
    return sanitizeRestoredNavSession(JSON.parse(rawString), role);
  } catch {
    return null;
  }
}

export function saveNavSession(snapshot: PersistedNavSession): void {
  if (typeof window === 'undefined') return;
  let serialized: string;
  try {
    serialized = JSON.stringify(snapshot);
  } catch {
    return;
  }
  try {
    window.sessionStorage?.setItem(NAV_SESSION_STORAGE_KEY, serialized);
  } catch {
    // Ignore sessionStorage quota/privacy blocks
  }
  try {
    window.localStorage?.setItem(NAV_SESSION_STORAGE_KEY, serialized);
  } catch {
    // Ignore localStorage quota/privacy blocks
  }
}

export function clearNavSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.removeItem(NAV_SESSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
  try {
    window.localStorage?.removeItem(NAV_SESSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
