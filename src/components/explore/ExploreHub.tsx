import React, { useState } from 'react';
import {
  AUDIO_ALBUMS,
  BREATHING_PATTERNS,
  MEDITATION_SESSIONS,
  SANCTUARY_IMAGES,
  SOUND_TRACKS,
  WEEKLY_JOURNEYS,
  YOGA_PROGRAMMES,
} from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { ATMOSPHERE_TONES, EditorialPosterCard, SanctuaryTone } from '../ui/EditorialPrimitives';
import { SnapCarousel } from '../ui/BalancePrimitives';
import { RevealGlide } from '../ui/MotionPrimitives';
import {
  CalmButton,
  PrimaryButton,
  SectionHeading,
  SurfaceCard,
} from '../ui/Primitives';
import {
  ZenBowlIcon,
  ZenBreathIcon,
  ZenJournalIcon,
  ZenMoonIcon,
  ZenSearchIcon,
  ZenSproutIcon,
  ZenTargetIcon,
  ZenVideoIcon,
} from '../ui/ZenIcons';

type ExploreCategory = 'all' | 'journeys' | 'programs' | 'sleep' | 'sounds';

const EXPLORE_TABS: { id: ExploreCategory; label: string; tone: SanctuaryTone }[] = [
  { id: 'all', label: 'All Essentials', tone: 'emerald' },
  { id: 'journeys', label: 'Journeys', tone: 'emerald' },
  { id: 'programs', label: 'Programs', tone: 'sage' },
  { id: 'sleep', label: 'Sleep', tone: 'twilight' },
  { id: 'sounds', label: 'Music & Sounds', tone: 'cedar' },
];

export const ExploreHub: React.FC = () => {
  const {
    navigate,
    preferences,
    setActiveJourneyId,
    setSelectedJourneyDay,
    setSelectedBreathingId,
    setSelectedYogaId,
    setSelectedMeditationId,
    setSelectedAlbumId,
    setAlbumReturnView,
    startAudioMix,
    startAlbumTrack,
    toggleFavorite,
  } = useWellness();

  const [activeCategory, setActiveCategory] = useState<ExploreCategory>('all');
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const favIds = preferences.favoriteIds || [];
  const currentTone = EXPLORE_TABS.find((t) => t.id === activeCategory)?.tone || 'emerald';

  const matchingJourneys = WEEKLY_JOURNEYS.filter(
    (j) =>
      !q ||
      j.title.toLowerCase().includes(q) ||
      j.tagline.toLowerCase().includes(q) ||
      j.description.toLowerCase().includes(q)
  );
  const matchingBreath = BREATHING_PATTERNS.filter(
    (b) => !q || b.title.toLowerCase().includes(q) || b.category.toLowerCase().includes(q)
  );
  const matchingYoga = YOGA_PROGRAMMES.filter(
    (y) => !q || y.title.toLowerCase().includes(q) || y.style.toLowerCase().includes(q)
  );
  const matchingMed = MEDITATION_SESSIONS.filter(
    (m) => !q || m.title.toLowerCase().includes(q) || m.category.toLowerCase().includes(q)
  );
  const matchingAlbums = AUDIO_ALBUMS.filter(
    (a) =>
      !q ||
      a.title.toLowerCase().includes(q) ||
      a.kind.toLowerCase().includes(q) ||
      a.subtitle.toLowerCase().includes(q)
  );
  const matchingSound = SOUND_TRACKS.filter(
    (s) =>
      !q ||
      s.title.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q) ||
      s.group.toLowerCase().includes(q)
  );

  const sleepAlbums = matchingAlbums.filter((a) => a.featuredInSleep);
  const soundAlbums = matchingAlbums.filter((a) => !a.featuredInSleep);

  const showJourneys = activeCategory === 'all' || activeCategory === 'journeys';
  const showPrograms = activeCategory === 'all' || activeCategory === 'programs';
  const showSleep = activeCategory === 'all' || activeCategory === 'sleep';
  const showSounds = activeCategory === 'all' || activeCategory === 'sounds';

  return (
    <div className="relative space-y-6">
      {/* Subtle atmospheric top backdrop tint shifting smoothly per tab */}
      <div
        className={`-mx-4 sm:-mx-8 -mt-6 px-4 sm:px-8 pt-6 pb-4 transition-colors duration-300 ${ATMOSPHERE_TONES[currentTone].backdropWash}`}
      >
        <div className="space-y-4">
          <SectionHeading
            title="Explore Essentials"
            subtitle="Curated 7-day journeys, breath and yoga programs, nocturnal sleep sanctuaries, and multi-track sound albums."
          />

          {/* Horizontal Category Tabs with right-edge scroll fade + Integrated Search */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0">
              <div
                role="tablist"
                aria-label="Explore categories"
                className="flex items-center gap-1 overflow-x-auto pb-1 pr-8 border-b border-[var(--pc-border)]"
                style={{
                  maskImage: 'linear-gradient(to right, black 0%, black 86%, transparent 100%)',
                  WebkitMaskImage: 'linear-gradient(to right, black 0%, black 86%, transparent 100%)',
                }}
              >
                {EXPLORE_TABS.map((tab) => {
                  const active = activeCategory === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => setActiveCategory(tab.id)}
                      className={`relative min-h-[44px] px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'text-[var(--pc-charcoal)]'
                          : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {active && (
                        <span
                          className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[var(--pc-action)] dark:bg-[var(--pc-accent)]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative w-full lg:w-72 shrink-0">
              <ZenSearchIcon className="w-5 h-5 text-[var(--pc-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search wellness library"
                placeholder="Search rain, frogs, 528 Hz, sleep..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full min-h-[44px] pl-11 pr-4 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm text-[var(--pc-charcoal)] placeholder:text-[var(--pc-muted)] focus:outline-none focus:ring-2 focus:ring-[#B38B32] dark:focus:ring-[#D4AF37]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 1. Journeys Section */}
      {showJourneys && matchingJourneys.length > 0 && (
        <RevealGlide delay={0.04}>
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
            <h3 className="font-display text-2xl sm:text-[26px] font-semibold text-[var(--pc-charcoal)] whitespace-nowrap">
              7-Day Guided Journeys
            </h3>
            <span className="text-xs text-[var(--pc-muted)] whitespace-nowrap">Multi-day sanctuary tracks</span>
          </div>
          <SnapCarousel
            ariaLabel="7-Day Guided Journeys"
            dotAriaPrefix="Journey"
            slideClassName="w-[84%] sm:w-[68%]"
            desktopGridClassName="md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-5 md:overflow-visible md:px-0 md:mx-0 md:pb-0"
          >
            {matchingJourneys.map((journey) => (
              <EditorialPosterCard
                key={journey.id}
                image={journey.coverImage}
                imageAlt={journey.title}
                metadata={`7 Days · ${journey.tagline}`}
                title={journey.title}
                subtitle={journey.description}
                actionLabel="Begin Day 1"
                tone={journey.tone}
                isFavorite={favIds.includes(journey.id)}
                onToggleFavorite={() => toggleFavorite(journey.id, journey.title)}
                onAction={() => {
                  setActiveJourneyId(journey.id);
                  setSelectedJourneyDay(1);
                  const firstDay = journey.days[0];
                  navigate(firstDay.targetView, { tab: 'practice', id: firstDay.targetId });
                }}
              />
            ))}
          </SnapCarousel>
        </section>
        </RevealGlide>
      )}

      {/* 2. Sleep Sanctuary Section */}
      {showSleep && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-2xl sm:text-[26px] font-semibold text-[var(--pc-charcoal)] flex items-center gap-2 whitespace-nowrap min-w-0">
              <ZenMoonIcon className="w-5 h-5 text-[var(--pc-accent)] shrink-0" />
              <span className="truncate">Sleep Sanctuary</span>
            </h3>
            <button
              type="button"
              onClick={() => navigate('sleep-home', { tab: 'practice' })}
              className="inline-flex items-center min-h-[44px] px-2 -mr-2 text-sm font-semibold text-[var(--pc-action)] dark:text-[var(--pc-accent)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Sleep Studio →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {sleepAlbums.map((album) => {
              const totalMin = album.tracks.reduce((a, t) => a + t.durationMinutes, 0);
              return (
                <EditorialPosterCard
                  key={album.id}
                  image={album.coverImage}
                  imageAlt={album.title}
                  metadata={`${album.kind} · ${album.tracks.length} tracks · ${totalMin} min`}
                  title={album.title}
                  subtitle={album.description}
                  actionLabel="Open Album"
                  tone="twilight"
                  isFavorite={favIds.includes(album.id)}
                  onToggleFavorite={() => toggleFavorite(album.id, album.title)}
                  onAction={() => {
                    setAlbumReturnView('sleep-home');
                    setSelectedAlbumId(album.id);
                    navigate('sound-album-details', { tab: 'practice', id: album.id });
                  }}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Music & Sounds + Guided Journals */}
      {showSounds && (
        <section className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-2xl sm:text-[26px] font-semibold text-[var(--pc-charcoal)] flex items-center gap-2 whitespace-nowrap min-w-0">
              <ZenBowlIcon className="w-5 h-5 text-[var(--pc-accent)] shrink-0" />
              <span className="truncate">Music &amp; Harmonics</span>
            </h3>
            <button
              type="button"
              onClick={() => navigate('sound-albums', { tab: 'practice' })}
              className="inline-flex items-center min-h-[44px] px-2 -mr-2 text-sm font-semibold text-[var(--pc-action)] dark:text-[var(--pc-accent)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              All {AUDIO_ALBUMS.length} albums →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(activeCategory === 'sounds' ? matchingAlbums : soundAlbums).map((album) => {
              const totalMin = album.tracks.reduce((a, t) => a + t.durationMinutes, 0);
              return (
                <EditorialPosterCard
                  key={album.id}
                  image={album.coverImage}
                  imageAlt={album.title}
                  metadata={`${album.kind} · ${album.tracks.length} tracks · ${totalMin} min`}
                  title={album.title}
                  subtitle={album.description}
                  actionLabel="Play Album"
                  tone={album.featuredInSleep ? 'twilight' : 'lotus'}
                  compact
                  isFavorite={favIds.includes(album.id)}
                  onToggleFavorite={() => toggleFavorite(album.id, album.title)}
                  onAction={() => {
                    startAlbumTrack(album.id, 0);
                    navigate('sound-player', { tab: 'practice' });
                  }}
                />
              );
            })}
          </div>

          {!q && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SurfaceCard interactive className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[var(--pc-muted)]">13 Audio Stems · 528 / 696 / 40 / 6 / 3 Hz</div>
                  <h4 className="font-display text-xl font-medium text-[var(--pc-charcoal)] mt-1">
                    6+ Layer Soundboard Mixer
                  </h4>
                  <p className="text-xs text-[var(--pc-muted)] mt-1">
                    Combine rain, thunder, frogs, crickets, singing bowls, and pure tones simultaneously.
                  </p>
                </div>
                <PrimaryButton onClick={() => navigate('sound-mixer', { tab: 'practice' })}>
                  Open Mixer
                </PrimaryButton>
              </SurfaceCard>

              <SurfaceCard interactive className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[var(--pc-muted)] flex items-center gap-1.5">
                    <ZenJournalIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    Private &amp; Voice Reflection
                  </div>
                  <h4 className="font-display text-xl font-medium text-[var(--pc-charcoal)] mt-1">
                    6 Guided Life Journals
                  </h4>
                  <p className="text-xs text-[var(--pc-muted)] mt-1">
                    Life &amp; Goals, Gratitude, Sleep, Craving, Daily Stoic, and Freeform — with offline voice notes.
                  </p>
                </div>
                <CalmButton onClick={() => navigate('journal-home', { tab: 'explore' })}>
                  Open Journal
                </CalmButton>
              </SurfaceCard>
            </div>
          )}

          {matchingSound.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {matchingSound.slice(0, activeCategory === 'sounds' || q ? 13 : 4).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    startAudioMix({
                      title: s.title,
                      subtitle: s.category,
                      primaryId: s.id,
                      timerMinutes: 15,
                    });
                    navigate('sound-player', { tab: 'practice' });
                  }}
                  className="text-left p-4 rounded-2xl bg-[var(--pc-surface)] border border-[var(--pc-border)] hover:border-[#B38B32]/45 dark:hover:border-[#D4AF37]/45 transition-colors cursor-pointer"
                >
                  <div className="text-xs text-[var(--pc-muted)]">{s.group}</div>
                  <div className="font-medium text-sm text-[var(--pc-charcoal)] mt-1">{s.title}</div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 4. Programs (Yoga, Breathing, Meditation, Habit Transformation) */}
      {showPrograms && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-2xl sm:text-[26px] font-semibold text-[var(--pc-charcoal)]">
              Movement, Breath &amp; Goal Programs
            </h3>
            <div className="flex flex-wrap items-center gap-2 sm:gap-4">
              <button
                type="button"
                onClick={() => navigate('videos-library', { tab: 'practice' })}
                className="min-h-[44px] px-2 text-sm font-semibold text-[#1B3B2B] dark:text-[#D4AF37] hover:underline cursor-pointer inline-flex items-center gap-1.5"
              >
                <ZenVideoIcon className="w-4 h-4" />
                Guided Videos →
              </button>
              <button
                type="button"
                onClick={() => navigate('goals-home', { tab: 'progress' })}
                className="min-h-[44px] px-2 text-sm font-semibold text-[#1B3B2B] dark:text-[#D4AF37] hover:underline cursor-pointer inline-flex items-center gap-1.5"
              >
                <ZenTargetIcon className="w-4 h-4" />
                Personal Goals →
              </button>
              <button
                type="button"
                onClick={() => navigate('habit-home', { tab: 'explore' })}
                className="min-h-[44px] px-2 text-sm font-semibold text-[#1B3B2B] dark:text-[#D4AF37] hover:underline cursor-pointer inline-flex items-center gap-1.5"
              >
                <ZenSproutIcon className="w-4 h-4" />
                Habit Transformation →
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {matchingYoga.slice(0, q || activeCategory === 'programs' ? 5 : 2).map((y) => (
              <EditorialPosterCard
                key={y.id}
                image={SANCTUARY_IMAGES.yoga}
                imageAlt={y.title}
                metadata={`${y.style} · ${y.level} · ${y.durationMinutes} min`}
                title={y.title}
                subtitle={y.description}
                actionLabel={`${y.durationMinutes} min`}
                authorLabel={`with ${y.instructor}`}
                tone="cedar"
                compact
                isFavorite={favIds.includes(y.id)}
                onToggleFavorite={() => toggleFavorite(y.id, y.title)}
                onAction={() => {
                  setSelectedYogaId(y.id);
                  navigate('yoga-details', { tab: 'practice', id: y.id });
                }}
              />
            ))}
          </div>

          {matchingBreath.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-xl font-medium text-[var(--pc-charcoal)] flex items-center gap-2">
                  <ZenBreathIcon className="w-4 h-4 text-[#B38B32] dark:text-[#D4AF37]" />
                  Breathing Patterns
                </h4>
                <button
                  type="button"
                  onClick={() => navigate('breathing-library', { tab: 'practice' })}
                  className="inline-flex items-center min-h-[44px] px-2 -mr-2 text-xs font-medium text-[#1B3B2B] dark:text-[#D4AF37] hover:underline cursor-pointer"
                >
                  All {BREATHING_PATTERNS.length} patterns →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {matchingBreath.slice(0, q || activeCategory === 'programs' ? 8 : 3).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setSelectedBreathingId(b.id);
                      navigate('breathing-details', { tab: 'practice', id: b.id });
                    }}
                    className="text-left p-4 rounded-2xl bg-[var(--pc-surface)] border border-[var(--pc-border)] hover:border-[#B38B32]/45 dark:hover:border-[#D4AF37]/45 transition-colors cursor-pointer"
                  >
                    <div className="text-xs text-[var(--pc-muted)]">
                      {b.category} · {b.level} · {b.defaultMinutes} min
                    </div>
                    <div className="font-medium text-sm text-[var(--pc-charcoal)] mt-1">{b.title}</div>
                    <p className="text-xs text-[var(--pc-muted)] mt-1 line-clamp-2">{b.purpose}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingMed.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-xl font-medium text-[var(--pc-charcoal)]">
                  Guided Meditations
                </h4>
                <button
                  type="button"
                  onClick={() => navigate('meditation-library', { tab: 'practice' })}
                  className="inline-flex items-center min-h-[44px] px-2 -mr-2 text-xs font-medium text-[#1B3B2B] dark:text-[#D4AF37] hover:underline cursor-pointer"
                >
                  All sessions →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {matchingMed.slice(0, q || activeCategory === 'programs' ? 6 : 3).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedMeditationId(m.id);
                      navigate('meditation-details', { tab: 'practice', id: m.id });
                    }}
                    className="text-left p-4 rounded-2xl bg-[var(--pc-surface)] border border-[var(--pc-border)] hover:border-[#B38B32]/45 dark:hover:border-[#D4AF37]/45 transition-colors cursor-pointer"
                  >
                    <div className="text-xs text-[var(--pc-muted)]">
                      {m.category} · {m.durationMinutes} min
                    </div>
                    <div className="font-medium text-sm text-[var(--pc-charcoal)] mt-1">{m.title}</div>
                    <div className="text-xs text-[var(--pc-muted)] mt-1">{m.instructor}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
