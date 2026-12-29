import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SANCTUARY_IMAGES, YOGA_PROGRAMMES } from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import { YogaStyle } from '../../types/wellness';
import { audioEngine } from '../../utils/audioEngine';
import { useMediaSession } from '../../utils/mobileBridge';
import { formatTimeMMSS } from '../../utils/wellnessLogic';
import { ImmersiveSessionShell } from '../visuals/ImmersiveSessionShell';
import { FullBleedStageBackdrop, GradientHeroBanner } from '../ui/EditorialPrimitives';
import {
  CalmButton,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  SurfaceCard,
  TextAreaField,
} from '../ui/Primitives';
import {
  ZenBookmarkIcon,
  ZenCheckIcon,
  ZenChevronLeftIcon,
  ZenChevronRightIcon,
  ZenDawnStarIcon,
  ZenPauseIcon,
  ZenPlayIcon,
  ZenShieldAlertIcon,
  ZenSproutIcon,
  ZenVolumeOffIcon,
  ZenVolumeOnIcon,
  ZenYogaIcon,
} from '../ui/ZenIcons';
import { YogaPostureArt } from './YogaPostureArt';

const YOGA_STYLES: { style: YogaStyle; note: string }[] = [
  { style: 'Hatha', note: 'Grounded foundational alignment and unhurried holds.' },
  { style: 'Restorative', note: 'Supported relaxation using pillows and cushions.' },
  { style: 'Chair Yoga', note: 'Accessible seated mobility without getting onto the floor.' },
  { style: 'Vinyasa', note: 'Breath-linked flowing transitions at a steady pace.' },
  { style: 'Yin', note: 'Quiet longer holds inviting gentle release.' },
];

export const YogaStudio: React.FC = () => {
  const {
    view,
    navigate,
    preferences,
    selectedYogaId,
    setSelectedYogaId,
    toggleOfflineSaved,
    recordCompletedSession,
    addJournalEntry,
    showToast,
  } = useWellness();

  const [styleFilter, setStyleFilter] = useState<YogaStyle | 'All'>('All');
  const [previewPoseIdx, setPreviewPoseIdx] = useState<number>(0);
  const [poseIdx, setPoseIdx] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [showModification, setShowModification] = useState<boolean>(false);
  const [voiceCoachOn, setVoiceCoachOn] = useState<boolean>(preferences.audio.voiceGuidance);
  const [poseSecondsLeft, setPoseSecondsLeft] = useState<number>(45);
  const [reflection, setReflection] = useState<string>('');

  const programme = YOGA_PROGRAMMES.find((y) => y.id === selectedYogaId) || YOGA_PROGRAMMES[0];
  const currentPose = programme.poses[poseIdx] || programme.poses[0];
  const previewPose = programme.poses[previewPoseIdx] || programme.poses[0];

  useEffect(() => {
    setPreviewPoseIdx(0);
  }, [programme.id]);

  useEffect(() => {
    if (view === 'yoga-active') {
      setPoseIdx(0);
      setIsPaused(false);
      setShowModification(false);
      setPoseSecondsLeft(programme.poses[0]?.durationSec || 45);
      if (voiceCoachOn && preferences.audio.neuralVoiceEnabled) {
        audioEngine.prefetchPhrases(
          programme.poses.slice(0, 4).map((p) => `${p.name}. ${p.cue}`),
          preferences.audio.voiceId
        );
      }
    } else {
      audioEngine.stopSpeech();
    }
    return () => {
      audioEngine.stopSpeech();
    };
  }, [
    view,
    programme,
    voiceCoachOn,
    preferences.audio.neuralVoiceEnabled,
    preferences.audio.voiceId,
  ]);

  // Spoken voice posture coaching when changing poses
  useEffect(() => {
    if (view !== 'yoga-active' || isPaused || !voiceCoachOn) {
      if (isPaused || !voiceCoachOn) audioEngine.stopSpeech();
      return;
    }
    const cueText = showModification
      ? `${currentPose.name}, gentle modification. ${currentPose.modification}`
      : `${currentPose.name}. ${currentPose.cue}`;
    audioEngine.speakGuidance(cueText, preferences.audio.defaultVolume);
  }, [
    view,
    isPaused,
    voiceCoachOn,
    poseIdx,
    showModification,
    currentPose.name,
    currentPose.cue,
    currentPose.modification,
    preferences.audio.defaultVolume,
  ]);

  useEffect(() => {
    if (view !== 'yoga-active' || isPaused) return;
    const timer = window.setInterval(() => {
      setPoseSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [view, isPaused]);

  useEffect(() => {
    if (view !== 'yoga-active' || isPaused || poseSecondsLeft > 0) return;
    if (poseIdx + 1 < programme.poses.length) {
      const nextPose = programme.poses[poseIdx + 1];
      setPoseIdx(poseIdx + 1);
      setPoseSecondsLeft(nextPose.durationSec);
    } else {
      audioEngine.stopSpeech();
      recordCompletedSession('Yoga', programme.title, programme.durationMinutes);
      navigate('yoga-complete', { tab: 'practice' });
    }
  }, [view, isPaused, poseSecondsLeft, poseIdx, programme, navigate, recordCompletedSession]);

  useMediaSession({
    active: view === 'yoga-active',
    isPlaying: view === 'yoga-active' && !isPaused,
    title: `${programme.title} · ${currentPose.name}`,
    artist: programme.instructor,
    album: `Udo Yoga · ${programme.style}`,
    onPlay: () => {
      audioEngine.unlockAudio();
      setIsPaused(false);
    },
    onPause: () => setIsPaused(true),
    onPrevTrack:
      poseIdx > 0
        ? () => {
            const prevPose = programme.poses[poseIdx - 1];
            setPoseIdx(poseIdx - 1);
            setPoseSecondsLeft(prevPose.durationSec);
          }
        : undefined,
    onNextTrack:
      poseIdx + 1 < programme.poses.length
        ? () => {
            const nextPose = programme.poses[poseIdx + 1];
            setPoseIdx(poseIdx + 1);
            setPoseSecondsLeft(nextPose.durationSec);
          }
        : undefined,
    onStop: () => {
      audioEngine.stopSpeech();
      navigate('yoga-details', { tab: 'practice', id: programme.id });
    },
  });

  const featuredYoga = YOGA_PROGRAMMES[0];
  const filteredStyles = YOGA_PROGRAMMES.filter(
    (y) => styleFilter === 'All' || y.style === styleFilter
  );

  const handleSaveYogaComplete = () => {
    if (reflection.trim()) {
      addJournalEntry({
        mood: 'calm',
        title: `${programme.title} Note`,
        body: reflection.trim(),
        tags: ['yoga'],
      });
    } else {
      showToast('Yoga session logged.', 'success');
    }
    setReflection('');
    navigate('dashboard', { tab: 'home' });
  };

  useMobileThumbBar(
    view === 'yoga-home'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('practice-hub', { tab: 'practice' }),
          },
          secondary: {
            label: 'All 5 Styles',
            onClick: () => navigate('yoga-styles', { tab: 'practice' }),
          },
          primary: {
            label: 'Open Programme',
            icon: <ZenYogaIcon className="w-4 h-4" />,
            onClick: () => {
              setSelectedYogaId(featuredYoga.id);
              navigate('yoga-details', { tab: 'practice', id: featuredYoga.id });
            },
          },
        }
      : view === 'yoga-styles'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('yoga-home', { tab: 'practice' }),
          },
          primary: filteredStyles[0]
            ? {
                label: `Open ${filteredStyles[0].style}`,
                icon: <ZenPlayIcon filled className="w-4 h-4" />,
                onClick: () => {
                  setSelectedYogaId(filteredStyles[0].id);
                  navigate('yoga-details', { tab: 'practice', id: filteredStyles[0].id });
                },
              }
            : undefined,
        }
      : view === 'yoga-details'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('yoga-styles', { tab: 'practice' }),
          },
          primary: {
            label: 'Prepare Space',
            icon: <ZenPlayIcon filled className="w-4 h-4" />,
            onClick: () => navigate('yoga-prep', { tab: 'practice', id: programme.id }),
          },
        }
      : view === 'yoga-prep'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('yoga-details', { tab: 'practice', id: programme.id }),
          },
          primary: {
            label: 'Begin Practice',
            icon: <ZenPlayIcon filled className="w-4 h-4" />,
            onClick: () => {
              audioEngine.unlockAudio();
              navigate('yoga-active', { tab: 'practice', id: programme.id });
            },
          },
        }
      : view === 'yoga-complete'
      ? {
          secondary: {
            label: 'More Yoga',
            onClick: () => navigate('yoga-home', { tab: 'practice' }),
          },
          primary: {
            label: 'Return Home',
            onClick: handleSaveYogaComplete,
          },
        }
      : null
  );

  // Screen 18 — Yoga Home
  if (view === 'yoga-home') {
    const featured = featuredYoga;
    return (
      <div className="space-y-6">
        <SectionHeading
          title="Yoga Studio"
          subtitle="Structured, instructor-reviewed sequences with illustrated posture art and gentle modifications."
          onBack={() => navigate('practice-hub', { tab: 'practice' })}
          action={
            <div className="hidden lg:block">
              <SecondaryButton onClick={() => navigate('yoga-styles', { tab: 'practice' })}>
                Browse All 5 Styles
              </SecondaryButton>
            </div>
          }
        />

        <GradientHeroBanner
          image={SANCTUARY_IMAGES.yoga}
          imageAlt="Sunlit minimalist wooden yoga room"
          variant="surface"
        >
          <div className="space-y-4">
            <div>
              <div className="text-xs text-[var(--pc-muted)] flex items-center gap-1.5">
                <ZenYogaIcon className="w-3.5 h-3.5 text-[#1B3B2B] dark:text-[#D4AF37]" />
                <span>Featured Programme · {featured.style} · {featured.durationMinutes} min</span>
              </div>
              <h3 className="font-display text-2xl sm:text-[32px] font-semibold text-[var(--pc-charcoal)] mt-1 leading-tight">
                {featured.title}
              </h3>
              <p className="text-sm text-[var(--pc-muted)] mt-2 leading-relaxed">
                {featured.description}
              </p>
              <p className="text-xs text-[var(--pc-muted)] mt-2">
                Led by {featured.instructor} · Reviewed by {featured.reviewedBy}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <PrimaryButton
                onClick={() => {
                  setSelectedYogaId(featured.id);
                  navigate('yoga-details', { tab: 'practice', id: featured.id });
                }}
              >
                Open Programme
              </PrimaryButton>
              <CalmButton onClick={() => navigate('yoga-styles', { tab: 'practice' })}>
                Explore Styles
              </CalmButton>
            </div>
          </div>
        </GradientHeroBanner>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {YOGA_PROGRAMMES.filter((y) => y.level === 'Beginner').map((y) => (
            <SurfaceCard key={y.id} className="flex flex-col justify-between gap-4">
              <div>
                <div className="text-xs text-[var(--pc-muted)]">
                  {y.style} · {y.level} · {y.durationMinutes} min
                </div>
                <h4 className="font-display text-lg font-medium text-[var(--pc-charcoal)] mt-1">
                  {y.title}
                </h4>
                <p className="text-xs text-[var(--pc-muted)] mt-1.5 leading-relaxed">{y.description}</p>
              </div>
              <CalmButton
                fullWidth
                onClick={() => {
                  setSelectedYogaId(y.id);
                  navigate('yoga-details', { tab: 'practice', id: y.id });
                }}
              >
                View Details
              </CalmButton>
            </SurfaceCard>
          ))}
        </div>
      </div>
    );
  }

  // Screen 19 — Yoga Style Selection
  if (view === 'yoga-styles') {
    const filtered = YOGA_PROGRAMMES.filter(
      (y) => styleFilter === 'All' || y.style === styleFilter
    );
    return (
      <div className="space-y-6">
        <SectionHeading
          title="Yoga Styles"
          subtitle="Filter by movement discipline across Hatha, Restorative, Chair Yoga, Vinyasa, and Yin."
          onBack={() => navigate('yoga-home', { tab: 'practice' })}
        />

        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--pc-mist)] w-fit">
          {(['All', ...YOGA_STYLES.map((s) => s.style)] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStyleFilter(st)}
              className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                styleFilter === st
                  ? 'bg-[var(--pc-surface)] text-[var(--pc-charcoal)] shadow-xs'
                  : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((y) => (
            <SurfaceCard key={y.id} className="flex flex-col justify-between gap-4">
              <div>
                <div className="text-xs text-[var(--pc-muted)]">
                  {y.style} · {y.level} · {y.durationMinutes} min · {y.poses.length} postures
                </div>
                <h3 className="font-display text-xl font-medium text-[var(--pc-charcoal)] mt-1">
                  {y.title}
                </h3>
                <p className="text-xs text-[var(--pc-muted)] mt-1.5 leading-relaxed">{y.description}</p>
                <div className="text-xs text-[var(--pc-muted)] mt-2">
                  Instructor: {y.instructor} · Reviewed by {y.reviewedBy}
                </div>
              </div>
              <PrimaryButton
                onClick={() => {
                  setSelectedYogaId(y.id);
                  navigate('yoga-details', { tab: 'practice', id: y.id });
                }}
              >
                Open {y.style} Session
              </PrimaryButton>
            </SurfaceCard>
          ))}
        </div>
      </div>
    );
  }

  // Screen 20 — Yoga Programme Details (with Interactive Posture Art Preview)
  if (view === 'yoga-details') {
    const isSavedOffline = preferences.offlineSavedIds.includes(programme.id);
    return (
      <div className="space-y-6 max-w-3xl">
        <SectionHeading
          title={programme.title}
          subtitle={`${programme.style} · ${programme.level} · ${programme.durationMinutes} min`}
          onBack={() => navigate('yoga-styles', { tab: 'practice' })}
          action={
            <CalmButton onClick={() => toggleOfflineSaved(programme.id, programme.title)}>
              <ZenBookmarkIcon
                filled={isSavedOffline}
                className={`w-5 h-5 ${isSavedOffline ? 'text-[var(--pc-action)]' : ''}`}
              />
              {isSavedOffline ? 'Saved Offline' : 'Save Offline'}
            </CalmButton>
          }
        />

        <SurfaceCard className="space-y-5">
          <p className="text-sm text-[var(--pc-muted)] leading-relaxed">{programme.description}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs text-[var(--pc-muted)]">Instructor &amp; Review</div>
              <div className="font-medium text-[var(--pc-charcoal)] mt-0.5">{programme.instructor}</div>
              <div className="text-xs text-[var(--pc-muted)]">Reviewed by {programme.reviewedBy}</div>
            </div>
            <div>
              <div className="text-xs text-[var(--pc-muted)]">Equipment</div>
              <div className="font-medium text-[var(--pc-charcoal)] mt-0.5">
                {programme.equipment.join(', ')}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#E7ECE6]/60 dark:bg-[#1A3C2D] border border-[var(--pc-border)]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--pc-charcoal)]">
              <ZenShieldAlertIcon className="w-5 h-5 text-[var(--pc-accent)]" />
              <span>Safety Guidance</span>
            </div>
            <p className="text-xs text-[var(--pc-muted)] mt-1 leading-relaxed">
              {programme.safetyGuidance}
            </p>
          </div>

          {/* Interactive Posture Preview Stage */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-[var(--pc-charcoal)]">
              Posture Sequence Preview ({programme.poses.length} postures)
            </h4>
            <div className="rounded-2xl bg-[var(--pc-mist)]/60 border border-[var(--pc-border)] p-4">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={previewPose.id}
                  initial={{ opacity: 0, scale: 0.985 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.985 }}
                  transition={{ duration: 0.2 }}
                >
                  <YogaPostureArt
                    type={previewPose.diagramType}
                    animated={!preferences.accessibility.reducedMotion}
                  />
                </motion.div>
              </AnimatePresence>
              <div className="mt-2 text-center">
                <div className="text-sm font-medium text-[var(--pc-charcoal)]">
                  {previewPose.name} <span className="text-xs text-[var(--pc-muted)]">({previewPose.sanskrit})</span>
                </div>
                <p className="text-xs text-[var(--pc-muted)] mt-0.5">{previewPose.cue}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {programme.poses.map((p, idx) => {
                const selected = idx === previewPoseIdx;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreviewPoseIdx(idx)}
                    className={`min-h-[48px] p-3 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      selected
                        ? 'border-[var(--pc-action)] bg-[var(--pc-active-card)]'
                        : 'border-[var(--pc-border)] hover:bg-[var(--pc-hover)]'
                    }`}
                  >
                    <span className="text-xs font-medium text-[var(--pc-charcoal)]">
                      {idx + 1}. {p.name}
                    </span>
                    <span className="font-mono-tabular text-xs text-[var(--pc-muted)]">
                      {p.durationSec}s
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <PrimaryButton fullWidth onClick={() => navigate('yoga-prep', { tab: 'practice', id: programme.id })}>
            Prepare Session Space
          </PrimaryButton>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 21 — Yoga Session Preparation
  if (view === 'yoga-prep') {
    return (
      <div className="space-y-6 max-w-2xl">
        <SectionHeading
          title="Before you begin"
          subtitle={`Preparing for ${programme.title}`}
          onBack={() => navigate('yoga-details', { tab: 'practice', id: programme.id })}
        />

        <SurfaceCard className="space-y-5">
          <div>
            <div className="text-xs text-[var(--pc-muted)]">Space required</div>
            <p className="text-sm font-medium text-[var(--pc-charcoal)] mt-1">{programme.spaceRequired}</p>
          </div>

          <div>
            <div className="text-xs text-[var(--pc-muted)]">Have nearby</div>
            <ul className="mt-1.5 space-y-1.5 text-sm text-[var(--pc-charcoal)]">
              {programme.equipment.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <ZenCheckIcon className="w-5 h-5 text-[var(--pc-cyan-ink)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-[var(--pc-muted)] leading-relaxed">
            Every posture includes an illustrated gentle modification toggle and spoken coaching cues. Move slowly with your breath.
          </p>

          <PrimaryButton
            fullWidth
            onClick={() => {
              audioEngine.unlockAudio();
              navigate('yoga-active', { tab: 'practice', id: programme.id });
            }}
          >
            <ZenPlayIcon filled className="w-5 h-5" />
            Begin Practice
          </PrimaryButton>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 22 — Active Yoga Session (Zero-Distraction Full-Screen WebGL Stage)
  if (view === 'yoga-active') {
    const poseProgressPct = Math.min(100, ((poseIdx + 1) / Math.max(1, programme.poses.length)) * 100);

    return (
      <ImmersiveSessionShell
        paletteId="yoga"
        breathIntensity={isPaused ? 0.35 : 0.58}
        energy={isPaused ? 0.15 : 0.42}
        paused={isPaused}
        reducedMotion={preferences.accessibility.reducedMotion}
        stageBackdrop={
          <FullBleedStageBackdrop
            image={SANCTUARY_IMAGES.yoga}
            alt={programme.title}
            heightClass="h-[54dvh] sm:h-[60dvh]"
          />
        }
        onBack={() => {
          audioEngine.stopSpeech();
          navigate('yoga-details', { tab: 'practice', id: programme.id });
        }}
        topCenter={
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-white/80 truncate">
              Posture {poseIdx + 1} / {programme.poses.length} · {programme.title}
            </div>
            <div className="w-full max-w-[200px] mx-auto h-1 rounded-full bg-white/25 overflow-hidden">
              <div
                className="h-full bg-white transition-all duration-300 rounded-full"
                style={{ width: `${poseProgressPct}%` }}
              />
            </div>
          </div>
        }
        topRight={
          <div className="font-mono-tabular text-sm font-semibold px-3.5 py-2 rounded-full bg-black/28 border border-white/20 text-white">
            {formatTimeMMSS(poseSecondsLeft)}
          </div>
        }
        bottomControls={
          <div className="w-full max-w-2xl flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            <button
              type="button"
              disabled={poseIdx === 0}
              onClick={() => {
                const prevPose = programme.poses[poseIdx - 1];
                setPoseIdx(poseIdx - 1);
                setPoseSecondsLeft(prevPose.durationSec);
              }}
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[48px] px-3.5 sm:px-4 py-1.5 rounded-full bg-black/32 hover:bg-black/48 disabled:opacity-40 border border-white/20 text-xs font-semibold text-white cursor-pointer"
            >
              <ZenChevronLeftIcon className="w-4 h-4" />
              Prev
            </button>

            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[48px] px-5 sm:px-6 py-2 rounded-full bg-white text-[#16133B] text-sm font-semibold shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-transform cursor-pointer"
            >
              {isPaused ? <ZenPlayIcon filled className="w-5 h-5" /> : <ZenPauseIcon className="w-5 h-5" />}
              {isPaused ? 'Resume' : 'Pause'}
            </button>

            <button
              type="button"
              onClick={() => {
                if (poseIdx + 1 < programme.poses.length) {
                  const nextPose = programme.poses[poseIdx + 1];
                  setPoseIdx(poseIdx + 1);
                  setPoseSecondsLeft(nextPose.durationSec);
                } else {
                  audioEngine.stopSpeech();
                  recordCompletedSession('Yoga', programme.title, programme.durationMinutes);
                  navigate('yoga-complete', { tab: 'practice' });
                }
              }}
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[48px] px-3.5 sm:px-4 py-1.5 rounded-full bg-black/32 hover:bg-black/48 border border-white/20 text-xs font-semibold text-white cursor-pointer"
            >
              <span>{poseIdx + 1 < programme.poses.length ? 'Next' : 'Finish'}</span>
              <ZenChevronRightIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-pressed={showModification}
              onClick={() => setShowModification((m) => !m)}
              className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                showModification
                  ? 'bg-white text-[#16133B] border-white'
                  : 'bg-black/32 hover:bg-black/48 text-white border-white/20'
              }`}
            >
              <ZenSproutIcon className="w-4 h-4" />
              {showModification ? 'Modified' : 'Modify'}
            </button>

            <button
              type="button"
              aria-pressed={voiceCoachOn}
              onClick={() => setVoiceCoachOn((v) => !v)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-1.5 rounded-full bg-black/32 hover:bg-black/48 border border-white/20 text-xs font-semibold text-white cursor-pointer"
            >
              {voiceCoachOn ? <ZenVolumeOnIcon className="w-4 h-4" /> : <ZenVolumeOffIcon className="w-4 h-4" />}
              {voiceCoachOn ? 'Voice On' : 'Muted'}
            </button>
          </div>
        }
        footerNote="Move gently within comfort · Tap anywhere to toggle pose controls"
      >
        <div className="w-full max-w-lg mx-auto flex flex-col items-center text-center space-y-2.5 sm:space-y-5">
          <div className="w-full max-w-[260px] sm:max-w-[380px] rounded-3xl bg-[#FAF8F2]/92 text-[#16133B] p-3 sm:p-6 shadow-2xl border border-white/35">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${currentPose.id}-${showModification ? 'mod' : 'std'}`}
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.985 }}
                transition={{ duration: 0.2 }}
              >
                <YogaPostureArt
                  type={currentPose.diagramType}
                  showModification={showModification}
                  animated={!preferences.accessibility.reducedMotion && !isPaused}
                />
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="space-y-1 sm:space-y-1.5">
            <h2 className="font-display text-2xl sm:text-4xl font-semibold text-white leading-tight">
              {currentPose.name}
            </h2>
            <div className="text-[11px] sm:text-xs font-medium text-white/75">{currentPose.sanskrit}</div>
            <p className="text-xs sm:text-base text-white/92 max-w-md mx-auto leading-snug sm:leading-relaxed pt-0.5 sm:pt-1">
              {showModification ? `Gentle option: ${currentPose.modification}` : currentPose.cue}
            </p>
          </div>
        </div>
      </ImmersiveSessionShell>
    );
  }

  // Screen 23 — Yoga Session Complete
  if (view === 'yoga-complete') {
    return (
      <div className="max-w-xl mx-auto">
        <SurfaceCard padding="lg" className="text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#D4AF37]/20 text-[#B38B32] dark:text-[#D4AF37] flex items-center justify-center">
            <ZenDawnStarIcon className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-medium text-[var(--pc-charcoal)]">
            Yoga practice complete
          </h2>
          <p className="text-sm text-[var(--pc-muted)]">
            You finished {programme.title} ({programme.durationMinutes} min). Take a calm sip of water.
          </p>
          <div className="text-left">
            <TextAreaField
              label="Optional posture or body reflection"
              rows={3}
              placeholder="How did your shoulders or breath feel?"
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <PrimaryButton fullWidth onClick={handleSaveYogaComplete}>
              Return Home
            </PrimaryButton>
            <SecondaryButton fullWidth onClick={() => navigate('yoga-home', { tab: 'practice' })}>
              Explore More Yoga
            </SecondaryButton>
          </div>
        </SurfaceCard>
      </div>
    );
  }

  return null;
};
