import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBarState } from '../../context/MobileThumbBarContext';
import { PrimaryTab } from '../../types/wellness';
import { ELEMENTAL_THEME_META, formatTimeMMSS } from '../../utils/wellnessLogic';
import { OfflineIndicator } from '../ui/PWAInstallBanner';
import { IconButton } from '../ui/Primitives';
import {
  ZenBowlIcon,
  ZenChevronLeftIcon,
  ZenEnsoIcon,
  ZenHomeIcon,
  ZenJournalIcon,
  ZenLotusIcon,
  ZenMoonIcon,
  ZenMoonThemeIcon,
  ZenPauseIcon,
  ZenPlayIcon,
  ZenSpinnerIcon,
  ZenSproutIcon,
  ZenStoneIcon,
  ZenStopIcon,
  ZenSunIcon,
  ZenTargetIcon,
  ZenVesselIcon,
  ZenVideoIcon,
} from '../ui/ZenIcons';

const NAV_ITEMS: { id: PrimaryTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: ZenHomeIcon },
  { id: 'explore', label: 'Explore', icon: ZenLotusIcon },
  { id: 'practice', label: 'Practice', icon: ZenEnsoIcon },
  { id: 'progress', label: 'Progress', icon: ZenStoneIcon },
  { id: 'profile', label: 'Profile', icon: ZenVesselIcon },
];

const IMMERSIVE_VIEWS = new Set([
  'breathing-active',
  'meditation-active',
  'yoga-active',
  'sound-player',
  'sleep-player',
  'video-player',
]);

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeTab,
    setActiveTab,
    view,
    navigate,
    preferences,
    updatePreferences,
    audioState,
    toggleAudioPause,
    stopAudio,
  } = useWellness();
  const thumbBar = useMobileThumbBarState();
  const thumbSnap = thumbBar?.snapshot ?? null;
  const hasThumbBar = Boolean(thumbSnap);

  const isAdminView = view.startsWith('admin-');
  const isImmersive = IMMERSIVE_VIEWS.has(view);
  const activeElementMeta = ELEMENTAL_THEME_META[preferences.elementTheme || 'earth'];

  if (isImmersive) {
    return (
      <div className="min-h-[100dvh] bg-[#13112E] text-white">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--pc-ivory)] text-[var(--pc-charcoal)] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary sanctuary navigation"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-[var(--pc-surface)] border-r border-[var(--pc-border)] p-5 justify-between"
      >
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="font-display text-3xl font-semibold tracking-tight text-[var(--pc-charcoal)] hover:text-[var(--pc-accent)] transition-colors cursor-pointer whitespace-nowrap min-h-[44px]"
            >
              Udo
            </button>
          </div>

          <nav className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id && !isAdminView;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative w-full flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'text-[var(--pc-action-fg)]'
                      : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                      className="absolute inset-0 rounded-xl bg-[var(--pc-action)] shadow-sm"
                      aria-hidden="true"
                    />
                  )}
                  <item.icon className="relative z-10 w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-[var(--pc-border)] space-y-1">
            <div className="px-3 text-xs font-semibold uppercase tracking-wider text-[var(--pc-muted)] mb-2">
              Direct Access
            </div>
            <button
              type="button"
              onClick={() => navigate('habit-craving', { tab: 'home' })}
              className="w-full flex items-center gap-3 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ZenSproutIcon className="w-5 h-5 text-[var(--pc-cyan-ink)]" />
              <span>Craving Support</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('goals-home', { tab: 'progress' })}
              className="w-full flex items-center gap-3 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ZenTargetIcon className="w-5 h-5 text-[var(--pc-accent)]" />
              <span>Personal Goals</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('videos-library', { tab: 'practice' })}
              className="w-full flex items-center gap-3 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ZenVideoIcon className="w-5 h-5 text-[var(--pc-accent)]" />
              <span>Guided Videos</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('journal-home', { tab: 'explore' })}
              className="w-full flex items-center gap-3 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ZenJournalIcon className="w-5 h-5 text-[var(--pc-accent)]" />
              <span>Life Journal</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('sleep-home', { tab: 'practice' })}
              className="w-full flex items-center gap-3 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ZenMoonIcon className="w-5 h-5 text-[var(--pc-accent)]" />
              <span>Sleep Sanctuary</span>
            </button>
          </div>
        </div>

        <div className="space-y-2.5 pt-4 border-t border-[var(--pc-border)]">
          {preferences.offlineModeSimulated && (
            <div className="text-xs text-[var(--pc-muted)] px-2">
              Offline Sanctuary Mode active ({preferences.offlineSavedIds.length} saved items)
            </div>
          )}
          <button
            type="button"
            onClick={() => navigate('profile-support', { tab: 'profile' })}
            className="w-full flex items-center justify-between min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--pc-mist)] text-xs font-medium text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)] border border-[var(--pc-border)] transition-colors cursor-pointer"
          >
            <span>Support Open Source</span>
            <ZenLotusIcon className="w-5 h-5 text-[var(--pc-accent)]" />
          </button>
          <button
            type="button"
            onClick={() =>
              updatePreferences((p) => ({
                ...p,
                theme: p.theme === 'dark' ? 'light' : 'dark',
              }))
            }
            className="w-full flex items-center justify-between min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--pc-border)] text-xs font-medium text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)] transition-colors cursor-pointer"
          >
            <span className="truncate">
              {activeElementMeta.name} · {preferences.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </span>
            {preferences.theme === 'dark' ? (
              <ZenSunIcon className="w-5 h-5 text-[var(--pc-accent)] shrink-0" />
            ) : (
              <ZenMoonThemeIcon className="w-5 h-5 text-[var(--pc-accent)] shrink-0" />
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar: unpins when bottom thumb dock is active so aggregate sticky chrome stays <= 15% of viewport */}
        <header
          className={`lg:hidden h-12 px-4 bg-[var(--pc-surface)]/86 backdrop-blur-lg border-b border-[var(--pc-border)] flex items-center justify-between gap-4 ${
            hasThumbBar ? 'relative z-20' : 'sticky top-0 z-30'
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="font-display text-xl font-semibold text-[var(--pc-charcoal)] whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] flex items-center"
          >
            Udo
          </button>
          <div className="flex items-center gap-1.5 shrink-0">
            <IconButton
              label="Toggle color theme"
              onClick={() =>
                updatePreferences((p) => ({
                  ...p,
                  theme: p.theme === 'dark' ? 'light' : 'dark',
                }))
              }
            >
              {preferences.theme === 'dark' ? (
                <ZenSunIcon className="w-5 h-5 text-[var(--pc-accent)]" />
              ) : (
                <ZenMoonThemeIcon className="w-5 h-5 text-[var(--pc-accent)]" />
              )}
            </IconButton>
            <button
              type="button"
              onClick={() => navigate('habit-craving', { tab: 'home' })}
              className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-[var(--pc-mist)] text-[var(--pc-charcoal)] border border-[var(--pc-border)] text-xs font-semibold whitespace-nowrap cursor-pointer inline-flex items-center"
            >
              Calm Help
            </button>
          </div>
        </header>

        <OfflineIndicator forcedOffline={preferences.offlineModeSimulated} />

        {/* Persistent Background Audio Mini Bar (when active) */}
        <AnimatePresence>
          {audioState.isPlaying && view !== 'sound-player' && view !== 'sleep-player' && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="px-4 sm:px-8 pt-3"
            >
              <div className="max-w-5xl mx-auto rounded-2xl bg-[var(--pc-action)] text-[var(--pc-action-fg)] border border-[var(--pc-border)] px-4 py-2 flex items-center justify-between gap-3 shadow-md">
                <button
                  type="button"
                  onClick={() => navigate('sound-player', { tab: 'practice' })}
                  className="flex items-center gap-2.5 min-w-0 min-h-[44px] text-left cursor-pointer flex-1"
                >
                  <ZenBowlIcon className="w-5 h-5 text-[var(--pc-action-fg)] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{audioState.title}</div>
                    <div className="font-mono-tabular text-[11px] opacity-85">
                      {audioState.isPaused ? 'Paused' : formatTimeMMSS(audioState.remainingSeconds)}
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={audioState.isPaused ? 'Resume audio' : 'Pause audio'}
                    onClick={toggleAudioPause}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-black/15 hover:bg-black/25 cursor-pointer"
                  >
                    {audioState.isPaused ? <ZenPlayIcon className="w-5 h-5" /> : <ZenPauseIcon className="w-5 h-5" />}
                  </button>
                  <button
                    type="button"
                    aria-label="Stop audio"
                    onClick={stopAudio}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-black/15 hover:bg-black/25 cursor-pointer"
                  >
                    <ZenStopIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <main
          className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 lg:pb-10 ${
            hasThumbBar ? 'pb-40' : 'pb-24'
          }`}
        >
          {children}
        </main>
      </div>

      {/* Contextual Mobile Sticky Thumb Dock (Natural Thumb Reach directly above Bottom Nav) */}
      <AnimatePresence>
        {thumbSnap && (
          <motion.div
            key="mobile-thumb-dock"
            data-testid="mobile-thumb-bar"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="lg:hidden fixed inset-x-0 z-30 bottom-[calc(4rem+env(safe-area-inset-bottom))] bg-[var(--pc-surface)]/95 backdrop-blur-lg border-t border-[var(--pc-border)] px-3 py-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]"
          >
            <div className="max-w-xl mx-auto flex items-center justify-between gap-2">
              {thumbSnap.hasBack && (
                <button
                  type="button"
                  data-testid={thumbSnap.backTestId || 'thumb-back-btn'}
                  onClick={() => thumbBar?.getHandlers().onBack?.()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-3.5 rounded-2xl border border-[var(--pc-border)] bg-[var(--pc-mist)]/80 hover:bg-[var(--pc-hover)] text-sm font-semibold text-[var(--pc-charcoal)] whitespace-nowrap shrink-0 active:scale-[0.98] transition-transform cursor-pointer"
                >
                  <ZenChevronLeftIcon className="w-4 h-4 shrink-0" />
                  <span>{thumbSnap.backLabel}</span>
                </button>
              )}

              {thumbSnap.hasSecondary && (
                <button
                  type="button"
                  disabled={thumbSnap.secondaryDisabled}
                  data-testid={thumbSnap.secondaryTestId || 'thumb-secondary-btn'}
                  onClick={() => thumbBar?.getHandlers().onSecondary?.()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-3.5 rounded-2xl border-[1.5px] border-[var(--pc-accent)]/35 bg-[var(--pc-mist)] text-xs sm:text-sm font-semibold text-[var(--pc-charcoal)] whitespace-nowrap shrink-0 disabled:opacity-45 active:scale-[0.98] transition-transform cursor-pointer"
                >
                  {thumbBar?.getHandlers().secondaryIcon}
                  <span className="truncate">{thumbSnap.secondaryLabel}</span>
                </button>
              )}

              {thumbSnap.hasPrimary && (
                <button
                  type="button"
                  disabled={thumbSnap.primaryDisabled || thumbSnap.primaryLoading}
                  data-testid={thumbSnap.primaryTestId || 'thumb-primary-btn'}
                  onClick={() => thumbBar?.getHandlers().onPrimary?.()}
                  className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-2xl bg-[var(--pc-action)] text-[var(--pc-action-fg)] hover:bg-[var(--pc-action-hover)] font-semibold text-sm shadow-sm whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98] transition-transform cursor-pointer"
                >
                  {thumbSnap.primaryLoading ? (
                    <ZenSpinnerIcon className="w-4 h-4 shrink-0" />
                  ) : (
                    thumbBar?.getHandlers().primaryIcon
                  )}
                  <span className="truncate">{thumbSnap.primaryLabel}</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Bottom 5-Item Frosted Navigation (compact 64px height) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[var(--pc-surface)]/86 backdrop-blur-lg border-t border-[var(--pc-border)] grid grid-cols-5 items-center pb-[env(safe-area-inset-bottom)]"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id && !isAdminView;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center h-full min-h-[48px] text-[11px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'text-[var(--pc-accent)]'
                  : 'text-[var(--pc-muted)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-nav-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute top-0 h-0.5 w-8 rounded-full bg-[var(--pc-accent)]"
                  aria-hidden="true"
                />
              )}
              <item.icon className="w-6 h-6" aria-hidden="true" />
              <span className="mt-0.5 leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
