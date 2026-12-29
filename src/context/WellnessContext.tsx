import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AUDIO_ALBUMS,
  BINAURAL_PRESETS,
  BREATHING_PATTERNS,
  DEFAULT_SAVED_MIXES,
  GUIDED_VIDEO_LESSONS,
  INITIAL_ADMIN_CONTENT,
  INITIAL_ADMIN_USERS,
  INITIAL_AUDIT_LOGS,
  INITIAL_COMPLETED_SESSIONS,
  INITIAL_HABIT_PLANS,
  INITIAL_JOURNAL_ENTRIES,
  INITIAL_PERSONAL_GOALS,
  JOURNAL_NOTEBOOKS,
  MEDITATION_SESSIONS,
  PURE_TONE_PRESETS,
  SOUND_TRACKS,
  UNLOCKABLE_FEATURES,
  YOGA_PROGRAMMES,
} from '../data/seedCatalog';
import {
  ActiveChallengeState,
  AdminContentItem,
  AdminManagedUser,
  AffirmationMode,
  AuditLogEntry,
  BreathingVisualMode,
  CompletedChallengeRecord,
  CompletedSession,
  GuidedChallenge,
  EvaluatedMilestone,
  HabitPlan,
  JournalEntry,
  JournalNotebookId,
  MelodyMood,
  MelodyPhasingMode,
  MoodId,
  PersonalGoal,
  PrimaryTab,
  RecentActivityItem,
  SavedAffirmation,
  SavedSoundMix,
  SongThemeId,
  SoundLayerConfig,
  SoundSourceId,
  SpatialAudioMode,
  StudioView,
  TimeSignature,
  ToastMessage,
  UserPreferences,
  UserProfile,
  UserRole,
} from '../types/wellness';
import {
  clampBpm,
  DEFAULT_BPM,
  DEFAULT_SONG_THEME_ID,
  DEFAULT_TIME_SIGNATURE,
  getSongTheme,
} from '../utils/songEngine';
import { audioEngine } from '../utils/audioEngine';
import {
  AppErrorLogEntry,
  clearAllErrorLogs,
  clearResolvedErrorLogs,
  getErrorLogs,
  installGlobalErrorCapture,
  markErrorResolved,
  mergeErrorLogs,
  normalizeErrorInput,
  recordAppError,
  replaceErrorLogs,
  setErrorCaptureContextGetter,
  subscribeErrorLogs,
} from '../utils/errorLogStore';
import { mobileBridge, resetViewportScroll, useMediaSession } from '../utils/mobileBridge';
import {
  clearNavSession,
  loadNavSession,
  PersistedNavSession,
  saveNavSession,
} from '../utils/sessionRestore';
import {
  computeStreakNudgeContext,
  DEFAULT_CUSTOM_ALARMS,
} from '../utils/reminderEngine';
import { CURATED_CHALLENGES } from '../data/challengesCatalog';
import { completeChallengeDay, getTodayLocalIso } from '../utils/challengeEngine';
import {
  buildAffirmationSentence,
  DEFAULT_OPEN_SOURCE_DONATION_URL,
  deduplicateBySyncId,
  evaluateAudioTimerStep,
  evaluateFeatureUnlocks,
  evaluateMilestones,
  evaluateSanctuaryStage,
  evaluateVideoUnlocks,
  findNewlyUnlockedMilestones,
  formatJournalMarkdownExport,
  getNextAlbumTrackIndex,
  pushRecentItem,
  toggleIdInList,
  validateAndParseBackupPayload,
} from '../utils/wellnessLogic';

const STORAGE_KEY = 'udo_sanctuary_v1';
const LEGACY_ANONYMOUNATION_KEY = 'anonymounation_sanctuary_v1';
const LEGACY_STORAGE_KEY = 'purple_crib_sanctuary_v1';

const DEFAULT_PROFILE: UserProfile = {
  name: 'Jordan',
  email: 'jordan@udo.sanctuary',
  ageConfirmed: true,
  onboarded: false,
  role: 'Member',
  joinedAt: '2026-11-20',
};

const VIBRANT_DEFAULT_FLAG = 'udo_vibrant_default_v2';
const GLOBAL_USD_FLAG = 'udo_global_usd_v1';

const DEFAULT_PREFERENCES: UserPreferences = {
  interests: ['Relaxation', 'Meditation', 'Habit transformation'],
  experienceLevel: 'Beginner',
  preferredMinutes: 5,
  goals: ['Reduce daily stress', 'Build a gentle breathing routine'],
  currency: 'USD',
  offlineSavedIds: ['box-breathing', 'extended-exhale', 'hatha-foundations', 'mindful-clarity', 'rain'],
  favoriteIds: ['album-nocturnal-monsoon', 'mindful-clarity', 'box-breathing'],
  offlineModeSimulated: false,
  notifications: {
    dailyReminders: true,
    scheduledSessions: false,
    habitReminders: true,
    reminderTime: '08:30',
    discreetLockScreen: true,
    tone: 'warm',
    streakRescueEnabled: true,
    streakRescueTime: '20:00',
    quietHoursEnabled: true,
    quietHoursStart: '22:30',
    quietHoursEnd: '07:00',
    customAlarms: DEFAULT_CUSTOM_ALARMS,
  },
  audio: {
    defaultVolume: 0.6,
    voiceGuidance: true,
    neuralVoiceEnabled: true,
    voiceId: 'af_heart',
    backgroundPlayback: true,
    haptics: true,
    monoCompatibleBinaural: false,
    spatial8DEnabled: true,
    spatial8DMode: 'stage-3d',
    toneWarmth: 0.55,
    melodyPresence: 0.68,
    melodyMood: 'balanced',
    melodyPhasing: 'story-circle',
    songThemeId: DEFAULT_SONG_THEME_ID,
    timeSignature: DEFAULT_TIME_SIGNATURE,
    bpm: DEFAULT_BPM,
  },
  accessibility: {
    reducedMotion: false,
    textSize: 'standard',
    highContrast: false,
    audioTranscripts: true,
  },
  privacy: {
    analyticsOptIn: false,
    localLockEnabled: false,
  },
  theme: 'light',
  elementTheme: 'earth',
  autoSyncBirthElement: true,
  supportPlan: 'none',
  supportAmount: 0,
  supportUrl: DEFAULT_OPEN_SOURCE_DONATION_URL,
  tourCompleted: false,
  tourDismissed: false,
};

export interface AudioPlayerState {
  isPlaying: boolean;
  isPaused: boolean;
  title: string;
  subtitle: string;
  layers: SoundLayerConfig[];
  primaryId: SoundSourceId;
  primaryVolume: number;
  secondaryId: SoundSourceId | 'none';
  secondaryVolume: number;
  pureToneId: string | 'none';
  pureToneVolume: number;
  binauralId: string | 'none';
  binauralVolume: number;
  activeAlbumId: string | null;
  activeTrackIndex: number;
  timerMinutes: number;
  remainingSeconds: number;
  fadeOut: boolean;
}

export interface MixerDraftState {
  name: string;
  layers: SoundLayerConfig[];
  pureToneId: string | 'none';
  pureToneVolume: number;
  binauralId: string | 'none';
  binauralVolume: number;
  timerMinutes: number;
}

export interface JournalDraftState {
  notebook: JournalNotebookId;
  promptUsed: string;
  homeNotebookFilter: JournalNotebookId | 'all';
  linkedGoalId?: string;
  editingEntryId?: string | null;
  draftTitle?: string;
  draftBody?: string;
}

interface PersistedState {
  profile: UserProfile;
  preferences: UserPreferences;
  todayMood: MoodId | null;
  moodLog: { date: string; mood: MoodId }[];
  habits: HabitPlan[];
  personalGoals: PersonalGoal[];
  watchedVideoIds: string[];
  journalEntries: JournalEntry[];
  completedSessions: CompletedSession[];
  savedMixes: SavedSoundMix[];
  affirmations: SavedAffirmation[];
  recentActivity: RecentActivityItem[];
  activeJourneyId: string;
  selectedJourneyDay: number;
  breathingVisual: BreathingVisualMode;
  continueSession: {
    studio: 'Breathing' | 'Yoga' | 'Meditation' | 'Sound' | 'Sleep';
    id: string;
    title: string;
    view: StudioView;
  } | null;
  adminContent: AdminContentItem[];
  adminUsers: AdminManagedUser[];
  auditLogs: AuditLogEntry[];
  activeChallenge: ActiveChallengeState | null;
  completedChallenges: CompletedChallengeRecord[];
  customChallenges: GuidedChallenge[];
  challengeXp: number;
}

function loadInitialState(): PersistedState {
  const fallback: PersistedState = {
    profile: DEFAULT_PROFILE,
    preferences: DEFAULT_PREFERENCES,
    todayMood: 'calm',
    moodLog: [
      { date: '2026-12-02', mood: 'stressed' },
      { date: '2026-12-03', mood: 'calm' },
    ],
    habits: INITIAL_HABIT_PLANS,
    personalGoals: INITIAL_PERSONAL_GOALS,
    watchedVideoIds: [],
    journalEntries: INITIAL_JOURNAL_ENTRIES,
    completedSessions: INITIAL_COMPLETED_SESSIONS,
    savedMixes: DEFAULT_SAVED_MIXES,
    affirmations: [
      {
        id: 'aff-seed-1',
        mode: 'today-am',
        words: ['steady', 'calm'],
        sentence: 'Today, I am steady and calm.',
        createdAt: '2026-12-03T08:00:00.000Z',
      },
    ],
    recentActivity: [
      {
        id: 'album-nocturnal-monsoon',
        kind: 'Album',
        title: 'Nocturnal Monsoon',
        subtitle: 'Sleep Album · 5 tracks',
        targetView: 'sound-album-details',
        targetId: 'album-nocturnal-monsoon',
        playedAt: '2026-12-03T22:10:00.000Z',
      },
      {
        id: 'mindful-clarity',
        kind: 'Meditation',
        title: 'Gentle Presence & Reset',
        subtitle: 'Mindfulness · 5 min',
        targetView: 'meditation-details',
        targetId: 'mindful-clarity',
        playedAt: '2026-12-03T19:45:00.000Z',
      },
      {
        id: 'box-breathing',
        kind: 'Breathing',
        title: 'Box Breathing',
        subtitle: 'Calm · 3 min',
        targetView: 'breathing-details',
        targetId: 'box-breathing',
        playedAt: '2026-12-02T08:15:00.000Z',
      },
    ],
    activeJourneyId: 'journey-peaceful-sleep',
    selectedJourneyDay: Math.min(7, Math.max(1, new Date().getDay() || 7)),
    breathingVisual: 'sphere',
    continueSession: {
      studio: 'Yoga',
      id: 'hatha-foundations',
      title: 'Hatha Morning Foundations',
      view: 'yoga-details',
    },
    adminContent: INITIAL_ADMIN_CONTENT,
    adminUsers: INITIAL_ADMIN_USERS,
    auditLogs: INITIAL_AUDIT_LOGS,
    activeChallenge: null,
    completedChallenges: [],
    customChallenges: [],
    challengeXp: 0,
  };

  if (typeof window === 'undefined') return fallback;

  try {
    const vibrantDefaultApplied = window.localStorage.getItem(VIBRANT_DEFAULT_FLAG) === '1';
    const globalUsdApplied =
      window.localStorage.getItem(GLOBAL_USD_FLAG) === '1' ||
      window.localStorage.getItem('anonymounation_global_usd_v1') === '1';
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_ANONYMOUNATION_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const resolvedTheme = vibrantDefaultApplied
        ? parsed.preferences?.theme || 'light'
        : 'light';
      if (!vibrantDefaultApplied) {
        window.localStorage.setItem(VIBRANT_DEFAULT_FLAG, '1');
      }
      const resolvedCurrency = globalUsdApplied
        ? parsed.preferences?.currency || 'USD'
        : 'USD';
      if (!globalUsdApplied) {
        window.localStorage.setItem(GLOBAL_USD_FLAG, '1');
      }
      const resolvedOnboarded =
        new URLSearchParams(window.location.search).get('autostart') === '1'
          ? true
          : parsed.profile?.onboarded ?? fallback.profile.onboarded;
      return {
        ...fallback,
        ...parsed,
        personalGoals:
          Array.isArray(parsed.personalGoals) && parsed.personalGoals.length > 0
            ? parsed.personalGoals
            : fallback.personalGoals,
        watchedVideoIds: Array.isArray(parsed.watchedVideoIds) ? parsed.watchedVideoIds : [],
        activeChallenge: parsed.activeChallenge || null,
        completedChallenges: Array.isArray(parsed.completedChallenges) ? parsed.completedChallenges : [],
        customChallenges: Array.isArray(parsed.customChallenges) ? parsed.customChallenges : [],
        challengeXp: typeof parsed.challengeXp === 'number' && Number.isFinite(parsed.challengeXp) ? Math.max(0, parsed.challengeXp) : 0,
        profile: { ...fallback.profile, ...(parsed.profile || {}), onboarded: resolvedOnboarded },
        preferences: {
          ...fallback.preferences,
          ...(parsed.preferences || {}),
          theme: resolvedTheme,
          currency: resolvedCurrency,
          elementTheme: parsed.preferences?.elementTheme || 'earth',
          autoSyncBirthElement: parsed.preferences?.autoSyncBirthElement ?? true,
          notifications: {
            ...fallback.preferences.notifications,
            ...(parsed.preferences?.notifications || {}),
          },
          audio: {
            ...fallback.preferences.audio,
            ...(parsed.preferences?.audio || {}),
          },
          accessibility: {
            ...fallback.preferences.accessibility,
            ...(parsed.preferences?.accessibility || {}),
          },
          privacy: {
            ...fallback.preferences.privacy,
            ...(parsed.preferences?.privacy || {}),
          },
        },
      };
    }
    window.localStorage.setItem(VIBRANT_DEFAULT_FLAG, '1');
    window.localStorage.setItem(GLOBAL_USD_FLAG, '1');
  } catch (err) {
    const normalized = normalizeErrorInput(err, 'Malformed local sanctuary storage');
    recordAppError({
      severity: 'warning',
      source: 'storage',
      message: `Local storage read fallback: ${normalized.message}`,
      stack: normalized.stack,
    });
  }

  if (new URLSearchParams(window.location.search).get('autostart') === '1') {
    return { ...fallback, profile: { ...fallback.profile, onboarded: true } };
  }
  return fallback;
}

interface WellnessContextValue {
  profile: UserProfile;
  preferences: UserPreferences;
  activeTab: PrimaryTab;
  view: StudioView;
  canGoBack: boolean;
  todayMood: MoodId | null;
  moodLog: { date: string; mood: MoodId }[];
  habits: HabitPlan[];
  personalGoals: PersonalGoal[];
  watchedVideoIds: string[];
  journalEntries: JournalEntry[];
  completedSessions: CompletedSession[];
  savedMixes: SavedSoundMix[];
  affirmations: SavedAffirmation[];
  recentActivity: RecentActivityItem[];
  activeJourneyId: string;
  selectedJourneyDay: number;
  breathingVisual: BreathingVisualMode;
  continueSession: PersistedState['continueSession'];
  selectedBreathingId: string;
  selectedYogaId: string;
  selectedMeditationId: string;
  selectedHabitId: string;
  selectedAlbumId: string;
  selectedWorldId: string;
  selectedGoalId: string;
  selectedVideoId: string;
  selectedChallengeId: string;
  activeChallenge: ActiveChallengeState | null;
  completedChallenges: CompletedChallengeRecord[];
  customChallenges: GuidedChallenge[];
  challengeXp: number;
  albumReturnView: StudioView;
  mixerDraft: MixerDraftState;
  journalDraft: JournalDraftState;
  editingContentId: string | null;
  lastCompletedSummary: {
    studio: 'Breathing' | 'Yoga' | 'Meditation';
    title: string;
    durationMinutes: number;
  } | null;
  audioState: AudioPlayerState;
  toasts: ToastMessage[];
  adminContent: AdminContentItem[];
  adminUsers: AdminManagedUser[];
  auditLogs: AuditLogEntry[];
  errorLogs: AppErrorLogEntry[];
  adminError: string | null;
  tourOpen: boolean;
  tourStepIndex: number;

  setActiveTab: (tab: PrimaryTab) => void;
  navigate: (nextView: StudioView, opts?: { tab?: PrimaryTab; id?: string }) => void;
  goBack: () => void;
  startWalkthrough: (fromHome?: boolean) => void;
  setTourStepIndex: (index: number) => void;
  completeWalkthrough: (openHelpAfter?: boolean) => void;
  skipWalkthrough: () => void;
  completeOnboarding: (updates: {
    profile?: Partial<UserProfile>;
    preferences?: Partial<UserPreferences>;
  }) => void;
  signOutToWelcome: () => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  updatePreferences: (updater: (prev: UserPreferences) => UserPreferences) => void;
  setTodayMood: (mood: MoodId) => void;
  setActiveJourneyId: (id: string) => void;
  setSelectedJourneyDay: (dayNumber: number) => void;
  setBreathingVisual: (mode: BreathingVisualMode) => void;
  setSelectedBreathingId: (id: string) => void;
  setSelectedYogaId: (id: string) => void;
  setSelectedMeditationId: (id: string) => void;
  setSelectedHabitId: (id: string) => void;
  setSelectedAlbumId: (id: string) => void;
  setSelectedWorldId: (id: string) => void;
  setSelectedGoalId: (id: string) => void;
  setSelectedVideoId: (id: string) => void;
  setSelectedChallengeId: (id: string) => void;
  startChallenge: (challengeId: string) => void;
  pauseActiveChallenge: () => void;
  resumeActiveChallenge: () => void;
  completeChallengeDayAction: (challengeId: string, dayNumber: number) => {
    ok: boolean;
    error?: string;
    xpEarned: number;
    isChallengeComplete: boolean;
  };
  createCustomChallenge: (challenge: GuidedChallenge, startNow?: boolean) => void;
  deleteCustomChallenge: (challengeId: string) => void;
  setAlbumReturnView: (view: StudioView) => void;
  setMixerDraft: React.Dispatch<React.SetStateAction<MixerDraftState>>;
  setJournalDraft: React.Dispatch<React.SetStateAction<JournalDraftState>>;
  setEditingContentId: (id: string | null) => void;
  toggleOfflineSaved: (id: string, label: string) => void;
  toggleFavorite: (id: string, label: string) => void;
  recordRecentActivity: (item: Omit<RecentActivityItem, 'playedAt'>) => void;
  recordCompletedSession: (
    studio: CompletedSession['studio'],
    title: string,
    durationMinutes: number,
    reflection?: string
  ) => void;
  addHabitPlan: (plan: HabitPlan) => void;
  recordHabitCheckIn: (habitId: string) => void;
  recordCravingReflection: (
    habitId: string,
    entry: { trigger: string; feeling: string; whatHelped: string }
  ) => void;
  recordHabitSetback: (
    habitId: string,
    entry: { trigger: string; reflection: string; nextStep: string }
  ) => void;
  addPersonalGoal: (goal: Omit<PersonalGoal, 'id' | 'createdAt' | 'status'>) => PersonalGoal;
  toggleGoalStep: (goalId: string, stepId: string) => void;
  addGoalStep: (goalId: string, title: string) => void;
  markGoalAccomplished: (goalId: string) => void;
  deletePersonalGoal: (goalId: string) => void;
  completeGuidedVideo: (videoId: string) => void;
  addJournalEntry: (entry: Omit<JournalEntry, 'id' | 'createdAt'>) => void;
  updateJournalEntry: (id: string, updates: Partial<Omit<JournalEntry, 'id' | 'createdAt'>>) => void;
  deleteJournalEntry: (id: string) => void;
  exportLifeChronicleMarkdown: () => void;
  addAffirmation: (mode: AffirmationMode, words: string[]) => SavedAffirmation;
  deleteAffirmation: (id: string) => void;
  saveCustomMix: (mix: SavedSoundMix) => void;
  deleteSavedMix: (id: string) => void;
  startAudioMix: (opts: {
    title: string;
    subtitle: string;
    layers?: SoundLayerConfig[];
    primaryId?: SoundSourceId;
    primaryVolume?: number;
    secondaryId?: SoundSourceId | 'none';
    secondaryVolume?: number;
    pureToneId?: string | 'none';
    pureToneVolume?: number;
    binauralId?: string | 'none';
    binauralVolume?: number;
    activeAlbumId?: string | null;
    activeTrackIndex?: number;
    timerMinutes?: number;
    fadeOut?: boolean;
  }) => void;
  startAlbumTrack: (
    albumId: string,
    trackIndex?: number,
    opts?: { fadeOut?: boolean; timerMinutes?: number }
  ) => void;
  nextAlbumTrack: () => void;
  prevAlbumTrack: () => void;
  updateActiveMixLayers: (layers: SoundLayerConfig[]) => void;
  updateActiveFrequencies: (opts: {
    pureToneId?: string | 'none';
    pureToneVolume?: number;
    binauralId?: string | 'none';
    binauralVolume?: number;
  }) => void;
  toggleAudioPause: () => void;
  stopAudio: () => void;
  updateAudioVolume: (volume: number) => void;
  setSleepTimerMinutes: (minutes: number, fadeOut?: boolean) => void;
  setSpatial8DEnabled: (enabled: boolean) => void;
  setSpatial8DMode: (mode: SpatialAudioMode) => void;
  setToneWarmth: (warmth: number) => void;
  setMelodyPresence: (presence: number) => void;
  setMelodyMood: (mood: MelodyMood) => void;
  setMelodyPhasing: (phasing: MelodyPhasingMode) => void;
  setSongTheme: (themeId: SongThemeId) => void;
  setTimeSignature: (meter: TimeSignature) => void;
  setBpm: (bpm: number) => void;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  exportUserData: () => void;
  importUserData: (rawJson: string) => { ok: boolean; message: string };
  resetAllData: () => void;
  // Admin methods (call server APIs with RBAC checks)
  fetchAdminOverview: () => Promise<void>;
  fetchAdminErrorLogs: () => Promise<void>;
  toggleAdminErrorResolved: (id: string, resolved: boolean) => Promise<void>;
  clearAdminErrorLogs: (scope: 'resolved' | 'all') => Promise<void>;
  saveAdminContent: (item: Partial<AdminContentItem>) => Promise<boolean>;
  reviewAdminContent: (id: string, decision: 'Published' | 'Needs Revision', note?: string) => Promise<boolean>;
  updateAdminUser: (id: string, updates: { role?: UserRole; status?: 'Active' | 'Paused' }) => Promise<boolean>;
}

const WellnessContext = createContext<WellnessContextValue | null>(null);

export const WellnessProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const initialNavRef = useRef<PersistedNavSession | null | undefined>(undefined);
  if (initialNavRef.current === undefined) {
    initialNavRef.current = state.profile.onboarded ? loadNavSession(state.profile.role) : null;
  }
  const initialNav = initialNavRef.current;

  const [activeTab, setActiveTabState] = useState<PrimaryTab>(initialNav?.activeTab || 'home');
  const [view, setView] = useState<StudioView>(initialNav?.view || 'dashboard');
  const [history, setHistory] = useState<{ tab: PrimaryTab; view: StudioView }[]>(
    initialNav?.history || []
  );

  const [selectedBreathingId, setSelectedBreathingId] = useState<string>(
    initialNav?.selectedBreathingId || BREATHING_PATTERNS[0].id
  );
  const [selectedYogaId, setSelectedYogaId] = useState<string>(
    initialNav?.selectedYogaId || YOGA_PROGRAMMES[0].id
  );
  const [selectedMeditationId, setSelectedMeditationId] = useState<string>(
    initialNav?.selectedMeditationId || MEDITATION_SESSIONS[0].id
  );
  const [selectedHabitId, setSelectedHabitId] = useState<string>(
    initialNav?.selectedHabitId || INITIAL_HABIT_PLANS[0].id
  );
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>(
    initialNav?.selectedAlbumId || AUDIO_ALBUMS[0].id
  );
  const [selectedWorldId, setSelectedWorldId] = useState<string>(
    initialNav?.selectedWorldId || 'world-waves'
  );
  const [selectedGoalId, setSelectedGoalId] = useState<string>(
    initialNav?.selectedGoalId || INITIAL_PERSONAL_GOALS[0].id
  );
  const [selectedVideoId, setSelectedVideoId] = useState<string>(
    initialNav?.selectedVideoId || GUIDED_VIDEO_LESSONS[0].id
  );
  const [selectedChallengeId, setSelectedChallengeId] = useState<string>(
    CURATED_CHALLENGES[0].id
  );
  const [albumReturnView, setAlbumReturnView] = useState<StudioView>(
    initialNav?.albumReturnView || 'sound-albums'
  );
  const [mixerDraft, setMixerDraft] = useState<MixerDraftState>(
    initialNav?.mixerDraft || {
      name: 'Monsoon Rain, Thunder & Frogs',
      layers: [
        { id: 'rain', volume: 0.68 },
        { id: 'thunder', volume: 0.45 },
        { id: 'frogs', volume: 0.42 },
      ],
      pureToneId: 'none',
      pureToneVolume: 0.26,
      binauralId: 'none',
      binauralVolume: 0.24,
      timerMinutes: 20,
    }
  );
  const [journalDraft, setJournalDraft] = useState<JournalDraftState>(
    initialNav?.journalDraft || {
      notebook: 'gratitude',
      promptUsed: '',
      homeNotebookFilter: 'all',
      linkedGoalId: '',
      editingEntryId: null,
    }
  );
  const [editingContentId, setEditingContentId] = useState<string | null>(
    initialNav?.editingContentId ?? null
  );
  const [lastCompletedSummary, setLastCompletedSummary] =
    useState<WellnessContextValue['lastCompletedSummary']>(null);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [errorLogs, setErrorLogs] = useState<AppErrorLogEntry[]>(() => getErrorLogs());
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [audioState, setAudioState] = useState<AudioPlayerState>(
    initialNav?.audioSnapshot || {
      isPlaying: false,
      isPaused: false,
      title: 'Evening Courtyard Rain',
      subtitle: 'Nature Ambience',
      layers: [{ id: 'rain', volume: 0.65 }],
      primaryId: 'rain',
      primaryVolume: 0.65,
      secondaryId: 'none',
      secondaryVolume: 0.3,
      pureToneId: 'none',
      pureToneVolume: 0.25,
      binauralId: 'none',
      binauralVolume: 0.25,
      activeAlbumId: null,
      activeTrackIndex: 0,
      timerMinutes: 15,
      remainingSeconds: 15 * 60,
      fadeOut: true,
    }
  );

  const audioTickRef = useRef<number | null>(null);
  const audioFadingPhaseRef = useRef<string | null>(null);

  // Query parameter overrides for rapid testing / deep links (?autostart=1, ?admin=1)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, onboarded: true },
      }));
    }
    if (params.get('admin') === '1') {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, onboarded: true, role: 'Admin' },
      }));
      setActiveTabState('profile');
      setView('admin-dashboard');
    }
  }, []);

  // Global error capture & live context wiring
  const errorContextRef = useRef<{
    view: StudioView;
    tab: PrimaryTab;
    audioTitle?: string;
    audioLayers?: string[];
  }>({
    view,
    tab: activeTab,
    audioTitle: audioState.isPlaying ? audioState.title : undefined,
    audioLayers: audioState.isPlaying ? audioState.layers.map((l) => l.id as string) : undefined,
  });
  errorContextRef.current = {
    view,
    tab: activeTab,
    audioTitle: audioState.isPlaying ? audioState.title : undefined,
    audioLayers: audioState.isPlaying ? audioState.layers.map((l) => l.id as string) : undefined,
  };

  useEffect(() => {
    installGlobalErrorCapture();
    setErrorCaptureContextGetter(() => ({
      view: errorContextRef.current.view,
      tab: errorContextRef.current.tab,
      activeAudioTitle: errorContextRef.current.audioTitle,
      activeAudioLayers: errorContextRef.current.audioLayers,
      audioContextState: audioEngine.getContextState(),
    }));
    audioEngine.setErrorReporter((message, err, severity = 'error') => {
      const normalized = normalizeErrorInput(err, message);
      recordAppError({
        severity,
        source: 'audio',
        message: err ? `${message} (${normalized.message})` : message,
        stack: normalized.stack,
      });
    });
    const unsubscribe = subscribeErrorLogs(setErrorLogs);
    return () => {
      unsubscribe();
    };
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      const normalized = normalizeErrorInput(err, 'Unable to save sanctuary state on device');
      recordAppError({
        severity: 'warning',
        source: 'storage',
        message: `Local storage write failed: ${normalized.message}`,
        stack: normalized.stack,
      });
    }
  }, [state]);

  // Build & persist navigation session snapshot so mobile OS background tab reloads return to the exact screen
  const navSnapshotRef = useRef<PersistedNavSession | null>(null);
  useEffect(() => {
    if (!state.profile.onboarded) {
      navSnapshotRef.current = null;
      return;
    }
    const snapshot: PersistedNavSession = {
      version: 1,
      savedAt: new Date().toISOString(),
      activeTab,
      view,
      history: history.slice(-16),
      selectedBreathingId,
      selectedYogaId,
      selectedMeditationId,
      selectedHabitId,
      selectedAlbumId,
      selectedWorldId,
      selectedGoalId,
      selectedVideoId,
      albumReturnView,
      editingContentId,
      mixerDraft,
      journalDraft,
      audioSnapshot: audioState.isPlaying ? audioState : null,
    };
    navSnapshotRef.current = snapshot;
    saveNavSession(snapshot);
  }, [
    state.profile.onboarded,
    activeTab,
    view,
    history,
    selectedBreathingId,
    selectedYogaId,
    selectedMeditationId,
    selectedHabitId,
    selectedAlbumId,
    selectedWorldId,
    selectedGoalId,
    selectedVideoId,
    albumReturnView,
    editingContentId,
    mixerDraft,
    journalDraft,
    audioState,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const flushNow = () => {
      if (navSnapshotRef.current) {
        saveNavSession({
          ...navSnapshotRef.current,
          savedAt: new Date().toISOString(),
        });
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushNow();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flushNow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flushNow);
    };
  }, []);

  // Sync elemental theme, dark/light mode & accessibility classes to <html> and native StatusBar
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.element = state.preferences.elementTheme || 'earth';
    root.classList.toggle('dark', state.preferences.theme === 'dark');
    root.classList.toggle('pc-text-large', state.preferences.accessibility.textSize === 'large');
    root.classList.toggle('pc-text-xl', state.preferences.accessibility.textSize === 'xl');
    root.classList.toggle('pc-high-contrast', state.preferences.accessibility.highContrast);
    root.classList.toggle('pc-reduced-motion', state.preferences.accessibility.reducedMotion);
    void mobileBridge.syncNativeSystemChrome(state.preferences.theme === 'dark');
  }, [
    state.preferences.theme,
    state.preferences.elementTheme,
    state.preferences.accessibility,
  ]);

  // Keep scheduled local reminders & background Web Push synced with user preferences and live streak
  useEffect(() => {
    const nudgeCtx = computeStreakNudgeContext(
      state.completedSessions,
      state.journalEntries,
      state.moodLog,
      new Date(),
      state.preferences.notifications.streakRescueTime || '20:00'
    );
    void mobileBridge.syncScheduledReminders(state.preferences.notifications, {
      currentStreak: nudgeCtx.currentStreak,
      practicedToday: nudgeCtx.practicedToday,
      daysSinceLastActivity: nudgeCtx.daysSinceLastActivity,
    });
    const lastActiveIso = nudgeCtx.practicedToday
      ? nudgeCtx.localDateIso
      : nudgeCtx.daysSinceLastActivity !== null
      ? new Date(Date.now() - nudgeCtx.daysSinceLastActivity * 86_400_000).toISOString().slice(0, 10)
      : null;
    void mobileBridge.syncWebPushActivity(state.preferences.notifications, {
      currentStreak: nudgeCtx.currentStreak,
      lastActivityDateIso: lastActiveIso,
    });
  }, [
    state.preferences.notifications.dailyReminders,
    state.preferences.notifications.scheduledSessions,
    state.preferences.notifications.habitReminders,
    state.preferences.notifications.reminderTime,
    state.preferences.notifications.discreetLockScreen,
    state.preferences.notifications.tone,
    state.preferences.notifications.streakRescueEnabled,
    state.preferences.notifications.streakRescueTime,
    state.preferences.notifications.quietHoursEnabled,
    state.preferences.notifications.quietHoursStart,
    state.preferences.notifications.quietHoursEnd,
    state.preferences.notifications.customAlarms,
    state.completedSessions.length,
    state.journalEntries.length,
    state.moodLog.length,
  ]);

  // Keep Neural Voice Engine config synced with user preferences
  useEffect(() => {
    audioEngine.setVoiceConfig({
      enabled: state.preferences.audio.neuralVoiceEnabled ?? true,
      voiceId: state.preferences.audio.voiceId || 'af_heart',
    });
  }, [state.preferences.audio.neuralVoiceEnabled, state.preferences.audio.voiceId]);

  // Keep 8D HRTF Spatial Audio Engine synced with user preferences
  useEffect(() => {
    audioEngine.setSpatialConfig({
      enabled: state.preferences.audio.spatial8DEnabled ?? true,
      mode: state.preferences.audio.spatial8DMode || 'stage-3d',
    });
  }, [state.preferences.audio.spatial8DEnabled, state.preferences.audio.spatial8DMode]);

  // Keep Tone Warmth (Soft <-> Airy), Melody Presence, Mood & Call & Response Phasing synced live
  useEffect(() => {
    audioEngine.setToneConfig({
      toneWarmth: state.preferences.audio.toneWarmth ?? 0.55,
      melodyPresence: state.preferences.audio.melodyPresence ?? 0.68,
      melodyMood: state.preferences.audio.melodyMood || 'balanced',
      melodyPhasing: state.preferences.audio.melodyPhasing || 'story-circle',
    });
  }, [
    state.preferences.audio.toneWarmth,
    state.preferences.audio.melodyPresence,
    state.preferences.audio.melodyMood,
    state.preferences.audio.melodyPhasing,
  ]);

  // Keep Unified Song Theme, Meter (2/4, 3/4, 4/4), and Tempo (60-96 BPM) synced live
  useEffect(() => {
    audioEngine.setSongConfig({
      songThemeId: state.preferences.audio.songThemeId || DEFAULT_SONG_THEME_ID,
      timeSignature: state.preferences.audio.timeSignature || DEFAULT_TIME_SIGNATURE,
      bpm: clampBpm(state.preferences.audio.bpm ?? DEFAULT_BPM),
    });
  }, [
    state.preferences.audio.songThemeId,
    state.preferences.audio.timeSignature,
    state.preferences.audio.bpm,
  ]);

  // Declaratively detect newly unlocked milestone tiers across sessions, journals, mixes & habits
  const prevMilestonesRef = useRef<EvaluatedMilestone[] | null>(null);
  useEffect(() => {
    const next = evaluateMilestones(
      state.completedSessions,
      state.journalEntries,
      state.savedMixes,
      state.habits,
      state.moodLog
    );
    if (prevMilestonesRef.current) {
      const unlocks = findNewlyUnlockedMilestones(prevMilestonesRef.current, next);
      if (unlocks.length > 0) {
        const first = unlocks[0];
        const id = `toast-ms-${Date.now()}`;
        setToasts((prev) => [
          ...prev,
          { id, text: `Milestone Reached · ${first.title} (${first.tier})`, tone: 'success' },
        ]);
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, 4200);
      }
    }
    prevMilestonesRef.current = next;
  }, [
    state.completedSessions,
    state.journalEntries,
    state.savedMixes,
    state.habits,
    state.moodLog,
  ]);

  // Declaratively notify when new Guided Videos or Sanctuary Features unlock
  const prevUnlockPointsRef = useRef<number | null>(null);
  useEffect(() => {
    const stageInfo = evaluateSanctuaryStage(
      state.completedSessions,
      state.journalEntries,
      state.savedMixes,
      state.habits,
      state.preferences.elementTheme || 'earth',
      state.personalGoals
    );
    const currentPts = stageInfo.mindfulPoints;
    if (prevUnlockPointsRef.current !== null && currentPts > prevUnlockPointsRef.current) {
      const prevPts = prevUnlockPointsRef.current;
      const prevVideos = evaluateVideoUnlocks(GUIDED_VIDEO_LESSONS, prevPts, state.watchedVideoIds);
      const nextVideos = evaluateVideoUnlocks(GUIDED_VIDEO_LESSONS, currentPts, state.watchedVideoIds);
      const newlyUnlockedVideo = nextVideos.find(
        (nv, i) => nv.unlocked && !prevVideos[i]?.unlocked
      );
      if (newlyUnlockedVideo) {
        const id = `toast-vid-${Date.now()}`;
        setToasts((prev) => [
          ...prev,
          { id, text: `Video Unlocked · ${newlyUnlockedVideo.title}!`, tone: 'success' },
        ]);
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, 4500);
      } else {
        const prevFeatures = evaluateFeatureUnlocks(UNLOCKABLE_FEATURES, prevPts);
        const nextFeatures = evaluateFeatureUnlocks(UNLOCKABLE_FEATURES, currentPts);
        const newlyUnlockedFeature = nextFeatures.find(
          (nf, i) => nf.unlocked && !prevFeatures[i]?.unlocked
        );
        if (newlyUnlockedFeature) {
          const id = `toast-feat-${Date.now()}`;
          setToasts((prev) => [
            ...prev,
            { id, text: `Feature Unlocked · ${newlyUnlockedFeature.title}!`, tone: 'success' },
          ]);
          window.setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id));
          }, 4500);
        }
      }
    }
    prevUnlockPointsRef.current = currentPts;
  }, [
    state.completedSessions,
    state.journalEntries,
    state.savedMixes,
    state.habits,
    state.personalGoals,
    state.preferences.elementTheme,
    state.watchedVideoIds,
  ]);

  // Single unified audio countdown interval (coordinates fades, track advances & clean endings)
  useEffect(() => {
    if (audioTickRef.current) {
      window.clearInterval(audioTickRef.current);
      audioTickRef.current = null;
    }
    if (audioState.isPlaying && !audioState.isPaused && audioState.timerMinutes > 0) {
      audioTickRef.current = window.setInterval(() => {
        setAudioState((prev) => {
          if (prev.remainingSeconds <= 1) {
            return { ...prev, remainingSeconds: 0 };
          }
          return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
        });
      }, 1000);
    }
    return () => {
      if (audioTickRef.current) {
        window.clearInterval(audioTickRef.current);
        audioTickRef.current = null;
      }
    };
  }, [audioState.isPlaying, audioState.isPaused, audioState.timerMinutes]);

  // Unified transition & fade-out evaluator (eliminates dual-timer drift and stale callbacks)
  useEffect(() => {
    const album = audioState.activeAlbumId
      ? AUDIO_ALBUMS.find((a) => a.id === audioState.activeAlbumId)
      : null;
    const hasNextTrack =
      album !== null &&
      album !== undefined &&
      getNextAlbumTrackIndex(album, audioState.activeTrackIndex, false) !== null;
    const phaseKey = `${audioState.activeAlbumId || 'mix'}::${audioState.activeTrackIndex}`;

    const step = evaluateAudioTimerStep({
      isPlaying: audioState.isPlaying,
      isPaused: audioState.isPaused,
      timerMinutes: audioState.timerMinutes,
      remainingSeconds: audioState.remainingSeconds,
      fadeOut: audioState.fadeOut,
      hasNextTrack,
      alreadyFadingCurrentPhase: audioFadingPhaseRef.current === phaseKey,
    });

    if (step.action === 'begin-fade-end' || step.action === 'begin-fade-track') {
      audioFadingPhaseRef.current = phaseKey;
      audioEngine.beginMasterFadeOut(step.fadeDurationSeconds);
      return;
    }

    if (step.action === 'advance-track' && album) {
      audioFadingPhaseRef.current = null;
      const nextIdx = getNextAlbumTrackIndex(album, audioState.activeTrackIndex, false);
      if (nextIdx !== null) {
        startAlbumTrack(album.id, nextIdx, { fadeOut: audioState.fadeOut });
        return;
      }
    }

    if (step.action === 'finish-session') {
      audioFadingPhaseRef.current = null;
      audioEngine.fadeOutAndStop(0.25);
      setAudioState((prev) => ({
        ...prev,
        isPlaying: false,
        isPaused: false,
        remainingSeconds: 0,
      }));
    }
  }, [
    audioState.remainingSeconds,
    audioState.isPlaying,
    audioState.isPaused,
    audioState.timerMinutes,
    audioState.fadeOut,
    audioState.activeAlbumId,
    audioState.activeTrackIndex,
  ]);

  const showToast = (text: string, tone: ToastMessage['tone'] = 'calm') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  };

  const setActiveTab = (tab: PrimaryTab) => {
    const defaultViewMap: Record<PrimaryTab, StudioView> = {
      home: 'dashboard',
      explore: 'explore-hub',
      practice: 'practice-hub',
      progress: 'progress-dashboard',
      profile: 'profile-home',
    };
    setHistory([]);
    setActiveTabState(tab);
    setView(defaultViewMap[tab]);
    resetViewportScroll();
  };

  const navigate = (nextView: StudioView, opts?: { tab?: PrimaryTab; id?: string }) => {
    setHistory((prev) => [...prev.slice(-15), { tab: activeTab, view }]);
    if (opts?.tab) {
      setActiveTabState(opts.tab);
    }
    if (opts?.id) {
      if (nextView.startsWith('breathing-')) setSelectedBreathingId(opts.id);
      if (nextView.startsWith('yoga-')) setSelectedYogaId(opts.id);
      if (nextView.startsWith('meditation-')) setSelectedMeditationId(opts.id);
      if (nextView.startsWith('habit-')) setSelectedHabitId(opts.id);
      if (nextView.startsWith('goals-')) setSelectedGoalId(opts.id);
      if (nextView === 'challenge-detail') setSelectedChallengeId(opts.id);
      if (nextView === 'video-player' || nextView === 'videos-library') setSelectedVideoId(opts.id);
      if (nextView === 'sound-album-details') setSelectedAlbumId(opts.id);
      if (nextView === 'admin-editor') setEditingContentId(opts.id);
    }
    setView(nextView);
    resetViewportScroll();
  };

  const goBack = () => {
    if (history.length === 0) {
      setView('dashboard');
      setActiveTabState('home');
      resetViewportScroll();
      return;
    }
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setActiveTabState(last.tab);
    setView(last.view);
    resetViewportScroll();
  };

  const startWalkthrough = (fromHome = true) => {
    if (fromHome) {
      setActiveTabState('home');
      setView('dashboard');
      resetViewportScroll();
    }
    setTourStepIndex(0);
    setTourOpen(true);
  };

  const completeWalkthrough = (openHelpAfter = false) => {
    const nowIso = new Date().toISOString();
    setTourOpen(false);
    setTourStepIndex(0);
    setState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        tourCompleted: true,
        tourCompletedAt: nowIso,
      },
    }));
    if (openHelpAfter) {
      setActiveTabState('profile');
      setView('profile-help');
      resetViewportScroll();
    } else {
      showToast('Tour complete — replay anytime from Profile.', 'success');
    }
  };

  const skipWalkthrough = () => {
    setTourOpen(false);
    setTourStepIndex(0);
    setState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        tourDismissed: true,
      },
    }));
  };

  const completeOnboarding = (updates: {
    profile?: Partial<UserProfile>;
    preferences?: Partial<UserPreferences>;
  }) => {
    const shouldAutoTour =
      !(updates.preferences?.tourCompleted ?? state.preferences.tourCompleted) &&
      !(updates.preferences?.tourDismissed ?? state.preferences.tourDismissed);
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...(updates.profile || {}), onboarded: true },
      preferences: { ...prev.preferences, ...(updates.preferences || {}) },
    }));
    setActiveTabState('home');
    setView('dashboard');
    resetViewportScroll();
    if (shouldAutoTour) {
      setTourStepIndex(0);
      setTourOpen(true);
    } else {
      showToast('Welcome to your sanctuary.', 'success');
    }
  };

  const signOutToWelcome = () => {
    audioEngine.stopAll();
    clearNavSession();
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, onboarded: false },
    }));
    resetViewportScroll();
  };

  const updateProfile = (updates: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...updates },
    }));
  };

  const updatePreferences = (updater: (prev: UserPreferences) => UserPreferences) => {
    setState((prev) => ({
      ...prev,
      preferences: updater(prev.preferences),
    }));
  };

  const setTodayMood = (mood: MoodId) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      todayMood: mood,
      moodLog: [...prev.moodLog.filter((m) => m.date !== today), { date: today, mood }],
    }));
  };

  const toggleOfflineSaved = (id: string, label: string) => {
    setState((prev) => {
      const exists = prev.preferences.offlineSavedIds.includes(id);
      const next = toggleIdInList(prev.preferences.offlineSavedIds, id);
      showToast(
        exists ? `Removed "${label}" from offline storage.` : `Saved "${label}" for offline access.`,
        'calm'
      );
      return {
        ...prev,
        preferences: { ...prev.preferences, offlineSavedIds: next },
      };
    });
  };

  const toggleFavorite = (id: string, label: string) => {
    setState((prev) => {
      const current = prev.preferences.favoriteIds || [];
      const exists = current.includes(id);
      const next = toggleIdInList(current, id);
      showToast(
        exists ? `Removed "${label}" from favorites.` : `Added "${label}" to favorites.`,
        exists ? 'calm' : 'success'
      );
      return {
        ...prev,
        preferences: { ...prev.preferences, favoriteIds: next },
      };
    });
  };

  const recordRecentActivity = (item: Omit<RecentActivityItem, 'playedAt'>) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      recentActivity: pushRecentItem(prev.recentActivity || [], item, nowIso),
    }));
  };

  const recordCompletedSession = (
    studio: CompletedSession['studio'],
    title: string,
    durationMinutes: number,
    reflection?: string
  ) => {
    const newSession: CompletedSession = {
      id: `sess-${Date.now()}`,
      clientSyncId: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studio,
      title,
      durationMinutes: Math.max(1, Math.round(durationMinutes)),
      completedAt: new Date().toISOString(),
      reflection,
    };

    setState((prev) => ({
      ...prev,
      completedSessions: deduplicateBySyncId([newSession], prev.completedSessions),
      continueSession: null,
    }));

    if (studio === 'Breathing' || studio === 'Yoga' || studio === 'Meditation') {
      setLastCompletedSummary({ studio, title, durationMinutes });
    }

    if (!state.preferences.offlineModeSimulated) {
      void fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: [newSession] }),
      }).catch(() => {
        // Offline-first fallback already persisted in localStorage
      });
    }
  };

  const addHabitPlan = (plan: HabitPlan) => {
    setState((prev) => ({
      ...prev,
      habits: [plan, ...prev.habits],
    }));
    setSelectedHabitId(plan.id);
    showToast('Your personal transformation plan is ready.', 'success');
  };

  const recordHabitCheckIn = (habitId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) =>
        h.id === habitId && !h.checkInDates.includes(today)
          ? { ...h, checkInDates: [...h.checkInDates, today] }
          : h
      ),
    }));
    showToast('Daily check-in recorded with care.', 'success');
  };

  const recordCravingReflection = (
    habitId: string,
    entry: { trigger: string; feeling: string; whatHelped: string }
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) =>
        h.id === habitId
          ? {
              ...h,
              cravingReflections: [
                { id: `cr-${Date.now()}`, date: today, ...entry },
                ...h.cravingReflections,
              ],
            }
          : h
      ),
    }));
    showToast('Craving reflection saved privately.', 'success');
  };

  const recordHabitSetback = (
    habitId: string,
    entry: { trigger: string; reflection: string; nextStep: string }
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) =>
        h.id === habitId
          ? {
              ...h,
              setbacks: [{ id: `sb-${Date.now()}`, date: today, ...entry }, ...h.setbacks],
            }
          : h
      ),
    }));
    showToast('Your history is preserved. Tomorrow is a gentle continuation.', 'calm');
  };

  const addPersonalGoal: WellnessContextValue['addPersonalGoal'] = (input) => {
    const created: PersonalGoal = {
      ...input,
      id: `goal-${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: 'active',
    };
    setState((prev) => ({
      ...prev,
      personalGoals: [created, ...prev.personalGoals],
    }));
    setSelectedGoalId(created.id);
    showToast(`Goal created: "${created.title}".`, 'success');
    return created;
  };

  const toggleGoalStep = (goalId: string, stepId: string) => {
    setState((prev) => ({
      ...prev,
      personalGoals: prev.personalGoals.map((goal) => {
        if (goal.id !== goalId) return goal;
        const nextSteps = goal.steps.map((step) =>
          step.id === stepId ? { ...step, completed: !step.completed } : step
        );
        return { ...goal, steps: nextSteps };
      }),
    }));
  };

  const addGoalStep = (goalId: string, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      personalGoals: prev.personalGoals.map((goal) =>
        goal.id === goalId
          ? {
              ...goal,
              status: 'active',
              steps: [
                ...goal.steps,
                { id: `step-${Date.now()}`, title: clean, completed: false },
              ],
            }
          : goal
      ),
    }));
    showToast('Action step added to goal.', 'calm');
  };

  const markGoalAccomplished = (goalId: string) => {
    setState((prev) => ({
      ...prev,
      personalGoals: prev.personalGoals.map((goal) =>
        goal.id === goalId
          ? {
              ...goal,
              status: 'accomplished',
              accomplishedAt: new Date().toISOString(),
              steps: goal.steps.map((s) => ({ ...s, completed: true })),
            }
          : goal
      ),
    }));
    showToast('Goal accomplished! +35 Sanctuary Points earned.', 'success');
  };

  const getAllChallenges = (customList: GuidedChallenge[]) => [...CURATED_CHALLENGES, ...customList];

  const startChallenge = (challengeId: string) => {
    const found = getAllChallenges(state.customChallenges || []).find((c) => c.id === challengeId);
    if (!found) return;
    setSelectedChallengeId(found.id);
    setState((prev) => ({
      ...prev,
      activeChallenge: {
        challengeId: found.id,
        startedAtIso: new Date().toISOString(),
        completedDays: [],
        lastCompletedDateIso: null,
        isPaused: false,
      },
    }));
    showToast(`Started "${found.title}" — Day 1 is ready!`, 'success');
  };

  const pauseActiveChallenge = () => {
    setState((prev) => ({
      ...prev,
      activeChallenge: prev.activeChallenge
        ? { ...prev.activeChallenge, isPaused: true }
        : null,
    }));
    showToast('Challenge paused gently. Resume anytime.', 'calm');
  };

  const resumeActiveChallenge = () => {
    setState((prev) => ({
      ...prev,
      activeChallenge: prev.activeChallenge
        ? { ...prev.activeChallenge, isPaused: false }
        : null,
    }));
    showToast('Welcome back to your challenge!', 'success');
  };

  const completeChallengeDayAction: WellnessContextValue['completeChallengeDayAction'] = (
    challengeId,
    dayNumber
  ) => {
    const challenge = getAllChallenges(state.customChallenges || []).find((c) => c.id === challengeId);
    if (!challenge) {
      return { ok: false, error: 'Challenge not found.', xpEarned: 0, isChallengeComplete: false };
    }
    const todayLocalIso = getTodayLocalIso(new Date());
    const result = completeChallengeDay(
      challenge,
      state.activeChallenge || null,
      dayNumber,
      todayLocalIso
    );
    if (!result.ok) {
      showToast(result.error || 'Could not complete day yet.', 'calm');
      return { ok: false, error: result.error, xpEarned: 0, isChallengeComplete: false };
    }
    setState((prev) => ({
      ...prev,
      activeChallenge: result.nextActive,
      challengeXp: (prev.challengeXp || 0) + result.xpEarned,
      completedChallenges: result.completedRecord
        ? [result.completedRecord, ...(prev.completedChallenges || [])]
        : prev.completedChallenges || [],
    }));
    if (result.isChallengeComplete) {
      showToast(
        `Challenge complete! Unlocked "${challenge.badgeName}" (+${result.xpEarned} Calm XP).`,
        'success'
      );
    } else {
      showToast(
        `Day ${dayNumber} complete! +${result.xpEarned} Calm XP. Next day unlocks tomorrow.`,
        'success'
      );
    }
    return {
      ok: true,
      xpEarned: result.xpEarned,
      isChallengeComplete: result.isChallengeComplete,
    };
  };

  const createCustomChallenge = (challenge: GuidedChallenge, startNow = true) => {
    setSelectedChallengeId(challenge.id);
    setState((prev) => ({
      ...prev,
      customChallenges: [challenge, ...(prev.customChallenges || [])],
      activeChallenge: startNow
        ? {
            challengeId: challenge.id,
            startedAtIso: new Date().toISOString(),
            completedDays: [],
            lastCompletedDateIso: null,
            isPaused: false,
          }
        : prev.activeChallenge,
    }));
    showToast(
      startNow
        ? `Created & started "${challenge.title}"!`
        : `Saved "${challenge.title}" to your challenges.`,
      'success'
    );
  };

  const deleteCustomChallenge = (challengeId: string) => {
    setState((prev) => ({
      ...prev,
      customChallenges: (prev.customChallenges || []).filter((c) => c.id !== challengeId),
      activeChallenge:
        prev.activeChallenge?.challengeId === challengeId ? null : prev.activeChallenge,
    }));
    showToast('Custom challenge removed.', 'calm');
  };

  const deletePersonalGoal = (goalId: string) => {
    setState((prev) => ({
      ...prev,
      personalGoals: prev.personalGoals.filter((g) => g.id !== goalId),
    }));
    showToast('Goal removed.', 'calm');
  };

  const completeGuidedVideo = (videoId: string) => {
    const lesson = GUIDED_VIDEO_LESSONS.find((v) => v.id === videoId);
    if (!lesson) return;
    setState((prev) => {
      const nextWatched = prev.watchedVideoIds.includes(videoId)
        ? prev.watchedVideoIds
        : [...prev.watchedVideoIds, videoId];
      const newSession: CompletedSession = {
        id: `sess-vid-${Date.now()}`,
        clientSyncId: `sync-vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        studio: 'Meditation',
        title: `Video · ${lesson.title}`,
        durationMinutes: lesson.durationMinutes,
        completedAt: new Date().toISOString(),
      };
      return {
        ...prev,
        watchedVideoIds: nextWatched,
        completedSessions: deduplicateBySyncId([newSession], prev.completedSessions),
      };
    });
    showToast(
      `Completed "${lesson.title}" (+${lesson.durationMinutes * 2 + 10} Sanctuary Points)!`,
      'success'
    );
  };

  const addJournalEntry = (entry: Omit<JournalEntry, 'id' | 'createdAt'>) => {
    const created: JournalEntry = {
      id: `j-${Date.now()}`,
      createdAt: new Date().toISOString(),
      ...entry,
    };
    setState((prev) => ({
      ...prev,
      journalEntries: [created, ...prev.journalEntries],
    }));
    showToast('Saved privately to your life journal.', 'success');
  };

  const updateJournalEntry: WellnessContextValue['updateJournalEntry'] = (id, updates) => {
    setState((prev) => ({
      ...prev,
      journalEntries: prev.journalEntries.map((entry) =>
        entry.id === id
          ? { ...entry, ...updates, updatedAt: new Date().toISOString() }
          : entry
      ),
    }));
    showToast('Journal reflection updated.', 'success');
  };

  const deleteJournalEntry = (id: string) => {
    setState((prev) => ({
      ...prev,
      journalEntries: prev.journalEntries.filter((e) => e.id !== id),
    }));
    showToast('Journal entry removed.', 'calm');
  };

  const exportLifeChronicleMarkdown = () => {
    const md = formatJournalMarkdownExport(
      state.journalEntries,
      state.personalGoals,
      state.profile.name || 'Friend'
    );
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `udo-life-chronicle-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Life Chronicle Markdown downloaded.', 'success');
  };

  const addAffirmation = (mode: AffirmationMode, words: string[]): SavedAffirmation => {
    const sentence = buildAffirmationSentence(mode, words);
    const created: SavedAffirmation = {
      id: `aff-${Date.now()}`,
      mode,
      words: [...words],
      sentence,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      affirmations: [created, ...(prev.affirmations || [])],
    }));
    showToast(`Saved: "${sentence}"`, 'success');
    return created;
  };

  const deleteAffirmation = (id: string) => {
    setState((prev) => ({
      ...prev,
      affirmations: (prev.affirmations || []).filter((a) => a.id !== id),
    }));
    showToast('Affirmation removed.', 'calm');
  };

  const saveCustomMix = (mix: SavedSoundMix) => {
    setState((prev) => ({
      ...prev,
      savedMixes: [mix, ...prev.savedMixes.filter((m) => m.id !== mix.id)],
    }));
    showToast(`Saved "${mix.name}" to your mixes.`, 'success');
  };

  const deleteSavedMix = (id: string) => {
    setState((prev) => ({
      ...prev,
      savedMixes: prev.savedMixes.filter((m) => m.id !== id),
    }));
    showToast('Mix removed.', 'calm');
  };

  const startAudioMix: WellnessContextValue['startAudioMix'] = (opts) => {
    const resolvedLayers: SoundLayerConfig[] =
      opts.layers && opts.layers.length > 0
        ? opts.layers
        : [
            ...(opts.primaryId
              ? [{ id: opts.primaryId, volume: opts.primaryVolume ?? 0.65 }]
              : []),
            ...(opts.secondaryId && opts.secondaryId !== 'none'
              ? [{ id: opts.secondaryId, volume: opts.secondaryVolume ?? 0.3 }]
              : []),
          ];

    const safeLayers: SoundLayerConfig[] =
      resolvedLayers.length > 0 ? resolvedLayers : [{ id: 'rain', volume: 0.65 }];

    const pureTone =
      opts.pureToneId && opts.pureToneId !== 'none'
        ? PURE_TONE_PRESETS.find((t) => t.id === opts.pureToneId) || null
        : null;
    const binaural =
      opts.binauralId && opts.binauralId !== 'none'
        ? BINAURAL_PRESETS.find((b) => b.id === opts.binauralId) || null
        : null;

    const timerMins = opts.timerMinutes ?? 15;
    const fadeOut = opts.fadeOut ?? true;
    const pureToneVol = opts.pureToneVolume ?? 0.25;
    const binauralVol = opts.binauralVolume ?? 0.25;
    const activeAlbumId = opts.activeAlbumId ?? null;
    const activeTrackIndex = opts.activeTrackIndex ?? 0;

    audioFadingPhaseRef.current = null;
    const started = audioEngine.playMix({
      layers: safeLayers,
      pureTone,
      pureToneVolume: pureToneVol,
      binaural,
      binauralVolume: binauralVol,
      monoCompatible: state.preferences.audio.monoCompatibleBinaural,
      masterVolume: state.preferences.audio.defaultVolume,
    });
    if (!started) {
      showToast('Audio playback needs a quick tap to resume on this device.', 'warning');
    }

    setAudioState({
      isPlaying: true,
      isPaused: false,
      title: opts.title,
      subtitle: opts.subtitle,
      layers: safeLayers,
      primaryId: safeLayers[0].id,
      primaryVolume: safeLayers[0].volume,
      secondaryId: safeLayers[1] ? safeLayers[1].id : 'none',
      secondaryVolume: safeLayers[1] ? safeLayers[1].volume : 0.3,
      pureToneId: opts.pureToneId ?? 'none',
      pureToneVolume: pureToneVol,
      binauralId: opts.binauralId ?? 'none',
      binauralVolume: binauralVol,
      activeAlbumId,
      activeTrackIndex,
      timerMinutes: timerMins,
      remainingSeconds: timerMins * 60,
      fadeOut,
    });
  };

  const startAlbumTrack: WellnessContextValue['startAlbumTrack'] = (albumId, trackIndex = 0, opts) => {
    const album = AUDIO_ALBUMS.find((a) => a.id === albumId);
    if (!album || album.tracks.length === 0) return;
    const safeIdx = Math.max(0, Math.min(album.tracks.length - 1, trackIndex));
    const track = album.tracks[safeIdx];
    setSelectedAlbumId(albumId);
    recordRecentActivity({
      id: album.id,
      kind: 'Album',
      title: album.title,
      subtitle: `${album.kind} · ${album.tracks.length} tracks`,
      targetView: 'sound-album-details',
      targetId: album.id,
    });
    startAudioMix({
      title: track.title,
      subtitle: `${album.title} · Track ${safeIdx + 1} of ${album.tracks.length}`,
      layers: track.layers,
      pureToneId: track.pureToneId ?? 'none',
      pureToneVolume: track.pureToneVolume ?? 0.25,
      binauralId: track.binauralId ?? 'none',
      binauralVolume: track.binauralVolume ?? 0.22,
      activeAlbumId: album.id,
      activeTrackIndex: safeIdx,
      timerMinutes: opts?.timerMinutes ?? track.durationMinutes,
      fadeOut: opts?.fadeOut ?? album.featuredInSleep ?? true,
    });
  };

  const nextAlbumTrack = () => {
    if (!audioState.activeAlbumId) return;
    const album = AUDIO_ALBUMS.find((a) => a.id === audioState.activeAlbumId);
    if (!album) return;
    const nextIdx = getNextAlbumTrackIndex(album, audioState.activeTrackIndex, true);
    if (nextIdx !== null) {
      startAlbumTrack(album.id, nextIdx, { fadeOut: audioState.fadeOut });
    }
  };

  const prevAlbumTrack = () => {
    if (!audioState.activeAlbumId) return;
    const album = AUDIO_ALBUMS.find((a) => a.id === audioState.activeAlbumId);
    if (!album || album.tracks.length === 0) return;
    const prevIdx =
      audioState.activeTrackIndex > 0
        ? audioState.activeTrackIndex - 1
        : album.tracks.length - 1;
    startAlbumTrack(album.id, prevIdx, { fadeOut: audioState.fadeOut });
  };

  const updateActiveMixLayers = (layers: SoundLayerConfig[]) => {
    const safe = layers.length > 0 ? layers : [];
    setAudioState((prev) => ({
      ...prev,
      layers: safe,
      primaryId: safe[0]?.id || prev.primaryId,
      primaryVolume: safe[0]?.volume ?? prev.primaryVolume,
      secondaryId: safe[1]?.id || 'none',
      secondaryVolume: safe[1]?.volume ?? prev.secondaryVolume,
    }));
    if (audioState.isPlaying && !audioState.isPaused) {
      audioEngine.syncSoundLayersLive(safe);
    }
  };

  const updateActiveFrequencies: WellnessContextValue['updateActiveFrequencies'] = (opts) => {
    const nextPureId = opts.pureToneId !== undefined ? opts.pureToneId : audioState.pureToneId;
    const nextPureVol =
      opts.pureToneVolume !== undefined ? opts.pureToneVolume : audioState.pureToneVolume;
    const nextBinId = opts.binauralId !== undefined ? opts.binauralId : audioState.binauralId;
    const nextBinVol =
      opts.binauralVolume !== undefined ? opts.binauralVolume : audioState.binauralVolume;

    setAudioState((prev) => ({
      ...prev,
      pureToneId: nextPureId,
      pureToneVolume: nextPureVol,
      binauralId: nextBinId,
      binauralVolume: nextBinVol,
    }));

    if (audioState.isPlaying && !audioState.isPaused) {
      const pureTone =
        nextPureId !== 'none' ? PURE_TONE_PRESETS.find((t) => t.id === nextPureId) || null : null;
      const binaural =
        nextBinId !== 'none' ? BINAURAL_PRESETS.find((b) => b.id === nextBinId) || null : null;
      audioEngine.syncFrequenciesLive({
        pureTone,
        pureToneVolume: nextPureVol,
        binaural,
        binauralVolume: nextBinVol,
        monoCompatible: state.preferences.audio.monoCompatibleBinaural,
      });
    }
  };

  const toggleAudioPause = () => {
    if (!audioState.isPlaying) return;
    if (audioState.isPaused) {
      audioFadingPhaseRef.current = null;
      const pureTone =
        audioState.pureToneId !== 'none'
          ? PURE_TONE_PRESETS.find((t) => t.id === audioState.pureToneId) || null
          : null;
      const binaural =
        audioState.binauralId !== 'none'
          ? BINAURAL_PRESETS.find((b) => b.id === audioState.binauralId) || null
          : null;
      audioEngine.playMix({
        layers: audioState.layers,
        pureTone,
        pureToneVolume: audioState.pureToneVolume,
        binaural,
        binauralVolume: audioState.binauralVolume,
        monoCompatible: state.preferences.audio.monoCompatibleBinaural,
        masterVolume: state.preferences.audio.defaultVolume,
      });
      setAudioState((prev) => ({ ...prev, isPaused: false }));
    } else {
      audioFadingPhaseRef.current = null;
      audioEngine.fadeOutAndStop(0.18);
      setAudioState((prev) => ({ ...prev, isPaused: true }));
    }
  };

  const stopAudio = () => {
    audioFadingPhaseRef.current = null;
    audioEngine.fadeOutAndStop(0.22);
    setAudioState((prev) => ({ ...prev, isPlaying: false, isPaused: false }));
  };

  const updateAudioVolume = (volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    audioEngine.setMasterVolume(clamped);
    updatePreferences((prev) => ({
      ...prev,
      audio: { ...prev.audio, defaultVolume: clamped },
    }));
  };

  const setSleepTimerMinutes = (minutes: number, fadeOut = true) => {
    audioFadingPhaseRef.current = null;
    audioEngine.cancelFadeOut();
    setAudioState((prev) => ({
      ...prev,
      timerMinutes: minutes,
      remainingSeconds: minutes * 60,
      fadeOut,
    }));
  };

  const setSpatial8DEnabled = (enabled: boolean) => {
    const mode = state.preferences.audio.spatial8DMode || 'stage-3d';
    audioEngine.setSpatialConfig({ enabled, mode });
    updatePreferences((prev) => ({
      ...prev,
      audio: { ...prev.audio, spatial8DEnabled: enabled },
    }));
  };

  const setSpatial8DMode = (mode: SpatialAudioMode) => {
    audioEngine.setSpatialConfig({ enabled: true, mode });
    updatePreferences((prev) => ({
      ...prev,
      audio: { ...prev.audio, spatial8DEnabled: true, spatial8DMode: mode },
    }));
  };

  const setToneWarmth = (warmth: number) => {
    const clamped = Math.max(0, Math.min(1, warmth));
    audioEngine.setToneConfig({ toneWarmth: clamped });
    updatePreferences((prev) => ({
      ...prev,
      audio: { ...prev.audio, toneWarmth: clamped },
    }));
  };

  const setMelodyPresence = (presence: number) => {
    const clamped = Math.max(0, Math.min(1, presence));
    audioEngine.setToneConfig({ melodyPresence: clamped });
    updatePreferences((prev) => ({
      ...prev,
      audio: { ...prev.audio, melodyPresence: clamped },
    }));
  };

  const setMelodyMood = (mood: MelodyMood) => {
    audioEngine.setToneConfig({ melodyMood: mood });
    updatePreferences((prev) => ({
      ...prev,
      audio: { ...prev.audio, melodyMood: mood },
    }));
  };

  const setMelodyPhasing = (phasing: MelodyPhasingMode) => {
    audioEngine.setToneConfig({ melodyPhasing: phasing });
    updatePreferences((prev) => ({
      ...prev,
      audio: { ...prev.audio, melodyPhasing: phasing },
    }));
  };

  const setSongTheme = (themeId: SongThemeId) => {
    const theme = getSongTheme(themeId);
    audioEngine.setSongConfig({
      songThemeId: theme.id,
      timeSignature: theme.defaultMeter,
      bpm: theme.defaultBpm,
    });
    updatePreferences((prev) => ({
      ...prev,
      audio: {
        ...prev.audio,
        songThemeId: theme.id,
        timeSignature: theme.defaultMeter,
        bpm: theme.defaultBpm,
      },
    }));
  };

  const setTimeSignature = (meter: TimeSignature) => {
    audioEngine.setSongConfig({ timeSignature: meter });
    updatePreferences((prev) => ({
      ...prev,
      audio: { ...prev.audio, timeSignature: meter },
    }));
  };

  const setBpm = (bpm: number) => {
    const safeBpm = clampBpm(bpm);
    audioEngine.setSongConfig({ bpm: safeBpm });
    updatePreferences((prev) => ({
      ...prev,
      audio: { ...prev.audio, bpm: safeBpm },
    }));
  };

  const exportUserData = () => {
    const payload = {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      profile: state.profile,
      preferences: state.preferences,
      habits: state.habits,
      personalGoals: state.personalGoals,
      watchedVideoIds: state.watchedVideoIds,
      journalEntries: state.journalEntries,
      completedSessions: state.completedSessions,
      savedMixes: state.savedMixes,
      affirmations: state.affirmations || [],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `udo-sanctuary-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Your on-device sanctuary backup has downloaded.', 'success');
  };

  const importUserData = (rawJson: string): { ok: boolean; message: string } => {
    const parsed = validateAndParseBackupPayload(rawJson);
    if (!parsed.valid || !parsed.data) {
      const msg = parsed.error || 'Could not restore backup.';
      showToast(msg, 'warning');
      return { ok: false, message: msg };
    }
    const backup = parsed.data;
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...backup.profile,
        onboarded: true,
      },
      preferences: backup.preferences
        ? {
            ...prev.preferences,
            ...backup.preferences,
            notifications: {
              ...prev.preferences.notifications,
              ...(backup.preferences.notifications || {}),
            },
            audio: {
              ...prev.preferences.audio,
              ...(backup.preferences.audio || {}),
            },
            accessibility: {
              ...prev.preferences.accessibility,
              ...(backup.preferences.accessibility || {}),
            },
            privacy: {
              ...prev.preferences.privacy,
              ...(backup.preferences.privacy || {}),
            },
          }
        : prev.preferences,
      habits: backup.habits.length > 0 ? backup.habits : prev.habits,
      personalGoals:
        backup.personalGoals && backup.personalGoals.length > 0
          ? backup.personalGoals
          : prev.personalGoals,
      watchedVideoIds: backup.watchedVideoIds || prev.watchedVideoIds,
      journalEntries:
        backup.journalEntries.length > 0 ? backup.journalEntries : prev.journalEntries,
      completedSessions:
        backup.completedSessions.length > 0 ? backup.completedSessions : prev.completedSessions,
      savedMixes: backup.savedMixes.length > 0 ? backup.savedMixes : prev.savedMixes,
      affirmations:
        backup.affirmations && backup.affirmations.length > 0
          ? backup.affirmations
          : prev.affirmations,
    }));
    const s = parsed.summary;
    const msg = s
      ? `Restored ${s.journals} journal notes, ${s.goals} goals, and ${s.sessions} sessions.`
      : 'Sanctuary backup restored locally.';
    showToast(msg, 'success');
    return { ok: true, message: msg };
  };

  const resetAllData = () => {
    audioEngine.stopAll();
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_ANONYMOUNATION_KEY);
    const fresh = loadInitialState();
    setState(fresh);
    setActiveTabState('home');
    setView('dashboard');
    showToast('On-device sanctuary data cleared.', 'calm');
  };

  // Server-backed Admin actions with RBAC header enforcement
  const adminHeaders = () => ({
    'Content-Type': 'application/json',
    'x-user-role': state.profile.role,
    'x-user-actor': state.profile.name || state.profile.email,
  });

  const parseJsonSafe = async <T,>(res: Response): Promise<T | null> => {
    try {
      return (await res.json()) as T;
    } catch {
      return null;
    }
  };

  const fetchAdminOverview = async () => {
    setAdminError(null);
    try {
      const res = await fetch('/api/admin/overview', { headers: adminHeaders() });
      if (!res.ok) {
        const err = await parseJsonSafe<{ error?: string }>(res);
        setAdminError(err?.error || 'Admin permission required.');
        return;
      }
      const data = await parseJsonSafe<{
        content: AdminContentItem[];
        users: AdminManagedUser[];
        logs: AuditLogEntry[];
        errorLogs?: AppErrorLogEntry[];
      }>(res);
      if (!data) {
        setAdminError('Received an unexpected response from the administration server.');
        return;
      }
      setState((prev) => ({
        ...prev,
        adminContent: data.content,
        adminUsers: data.users,
        auditLogs: data.logs,
      }));
      if (Array.isArray(data.errorLogs) && ['Admin', 'SuperAdmin'].includes(state.profile.role)) {
        replaceErrorLogs(mergeErrorLogs(getErrorLogs(), data.errorLogs));
      }
    } catch {
      // Retain local seed if offline
    }
  };

  const fetchAdminErrorLogs = async () => {
    if (!['Admin', 'SuperAdmin'].includes(state.profile.role)) {
      return;
    }
    try {
      const res = await fetch('/api/admin/error-logs', { headers: adminHeaders() });
      if (!res.ok) return;
      const data = await parseJsonSafe<{ errorLogs?: AppErrorLogEntry[] }>(res);
      if (data && Array.isArray(data.errorLogs)) {
        replaceErrorLogs(mergeErrorLogs(getErrorLogs(), data.errorLogs));
      }
    } catch {
      // Retain on-device logs offline
    }
  };

  const toggleAdminErrorResolved = async (id: string, resolved: boolean) => {
    markErrorResolved(id, resolved);
    if (!['Admin', 'SuperAdmin'].includes(state.profile.role)) return;
    try {
      const res = await fetch(`/api/admin/error-logs/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: adminHeaders(),
        body: JSON.stringify({ resolved }),
      });
      if (!res.ok && res.status !== 404) {
        const err = await parseJsonSafe<{ error?: string }>(res);
        showToast(err?.error || 'Updated locally; server sync failed.', 'warning');
      }
    } catch {
      // Keep local update if offline
    }
  };

  const clearAdminErrorLogs = async (scope: 'resolved' | 'all') => {
    if (scope === 'resolved') {
      clearResolvedErrorLogs();
    } else {
      clearAllErrorLogs();
    }
    if (!['Admin', 'SuperAdmin'].includes(state.profile.role)) return;
    try {
      const res = await fetch(`/api/admin/error-logs?scope=${scope}`, {
        method: 'DELETE',
        headers: adminHeaders(),
      });
      if (!res.ok) {
        const err = await parseJsonSafe<{ error?: string }>(res);
        showToast(err?.error || 'Cleared locally; server sync failed.', 'warning');
        return;
      }
      await fetchAdminOverview();
    } catch {
      // Keep local clear if offline
    }
    showToast(scope === 'resolved' ? 'Resolved error logs cleared.' : 'All error logs cleared.', 'calm');
  };

  const saveAdminContent = async (item: Partial<AdminContentItem>): Promise<boolean> => {
    setAdminError(null);
    try {
      const res = await fetch('/api/admin/content', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify(item),
      });
      if (!res.ok) {
        const err = await parseJsonSafe<{ error?: string }>(res);
        setAdminError(err?.error || 'Permission denied.');
        showToast(err?.error || 'Admin permission required.', 'warning');
        return false;
      }
      const data = await parseJsonSafe<{ item: AdminContentItem; logs: AuditLogEntry[] }>(res);
      if (!data?.item) {
        setAdminError('Unexpected response while saving content.');
        return false;
      }
      setState((prev) => {
        const idx = prev.adminContent.findIndex((c) => c.id === data.item.id);
        const nextContent =
          idx >= 0
            ? prev.adminContent.map((c) => (c.id === data.item.id ? data.item : c))
            : [data.item, ...prev.adminContent];
        return { ...prev, adminContent: nextContent, auditLogs: data.logs };
      });
      showToast(`Saved "${data.item.title}"`, 'success');
      return true;
    } catch {
      setAdminError('Unable to reach administration server.');
      return false;
    }
  };

  const reviewAdminContent = async (
    id: string,
    decision: 'Published' | 'Needs Revision',
    note?: string
  ): Promise<boolean> => {
    setAdminError(null);
    try {
      const res = await fetch(`/api/admin/review/${encodeURIComponent(id)}`, {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({ decision, note }),
      });
      if (!res.ok) {
        const err = await parseJsonSafe<{ error?: string }>(res);
        setAdminError(err?.error || 'Reviewer permission required.');
        showToast(err?.error || 'Reviewer permission required.', 'warning');
        return false;
      }
      const data = await parseJsonSafe<{ item: AdminContentItem; logs: AuditLogEntry[] }>(res);
      if (!data?.item) {
        setAdminError('Unexpected response while reviewing content.');
        return false;
      }
      setState((prev) => ({
        ...prev,
        adminContent: prev.adminContent.map((c) => (c.id === data.item.id ? data.item : c)),
        auditLogs: data.logs,
      }));
      showToast(`Content marked ${decision}.`, 'success');
      return true;
    } catch {
      setAdminError('Unable to reach administration server.');
      return false;
    }
  };

  const updateAdminUser = async (
    id: string,
    updates: { role?: UserRole; status?: 'Active' | 'Paused' }
  ): Promise<boolean> => {
    setAdminError(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: adminHeaders(),
        body: JSON.stringify(updates),
      });
      if (!res.ok) {
        const err = await parseJsonSafe<{ error?: string }>(res);
        setAdminError(err?.error || 'Administrator permission required.');
        showToast(err?.error || 'Administrator permission required.', 'warning');
        return false;
      }
      const data = await parseJsonSafe<{ user: AdminManagedUser; logs: AuditLogEntry[] }>(res);
      if (!data?.user) {
        setAdminError('Unexpected response while updating user.');
        return false;
      }
      setState((prev) => ({
        ...prev,
        adminUsers: prev.adminUsers.map((u) => (u.id === data.user.id ? data.user : u)),
        auditLogs: data.logs,
      }));
      showToast('User permissions updated.', 'success');
      return true;
    } catch {
      setAdminError('Unable to reach administration server.');
      return false;
    }
  };

  const hasAlbumQueue = Boolean(audioState.activeAlbumId);
  useMediaSession({
    active: audioState.isPlaying,
    isPlaying: audioState.isPlaying && !audioState.isPaused,
    title: audioState.title,
    artist: audioState.subtitle || 'Udo Sanctuary',
    album: audioState.activeAlbumId ? 'Udo Sleep & Sound Albums' : 'Udo Soundscapes',
    onPlay: () => {
      if (audioState.isPaused) toggleAudioPause();
    },
    onPause: () => {
      if (!audioState.isPaused) toggleAudioPause();
    },
    onStop: stopAudio,
    onPrevTrack: hasAlbumQueue ? prevAlbumTrack : undefined,
    onNextTrack: hasAlbumQueue ? nextAlbumTrack : undefined,
  });

  const value = useMemo<WellnessContextValue>(
    () => ({
      profile: state.profile,
      preferences: state.preferences,
      activeTab,
      view,
      canGoBack: history.length > 0,
      todayMood: state.todayMood,
      moodLog: state.moodLog,
      habits: state.habits,
      personalGoals: state.personalGoals,
      watchedVideoIds: state.watchedVideoIds,
      journalEntries: state.journalEntries,
      completedSessions: state.completedSessions,
      savedMixes: state.savedMixes,
      affirmations: state.affirmations || [],
      recentActivity: state.recentActivity || [],
      activeJourneyId: state.activeJourneyId || 'journey-peaceful-sleep',
      selectedJourneyDay: state.selectedJourneyDay || 1,
      breathingVisual: state.breathingVisual,
      continueSession: state.continueSession,
      selectedBreathingId,
      selectedYogaId,
      selectedMeditationId,
      selectedHabitId,
      selectedAlbumId,
      selectedWorldId,
      selectedGoalId,
      selectedVideoId,
      selectedChallengeId,
      activeChallenge: state.activeChallenge || null,
      completedChallenges: state.completedChallenges || [],
      customChallenges: state.customChallenges || [],
      challengeXp: state.challengeXp || 0,
      albumReturnView,
      mixerDraft,
      journalDraft,
      editingContentId,
      lastCompletedSummary,
      audioState,
      toasts,
      adminContent: state.adminContent,
      adminUsers: state.adminUsers,
      auditLogs: state.auditLogs,
      errorLogs,
      adminError,
      tourOpen,
      tourStepIndex,

      setActiveTab,
      navigate,
      goBack,
      startWalkthrough,
      setTourStepIndex,
      completeWalkthrough,
      skipWalkthrough,
      completeOnboarding,
      signOutToWelcome,
      updateProfile,
      updatePreferences,
      setTodayMood,
      setActiveJourneyId: (id) => setState((prev) => ({ ...prev, activeJourneyId: id })),
      setSelectedJourneyDay: (dayNumber) =>
        setState((prev) => ({ ...prev, selectedJourneyDay: dayNumber })),
      setBreathingVisual: (mode) => setState((prev) => ({ ...prev, breathingVisual: mode })),
      setSelectedBreathingId,
      setSelectedYogaId,
      setSelectedMeditationId,
      setSelectedHabitId,
      setSelectedAlbumId,
      setSelectedWorldId,
      setSelectedGoalId,
      setSelectedVideoId,
      setSelectedChallengeId,
      startChallenge,
      pauseActiveChallenge,
      resumeActiveChallenge,
      completeChallengeDayAction,
      createCustomChallenge,
      deleteCustomChallenge,
      setAlbumReturnView,
      setMixerDraft,
      setJournalDraft,
      setEditingContentId,
      toggleOfflineSaved,
      toggleFavorite,
      recordRecentActivity,
      recordCompletedSession,
      addHabitPlan,
      recordHabitCheckIn,
      recordCravingReflection,
      recordHabitSetback,
      addPersonalGoal,
      toggleGoalStep,
      addGoalStep,
      markGoalAccomplished,
      deletePersonalGoal,
      completeGuidedVideo,
      addJournalEntry,
      updateJournalEntry,
      deleteJournalEntry,
      exportLifeChronicleMarkdown,
      addAffirmation,
      deleteAffirmation,
      saveCustomMix,
      deleteSavedMix,
      startAudioMix,
      startAlbumTrack,
      nextAlbumTrack,
      prevAlbumTrack,
      updateActiveMixLayers,
      updateActiveFrequencies,
      toggleAudioPause,
      stopAudio,
      updateAudioVolume,
      setSleepTimerMinutes,
      setSpatial8DEnabled,
      setSpatial8DMode,
      setToneWarmth,
      setMelodyPresence,
      setMelodyMood,
      setMelodyPhasing,
      setSongTheme,
      setTimeSignature,
      setBpm,
      showToast,
      exportUserData,
      importUserData,
      resetAllData,
      fetchAdminOverview,
      fetchAdminErrorLogs,
      toggleAdminErrorResolved,
      clearAdminErrorLogs,
      saveAdminContent,
      reviewAdminContent,
      updateAdminUser,
    }),
    [
      state,
      activeTab,
      view,
      history.length,
      selectedBreathingId,
      selectedYogaId,
      selectedMeditationId,
      selectedHabitId,
      selectedAlbumId,
      selectedWorldId,
      selectedGoalId,
      selectedVideoId,
      selectedChallengeId,
      albumReturnView,
      mixerDraft,
      journalDraft,
      editingContentId,
      lastCompletedSummary,
      audioState,
      toasts,
      errorLogs,
      adminError,
      tourOpen,
      tourStepIndex,
    ]
  );

  return <WellnessContext.Provider value={value}>{children}</WellnessContext.Provider>;
};

export function useWellness(): WellnessContextValue {
  const ctx = useContext(WellnessContext);
  if (!ctx) throw new Error('useWellness must be used inside WellnessProvider');
  return ctx;
}

export {
  SOUND_TRACKS,
  BREATHING_PATTERNS,
  YOGA_PROGRAMMES,
  MEDITATION_SESSIONS,
  BINAURAL_PRESETS,
  PURE_TONE_PRESETS,
  AUDIO_ALBUMS,
  JOURNAL_NOTEBOOKS,
};
