import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MEDITATION_SESSIONS, SANCTUARY_IMAGES } from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import { MeditationCategory } from '../../types/wellness';
import { audioEngine } from '../../utils/audioEngine';
import { useMediaSession } from '../../utils/mobileBridge';
import { formatTimeMMSS } from '../../utils/wellnessLogic';
import { ImmersiveSessionShell } from '../visuals/ImmersiveSessionShell';
import {
  ATMOSPHERE_TONES,
  EditorialPosterCard,
  FullBleedStageBackdrop,
} from '../ui/EditorialPrimitives';
import {
  CalmButton,
  PrimaryButton,
  ResilientImage,
  SecondaryButton,
  SectionHeading,
  SurfaceCard,
} from '../ui/Primitives';
import {
  ZenBookmarkIcon,
  ZenBowlIcon,
  ZenHeadphonesIcon,
  ZenHeartIcon,
  ZenPauseIcon,
  ZenPlayIcon,
  ZenStopIcon,
  ZenTranscriptIcon,
  ZenVolumeOffIcon,
  ZenVolumeOnIcon,
} from '../ui/ZenIcons';

const MEDITATION_CATEGORIES: MeditationCategory[] = [
  'Relaxation',
  'Focus',
  'Mindfulness',
  'Loving-Kindness',
  'Body Scan',
  'Silent Meditation',
];

export const MeditationStudio: React.FC = () => {
  const {
    view,
    navigate,
    preferences,
    selectedMeditationId,
    setSelectedMeditationId,
    toggleOfflineSaved,
    toggleFavorite,
    recordRecentActivity,
    completedSessions,
    recordCompletedSession,
    setSpatial8DEnabled,
    showToast,
  } = useWellness();

  const [categoryFilter, setCategoryFilter] = useState<MeditationCategory | 'All'>('All');
  const [previewPlaying, setPreviewPlaying] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(300);
  const [showTranscript, setShowTranscript] = useState<boolean>(
    preferences.accessibility.audioTranscripts
  );
  const [voiceNarration, setVoiceNarration] = useState<boolean>(preferences.audio.voiceGuidance);
  const [activePromptIdx, setActivePromptIdx] = useState<number>(0);
  const lastSpokenIdxRef = useRef<number>(-1);
  const hasObservedPositiveSecondsRef = useRef<boolean>(false);
  const completedThisRunRef = useRef<boolean>(false);
  const volumeRef = useRef<number>(preferences.audio.defaultVolume);
  volumeRef.current = preferences.audio.defaultVolume;

  const session =
    MEDITATION_SESSIONS.find((m) => m.id === selectedMeditationId) || MEDITATION_SESSIONS[0];
  const favIds = preferences.favoriteIds || [];

  useEffect(() => {
    if (view !== 'meditation-details' && previewPlaying) {
      audioEngine.fadeOutAndStop(0.2);
      setPreviewPlaying(false);
    }
  }, [view, previewPlaying]);

  useEffect(() => {
    if (view !== 'meditation-active') {
      hasObservedPositiveSecondsRef.current = false;
      completedThisRunRef.current = false;
      return;
    }
    const total = Math.max(1, session.durationMinutes * 60);
    hasObservedPositiveSecondsRef.current = false;
    completedThisRunRef.current = false;
    setSecondsLeft(total);
    setIsPaused(false);
    setActivePromptIdx(0);
    lastSpokenIdxRef.current = -1;
    recordRecentActivity({
      id: session.id,
      kind: 'Meditation',
      title: session.title,
      subtitle: `${session.category} · ${session.durationMinutes} min`,
      targetView: 'meditation-details',
      targetId: session.id,
    });
    if (voiceNarration && preferences.audio.neuralVoiceEnabled) {
      audioEngine.prefetchPhrases(session.transcript, preferences.audio.voiceId);
    }
    audioEngine.playMix({
      primaryId: session.ambientSoundId,
      primaryVolume: 0.45,
      masterVolume: volumeRef.current,
    });
    return () => {
      hasObservedPositiveSecondsRef.current = false;
      audioEngine.stopAll();
    };
  }, [
    view,
    session.id,
    preferences.audio.neuralVoiceEnabled,
    preferences.audio.voiceId,
  ]);

  // Speak reflection prompt gently when advancing
  useEffect(() => {
    if (view !== 'meditation-active' || isPaused || !voiceNarration) {
      if (isPaused || !voiceNarration) audioEngine.stopSpeech();
      return;
    }
    if (lastSpokenIdxRef.current !== activePromptIdx) {
      lastSpokenIdxRef.current = activePromptIdx;
      const line = session.transcript[activePromptIdx];
      if (line) {
        audioEngine.speakGuidance(line, volumeRef.current);
      }
    }
  }, [
    view,
    isPaused,
    voiceNarration,
    activePromptIdx,
    session.transcript,
  ]);

  useEffect(() => {
    if (view !== 'meditation-active' || isPaused) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [view, isPaused]);

  useEffect(() => {
    if (view !== 'meditation-active' || completedThisRunRef.current) {
      return;
    }
    if (secondsLeft > 0) {
      hasObservedPositiveSecondsRef.current = true;
    }
    const total = Math.max(1, session.durationMinutes * 60);
    const elapsed = Math.max(0, total - secondsLeft);
    const promptStep = Math.floor((elapsed / total) * session.transcript.length);
    const clampedIdx = Math.min(session.transcript.length - 1, Math.max(0, promptStep));
    if (clampedIdx !== activePromptIdx) {
      setActivePromptIdx(clampedIdx);
    }
    if (secondsLeft === 3 && !isPaused && hasObservedPositiveSecondsRef.current) {
      audioEngine.beginMasterFadeOut(2.8);
    }
    if (secondsLeft <= 0 && !isPaused && hasObservedPositiveSecondsRef.current) {
      completedThisRunRef.current = true;
      hasObservedPositiveSecondsRef.current = false;
      audioEngine.fadeOutAndStop(0.25);
      recordCompletedSession('Meditation', session.title, session.durationMinutes);
      showToast(`Completed ${session.title}.`, 'success');
      navigate('meditation-home', { tab: 'practice' });
    }
  }, [view, isPaused, secondsLeft, activePromptIdx, session, navigate, recordCompletedSession, showToast]);

  useMediaSession({
    active: view === 'meditation-active',
    isPlaying: view === 'meditation-active' && !isPaused,
    title: session.title,
    artist: session.instructor,
    album: `Udo Meditation · ${session.category}`,
    onPlay: () => {
      audioEngine.unlockAudio();
      audioEngine.playMix({
        primaryId: session.ambientSoundId,
        primaryVolume: 0.45,
        masterVolume: preferences.audio.defaultVolume,
      });
      setIsPaused(false);
    },
    onPause: () => {
      audioEngine.stopAll();
      setIsPaused(true);
    },
    onStop: () => {
      audioEngine.stopAll();
      navigate('meditation-details', { tab: 'practice', id: session.id });
    },
  });

  const togglePreviewSoundscape = () => {
    audioEngine.unlockAudio();
    if (previewPlaying) {
      audioEngine.stopAll();
      setPreviewPlaying(false);
    } else {
      audioEngine.playMix({
        primaryId: session.ambientSoundId,
        primaryVolume: 0.45,
        masterVolume: preferences.audio.defaultVolume,
      });
      setPreviewPlaying(true);
    }
  };

  useMobileThumbBar(
    view === 'meditation-home' || view === 'meditation-library'
      ? {
          back: {
            label: 'Back',
            onClick: () =>
              navigate(
                view === 'meditation-library' ? 'meditation-home' : 'practice-hub',
                { tab: 'practice' }
              ),
          },
          primary: {
            label: 'Begin Featured',
            icon: <ZenPlayIcon filled className="w-4 h-4" />,
            onClick: () => {
              const firstVisible =
                MEDITATION_SESSIONS.find(
                  (m) => categoryFilter === 'All' || m.category === categoryFilter
                ) || session;
              audioEngine.unlockAudio();
              setSelectedMeditationId(firstVisible.id);
              navigate('meditation-active', { tab: 'practice', id: firstVisible.id });
            },
          },
        }
      : view === 'meditation-details'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('meditation-home', { tab: 'practice' }),
          },
          secondary: {
            label: previewPlaying ? 'Stop Preview' : 'Preview Audio',
            icon: <ZenBowlIcon className="w-4 h-4" />,
            onClick: togglePreviewSoundscape,
          },
          primary: {
            label: 'Begin Meditation',
            icon: <ZenPlayIcon filled className="w-4 h-4" />,
            onClick: () => {
              audioEngine.unlockAudio();
              audioEngine.stopAll();
              setPreviewPlaying(false);
              navigate('meditation-active', { tab: 'practice', id: session.id });
            },
          },
        }
      : null
  );

  // Screen 24 & 25 — Meditation Hub / Topic Library (unified editorial topic tabs inspired by Zen Meditate screen)
  if (view === 'meditation-home' || view === 'meditation-library') {
    const items = MEDITATION_SESSIONS.filter(
      (m) => categoryFilter === 'All' || m.category === categoryFilter
    );
    const recentMed = completedSessions.filter((s) => s.studio === 'Meditation').slice(0, 3);

    return (
      <div className="space-y-6">
        <div
          className={`-mx-4 sm:-mx-8 -mt-6 px-4 sm:px-8 pt-6 pb-3 ${ATMOSPHERE_TONES.sage.backdropWash}`}
        >
          <SectionHeading
            title="Meditation Studio"
            subtitle="Choose a mindful focus below — gentle voice prompts, body scans, loving-kindness, and silent bells."
            onBack={() =>
              navigate(
                view === 'meditation-library' ? 'meditation-home' : 'practice-hub',
                { tab: 'practice' }
              )
            }
          />

          {/* Horizontal Topic Filter Tabs */}
          <div
            role="tablist"
            aria-label="Meditation topics"
            className="flex items-center gap-1 overflow-x-auto pb-1 mt-4 border-b border-[var(--pc-border)]"
          >
            {(['All', ...MEDITATION_CATEGORIES] as const).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setCategoryFilter(cat)}
                  className={`relative min-h-[44px] px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'text-[var(--pc-charcoal)]'
                      : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
                  }`}
                >
                  <span>{cat}</span>
                  {active && (
                    <span
                      className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[var(--pc-action)]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Full-Bleed Blended Meditation Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {items.map((m, idx) => (
            <EditorialPosterCard
              key={m.id}
              image={idx % 2 === 0 ? SANCTUARY_IMAGES.meditation : SANCTUARY_IMAGES.welcome}
              imageAlt={m.title}
              metadata={`${m.category} · ${m.level}`}
              title={m.title}
              subtitle={m.description}
              actionLabel={`${m.durationMinutes} min`}
              authorLabel={`by ${m.instructor}`}
              tone={idx % 2 === 0 ? 'sage' : 'twilight'}
              isFavorite={favIds.includes(m.id)}
              onToggleFavorite={() => toggleFavorite(m.id, m.title)}
              onAction={() => {
                setSelectedMeditationId(m.id);
                navigate('meditation-details', { tab: 'practice', id: m.id });
              }}
            />
          ))}
        </div>

        {recentMed.length > 0 && (
          <SurfaceCard className="space-y-3">
            <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)]">
              Recently completed meditations
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {recentMed.map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-xl border border-[var(--pc-border)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--pc-charcoal)] truncate">
                      {m.title}
                    </div>
                    <div className="text-xs text-[var(--pc-muted)] tabular-nums">
                      {m.durationMinutes} min · {new Date(m.completedAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>
        )}
      </div>
    );
  }

  // Screen 26 — Meditation Details
  if (view === 'meditation-details') {
    const isSavedOffline = preferences.offlineSavedIds.includes(session.id);
    const isFavorite = favIds.includes(session.id);

    return (
      <div className="space-y-6 max-w-3xl">
        <SectionHeading
          title={session.title}
          subtitle={`${session.category} · ${session.durationMinutes} min · by ${session.instructor}`}
          onBack={() => navigate('meditation-home', { tab: 'practice' })}
          action={
            <div className="flex items-center gap-2">
              <SecondaryButton onClick={() => toggleFavorite(session.id, session.title)}>
                <ZenHeartIcon
                  filled={isFavorite}
                  className={`w-5 h-5 ${isFavorite ? 'text-[var(--pc-accent)]' : ''}`}
                />
                {isFavorite ? 'Favorited' : 'Favorite'}
              </SecondaryButton>
              <CalmButton onClick={() => toggleOfflineSaved(session.id, session.title)}>
                <ZenBookmarkIcon
                  filled={isSavedOffline}
                  className={`w-5 h-5 ${isSavedOffline ? 'text-[var(--pc-action)]' : ''}`}
                />
                {isSavedOffline ? 'Offline Ready' : 'Save Offline'}
              </CalmButton>
            </div>
          }
        />

        <SurfaceCard padding="none" elevated className="overflow-hidden">
          <div className="relative h-72 sm:h-80 overflow-hidden">
            <ResilientImage
              src={SANCTUARY_IMAGES.meditation}
              alt={session.title}
              className="w-full h-full object-cover"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[var(--pc-surface)] via-[var(--pc-surface)]/45 to-transparent"
              aria-hidden="true"
            />
          </div>
          <div className="p-6 space-y-5">
            <p className="text-sm sm:text-base text-[var(--pc-muted)] leading-relaxed">
              {session.description}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <PrimaryButton
                onClick={() => {
                  audioEngine.unlockAudio();
                  audioEngine.stopAll();
                  setPreviewPlaying(false);
                  navigate('meditation-active', { tab: 'practice', id: session.id });
                }}
              >
                <ZenPlayIcon filled className="w-5 h-5" />
                Begin Meditation
              </PrimaryButton>
              <SecondaryButton onClick={togglePreviewSoundscape}>
                <ZenBowlIcon className="w-5 h-5" />
                {previewPlaying ? 'Stop Audio Preview' : 'Preview Soundscape'}
              </SecondaryButton>
            </div>
          </div>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 27 — Active Meditation (Zero-Distraction Full-Screen WebGL Liquid Stage)
  if (view === 'meditation-active') {
    const total = session.durationMinutes * 60;
    const elapsed = Math.max(0, total - secondsLeft);
    const pct = Math.min(100, (elapsed / Math.max(1, total)) * 100);

    return (
      <ImmersiveSessionShell
        paletteId="meditation"
        breathIntensity={isPaused ? 0.3 : 0.62}
        energy={isPaused ? 0.15 : 0.4}
        paused={isPaused}
        reducedMotion={preferences.accessibility.reducedMotion}
        stageBackdrop={
          <FullBleedStageBackdrop
            image={SANCTUARY_IMAGES.meditation}
            alt={session.title}
            heightClass="h-[58dvh] sm:h-[64dvh]"
          />
        }
        onBack={() => {
          audioEngine.stopAll();
          navigate('meditation-details', { tab: 'practice', id: session.id });
        }}
        topCenter={
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-white/80 truncate">
              {session.category} · {session.instructor}
            </div>
            <div className="w-full max-w-[200px] mx-auto h-1 rounded-full bg-white/25 overflow-hidden">
              <div
                className="h-full bg-white transition-all duration-300 rounded-full"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        }
        topRight={
          <div className="font-mono-tabular text-sm font-semibold px-3.5 py-2 rounded-full bg-black/28 border border-white/20 text-white">
            {formatTimeMMSS(secondsLeft)}
          </div>
        }
        bottomControls={
          <div className="w-full max-w-2xl flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                audioEngine.unlockAudio();
                if (isPaused) {
                  audioEngine.playMix({
                    primaryId: session.ambientSoundId,
                    primaryVolume: 0.45,
                    masterVolume: preferences.audio.defaultVolume,
                  });
                } else {
                  audioEngine.stopAll();
                }
                setIsPaused((p) => !p);
              }}
              className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[48px] px-5 sm:px-6 py-2 rounded-full bg-white text-[#16133B] font-semibold text-sm shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-transform cursor-pointer"
            >
              {isPaused ? (
                <ZenPlayIcon filled className="w-5 h-5" />
              ) : (
                <ZenPauseIcon className="w-5 h-5" />
              )}
              {isPaused ? 'Resume' : 'Pause'}
            </button>

            <button
              type="button"
              onClick={() => {
                audioEngine.stopAll();
                const mins = Math.max(1, Math.round(elapsed / 60));
                recordCompletedSession('Meditation', session.title, mins);
                showToast(`Saved ${mins} min of meditation.`, 'success');
                navigate('meditation-home', { tab: 'practice' });
              }}
              className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[48px] px-4 py-2 rounded-full bg-black/32 hover:bg-black/48 border border-white/20 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <ZenStopIcon className="w-4 h-4" />
              End Session
            </button>

            <button
              type="button"
              onClick={() => {
                audioEngine.unlockAudio();
                setVoiceNarration((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-1.5 rounded-full bg-black/32 hover:bg-black/48 border border-white/20 text-white text-xs font-semibold cursor-pointer"
            >
              {voiceNarration ? (
                <ZenVolumeOnIcon className="w-4 h-4" />
              ) : (
                <ZenVolumeOffIcon className="w-4 h-4" />
              )}
              {voiceNarration ? 'Voice On' : 'Voice Muted'}
            </button>

            <button
              type="button"
              aria-pressed={preferences.audio.spatial8DEnabled}
              onClick={() => {
                audioEngine.unlockAudio();
                setSpatial8DEnabled(!preferences.audio.spatial8DEnabled);
              }}
              className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                preferences.audio.spatial8DEnabled
                  ? 'bg-white text-[#16133B] border-white'
                  : 'bg-black/32 hover:bg-black/48 text-white border-white/20'
              }`}
            >
              <ZenHeadphonesIcon className="w-4 h-4" animated={preferences.audio.spatial8DEnabled && !isPaused} />
              {preferences.audio.spatial8DEnabled ? '8D On' : '8D Off'}
            </button>

            <button
              type="button"
              onClick={() => setShowTranscript((t) => !t)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-1.5 rounded-full bg-black/32 hover:bg-black/48 border border-white/20 text-white text-xs font-semibold cursor-pointer"
            >
              <ZenTranscriptIcon className="w-4 h-4" />
              {showTranscript ? 'Hide Text' : 'Captions'}
            </button>
          </div>
        }
        footerNote="Controls fade gently so your awareness rests in the session"
      >
        <div className="flex flex-col items-center justify-center text-center max-w-xl mx-auto space-y-3 sm:space-y-6 pt-[4dvh] sm:pt-[18dvh] pb-1">
          {/* Luminous subtle sound emblem without rigid box */}
          <div
            className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-black/28 border border-white/25 flex items-center justify-center shadow-lg ${
              !isPaused && !preferences.accessibility.reducedMotion ? 'udo-liquid-float' : ''
            }`}
          >
            <ZenBowlIcon className="w-7 h-7 sm:w-8 sm:h-8 text-white" animated={!isPaused} />
          </div>

          <div className="space-y-2.5 sm:space-y-4">
            <h2 className="font-display text-2xl sm:text-4xl font-semibold text-white drop-shadow-md leading-tight">
              {session.title}
            </h2>

            {showTranscript && (
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={activePromptIdx}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.28 }}
                  className="font-display text-lg sm:text-2xl text-white/95 leading-snug sm:leading-relaxed max-w-lg mx-auto"
                >
                  “{session.transcript[activePromptIdx] || session.transcript[0]}”
                </motion.p>
              </AnimatePresence>
            )}
          </div>
        </div>
      </ImmersiveSessionShell>
    );
  }

  return null;
};
