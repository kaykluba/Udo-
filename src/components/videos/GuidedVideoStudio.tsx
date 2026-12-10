import React, { useEffect, useRef, useState } from 'react';
import { GUIDED_VIDEO_LESSONS, UNLOCKABLE_FEATURES } from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import { GuidedVideoScene } from '../../types/wellness';
import { audioEngine } from '../../utils/audioEngine';
import { useMediaSession, useWakeLock } from '../../utils/mobileBridge';
import {
  evaluateFeatureUnlocks,
  evaluateSanctuaryStage,
  evaluateVideoUnlocks,
  formatTimeMMSS,
  getNextUnlockPreview,
} from '../../utils/wellnessLogic';
import {
  CalmButton,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  SurfaceCard,
} from '../ui/Primitives';
import {
  ZenArrowRightIcon,
  ZenCheckIcon,
  ZenChevronLeftIcon,
  ZenCloseIcon,
  ZenDawnStarIcon,
  ZenHeadphonesIcon,
  ZenLockIcon,
  ZenPauseIcon,
  ZenPlayIcon,
  ZenTargetIcon,
  ZenUnlockIcon,
  ZenVideoIcon,
  ZenVolumeOffIcon,
  ZenVolumeOnIcon,
} from '../ui/ZenIcons';

function getScenePalette(
  scene: GuidedVideoScene,
  useDawnGold: boolean
): { bg1: string; bg2: string; accent: string; glow: string } {
  if (useDawnGold) {
    return {
      bg1: '#23162D',
      bg2: '#5B2B3F',
      accent: '#FBBF24',
      glow: '#F472B6',
    };
  }
  switch (scene) {
    case 'dawn-breath':
      return { bg1: '#15204B', bg2: '#3B2B85', accent: '#38BDF8', glow: '#A78BFA' };
    case 'desk-mobility':
      return { bg1: '#112E3B', bg2: '#1F5C69', accent: '#5EEAD4', glow: '#93C5FD' };
    case 'spatial-focus':
      return { bg1: '#0D1336', bg2: '#23195C', accent: '#67E8F9', glow: '#C084FC' };
    case 'urge-wave':
      return { bg1: '#0B2342', bg2: '#14496E', accent: '#22D3EE', glow: '#7DD3FC' };
    case 'twilight-scan':
      return { bg1: '#0B0E24', bg2: '#281B54', accent: '#C4B5FD', glow: '#FDE68A' };
    case 'life-purpose':
    default:
      return { bg1: '#1D1333', bg2: '#4A1E4D', accent: '#F472B6', glow: '#FBBF24' };
  }
}

export const GuidedVideoStudio: React.FC = () => {
  const {
    view,
    navigate,
    selectedVideoId,
    setSelectedVideoId,
    watchedVideoIds,
    completedSessions,
    journalEntries,
    savedMixes,
    habits,
    personalGoals,
    preferences,
    completeGuidedVideo,
  } = useWellness();

  const stage = evaluateSanctuaryStage(
    completedSessions,
    journalEntries,
    savedMixes,
    habits,
    preferences.elementTheme || 'earth',
    personalGoals
  );
  const videoLessons = evaluateVideoUnlocks(
    GUIDED_VIDEO_LESSONS,
    stage.mindfulPoints,
    watchedVideoIds
  );
  const featureUnlocks = evaluateFeatureUnlocks(UNLOCKABLE_FEATURES, stage.mindfulPoints);
  const nextUnlock = getNextUnlockPreview(
    GUIDED_VIDEO_LESSONS,
    UNLOCKABLE_FEATURES,
    stage.mindfulPoints
  );
  const dawnGoldUnlocked =
    featureUnlocks.find((f) => f.id === 'dawn-gold-canvas')?.unlocked ?? false;

  useMobileThumbBar(
    view === 'videos-library'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('practice-hub', { tab: 'practice' }),
          },
          primary: {
            label: 'Earn via Goals (+12 pts)',
            icon: <ZenTargetIcon className="w-4 h-4" />,
            onClick: () => navigate('goals-home', { tab: 'progress' }),
          },
        }
      : null
  );

  // Player state
  const activeVideo =
    videoLessons.find((v) => v.id === selectedVideoId) || videoLessons[0];
  const [isPlaying, setIsPlaying] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [useDawnGold, setUseDawnGold] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Reset progress cleanly when entering a video lesson
  useEffect(() => {
    if (view !== 'video-player') return;
    setElapsedSec(0);
    setIsPlaying(true);
    return () => {
      audioEngine.stopAll();
    };
  }, [view, activeVideo.id]);

  // Single unified audio sync for active video playback
  useEffect(() => {
    if (view !== 'video-player') return;
    if (isPlaying && soundEnabled && activeVideo.unlocked && elapsedSec < activeVideo.durationSeconds) {
      if (!audioEngine.getIsPlaying()) {
        audioEngine.playMix({
          layers: activeVideo.soundLayers,
          monoCompatible: preferences.audio.monoCompatibleBinaural,
          masterVolume: Math.max(0.25, preferences.audio.defaultVolume * 0.75),
        });
      }
    } else if (audioEngine.getIsPlaying()) {
      audioEngine.fadeOutAndStop(0.25);
    }
  }, [
    view,
    activeVideo.id,
    activeVideo.unlocked,
    activeVideo.soundLayers,
    activeVideo.durationSeconds,
    isPlaying,
    soundEnabled,
    elapsedSec >= activeVideo.durationSeconds,
    preferences.audio.monoCompatibleBinaural,
    preferences.audio.defaultVolume,
  ]);

  // Playback timer with clean fade-out at video completion
  useEffect(() => {
    if (view !== 'video-player' || !isPlaying) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => Math.min(activeVideo.durationSeconds, prev + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [view, isPlaying, activeVideo.durationSeconds]);

  useEffect(() => {
    if (view === 'video-player' && isPlaying && elapsedSec >= activeVideo.durationSeconds) {
      setIsPlaying(false);
    }
  }, [view, isPlaying, elapsedSec, activeVideo.durationSeconds]);

  useWakeLock(view === 'video-player' && isPlaying, 'guided-video');

  useMediaSession({
    active: view === 'video-player',
    isPlaying: view === 'video-player' && isPlaying,
    title: activeVideo.title,
    artist: activeVideo.instructor,
    album: 'Udo Guided Videos',
    onPlay: () => {
      audioEngine.unlockAudio();
      setIsPlaying(true);
    },
    onPause: () => setIsPlaying(false),
    onStop: () => {
      audioEngine.stopAll();
      navigate('videos-library', { tab: 'practice' });
    },
  });

  // 30fps Battery-Friendly Canvas Sanctuary Film Renderer
  useEffect(() => {
    if (view !== 'video-player') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let time = elapsedSec;
    let lastDrawMs = 0;
    const shouldAnimate = isPlaying && !preferences.accessibility.reducedMotion;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(320, Math.round(rect.width * dpr));
      canvas.height = Math.max(240, Math.round(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const drawScene = (nowMs: number) => {
      if (shouldAnimate) {
        if (lastDrawMs && nowMs - lastDrawMs < 32) {
          rafId = window.requestAnimationFrame(drawScene);
          return;
        }
        const dtSec = lastDrawMs ? Math.min(0.08, (nowMs - lastDrawMs) / 1000) : 0.016;
        lastDrawMs = nowMs;
        time += dtSec;
      }

      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 420;
      const palette = getScenePalette(activeVideo.scene, useDawnGold && dawnGoldUnlocked);

      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, palette.bg1);
      bgGrad.addColorStop(1, palette.bg2);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const baseRadius = Math.min(w, h) * 0.24;

      // Ambient drifting glow orbs
      for (let i = 0; i < 3; i += 1) {
        const ox = cx + Math.cos(time * (0.28 + i * 0.11) + i * 2) * (w * 0.22);
        const oy = cy + Math.sin(time * (0.22 + i * 0.09) + i * 1.4) * (h * 0.18);
        const rad = baseRadius * (1.4 + i * 0.35);
        const orb = ctx.createRadialGradient(ox, oy, 0, ox, oy, rad);
        orb.addColorStop(0, `${palette.glow}38`);
        orb.addColorStop(1, 'transparent');
        ctx.fillStyle = orb;
        ctx.beginPath();
        ctx.arc(ox, oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Scene-specific choreography
      if (activeVideo.scene === 'urge-wave') {
        for (let layer = 0; layer < 4; layer += 1) {
          ctx.beginPath();
          const yBase = cy + (layer - 1.5) * 28;
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 14) {
            const wave =
              Math.sin(x * 0.012 + time * (1.1 + layer * 0.2) + layer) * (24 - layer * 3) +
              Math.cos(x * 0.006 - time * 0.6) * 12;
            ctx.lineTo(x, yBase + wave);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fillStyle = layer % 2 === 0 ? `${palette.accent}24` : `${palette.glow}1C`;
          ctx.fill();
        }
      } else if (activeVideo.scene === 'spatial-focus') {
        for (let ring = 1; ring <= 4; ring += 1) {
          const r = baseRadius * (0.45 * ring) + Math.sin(time * 0.9 + ring) * 6;
          ctx.strokeStyle = `${palette.accent}${ring === 2 ? '88' : '38'}`;
          ctx.lineWidth = ring === 2 ? 2.5 : 1.25;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();

          const angle = time * (ring % 2 === 0 ? 0.7 : -0.5) + ring;
          const dx = cx + Math.cos(angle) * r;
          const dy = cy + Math.sin(angle) * r;
          ctx.fillStyle = palette.glow;
          ctx.beginPath();
          ctx.arc(dx, dy, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Organic breathing lotus geometry (dawn-breath, desk-mobility, twilight-scan, life-purpose)
        const breath = 0.85 + Math.sin(time * 0.75) * 0.16;
        const petals = activeVideo.scene === 'twilight-scan' ? 10 : 8;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(time * 0.08);
        for (let p = 0; p < petals; p += 1) {
          ctx.save();
          ctx.rotate((p / petals) * Math.PI * 2);
          ctx.beginPath();
          ctx.ellipse(
            0,
            baseRadius * 0.55 * breath,
            baseRadius * 0.34 * breath,
            baseRadius * 0.68 * breath,
            0,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = p % 2 === 0 ? `${palette.accent}2A` : `${palette.glow}24`;
          ctx.strokeStyle = `${palette.accent}66`;
          ctx.lineWidth = 1.2;
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(0, 0, baseRadius * 0.36 * breath, 0, Math.PI * 2);
        ctx.fillStyle = `${palette.accent}55`;
        ctx.fill();
        ctx.restore();
      }

      if (shouldAnimate) {
        rafId = window.requestAnimationFrame(drawScene);
      }
    };

    drawScene(performance.now());
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [view, activeVideo.scene, isPlaying, useDawnGold, dawnGoldUnlocked, preferences.accessibility.reducedMotion]);

  // Fullscreen Guided Video Theater Player
  if (view === 'video-player') {
    const activeCue =
      [...activeVideo.cues].reverse().find((c) => elapsedSec >= c.atSeconds) ||
      activeVideo.cues[0];

    const handleFinishVideo = () => {
      audioEngine.stopAll();
      completeGuidedVideo(activeVideo.id);
      navigate('videos-library', { tab: 'practice' });
    };

    return (
      <div className="relative min-h-[100dvh] w-full overflow-hidden flex flex-col justify-between bg-[#0E0D22] text-white">
        <canvas
          ref={canvasRef}
          aria-label={`Animated guided film for ${activeVideo.title}`}
          className="absolute inset-0 w-full h-full"
        />

        {/* Top Bar */}
        <header className="relative z-10 flex items-center justify-between gap-3 px-4 sm:px-8 pt-5 pb-3 bg-gradient-to-b from-black/55 to-transparent">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-white/75">
              {activeVideo.category} · {activeVideo.instructor}
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-semibold truncate mt-0.5">
              {activeVideo.title}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {dawnGoldUnlocked && (
              <button
                type="button"
                onClick={() => setUseDawnGold((v) => !v)}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  useDawnGold
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-white/10 text-white border-white/25 hover:bg-white/20'
                }`}
              >
                Dawn Gold
              </button>
            )}
            <button
              type="button"
              aria-label={soundEnabled ? 'Mute background audio' : 'Unmute background audio'}
              onClick={() => setSoundEnabled((s) => !s)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
            >
              {soundEnabled ? (
                <ZenVolumeOnIcon className="w-5 h-5" />
              ) : (
                <ZenVolumeOffIcon className="w-5 h-5" />
              )}
            </button>
            <button
              type="button"
              aria-label="Close video player"
              onClick={() => {
                audioEngine.stopAll();
                navigate('videos-library', { tab: 'practice' });
              }}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
            >
              <ZenCloseIcon className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Center Subtitle Caption Cue */}
        <main className="relative z-10 flex-1 flex flex-col items-center justify-end px-6 pb-8 text-center">
          {activeCue && (
            <div className="max-w-xl rounded-2xl bg-black/45 backdrop-blur-md border border-white/15 px-5 py-4 shadow-xl">
              <p className="font-display text-xl sm:text-2xl leading-snug text-white">
                “{activeCue.text}”
              </p>
            </div>
          )}
        </main>

        {/* Bottom Transport & Complete Reward Bar (Natural Thumb Reach) */}
        <footer className="relative z-10 px-4 sm:px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-black/80 via-black/50 to-transparent space-y-3.5">
          <div className="max-w-3xl mx-auto space-y-2">
            <div className="flex items-center justify-between text-xs font-mono-tabular text-white/80">
              <span>{formatTimeMMSS(elapsedSec)}</span>
              <span>{formatTimeMMSS(activeVideo.durationSeconds)}</span>
            </div>
            <input
              type="range"
              aria-label="Seek video progress"
              min={0}
              max={activeVideo.durationSeconds}
              value={elapsedSec}
              onChange={(e) => setElapsedSec(Number(e.target.value))}
              className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-white/25 accent-white"
            />
          </div>

          <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="video-bottom-back"
                onClick={() => {
                  audioEngine.stopAll();
                  navigate('videos-library', { tab: 'practice' });
                }}
                className="inline-flex items-center gap-1.5 min-h-[48px] px-4 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer"
              >
                <ZenChevronLeftIcon className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlockAudio();
                  if (!isPlaying && elapsedSec >= activeVideo.durationSeconds) {
                    setElapsedSec(0);
                  }
                  setIsPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-xl bg-white text-slate-950 font-semibold text-sm cursor-pointer hover:bg-white/90"
              >
                {isPlaying ? (
                  <ZenPauseIcon className="w-5 h-5" />
                ) : (
                  <ZenPlayIcon filled className="w-5 h-5" />
                )}
                <span>
                  {isPlaying
                    ? 'Pause'
                    : elapsedSec >= activeVideo.durationSeconds
                    ? 'Replay'
                    : 'Resume'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setElapsedSec((prev) => Math.max(0, prev - 15))}
                className="min-h-[48px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer"
              >
                -15s
              </button>
            </div>

            <button
              type="button"
              onClick={handleFinishVideo}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-sm cursor-pointer shadow-lg w-full sm:w-auto"
            >
              <ZenCheckIcon className="w-5 h-5" />
              <span>
                Complete &amp; Claim +{activeVideo.durationMinutes * 2 + 10} pts
              </span>
            </button>
          </div>
        </footer>
      </div>
    );
  }

  // Videos Library & Progressive Unlocks Hub
  const unlockedVideosCount = videoLessons.filter((v) => v.unlocked).length;

  return (
    <div className="space-y-8">
      <SectionHeading
        title="Guided Videos & Unlocks"
        subtitle="Stay consistent with breath, goals, and journaling to unlock guided visual lessons and bonus sanctuary features."
        onBack={() => navigate('practice-hub', { tab: 'practice' })}
        action={
          <SecondaryButton
            className="hidden lg:inline-flex"
            onClick={() => navigate('goals-home', { tab: 'progress' })}
          >
            <ZenTargetIcon className="w-4 h-4" />
            Earn via Goals (+12 pts/step)
          </SecondaryButton>
        }
      />

      {/* Live Points & Next Unlock Spotlight */}
      <SurfaceCard elevated className="bg-[var(--pc-mist)]/70 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--pc-accent)] flex items-center gap-1.5">
              <ZenUnlockIcon className="w-4 h-4" />
              <span>
                {unlockedVideosCount} of {videoLessons.length} Guided Videos Unlocked
              </span>
            </div>
            <h3 className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]">
              {nextUnlock
                ? `Next Unlock: ${nextUnlock.title}`
                : 'Every Sanctuary Video & Feature Unlocked'}
            </h3>
            <p className="text-xs text-[var(--pc-muted)]">
              {nextUnlock
                ? `Earn ${nextUnlock.remainingPoints} more Sanctuary Points by completing a breath session, goal step, or watching an unlocked video.`
                : 'You have unlocked the complete Udo guided visual library.'}
            </p>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <div className="font-mono-tabular text-3xl font-semibold text-[var(--pc-charcoal)]">
              {stage.mindfulPoints} pts
            </div>
            {nextUnlock && (
              <div className="text-xs text-[var(--pc-muted)] tabular-nums">
                Target: {nextUnlock.targetPoints} pts
              </div>
            )}
          </div>
        </div>

        {nextUnlock && (
          <div className="h-2.5 rounded-full bg-[var(--pc-surface)] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[var(--pc-action)] to-[var(--pc-accent)] transition-all duration-500"
              style={{ width: `${nextUnlock.progressPct}%` }}
            />
          </div>
        )}
      </SurfaceCard>

      {/* Guided Video Masterclasses Grid */}
      <section aria-labelledby="guided-videos-grid-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="guided-videos-grid-heading"
            className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]"
          >
            Guided Visual Sessions
          </h3>
          <span className="text-xs text-[var(--pc-muted)] flex items-center gap-1.5">
            <ZenHeadphonesIcon className="w-4 h-4 text-[var(--pc-accent)]" />
            8D Spatial Ambient Audio Included
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {videoLessons.map((video) => {
            const palette = getScenePalette(video.scene, false);
            return (
              <SurfaceCard
                key={video.id}
                padding="none"
                interactive={video.unlocked}
                className={`overflow-hidden flex flex-col justify-between ${
                  video.unlocked ? '' : 'opacity-90'
                }`}
              >
                {/* Visual Preview Header */}
                <div
                  className="h-48 sm:h-52 p-4 pb-8 flex flex-col justify-between relative text-white overflow-hidden"
                  style={{
                    background: `radial-gradient(circle at 75% 22%, rgba(255,255,255,0.18) 0%, transparent 55%), linear-gradient(135deg, ${palette.bg1} 0%, ${palette.bg2} 100%)`,
                  }}
                >
                  <div className="relative z-10 flex items-center justify-between gap-2 text-xs font-medium">
                    <span className="opacity-90">
                      Lesson {video.order} · {video.category}
                    </span>
                    <span className="font-mono-tabular opacity-90">{video.durationMinutes} min</span>
                  </div>

                  <div className="relative z-10 flex items-center justify-between gap-3">
                    {video.unlocked ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                        <ZenUnlockIcon className="w-4 h-4" />
                        {video.watched ? 'Watched' : 'Unlocked'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                        <ZenLockIcon className="w-4 h-4" />
                        Needs {video.remainingPoints} more pts
                      </span>
                    )}
                    <div className="w-9 h-9 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                      {video.unlocked ? (
                        <ZenVideoIcon className="w-4 h-4 text-white" />
                      ) : (
                        <ZenLockIcon className="w-4 h-4 text-white/85" />
                      )}
                    </div>
                  </div>

                  <div
                    className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[var(--pc-surface)] via-[var(--pc-surface)]/45 to-transparent pointer-events-none"
                    aria-hidden="true"
                  />
                </div>

                {/* Metadata & Action */}
                <div className="relative -mt-3 p-5 pt-2 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <h4 className="font-display text-xl font-semibold text-[var(--pc-charcoal)]">
                      {video.title}
                    </h4>
                    <p className="text-xs text-[var(--pc-muted)] mt-1 leading-relaxed">
                      {video.subtitle}
                    </p>
                  </div>

                  {video.unlocked ? (
                    <PrimaryButton
                      fullWidth
                      onClick={() => {
                        audioEngine.unlockAudio();
                        setSelectedVideoId(video.id);
                        navigate('video-player', { tab: 'practice', id: video.id });
                      }}
                    >
                      <ZenPlayIcon filled className="w-4 h-4" />
                      {video.watched ? 'Watch Again' : 'Watch Guided Video'}
                    </PrimaryButton>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-[var(--pc-muted)] font-mono-tabular">
                        <span>{video.unlockHint}</span>
                        <span>{video.progressPct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--pc-mist)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--pc-action)] transition-all duration-500"
                          style={{ width: `${video.progressPct}%` }}
                        />
                      </div>
                      <CalmButton
                        fullWidth
                        onClick={() => navigate('goals-home', { tab: 'progress' })}
                      >
                        Earn +{video.remainingPoints} pts via Goals
                        <ZenArrowRightIcon className="w-4 h-4" />
                      </CalmButton>
                    </div>
                  )}
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      </section>

      {/* Feature Unlocks Vault */}
      <section aria-labelledby="feature-vault-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3
            id="feature-vault-heading"
            className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]"
          >
            Sanctuary Feature Unlocks
          </h3>
          <span className="text-xs text-[var(--pc-muted)]">Unlocked automatically by your points</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {featureUnlocks.map((feat) => (
            <SurfaceCard key={feat.id} elevated={feat.unlocked} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-semibold flex items-center gap-1.5 ${
                    feat.unlocked ? 'text-[var(--pc-cyan-ink)]' : 'text-[var(--pc-muted)]'
                  }`}
                >
                  {feat.unlocked ? (
                    <>
                      <ZenDawnStarIcon className="w-4 h-4" /> Unlocked
                    </>
                  ) : (
                    <>
                      <ZenLockIcon className="w-4 h-4" /> {feat.remainingPoints} pts away
                    </>
                  )}
                </span>
                <span className="font-mono-tabular text-xs text-[var(--pc-muted)]">
                  {feat.minPointsToUnlock} pts
                </span>
              </div>
              <h4 className="font-display text-xl font-semibold text-[var(--pc-charcoal)]">
                {feat.title}
              </h4>
              <p className="text-xs text-[var(--pc-muted)] leading-relaxed">{feat.description}</p>
            </SurfaceCard>
          ))}
        </div>
      </section>
    </div>
  );
};
