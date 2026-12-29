import React, { useEffect, useRef, useState } from 'react';
import {
  AUDIO_ALBUMS,
  BREATHING_PATTERNS,
  MEDITATION_SESSIONS,
  SOUND_TRACKS,
  WEEKLY_JOURNEYS,
  YOGA_PROGRAMMES,
} from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import { LEGAL_TABS, LegalSectionId, UDO_LEGAL_META } from '../../data/legalDocuments';
import { WellnessLegalView } from './WellnessLegalView';
import { HelpGuideView } from './HelpGuideView';
import {
  CurrencyCode,
  ElementTheme,
  ExperienceLevel,
  StudioView,
  UserRole,
  VoiceStatusSnapshot,
} from '../../types/wellness';
import { audioEngine } from '../../utils/audioEngine';
import { mobileBridge } from '../../utils/mobileBridge';
import {
  buildSmartReminderCopy,
  computeStreakNudgeContext,
  normalizeReminderSettings,
  summarizeReminderSchedule,
} from '../../utils/reminderEngine';
import { ReminderAlarmSlot, ReminderTone } from '../../types/wellness';
import {
  calculateZodiacAndElement,
  countMindfulDays,
  CURRENCY_OPTIONS,
  DEFAULT_OPEN_SOURCE_DONATION_URL,
  ELEMENTAL_THEME_META,
  evaluateSanctuaryStage,
  SPATIAL_AUDIO_MODES,
  validateDonationUrl,
  VOICE_NARRATOR_CATALOG,
} from '../../utils/wellnessLogic';
import { MoodAuraMedallion } from '../ui/EditorialPrimitives';
import { CollapsibleSection } from '../ui/BalancePrimitives';
import { RevealGlide } from '../ui/MotionPrimitives';
import { PWAInstallButton } from '../ui/PWAInstallBanner';
import {
  CalmButton,
  ConfirmDialog,
  InputField,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  SliderControl,
  SurfaceCard,
  ToggleSwitch,
} from '../ui/Primitives';
import {
  ZenAccessibilityIcon,
  ZenArrowRightIcon,
  ZenBellIcon,
  ZenBookIcon,
  ZenBookmarkIcon,
  ZenBowlIcon,
  ZenCheckIcon,
  ZenChevronRightIcon,
  ZenCommunityIcon,
  ZenDawnStarIcon,
  ZenDownloadIcon,
  ZenHeadphonesIcon,
  ZenHeartIcon,
  ZenJournalIcon,
  ZenLogOutIcon,
  ZenLotusIcon,
  ZenPlayIcon,
  ZenRotateBackIcon,
  ZenSaveIcon,
  ZenScrollIcon,
  ZenShareIcon,
  ZenShieldCheckIcon,
  ZenShieldIcon,
  ZenSlidersIcon,
  ZenTrashIcon,
  ZenVesselIcon,
  ZenVolumeOnIcon,
} from '../ui/ZenIcons';

type LibraryShelfTab = 'recents' | 'favorites' | 'offline';
const ELEMENT_LIST: ElementTheme[] = ['earth', 'water', 'air', 'fire'];

export const ProfileSettings: React.FC = () => {
  const {
    view,
    navigate,
    profile,
    preferences,
    recentActivity,
    completedSessions,
    journalEntries,
    personalGoals,
    moodLog,
    savedMixes,
    habits,
    updateProfile,
    updatePreferences,
    updateAudioVolume,
    setSpatial8DEnabled,
    setSpatial8DMode,
    toggleFavorite,
    startAudioMix,
    exportUserData,
    exportLifeChronicleMarkdown,
    importUserData,
    resetAllData,
    signOutToWelcome,
    startWalkthrough,
    showToast,
  } = useWellness();

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [shelfTab, setShelfTab] = useState<LibraryShelfTab>('recents');
  const [voiceSnapshot, setVoiceSnapshot] = useState<VoiceStatusSnapshot>(() =>
    audioEngine.getVoiceStatus()
  );
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState<
    'granted' | 'denied' | 'default' | 'unsupported'
  >('default');
  const [notifTestResult, setNotifTestResult] = useState<string | null>(null);
  const [donationUrlDraft, setDonationUrlDraft] = useState<string>(
    preferences.supportUrl || DEFAULT_OPEN_SOURCE_DONATION_URL
  );
  const [donationUrlError, setDonationUrlError] = useState<string | null>(null);
  const [restoreStatus, setRestoreStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [legalSection, setLegalSection] = useState<LegalSectionId>('wellness');
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return audioEngine.subscribeVoiceStatus(setVoiceSnapshot);
  }, []);

  useEffect(() => {
    setDonationUrlDraft(preferences.supportUrl || DEFAULT_OPEN_SOURCE_DONATION_URL);
  }, [preferences.supportUrl]);

  const [pushActive, setPushActive] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [newAlarmLabel, setNewAlarmLabel] = useState('');
  const [newAlarmTime, setNewAlarmTime] = useState('12:30');
  const [newAlarmKind, setNewAlarmKind] = useState<ReminderAlarmSlot['kind']>('session');

  useEffect(() => {
    if (view === 'profile-notifications') {
      void mobileBridge.getNotificationPermissionStatus().then(setNotifPermission);
      void mobileBridge.getWebPushSubscription().then((sub) => {
        setPushActive(Boolean(sub));
      });
    }
  }, [view]);

  const handleRestoreFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = importUserData(text);
      setRestoreStatus(result);
    } catch {
      const fallbackErr = { ok: false, message: 'Could not read the selected backup file.' };
      setRestoreStatus(fallbackErr);
      showToast(fallbackErr.message, 'warning');
    }
  };

  const elementMeta = ELEMENTAL_THEME_META[preferences.elementTheme || 'earth'];
  const activeSupportUrl = preferences.supportUrl || DEFAULT_OPEN_SOURCE_DONATION_URL;

  const zodiacFromDob = profile.birthDate ? calculateZodiacAndElement(profile.birthDate) : null;

  useMobileThumbBar(
    view === 'profile-preferences'
      ? {
          back: { label: 'Back', onClick: () => navigate('profile-home', { tab: 'profile' }) },
          primary: {
            label: 'Save Preferences',
            icon: <ZenCheckIcon className="w-4 h-4" />,
            onClick: () => showToast('Preferences saved.', 'success'),
          },
        }
      : view === 'profile-help'
        ? {
            back: { label: 'Back', onClick: () => navigate('profile-home', { tab: 'profile' }) },
            primary: {
              label: 'Replay Tour',
              icon: <ZenPlayIcon filled className="w-4 h-4" />,
              onClick: () => startWalkthrough(true),
            },
          }
      : view === 'profile-legal'
        ? (() => {
            const tabOrder: LegalSectionId[] = ['wellness', 'terms', 'privacy', 'copyright'];
            const idx = tabOrder.indexOf(legalSection);
            const nextSection = idx >= 0 && idx < tabOrder.length - 1 ? tabOrder[idx + 1] : null;
            const nextTabMeta = nextSection ? LEGAL_TABS.find((t) => t.id === nextSection) : null;
            return {
              back: { label: 'Back', onClick: () => navigate('profile-home', { tab: 'profile' }) },
              primary: nextTabMeta
                ? {
                    label: `Next: ${nextTabMeta.shortLabel}`,
                    icon: <ZenArrowRightIcon className="w-4 h-4" />,
                    onClick: () => {
                      setLegalSection(nextTabMeta.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    },
                  }
                : {
                    label: 'Done',
                    icon: <ZenCheckIcon className="w-4 h-4" />,
                    onClick: () => navigate('profile-home', { tab: 'profile' }),
                  },
            };
          })()
      : view === 'profile-audio' ||
          view === 'profile-notifications' ||
          view === 'profile-accessibility' ||
          view === 'profile-privacy' ||
          view === 'profile-support'
        ? {
            back: { label: 'Back', onClick: () => navigate('profile-home', { tab: 'profile' }) },
          }
        : null
  );

  // Screen 51 — Personal Preferences
  if (view === 'profile-preferences') {
    return (
      <div className="max-w-2xl space-y-6">
        <SectionHeading
          title="Personal Preferences"
          subtitle="Adjust your display name, birth element theme, light or dark mode, currency, and offline sanctuary."
          onBack={() => navigate('profile-home', { tab: 'profile' })}
        />

        <SurfaceCard className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InputField
              label="Preferred display name"
              value={profile.name}
              onChange={(e) => updateProfile({ name: e.target.value })}
            />
            <InputField
              label="Date of birth"
              type="date"
              value={profile.birthDate || ''}
              onChange={(e) => {
                const dob = e.target.value;
                updateProfile({ birthDate: dob || undefined });
                const info = calculateZodiacAndElement(dob);
                if (info && preferences.autoSyncBirthElement) {
                  updatePreferences((p) => ({ ...p, elementTheme: info.element }));
                }
              }}
            />
          </div>

          {zodiacFromDob && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--pc-mist)]/70 border border-[var(--pc-border)] text-xs">
              <span className="text-[var(--pc-charcoal)]">
                Birth profile: <strong>{zodiacFromDob.sign}</strong> · {zodiacFromDob.elementName} (
                {zodiacFromDob.sanctuaryTitle})
              </span>
              <button
                type="button"
                onClick={() => {
                  updatePreferences((p) => ({
                    ...p,
                    elementTheme: zodiacFromDob.element,
                    autoSyncBirthElement: true,
                  }));
                  showToast(`Matched ${zodiacFromDob.elementName} sanctuary palette.`, 'success');
                }}
                className="inline-flex items-center min-h-[44px] px-2 -mr-2 font-medium text-[var(--pc-accent)] hover:underline cursor-pointer"
              >
                Match element to birth sign
              </button>
            </div>
          )}

          {/* 4-Element Sanctuary Theme Selector */}
          <div className="space-y-2.5">
            <div className="text-sm font-medium text-[var(--pc-charcoal)]">
              Elemental Sanctuary Palette
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ELEMENT_LIST.map((el) => {
                const meta = ELEMENTAL_THEME_META[el];
                const active = preferences.elementTheme === el;
                return (
                  <button
                    key={el}
                    type="button"
                    aria-pressed={active}
                    data-testid={`pref-element-${el}`}
                    onClick={() => {
                      updatePreferences((p) => ({
                        ...p,
                        elementTheme: el,
                        autoSyncBirthElement: zodiacFromDob?.element === el,
                      }));
                      showToast(`${meta.name} (${meta.sanctuaryTitle}) applied.`, 'calm');
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--pc-action)] bg-[var(--pc-active-card)]'
                        : 'border-[var(--pc-border)] hover:bg-[var(--pc-hover)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex items-center -space-x-1.5 shrink-0" aria-hidden="true">
                          <span
                            className="w-5 h-5 rounded-full border border-white/30"
                            style={{ backgroundColor: meta.darkSwatch }}
                          />
                          <span
                            className="w-5 h-5 rounded-full border border-black/10"
                            style={{ backgroundColor: meta.darkAccent }}
                          />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-[var(--pc-charcoal)]">
                            {meta.name} · {meta.sanctuaryTitle}
                          </div>
                          <div className="text-[11px] text-[var(--pc-muted)]">{meta.signs}</div>
                        </div>
                      </div>
                      {active && <ZenCheckIcon className="w-5 h-5 text-[var(--pc-action)]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="pref-level"
                className="block text-sm font-medium text-[var(--pc-charcoal)] mb-1.5"
              >
                Experience level
              </label>
              <select
                id="pref-level"
                value={preferences.experienceLevel}
                onChange={(e) =>
                  updatePreferences((p) => ({
                    ...p,
                    experienceLevel: e.target.value as ExperienceLevel,
                  }))
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Experienced">Experienced</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pref-currency"
                className="block text-sm font-medium text-[var(--pc-charcoal)] mb-1.5"
              >
                Preferred currency
              </label>
              <select
                id="pref-currency"
                value={preferences.currency}
                onChange={(e) =>
                  updatePreferences((p) => ({ ...p, currency: e.target.value as CurrencyCode }))
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.symbol} · {c.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="divide-y divide-[var(--pc-border)]">
            <ToggleSwitch
              label="Dark Sanctuary Appearance"
              description={`Switch ${elementMeta.name} (${elementMeta.sanctuaryTitle}) between calming evening dark and sunlit paper light`}
              checked={preferences.theme === 'dark'}
              onChange={(checked) =>
                updatePreferences((p) => ({ ...p, theme: checked ? 'dark' : 'light' }))
              }
            />
            <ToggleSwitch
              label="Offline Sanctuary Mode"
              description="Work from locally saved breathing, yoga, meditation, and journal records"
              checked={preferences.offlineModeSimulated}
              onChange={(checked) =>
                updatePreferences((p) => ({ ...p, offlineModeSimulated: checked }))
              }
            />
          </div>

          <PrimaryButton onClick={() => showToast('Preferences saved.', 'success')}>
            Save Preferences
          </PrimaryButton>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 52 — Audio & In-App Neural Voice Settings
  if (view === 'profile-audio') {
    return (
      <div className="max-w-2xl space-y-6">
        <SectionHeading
          title="Audio & Voice Studio"
          subtitle="Choose a natural on-device neural narrator, adjust volume, and control breathing chimes."
          onBack={() => navigate('profile-home', { tab: 'profile' })}
        />

        <SurfaceCard className="space-y-5">
          <SliderControl
            label="Default Master Volume"
            value={preferences.audio.defaultVolume}
            onChange={updateAudioVolume}
          />
          <div className="divide-y divide-[var(--pc-border)]">
            <ToggleSwitch
              label="Natural neural voice narration (Kokoro-82M)"
              description="Runs privately in your browser without robotic system voices"
              checked={preferences.audio.neuralVoiceEnabled}
              onChange={(checked) =>
                updatePreferences((p) => ({
                  ...p,
                  audio: { ...p.audio, neuralVoiceEnabled: checked },
                }))
              }
            />
            <ToggleSwitch
              label="Breathing & yoga cue chimes"
              description="Gentle harmonic cues when transitioning between phases and postures"
              checked={preferences.audio.voiceGuidance}
              onChange={(checked) =>
                updatePreferences((p) => ({ ...p, audio: { ...p.audio, voiceGuidance: checked } }))
              }
            />
            <ToggleSwitch
              label="Background playback"
              description="Keep soundscapes playing while navigating between studios"
              checked={preferences.audio.backgroundPlayback}
              onChange={(checked) =>
                updatePreferences((p) => ({
                  ...p,
                  audio: { ...p.audio, backgroundPlayback: checked },
                }))
              }
            />
            <ToggleSwitch
              label="Gentle haptic cues"
              description="Subtle tactile pulse on supported mobile devices during breathing"
              checked={preferences.audio.haptics}
              onChange={(checked) =>
                updatePreferences((p) => ({ ...p, audio: { ...p.audio, haptics: checked } }))
              }
            />
          </div>
        </SurfaceCard>

        {/* 8D Spatial Audio & Headphone Immersion */}
        <SurfaceCard className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[var(--pc-mist)] text-[var(--pc-action)] flex items-center justify-center shrink-0">
              <ZenHeadphonesIcon className="w-6 h-6" animated={preferences.audio.spatial8DEnabled} />
            </div>
            <div>
              <h3 className="font-display text-xl font-medium text-[var(--pc-charcoal)]">
                8D Spatial Audio Immersion
              </h3>
              <p className="text-xs text-[var(--pc-muted)] mt-0.5">
                3D HRTF binaural positioning and natural room acoustics across all Udo studios. Best
                experienced with earphones or headsets.
              </p>
            </div>
          </div>

          <ToggleSwitch
            label="Enable 8D Spatial Audio"
            description="Turn off anytime to return to classic centered stereo for device speakers"
            checked={preferences.audio.spatial8DEnabled}
            onChange={(checked) => {
              audioEngine.unlockAudio();
              setSpatial8DEnabled(checked);
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {SPATIAL_AUDIO_MODES.map((m) => {
              const selected = preferences.audio.spatial8DEnabled && preferences.audio.spatial8DMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={selected}
                  data-testid={`pref-spatial-${m.id}`}
                  onClick={() => {
                    audioEngine.unlockAudio();
                    setSpatial8DMode(m.id);
                    showToast(`8D mode set to ${m.label}.`, 'calm');
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[var(--pc-action)] bg-[var(--pc-active-card)]'
                      : 'border-[var(--pc-border)] hover:bg-[var(--pc-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--pc-charcoal)]">{m.label}</span>
                    {selected && <ZenCheckIcon className="w-4 h-4 text-[var(--pc-action)] shrink-0" />}
                  </div>
                  <p className="text-[11px] text-[var(--pc-muted)] mt-1 leading-relaxed">{m.description}</p>
                </button>
              );
            })}
          </div>
        </SurfaceCard>

        {/* Specialized In-App Neural Voice Engine */}
        <SurfaceCard className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-medium text-[var(--pc-charcoal)]">
                Calm Neural Narrators
              </h3>
              <p className="text-xs text-[var(--pc-muted)] mt-0.5">{voiceSnapshot.detail}</p>
            </div>
            <SecondaryButton
              onClick={() => {
                audioEngine.unlockAudio();
                audioEngine.warmNeuralVoice();
                showToast('Preparing on-device neural voice model.', 'calm');
              }}
            >
              <ZenDawnStarIcon className="w-5 h-5" />
              {voiceSnapshot.status === 'ready'
                ? 'Voice Model Ready'
                : voiceSnapshot.status === 'loading'
                ? `Loading ${Math.round(voiceSnapshot.progress)}%`
                : 'Prepare Offline Voice Model'}
            </SecondaryButton>
          </div>

          {voiceSnapshot.status === 'loading' && (
            <div className="w-full h-1.5 rounded-full bg-[var(--pc-mist)] overflow-hidden">
              <div
                className="h-full bg-[var(--pc-action)] transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(8, voiceSnapshot.progress))}%` }}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {VOICE_NARRATOR_CATALOG.map((narrator) => {
              const active = preferences.audio.voiceId === narrator.id;
              const isPreviewing = previewingVoiceId === narrator.id;
              return (
                <div
                  key={narrator.id}
                  className={`p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                    active
                      ? 'border-[var(--pc-action)] bg-[var(--pc-active-card)]'
                      : 'border-[var(--pc-border)] bg-[var(--pc-surface)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      updatePreferences((p) => ({
                        ...p,
                        audio: { ...p.audio, voiceId: narrator.id },
                      }));
                      showToast(`Selected ${narrator.name}.`, 'success');
                    }}
                    className="text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--pc-charcoal)]">
                        {narrator.name}
                      </span>
                      {active && <ZenCheckIcon className="w-5 h-5 text-[var(--pc-action)]" />}
                    </div>
                    <div className="text-xs text-[var(--pc-muted)] mt-0.5">
                      {narrator.tone} · {narrator.accent}
                    </div>
                  </button>

                  <CalmButton
                    onClick={async () => {
                      audioEngine.unlockAudio();
                      updatePreferences((p) => ({
                        ...p,
                        audio: { ...p.audio, voiceId: narrator.id },
                      }));
                      setPreviewingVoiceId(narrator.id);
                      await audioEngine.previewVoice(
                        narrator.id,
                        narrator.sampleLine,
                        preferences.audio.defaultVolume
                      );
                      setPreviewingVoiceId(null);
                    }}
                  >
                    <ZenVolumeOnIcon className="w-4 h-4" />
                    {isPreviewing ? 'Speaking sample...' : 'Listen to Calm Sample'}
                  </CalmButton>
                </div>
              );
            })}
          </div>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 53 — Hybrid Reminder & Streak Nudge Settings
  if (view === 'profile-notifications') {
    const norm = normalizeReminderSettings(preferences.notifications);
    const nudgeCtx = computeStreakNudgeContext(
      completedSessions,
      journalEntries,
      moodLog,
      new Date(),
      norm.streakRescueTime
    );
    const lastActiveIso = nudgeCtx.practicedToday
      ? nudgeCtx.localDateIso
      : nudgeCtx.daysSinceLastActivity !== null
      ? new Date(Date.now() - nudgeCtx.daysSinceLastActivity * 86_400_000).toISOString().slice(0, 10)
      : null;

    const previewCopy = buildSmartReminderCopy({
      kind: norm.streakRescueEnabled ? 'streak' : 'daily',
      tone: norm.tone,
      discreetLockScreen: norm.discreetLockScreen,
      streakDays: Math.max(nudgeCtx.currentStreak, 3),
      tier: norm.streakRescueEnabled ? 'streak-at-risk' : 'preferred',
    });

    const pushSupported = mobileBridge.isWebPushSupported();
    const isNative = mobileBridge.isNativeApp();

    const permissionLabel = isNative
      ? notifPermission === 'granted'
        ? 'Native device alarms active'
        : 'Enable device notifications'
      : pushActive
      ? 'Background Push + Local + In-App active'
      : notifPermission === 'granted'
      ? 'Local alerts + In-App nudges active'
      : notifPermission === 'denied'
      ? 'Browser alerts blocked — In-App nudges active'
      : 'In-App nudges ready (enable push for lock-screen)';

    const updateNotif = (patch: Partial<typeof preferences.notifications>) => {
      updatePreferences((p) => ({
        ...p,
        notifications: {
          ...p.notifications,
          ...patch,
          lastScheduledAt: new Date().toISOString(),
        },
      }));
    };

    const handleTogglePush = async () => {
      setPushBusy(true);
      try {
        if (pushActive) {
          const res = await mobileBridge.unsubscribeWebPush();
          setPushActive(false);
          updateNotif({ pushSubscribed: false });
          showToast(res.message, 'calm');
        } else {
          const res = await mobileBridge.subscribeWebPush(preferences.notifications, {
            currentStreak: nudgeCtx.currentStreak,
            lastActivityDateIso: lastActiveIso,
          });
          setPushActive(res.ok);
          const latestPerm = await mobileBridge.getNotificationPermissionStatus();
          setNotifPermission(latestPerm);
          updateNotif({ pushSubscribed: res.ok, permissionStatus: latestPerm });
          showToast(res.message, res.ok ? 'success' : 'calm');
        }
      } finally {
        setPushBusy(false);
      }
    };

    const updateAlarm = (id: string, patch: Partial<ReminderAlarmSlot>) => {
      const nextAlarms = norm.customAlarms.map((a) => (a.id === id ? { ...a, ...patch } : a));
      const morning = nextAlarms.find((a) => a.id === 'morning-breath') || nextAlarms[0];
      updateNotif({
        customAlarms: nextAlarms,
        dailyReminders: nextAlarms.some((a) => a.enabled),
        reminderTime: morning ? morning.time : norm.reminderTime,
      });
    };

    const removeAlarm = (id: string) => {
      const nextAlarms = norm.customAlarms.filter((a) => a.id !== id);
      updateNotif({
        customAlarms: nextAlarms,
        dailyReminders: nextAlarms.some((a) => a.enabled),
      });
    };

    const handleAddAlarm = () => {
      const label = newAlarmLabel.trim();
      if (!label) {
        showToast('Enter a short label for your new alarm.', 'warning');
        return;
      }
      if (norm.customAlarms.length >= 6) {
        showToast('You can keep up to 6 daily reminder alarms.', 'calm');
        return;
      }
      const nextAlarms: ReminderAlarmSlot[] = [
        ...norm.customAlarms,
        {
          id: `alarm-${Date.now()}`,
          label: label.slice(0, 40),
          time: newAlarmTime,
          enabled: true,
          kind: newAlarmKind,
        },
      ];
      updateNotif({ customAlarms: nextAlarms, dailyReminders: true });
      setNewAlarmLabel('');
      showToast(`Added "${label}" alarm at ${newAlarmTime}.`, 'success');
    };

    const toneOptions: Array<{ id: ReminderTone; label: string; desc: string }> = [
      { id: 'gentle', label: 'Gentle', desc: 'Quiet, soft invitations with zero pressure' },
      { id: 'warm', label: 'Warm Nudge', desc: 'Friendly check-ins that protect your streak' },
      { id: 'playful', label: 'Playful', desc: 'Lightly cheeky reminders so you don’t ghost your calm' },
    ];

    return (
      <div className="max-w-2xl space-y-5">
        <SectionHeading
          title="Reminders & Streak Nudges"
          subtitle="Hybrid delivery combining local device alarms, calm in-app nudges, and optional closed-browser Web Push."
          onBack={() => navigate('profile-home', { tab: 'profile' })}
        />

        {/* Delivery Status Card */}
        <SurfaceCard className="bg-[var(--pc-mist)]/75 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ZenBellIcon className="w-5 h-5 text-[var(--pc-action)] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--pc-charcoal)]">{permissionLabel}</div>
                <p className="text-xs text-[var(--pc-muted)] mt-0.5">
                  {nudgeCtx.practicedToday
                    ? `Checked in today · ${nudgeCtx.currentStreak}-day streak safe (${nudgeCtx.graceDaysRemaining} rest ${nudgeCtx.graceDaysRemaining === 1 ? 'day' : 'days'} left).`
                    : nudgeCtx.currentStreak > 0
                    ? `${nudgeCtx.currentStreak}-day streak active · ${nudgeCtx.graceDaysRemaining} compassionate rest ${nudgeCtx.graceDaysRemaining === 1 ? 'day' : 'days'} left.`
                    : 'No missed guilt — reminders stop automatically the moment you check in today.'}
                </p>
              </div>
            </div>
            {!isNative && pushSupported && (
              <SecondaryButton
                disabled={pushBusy}
                onClick={() => void handleTogglePush()}
                data-testid="toggle-background-push"
              >
                {pushBusy
                  ? 'Updating…'
                  : pushActive
                  ? 'Disable Push'
                  : 'Enable Background Push'}
              </SecondaryButton>
            )}
            {notifPermission === 'default' && !pushSupported && (
              <SecondaryButton
                onClick={async () => {
                  const res = await mobileBridge.requestNotificationPermission();
                  setNotifPermission(res);
                  updateNotif({ permissionStatus: res });
                  showToast(
                    res === 'granted' ? 'Notifications enabled on this device.' : 'Permission unchanged.',
                    res === 'granted' ? 'success' : 'calm'
                  );
                }}
              >
                Allow Alerts
              </SecondaryButton>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-center text-[11px]">
            <div className="rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)]/70 py-2 px-2">
              <div className="font-semibold text-[var(--pc-charcoal)]">In-App</div>
              <div className="text-[var(--pc-accent)]">Always on</div>
            </div>
            <div className="rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)]/70 py-2 px-2">
              <div className="font-semibold text-[var(--pc-charcoal)]">Local Alarm</div>
              <div className={notifPermission === 'granted' ? 'text-[var(--pc-accent)]' : 'text-[var(--pc-muted)]'}>
                {notifPermission === 'granted' ? 'Ready' : 'Needs allow'}
              </div>
            </div>
            <div className="rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)]/70 py-2 px-2">
              <div className="font-semibold text-[var(--pc-charcoal)]">Web Push</div>
              <div className={pushActive ? 'text-[var(--pc-accent)]' : 'text-[var(--pc-muted)]'}>
                {pushActive ? 'Active' : isNative ? 'Native N/A' : pushSupported ? 'Optional' : 'Unavailable'}
              </div>
            </div>
          </div>
        </SurfaceCard>

        {/* Reminder Tone + Live Preview */}
        <SurfaceCard className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[var(--pc-charcoal)]">Reminder Tone</h3>
            <p className="text-xs text-[var(--pc-muted)] mt-0.5">
              Choose how Udo nudges you when you haven’t paused yet today.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Reminder tone">
            {toneOptions.map((opt) => {
              const selected = norm.tone === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => updateNotif({ tone: opt.id })}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-[var(--pc-action)] bg-[var(--pc-mist)] shadow-xs'
                      : 'border-[var(--pc-border)] bg-[var(--pc-surface)] hover:border-[var(--pc-accent)]/50'
                  }`}
                >
                  <div className="text-sm font-semibold text-[var(--pc-charcoal)]">{opt.label}</div>
                  <p className="text-[11px] text-[var(--pc-muted)] mt-0.5 leading-snug">{opt.desc}</p>
                </button>
              );
            })}
          </div>

          <div
            className="p-3.5 rounded-xl bg-[var(--pc-mist)]/80 border border-[var(--pc-border)]/80 space-y-1"
            data-testid="reminder-live-preview"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--pc-accent)]">
              Lock-screen preview · {norm.discreetLockScreen ? 'Discreet on' : 'Standard'}
            </div>
            <div className="text-sm font-semibold text-[var(--pc-charcoal)]">{previewCopy.title}</div>
            <p className="text-xs text-[var(--pc-muted)] leading-relaxed">{previewCopy.body}</p>
          </div>
        </SurfaceCard>

        {/* Evening Streak Rescue + Privacy */}
        <SurfaceCard className="space-y-4">
          <div className="divide-y divide-[var(--pc-border)]">
            <ToggleSwitch
              label="Evening streak rescue"
              description="Sends a gentle follow-up only if you haven’t done any session, journal, or mood check-in yet today"
              checked={norm.streakRescueEnabled}
              onChange={(checked) => updateNotif({ streakRescueEnabled: checked })}
            />
            <ToggleSwitch
              label="Habit check-in reminders"
              description="Discreet check-in prompt without naming specific recovery habits"
              checked={preferences.notifications.habitReminders}
              onChange={(checked) => updateNotif({ habitReminders: checked })}
            />
            <ToggleSwitch
              label="Discreet lock-screen phrasing"
              description="Never expose habit or craving topics on lock-screen alerts"
              checked={preferences.notifications.discreetLockScreen}
              onChange={(checked) => updateNotif({ discreetLockScreen: checked })}
            />
          </div>

          {norm.streakRescueEnabled && (
            <InputField
              label="Evening streak rescue time"
              type="time"
              value={norm.streakRescueTime}
              onChange={(e) => updateNotif({ streakRescueTime: e.target.value })}
            />
          )}
        </SurfaceCard>

        {/* Custom Daily Alarms */}
        <SurfaceCard className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[var(--pc-charcoal)]">Daily Alarms</h3>
            <p className="text-xs text-[var(--pc-muted)] mt-0.5">
              Set morning, midday, or sleep wind-down reminders. After 3+ days away, Udo automatically slows down so alerts never feel annoying.
            </p>
          </div>

          <div className="divide-y divide-[var(--pc-border)]">
            {norm.customAlarms.map((alarm) => (
              <div key={alarm.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center justify-between sm:justify-start gap-3 flex-1 min-w-0">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--pc-charcoal)] truncate">{alarm.label}</div>
                    <div className="text-[11px] text-[var(--pc-muted)] capitalize">{alarm.kind}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="time"
                    aria-label={`${alarm.label} time`}
                    value={alarm.time}
                    onChange={(e) => updateAlarm(alarm.id, { time: e.target.value })}
                    className="min-h-[38px] px-2.5 rounded-lg border border-[var(--pc-border)] bg-[var(--pc-surface)] text-xs text-[var(--pc-charcoal)]"
                  />
                  <button
                    type="button"
                    role="switch"
                    aria-checked={alarm.enabled}
                    aria-label={`Toggle ${alarm.label}`}
                    onClick={() => updateAlarm(alarm.id, { enabled: !alarm.enabled })}
                    className={`w-11 h-6 rounded-full transition-colors cursor-pointer relative shrink-0 ${
                      alarm.enabled ? 'bg-[var(--pc-action)]' : 'bg-[var(--pc-border)]'
                    }`}
                  >
                    <span
                      className={`block w-4.5 h-4.5 rounded-full bg-white shadow-xs transition-transform absolute top-[3px] ${
                        alarm.enabled ? 'left-[22px]' : 'left-[3px]'
                      }`}
                    />
                  </button>
                  {norm.customAlarms.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeAlarm(alarm.id)}
                      aria-label={`Remove ${alarm.label}`}
                      className="min-h-[34px] px-2 rounded-lg text-[11px] text-[var(--pc-muted)] hover:text-red-600 hover:bg-[var(--pc-hover)] cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {norm.customAlarms.length < 6 && (
            <div className="pt-3 border-t border-[var(--pc-border)] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-medium text-[var(--pc-muted)] mb-1">
                  New alarm label
                </label>
                <input
                  type="text"
                  value={newAlarmLabel}
                  onChange={(e) => setNewAlarmLabel(e.target.value)}
                  placeholder="e.g. Afternoon stretch"
                  maxLength={40}
                  className="w-full min-h-[40px] px-3 rounded-lg border border-[var(--pc-border)] bg-[var(--pc-surface)] text-xs text-[var(--pc-charcoal)]"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-medium text-[var(--pc-muted)] mb-1">Time</label>
                <input
                  type="time"
                  value={newAlarmTime}
                  onChange={(e) => setNewAlarmTime(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 rounded-lg border border-[var(--pc-border)] bg-[var(--pc-surface)] text-xs text-[var(--pc-charcoal)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-[var(--pc-muted)] mb-1">Type</label>
                <select
                  value={newAlarmKind}
                  onChange={(e) => setNewAlarmKind(e.target.value as ReminderAlarmSlot['kind'])}
                  className="w-full min-h-[40px] px-2 rounded-lg border border-[var(--pc-border)] bg-[var(--pc-surface)] text-xs text-[var(--pc-charcoal)]"
                >
                  <option value="daily">Daily</option>
                  <option value="session">Reset</option>
                  <option value="sleep">Sleep</option>
                  <option value="habit">Habit</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <SecondaryButton fullWidth onClick={handleAddAlarm}>
                  Add
                </SecondaryButton>
              </div>
            </div>
          )}
        </SurfaceCard>

        {/* Quiet Hours */}
        <SurfaceCard className="space-y-4">
          <ToggleSwitch
            label="Quiet hours"
            description="Never send reminders or streak rescue nudges while you rest"
            checked={norm.quietHoursEnabled}
            onChange={(checked) => updateNotif({ quietHoursEnabled: checked })}
          />
          {norm.quietHoursEnabled && (
            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Quiet starts"
                type="time"
                value={norm.quietHoursStart}
                onChange={(e) => updateNotif({ quietHoursStart: e.target.value })}
              />
              <InputField
                label="Quiet ends"
                type="time"
                value={norm.quietHoursEnd}
                onChange={(e) => updateNotif({ quietHoursEnd: e.target.value })}
              />
            </div>
          )}
        </SurfaceCard>

        {/* Test Notification */}
        <SurfaceCard className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SecondaryButton
              data-testid="send-test-notification"
              onClick={async () => {
                const res = await mobileBridge.sendTestNotification(norm.discreetLockScreen, {
                  tone: norm.tone,
                  streakDays: Math.max(nudgeCtx.currentStreak, 3),
                  tier: norm.streakRescueEnabled ? 'streak-at-risk' : 'preferred',
                });
                setNotifTestResult(res.message);
                const latestPerm = await mobileBridge.getNotificationPermissionStatus();
                setNotifPermission(latestPerm);
                showToast(res.delivered ? 'Test reminder delivered.' : 'Test preview shown below.', 'calm');
              }}
            >
              <ZenBellIcon className="w-4 h-4" />
              Send Test Notification
            </SecondaryButton>
            <span className="text-xs text-[var(--pc-muted)]">
              Uses your selected tone & privacy setting
            </span>
          </div>

          {notifTestResult && (
            <div
              role="status"
              className="p-3.5 rounded-xl bg-[var(--pc-mist)] border border-[var(--pc-border)] text-xs text-[var(--pc-charcoal)]"
            >
              {notifTestResult}
            </div>
          )}
        </SurfaceCard>
      </div>
    );
  }

  // Screen 54 — Accessibility Settings
  if (view === 'profile-accessibility') {
    return (
      <div className="max-w-2xl space-y-6">
        <SectionHeading
          title="Accessibility Settings"
          subtitle="Designed to support comfortable reading, reduced motion, and visual clarity."
          onBack={() => navigate('profile-home', { tab: 'profile' })}
        />

        <SurfaceCard className="space-y-5">
          <div>
            <div className="text-sm font-medium text-[var(--pc-charcoal)] mb-2">Text size</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'standard', label: 'Standard' },
                  { id: 'large', label: 'Large' },
                  { id: 'xl', label: 'Extra Large' },
                ] as const
              ).map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() =>
                    updatePreferences((p) => ({
                      ...p,
                      accessibility: { ...p.accessibility, textSize: sz.id },
                    }))
                  }
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                    preferences.accessibility.textSize === sz.id
                      ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                      : 'border-[var(--pc-border)] text-[var(--pc-charcoal)]'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[var(--pc-border)]">
            <ToggleSwitch
              label="Reduced motion"
              description="Replaces animated breathing spheres with calm non-animated guides"
              checked={preferences.accessibility.reducedMotion}
              onChange={(checked) =>
                updatePreferences((p) => ({
                  ...p,
                  accessibility: { ...p.accessibility, reducedMotion: checked },
                }))
              }
            />
            <ToggleSwitch
              label="High contrast borders & muted text"
              description="Increases visual separation across light and dark themes"
              checked={preferences.accessibility.highContrast}
              onChange={(checked) =>
                updatePreferences((p) => ({
                  ...p,
                  accessibility: { ...p.accessibility, highContrast: checked },
                }))
              }
            />
            <ToggleSwitch
              label="Show spoken meditation transcripts"
              description="Displays text captions automatically inside Meditation Studio"
              checked={preferences.accessibility.audioTranscripts}
              onChange={(checked) =>
                updatePreferences((p) => ({
                  ...p,
                  accessibility: { ...p.accessibility, audioTranscripts: checked },
                }))
              }
            />
          </div>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 55 — Privacy and Security (100% On-Device Vault)
  if (view === 'profile-privacy') {
    return (
      <div className="max-w-2xl space-y-6">
        <SectionHeading
          title="On-Device Privacy Vault"
          subtitle="No login wall and no cloud database — journals, goals, and habits stay strictly on this device."
          onBack={() => navigate('profile-home', { tab: 'profile' })}
        />

        <SurfaceCard className="bg-[var(--pc-mist)]/75 space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--pc-charcoal)]">
            <ZenShieldCheckIcon className="w-5 h-5 text-[var(--pc-action)]" />
            <span>100% Local-First Architecture</span>
          </div>
          <p className="text-xs text-[var(--pc-muted)] leading-relaxed">
            Your reflections never touch third-party analytics or external servers. Export a portable
            JSON backup anytime before switching devices, or save a readable Markdown Life Chronicle.
          </p>
        </SurfaceCard>

        <SurfaceCard className="space-y-5">
          <div className="divide-y divide-[var(--pc-border)]">
            <ToggleSwitch
              label="Local safety lock before deleting entries"
              description="Requires confirmation before clearing journal or habit records"
              checked={preferences.privacy.localLockEnabled}
              onChange={(checked) =>
                updatePreferences((p) => ({
                  ...p,
                  privacy: { ...p.privacy, localLockEnabled: checked },
                }))
              }
            />
            <ToggleSwitch
              label="Offline Sanctuary Mode"
              description="Keep everything self-contained from on-device audio, journals, and guides"
              checked={preferences.offlineModeSimulated}
              onChange={(checked) =>
                updatePreferences((p) => ({ ...p, offlineModeSimulated: checked }))
              }
            />
          </div>

          <div className="pt-2 border-t border-[var(--pc-border)] flex flex-wrap gap-3">
            <SecondaryButton onClick={exportUserData}>
              <ZenDownloadIcon className="w-5 h-5" />
              Export Backup (JSON)
            </SecondaryButton>
            <SecondaryButton onClick={exportLifeChronicleMarkdown}>
              <ZenJournalIcon className="w-5 h-5" />
              Export Life Chronicle (.md)
            </SecondaryButton>
            <CalmButton onClick={() => backupFileInputRef.current?.click()}>
              <ZenRotateBackIcon className="w-5 h-5" />
              Restore Backup (.json)
            </CalmButton>
            <CalmButton
              onClick={() => setConfirmDeleteOpen(true)}
              className="text-rose-600 dark:text-rose-400"
            >
              <ZenTrashIcon className="w-5 h-5" />
              Reset Local Sanctuary
            </CalmButton>
          </div>

          {restoreStatus && (
            <div
              role="status"
              className={`p-3.5 rounded-xl border text-xs ${
                restoreStatus.ok
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-[var(--pc-charcoal)]'
                  : 'bg-rose-500/10 border-rose-500/30 text-[var(--pc-charcoal)]'
              }`}
            >
              {restoreStatus.message}
            </div>
          )}
        </SurfaceCard>

        <input
          ref={backupFileInputRef}
          type="file"
          accept="application/json,.json"
          aria-label="Choose sanctuary backup JSON file"
          onChange={handleRestoreFileChange}
          className="hidden"
        />

        <ConfirmDialog
          open={confirmDeleteOpen}
          title="Reset local sanctuary data?"
          description="This clears your journal entries, goals, habit records, and preferences from this device. Export a JSON backup first if you wish to keep them."
          confirmLabel="Reset Local Data"
          onCancel={() => setConfirmDeleteOpen(false)}
          onConfirm={() => {
            setConfirmDeleteOpen(false);
            resetAllData();
          }}
        />
      </div>
    );
  }

  // Screen 58 — Beginner Help Guide, Navigation Map, SOPs, Glossary & Replayable App Tour
  if (view === 'profile-help') {
    return <HelpGuideView onBack={() => navigate('profile-home', { tab: 'profile' })} />;
  }

  // Screen 57 — Wellness Notice, Terms & Conditions, Privacy Policy & Copyright
  if (view === 'profile-legal') {
    return (
      <WellnessLegalView
        initialSection={legalSection}
        onSectionChange={setLegalSection}
        onBack={() => navigate('profile-home', { tab: 'profile' })}
      />
    );
  }

  // Screen 56 — Open-Source Community Pledge (Custom Donation Link, Zero Paywalls)
  if (view === 'profile-support') {
    const handleSaveDonationUrl = () => {
      const check = validateDonationUrl(donationUrlDraft);
      if (!check.valid) {
        setDonationUrlError(check.error || 'Please enter a valid HTTPS URL.');
        return;
      }
      setDonationUrlError(null);
      const nextUrl = check.normalizedUrl || DEFAULT_OPEN_SOURCE_DONATION_URL;
      updatePreferences((p) => ({ ...p, supportUrl: nextUrl }));
      setDonationUrlDraft(nextUrl);
      showToast('Community donation link updated.', 'success');
    };

    const handleCopyDonationUrl = async () => {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
          await navigator.clipboard.writeText(activeSupportUrl);
          showToast('Donation link copied to clipboard.', 'success');
          return;
        }
      } catch {
        // Fallback below
      }
      showToast(`Donation URL: ${activeSupportUrl}`, 'calm');
    };

    return (
      <div className="max-w-3xl space-y-6">
        <SectionHeading
          title="Support Open Source Udo"
          subtitle="100% free community wellness — zero paywalls, zero ads, and built with care by PurpleCrip."
          onBack={() => navigate('profile-home', { tab: 'profile' })}
        />

        <SurfaceCard elevated className="bg-[var(--pc-mist)]/85 border-[var(--pc-accent)]/30 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--pc-charcoal)]">
            <ZenLotusIcon className="w-5 h-5 text-[var(--pc-accent)]" />
            <span>Open-Source Community Pledge</span>
          </div>
          <p className="text-xs sm:text-sm text-[var(--pc-muted)] leading-relaxed">
            Every breathing coach, meditation journey, yoga pose, 8D spatial soundscape, offline
            journal, and guided video in Udo stays free forever. Voluntary community support directly
            funds static hosting, open-source voice &amp; speech models, and accessibility testing.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            {[
              {
                title: 'Zero Paywalls',
                body: 'All features unlock solely through practice and personal consistency.',
              },
              {
                title: 'Offline & Private',
                body: 'No ad trackers, no data brokers, and no subscription lock-ins.',
              },
              {
                title: 'Open Maintenance',
                body: 'Contributions sustain CDN hosting, mobile builds, and inclusive design.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="p-3 rounded-xl bg-[var(--pc-surface)]/85 border border-[var(--pc-border)]"
              >
                <div className="text-xs font-semibold text-[var(--pc-charcoal)]">{item.title}</div>
                <p className="text-[11px] text-[var(--pc-muted)] mt-1 leading-relaxed">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </SurfaceCard>

        <SurfaceCard className="space-y-5">
          <div className="space-y-1">
            <h3 className="font-display text-xl font-medium text-[var(--pc-charcoal)]">
              Direct Community Donation Link
            </h3>
            <p className="text-xs text-[var(--pc-muted)]">
              Open the community donation page directly in your browser or customize your self-hosted
              pledge URL below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={activeSupportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--pc-action)] text-[var(--pc-action-fg)] hover:opacity-90 font-medium text-sm shadow-sm transition-opacity"
            >
              <span>Open Community Donation Page</span>
              <ZenArrowRightIcon className="w-4 h-4" />
            </a>
            <SecondaryButton onClick={() => void handleCopyDonationUrl()}>
              <ZenShareIcon className="w-4 h-4" />
              Copy Donation Link
            </SecondaryButton>
          </div>

          <div className="pt-4 border-t border-[var(--pc-border)] space-y-3">
            <InputField
              label="Custom donation / sponsor URL (HTTPS)"
              type="url"
              value={donationUrlDraft}
              onChange={(e) => {
                setDonationUrlDraft(e.target.value);
                if (donationUrlError) setDonationUrlError(null);
              }}
              placeholder="https://github.com/sponsors/..."
            />
            {donationUrlError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {donationUrlError}
              </p>
            )}
            <div className="flex flex-wrap gap-2.5">
              <SecondaryButton onClick={handleSaveDonationUrl}>
                <ZenSaveIcon className="w-4 h-4" />
                Save Donation URL
              </SecondaryButton>
              <CalmButton
                onClick={() => {
                  setDonationUrlDraft(DEFAULT_OPEN_SOURCE_DONATION_URL);
                  setDonationUrlError(null);
                  updatePreferences((p) => ({
                    ...p,
                    supportUrl: DEFAULT_OPEN_SOURCE_DONATION_URL,
                  }));
                  showToast('Restored default PurpleCrip donation URL.', 'calm');
                }}
              >
                Reset to Default
              </CalmButton>
            </div>
          </div>
        </SurfaceCard>

        <SurfaceCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-medium text-[var(--pc-charcoal)]">
              Community Supporter Gratitude Badge
            </div>
            <p className="text-xs text-[var(--pc-muted)]">
              {preferences.supportAcknowledgedAt
                ? `Saved locally on ${new Date(
                    preferences.supportAcknowledgedAt
                  ).toLocaleDateString()} — thank you for keeping Udo open and free.`
                : 'Optional on-device thank-you note after donating externally (no payment verification required).'}
            </p>
          </div>
          <CalmButton
            onClick={() => {
              const nextAck = preferences.supportAcknowledgedAt
                ? undefined
                : new Date().toISOString();
              updatePreferences((p) => ({ ...p, supportAcknowledgedAt: nextAck }));
              showToast(
                nextAck
                  ? 'Thank you for supporting open-source Udo!'
                  : 'Supporter badge cleared.',
                nextAck ? 'success' : 'calm'
              );
            }}
          >
            <ZenHeartIcon
              filled={Boolean(preferences.supportAcknowledgedAt)}
              className="w-4 h-4 text-[var(--pc-accent)]"
            />
            {preferences.supportAcknowledgedAt ? 'Supported Udo' : 'I Supported Udo'}
          </CalmButton>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 50 — Profile Home
  const stage = evaluateSanctuaryStage(
    completedSessions,
    journalEntries,
    savedMixes,
    habits,
    preferences.elementTheme || 'earth',
    personalGoals
  );

  const supportSubtitle = preferences.supportAcknowledgedAt
    ? 'Community supporter badge active · Open-source pledge'
    : '100% Free & Open Source · Community pledge link';

  const activeNarrator =
    VOICE_NARRATOR_CATALOG.find((v) => v.id === preferences.audio.voiceId) ||
    VOICE_NARRATOR_CATALOG[0];

  const settingsLinks = [
    {
      label: 'Personal Preferences',
      sub: `${elementMeta.name} (${elementMeta.sanctuaryTitle}) · ${preferences.theme} mode · ${preferences.currency}`,
      icon: ZenSlidersIcon,
      target: 'profile-preferences' as const,
    },
    {
      label: 'Audio & Voice Studio',
      sub: `${activeNarrator.name} · ${Math.round(preferences.audio.defaultVolume * 100)}% volume`,
      icon: ZenBowlIcon,
      target: 'profile-audio' as const,
    },
    {
      label: 'Reminders & Nudges',
      sub: summarizeReminderSchedule(preferences.notifications),
      icon: ZenBellIcon,
      target: 'profile-notifications' as const,
    },
    {
      label: 'Accessibility Settings',
      sub: `Text: ${preferences.accessibility.textSize} · Reduced motion ${
        preferences.accessibility.reducedMotion ? 'on' : 'off'
      }`,
      icon: ZenAccessibilityIcon,
      target: 'profile-accessibility' as const,
    },
    {
      label: 'Privacy & Vault Backup',
      sub: 'On-device only · JSON & Markdown export/restore',
      icon: ZenShieldIcon,
      target: 'profile-privacy' as const,
    },
    {
      label: 'Support Open Source Udo',
      sub: supportSubtitle,
      icon: ZenLotusIcon,
      target: 'profile-support' as const,
    },
    {
      label: 'Help Guide & App Tour',
      sub: 'Live walkthrough, step-by-step guides, glossary & FAQs',
      icon: ZenBookIcon,
      target: 'profile-help' as const,
    },
    {
      label: 'Wellness Notice, Terms & Copyright',
      sub: `Not medical advice · Terms, privacy & © ${UDO_LEGAL_META.effectiveYear} ${UDO_LEGAL_META.copyrightHolder}`,
      icon: ZenScrollIcon,
      target: 'profile-legal' as const,
    },
  ];

  const resolveCatalogItem = (
    id: string
  ): { id: string; title: string; subtitle: string; targetView: StudioView; isSoundStem?: boolean } | null => {
    const album = AUDIO_ALBUMS.find((a) => a.id === id);
    if (album) {
      return {
        id: album.id,
        title: album.title,
        subtitle: `${album.kind} · ${album.tracks.length} tracks`,
        targetView: 'sound-album-details',
      };
    }
    const journey = WEEKLY_JOURNEYS.find((j) => j.id === id);
    if (journey) {
      return {
        id: journey.id,
        title: journey.title,
        subtitle: `7-Day Journey · ${journey.tagline}`,
        targetView: journey.days[0].targetView,
      };
    }
    const med = MEDITATION_SESSIONS.find((m) => m.id === id);
    if (med) {
      return {
        id: med.id,
        title: med.title,
        subtitle: `${med.category} · ${med.durationMinutes} min`,
        targetView: 'meditation-details',
      };
    }
    const breath = BREATHING_PATTERNS.find((b) => b.id === id);
    if (breath) {
      return {
        id: breath.id,
        title: breath.title,
        subtitle: `Breathing · ${breath.defaultMinutes} min`,
        targetView: 'breathing-details',
      };
    }
    const yoga = YOGA_PROGRAMMES.find((y) => y.id === id);
    if (yoga) {
      return {
        id: yoga.id,
        title: yoga.title,
        subtitle: `Yoga (${yoga.style}) · ${yoga.durationMinutes} min`,
        targetView: 'yoga-details',
      };
    }
    const sound = SOUND_TRACKS.find((s) => s.id === id);
    if (sound) {
      return {
        id: sound.id,
        title: sound.title,
        subtitle: `Sound Stem · ${sound.group}`,
        targetView: 'sound-player',
        isSoundStem: true,
      };
    }
    return null;
  };

  const mindfulDays = countMindfulDays(completedSessions, journalEntries, moodLog);
  const favoriteItems = (preferences.favoriteIds || [])
    .map(resolveCatalogItem)
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const offlineItems = (preferences.offlineSavedIds || [])
    .map(resolveCatalogItem)
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const handleInviteFriend = async () => {
    const inviteText =
      'Join me on Udo — a calm, free & open-source sanctuary for breathing, sleep soundscapes, yoga, and meditation.';
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Udo Sanctuary', text: inviteText });
        showToast('Invitation shared.', 'success');
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(inviteText);
        showToast('Sanctuary invite copied to clipboard.', 'success');
        return;
      } catch {
        // Fallback
      }
    }
    showToast('Invite ready to share with friends.', 'calm');
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* "You" Elemental Sanctuary Aura Header */}
      <RevealGlide delay={0.03}>
      <div className="relative overflow-hidden rounded-3xl px-4 sm:px-8 pt-6 pb-6 border border-[var(--pc-border)] bg-[var(--pc-surface)]/65">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 75% 80% at 50% 20%, var(--pc-aura-2) 0%, var(--pc-aura-1) 42%, transparent 78%)',
          }}
        />
        <div className="relative z-10 max-w-3xl space-y-4 text-center">
          <MoodAuraMedallion
            mindfulDays={mindfulDays}
            elementLabel={`${elementMeta.name} · ${stage.stageName} · Stage ${stage.stageIndex}/5`}
          />

          <div className="grid grid-cols-2 gap-2.5 max-w-md mx-auto">
            <SecondaryButton
              onClick={() => navigate('progress-achievements', { tab: 'progress' })}
              className="w-full min-w-0 justify-center px-3"
            >
              <ZenDawnStarIcon className="w-4 h-4 text-[var(--pc-accent)] shrink-0" />
              <span className="truncate">Milestones</span>
            </SecondaryButton>
            <CalmButton
              onClick={handleInviteFriend}
              className="w-full min-w-0 justify-center px-3"
            >
              <ZenCommunityIcon className="w-4 h-4 shrink-0" />
              <span className="truncate">Invite</span>
            </CalmButton>
            <PWAInstallButton className="col-span-2 w-full" />
          </div>
        </div>
      </div>
      </RevealGlide>

      {/* Unified Recents | Favorites | Offline Quick Shelf */}
      <SurfaceCard className="space-y-4">
        <div
          role="tablist"
          aria-label="Personal library shelf"
          className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[var(--pc-mist)]"
        >
          {(
            [
              { id: 'recents', label: `Recents (${recentActivity.length})` },
              { id: 'favorites', label: `Favorites (${favoriteItems.length})` },
              { id: 'offline', label: `Offline (${offlineItems.length})` },
            ] as const
          ).map((tab) => {
            const active = shelfTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setShelfTab(tab.id)}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] shadow-xs'
                    : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {shelfTab === 'recents' && (
          <div className="space-y-2">
            {recentActivity.length === 0 ? (
              <p className="text-xs text-[var(--pc-muted)] py-3 text-center">
                Sessions and sound albums you open appear here automatically.
              </p>
            ) : (
              recentActivity.slice(0, 5).map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  onClick={() => navigate(item.targetView, { tab: 'practice', id: item.targetId })}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--pc-border)] hover:border-[var(--pc-accent)]/45 text-left transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--pc-charcoal)] truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-[var(--pc-muted)] truncate">{item.subtitle}</div>
                  </div>
                  <ZenPlayIcon filled className="w-5 h-5 text-[var(--pc-action)]" />
                </button>
              ))
            )}
          </div>
        )}

        {shelfTab === 'favorites' && (
          <div className="space-y-2">
            {favoriteItems.length === 0 ? (
              <p className="text-xs text-[var(--pc-muted)] py-3 text-center">
                Tap the heart icon on any journey, meditation, or album to save it here.
              </p>
            ) : (
              favoriteItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--pc-border)]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (item.isSoundStem) {
                        const track = SOUND_TRACKS.find((s) => s.id === item.id);
                        if (track) {
                          startAudioMix({
                            title: track.title,
                            subtitle: track.category,
                            primaryId: track.id,
                            timerMinutes: 15,
                          });
                        }
                      }
                      navigate(item.targetView, { tab: 'practice', id: item.id });
                    }}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="text-sm font-medium text-[var(--pc-charcoal)] truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-[var(--pc-muted)] truncate">{item.subtitle}</div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${item.title} from favorites`}
                    onClick={() => toggleFavorite(item.id, item.title)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--pc-accent)] hover:bg-[var(--pc-hover)] cursor-pointer"
                  >
                    <ZenHeartIcon filled className="w-5 h-5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {shelfTab === 'offline' && (
          <div className="space-y-2">
            {offlineItems.length === 0 ? (
              <p className="text-xs text-[var(--pc-muted)] py-3 text-center">
                No items marked for offline storage yet.
              </p>
            ) : (
              offlineItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.isSoundStem) {
                      audioEngine.unlockAudio();
                      const track = SOUND_TRACKS.find((s) => s.id === item.id);
                      if (track) {
                        startAudioMix({
                          title: track.title,
                          subtitle: track.category,
                          primaryId: track.id,
                          timerMinutes: 15,
                        });
                      }
                    }
                    navigate(item.targetView, { tab: 'practice', id: item.id });
                  }}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--pc-border)] hover:border-[var(--pc-accent)]/45 text-left transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--pc-charcoal)] truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-[var(--pc-muted)] truncate">{item.subtitle}</div>
                  </div>
                  <ZenBookmarkIcon filled className="w-5 h-5 text-[var(--pc-action)]" />
                </button>
              ))
            )}
          </div>
        )}
      </SurfaceCard>

      <SurfaceCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-display text-2xl font-medium text-[var(--pc-charcoal)]">
            {profile.name}
          </h3>
          <div className="text-xs text-[var(--pc-muted)] mt-0.5 truncate">
            On-Device Sanctuary · Joined {profile.joinedAt}
            {zodiacFromDob ? ` · ${zodiacFromDob.sign} (${zodiacFromDob.elementName})` : ''}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <CalmButton onClick={signOutToWelcome}>
            <ZenLogOutIcon className="w-5 h-5" />
            Reset Onboarding
          </CalmButton>
        </div>
      </SurfaceCard>

      {/* On-Device Sanctuary Vault (Collapsible Accordion) */}
      <CollapsibleSection
        id="profile-privacy-vault"
        title="On-Device Privacy Vault"
        subtitle={`${personalGoals.length} goals · ${journalEntries.length} journals · ${completedSessions.length} sessions local`}
        icon={<ZenShieldCheckIcon className="w-5 h-5" />}
      >
        <div className="space-y-3">
          <p className="text-xs text-[var(--pc-muted)] leading-relaxed">
            Your goals, journal reflections, and completed sessions stay strictly on this device.
            Export a portable backup anytime or restore a previous snapshot.
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            <SecondaryButton onClick={exportUserData} className="w-full min-w-0 justify-center px-3">
              <ZenDownloadIcon className="w-4 h-4 shrink-0" />
              <span className="truncate">Export JSON</span>
            </SecondaryButton>
            <SecondaryButton
              onClick={exportLifeChronicleMarkdown}
              className="w-full min-w-0 justify-center px-3"
            >
              <ZenJournalIcon className="w-4 h-4 shrink-0" />
              <span className="truncate">Export MD</span>
            </SecondaryButton>
            <CalmButton
              onClick={() => backupFileInputRef.current?.click()}
              className="col-span-2 w-full justify-center"
            >
              <ZenRotateBackIcon className="w-4 h-4 shrink-0" />
              <span>Restore Backup</span>
            </CalmButton>
          </div>

          {restoreStatus && (
            <div
              role="status"
              className="p-3 rounded-xl bg-[var(--pc-mist)] border border-[var(--pc-border)] text-xs text-[var(--pc-charcoal)]"
            >
              {restoreStatus.message}
            </div>
          )}
        </div>
      </CollapsibleSection>

      <input
        ref={backupFileInputRef}
        type="file"
        accept="application/json,.json"
        aria-label="Choose sanctuary backup JSON file"
        onChange={handleRestoreFileChange}
        className="hidden"
      />

      <SurfaceCard padding="none" className="divide-y divide-[var(--pc-border)]">
        {settingsLinks.map((item) => (
          <button
            key={item.target}
            type="button"
            onClick={() => navigate(item.target, { tab: 'profile' })}
            className="w-full min-h-[56px] flex items-center justify-between gap-4 p-4 hover:bg-[var(--pc-hover)] transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[var(--pc-mist)] flex items-center justify-center text-[var(--pc-action)] shrink-0">
                <item.icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--pc-charcoal)]">{item.label}</div>
                <div className="text-xs text-[var(--pc-muted)] truncate">{item.sub}</div>
              </div>
            </div>
            <ZenChevronRightIcon className="w-5 h-5 text-[var(--pc-muted)]" />
          </button>
        ))}
      </SurfaceCard>

      {/* Separate Administration Console Entry (Collapsible Accordion) */}
      <CollapsibleSection
        id="profile-admin-workspace"
        title="Admin & Review Workspace"
        subtitle={`Active role: ${profile.role} · Desktop-optimized console`}
        icon={<ZenVesselIcon className="w-5 h-5" />}
        className="bg-[var(--pc-mist)]/60"
      >
        <div className="space-y-3">
          <p className="text-xs text-[var(--pc-muted)] leading-relaxed">
            Preview role permissions or open the content review workspace with audit logs.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              aria-label="Active role preview"
              value={profile.role}
              onChange={(e) => updateProfile({ role: e.target.value as UserRole })}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-xs font-medium text-[var(--pc-charcoal)]"
            >
              <option value="Member">Role: Member</option>
              <option value="Supporter">Role: Supporter</option>
              <option value="Reviewer">Role: Reviewer</option>
              <option value="Admin">Role: Admin</option>
            </select>
            <SecondaryButton
              onClick={() => navigate('admin-dashboard', { tab: 'profile' })}
              className="w-full justify-center"
            >
              Open Admin Console
            </SecondaryButton>
          </div>
        </div>
      </CollapsibleSection>

      {/* Calm Copyright & Non-Medical Wellness Footer */}
      <footer className="pt-2 pb-2 text-center space-y-3">
        <div className="grid grid-cols-2 gap-2 max-w-sm mx-auto">
          {LEGAL_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setLegalSection(tab.id);
                navigate('profile-legal', { tab: 'profile' });
              }}
              className="min-h-[44px] w-full flex items-center justify-center rounded-xl border border-[var(--pc-border)]/75 bg-[var(--pc-surface)]/70 px-3 text-xs font-medium text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)] transition-colors cursor-pointer"
            >
              <span className="truncate">{tab.label}</span>
            </button>
          ))}
        </div>
        <div className="space-y-1 px-2">
          <p className="text-xs font-medium text-[var(--pc-charcoal)]/80">
            {UDO_LEGAL_META.copyrightLine}
          </p>
          <p className="text-[11px] text-[var(--pc-muted)] leading-relaxed">
            Wellness &amp; mindfulness companion only — not a medical service or substitute for professional care.
          </p>
        </div>
      </footer>
    </div>
  );
};

