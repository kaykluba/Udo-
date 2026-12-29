import React, { useState } from 'react';
import {
  AUDIO_ALBUMS,
  BINAURAL_PRESETS,
  PURE_TONE_PRESETS,
  SANCTUARY_IMAGES,
  SOUND_TRACKS,
} from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import {
  MelodyMood,
  MelodyPhasingMode,
  SoundLayerConfig,
  SoundLayerGroup,
  SoundSourceId,
  TimeSignature,
} from '../../types/wellness';
import { audioEngine } from '../../utils/audioEngine';
import { computeMasterWarmthHz } from '../../utils/audioSafety';
import {
  clampBpm,
  DEFAULT_BPM,
  DEFAULT_SONG_THEME_ID,
  DEFAULT_TIME_SIGNATURE,
  MAX_BPM,
  MIN_BPM,
  SONG_THEMES,
} from '../../utils/songEngine';
import {
  AuroraThemeId,
  cycleWorldIndex,
  formatTimeMMSS,
  normalizeSavedMix,
} from '../../utils/wellnessLogic';
import { SpatialRadar } from '../audio/SpatialRadar';
import { HeadphoneTipBanner } from '../audio/HeadphoneTipBanner';
import { ImmersiveSessionShell } from '../visuals/ImmersiveSessionShell';
import { FullBleedStageBackdrop, GradientHeroBanner } from '../ui/EditorialPrimitives';
import { FluidCard, SoundIconTile } from '../ui/FluidCard';
import {
  CalmButton,
  InputField,
  PrimaryButton,
  ResilientImage,
  SecondaryButton,
  SectionHeading,
  SliderControl,
  SurfaceCard,
  ToggleSwitch,
} from '../ui/Primitives';
import {
  EqualizerBars,
  getSoundStemIcon,
  ZenBookmarkIcon,
  ZenBowlIcon,
  ZenChevronLeftIcon,
  ZenDiscIcon,
  ZenHeadphonesIcon,
  ZenHeartIcon,
  ZenLayersIcon,
  ZenPauseIcon,
  ZenPlayIcon,
  ZenPlusIcon,
  ZenSaveIcon,
  ZenShareIcon,
  ZenSkipBackIcon,
  ZenSkipForwardIcon,
  ZenSlidersIcon,
  ZenStopIcon,
  ZenTrashIcon,
  ZenVolumeOffIcon,
  ZenVolumeOnIcon,
} from '../ui/ZenIcons';

interface SoothingWorldPreset {
  id: string;
  auroraId: AuroraThemeId;
  label: string;
  subtitle: string;
  variant: 'primary' | 'secondary' | 'warm' | 'cool';
  iconId: SoundSourceId;
  layers: SoundLayerConfig[];
  pureToneId: string | 'none';
}

const SOOTHING_WORLDS: SoothingWorldPreset[] = [
  {
    id: 'world-sahel',
    auroraId: 'classic',
    label: 'Sahel Twilight',
    subtitle: 'West African kora · Mbira · Crickets',
    variant: 'warm',
    iconId: 'kora',
    layers: [
      { id: 'kora', volume: 0.66 },
      { id: 'kalimba', volume: 0.44 },
      { id: 'instrumental', volume: 0.36 },
      { id: 'crickets', volume: 0.3 },
    ],
    pureToneId: 'none',
  },
  {
    id: 'world-waves',
    auroraId: 'waves',
    label: 'Waves',
    subtitle: 'Ocean surf · Wind · Singing bowls',
    variant: 'cool',
    iconId: 'ocean',
    layers: [
      { id: 'ocean', volume: 0.7 },
      { id: 'wind', volume: 0.32 },
      { id: 'bowls', volume: 0.28 },
    ],
    pureToneId: 'none',
  },
  {
    id: 'world-rain',
    auroraId: 'rain',
    label: 'Rain',
    subtitle: 'Courtyard rain · Distant thunder',
    variant: 'primary',
    iconId: 'rain',
    layers: [
      { id: 'rain', volume: 0.72 },
      { id: 'thunder', volume: 0.35 },
      { id: 'forest', volume: 0.25 },
    ],
    pureToneId: 'none',
  },
  {
    id: 'world-classic',
    auroraId: 'classic',
    label: 'Classic',
    subtitle: 'Felt piano · Harmonium & soft hearth',
    variant: 'warm',
    iconId: 'instrumental',
    layers: [
      { id: 'instrumental', volume: 0.6 },
      { id: 'fireplace', volume: 0.34 },
      { id: 'rain', volume: 0.32 },
    ],
    pureToneId: 'none',
  },
  {
    id: 'world-night',
    auroraId: 'night',
    label: 'Night Meadow',
    subtitle: 'Crickets · Frogs · Night owls',
    variant: 'secondary',
    iconId: 'crickets',
    layers: [
      { id: 'crickets', volume: 0.55 },
      { id: 'frogs', volume: 0.45 },
      { id: 'owls', volume: 0.34 },
      { id: 'night', volume: 0.42 },
    ],
    pureToneId: 'none',
  },
];

const LAYER_GROUPS: SoundLayerGroup[] = [
  'Melody & Heritage',
  'Weather & Water',
  'Night Wildlife',
  'Acoustic & Rest',
];

const MELODY_MOOD_OPTIONS: { id: MelodyMood; label: string; desc: string }[] = [
  { id: 'balanced', label: 'Blend', desc: 'Ambient chords + African phrases' },
  { id: 'ambient', label: 'Ambient', desc: 'Felt piano & serene pentatonic' },
  { id: 'african', label: 'African', desc: 'Flute, kora, oud, mbira & udu' },
];

const MELODY_PHASING_OPTIONS: { id: MelodyPhasingMode; label: string; desc: string }[] = [
  {
    id: 'story-circle',
    label: 'Story Circle',
    desc: 'Call & answer with quiet breathing pauses',
  },
  {
    id: 'weave',
    label: 'Weave',
    desc: 'Continuous gentle interlocking flow',
  },
];

const STARTER_RECIPES: {
  id: string;
  label: string;
  name: string;
  layers: SoundLayerConfig[];
  pureToneId: string | 'none';
  binauralId: string | 'none';
  timerMinutes: number;
}[] = [
  {
    id: 'story-circle-flute-kora',
    label: 'Flute, Kora & Udu',
    name: 'Story Circle: Flute, Kora & Udu',
    layers: [
      { id: 'flute', volume: 0.64 },
      { id: 'kora', volume: 0.6 },
      { id: 'udu', volume: 0.38 },
      { id: 'crickets', volume: 0.26 },
    ],
    pureToneId: 'none',
    binauralId: 'none',
    timerMinutes: 20,
  },
  {
    id: 'sahel-kora-rain',
    label: 'Kora, Mbira & Rain',
    name: 'Sahel Twilight Kora & Rain',
    layers: [
      { id: 'kora', volume: 0.66 },
      { id: 'kalimba', volume: 0.44 },
      { id: 'balafon', volume: 0.32 },
      { id: 'rain', volume: 0.44 },
      { id: 'crickets', volume: 0.26 },
    ],
    pureToneId: 'none',
    binauralId: 'none',
    timerMinutes: 20,
  },
  {
    id: 'monsoon-choir',
    label: '6-Layer Monsoon & Marsh',
    name: 'Monsoon, Thunder & Marsh Choir',
    layers: [
      { id: 'rain', volume: 0.68 },
      { id: 'thunder', volume: 0.48 },
      { id: 'frogs', volume: 0.5 },
      { id: 'crickets', volume: 0.36 },
      { id: 'water', volume: 0.28 },
      { id: 'owls', volume: 0.34 },
    ],
    pureToneId: 'none',
    binauralId: 'none',
    timerMinutes: 20,
  },
  {
    id: '528-bowls',
    label: '528 Hz + 6 Hz Bowls & Rain',
    name: '528 Hz Solar Bowls & Rain',
    layers: [
      { id: 'rain', volume: 0.56 },
      { id: 'bowls', volume: 0.44 },
      { id: 'forest', volume: 0.32 },
    ],
    pureToneId: 'tone-528',
    binauralId: 'theta-6',
    timerMinutes: 15,
  },
  {
    id: '40hz-clarity',
    label: '40 Hz + 696 Hz Focus Mix',
    name: '40 Hz Clarity Desk Sanctuary',
    layers: [
      { id: 'rain', volume: 0.52 },
      { id: 'water', volume: 0.38 },
      { id: 'wind', volume: 0.28 },
      { id: 'instrumental', volume: 0.32 },
    ],
    pureToneId: 'tone-696',
    binauralId: 'gamma-40',
    timerMinutes: 20,
  },
  {
    id: '3hz-midnight',
    label: '3 Hz + Owls & Hearth (6 Layers)',
    name: '3 Hz Deep Forest Night Canopy',
    layers: [
      { id: 'night', volume: 0.65 },
      { id: 'fireplace', volume: 0.42 },
      { id: 'owls', volume: 0.38 },
      { id: 'crickets', volume: 0.3 },
      { id: 'frogs', volume: 0.28 },
      { id: 'wind', volume: 0.25 },
    ],
    pureToneId: 'tone-174',
    binauralId: 'delta-3',
    timerMinutes: 30,
  },
];

function summarizeLayerNames(layers: SoundLayerConfig[]): string {
  return layers
    .map((l) => SOUND_TRACKS.find((s) => s.id === l.id)?.title || l.id)
    .join(' + ');
}

function summarizeFrequencyText(pureToneId?: string | 'none', binauralId?: string | 'none'): string {
  const parts: string[] = [];
  if (pureToneId && pureToneId !== 'none') {
    const pt = PURE_TONE_PRESETS.find((t) => t.id === pureToneId);
    if (pt) parts.push(`${pt.hz} Hz`);
  }
  if (binauralId && binauralId !== 'none') {
    const bn = BINAURAL_PRESETS.find((b) => b.id === binauralId);
    if (bn) parts.push(`${bn.beatHz} Hz ${bn.band}`);
  }
  return parts.join(' · ');
}

export const SoundStudio: React.FC = () => {
  const {
    view,
    navigate,
    preferences,
    updatePreferences,
    savedMixes,
    saveCustomMix,
    deleteSavedMix,
    selectedAlbumId,
    setSelectedAlbumId,
    selectedWorldId,
    setSelectedWorldId,
    albumReturnView,
    setAlbumReturnView,
    mixerDraft,
    setMixerDraft,
    audioState,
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
    toggleFavorite,
    toggleOfflineSaved,
    showToast,
  } = useWellness();

  const toneWarmth = preferences.audio.toneWarmth ?? 0.55;
  const melodyPresence = preferences.audio.melodyPresence ?? 0.68;
  const melodyMood = preferences.audio.melodyMood || 'balanced';
  const melodyPhasing = preferences.audio.melodyPhasing || 'story-circle';
  const songThemeId = preferences.audio.songThemeId || DEFAULT_SONG_THEME_ID;
  const timeSignature: TimeSignature = preferences.audio.timeSignature || DEFAULT_TIME_SIGNATURE;
  const bpm = clampBpm(preferences.audio.bpm ?? DEFAULT_BPM);
  const warmthHzLabel = `${(computeMasterWarmthHz(toneWarmth) / 1000).toFixed(1)} kHz`;

  // Multi-layer mixer draft state backed by WellnessContext (persists across view navigation)
  const {
    name: mixName,
    layers: draftLayers,
    pureToneId,
    pureToneVolume,
    binauralId,
    binauralVolume,
    timerMinutes,
  } = mixerDraft;
  const setMixName = (name: string) => setMixerDraft((prev) => ({ ...prev, name }));
  const setDraftLayers = (layers: SoundLayerConfig[]) =>
    setMixerDraft((prev) => ({ ...prev, layers }));
  const setPureToneId = (id: string | 'none') =>
    setMixerDraft((prev) => ({ ...prev, pureToneId: id }));
  const setPureToneVolume = (vol: number) =>
    setMixerDraft((prev) => ({ ...prev, pureToneVolume: vol }));
  const setBinauralId = (id: string | 'none') =>
    setMixerDraft((prev) => ({ ...prev, binauralId: id }));
  const setBinauralVolume = (vol: number) =>
    setMixerDraft((prev) => ({ ...prev, binauralVolume: vol }));
  const setTimerMinutes = (mins: number) =>
    setMixerDraft((prev) => ({ ...prev, timerMinutes: mins }));

  const [liveSync, setLiveSync] = useState(true);
  const [audioDrawerOpen, setAudioDrawerOpen] = useState(false);

  const toggleDraftLayer = (id: SoundSourceId) => {
    const exists = draftLayers.some((l) => l.id === id);
    const next = exists
      ? draftLayers.filter((l) => l.id !== id)
      : [...draftLayers, { id, volume: 0.55 }];
    setDraftLayers(next);
    if (liveSync && audioState.isPlaying) {
      updateActiveMixLayers(next);
    }
  };

  const setDraftLayerVolumeUpsert = (id: SoundSourceId, volume: number) => {
    let next: SoundLayerConfig[];
    if (volume <= 0.01) {
      next = draftLayers.filter((l) => l.id !== id);
    } else if (draftLayers.some((l) => l.id === id)) {
      next = draftLayers.map((l) => (l.id === id ? { ...l, volume } : l));
    } else {
      next = [...draftLayers, { id, volume }];
    }
    setDraftLayers(next);
    if (liveSync && audioState.isPlaying) {
      updateActiveMixLayers(next);
    }
  };

  const loadIntoMixer = (opts: {
    name: string;
    layers: SoundLayerConfig[];
    pureToneId?: string | 'none';
    pureToneVolume?: number;
    binauralId?: string | 'none';
    binauralVolume?: number;
    timerMinutes?: number;
  }) => {
    setMixName(opts.name);
    setDraftLayers(opts.layers);
    setPureToneId(opts.pureToneId ?? 'none');
    setPureToneVolume(opts.pureToneVolume ?? 0.26);
    setBinauralId(opts.binauralId ?? 'none');
    setBinauralVolume(opts.binauralVolume ?? 0.24);
    setTimerMinutes(opts.timerMinutes ?? 20);
    navigate('sound-mixer', { tab: 'practice' });
  };

  const activeFreqText = summarizeFrequencyText(pureToneId, binauralId);
  const currentAlbum = AUDIO_ALBUMS.find((a) => a.id === selectedAlbumId) || AUDIO_ALBUMS[0];

  const handleSaveCustomMix = () => {
    if (!mixName.trim()) {
      showToast('Please enter a name for your mix.', 'warning');
      return;
    }
    if (draftLayers.length === 0 && pureToneId === 'none' && binauralId === 'none') {
      showToast('Activate at least one sound or frequency layer first.', 'warning');
      return;
    }
    saveCustomMix({
      id: `mix-${Date.now()}`,
      name: mixName.trim(),
      layers: draftLayers,
      pureToneId,
      pureToneVolume,
      binauralId,
      binauralVolume,
      timerMinutes,
    });
  };

  useMobileThumbBar(
    view === 'sound-home'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('practice-hub', { tab: 'practice' }),
          },
          secondary: {
            label: preferences.audio.spatial8DEnabled ? '8D: On' : '8D: Off',
            icon: (
              <ZenHeadphonesIcon
                className="w-4 h-4"
                animated={preferences.audio.spatial8DEnabled}
              />
            ),
            onClick: () => {
              audioEngine.unlockAudio();
              setSpatial8DEnabled(!preferences.audio.spatial8DEnabled);
            },
          },
          primary: {
            label: 'Open Mixer',
            icon: <ZenSlidersIcon className="w-4 h-4" />,
            onClick: () => navigate('sound-mixer', { tab: 'practice' }),
          },
        }
      : view === 'sound-albums'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('sound-home', { tab: 'practice' }),
          },
          primary: {
            label: 'Open Sound Mixer',
            icon: <ZenSlidersIcon className="w-4 h-4" />,
            onClick: () => navigate('sound-mixer', { tab: 'practice' }),
          },
        }
      : view === 'sound-album-details'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate(albumReturnView || 'sound-albums', { tab: 'practice' }),
          },
          secondary: {
            label: 'Mixer',
            icon: <ZenSlidersIcon className="w-4 h-4" />,
            onClick: () => {
              const first = currentAlbum.tracks[0];
              loadIntoMixer({
                name: `${currentAlbum.title} Remix`,
                layers: first.layers,
                pureToneId: first.pureToneId,
                pureToneVolume: first.pureToneVolume,
                binauralId: first.binauralId,
                binauralVolume: first.binauralVolume,
                timerMinutes: first.durationMinutes,
              });
            },
          },
          primary: {
            label: 'Start Album',
            icon: <ZenPlayIcon filled className="w-4 h-4" />,
            onClick: () => {
              audioEngine.unlockAudio();
              startAlbumTrack(currentAlbum.id, 0);
              navigate(albumReturnView === 'sleep-home' ? 'sleep-player' : 'sound-player', {
                tab: 'practice',
              });
            },
          },
        }
      : view === 'sound-library'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('sound-home', { tab: 'practice' }),
          },
          primary: {
            label: `Open Mixer (${draftLayers.length})`,
            icon: <ZenLayersIcon className="w-4 h-4" />,
            onClick: () => navigate('sound-mixer', { tab: 'practice' }),
          },
        }
      : view === 'sound-binaural'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('sound-home', { tab: 'practice' }),
          },
          primary: {
            label: 'Open Mixer',
            icon: <ZenSlidersIcon className="w-4 h-4" />,
            onClick: () => navigate('sound-mixer', { tab: 'practice' }),
          },
        }
      : view === 'sound-mixer'
      ? {
          back: {
            label: 'Back',
            onClick: () => navigate('sound-home', { tab: 'practice' }),
          },
          secondary: {
            label: 'Save Mix',
            icon: <ZenSaveIcon className="w-4 h-4" />,
            onClick: handleSaveCustomMix,
          },
          primary: {
            label: `Play Mix (${draftLayers.length})`,
            icon: <ZenPlayIcon filled className="w-4 h-4" />,
            disabled: draftLayers.length === 0 && pureToneId === 'none' && binauralId === 'none',
            onClick: () => {
              audioEngine.unlockAudio();
              startAudioMix({
                title: mixName.trim() || 'Custom Sanctuary Mix',
                subtitle: `${draftLayers.length} Active Layers${
                  activeFreqText ? ` · ${activeFreqText}` : ''
                }`,
                layers: draftLayers,
                pureToneId,
                pureToneVolume,
                binauralId,
                binauralVolume,
                timerMinutes,
              });
              navigate('sound-player', { tab: 'practice' });
            },
          },
        }
      : null
  );

  // Screen 28 — Sound Studio Home
  if (view === 'sound-home') {
    return (
      <div className="space-y-7">
        <SectionHeading
          title="Sound Studio"
          subtitle="19 hybrid stems including Call & Response Fulani flute, kora, oud, mbira, balafon, udu, nature beds, and pure tones."
          onBack={() => navigate('practice-hub', { tab: 'practice' })}
          action={
            <div className="hidden lg:flex flex-wrap items-center gap-2">
              <SecondaryButton
                aria-pressed={preferences.audio.spatial8DEnabled}
                onClick={() => {
                  audioEngine.unlockAudio();
                  setSpatial8DEnabled(!preferences.audio.spatial8DEnabled);
                }}
              >
                <ZenHeadphonesIcon className="w-5 h-5" animated={preferences.audio.spatial8DEnabled} />
                {preferences.audio.spatial8DEnabled ? '8D Audio: On' : '8D Audio: Off'}
              </SecondaryButton>
              <PrimaryButton onClick={() => navigate('sound-mixer', { tab: 'practice' })}>
                <ZenSlidersIcon className="w-5 h-5" />
                Open Sound Mixer
              </PrimaryButton>
            </div>
          }
        />

        <GradientHeroBanner
          image={SANCTUARY_IMAGES.albumSahel}
          imageAlt="Handcrafted West African kora calabash harp-lute and thumb piano at dusk"
          variant="surface"
        >
          <div className="space-y-4">
            <div>
              <div className="text-xs font-semibold text-[var(--pc-accent)]">
                Call &amp; Response African Soundscapes · 19 Stems
              </div>
              <h3 className="font-display text-2xl sm:text-[32px] font-semibold text-[var(--pc-charcoal)] mt-1 leading-tight">
                Step inside living melodies, flute, kora &amp; rain
              </h3>
              <p className="text-sm text-[var(--pc-muted)] mt-2 leading-relaxed">
                Hear Fulani reed flute call across the room while kora, North African oud, mbira,
                and warm udu answer with breathing pauses — layered with stereo rain and 432/528 Hz.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <PrimaryButton onClick={() => navigate('sound-albums', { tab: 'practice' })}>
                <ZenDiscIcon className="w-5 h-5" />
                Albums &amp; Beat Tapes
              </PrimaryButton>
              <SecondaryButton onClick={() => navigate('sound-library', { tab: 'practice' })}>
                19-Stem Library
              </SecondaryButton>
              <SecondaryButton onClick={() => navigate('sound-binaural', { tab: 'practice' })}>
                528 / 696 / 40 / 6 / 3 Hz
              </SecondaryButton>
              <CalmButton onClick={() => navigate('sound-player', { tab: 'practice' })}>
                Active Player
              </CalmButton>
            </div>
          </div>
        </GradientHeroBanner>

        <HeadphoneTipBanner
          title="Best experienced with headphones"
          message="For clean multi-layer clarity, true 8D spatial soundstage, and accurate 3 / 6 / 10 / 40 Hz binaural separation, listen with stereo headphones."
        />

        {/* Soothing Fluid Sound Worlds Carousel / Grid */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xl font-medium text-[var(--pc-charcoal)]">
              Soothing Sound Worlds
            </h3>
            <span className="text-xs text-[var(--pc-muted)]">Tap any atmosphere to enter full player</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {SOOTHING_WORLDS.map((world) => {
              const WorldIcon = getSoundStemIcon(world.iconId);
              const isWorldActive =
                audioState.isPlaying &&
                !audioState.isPaused &&
                audioState.title === `${world.label} Soundscape`;
              return (
                <FluidCard
                  key={world.id}
                  variant={world.variant}
                  actionLabel={`Play ${world.label} sound world`}
                  onAction={() => {
                    audioEngine.unlockAudio();
                    setSelectedWorldId(world.id);
                    startAudioMix({
                      title: `${world.label} Soundscape`,
                      subtitle: world.subtitle,
                      layers: world.layers,
                      pureToneId: world.pureToneId,
                      pureToneVolume: 0.22,
                      timerMinutes: 20,
                    });
                    navigate('sound-player', { tab: 'practice' });
                  }}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <WorldIcon className="w-8 h-8" animated={isWorldActive} />
                      <EqualizerBars active={isWorldActive} barClassName="bg-white" />
                    </div>
                    <div>
                      <h4 className="font-display text-2xl font-semibold leading-tight">
                        {world.label}
                      </h4>
                      <p className="text-xs opacity-90 mt-1">{world.subtitle}</p>
                    </div>
                  </div>
                </FluidCard>
              );
            })}
          </div>
        </section>

        {/* Albums & Beat Tapes Showcase */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xl font-medium text-[var(--pc-charcoal)]">
              Albums &amp; Beat Tapes
            </h3>
            <button
              type="button"
              onClick={() => navigate('sound-albums', { tab: 'practice' })}
              className="inline-flex items-center min-h-[44px] px-2 -mr-2 text-xs font-medium text-[#1B3B2B] dark:text-[#D4AF37] hover:underline cursor-pointer whitespace-nowrap"
            >
              View all {AUDIO_ALBUMS.length} albums
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {AUDIO_ALBUMS.slice(0, 3).map((album) => {
              const totalMin = album.tracks.reduce((acc, t) => acc + t.durationMinutes, 0);
              return (
                <article
                  key={album.id}
                  className="group relative rounded-3xl overflow-hidden border border-[var(--pc-border)] shadow-md min-h-[300px] flex flex-col justify-end text-white transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <ResilientImage
                    src={album.coverImage}
                    alt={album.title}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#0B1F17]/95 via-[#0B1F17]/65 to-transparent"
                    aria-hidden="true"
                  />
                  <div className="relative z-10 p-6 pt-24 space-y-3">
                    <div>
                      <div className="text-xs font-medium text-[#E3C565]">
                        {album.kind} · {album.tracks.length} tracks · {totalMin}m
                      </div>
                      <h4 className="font-display text-2xl font-semibold text-white mt-0.5 leading-snug">
                        {album.title}
                      </h4>
                      <p className="text-xs text-white/85 mt-1 line-clamp-2 leading-relaxed">
                        {album.subtitle}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          audioEngine.unlockAudio();
                          startAlbumTrack(album.id, 0);
                          navigate('sound-player', { tab: 'practice' });
                        }}
                        className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-full bg-white text-[#16133B] hover:bg-[#EAE7FF] text-xs font-semibold shadow-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ZenPlayIcon filled className="w-4 h-4" />
                        Play Album
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAlbumReturnView('sound-home');
                          setSelectedAlbumId(album.id);
                          navigate('sound-album-details', { tab: 'practice', id: album.id });
                        }}
                        className="inline-flex items-center min-h-[44px] px-4 py-2 rounded-full bg-black/35 hover:bg-black/55 border border-white/25 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Tracklist
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Multi-Layer Saved Mixes */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xl font-medium text-[var(--pc-charcoal)]">
              Saved Multi-Layer Mixes
            </h3>
            <button
              type="button"
              onClick={() => navigate('sound-mixer', { tab: 'practice' })}
              className="inline-flex items-center min-h-[44px] px-2 -mr-2 text-xs font-medium text-[#1B3B2B] dark:text-[#D4AF37] hover:underline cursor-pointer whitespace-nowrap"
            >
              Build custom mix
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedMixes.map((rawMix) => {
              const norm = normalizeSavedMix(rawMix);
              const freqText = summarizeFrequencyText(norm.pureToneId, norm.binauralId);
              return (
                <SurfaceCard key={rawMix.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium text-sm text-[var(--pc-charcoal)] truncate">
                      {rawMix.name}
                    </div>
                    <div className="text-xs text-[var(--pc-muted)] mt-0.5 truncate">
                      {norm.layers.length} layers ({summarizeLayerNames(norm.layers)})
                    </div>
                    <div className="text-xs text-[var(--pc-muted)] mt-0.5 font-mono-tabular">
                      {norm.timerMinutes} min{freqText ? ` · ${freqText}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <SecondaryButton
                      onClick={() => {
                        audioEngine.unlockAudio();
                        startAudioMix({
                          title: rawMix.name,
                          subtitle: `${norm.layers.length}-Layer Saved Mix`,
                          layers: norm.layers,
                          pureToneId: norm.pureToneId,
                          pureToneVolume: norm.pureToneVolume,
                          binauralId: norm.binauralId,
                          binauralVolume: norm.binauralVolume,
                          timerMinutes: norm.timerMinutes,
                        });
                        navigate('sound-player', { tab: 'practice' });
                      }}
                    >
                      <ZenPlayIcon filled className="w-4 h-4" />
                      Play
                    </SecondaryButton>
                    <button
                      type="button"
                      aria-label={`Edit mix ${rawMix.name} in mixer`}
                      onClick={() =>
                        loadIntoMixer({
                          name: rawMix.name,
                          layers: norm.layers,
                          pureToneId: norm.pureToneId,
                          pureToneVolume: norm.pureToneVolume,
                          binauralId: norm.binauralId,
                          binauralVolume: norm.binauralVolume,
                          timerMinutes: norm.timerMinutes,
                        })
                      }
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--pc-muted)] hover:text-[#1B3B2B] dark:hover:text-[#D4AF37] cursor-pointer"
                    >
                      <ZenSlidersIcon className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete mix ${rawMix.name}`}
                      onClick={() => deleteSavedMix(rawMix.id)}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--pc-muted)] hover:text-rose-600 cursor-pointer"
                    >
                      <ZenTrashIcon className="w-5 h-5" />
                    </button>
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // Screen — Albums & Beat Tapes Directory
  if (view === 'sound-albums') {
    return (
      <div className="space-y-6">
        <SectionHeading
          title="Albums & Beat Tapes"
          subtitle="Multi-track sound journeys, nocturnal sleep albums, and focus frequency suites."
          onBack={() => navigate('sound-home', { tab: 'practice' })}
          action={
            <div className="hidden lg:block">
              <SecondaryButton onClick={() => navigate('sound-mixer', { tab: 'practice' })}>
                <ZenSlidersIcon className="w-5 h-5" />
                Open Sound Mixer
              </SecondaryButton>
            </div>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {AUDIO_ALBUMS.map((album) => {
            const totalMin = album.tracks.reduce((acc, t) => acc + t.durationMinutes, 0);
            return (
              <SurfaceCard key={album.id} padding="none" className="overflow-hidden flex flex-col">
                <div className="relative h-64 sm:h-72 w-full overflow-hidden">
                  <ResilientImage
                    src={album.coverImage}
                    alt={`${album.title} album cover`}
                    className="w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[var(--pc-surface)] via-[var(--pc-surface)]/35 to-transparent"
                    aria-hidden="true"
                  />
                </div>
                <div className="relative -mt-6 p-5 pt-2 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="text-xs text-[var(--pc-muted)]">
                      {album.kind} · {album.tracks.length} tracks · {totalMin} min total
                    </div>
                    <h3 className="font-display text-xl font-medium text-[var(--pc-charcoal)]">
                      {album.title}
                    </h3>
                    <p className="text-xs text-[var(--pc-muted)] leading-relaxed">
                      {album.description}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <PrimaryButton
                      onClick={() => {
                        audioEngine.unlockAudio();
                        startAlbumTrack(album.id, 0);
                        navigate('sound-player', { tab: 'practice' });
                      }}
                    >
                      <ZenPlayIcon filled className="w-5 h-5" />
                      Play Album
                    </PrimaryButton>
                    <SecondaryButton
                      onClick={() => {
                        setAlbumReturnView('sound-albums');
                        setSelectedAlbumId(album.id);
                        navigate('sound-album-details', { tab: 'practice', id: album.id });
                      }}
                    >
                      Open Tracklist
                    </SecondaryButton>
                  </div>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      </div>
    );
  }

  // Screen — Album Details & Tracklist (Seamless Edge-Faded Hero + One-Tap Track Cards)
  if (view === 'sound-album-details') {
    const album = AUDIO_ALBUMS.find((a) => a.id === selectedAlbumId) || AUDIO_ALBUMS[0];
    const totalMin = album.tracks.reduce((acc, t) => acc + t.durationMinutes, 0);
    const isFav = (preferences.favoriteIds || []).includes(album.id);
    const isOffline = (preferences.offlineSavedIds || []).includes(album.id);

    const handleShareAlbum = async () => {
      const shareText = `${album.title} — ${album.subtitle} on Udo`;
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({ title: album.title, text: shareText });
          showToast(`Shared "${album.title}".`, 'success');
          return;
        } catch {
          // Fall through to clipboard copy
        }
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(shareText);
          showToast(`Copied "${album.title}" link note to clipboard.`, 'success');
          return;
        } catch {
          // Fall through
        }
      }
      showToast(`Ready to share: ${album.title}`, 'calm');
    };

    return (
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Seamless Edge-Faded Top Hero */}
        <div className="relative rounded-3xl overflow-hidden border border-[var(--pc-border)] min-h-[360px] sm:min-h-[420px] flex flex-col justify-between">
          <ResilientImage
            src={album.coverImage}
            alt={album.title}
            className="absolute inset-0 w-full h-full object-cover"
          />
          {/* Soft seamless bottom fade dissolving artwork smoothly */}
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0B1F17] via-[#0B1F17]/60 to-black/15"
            aria-hidden="true"
          />

          <div className="relative z-10 p-5 flex items-center justify-between">
            <button
              type="button"
              aria-label="Back to albums"
              onClick={() => navigate(albumReturnView || 'sound-albums', { tab: 'practice' })}
              className="w-11 h-11 rounded-full bg-[#0B1F17]/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-[#F6F4EE] hover:bg-[#0B1F17]/80 transition-colors cursor-pointer"
            >
              <ZenChevronLeftIcon className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={() => toggleOfflineSaved(album.id, album.title)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-full bg-[#0B1F17]/55 backdrop-blur-md border border-white/15 text-xs font-medium text-[#F6F4EE] hover:bg-[#0B1F17]/80 transition-colors cursor-pointer"
            >
              <ZenBookmarkIcon
                filled={isOffline}
                className={`w-4 h-4 ${isOffline ? 'text-[#D4AF37]' : ''}`}
              />
              <span>{isOffline ? 'Offline Ready' : 'Save Offline'}</span>
            </button>
          </div>

          <div className="relative z-10 p-6 sm:p-8 text-[#F6F4EE] space-y-2.5">
            <div className="text-xs font-medium text-[#E3C565]">
              {album.kind} · {album.tracks.length} tracks · {totalMin} min · Auto-advance enabled
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-white leading-tight">
              {album.title}
            </h1>
            <p className="text-sm text-[#E7ECE6]/90 max-w-2xl leading-relaxed">
              {album.description}
            </p>
          </div>
        </div>

        {/* Zen-Style Action Row: Start / Add to Favorites / Share / Customize */}
        <div className="flex flex-wrap items-center gap-3">
          <PrimaryButton
            onClick={() => {
              audioEngine.unlockAudio();
              startAlbumTrack(album.id, 0);
              navigate(albumReturnView === 'sleep-home' ? 'sleep-player' : 'sound-player', {
                tab: 'practice',
              });
            }}
          >
            <ZenPlayIcon filled className="w-5 h-5" />
            Start
          </PrimaryButton>

          <SecondaryButton
            aria-pressed={isFav}
            onClick={() => toggleFavorite(album.id, album.title)}
          >
            <ZenHeartIcon
              filled={isFav}
              className={`w-5 h-5 ${isFav ? 'text-[#B38B32] dark:text-[#D4AF37]' : ''}`}
            />
            {isFav ? 'Favorited' : 'Add to Favorites'}
          </SecondaryButton>

          <CalmButton onClick={handleShareAlbum}>
            <ZenShareIcon className="w-5 h-5" />
            Share
          </CalmButton>

          <CalmButton
            onClick={() => {
              const first = album.tracks[0];
              loadIntoMixer({
                name: `${album.title} Remix`,
                layers: first.layers,
                pureToneId: first.pureToneId,
                pureToneVolume: first.pureToneVolume,
                binauralId: first.binauralId,
                binauralVolume: first.binauralVolume,
                timerMinutes: first.durationMinutes,
              });
            }}
          >
            <ZenSlidersIcon className="w-5 h-5" />
            Customize in Mixer
          </CalmButton>
        </div>

        <HeadphoneTipBanner
          title="Best experienced with headphones"
          message="Wear stereo headphones for the cleanest warmth, seamless transitions, 8D depth, and binaural clarity across every chapter of this album."
        />

        {/* Clean Stacked Track Cards with Circular Play Triggers */}
        <div className="space-y-3">
          <h2 className="font-display text-xl font-medium text-[var(--pc-charcoal)]">
            Tracklist
          </h2>
          <div className="space-y-3">
            {album.tracks.map((track, index) => {
              const isThisPlaying =
                audioState.isPlaying &&
                audioState.activeAlbumId === album.id &&
                audioState.activeTrackIndex === index;
              const freqText = summarizeFrequencyText(track.pureToneId, track.binauralId);
              return (
                <SurfaceCard
                  key={track.id}
                  className={`flex items-center justify-between gap-4 transition-colors ${
                    isThisPlaying
                      ? 'border-[#1B3B2B] dark:border-[#D4AF37] bg-[#E7ECE6]/55 dark:bg-[#1A3C2D]/85'
                      : ''
                  }`}
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <button
                      type="button"
                      aria-label={isThisPlaying ? `Playing ${track.title}` : `Play ${track.title}`}
                      onClick={() => {
                        audioEngine.unlockAudio();
                        startAlbumTrack(album.id, index);
                        navigate(
                          albumReturnView === 'sleep-home' ? 'sleep-player' : 'sound-player',
                          { tab: 'practice' }
                        );
                      }}
                      className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-transform hover:scale-105 cursor-pointer mt-0.5 ${
                        isThisPlaying
                          ? 'bg-[#D4AF37] text-[#0B1F17]'
                          : 'bg-[#1B3B2B] text-[#F6F4EE] dark:bg-[#F6F4EE] dark:text-[#14261D]'
                      }`}
                    >
                      <ZenPlayIcon filled className="w-5 h-5 ml-0.5" />
                    </button>

                    <div className="space-y-1 min-w-0">
                      <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)]">
                        {track.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--pc-muted)] leading-relaxed">
                        {track.description}
                      </p>
                      <div className="text-[11px] text-[var(--pc-muted)] font-mono-tabular">
                        {track.durationMinutes} min · {summarizeLayerNames(track.layers)}
                        {freqText ? ` · ${freqText}` : ''}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label={`Customize ${track.title} in mixer`}
                    onClick={() =>
                      loadIntoMixer({
                        name: track.title.replace(/^\d+\.\s*/, ''),
                        layers: track.layers,
                        pureToneId: track.pureToneId,
                        pureToneVolume: track.pureToneVolume,
                        binauralId: track.binauralId,
                        binauralVolume: track.binauralVolume,
                        timerMinutes: track.durationMinutes,
                      })
                    }
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--pc-border)] text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)] hover:bg-[#E7ECE6]/55 dark:hover:bg-[#1A3C2D] cursor-pointer shrink-0"
                  >
                    <ZenSlidersIcon className="w-5 h-5" />
                  </button>
                </SurfaceCard>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Screen 29 — Grouped 19-Stem Sound Library
  if (view === 'sound-library') {
    return (
      <div className="space-y-8">
        <SectionHeading
          title="19-Stem Sound Library"
          subtitle="Fulani flute, kora, oud, mbira, balafon, udu clay pot, felt piano, weather, night wildlife, and acoustic rooms."
          onBack={() => navigate('sound-home', { tab: 'practice' })}
          action={
            <div className="hidden lg:block">
              <PrimaryButton onClick={() => navigate('sound-mixer', { tab: 'practice' })}>
                <ZenLayersIcon className="w-5 h-5" />
                Open Sound Mixer ({draftLayers.length})
              </PrimaryButton>
            </div>
          }
        />

        {LAYER_GROUPS.map((group) => {
          const items = SOUND_TRACKS.filter((s) => s.group === group);
          return (
            <section key={group} className="space-y-3">
              <h3 className="font-display text-xl font-medium text-[var(--pc-charcoal)]">{group}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((track) => {
                  const inDraft = draftLayers.some((l) => l.id === track.id);
                  const StemIcon = getSoundStemIcon(track.id);
                  return (
                    <SurfaceCard key={track.id} className="flex flex-col justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-[var(--pc-mist)] text-[var(--pc-action)] flex items-center justify-center shrink-0">
                          <StemIcon className="w-7 h-7" animated />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs text-[var(--pc-muted)]">
                            {track.category} · {track.durationLabel}
                          </div>
                          <h4 className="font-display text-lg font-medium text-[var(--pc-charcoal)] mt-0.5">
                            {track.title}
                          </h4>
                          <p className="text-xs text-[var(--pc-muted)] mt-1 leading-relaxed">
                            {track.description}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <PrimaryButton
                          fullWidth
                          onClick={() => {
                            audioEngine.unlockAudio();
                            startAudioMix({
                              title: track.title,
                              subtitle: `${track.group} · Solo Stem`,
                              layers: [{ id: track.id, volume: 0.65 }],
                              timerMinutes: 15,
                            });
                            navigate('sound-player', { tab: 'practice' });
                          }}
                        >
                          <ZenPlayIcon filled className="w-5 h-5" />
                          Play
                        </PrimaryButton>
                        <SecondaryButton
                          onClick={() => {
                            if (!inDraft) {
                              toggleDraftLayer(track.id);
                              showToast(`Added "${track.title}" to Sound Mixer.`, 'success');
                            } else {
                              navigate('sound-mixer', { tab: 'practice' });
                            }
                          }}
                        >
                          <ZenPlusIcon className="w-5 h-5" />
                          {inDraft ? 'In Mixer' : 'Layer'}
                        </SecondaryButton>
                      </div>
                    </SurfaceCard>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    );
  }

  // Screen 30 — Pure Harmonic Tones & Binaural Suite
  if (view === 'sound-binaural') {
    return (
      <div className="space-y-8">
        <SectionHeading
          title="Harmonic Tones & Binaural Suite"
          subtitle="528 Hz, 696 Hz, 432 Hz, 174 Hz pure tones plus 3 Hz, 6 Hz, 40 Hz, and 10 Hz stereo binaural pulses."
          onBack={() => navigate('sound-home', { tab: 'practice' })}
          action={
            <div className="hidden lg:block">
              <SecondaryButton onClick={() => navigate('sound-mixer', { tab: 'practice' })}>
                <ZenSlidersIcon className="w-5 h-5" />
                Combine in Mixer
              </SecondaryButton>
            </div>
          }
        />

        <HeadphoneTipBanner
          title="Headphones recommended for best clarity"
          message="Pure harmonic tones sound warm on speakers, and stereo headphones unlock the fullest 3 / 6 / 10 / 40 Hz binaural beat separation at comfortable volume."
        />

        {/* Pure Harmonic Tones Section */}
        <section className="space-y-4">
          <div>
            <h3 className="font-display text-xl font-medium text-[var(--pc-charcoal)]">
              Pure Harmonic Tones (528 Hz · 696 Hz · 432 Hz · 174 Hz)
            </h3>
            <p className="text-xs text-[var(--pc-muted)] mt-1">
              Single centered harmonic carriers cushioned an octave below — comfortable on both speakers
              and headphones.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PURE_TONE_PRESETS.map((tone) => (
              <SurfaceCard key={tone.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="text-xs text-[var(--pc-muted)] font-mono-tabular">
                    {tone.hz} Hz · {tone.subtitle}
                  </div>
                  <h4 className="font-display text-lg font-medium text-[var(--pc-charcoal)]">
                    {tone.title}
                  </h4>
                  <p className="text-xs text-[var(--pc-muted)] leading-relaxed">{tone.description}</p>
                  <p className="text-[11px] text-[var(--pc-muted)]">{tone.safetyInfo}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <PrimaryButton
                    onClick={() => {
                      audioEngine.unlockAudio();
                      startAudioMix({
                        title: tone.title,
                        subtitle: `${tone.hz} Hz Pure Tone + Courtyard Rain`,
                        layers: [{ id: 'rain', volume: 0.42 }],
                        pureToneId: tone.id,
                        pureToneVolume: 0.28,
                        timerMinutes: 15,
                      });
                      navigate('sound-player', { tab: 'practice' });
                    }}
                  >
                    <ZenPlayIcon filled className="w-5 h-5" />
                    Play with Rain
                  </PrimaryButton>
                  <SecondaryButton
                    onClick={() => {
                      setPureToneId(tone.id);
                      navigate('sound-mixer', { tab: 'practice' });
                    }}
                  >
                    Use in Mixer
                  </SecondaryButton>
                </div>
              </SurfaceCard>
            ))}
          </div>
        </section>

        {/* Stereo Binaural Pulses Section */}
        <section className="space-y-4">
          <SurfaceCard className="bg-[#E7ECE6]/60 dark:bg-[#1A3C2D] space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-medium text-[var(--pc-charcoal)]">
              <ZenHeadphonesIcon className="w-5 h-5 text-[#1B3B2B] dark:text-[#D4AF37]" />
              <span>Stereo Binaural Pulses (3 Hz · 6 Hz · 10 Hz · 40 Hz)</span>
            </div>
            <p className="text-xs text-[var(--pc-muted)] leading-relaxed">
              Two slightly different sine frequencies are sent to left and right channels (for
              example 200 Hz left and 206 Hz right for a gentle 6 Hz difference). Acoustic listening
              experience only — not medical or neurological therapy.
            </p>
            <ToggleSwitch
              label="Mono-compatible gentle tone alternative"
              description="Switches binaural beats to a softly amplitude-modulated centered tone for speakers"
              checked={preferences.audio.monoCompatibleBinaural}
              onChange={(checked) =>
                updatePreferences((prev) => ({
                  ...prev,
                  audio: { ...prev.audio, monoCompatibleBinaural: checked },
                }))
              }
            />
          </SurfaceCard>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {BINAURAL_PRESETS.map((preset) => (
              <SurfaceCard key={preset.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="text-xs text-[var(--pc-muted)] font-mono-tabular">
                    {preset.band} · {preset.beatHz} Hz difference · L {preset.baseHz} Hz / R{' '}
                    {preset.baseHz + preset.beatHz} Hz
                  </div>
                  <h4 className="font-display text-lg font-medium text-[var(--pc-charcoal)]">
                    {preset.title}
                  </h4>
                  <p className="text-xs text-[var(--pc-muted)] leading-relaxed">{preset.purpose}</p>
                  <p className="text-[11px] text-[var(--pc-muted)]">
                    {preset.headphoneGuidance} {preset.safetyInfo}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <PrimaryButton
                    onClick={() => {
                      audioEngine.unlockAudio();
                      startAudioMix({
                        title: preset.title,
                        subtitle: `${preset.band} (${preset.beatHz} Hz) + Soft Rain`,
                        layers: [{ id: 'rain', volume: 0.38 }],
                        binauralId: preset.id,
                        binauralVolume: 0.28,
                        timerMinutes: 15,
                      });
                      navigate('sound-player', { tab: 'practice' });
                    }}
                  >
                    <ZenPlayIcon filled className="w-5 h-5" />
                    Listen with Rain
                  </PrimaryButton>
                  <SecondaryButton
                    onClick={() => {
                      setBinauralId(preset.id);
                      navigate('sound-mixer', { tab: 'practice' });
                    }}
                  >
                    Use in Mixer
                  </SecondaryButton>
                </div>
              </SurfaceCard>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // Screen 31 — 6+ Layer Live Soundboard Mixer
  if (view === 'sound-mixer') {
    return (
      <div className="space-y-6">
        <SectionHeading
          title="Multi-Layer Soundboard Mixer"
          subtitle="Combine 6+ independent weather, wildlife, and acoustic stems alongside pure tones and binaural frequencies."
          onBack={() => navigate('sound-home', { tab: 'practice' })}
          action={
            <div className="hidden lg:flex items-center gap-2">
              <PrimaryButton
                disabled={draftLayers.length === 0 && pureToneId === 'none' && binauralId === 'none'}
                onClick={() => {
                  audioEngine.unlockAudio();
                  startAudioMix({
                    title: mixName.trim() || 'Custom Sanctuary Mix',
                    subtitle: `${draftLayers.length} Active Layers${
                      activeFreqText ? ` · ${activeFreqText}` : ''
                    }`,
                    layers: draftLayers,
                    pureToneId,
                    pureToneVolume,
                    binauralId,
                    binauralVolume,
                    timerMinutes,
                  });
                  navigate('sound-player', { tab: 'practice' });
                }}
              >
                <ZenPlayIcon filled className="w-5 h-5" />
                Play Mix ({draftLayers.length})
              </PrimaryButton>
            </div>
          }
        />

        {/* Quick Starter Presets & Mix Title */}
        <SurfaceCard className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-7">
              <InputField
                label="Mix name"
                value={mixName}
                onChange={(e) => setMixName(e.target.value)}
                placeholder="e.g., Monsoon Rain, Thunder & Frogs"
              />
            </div>
            <div className="md:col-span-5 flex flex-col gap-2 pb-1">
              <ToggleSwitch
                label="Live slider sync"
                description={audioState.isPlaying ? 'Adjusts playing audio live' : 'Syncs once playing'}
                checked={liveSync}
                onChange={setLiveSync}
              />
              <ToggleSwitch
                label="8D Spatial Audio (Headphones)"
                description="3D HRTF surround positioning + warm room acoustics"
                checked={preferences.audio.spatial8DEnabled}
                onChange={(checked) => {
                  audioEngine.unlockAudio();
                  setSpatial8DEnabled(checked);
                }}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs text-[var(--pc-muted)]">Starter Multi-Layer Recipes</div>
            <div className="flex flex-wrap gap-2">
              {STARTER_RECIPES.map((recipe) => (
                <button
                  key={recipe.id}
                  type="button"
                  onClick={() => {
                    setMixName(recipe.name);
                    setDraftLayers(recipe.layers);
                    setPureToneId(recipe.pureToneId);
                    setBinauralId(recipe.binauralId);
                    setTimerMinutes(recipe.timerMinutes);
                    if (liveSync && audioState.isPlaying) {
                      updateActiveMixLayers(recipe.layers);
                      updateActiveFrequencies({
                        pureToneId: recipe.pureToneId,
                        pureToneVolume,
                        binauralId: recipe.binauralId,
                        binauralVolume,
                      });
                    }
                    showToast(`Loaded "${recipe.label}" into mixer.`, 'calm');
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--pc-border)] text-xs font-medium text-[var(--pc-charcoal)] hover:bg-[#E7ECE6]/70 dark:hover:bg-[#1A3C2D] cursor-pointer transition-colors whitespace-nowrap"
                >
                  {recipe.label}
                </button>
              ))}
              {draftLayers.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftLayers([]);
                    if (liveSync && audioState.isPlaying) updateActiveMixLayers([]);
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--pc-muted)] hover:text-rose-600 cursor-pointer whitespace-nowrap"
                >
                  Clear layers
                </button>
              )}
            </div>
          </div>
        </SurfaceCard>

        {/* Tone Warmth (Soft <-> Airy), Melody Presence & African/Ambient Mood */}
        <SurfaceCard className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)]">
                Tone &amp; Melody Sculpting
              </h3>
              <p className="text-xs text-[var(--pc-muted)] mt-0.5">
                Shape air clarity, melody balance, and phrasing style live in real time.
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-[var(--pc-muted)]">
              Ceiling {warmthHzLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <SliderControl
                label="Tone Warmth (Soft ↔ Airy)"
                value={toneWarmth}
                min={0}
                max={1}
                step={0.02}
                onChange={(val) => {
                  audioEngine.unlockAudio();
                  setToneWarmth(val);
                }}
              />
              <div className="flex justify-between text-[11px] text-[var(--pc-muted)]">
                <span>Cozy Sleep (3.8 kHz)</span>
                <span>Open Air (10.5 kHz)</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <SliderControl
                label="Melody Presence"
                value={melodyPresence}
                min={0}
                max={1}
                step={0.02}
                onChange={(val) => {
                  audioEngine.unlockAudio();
                  setMelodyPresence(val);
                }}
              />
              <div className="flex justify-between text-[11px] text-[var(--pc-muted)]">
                <span>Pure Nature</span>
                <span>Inside the Melody</span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <div className="text-xs font-medium text-[var(--pc-charcoal)]">Melody Voice Style</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {MELODY_MOOD_OPTIONS.map((opt) => {
                const active = melodyMood === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      audioEngine.unlockAudio();
                      setMelodyMood(opt.id);
                    }}
                    className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1B3B2B] text-[#F6F4EE] border-[#1B3B2B] dark:bg-[#D4AF37] dark:text-[#0B1F17] dark:border-[#D4AF37]'
                        : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[#E7ECE6]/60 dark:hover:bg-[#1A3C2D]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        active ? 'opacity-90' : 'text-[var(--pc-muted)]'
                      }`}
                    >
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium text-[var(--pc-charcoal)]">
                Call &amp; Response Phasing
              </div>
              <span className="text-[11px] text-[var(--pc-muted)]">
                {melodyMood === 'ambient'
                  ? 'Active in Blend & African styles'
                  : melodyPhasing === 'story-circle'
                  ? 'Left call · quiet breath · right answer'
                  : 'Continuous interlocking circle'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {MELODY_PHASING_OPTIONS.map((opt) => {
                const active = melodyPhasing === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      audioEngine.unlockAudio();
                      setMelodyPhasing(opt.id);
                    }}
                    className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1B3B2B] text-[#F6F4EE] border-[#1B3B2B] dark:bg-[#D4AF37] dark:text-[#0B1F17] dark:border-[#D4AF37]'
                        : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[#E7ECE6]/60 dark:hover:bg-[#1A3C2D]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        active ? 'opacity-90' : 'text-[var(--pc-muted)]'
                      }`}
                    >
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[var(--pc-border)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium text-[var(--pc-charcoal)]">
                Musical Composition &amp; Shared Groove
              </div>
              <span className="text-xs font-mono-tabular text-[var(--pc-muted)]">
                {timeSignature} · {bpm} BPM
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SONG_THEMES.map((theme) => {
                const active = songThemeId === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      audioEngine.unlockAudio();
                      setSongTheme(theme.id);
                    }}
                    className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1B3B2B] text-[#F6F4EE] border-[#1B3B2B] dark:bg-[#D4AF37] dark:text-[#0B1F17] dark:border-[#D4AF37]'
                        : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[#E7ECE6]/60 dark:hover:bg-[#1A3C2D]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{theme.title}</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        active ? 'opacity-90' : 'text-[var(--pc-muted)]'
                      }`}
                    >
                      {theme.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 items-end">
              <div className="space-y-2">
                <div className="text-xs font-medium text-[var(--pc-charcoal)]">Time Signature</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['2/4', '3/4', '4/4'] as TimeSignature[]).map((meter) => {
                    const active = timeSignature === meter;
                    return (
                      <button
                        key={meter}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          audioEngine.unlockAudio();
                          setTimeSignature(meter);
                        }}
                        className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold font-mono-tabular transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1B3B2B] text-[#F6F4EE] border-[#1B3B2B] dark:bg-[#D4AF37] dark:text-[#0B1F17] dark:border-[#D4AF37]'
                            : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[#E7ECE6]/60 dark:hover:bg-[#1A3C2D]'
                        }`}
                      >
                        {meter}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <SliderControl
                  label="Tempo"
                  valueLabel={`${bpm} BPM`}
                  value={bpm}
                  min={MIN_BPM}
                  max={MAX_BPM}
                  step={1}
                  onChange={(val) => {
                    audioEngine.unlockAudio();
                    setBpm(val);
                  }}
                />
                <div className="flex justify-between text-[11px] text-[var(--pc-muted)]">
                  <span>Slow Drift ({MIN_BPM})</span>
                  <span>Flowing ({MAX_BPM})</span>
                </div>
              </div>
            </div>
          </div>
        </SurfaceCard>

        {/* 19 Animated Icon Stems Organized into 4 Clear Groups */}
        <div className="space-y-8">
          {LAYER_GROUPS.map((group) => {
            const stems = SOUND_TRACKS.filter((s) => s.group === group);
            return (
              <section key={group} className="space-y-3.5">
                <div className="flex items-center justify-between border-b border-[var(--pc-border)] pb-2">
                  <h3 className="font-display text-xl font-semibold text-[var(--pc-charcoal)]">
                    {group}
                  </h3>
                  <span className="text-xs text-[var(--pc-muted)] font-mono-tabular">
                    {draftLayers.filter((l) => stems.some((s) => s.id === l.id)).length} active
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                  {stems.map((stem) => {
                    const activeLayer = draftLayers.find((l) => l.id === stem.id);
                    return (
                      <SoundIconTile
                        key={stem.id}
                        sound={stem}
                        volume={activeLayer ? activeLayer.volume : 0}
                        onToggle={() => toggleDraftLayer(stem.id)}
                        onVolumeChange={(val) => setDraftLayerVolumeUpsert(stem.id, val)}
                      />
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Dual Frequency Controls (Pure Tone + Binaural) */}
        <SurfaceCard className="space-y-5">
          <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)]">
            Harmonic &amp; Binaural Frequency Layers
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-3 p-4 rounded-xl border border-[var(--pc-border)]">
              <label
                htmlFor="mixer-pure-tone"
                className="block text-sm font-medium text-[var(--pc-charcoal)]"
              >
                Pure Harmonic Tone (528 / 696 / 432 / 174 Hz)
              </label>
              <select
                id="mixer-pure-tone"
                value={pureToneId}
                onChange={(e) => {
                  const next = e.target.value;
                  setPureToneId(next);
                  if (liveSync && audioState.isPlaying) {
                    updateActiveFrequencies({ pureToneId: next, pureToneVolume });
                  }
                }}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm text-[var(--pc-charcoal)]"
              >
                <option value="none">None</option>
                {PURE_TONE_PRESETS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.hz} Hz — {t.title}
                  </option>
                ))}
              </select>
              {pureToneId !== 'none' && (
                <SliderControl
                  label="Harmonic tone level"
                  value={pureToneVolume}
                  max={0.6}
                  onChange={(val) => {
                    setPureToneVolume(val);
                    if (liveSync && audioState.isPlaying) {
                      updateActiveFrequencies({ pureToneId, pureToneVolume: val });
                    }
                  }}
                />
              )}
            </div>

            <div className="space-y-3 p-4 rounded-xl border border-[var(--pc-border)]">
              <label
                htmlFor="mixer-binaural"
                className="block text-sm font-medium text-[var(--pc-charcoal)]"
              >
                Stereo Binaural Pulse (3 / 6 / 10 / 40 Hz)
              </label>
              <select
                id="mixer-binaural"
                value={binauralId}
                onChange={(e) => {
                  const next = e.target.value;
                  setBinauralId(next);
                  if (liveSync && audioState.isPlaying) {
                    updateActiveFrequencies({ binauralId: next, binauralVolume });
                  }
                }}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm text-[var(--pc-charcoal)]"
              >
                <option value="none">None</option>
                {BINAURAL_PRESETS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.beatHz} Hz ({b.band}) — {b.title}
                  </option>
                ))}
              </select>
              {binauralId !== 'none' && (
                <SliderControl
                  label="Binaural pulse level"
                  value={binauralVolume}
                  max={0.6}
                  onChange={(val) => {
                    setBinauralVolume(val);
                    if (liveSync && audioState.isPlaying) {
                      updateActiveFrequencies({ binauralId, binauralVolume: val });
                    }
                  }}
                />
              )}
            </div>
          </div>

          <div>
            <div className="text-sm font-medium text-[var(--pc-charcoal)] mb-2">Session Timer</div>
            <div className="flex flex-wrap gap-2">
              {[10, 15, 20, 30, 45, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTimerMinutes(m)}
                  className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                    timerMinutes === m
                      ? 'bg-[#1B3B2B] text-[#F6F4EE] border-[#1B3B2B] dark:bg-[#D4AF37] dark:text-[#0B1F17] dark:border-[#D4AF37]'
                      : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[#E7ECE6]/55 dark:hover:bg-[#1A3C2D]'
                  }`}
                >
                  {m} min
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <PrimaryButton
              disabled={draftLayers.length === 0 && pureToneId === 'none' && binauralId === 'none'}
              onClick={() => {
                audioEngine.unlockAudio();
                startAudioMix({
                  title: mixName.trim() || 'Custom Sanctuary Mix',
                  subtitle: `${draftLayers.length} Active Layers${
                    activeFreqText ? ` · ${activeFreqText}` : ''
                  }`,
                  layers: draftLayers,
                  pureToneId,
                  pureToneVolume,
                  binauralId,
                  binauralVolume,
                  timerMinutes,
                });
                navigate('sound-player', { tab: 'practice' });
              }}
            >
              <ZenPlayIcon filled className="w-5 h-5" />
              Play {draftLayers.length}-Layer Mix
            </PrimaryButton>
            <SecondaryButton onClick={handleSaveCustomMix}>
              <ZenSaveIcon className="w-5 h-5" />
              Save Multi-Layer Mix
            </SecondaryButton>
          </div>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 32 — Active Audio Player (Swipeable Full-Screen WebGL Sound Worlds Stage)
  if (view === 'sound-player') {
    const activeAlbum = audioState.activeAlbumId
      ? AUDIO_ALBUMS.find((a) => a.id === audioState.activeAlbumId) || null
      : null;
    const freqText = summarizeFrequencyText(audioState.pureToneId, audioState.binauralId);
    const activeWorldIdx = Math.max(
      0,
      SOOTHING_WORLDS.findIndex((w) => w.id === selectedWorldId)
    );
    const activeWorld = SOOTHING_WORLDS[activeWorldIdx] || SOOTHING_WORLDS[0];
    const isActuallyPlaying = audioState.isPlaying && !audioState.isPaused;
    const WorldStemIcon = getSoundStemIcon(activeWorld.iconId);

    const activateWorldByIndex = (nextIdx: number) => {
      const wrapped = cycleWorldIndex(nextIdx, 0, SOOTHING_WORLDS.length);
      const nextWorld = SOOTHING_WORLDS[wrapped];
      if (!nextWorld) return;
      audioEngine.unlockAudio();
      setSelectedWorldId(nextWorld.id);
      startAudioMix({
        title: `${nextWorld.label} Soundscape`,
        subtitle: nextWorld.subtitle,
        layers: nextWorld.layers,
        pureToneId: nextWorld.pureToneId,
        pureToneVolume: 0.22,
        timerMinutes: audioState.timerMinutes || 20,
      });
    };

    const worldBackdropImage = activeAlbum
      ? activeAlbum.coverImage
      : activeWorld.id === 'world-sahel'
      ? SANCTUARY_IMAGES.albumSahel
      : activeWorld.id === 'world-waves'
      ? SANCTUARY_IMAGES.albumWaters
      : activeWorld.id === 'world-rain'
      ? SANCTUARY_IMAGES.albumMonsoon
      : activeWorld.id === 'world-night'
      ? SANCTUARY_IMAGES.albumCanopy
      : SANCTUARY_IMAGES.sound;

    return (
      <ImmersiveSessionShell
        paletteId={activeWorld.auroraId}
        breathIntensity={isActuallyPlaying ? 0.65 : 0.3}
        energy={isActuallyPlaying ? 0.68 : 0.18}
        paused={!isActuallyPlaying}
        reducedMotion={preferences.accessibility.reducedMotion}
        dataAttributes={{ 'data-sound-world': activeWorld.id }}
        stageBackdrop={
          <FullBleedStageBackdrop
            image={worldBackdropImage}
            alt={activeAlbum ? activeAlbum.title : `${activeWorld.label} sanctuary backdrop`}
          />
        }
        onBack={() => {
          setAudioDrawerOpen(false);
          navigate(activeAlbum ? 'sound-album-details' : 'sound-home', {
            tab: 'practice',
            id: activeAlbum?.id,
          });
        }}
        onSwipeLeft={() => activateWorldByIndex(activeWorldIdx + 1)}
        onSwipeRight={() => activateWorldByIndex(activeWorldIdx - 1)}
        swipeDots={{
          count: SOOTHING_WORLDS.length,
          activeIndex: activeWorldIdx,
          onSelect: activateWorldByIndex,
          labelPrefix: 'Sound World',
        }}
        topCenter={
          <div className="text-[11px] font-semibold uppercase tracking-wider text-white/80 truncate">
            {activeAlbum ? `${activeAlbum.title}` : `Sound World · ${activeWorld.label}`}
          </div>
        }
        topRight={
          <div className="font-mono-tabular text-sm font-semibold px-3.5 py-2 rounded-full bg-black/28 border border-white/20 text-white">
            {audioState.isPlaying ? formatTimeMMSS(audioState.remainingSeconds) : `${audioState.timerMinutes}m`}
          </div>
        }
        bottomControls={
          <div className="w-full max-w-2xl flex flex-col items-center gap-3">
            {/* Primary Playback Transport Controls in Lower Thumb Arc */}
            <div className="flex items-center justify-center gap-3">
              {activeAlbum && (
                <button
                  type="button"
                  aria-label="Previous track"
                  onClick={() => {
                    audioEngine.unlockAudio();
                    prevAlbumTrack();
                  }}
                  className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] px-3.5 rounded-full bg-black/35 hover:bg-black/50 border border-white/20 text-white cursor-pointer transition-colors"
                >
                  <ZenSkipBackIcon className="w-5 h-5" />
                </button>
              )}

              <button
                type="button"
                aria-label={isActuallyPlaying ? 'Pause audio' : 'Start playback'}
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
                      timerMinutes: audioState.timerMinutes,
                      fadeOut: audioState.fadeOut,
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
                  aria-label="Next track"
                  onClick={() => {
                    audioEngine.unlockAudio();
                    nextAlbumTrack();
                  }}
                  className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] px-3.5 rounded-full bg-black/35 hover:bg-black/50 border border-white/20 text-white cursor-pointer transition-colors"
                >
                  <ZenSkipForwardIcon className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Secondary World & Spatial Controls */}
            <div className="w-full flex flex-wrap items-center justify-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-full bg-black/32 border border-white/18 overflow-x-auto max-w-full">
                {SOOTHING_WORLDS.map((w, idx) => {
                  const selected = w.id === activeWorld.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => activateWorldByIndex(idx)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        selected ? 'bg-white text-[#16133B]' : 'text-white/85 hover:text-white'
                      }`}
                    >
                      {w.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                aria-expanded={audioDrawerOpen}
                onClick={() => setAudioDrawerOpen(true)}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-full bg-black/32 hover:bg-black/48 border border-white/20 text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              >
                <ZenHeadphonesIcon
                  className="w-4 h-4"
                  animated={preferences.audio.spatial8DEnabled && isActuallyPlaying}
                />
                <span>8D &amp; Mixer</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  loadIntoMixer({
                    name: audioState.title,
                    layers: audioState.layers,
                    pureToneId: audioState.pureToneId,
                    pureToneVolume: audioState.pureToneVolume,
                    binauralId: audioState.binauralId,
                    binauralVolume: audioState.binauralVolume,
                    timerMinutes: audioState.timerMinutes,
                  })
                }
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-black/32 hover:bg-black/48 border border-white/20 text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                <ZenSlidersIcon className="w-4 h-4" />
                <span>Full Mixer</span>
              </button>
            </div>
          </div>
        }
        footerNote="Best experienced with headphones · Swipe left or right between sound worlds"
        sheetOpen={audioDrawerOpen}
        onCloseSheet={() => setAudioDrawerOpen(false)}
        sheetTitle="8D Soundstage & Audio Controls"
        sheetContent={
          <div className="space-y-5">
            <HeadphoneTipBanner
              variant="overlay"
              title="Best with stereo headphones"
              message="Headphones unlock smooth 8D panning around your ears, cleaner bass warmth, and crisp binaural beats without speaker rattle."
            />
            <SpatialRadar
              layers={audioState.layers}
              hasPureTone={audioState.pureToneId !== 'none'}
              isPlaying={isActuallyPlaying}
              enabled={preferences.audio.spatial8DEnabled}
              mode={preferences.audio.spatial8DMode}
              reducedMotion={preferences.accessibility.reducedMotion}
              onToggleEnabled={setSpatial8DEnabled}
              onSelectMode={setSpatial8DMode}
            />

            {activeAlbum && (
              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlockAudio();
                    prevAlbumTrack();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                >
                  <ZenSkipBackIcon className="w-4 h-4" />
                  Prev Track
                </button>
                <span className="text-xs font-mono-tabular text-white/80">
                  Track {audioState.activeTrackIndex + 1} / {activeAlbum.tracks.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlockAudio();
                    nextAlbumTrack();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                >
                  Next Track
                  <ZenSkipForwardIcon className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-white/85">
                <span>Master Volume</span>
                <span className="font-mono-tabular">
                  {Math.round(preferences.audio.defaultVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                aria-label="Master Volume"
                min={0}
                max={1}
                step={0.02}
                value={preferences.audio.defaultVolume}
                onChange={(e) => updateAudioVolume(parseFloat(e.target.value))}
                className="w-full accent-[#8B7CF8] cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-white/85">
                <span>Tone Warmth (Soft ↔ Airy)</span>
                <span className="font-mono-tabular">{warmthHzLabel}</span>
              </div>
              <input
                type="range"
                aria-label="Tone Warmth"
                min={0}
                max={1}
                step={0.02}
                value={toneWarmth}
                onChange={(e) => {
                  audioEngine.unlockAudio();
                  setToneWarmth(parseFloat(e.target.value));
                }}
                className="w-full accent-[#D4AF37] cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-white/85">
                <span>Melody Presence</span>
                <span className="font-mono-tabular">{Math.round(melodyPresence * 100)}%</span>
              </div>
              <input
                type="range"
                aria-label="Melody Presence"
                min={0}
                max={1}
                step={0.02}
                value={melodyPresence}
                onChange={(e) => {
                  audioEngine.unlockAudio();
                  setMelodyPresence(parseFloat(e.target.value));
                }}
                className="w-full accent-[#D4AF37] cursor-pointer"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-white/75 mr-1">Melody:</span>
              {MELODY_MOOD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={melodyMood === opt.id}
                  onClick={() => {
                    audioEngine.unlockAudio();
                    setMelodyMood(opt.id);
                  }}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    melodyMood === opt.id
                      ? 'bg-white text-[#16133B]'
                      : 'bg-white/10 text-white border border-white/15 hover:bg-white/20'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-white/75 mr-1">Phasing:</span>
              {MELODY_PHASING_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={melodyPhasing === opt.id}
                  onClick={() => {
                    audioEngine.unlockAudio();
                    setMelodyPhasing(opt.id);
                  }}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    melodyPhasing === opt.id
                      ? 'bg-white text-[#16133B]'
                      : 'bg-white/10 text-white border border-white/15 hover:bg-white/20'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="space-y-2.5 pt-1 border-t border-white/10">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-white/75 mr-1">Song:</span>
                {SONG_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    aria-pressed={songThemeId === theme.id}
                    onClick={() => {
                      audioEngine.unlockAudio();
                      setSongTheme(theme.id);
                    }}
                    className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                      songThemeId === theme.id
                        ? 'bg-white text-[#16133B]'
                        : 'bg-white/10 text-white border border-white/15 hover:bg-white/20'
                    }`}
                  >
                    {theme.title}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-white/75 mr-1">Meter:</span>
                {(['2/4', '3/4', '4/4'] as TimeSignature[]).map((meter) => (
                  <button
                    key={meter}
                    type="button"
                    aria-pressed={timeSignature === meter}
                    onClick={() => {
                      audioEngine.unlockAudio();
                      setTimeSignature(meter);
                    }}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold font-mono-tabular cursor-pointer transition-colors ${
                      timeSignature === meter
                        ? 'bg-white text-[#16133B]'
                        : 'bg-white/10 text-white border border-white/15 hover:bg-white/20'
                    }`}
                  >
                    {meter}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-white/85">
                  <span>Tempo</span>
                  <span className="font-mono-tabular">{bpm} BPM</span>
                </div>
                <input
                  type="range"
                  aria-label="Tempo BPM"
                  min={MIN_BPM}
                  max={MAX_BPM}
                  step={1}
                  value={bpm}
                  onChange={(e) => {
                    audioEngine.unlockAudio();
                    setBpm(parseFloat(e.target.value));
                  }}
                  className="w-full accent-[#D4AF37] cursor-pointer"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-white/75 mr-1">Timer:</span>
              {[10, 15, 30, 45, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSleepTimerMinutes(m, true)}
                  className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    audioState.timerMinutes === m
                      ? 'bg-white text-[#16133B]'
                      : 'bg-white/10 text-white border border-white/15 hover:bg-white/20'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setAudioDrawerOpen(false);
                  loadIntoMixer({
                    name: audioState.title,
                    layers: audioState.layers,
                    pureToneId: audioState.pureToneId,
                    pureToneVolume: audioState.pureToneVolume,
                    binauralId: audioState.binauralId,
                    binauralVolume: audioState.binauralVolume,
                    timerMinutes: audioState.timerMinutes,
                  });
                }}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white text-[#16133B] text-xs font-semibold cursor-pointer"
              >
                <ZenSlidersIcon className="w-4 h-4" />
                Open Sound Mixer
              </button>
              <button
                type="button"
                disabled={!audioState.isPlaying}
                onClick={stopAudio}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white/12 hover:bg-white/20 disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
              >
                <ZenStopIcon className="w-4 h-4" />
                Stop Audio
              </button>
            </div>
          </div>
        }
      >
        {/* Full-Bleed Atmospheric Player Focus */}
        <div className="flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-3 sm:space-y-5 pt-[8dvh] sm:pt-[22dvh] pb-1">
          {!activeAlbum && (
            <div className="inline-flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-black/28 border border-white/20 shadow-lg">
              <WorldStemIcon className="w-6 h-6 sm:w-7 sm:h-7 text-white" animated={isActuallyPlaying} />
            </div>
          )}

          <div className="space-y-1.5 sm:space-y-2">
            <h2 className="font-display text-3xl sm:text-5xl font-semibold text-white tracking-tight drop-shadow-md leading-tight">
              {activeAlbum ? audioState.title : activeWorld.label}
            </h2>
            <p className="text-xs sm:text-base text-white/90 max-w-sm mx-auto drop-shadow-sm">
              {audioState.subtitle}
              {freqText ? ` · ${freqText}` : ''}
            </p>
            <div className="flex items-center justify-center gap-3 pt-0.5 sm:pt-1">
              <EqualizerBars active={isActuallyPlaying} barClassName="bg-white" />
              <span className="font-mono-tabular text-xs font-semibold text-white/90">
                {audioState.isPlaying
                  ? audioState.isPaused
                    ? 'Paused'
                    : `8D Spatial · ${formatTimeMMSS(audioState.remainingSeconds)}`
                  : 'Ready to listen'}
              </span>
            </div>
          </div>
        </div>
      </ImmersiveSessionShell>
    );
  }

  return null;
};
