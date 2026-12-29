export type PrimaryTab = 'home' | 'explore' | 'practice' | 'progress' | 'profile';

export type StudioView =
  | 'dashboard'
  | 'mood-checkin'
  | 'daily-recommendation'
  | 'affirmation-builder'
  | 'explore-hub'
  | 'practice-hub'
  | 'breathing-home'
  | 'breathing-library'
  | 'breathing-details'
  | 'breathing-setup'
  | 'breathing-active'
  | 'breathing-complete'
  | 'yoga-home'
  | 'yoga-styles'
  | 'yoga-details'
  | 'yoga-prep'
  | 'yoga-active'
  | 'yoga-complete'
  | 'meditation-home'
  | 'meditation-library'
  | 'meditation-details'
  | 'meditation-active'
  | 'sound-home'
  | 'sound-library'
  | 'sound-albums'
  | 'sound-album-details'
  | 'sound-binaural'
  | 'sound-mixer'
  | 'sound-player'
  | 'sleep-home'
  | 'sleep-library'
  | 'sleep-player'
  | 'habit-home'
  | 'habit-select'
  | 'habit-create'
  | 'habit-dashboard'
  | 'habit-craving'
  | 'habit-craving-reflection'
  | 'habit-setback'
  | 'habit-milestone'
  | 'journal-home'
  | 'journal-new'
  | 'journal-history'
  | 'goals-home'
  | 'goals-create'
  | 'goals-detail'
  | 'videos-library'
  | 'video-player'
  | 'progress-dashboard'
  | 'progress-history'
  | 'progress-achievements'
  | 'progress-missions'
  | 'profile-home'
  | 'profile-preferences'
  | 'profile-audio'
  | 'profile-notifications'
  | 'profile-accessibility'
  | 'profile-privacy'
  | 'profile-support'
  | 'profile-help'
  | 'profile-legal'
  | 'admin-dashboard'
  | 'admin-content'
  | 'admin-editor'
  | 'admin-review'
  | 'admin-users'
  | 'admin-logs'
  | 'admin-errors'
  | 'challenges-hub'
  | 'challenge-detail'
  | 'challenge-create'
  | 'challenge-suggest';

export type MoodId =
  | 'calm'
  | 'happy'
  | 'stressed'
  | 'tired'
  | 'anxious'
  | 'unmotivated'
  | 'craving';

export type ExperienceLevel = 'Beginner' | 'Intermediate' | 'Experienced';

export type BreathingVisualMode = 'sphere' | 'circle' | 'wave' | 'light' | 'static';

export type BreathingPhaseName = 'inhale' | 'hold' | 'exhale' | 'holdAfter';

export interface BreathingPattern {
  id: string;
  title: string;
  category: 'Calm' | 'Focus' | 'Sleep' | 'Energy' | 'Craving Relief';
  level: ExperienceLevel;
  defaultMinutes: number;
  purpose: string;
  limitations: string;
  suitability: string;
  instructions: string[];
  safetyNote: string;
  timings: {
    inhale: number;
    hold: number;
    exhale: number;
    holdAfter: number;
  };
}

export type YogaStyle = 'Hatha' | 'Restorative' | 'Chair Yoga' | 'Vinyasa' | 'Yin';

export interface YogaPose {
  id: string;
  name: string;
  sanskrit: string;
  durationSec: number;
  cue: string;
  modification: string;
  diagramType:
    | 'mountain'
    | 'forward-fold'
    | 'cat-cow'
    | 'seated-twist'
    | 'childs-pose'
    | 'warrior'
    | 'legs-up'
    | 'chair-stretch';
}

export interface YogaProgramme {
  id: string;
  title: string;
  style: YogaStyle;
  instructor: string;
  reviewedBy: string;
  level: ExperienceLevel;
  durationMinutes: number;
  description: string;
  equipment: string[];
  spaceRequired: string;
  safetyGuidance: string;
  tier: 'open';
  poses: YogaPose[];
}

export type MeditationCategory =
  | 'Mindfulness'
  | 'Body Scan'
  | 'Loving-Kindness'
  | 'Focus'
  | 'Relaxation'
  | 'Silent Meditation';

export interface MeditationSession {
  id: string;
  title: string;
  category: MeditationCategory;
  instructor: string;
  level: ExperienceLevel;
  durationMinutes: number;
  description: string;
  ambientSoundId: SoundSourceId;
  tier: 'open';
  transcript: string[];
}

export type SoundSourceId =
  | 'rain'
  | 'thunder'
  | 'frogs'
  | 'crickets'
  | 'owls'
  | 'wind'
  | 'water'
  | 'ocean'
  | 'forest'
  | 'fireplace'
  | 'bowls'
  | 'instrumental'
  | 'kalimba'
  | 'kora'
  | 'balafon'
  | 'flute'
  | 'oud'
  | 'udu'
  | 'night';

export type SoundLayerGroup =
  | 'Weather & Water'
  | 'Night Wildlife'
  | 'Melody & Heritage'
  | 'Acoustic & Rest';

export type MelodyMood = 'balanced' | 'ambient' | 'african';
export type MelodyPhasingMode = 'story-circle' | 'weave';
export type TimeSignature = '2/4' | '3/4' | '4/4';
export type SongThemeId = 'sahel-dawn' | 'tizita-reflection' | 'evening-kumbengo';

export interface SoundTrack {
  id: SoundSourceId;
  title: string;
  category: 'Nature' | 'Wildlife' | 'Ambient' | 'Frequency-Inspired' | 'Sleep';
  group: SoundLayerGroup;
  description: string;
  durationLabel: string;
  sleepFriendly?: boolean;
  tier: 'open';
}

export interface PureTonePreset {
  id: string;
  title: string;
  hz: number;
  subtitle: string;
  description: string;
  safetyInfo: string;
}

export interface BinauralPreset {
  id: string;
  title: string;
  band: 'Delta' | 'Theta' | 'Alpha' | 'Beta' | 'Gamma';
  baseHz: number;
  beatHz: number;
  purpose: string;
  headphoneGuidance: string;
  safetyInfo: string;
}

export interface SoundLayerConfig {
  id: SoundSourceId;
  volume: number;
}

export type AlbumKind = 'Sleep Album' | 'Nature Album' | 'Beat Tape' | 'Frequency Suite';

export interface AlbumTrack {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  layers: SoundLayerConfig[];
  pureToneId?: string | 'none';
  pureToneVolume?: number;
  binauralId?: string | 'none';
  binauralVolume?: number;
}

export interface AudioAlbum {
  id: string;
  title: string;
  subtitle: string;
  kind: AlbumKind;
  coverImage: string;
  description: string;
  featuredInSleep?: boolean;
  tracks: AlbumTrack[];
}

export interface SavedSoundMix {
  id: string;
  name: string;
  layers?: SoundLayerConfig[];
  pureToneId?: string | 'none';
  pureToneVolume?: number;
  // Legacy two-layer fields kept optional for backward compatibility
  primaryId?: SoundSourceId;
  primaryVolume?: number;
  secondaryId?: SoundSourceId | 'none';
  secondaryVolume?: number;
  binauralId: string | 'none';
  binauralVolume: number;
  timerMinutes: number;
}

export type HabitCategory =
  | 'Smoking'
  | 'Alcohol reduction'
  | 'Unhealthy routines'
  | 'Other personal habits';

export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'CAD'
  | 'AUD'
  | 'JPY'
  | 'INR'
  | 'ZAR'
  | 'NGN';

export type VoiceNarratorId =
  | 'af_heart'
  | 'af_bella'
  | 'af_nicole'
  | 'bf_emma'
  | 'am_michael'
  | 'bm_george';

export type VoiceEngineStatus = 'idle' | 'loading' | 'ready' | 'fallback' | 'error';

export interface VoiceStatusSnapshot {
  status: VoiceEngineStatus;
  progress: number;
  backend: 'webgpu' | 'wasm' | 'chimes';
  activeVoice: VoiceNarratorId;
  detail: string;
}

export type MilestoneDomain =
  | 'Breathing & Yoga'
  | 'Stillness & Sleep'
  | 'Reflection & Habits';

export type MilestoneTierLevel = 'Seed' | 'Bronze' | 'Silver' | 'Gold';

export interface EvaluatedMilestone {
  id: string;
  title: string;
  domain: MilestoneDomain;
  description: string;
  current: number;
  unit: string;
  thresholds: [number, number, number]; // Bronze, Silver, Gold
  tier: MilestoneTierLevel;
  nextTarget: number | null;
  progressPct: number;
}

export interface SanctuaryStageInfo {
  stageIndex: number; // 1..5
  stageName: string;
  subtitle: string;
  mindfulPoints: number;
  nextStagePoints: number | null;
  progressPct: number;
}

export interface MindfulRhythmSummary {
  totalMindfulDays: number;
  activeDaysThisWeek: number;
  currentRhythmDays: number;
  bestRhythmDays: number;
  gracePassesRemaining: number;
  gracePassesUsedRecently: number;
  practicedToday: boolean;
}

export interface HabitPlan {
  id: string;
  category: HabitCategory;
  title: string;
  goalMode: 'quit' | 'reduce' | 'observe';
  goal: string;
  startDate: string; // YYYY-MM-DD
  motivation: string;
  approach: 'Gradual tapering' | 'Mindful replacement' | 'Fresh start';
  copingStrategy: string;
  smokingBaseline?: {
    cigarettesPerDay: number;
    costPerPack: number;
    cigarettesPerPack: number;
    currency: CurrencyCode;
  };
  checkInDates: string[]; // YYYY-MM-DD
  setbacks: {
    id: string;
    date: string;
    trigger: string;
    reflection: string;
    nextStep: string;
  }[];
  cravingReflections: {
    id: string;
    date: string;
    trigger: string;
    feeling: string;
    whatHelped: string;
  }[];
}

export type JournalNotebookId =
  | 'freeform'
  | 'gratitude'
  | 'sleep'
  | 'craving'
  | 'stoic'
  | 'life-chapters';

export type JournalMomentType = 'note' | 'breakthrough' | 'gratitude' | 'lesson';

export interface JournalNotebookMeta {
  id: JournalNotebookId;
  title: string;
  subtitle: string;
  prompts: string[];
}

export interface JournalEntry {
  id: string;
  createdAt: string;
  updatedAt?: string;
  notebook?: JournalNotebookId;
  promptUsed?: string;
  mood: MoodId;
  title: string;
  body: string;
  tags: string[];
  linkedGoalId?: string;
  momentType?: JournalMomentType;
  voiceMemoId?: string;
  voiceMemoDurationSec?: number;
  meta?: {
    sleepHours?: number;
    sleepQuality?: number;
    urgeIntensity?: number;
  };
}

export interface CompletedSession {
  id: string;
  clientSyncId?: string;
  studio: 'Breathing' | 'Yoga' | 'Meditation' | 'Sound' | 'Sleep';
  title: string;
  durationMinutes: number;
  completedAt: string;
  reflection?: string;
}

export interface RecentActivityItem {
  id: string;
  kind: 'Album' | 'Meditation' | 'Breathing' | 'Yoga' | 'Sound';
  title: string;
  subtitle: string;
  targetView: StudioView;
  targetId: string;
  playedAt: string;
}

export interface WeeklyJourneyDayPlan {
  dayNumber: number;
  title: string;
  subtitle: string;
  durationMinutes: number;
  studio: 'Meditation' | 'Breathing' | 'Yoga' | 'Sleep' | 'Sound';
  targetView: StudioView;
  targetId: string;
  trackIndex?: number;
}

export interface WeeklyJourney {
  id: string;
  title: string;
  tagline: string;
  description: string;
  coverImage: string;
  tone: 'emerald' | 'twilight' | 'cedar' | 'lotus' | 'sage';
  days: WeeklyJourneyDayPlan[];
}

export type ElementTheme = 'earth' | 'water' | 'air' | 'fire';

export type ZodiacSign =
  | 'Aries'
  | 'Taurus'
  | 'Gemini'
  | 'Cancer'
  | 'Leo'
  | 'Virgo'
  | 'Libra'
  | 'Scorpio'
  | 'Sagittarius'
  | 'Capricorn'
  | 'Aquarius'
  | 'Pisces';

export type SpatialAudioMode = 'stage-3d' | 'swirl-360' | 'warm-drift' | 'awareness-orbit';

export type ReminderTone = 'gentle' | 'warm' | 'playful';

export interface ReminderAlarmSlot {
  id: string;
  label: string;
  time: string;
  enabled: boolean;
  kind: 'daily' | 'session' | 'habit' | 'sleep';
}

export type ChallengeCategory = 'Starter' | 'Sleep' | 'Calm' | 'Focus' | 'Habits' | 'Custom';

export type ChallengeStepStudio =
  | 'Breathing'
  | 'Yoga'
  | 'Meditation'
  | 'Sound'
  | 'Sleep'
  | 'Journal'
  | 'Habit'
  | 'Affirmation'
  | 'Goals'
  | 'Mood';

export interface ChallengeDayStep {
  dayNumber: number;
  title: string;
  subtitle: string;
  durationMinutes: number;
  studio: ChallengeStepStudio;
  targetView: StudioView;
  targetId?: string;
  tip?: string;
}

export interface GuidedChallenge {
  id: string;
  title: string;
  tagline: string;
  description: string;
  category: ChallengeCategory;
  durationDays: number;
  difficulty: 'Gentle' | 'Balanced' | 'Deep';
  badgeName: string;
  xpPerDay: number;
  completionBonusXp: number;
  featured?: boolean;
  isCustom?: boolean;
  createdAt?: string;
  days: ChallengeDayStep[];
}

export interface ActiveChallengeState {
  challengeId: string;
  startedAtIso: string;
  completedDays: number[];
  lastCompletedDateIso: string | null;
  isPaused?: boolean;
}

export interface CompletedChallengeRecord {
  challengeId: string;
  title: string;
  badgeName: string;
  durationDays: number;
  completedAtIso: string;
  totalXpEarned: number;
}

export interface ChallengeSuggestion {
  id: string;
  title: string;
  durationDays: number;
  category: ChallengeCategory;
  why: string;
  sampleDay: string;
  submittedBy: string;
  status: 'Pending' | 'Reviewed' | 'Planned' | 'Dismissed';
  createdAt: string;
}

export interface UserPreferences {
  interests: string[];
  experienceLevel: ExperienceLevel;
  preferredMinutes: number;
  goals: string[];
  currency: CurrencyCode;
  offlineSavedIds: string[];
  favoriteIds: string[];
  offlineModeSimulated: boolean;
  notifications: {
    dailyReminders: boolean;
    scheduledSessions: boolean;
    habitReminders: boolean;
    reminderTime: string;
    discreetLockScreen: boolean;
    permissionStatus?: 'granted' | 'denied' | 'default' | 'unsupported';
    lastScheduledAt?: string;
    tone?: ReminderTone;
    streakRescueEnabled?: boolean;
    streakRescueTime?: string;
    quietHoursEnabled?: boolean;
    quietHoursStart?: string;
    quietHoursEnd?: string;
    customAlarms?: ReminderAlarmSlot[];
    pushSubscribed?: boolean;
    lastNudgeDismissedDate?: string;
    lastInAppNudgeShownAt?: string;
  };
  audio: {
    defaultVolume: number;
    voiceGuidance: boolean;
    neuralVoiceEnabled: boolean;
    voiceId: VoiceNarratorId;
    backgroundPlayback: boolean;
    haptics: boolean;
    monoCompatibleBinaural: boolean;
    spatial8DEnabled: boolean;
    spatial8DMode: SpatialAudioMode;
    toneWarmth?: number;
    melodyPresence?: number;
    melodyMood?: MelodyMood;
    melodyPhasing?: MelodyPhasingMode;
    songThemeId?: SongThemeId;
    timeSignature?: TimeSignature;
    bpm?: number;
  };
  accessibility: {
    reducedMotion: boolean;
    textSize: 'standard' | 'large' | 'xl';
    highContrast: boolean;
    audioTranscripts: boolean;
  };
  privacy: {
    analyticsOptIn: boolean;
    localLockEnabled: boolean;
  };
  theme: 'light' | 'dark';
  elementTheme: ElementTheme;
  autoSyncBirthElement: boolean;
  supportPlan: 'none' | 'one-time' | 'monthly' | 'yearly';
  supportAmount?: number;
  supportUrl?: string;
  supportAcknowledgedAt?: string;
  tourCompleted?: boolean;
  tourCompletedAt?: string;
  tourDismissed?: boolean;
}

export interface SanctuaryBackupEnvelope {
  schemaVersion?: number;
  exportedAt: string;
  profile: UserProfile;
  preferences: UserPreferences;
  habits: HabitPlan[];
  personalGoals?: PersonalGoal[];
  watchedVideoIds?: string[];
  journalEntries: JournalEntry[];
  completedSessions: CompletedSession[];
  savedMixes: SavedSoundMix[];
  affirmations?: SavedAffirmation[];
}

export type UserRole =
  | 'Guest'
  | 'Member'
  | 'Supporter'
  | 'Creator'
  | 'Instructor'
  | 'Reviewer'
  | 'Admin'
  | 'SuperAdmin';

export interface UserProfile {
  name: string;
  email: string;
  birthDate?: string; // YYYY-MM-DD
  ageConfirmed: boolean;
  onboarded: boolean;
  role: UserRole;
  joinedAt: string;
}

export interface AdminContentVersion {
  version: string;
  date: string;
  editor: string;
  note: string;
}

export interface AdminContentItem {
  id: string;
  studio: 'Breathing' | 'Yoga' | 'Meditation' | 'Sound';
  title: string;
  category: string;
  difficulty: ExperienceLevel;
  durationMinutes: number;
  language: string;
  mediaRef: string;
  status: 'Published' | 'In Review' | 'Draft' | 'Needs Revision';
  author: string;
  reviewer: string;
  updatedAt: string;
  version: string;
  summary: string;
  history: AdminContentVersion[];
}

export interface AdminManagedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'Active' | 'Paused';
  joinedAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  category: 'Content' | 'Security' | 'User' | 'System';
  event: string;
  severity: 'Info' | 'Notice' | 'Warning';
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'calm' | 'success' | 'warning';
}

export type AffirmationMode = 'today-am' | 'leave-behind';

export interface SavedAffirmation {
  id: string;
  mode: AffirmationMode;
  words: string[];
  sentence: string;
  createdAt: string;
}

export interface WeeklyActivityDay {
  dateIso: string;
  dayLabel: string;
  minutes: number;
  sessionsCount: number;
  isToday: boolean;
}

export interface WeeklyActivitySummary {
  days: WeeklyActivityDay[];
  totalMinutes: number;
  dailyAverageMinutes: number;
  maxMinutes: number;
}

export type MissionBadgeId = 'house' | 'tree' | 'lamp' | 'moon' | 'flower' | 'hearth';

export interface SanctuaryMission {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetView: StudioView;
  targetTab: PrimaryTab;
  completed: boolean;
  progressLabel: string;
  badgeId: MissionBadgeId;
}

export type GoalCategory =
  | 'Mind & Calm'
  | 'Body & Health'
  | 'Sleep & Rest'
  | 'Growth & Craft'
  | 'Life & Connection';

export interface GoalStep {
  id: string;
  title: string;
  completed: boolean;
}

export interface PersonalGoal {
  id: string;
  title: string;
  category: GoalCategory;
  why: string;
  targetDate?: string; // YYYY-MM-DD
  createdAt: string;
  accomplishedAt?: string;
  status: 'active' | 'accomplished';
  steps: GoalStep[];
}

export type GuidedVideoScene =
  | 'dawn-breath'
  | 'desk-mobility'
  | 'spatial-focus'
  | 'urge-wave'
  | 'twilight-scan'
  | 'life-purpose';

export interface VideoCaptionCue {
  atSeconds: number;
  text: string;
}

export interface GuidedVideoLesson {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  instructor: string;
  category: 'Breath & Calm' | 'Movement' | '8D Focus' | 'Resilience' | 'Sleep' | 'Life Goals';
  durationMinutes: number;
  durationSeconds: number;
  minPointsToUnlock: number;
  unlockHint: string;
  scene: GuidedVideoScene;
  soundLayers: SoundLayerConfig[];
  cues: VideoCaptionCue[];
}

export interface UnlockableFeatureSpec {
  id: 'life-export' | 'dawn-gold-canvas' | 'goal-mastery-seal';
  title: string;
  description: string;
  minPointsToUnlock: number;
  rewardActionLabel: string;
}


