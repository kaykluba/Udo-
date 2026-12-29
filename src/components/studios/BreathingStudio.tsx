import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { BREATHING_PATTERNS, SANCTUARY_IMAGES, SOUND_TRACKS } from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import { BreathingVisualMode, SoundSourceId } from '../../types/wellness';
import { audioEngine } from '../../utils/audioEngine';
import { mobileBridge, useMediaSession } from '../../utils/mobileBridge';
import {
  buildBreathingEncouragementPlan,
  computeBreathVisualIntensity,
  formatTimeMMSS,
  getBreathingPhaseAtSecond,
} from '../../utils/wellnessLogic';
import { ImmersiveSessionShell } from '../visuals/ImmersiveSessionShell';
import { GradientHeroBanner } from '../ui/EditorialPrimitives';
import {
  CalmButton,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  SurfaceCard,
  TextAreaField,
  ToggleSwitch,
} from '../ui/Primitives';
import {
  ZenAlertIcon,
  ZenBookmarkIcon,
  ZenBreathIcon,
  ZenCheckIcon,
  ZenDawnStarIcon,
  ZenHeadphonesIcon,
  ZenPauseIcon,
  ZenPlayIcon,
  ZenRotateBackIcon,
  ZenStopIcon,
  ZenVolumeOffIcon,
  ZenVolumeOnIcon,
} from '../ui/ZenIcons';
import { BreathworkVisualizer } from './BreathworkVisualizer';

type BreathAudioMode = 'voice-chime' | 'chime' | 'silent';
type BreathStage = 'intro' | 'active' | 'outro';

interface LastBreathSummary {
  patternId: string;
  minutes: number;
  cycles: number;
  early: boolean;
}

const LAST_BREATH_KEY = 'udo_last_breath_summary';
let lastBreathSummaryCache: LastBreathSummary | null = null;

function saveLastBreathSummary(summary: LastBreathSummary): void {
  lastBreathSummaryCache = summary;
  try {
    sessionStorage.setItem(LAST_BREATH_KEY, JSON.stringify(summary));
  } catch {
    // ignore storage quota errors
  }
}

function readLastBreathSummary(fallbackPatternId: string, fallbackMinutes: number): LastBreathSummary {
  if (lastBreathSummaryCache && lastBreathSummaryCache.patternId === fallbackPatternId) {
    return lastBreathSummaryCache;
  }
  try {
    const raw = sessionStorage.getItem(LAST_BREATH_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LastBreathSummary>;
      if (parsed && parsed.patternId === fallbackPatternId) {
        return {
          patternId: fallbackPatternId,
          minutes: Math.max(1, Number(parsed.minutes) || fallbackMinutes),
          cycles: Math.max(1, Number(parsed.cycles) || 1),
          early: Boolean(parsed.early),
        };
      }
    }
  } catch {
    // ignore malformed storage
  }
  return {
    patternId: fallbackPatternId,
    minutes: fallbackMinutes,
    cycles: 1,
    early: false,
  };
}

const INTRO_DURATION_SECONDS = 3;
const OUTRO_DURATION_SECONDS = 4.5;
const POST_FEELING_OPTIONS = ['Lighter', 'Steady', 'Grounded', 'Still tense'] as const;

const VISUAL_MODES: { id: BreathingVisualMode; label: string; desc: string }[] = [
  { id: 'sphere', label: 'Crimson Rose', desc: 'Opening & closing rose over sacred Flower of Life geometry' },
  { id: 'circle', label: 'Orbital Ensō', desc: 'Smooth circular progress arc with orbiting gold bead' },
  { id: 'wave', label: 'Horizon Tide', desc: 'Layered dual ocean waves rising and settling fluidly' },
  { id: 'light', label: 'Twilight Lantern', desc: 'Warm diffused ambient sanctuary glow without sharp edges' },
  { id: 'static', label: 'Text Only (No Motion)', desc: 'Calm stationary progress bar and clear breath cues' },
];

export const BreathingStudio: React.FC = () => {
  const {
    profile,
    view,
    navigate,
    preferences,
    selectedBreathingId,
    setSelectedBreathingId,
    breathingVisual,
    setBreathingVisual,
    toggleOfflineSaved,
    completedSessions,
    recordCompletedSession,
    recordRecentActivity,
    addJournalEntry,
    setSpatial8DEnabled,
    showToast,
  } = useWellness();

  const pattern =
    BREATHING_PATTERNS.find((b) => b.id === selectedBreathingId) || BREATHING_PATTERNS[0];

  const [durationMinutes, setDurationMinutes] = useState<number>(pattern.defaultMinutes);
  const [noHoldMode, setNoHoldMode] = useState<boolean>(false);
  const [audioMode, setAudioMode] = useState<BreathAudioMode>(
    preferences.audio.voiceGuidance ? 'voice-chime' : 'silent'
  );
  const [bgSound, setBgSound] = useState<SoundSourceId | 'none'>('none');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  // Session lifecycle: intro (3s settle-in) -> active -> outro (4.5s closing stillness) -> complete
  const [sessionStage, setSessionStage] = useState<BreathStage>('intro');
  const [introRemaining, setIntroRemaining] = useState<number>(INTRO_DURATION_SECONDS);
  const [outroRemaining, setOutroRemaining] = useState<number>(OUTRO_DURATION_SECONDS);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [hapticPulse, setHapticPulse] = useState<boolean>(false);
  const [reflection, setReflection] = useState<string>('');
  const [postFeeling, setPostFeeling] = useState<string | null>(null);
  const initialSummary = readLastBreathSummary(pattern.id, pattern.defaultMinutes);
  const [lastCompletedEarly, setLastCompletedEarly] = useState<boolean>(initialSummary.early);
  const [lastCompletedMinutes, setLastCompletedMinutes] = useState<number>(initialSummary.minutes);
  const [lastCompletedCycles, setLastCompletedCycles] = useState<number>(initialSummary.cycles);
  const [sessionResetKey, setSessionResetKey] = useState<number>(0);

  const lastPhaseRef = useRef<string>('');
  const lastTickKeyRef = useRef<string>('');
  const hasEnteredOutroRef = useRef<boolean>(false);
  const hasRecordedCompletionRef = useRef<boolean>(false);

  const totalSeconds = Math.max(60, durationMinutes * 60);
  const effectiveVisual: BreathingVisualMode = preferences.accessibility.reducedMotion
    ? 'static'
    : breathingVisual;

  useEffect(() => {
    setDurationMinutes(pattern.defaultMinutes);
  }, [pattern.id, pattern.defaultMinutes]);

  const cycleSeconds = useMemo(() => {
    const hold = noHoldMode ? 0 : pattern.timings.hold;
    const rest = noHoldMode ? 0 : pattern.timings.holdAfter;
    return Math.max(4, pattern.timings.inhale + hold + pattern.timings.exhale + rest);
  }, [pattern.timings, noHoldMode]);

  const cadenceLabel = useMemo(() => {
    const hold = noHoldMode ? 0 : pattern.timings.hold;
    const rest = noHoldMode ? 0 : pattern.timings.holdAfter;
    return [
      `${pattern.timings.inhale}s in`,
      hold > 0 ? `${hold}s hold` : null,
      `${pattern.timings.exhale}s out`,
      rest > 0 ? `${rest}s rest` : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }, [pattern.timings, noHoldMode]);

  const totalBreathingSessionsCount = useMemo(
    () => completedSessions.filter((s) => s.studio === 'Breathing').length,
    [completedSessions]
  );

  // Initialize active session with a calm 3s settle-in ritual
  useEffect(() => {
    if (view !== 'breathing-active') {
      return;
    }
    audioEngine.unlockAudio();
    setSessionStage('intro');
    setIntroRemaining(INTRO_DURATION_SECONDS);
    setOutroRemaining(OUTRO_DURATION_SECONDS);
    setElapsedSeconds(0);
    setIsRunning(true);
    setLastCompletedEarly(false);
    setPostFeeling(null);
    setSessionResetKey((k) => k + 1);
    lastPhaseRef.current = '';
    lastTickKeyRef.current = '';
    hasEnteredOutroRef.current = false;
    hasRecordedCompletionRef.current = false;

    recordRecentActivity({
      id: pattern.id,
      kind: 'Breathing',
      title: pattern.title,
      subtitle: `${pattern.category} · ${durationMinutes} min`,
      targetView: 'breathing-details',
      targetId: pattern.id,
    });

    if (preferences.audio.neuralVoiceEnabled) {
      audioEngine.prefetchPhrases(['Inhale', 'Hold', 'Exhale', 'Rest'], preferences.audio.voiceId);
    }

    if (bgSound !== 'none') {
      audioEngine.playMix({
        primaryId: bgSound,
        primaryVolume: 0.35,
        masterVolume: preferences.audio.defaultVolume,
      });
    }

    if (audioMode !== 'silent') {
      const welcomeLine = audioMode === 'voice-chime' ? 'Settle in and soften your shoulders.' : undefined;
      audioEngine.playBreathSessionChime('start', preferences.audio.defaultVolume, welcomeLine);
    }

    return () => {
      audioEngine.stopAll();
    };
  }, [
    view,
    pattern.id,
    pattern.title,
    bgSound,
    preferences.audio.defaultVolume,
    preferences.audio.neuralVoiceEnabled,
    preferences.audio.voiceId,
  ]);

  const beginOutroPhase = (early: boolean) => {
    if (hasEnteredOutroRef.current) return;
    hasEnteredOutroRef.current = true;

    const practicedMinutes = early
      ? Math.max(1, Math.round(elapsedSeconds / 60))
      : durationMinutes;
    const practicedCycles = Math.max(1, Math.ceil(Math.max(1, elapsedSeconds) / cycleSeconds));

    saveLastBreathSummary({
      patternId: pattern.id,
      minutes: practicedMinutes,
      cycles: practicedCycles,
      early,
    });
    setLastCompletedEarly(early);
    setLastCompletedMinutes(practicedMinutes);
    setLastCompletedCycles(practicedCycles);
    setSessionStage('outro');
    setOutroRemaining(OUTRO_DURATION_SECONDS);
    setIsRunning(true);

    if (bgSound !== 'none') {
      audioEngine.fadeOutAndStop(2.2);
    } else {
      audioEngine.stopSpeech();
    }

    if (audioMode !== 'silent') {
      const planPreview = buildBreathingEncouragementPlan({
        pattern,
        allPatterns: BREATHING_PATTERNS,
        durationMinutes: practicedMinutes,
        completedCycles: practicedCycles,
        totalBreathingSessions: totalBreathingSessionsCount + 1,
        userName: profile.name,
        finishedEarly: early,
      });
      const closingLine = audioMode === 'voice-chime' ? planPreview.spokenClosingCue : undefined;
      audioEngine.playBreathSessionChime('end', preferences.audio.defaultVolume, closingLine);
    }

    if (preferences.audio.haptics) {
      setHapticPulse(true);
      void mobileBridge.triggerGentleHaptic();
      window.setTimeout(() => setHapticPulse(false), 450);
    }
  };

  const finalizeToComplete = () => {
    if (!hasRecordedCompletionRef.current) {
      hasRecordedCompletionRef.current = true;
      recordCompletedSession('Breathing', pattern.title, lastCompletedMinutes);
    }
    audioEngine.stopAll();
    navigate('breathing-complete', { tab: 'practice' });
  };

  // Intro 3s settle-in countdown
  useEffect(() => {
    if (view !== 'breathing-active' || sessionStage !== 'intro' || !isRunning) return;
    const timer = window.setInterval(() => {
      setIntroRemaining((prev) => Math.max(0, prev - 0.25));
    }, 250);
    return () => window.clearInterval(timer);
  }, [view, sessionStage, isRunning]);

  // Transition from intro settle-in into active breathing phase safely outside updater
  useEffect(() => {
    if (view !== 'breathing-active' || sessionStage !== 'intro' || introRemaining > 0) return;
    setSessionStage('active');
    setSessionResetKey((k) => k + 1);
  }, [view, sessionStage, introRemaining]);

  // Active breathing clock
  useEffect(() => {
    if (view !== 'breathing-active' || sessionStage !== 'active' || !isRunning) {
      if (view === 'breathing-active' && !isRunning) {
        audioEngine.stopSpeech();
      }
      return;
    }

    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => Math.min(totalSeconds, prev + 0.25));
    }, 250);

    return () => window.clearInterval(interval);
  }, [view, sessionStage, isRunning, totalSeconds]);

  // Transition into calm outro when timer ends naturally
  useEffect(() => {
    if (view !== 'breathing-active' || sessionStage !== 'active' || elapsedSeconds < totalSeconds) {
      return;
    }
    beginOutroPhase(false);
  }, [view, sessionStage, elapsedSeconds, totalSeconds]);

  // Outro closing stillness timer -> completion plan
  useEffect(() => {
    if (view !== 'breathing-active' || sessionStage !== 'outro') return;
    const timer = window.setInterval(() => {
      setOutroRemaining((prev) => Math.max(0, prev - 0.25));
    }, 250);
    return () => window.clearInterval(timer);
  }, [view, sessionStage]);

  // Transition from outro stillness into completion summary safely outside updater
  useEffect(() => {
    if (view !== 'breathing-active' || sessionStage !== 'outro' || outroRemaining > 0) return;
    finalizeToComplete();
  }, [view, sessionStage, outroRemaining, lastCompletedMinutes]);

  const phaseState = getBreathingPhaseAtSecond(pattern, elapsedSeconds, noHoldMode);

  // Cue harmonic phase swells, voice guidance & haptics only during active phase
  useEffect(() => {
    if (view !== 'breathing-active' || sessionStage !== 'active' || !isRunning || elapsedSeconds >= totalSeconds) {
      return;
    }
    if (lastPhaseRef.current !== phaseState.phase) {
      lastPhaseRef.current = phaseState.phase;
      lastTickKeyRef.current = `${phaseState.cycleNumber}-${phaseState.phase}-${phaseState.phaseRemaining}`;
      if (audioMode !== 'silent') {
        const spokenWord = audioMode === 'voice-chime' ? phaseState.label : undefined;
        audioEngine.playBreathCue(phaseState.phase, preferences.audio.defaultVolume, spokenWord);
      }
      if (preferences.audio.haptics) {
        setHapticPulse(true);
        void mobileBridge.triggerGentleHaptic();
        window.setTimeout(() => setHapticPulse(false), 350);
      }
    }
  }, [
    view,
    sessionStage,
    isRunning,
    elapsedSeconds,
    totalSeconds,
    phaseState.phase,
    phaseState.label,
    phaseState.cycleNumber,
    phaseState.phaseRemaining,
    audioMode,
    preferences.audio.defaultVolume,
    preferences.audio.haptics,
  ]);

  // Subtle rhythmic beat tick inside each breath phase
  useEffect(() => {
    if (view !== 'breathing-active' || sessionStage !== 'active' || !isRunning || elapsedSeconds >= totalSeconds) {
      return;
    }
    if (audioMode === 'silent') return;
    const tickKey = `${phaseState.cycleNumber}-${phaseState.phase}-${phaseState.phaseRemaining}`;
    if (lastTickKeyRef.current !== tickKey) {
      lastTickKeyRef.current = tickKey;
      const beatNumber = Math.max(1, phaseState.phaseDuration - phaseState.phaseRemaining + 1);
      audioEngine.playBreathTick(
        phaseState.phase,
        beatNumber,
        phaseState.phaseDuration,
        preferences.audio.defaultVolume
      );
    }
  }, [
    view,
    sessionStage,
    isRunning,
    elapsedSeconds,
    totalSeconds,
    audioMode,
    phaseState.cycleNumber,
    phaseState.phase,
    phaseState.phaseRemaining,
    phaseState.phaseDuration,
    preferences.audio.defaultVolume,
  ]);

  useMediaSession({
    active: view === 'breathing-active',
    isPlaying: view === 'breathing-active' && isRunning && sessionStage !== 'outro',
    title: pattern.title,
    artist: 'Udo Breathing Coach',
    album: `${pattern.category} · ${durationMinutes} min`,
    onPlay: () => {
      audioEngine.unlockAudio();
      setIsRunning(true);
    },
    onPause: () => setIsRunning(false),
    onStop: () => {
      audioEngine.stopAll();
      navigate('breathing-setup', { tab: 'practice', id: pattern.id });
    },
  });

  const encouragementPlan = useMemo(
    () =>
      buildBreathingEncouragementPlan({
        pattern,
        allPatterns: BREATHING_PATTERNS,
        durationMinutes: lastCompletedMinutes,
        completedCycles: lastCompletedCycles,
        totalBreathingSessions: Math.max(1, totalBreathingSessionsCount),
        userName: profile.name,
        finishedEarly: lastCompletedEarly,
      }),
    [
      pattern,
      lastCompletedMinutes,
      lastCompletedCycles,
      totalBreathingSessionsCount,
      profile.name,
      lastCompletedEarly,
    ]
  );

  const recentBreathing = completedSessions.filter((s) => s.studio === 'Breathing').slice(0, 3);
  const featuredPattern = BREATHING_PATTERNS[0];

  const handleSaveBreathComplete = () => {
    const trimmed = reflection.trim();
    if (trimmed || postFeeling) {
      addJournalEntry({
        mood: postFeeling === 'Still tense' ? 'stressed' : 'calm',
        title: `${pattern.title} Reflection`,
        body: [
          postFeeling ? `After breathing I felt: ${postFeeling}.` : null,
          trimmed || null,
        ]
          .filter(Boolean)
          .join(' '),
        tags: ['breathing'],
      });
    } else {
      showToast('Well done — session saved.', 'success');
    }
    setReflection('');
    setPostFeeling(null);
    navigate('dashboard', { tab: 'home' });
  };

  useMobileThumbBar(
    view === 'breathing-home'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('practice-hub', { tab: 'practice' }),
          },
          secondary: {
            label: `Library (${BREATHING_PATTERNS.length})`,
            onClick: () => navigate('breathing-library', { tab: 'practice' }),
          },
          primary: {
            label: 'Begin Setup',
            icon: <ZenPlayIcon filled className="w-4 h-4" />,
            onClick: () => {
              audioEngine.unlockAudio();
              setSelectedBreathingId(featuredPattern.id);
              navigate('breathing-setup', { tab: 'practice', id: featuredPattern.id });
            },
          },
        }
      : view === 'breathing-library'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('breathing-home', { tab: 'practice' }),
          },
          primary: {
            label: 'Setup Selected',
            icon: <ZenPlayIcon filled className="w-4 h-4" />,
            onClick: () => navigate('breathing-setup', { tab: 'practice', id: pattern.id }),
          },
        }
      : view === 'breathing-details'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('breathing-library', { tab: 'practice' }),
          },
          primary: {
            label: 'Start Setup',
            icon: <ZenPlayIcon filled className="w-4 h-4" />,
            onClick: () => navigate('breathing-setup', { tab: 'practice', id: pattern.id }),
          },
        }
      : view === 'breathing-setup'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('breathing-details', { tab: 'practice', id: pattern.id }),
          },
          primary: {
            label: 'Begin Breathing',
            icon: <ZenPlayIcon filled className="w-4 h-4" />,
            onClick: () => {
              audioEngine.unlockAudio();
              navigate('breathing-active', { tab: 'practice', id: pattern.id });
            },
          },
        }
      : view === 'breathing-complete'
      ? {
          secondary: {
            label: 'Repeat',
            icon: <ZenRotateBackIcon className="w-4 h-4" />,
            onClick: () => {
              audioEngine.unlockAudio();
              navigate('breathing-active', { tab: 'practice', id: pattern.id });
            },
          },
          primary: {
            label: reflection.trim() || postFeeling ? 'Save & Home' : 'Return Home',
            onClick: handleSaveBreathComplete,
          },
        }
      : null
  );

  // Screen 12 — Breathing Studio Home (Gradient-blended hero banner + single mobile action bar)
  if (view === 'breathing-home') {
    const featured = featuredPattern;
    return (
      <div className="space-y-6">
        <SectionHeading
          title="Breathing Studio"
          subtitle="Synchronized organic visualizers, calm spoken pacing, and gentle start and closing rituals."
          onBack={() => navigate('practice-hub', { tab: 'practice' })}
          hideBackOnMobile
          action={
            <div className="hidden lg:block">
              <SecondaryButton onClick={() => navigate('breathing-library', { tab: 'practice' })}>
                Full Library ({BREATHING_PATTERNS.length})
              </SecondaryButton>
            </div>
          }
        />

        <GradientHeroBanner image={SANCTUARY_IMAGES.welcome} imageAlt={featured.title} variant="surface">
          <div className="space-y-3">
            <div className="text-xs font-semibold text-[var(--pc-accent)]">
              Featured Practice · {featured.level} · {featured.defaultMinutes} min
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--pc-charcoal)] leading-tight">
              {featured.title}
            </h3>
            <p className="text-sm text-[var(--pc-muted)] leading-relaxed max-w-xl">
              {featured.purpose}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <div className="hidden lg:block">
                <PrimaryButton
                  onClick={() => {
                    audioEngine.unlockAudio();
                    setSelectedBreathingId(featured.id);
                    navigate('breathing-setup', { tab: 'practice', id: featured.id });
                  }}
                >
                  <ZenPlayIcon filled className="w-5 h-5" />
                  Begin Setup
                </PrimaryButton>
              </div>
              <CalmButton
                onClick={() => {
                  setSelectedBreathingId(featured.id);
                  navigate('breathing-details', { tab: 'practice', id: featured.id });
                }}
              >
                Instructions
              </CalmButton>
            </div>
          </div>
        </GradientHeroBanner>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SurfaceCard>
            <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)] mb-3">
              Recommended for beginners
            </h3>
            <div className="space-y-2.5">
              {BREATHING_PATTERNS.filter((b) => b.level === 'Beginner')
                .slice(0, 4)
                .map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setSelectedBreathingId(b.id);
                      navigate('breathing-details', { tab: 'practice', id: b.id });
                    }}
                    className="w-full min-h-[56px] flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--pc-border)] hover:bg-[var(--pc-hover)] hover:border-[var(--pc-accent)]/45 transition-colors text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-medium text-[var(--pc-charcoal)]">{b.title}</div>
                      <div className="text-xs text-[var(--pc-muted)]">
                        {b.category} · {b.defaultMinutes} min
                      </div>
                    </div>
                    <ZenBreathIcon className="w-4 h-4 text-[var(--pc-action)] shrink-0" />
                  </button>
                ))}
            </div>
          </SurfaceCard>

          <SurfaceCard>
            <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)] mb-3">
              Recently practiced
            </h3>
            {recentBreathing.length === 0 ? (
              <p className="text-sm text-[var(--pc-muted)]">
                Your recent breathing sessions will appear here after your first practice.
              </p>
            ) : (
              <div className="space-y-2.5">
                {recentBreathing.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-[var(--pc-border)]"
                  >
                    <div>
                      <div className="text-sm font-medium text-[var(--pc-charcoal)]">{s.title}</div>
                      <div className="text-xs text-[var(--pc-muted)] tabular-nums">
                        {s.durationMinutes} min · {new Date(s.completedAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>
        </div>
      </div>
    );
  }

  // Screen 13 — Breathing Exercise Library
  if (view === 'breathing-library') {
    const categories = ['All', 'Calm', 'Focus', 'Sleep', 'Energy', 'Craving Relief'];
    const items = BREATHING_PATTERNS.filter(
      (b) => categoryFilter === 'All' || b.category === categoryFilter
    );

    return (
      <div className="space-y-6">
        <SectionHeading
          title="Breathing Library"
          subtitle="Select any breathing pattern to review rhythm cadence, safety notes, and visual guide."
          onBack={() => navigate('breathing-home', { tab: 'practice' })}
          hideBackOnMobile
        />

        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[var(--pc-mist)] w-fit">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-[var(--pc-surface)] text-[var(--pc-charcoal)] shadow-xs'
                  : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((b) => {
            const isSavedOffline = preferences.offlineSavedIds.includes(b.id);
            const cadence = [
              `${b.timings.inhale}s in`,
              b.timings.hold > 0 ? `${b.timings.hold}s hold` : null,
              `${b.timings.exhale}s out`,
              b.timings.holdAfter > 0 ? `${b.timings.holdAfter}s rest` : null,
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <SurfaceCard interactive key={b.id} className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[var(--pc-muted)]">
                      {b.category} · {b.level} · {b.defaultMinutes} min
                    </span>
                    <button
                      type="button"
                      aria-label={isSavedOffline ? `Remove ${b.title} offline save` : `Save ${b.title} offline`}
                      onClick={() => toggleOfflineSaved(b.id, b.title)}
                      className="inline-flex items-center gap-1 text-xs text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)] min-h-[44px] px-2.5 cursor-pointer"
                    >
                      <ZenBookmarkIcon
                        filled={isSavedOffline}
                        className={`w-4 h-4 ${isSavedOffline ? 'text-[var(--pc-action)]' : ''}`}
                      />
                      <span>{isSavedOffline ? 'Saved offline' : 'Save offline'}</span>
                    </button>
                  </div>
                  <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)] mt-1">
                    {b.title}
                  </h3>
                  <div className="font-mono-tabular text-[11px] text-[var(--pc-cyan-ink)] mt-1">
                    Cadence: {cadence}
                  </div>
                  <p className="text-xs text-[var(--pc-muted)] mt-1.5 leading-relaxed">{b.purpose}</p>
                </div>
                <div className="flex gap-2.5">
                  <PrimaryButton
                    onClick={() => {
                      setSelectedBreathingId(b.id);
                      navigate('breathing-setup', { tab: 'practice', id: b.id });
                    }}
                  >
                    Configure &amp; Start
                  </PrimaryButton>
                  <CalmButton
                    onClick={() => {
                      setSelectedBreathingId(b.id);
                      navigate('breathing-details', { tab: 'practice', id: b.id });
                    }}
                  >
                    Details
                  </CalmButton>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      </div>
    );
  }

  // Screen 14 — Breathing Exercise Details
  if (view === 'breathing-details') {
    const phases = [
      { key: 'inhale', label: 'Inhale', sec: pattern.timings.inhale, color: 'bg-[#1B3B2B] dark:bg-[#D4AF37] text-[#F6F4EE] dark:text-[#0B1F17]' },
      { key: 'hold', label: 'Hold', sec: pattern.timings.hold, color: 'bg-[#B38B32]/30 text-[#14261D] dark:bg-[#2E5742] dark:text-[#F3F1EA]' },
      { key: 'exhale', label: 'Exhale', sec: pattern.timings.exhale, color: 'bg-[#6FA88A]/55 text-[#14261D] dark:bg-[#1E4735] dark:text-[#F3F1EA]' },
      { key: 'rest', label: 'Rest', sec: pattern.timings.holdAfter, color: 'bg-[#C9DACD]/65 text-[#14261D] dark:bg-[#163326] dark:text-[#9BB0A5]' },
    ].filter((p) => p.sec > 0);
    const totalCycle = phases.reduce((sum, p) => sum + p.sec, 0);

    return (
      <div className="space-y-6 max-w-3xl">
        <SectionHeading
          title={pattern.title}
          subtitle={`${pattern.category} · ${pattern.level} · Suggested ${pattern.defaultMinutes} min`}
          onBack={() => navigate('breathing-library', { tab: 'practice' })}
          hideBackOnMobile
        />

        <SurfaceCard className="space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-[var(--pc-charcoal)]">Purpose &amp; Suitability</h3>
            <p className="text-sm text-[var(--pc-muted)] mt-1 leading-relaxed">{pattern.purpose}</p>
            <p className="text-xs text-[var(--pc-muted)] mt-1.5">{pattern.suitability}</p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--pc-mist)]/75 border border-[var(--pc-border)] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--pc-charcoal)]">Cycle Rhythm Preview</span>
              <span className="font-mono-tabular text-[var(--pc-muted)]">{totalCycle}s per cycle</span>
            </div>
            <div className="flex w-full h-8 rounded-xl overflow-hidden gap-1">
              {phases.map((ph) => (
                <div
                  key={ph.key}
                  style={{ flex: ph.sec }}
                  className={`${ph.color} flex items-center justify-center text-[11px] font-medium font-mono-tabular px-1.5 truncate`}
                >
                  {ph.label} {ph.sec}s
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[var(--pc-charcoal)]">Step-by-step instructions</h3>
            <ol className="mt-2 space-y-2 list-decimal list-inside text-sm text-[var(--pc-charcoal)]">
              {pattern.instructions.map((step, i) => (
                <li key={i} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ol>
          </div>

          <div className="p-4 rounded-xl bg-[var(--pc-mist)]/65 border border-[var(--pc-border)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--pc-charcoal)]">
              <ZenAlertIcon className="w-5 h-5 text-[var(--pc-accent)]" />
              <span>Safety &amp; Limitations</span>
            </div>
            <p className="text-xs text-[var(--pc-muted)] leading-relaxed">{pattern.safetyNote}</p>
            <p className="text-xs text-[var(--pc-muted)] leading-relaxed">{pattern.limitations}</p>
          </div>

          <div className="hidden lg:flex flex-wrap gap-3 pt-1">
            <PrimaryButton onClick={() => navigate('breathing-setup', { tab: 'practice', id: pattern.id })}>
              Start Exercise Setup
            </PrimaryButton>
            <CalmButton onClick={() => navigate('breathing-library', { tab: 'practice' })}>
              Choose Another
            </CalmButton>
          </div>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 15 — Breathing Session Setup
  if (view === 'breathing-setup') {
    return (
      <div className="space-y-6 max-w-3xl">
        <SectionHeading
          title={`Prepare: ${pattern.title}`}
          subtitle="Adjust duration, visual animation guide, spoken coaching, soundscape, and no-hold comfort."
          onBack={() => navigate('breathing-details', { tab: 'practice', id: pattern.id })}
          hideBackOnMobile
        />

        <SurfaceCard className="space-y-6">
          <div>
            <div className="text-sm font-medium text-[var(--pc-charcoal)] mb-2.5">Duration</div>
            <div className="flex flex-wrap gap-2">
              {[1, 3, 5, 10, 15].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDurationMinutes(m)}
                  aria-pressed={durationMinutes === m}
                  className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-medium cursor-pointer transition-colors ${
                    durationMinutes === m
                      ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                      : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]'
                  }`}
                >
                  {m} min
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-sm font-medium text-[var(--pc-charcoal)] mb-2.5">
              Breathing Visual Style
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {VISUAL_MODES.map((vm) => {
                const active = breathingVisual === vm.id;
                return (
                  <button
                    key={vm.id}
                    type="button"
                    onClick={() => setBreathingVisual(vm.id)}
                    aria-pressed={active}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--pc-action)] bg-[var(--pc-active-card)]'
                        : 'border-[var(--pc-border)] hover:bg-[var(--pc-hover)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-[var(--pc-charcoal)]">{vm.label}</span>
                      {active && <ZenCheckIcon className="w-5 h-5 text-[var(--pc-action)]" />}
                    </div>
                    <div className="text-xs text-[var(--pc-muted)] mt-1">{vm.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-sm font-medium text-[var(--pc-charcoal)] mb-2.5">
              Audio Guidance Mode
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: 'voice-chime', label: 'Neural Voice + Chimes' },
                  { id: 'chime', label: 'Soft Chimes Only' },
                  { id: 'silent', label: 'Silent Visual Only' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={audioMode === opt.id}
                  onClick={() => setAudioMode(opt.id)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                    audioMode === opt.id
                      ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                      : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--pc-border)] pt-2">
            <ToggleSwitch
              label="No-hold comfort mode"
              description="Skip breath holds for continuous, gentle inhale and exhale pacing"
              checked={noHoldMode}
              onChange={setNoHoldMode}
            />
          </div>

          <div>
            <label
              htmlFor="breathing-bg-sound"
              className="block text-sm font-medium text-[var(--pc-charcoal)] mb-1.5"
            >
              Optional background soundscape
            </label>
            <select
              id="breathing-bg-sound"
              value={bgSound}
              onChange={(e) => setBgSound(e.target.value as SoundSourceId | 'none')}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm text-[var(--pc-charcoal)]"
            >
              <option value="none">Silence (cues only)</option>
              {SOUND_TRACKS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden lg:block">
            <PrimaryButton
              fullWidth
              onClick={() => {
                audioEngine.unlockAudio();
                navigate('breathing-active', { tab: 'practice', id: pattern.id });
              }}
            >
              <ZenPlayIcon filled className="w-5 h-5" />
              Begin Breathing Session
            </PrimaryButton>
          </div>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 16 — Active Breathing Session (intro 3s -> active -> outro 4.5s)
  if (view === 'breathing-active') {
    const remainingTotal = Math.max(0, totalSeconds - elapsedSeconds);
    const sessionProgressPct = Math.min(100, (elapsedSeconds / totalSeconds) * 100);
    const isIntro = sessionStage === 'intro';
    const isOutro = sessionStage === 'outro';
    const breathIntensity = isIntro
      ? 0.25
      : isOutro
      ? 0.65
      : computeBreathVisualIntensity(phaseState.phase, phaseState.progress01);

    const displayOverride = isIntro
      ? {
          centerText: String(Math.max(1, Math.ceil(introRemaining))),
          subLabel: 'Settle in',
          bloom01: 0.14,
        }
      : isOutro
      ? {
          centerText: '✓',
          subLabel: 'Well done',
          bloom01: 0.92,
        }
      : undefined;

    return (
      <ImmersiveSessionShell
        paletteId="breath"
        breathIntensity={breathIntensity}
        energy={isRunning && !isOutro ? 0.55 : 0.2}
        paused={!isRunning && sessionStage === 'active'}
        reducedMotion={preferences.accessibility.reducedMotion}
        onBack={() => {
          audioEngine.stopAll();
          navigate('breathing-setup', { tab: 'practice', id: pattern.id });
        }}
        dataAttributes={{
          'data-breathing-stage': sessionStage,
          'data-breathing-phase': isIntro ? 'intro' : isOutro ? 'outro' : phaseState.phase,
          'data-breathing-visual': effectiveVisual,
        }}
        topCenter={
          <div className="space-y-1">
            <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-white/85 leading-tight line-clamp-2">
              {isIntro
                ? `Prepare · ${pattern.title}`
                : isOutro
                ? `Closing · ${pattern.title}`
                : `Cycle ${phaseState.cycleNumber} · ${pattern.title}${noHoldMode ? ' (No-Hold)' : ''}`}
            </div>
            <div className="w-full max-w-[200px] mx-auto h-1 rounded-full bg-white/25 overflow-hidden">
              <div
                className="h-full bg-white transition-all duration-300 rounded-full"
                style={{ width: `${isOutro ? 100 : sessionProgressPct}%` }}
              />
            </div>
          </div>
        }
        topRight={
          <div className="font-mono-tabular text-sm font-semibold px-3.5 py-2 rounded-full bg-black/28 border border-white/20 text-white">
            {isIntro
              ? `00:0${Math.max(1, Math.ceil(introRemaining))}`
              : isOutro
              ? 'Done'
              : formatTimeMMSS(remainingTotal)}
          </div>
        }
        bottomControls={
          <div className="w-full max-w-2xl flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {isIntro && (
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlockAudio();
                  setSessionStage('active');
                  setSessionResetKey((k) => k + 1);
                }}
                className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[48px] px-5 sm:px-6 py-2 rounded-full bg-white text-[#14261D] font-semibold text-sm shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-transform cursor-pointer"
              >
                <ZenPlayIcon filled className="w-5 h-5" />
                Begin Now
              </button>
            )}

            {isOutro && (
              <button
                type="button"
                onClick={finalizeToComplete}
                className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[48px] px-5 sm:px-6 py-2 rounded-full bg-white text-[#14261D] font-semibold text-sm shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-transform cursor-pointer"
              >
                <ZenDawnStarIcon className="w-5 h-5" />
                View Encouragement Plan
              </button>
            )}

            {sessionStage === 'active' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlockAudio();
                    setIsRunning((r) => !r);
                  }}
                  className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[48px] px-5 sm:px-6 py-2 rounded-full bg-white text-[#14261D] font-semibold text-sm shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-transform cursor-pointer"
                >
                  {isRunning ? <ZenPauseIcon className="w-5 h-5" /> : <ZenPlayIcon filled className="w-5 h-5" />}
                  {isRunning ? 'Pause' : 'Resume'}
                </button>

                <button
                  type="button"
                  onClick={() => beginOutroPhase(true)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[48px] px-4 py-2 rounded-full bg-black/32 hover:bg-black/48 border border-white/20 text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  <ZenStopIcon className="w-4 h-4" />
                  Finish
                </button>
              </>
            )}

            {!isOutro && !preferences.accessibility.reducedMotion && (
              <div className="flex items-center gap-0.5 p-0.5 rounded-full bg-black/32 border border-white/15">
                {(
                  [
                    { id: 'sphere', label: 'Rose' },
                    { id: 'circle', label: 'Ensō' },
                    { id: 'wave', label: 'Wave' },
                    { id: 'light', label: 'Lantern' },
                  ] as const
                ).map((m) => {
                  const active = breathingVisual === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setBreathingVisual(m.id)}
                      className={`min-h-[44px] px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                        active ? 'bg-white text-[#14261D]' : 'text-white/85 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            )}

            {!isOutro && (
              <>
                <button
                  type="button"
                  aria-pressed={preferences.audio.spatial8DEnabled}
                  onClick={() => {
                    audioEngine.unlockAudio();
                    setSpatial8DEnabled(!preferences.audio.spatial8DEnabled);
                  }}
                  className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                    preferences.audio.spatial8DEnabled
                      ? 'bg-white text-[#14261D] border-white'
                      : 'bg-black/32 hover:bg-black/48 text-white border-white/20'
                  }`}
                >
                  <ZenHeadphonesIcon
                    className="w-4 h-4"
                    animated={preferences.audio.spatial8DEnabled && isRunning}
                  />
                  {preferences.audio.spatial8DEnabled ? '8D On' : '8D Off'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlockAudio();
                    setAudioMode((m) =>
                      m === 'voice-chime' ? 'chime' : m === 'chime' ? 'silent' : 'voice-chime'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-1.5 rounded-full bg-black/32 hover:bg-black/48 border border-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  {audioMode === 'silent' ? (
                    <ZenVolumeOffIcon className="w-4 h-4" />
                  ) : (
                    <ZenVolumeOnIcon className="w-4 h-4" />
                  )}
                  {audioMode === 'voice-chime'
                    ? 'Voice + Chimes'
                    : audioMode === 'chime'
                    ? 'Chimes'
                    : 'Muted'}
                </button>
              </>
            )}
          </div>
        }
        footerNote={
          isIntro
            ? `Rhythm ahead: ${cadenceLabel}`
            : isOutro
            ? 'Gently transitioning to your encouragement plan'
            : preferences.audio.haptics && hapticPulse
            ? 'Gentle haptic pulse cue active · Tap screen for controls'
            : 'Breathe naturally · Stop immediately if you notice any discomfort'
        }
      >
        <div className="relative flex flex-col items-center justify-center text-center max-w-lg mx-auto">
          <BreathworkVisualizer
            pattern={pattern}
            visualMode={effectiveVisual}
            isRunning={isRunning && sessionStage === 'active'}
            noHoldMode={noHoldMode}
            elapsedAnchorSeconds={elapsedSeconds}
            resetToken={`${pattern.id}-${sessionResetKey}-${noHoldMode}-${sessionStage}`}
            displayOverride={displayOverride}
          />

          <div className="relative z-10 mt-2.5 sm:mt-5 space-y-1 sm:space-y-2" aria-live="polite">
            <motion.div
              key={isIntro ? 'stage-intro' : isOutro ? 'stage-outro' : phaseState.label}
              initial={{ opacity: 0.72, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="font-display text-3xl sm:text-5xl font-medium text-white tracking-tight leading-tight drop-shadow-[0_2px_12px_rgba(6,24,18,0.7)]"
            >
              {isIntro ? (
                <>
                  Settle in{' '}
                  <span className="font-mono-tabular text-xl sm:text-3xl font-normal opacity-90">
                    ({Math.max(1, Math.ceil(introRemaining))}s)
                  </span>
                </>
              ) : isOutro ? (
                encouragementPlan.headline
              ) : (
                <>
                  {phaseState.label}{' '}
                  <span className="font-mono-tabular text-xl sm:text-3xl font-normal opacity-90">
                    ({phaseState.phaseRemaining}s)
                  </span>
                </>
              )}
            </motion.div>
            <p className="text-xs sm:text-base text-white/90 max-w-sm mx-auto leading-snug sm:leading-relaxed">
              {isIntro
                ? 'Soften your shoulders, unclench your jaw, and let your eyes rest.'
                : isOutro
                ? 'Let your breath return naturally. Notice any quiet shift in your body.'
                : phaseState.instruction}
            </p>
          </div>
        </div>
      </ImmersiveSessionShell>
    );
  }

  // Screen 17 — Breathing Session Complete + Personalized 3-Step Encouragement Plan
  if (view === 'breathing-complete') {
    return (
      <div className="max-w-xl mx-auto space-y-5">
        <SurfaceCard padding="lg" className="text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--pc-accent-soft)] text-[var(--pc-accent)] flex items-center justify-center">
            <ZenDawnStarIcon className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--pc-accent)]">
              {encouragementPlan.milestoneBadge}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--pc-charcoal)]">
              {encouragementPlan.headline}
            </h2>
            <p className="text-sm text-[var(--pc-muted)] leading-relaxed max-w-md mx-auto">
              {encouragementPlan.praise}
            </p>
          </div>

          {/* 3-Stat Tabular Summary */}
          <div className="grid grid-cols-3 gap-2 pt-2">
            <div className="rounded-xl bg-[var(--pc-mist)]/75 border border-[var(--pc-border)] p-3">
              <div className="font-mono-tabular text-xl font-semibold text-[var(--pc-charcoal)]">
                {lastCompletedMinutes}m
              </div>
              <div className="text-[11px] text-[var(--pc-muted)] mt-0.5">Duration</div>
            </div>
            <div className="rounded-xl bg-[var(--pc-mist)]/75 border border-[var(--pc-border)] p-3">
              <div className="font-mono-tabular text-xl font-semibold text-[var(--pc-charcoal)]">
                {lastCompletedCycles}
              </div>
              <div className="text-[11px] text-[var(--pc-muted)] mt-0.5">
                {lastCompletedCycles === 1 ? 'Cycle' : 'Cycles'}
              </div>
            </div>
            <div className="rounded-xl bg-[var(--pc-mist)]/75 border border-[var(--pc-border)] p-3">
              <div className="font-mono-tabular text-xl font-semibold text-[var(--pc-charcoal)]">
                {Math.max(1, totalBreathingSessionsCount)}
              </div>
              <div className="text-[11px] text-[var(--pc-muted)] mt-0.5">Sessions</div>
            </div>
          </div>

          {/* Optional 1-Tap Post-Session Feeling Check-in */}
          <div className="text-left pt-2 space-y-2">
            <div className="text-xs font-semibold text-[var(--pc-charcoal)]">
              How do you feel right now? <span className="font-normal text-[var(--pc-muted)]">(optional)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {POST_FEELING_OPTIONS.map((opt) => {
                const active = postFeeling === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPostFeeling(active ? null : opt)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                        : 'bg-[var(--pc-surface)] text-[var(--pc-charcoal)] border-[var(--pc-border)] hover:bg-[var(--pc-hover)]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        </SurfaceCard>

        {/* 3-Step Encouragement Plan */}
        <SurfaceCard className="space-y-4">
          <div className="space-y-1">
            <h3 className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]">
              Your Encouragement Plan
            </h3>
            <p className="text-xs text-[var(--pc-muted)] leading-relaxed">
              {encouragementPlan.closingNote}
            </p>
          </div>

          <div className="space-y-3">
            {encouragementPlan.steps.map((step, idx) => (
              <div
                key={step.windowLabel}
                className="rounded-xl border border-[var(--pc-border)] bg-[var(--pc-mist)]/50 p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--pc-accent)]">
                    {step.windowLabel}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[var(--pc-muted)]">
                    Step {idx + 1}/3
                  </span>
                </div>
                <div className="text-sm font-semibold text-[var(--pc-charcoal)]">{step.title}</div>
                <p className="text-xs text-[var(--pc-muted)] leading-relaxed">{step.description}</p>
                {idx === 2 && (
                  <div className="pt-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.unlockAudio();
                        setSelectedBreathingId(encouragementPlan.nextSuggestion.id);
                        setDurationMinutes(encouragementPlan.nextSuggestion.durationMinutes);
                        navigate('breathing-setup', {
                          tab: 'practice',
                          id: encouragementPlan.nextSuggestion.id,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] hover:border-[var(--pc-accent)]/50 text-xs font-semibold text-[var(--pc-charcoal)] cursor-pointer transition-colors"
                    >
                      <ZenPlayIcon filled className="w-3.5 h-3.5 text-[var(--pc-accent)]" />
                      <span>Prepare {encouragementPlan.nextSuggestion.title}</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </SurfaceCard>

        <SurfaceCard className="space-y-4">
          <TextAreaField
            label="Optional reflection (saved privately to your journal)"
            rows={3}
            placeholder="e.g., My jaw softened after the second cycle..."
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
          />

          <div className="hidden lg:flex gap-3">
            <PrimaryButton fullWidth onClick={handleSaveBreathComplete}>
              {reflection.trim() || postFeeling ? 'Save & Return Home' : 'Return Home'}
            </PrimaryButton>
            <SecondaryButton
              fullWidth
              onClick={() => {
                audioEngine.unlockAudio();
                navigate('breathing-active', { tab: 'practice', id: pattern.id });
              }}
            >
              <ZenRotateBackIcon className="w-5 h-5" />
              Repeat Session
            </SecondaryButton>
          </div>
        </SurfaceCard>
      </div>
    );
  }

  return null;
};
