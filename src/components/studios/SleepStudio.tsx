import React, { useState } from 'react';
import {
  AUDIO_ALBUMS,
  BINAURAL_PRESETS,
  PURE_TONE_PRESETS,
  SANCTUARY_IMAGES,
  SLEEP_ROUTINES,
  SOUND_TRACKS,
} from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import { audioEngine } from '../../utils/audioEngine';
import { formatTimeMMSS, SPATIAL_AUDIO_MODES } from '../../utils/wellnessLogic';
import { ImmersiveSessionShell } from '../visuals/ImmersiveSessionShell';
import { HeadphoneTipBanner } from '../audio/HeadphoneTipBanner';
import { FullBleedStageBackdrop, GradientHeroBanner } from '../ui/EditorialPrimitives';
import {
  PrimaryButton,
  ResilientImage,
  SanctuaryAura,
  SliderControl,
  ToggleSwitch,
} from '../ui/Primitives';
import {
  ZenBreathIcon,
  ZenDiscIcon,
  ZenHeadphonesIcon,
  ZenMoonIcon,
  ZenPauseIcon,
  ZenPlayIcon,
  ZenSkipBackIcon,
  ZenSkipForwardIcon,
  ZenSlidersIcon,
  ZenStopIcon,
} from '../ui/ZenIcons';

export const SleepStudio: React.FC = () => {
  const {
    view,
    navigate,
    preferences,
    audioState,
    startAudioMix,
    startAlbumTrack,
    nextAlbumTrack,
    prevAlbumTrack,
    setSelectedAlbumId,
    setAlbumReturnView,
    toggleAudioPause,
    stopAudio,
    updateAudioVolume,
    setSleepTimerMinutes,
    setSpatial8DEnabled,
    setSpatial8DMode,
    setSelectedBreathingId,
    recordCompletedSession,
  } = useWellness();

  const [fadeOutEnabled, setFadeOutEnabled] = useState(true);
  const [sleepDrawerOpen, setSleepDrawerOpen] = useState(false);

  const sleepAlbums = AUDIO_ALBUMS.filter((a) => a.featuredInSleep);
  const sleepSounds = SOUND_TRACKS.filter((s) => s.sleepFriendly !== false);

  useMobileThumbBar(
    view === 'sleep-home'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('practice-hub', { tab: 'practice' }),
          },
          secondary: {
            label: 'Mixer',
            icon: <ZenSlidersIcon className="w-4 h-4" />,
            onClick: () => navigate('sound-mixer', { tab: 'practice' }),
          },
          primary: {
            label: 'Play Sleep Album',
            icon: <ZenMoonIcon className="w-4 h-4" />,
            onClick: () => {
              audioEngine.unlockAudio();
              startAlbumTrack('album-nocturnal-monsoon', 0, { fadeOut: fadeOutEnabled });
              recordCompletedSession('Sleep', 'Nocturnal Monsoon Sleep Album', 15);
              navigate('sleep-player', { tab: 'practice' });
            },
          },
        }
      : view === 'sleep-library'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('sleep-home', { tab: 'practice' }),
          },
          primary: {
            label: 'Open Sleep Mixer',
            icon: <ZenSlidersIcon className="w-4 h-4" />,
            onClick: () => navigate('sound-mixer', { tab: 'practice' }),
          },
        }
      : null
  );

  const sleepQuickMixes = [
    {
      id: 'qm-monsoon',
      title: 'Rain, Thunder & Frogs',
      subtitle: 'Nocturnal Storm & Marsh · 30m Fade-Out',
      layers: [
        { id: 'rain' as const, volume: 0.62 },
        { id: 'thunder' as const, volume: 0.42 },
        { id: 'frogs' as const, volume: 0.42 },
        { id: 'crickets' as const, volume: 0.28 },
      ],
      binauralId: 'none' as const,
      pureToneId: 'none' as const,
    },
    {
      id: 'qm-3hz',
      title: '3 Hz Delta Night Drift',
      subtitle: 'Brown Hush + 174 Hz + 3 Hz Delta',
      layers: [
        { id: 'night' as const, volume: 0.68 },
        { id: 'rain' as const, volume: 0.28 },
      ],
      binauralId: 'delta-3' as const,
      pureToneId: 'tone-174' as const,
    },
    {
      id: 'qm-hearth',
      title: 'Hearth, Owls & Crickets',
      subtitle: 'Warm Cabin & Woodland Night',
      layers: [
        { id: 'fireplace' as const, volume: 0.56 },
        { id: 'owls' as const, volume: 0.42 },
        { id: 'crickets' as const, volume: 0.34 },
        { id: 'wind' as const, volume: 0.24 },
      ],
      binauralId: 'none' as const,
      pureToneId: 'none' as const,
    },
  ];

  // Midnight Forest Night-toned wrapper for Sleep Sanctuary
  const NightContainer: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="relative overflow-hidden rounded-3xl bg-[#071610] text-[#F3F1EA] p-5 sm:p-8 border border-[#D4AF37]/20 space-y-7">
      <SanctuaryAura />
      <div className="relative z-10 space-y-7">{children}</div>
    </div>
  );

  // Screen 33 — Sleep Home
  if (view === 'sleep-home') {
    return (
      <NightContainer>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => navigate('practice-hub', { tab: 'practice' })}
              className="inline-flex items-center min-h-[44px] px-2 -ml-2 text-xs text-[#D4AF37] hover:underline mb-1 cursor-pointer"
            >
              ← Back to Practice Studios
            </button>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#F3F1EA]">
              Sleep Sanctuary
            </h2>
            <p className="text-sm text-[#9BB0A5] mt-1">
              Multi-track nocturnal albums, wildlife wind-downs, 3 Hz Delta night drift, and gentle
              fade-out.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('sound-mixer', { tab: 'practice' })}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#132E22] hover:bg-[#1A3C2D] border border-[#D4AF37]/25 text-sm font-medium text-[#F3F1EA] transition-colors cursor-pointer"
            >
              <ZenSlidersIcon className="w-5 h-5 text-[#D4AF37]" />
              Custom Sleep Mixer
            </button>
            <button
              type="button"
              onClick={() => navigate('sleep-library', { tab: 'practice' })}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#132E22] hover:bg-[#1A3C2D] border border-[#D4AF37]/25 text-sm font-medium text-[#F3F1EA] transition-colors cursor-pointer"
            >
              Sleep Stems ({sleepSounds.length})
            </button>
          </div>
        </div>

        {/* Hero Wind-Down */}
        <GradientHeroBanner
          image={SANCTUARY_IMAGES.sleep}
          imageAlt="Peaceful midnight emerald bedroom sanctuary"
          variant="sleep"
        >
          <div className="space-y-4">
            <div>
              <div className="text-xs font-semibold text-[#D4AF37]">Featured Sleep Journey</div>
              <h3 className="font-display text-2xl sm:text-[32px] font-semibold text-[#F3F1EA] mt-1 leading-tight">
                Nocturnal Monsoon &amp; 3 Hz Drift
              </h3>
              <p className="text-sm text-[#C7D3CC] mt-2 leading-relaxed">
                Travel across 5 seamless chapters from courtyard rain into distant thunder, marsh
                tree frogs, woodland owls, and a 3 Hz Delta fade-out. Not a medical sleep treatment.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlockAudio();
                  startAlbumTrack('album-nocturnal-monsoon', 0, { fadeOut: fadeOutEnabled });
                  recordCompletedSession('Sleep', 'Nocturnal Monsoon Sleep Album', 15);
                  navigate('sleep-player', { tab: 'practice' });
                }}
                className="inline-flex items-center gap-2 min-h-[48px] px-6 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E3C565] text-[#0B1F17] text-base font-semibold shadow-md transition-colors cursor-pointer"
              >
                <ZenMoonIcon className="w-5 h-5" />
                Play Sleep Album
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlockAudio();
                  setSelectedBreathingId('four-seven-eight');
                  navigate('breathing-setup', { tab: 'practice', id: 'four-seven-eight' });
                }}
                className="inline-flex items-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-[#D4AF37]/30 text-sm font-medium text-[#F3F1EA] hover:bg-white/5 transition-colors cursor-pointer"
              >
                <ZenBreathIcon className="w-5 h-5" />
                Bedtime Breathing
              </button>
            </div>
          </div>
        </GradientHeroBanner>

        <HeadphoneTipBanner
          variant="night"
          title="Best experienced with headphones"
          message="Wear stereo headphones for the smoothest night hush, 8D depth, and gentle 3 Hz Delta drift. Keep volume soft for comfortable rest."
        />

        {/* Sleep Albums Collection */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-semibold text-[#F3F1EA] flex items-center gap-2">
              <ZenDiscIcon className="w-5 h-5 text-[#D4AF37]" />
              Sleep &amp; Night Albums
            </h3>
            <button
              type="button"
              onClick={() => navigate('sound-albums', { tab: 'practice' })}
              className="min-h-[44px] px-2 text-xs text-[#D4AF37] hover:underline cursor-pointer"
            >
              All albums &amp; beat tapes
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {sleepAlbums.map((album) => {
              const totalMin = album.tracks.reduce((acc, t) => acc + t.durationMinutes, 0);
              return (
                <article
                  key={album.id}
                  className="group relative rounded-3xl overflow-hidden bg-[#0E251C] border border-[#D4AF37]/20 min-h-[300px] flex flex-col justify-end shadow-lg transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <ResilientImage
                    src={album.coverImage}
                    alt={album.title}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#0E251C] via-[#0E251C]/72 to-black/10"
                    aria-hidden="true"
                  />
                  <div className="relative z-10 p-5 pt-24 flex flex-col justify-between gap-4">
                    <div>
                      <div className="text-[11px] font-medium text-[#D4AF37]">
                        {album.kind} · {album.tracks.length} tracks · {totalMin}m
                      </div>
                      <h4 className="font-display text-xl font-semibold text-[#F3F1EA] mt-0.5 leading-snug">
                        {album.title}
                      </h4>
                      <p className="text-xs text-[#C7D3CC] mt-1 line-clamp-2 leading-relaxed">
                        {album.subtitle}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          audioEngine.unlockAudio();
                          startAlbumTrack(album.id, 0, { fadeOut: fadeOutEnabled });
                          navigate('sleep-player', { tab: 'practice' });
                        }}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E3C565] text-[#0B1F17] text-sm font-semibold cursor-pointer transition-colors"
                      >
                        <ZenPlayIcon filled className="w-4 h-4" />
                        Play
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAlbumReturnView('sleep-home');
                          setSelectedAlbumId(album.id);
                          navigate('sound-album-details', { tab: 'practice', id: album.id });
                        }}
                        className="inline-flex items-center justify-center min-h-[46px] px-4 rounded-xl bg-black/30 hover:bg-black/45 border border-[#D4AF37]/30 text-xs font-medium text-[#F3F1EA] cursor-pointer transition-colors"
                      >
                        Tracks
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Quick Multi-Layer Sleep Combos */}
        <section className="space-y-3">
          <h3 className="font-display text-xl font-medium text-[#F3F1EA]">Quick Sleep Blends</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {sleepQuickMixes.map((mix) => (
              <div
                key={mix.id}
                className="p-4 rounded-2xl bg-[#0E251C] border border-[#D4AF37]/15 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-[11px] text-[#D4AF37]">{mix.layers.length} Night Stems</div>
                  <h4 className="font-display text-lg font-medium mt-0.5">{mix.title}</h4>
                  <p className="text-xs text-[#9BB0A5] mt-1">{mix.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlockAudio();
                    startAudioMix({
                      title: mix.title,
                      subtitle: mix.subtitle,
                      layers: mix.layers,
                      pureToneId: mix.pureToneId,
                      pureToneVolume: 0.18,
                      binauralId: mix.binauralId,
                      binauralVolume: 0.22,
                      timerMinutes: 30,
                      fadeOut: fadeOutEnabled,
                    });
                    navigate('sleep-player', { tab: 'practice' });
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#132E22] hover:bg-[#1A3C2D] border border-[#D4AF37]/30 text-sm font-medium text-[#F3F1EA] cursor-pointer transition-colors"
                >
                  <ZenPlayIcon filled className="w-4 h-4 text-[#D4AF37]" />
                  Listen Tonight
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Routines */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SLEEP_ROUTINES.map((r) => (
            <div
              key={r.id}
              className="p-5 rounded-2xl bg-[#0E251C] border border-[#D4AF37]/15 space-y-3"
            >
              <div className="text-xs text-[#D4AF37]">Bedtime Routine · {r.durationMinutes} min</div>
              <h4 className="font-display text-lg font-medium">{r.title}</h4>
              <ol className="space-y-1.5 text-xs text-[#9BB0A5] list-decimal list-inside">
                {r.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </NightContainer>
    );
  }

  // Screen 34 — Expanded Sleep Audio Library (12 Stems + Sleep Frequencies)
  if (view === 'sleep-library') {
    return (
      <NightContainer>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => navigate('sleep-home', { tab: 'practice' })}
              className="inline-flex items-center min-h-[44px] px-2 -ml-2 text-xs text-[#D4AF37] hover:underline mb-1 cursor-pointer"
            >
              ← Back to Sleep Home
            </button>
            <h2 className="font-display text-2xl font-medium">Sleep Audio Library</h2>
            <p className="text-xs text-[#9BB0A5] mt-1">
              Rain, thunder, ocean waves, tree frogs, night crickets, owls, hearth embers, and 3 Hz
              drift.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('sound-mixer', { tab: 'practice' })}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#D4AF37] text-[#0B1F17] text-sm font-semibold cursor-pointer"
          >
            <ZenSlidersIcon className="w-5 h-5" />
            Layer Multiple in Mixer
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sleepSounds.map((sound) => (
            <div
              key={sound.id}
              className="p-5 rounded-2xl bg-[#0E251C] border border-[#D4AF37]/15 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="text-xs text-[#D4AF37]">
                  {sound.group} · {sound.category}
                </div>
                <h3 className="font-display text-lg font-medium mt-1">{sound.title}</h3>
                <p className="text-xs text-[#9BB0A5] mt-1.5 leading-relaxed">{sound.description}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlockAudio();
                  startAudioMix({
                    title: sound.title,
                    subtitle: 'Sleep Audio · Fade-Out Ready',
                    layers: [{ id: sound.id, volume: 0.55 }],
                    timerMinutes: 30,
                    fadeOut: fadeOutEnabled,
                  });
                  navigate('sleep-player', { tab: 'practice' });
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E3C565] text-[#0B1F17] text-sm font-semibold transition-colors cursor-pointer"
              >
                <ZenPlayIcon filled className="w-5 h-5" />
                Open Sleep Player
              </button>
            </div>
          ))}
        </div>
      </NightContainer>
    );
  }

  // Screen 35 — Sleep Player (Full-Screen Nocturnal Starlight Aurora Stage)
  if (view === 'sleep-player') {
    const activeAlbum = audioState.activeAlbumId
      ? AUDIO_ALBUMS.find((a) => a.id === audioState.activeAlbumId) || null
      : null;

    const pureTone =
      audioState.pureToneId !== 'none'
        ? PURE_TONE_PRESETS.find((t) => t.id === audioState.pureToneId)
        : null;
    const binaural =
      audioState.binauralId !== 'none'
        ? BINAURAL_PRESETS.find((b) => b.id === audioState.binauralId)
        : null;
    const isActuallyPlaying = audioState.isPlaying && !audioState.isPaused;

    return (
      <ImmersiveSessionShell
        paletteId="sleep"
        breathIntensity={isActuallyPlaying ? 0.35 : 0.2}
        energy={isActuallyPlaying ? 0.28 : 0.1}
        paused={!isActuallyPlaying}
        reducedMotion={preferences.accessibility.reducedMotion}
        stageBackdrop={
          <FullBleedStageBackdrop
            image={activeAlbum?.coverImage || SANCTUARY_IMAGES.sleep}
            alt={activeAlbum?.title || audioState.title}
          />
        }
        onBack={() => {
          setSleepDrawerOpen(false);
          navigate('sleep-home', { tab: 'practice' });
        }}
        topCenter={
          <div className="text-[11px] font-semibold uppercase tracking-wider text-white/75 truncate">
            Night Sanctuary · {fadeOutEnabled ? 'Fade-out ready' : 'Steady drift'}
          </div>
        }
        topRight={
          <div className="font-mono-tabular text-sm font-semibold px-3.5 py-2 rounded-full bg-black/35 border border-white/20 text-white">
            {formatTimeMMSS(audioState.remainingSeconds)}
          </div>
        }
        bottomControls={
          <div className="w-full max-w-xl flex flex-wrap items-center justify-center gap-2.5">
            {activeAlbum && (
              <button
                type="button"
                aria-label="Previous sleep track"
                onClick={() => {
                  audioEngine.unlockAudio();
                  prevAlbumTrack();
                }}
                className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] px-3.5 rounded-full bg-black/35 hover:bg-black/50 border border-white/20 text-white cursor-pointer"
              >
                <ZenSkipBackIcon className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              aria-label={isActuallyPlaying ? 'Pause sleep audio' : 'Play sleep audio'}
              onClick={() => {
                audioEngine.unlockAudio();
                if (audioState.isPlaying) {
                  toggleAudioPause();
                } else {
                  startAudioMix({
                    title: audioState.title,
                    subtitle: audioState.subtitle,
                    layers: audioState.layers,
                    pureToneId: audioState.pureToneId,
                    pureToneVolume: audioState.pureToneVolume,
                    binauralId: audioState.binauralId,
                    binauralVolume: audioState.binauralVolume,
                    activeAlbumId: audioState.activeAlbumId,
                    activeTrackIndex: audioState.activeTrackIndex,
                    timerMinutes: audioState.timerMinutes || 30,
                    fadeOut: fadeOutEnabled,
                  });
                }
              }}
              className="w-16 h-16 rounded-full bg-white text-[#16133B] shadow-2xl flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer shrink-0"
            >
              {isActuallyPlaying ? (
                <ZenPauseIcon className="w-7 h-7" />
              ) : (
                <ZenPlayIcon filled className="w-7 h-7 ml-0.5" />
              )}
            </button>

            {activeAlbum && (
              <button
                type="button"
                aria-label="Next sleep track"
                onClick={() => {
                  audioEngine.unlockAudio();
                  nextAlbumTrack();
                }}
                className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] px-3.5 rounded-full bg-black/35 hover:bg-black/50 border border-white/20 text-white cursor-pointer"
              >
                <ZenSkipForwardIcon className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              aria-expanded={sleepDrawerOpen}
              onClick={() => setSleepDrawerOpen(true)}
              className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-full bg-black/35 hover:bg-black/50 border border-white/20 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <ZenSlidersIcon className="w-4 h-4" />
              <span>Timer, Volume &amp; 8D</span>
            </button>
          </div>
        }
        footerNote="Best experienced with headphones · Screen dims naturally as controls fade"
        sheetOpen={sleepDrawerOpen}
        onCloseSheet={() => setSleepDrawerOpen(false)}
        sheetTitle="Sleep Sanctuary Controls"
        sheetContent={
          <div className="space-y-5">
            <HeadphoneTipBanner
              variant="overlay"
              title="Use headphones for deepest calm"
              message="Stereo headphones give you clean low-end warmth, accurate 3 Hz / 2 Hz binaural separation, and enveloping 8D spatial sound."
            />
            {activeAlbum && (
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlockAudio();
                    prevAlbumTrack();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[46px] px-4 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                >
                  <ZenSkipBackIcon className="w-4 h-4" />
                  Previous
                </button>
                <span className="text-xs font-mono-tabular text-white/80">
                  Track {audioState.activeTrackIndex + 1} of {activeAlbum.tracks.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlockAudio();
                    nextAlbumTrack();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[46px] px-4 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                >
                  Next
                  <ZenSkipForwardIcon className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-white/85">
                <span>Night Volume</span>
                <span className="font-mono-tabular">
                  {Math.round(preferences.audio.defaultVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                aria-label="Night Volume"
                min={0}
                max={1}
                step={0.02}
                value={preferences.audio.defaultVolume}
                onChange={(e) => updateAudioVolume(parseFloat(e.target.value))}
                className="w-full accent-[#8B7CF8] cursor-pointer"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {[15, 30, 45, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSleepTimerMinutes(m, fadeOutEnabled)}
                  className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    audioState.timerMinutes === m
                      ? 'bg-white text-[#16133B]'
                      : 'bg-white/12 text-white border border-white/15 hover:bg-white/20'
                  }`}
                >
                  {m} min
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-white/15 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-white">8D Spatial Audio</div>
                  <div className="text-xs text-white/70">Envelops stems softly around headphones</div>
                </div>
                <button
                  type="button"
                  aria-pressed={preferences.audio.spatial8DEnabled}
                  onClick={() => {
                    audioEngine.unlockAudio();
                    setSpatial8DEnabled(!preferences.audio.spatial8DEnabled);
                  }}
                  className={`min-h-[44px] px-5 rounded-full text-xs font-semibold cursor-pointer ${
                    preferences.audio.spatial8DEnabled
                      ? 'bg-white text-[#16133B]'
                      : 'bg-white/15 text-white'
                  }`}
                >
                  {preferences.audio.spatial8DEnabled ? 'On' : 'Off'}
                </button>
              </div>

              {preferences.audio.spatial8DEnabled && (
                <div className="grid grid-cols-3 gap-2">
                  {SPATIAL_AUDIO_MODES.map((m) => {
                    const selected = preferences.audio.spatial8DMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          audioEngine.unlockAudio();
                          setSpatial8DMode(m.id);
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                          selected
                            ? 'bg-white text-[#16133B]'
                            : 'bg-white/10 text-white border border-white/15 hover:bg-white/20'
                        }`}
                      >
                        <ZenHeadphonesIcon className="w-3.5 h-3.5" animated={false} />
                        <span>{m.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-white/85">Gentle audio fade-out</span>
              <button
                type="button"
                aria-pressed={fadeOutEnabled}
                onClick={() => {
                  const next = !fadeOutEnabled;
                  setFadeOutEnabled(next);
                  setSleepTimerMinutes(audioState.timerMinutes, next);
                }}
                className={`min-h-[44px] px-5 rounded-full text-xs font-semibold cursor-pointer ${
                  fadeOutEnabled ? 'bg-white text-[#16133B]' : 'bg-white/15 text-white'
                }`}
              >
                {fadeOutEnabled ? 'Enabled' : 'Off'}
              </button>
            </div>

            <button
              type="button"
              disabled={!audioState.isPlaying}
              onClick={stopAudio}
              className="inline-flex items-center gap-2 min-h-[46px] px-4 py-2 rounded-xl bg-white/12 hover:bg-white/20 disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
            >
              <ZenStopIcon className="w-4 h-4" />
              Stop Audio
            </button>
          </div>
        }
      >
        <div className="max-w-lg mx-auto flex flex-col items-center text-center space-y-3 sm:space-y-4 pt-[8dvh] sm:pt-[22dvh] pb-1">
          {!activeAlbum && (
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-black/28 border border-white/20 flex items-center justify-center shadow-lg">
              <ZenMoonIcon className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
            </div>
          )}

          <div className="space-y-1.5 sm:space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-white/80 drop-shadow-sm">
              {audioState.subtitle}
            </div>
            <h2 className="font-display text-3xl sm:text-5xl font-semibold text-white drop-shadow-md leading-tight">
              {audioState.title}
            </h2>
            <p className="text-xs sm:text-sm text-white/85 drop-shadow-sm">
              {audioState.layers
                .map((l) => SOUND_TRACKS.find((s) => s.id === l.id)?.title || l.id)
                .join(' · ')}
              {pureTone ? ` · ${pureTone.hz} Hz` : ''}
              {binaural ? ` · ${binaural.beatHz} Hz ${binaural.band}` : ''}
            </p>
          </div>
        </div>
      </ImmersiveSessionShell>
    );
  }

  return null;
};
