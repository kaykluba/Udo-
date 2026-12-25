import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBarState } from '../../context/MobileThumbBarContext';
import { PrimaryTab } from '../../types/wellness';
import {
  computeTabTransitionDirection,
  ELEMENTAL_THEME_META,
  formatTimeMMSS,
  TabTransitionDirection,
} from '../../utils/wellnessLogic';
import { useIsReducedMotion } from '../ui/MotionPrimitives';
import { OfflineIndicator } from '../ui/PWAInstallBanner';
import { UdoLogoMark } from '../ui/UdoLogo';
import { UDO_LEGAL_META } from '../../data/legalDocuments';
import { GuidedWalkthroughOverlay } from '../onboarding/GuidedWalkthroughOverlay';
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
  const reducedMotion = useIsReducedMotion();

  const prevTabRef = useRef<PrimaryTab>(activeTab);
  const [navSheen, setNavSheen] = useState<{ key: number; dir: TabTransitionDirection } | null>(null);

  useEffect(() => {
    if (prevTabRef.current === activeTab) return;
    const dir = computeTabTransitionDirection(prevTabRef.current, activeTab);
    prevTabRef.current = activeTab;
    if (dir === 0 || reducedMotion) return;
    const key = Date.now();
    setNavSheen({ key, dir });
    const timer = window.setTimeout(() => {
      setNavSheen((curr) => (curr && curr.key === key ? null : curr));
    }, 480);
    return () => window.clearTimeout(timer);
  }, [activeTab, reducedMotion]);

  if (isImmersive) {
    return (
      <div className="min-h-[100dvh] bg-[#0B1511] text-white">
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
              className="inline-flex items-center gap-2.5 font-display text-3xl font-semibold tracking-tight text-[var(--pc-charcoal)] hover:text-[var(--pc-accent)] transition-colors cursor-pointer whitespace-nowrap min-h-[44px]"
            >
              <UdoLogoMark size="md" ambientGlow />
              <span>Udo</span>
            </button>
          </div>

          <nav className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id && !isAdminView;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-tour-id={`nav-${item.id}`}
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`group relative w-full flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'text-[var(--pc-action-fg)]'
                      : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-[var(--pc-action)] shadow-sm"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`relative z-10 inline-flex shrink-0 transition-transform duration-200 ${
                      active
                        ? 'udo-active-icon-pop'
                        : 'group-hover:scale-110 group-hover:-translate-y-0.5'
                    }`}
                  >
                    <item.icon className="w-5 h-5" aria-hidden="true" />
                  </span>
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
              data-tour-id="calm-help"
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
          <button
            type="button"
            onClick={() => navigate('profile-legal', { tab: 'profile' })}
            className="w-full min-h-[44px] px-2 flex flex-col items-center justify-center rounded-xl text-center text-[11px] text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)] transition-colors cursor-pointer leading-snug"
          >
            <span className="block">© {UDO_LEGAL_META.effectiveYear} {UDO_LEGAL_META.copyrightHolder}</span>
            <span className="block opacity-80">Wellness Notice &amp; Terms</span>
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-clip">
        {/* Mobile App Top Bar: true 3-column native header with mathematically centered circular Udo logo + title */}
        <header
          className={`lg:hidden h-14 px-3 bg-[var(--pc-surface)]/78 dark:bg-[#0E1A14]/74 backdrop-blur-2xl backdrop-saturate-150 border-b border-[var(--pc-border)]/45 grid grid-cols-[1fr_auto_1fr] items-center ${
            hasThumbBar ? 'relative z-20' : 'sticky top-0 z-30'
          }`}
        >
          <div className="flex items-center justify-start">
            <button
              type="button"
              aria-label="Toggle color theme"
              title="Toggle color theme"
              onClick={() =>
                updatePreferences((p) => ({
                  ...p,
                  theme: p.theme === 'dark' ? 'light' : 'dark',
                }))
              }
              className="group inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-full text-[var(--pc-charcoal)] hover:bg-[var(--pc-mist)]/80 active:scale-95 transition-transform cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-[var(--pc-mist)] border border-[var(--pc-border)]/80 inline-flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
                {preferences.theme === 'dark' ? (
                  <ZenSunIcon className="w-[18px] h-[18px] text-[var(--pc-accent)] transition-transform duration-300 group-hover:rotate-12" />
                ) : (
                  <ZenMoonThemeIcon className="w-[18px] h-[18px] text-[var(--pc-accent)] transition-transform duration-300 group-hover:-rotate-12" />
                )}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('home')}
            data-testid="mobile-centered-brand"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-full cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
          >
            <UdoLogoMark size="sm" ambientGlow />
            <span className="font-display text-[22px] font-semibold tracking-[-0.01em] text-[var(--pc-charcoal)] leading-none">
              Udo
            </span>
          </button>

          <div className="flex items-center justify-end">
            <button
              type="button"
              data-tour-id="calm-help"
              aria-label="Calm Help & Craving Support"
              title="Calm Help"
              onClick={() => navigate('habit-craving', { tab: 'home' })}
              className="group inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-full text-[var(--pc-charcoal)] hover:bg-[var(--pc-mist)]/80 active:scale-95 transition-transform cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-[var(--pc-mist)] border border-[var(--pc-border)]/80 inline-flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
                <ZenSproutIcon className="w-[18px] h-[18px] text-[var(--pc-action)] dark:text-[var(--pc-accent)] transition-transform duration-200 group-hover:-translate-y-0.5" />
              </span>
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
            hasThumbBar ? 'pb-44' : 'pb-28'
          }`}
        >
          {children}
        </main>
      </div>

      {/* Contextual Mobile Floating Glass Thumb Dock (above Floating Tab Pill) */}
      <AnimatePresence>
        {thumbSnap && (
          <motion.div
            key="mobile-thumb-dock"
            data-testid="mobile-thumb-bar"
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="lg:hidden fixed inset-x-3 max-w-md mx-auto z-30 bottom-[calc(86px+env(safe-area-inset-bottom))] rounded-[24px] bg-[var(--pc-surface)]/78 dark:bg-[#14251D]/74 backdrop-blur-2xl backdrop-saturate-150 border border-white/65 dark:border-white/14 px-2 py-2 shadow-[0_12px_34px_-10px_rgba(16,38,28,0.18),0_3px_10px_rgba(16,38,28,0.06),inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[0_16px_38px_-10px_rgba(0,0,0,0.62),0_4px_12px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.12)]"
          >
            <div className="flex items-center justify-between gap-2">
              {thumbSnap.hasBack && (
                <button
                  type="button"
                  data-testid={thumbSnap.backTestId || 'thumb-back-btn'}
                  onClick={() => thumbBar?.getHandlers().onBack?.()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-3.5 rounded-[18px] border border-[var(--pc-border)]/70 bg-white/60 dark:bg-white/8 hover:bg-white/80 dark:hover:bg-white/14 text-sm font-semibold text-[var(--pc-charcoal)] whitespace-nowrap shrink-0 active:scale-[0.97] transition-transform cursor-pointer"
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
                  className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-3.5 rounded-[18px] border border-[var(--pc-accent)]/30 bg-[var(--pc-mist)]/75 dark:bg-white/8 text-xs sm:text-sm font-semibold text-[var(--pc-charcoal)] whitespace-nowrap shrink-0 disabled:opacity-45 active:scale-[0.97] transition-transform cursor-pointer"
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
                  className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-[18px] bg-[var(--pc-action)] text-[var(--pc-action-fg)] hover:bg-[var(--pc-action-hover)] font-semibold text-sm shadow-sm whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.97] transition-transform cursor-pointer"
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

      {/* Mobile Floating Frosted-Glass Tab Pill */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed inset-x-3 max-w-md mx-auto bottom-[calc(12px+env(safe-area-inset-bottom))] z-40 h-[64px] rounded-[28px] overflow-hidden bg-[var(--pc-surface)]/72 dark:bg-[#14251D]/68 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 dark:border-white/14 shadow-[0_14px_38px_-10px_rgba(16,38,28,0.22),0_4px_12px_rgba(16,38,28,0.08),inset_0_1px_0_rgba(255,255,255,0.82)] dark:shadow-[0_18px_42px_-10px_rgba(0,0,0,0.68),0_4px_14px_rgba(0,0,0,0.40),inset_0_1px_0_rgba(255,255,255,0.14)] grid grid-cols-5 items-center px-1.5"
      >
        {/* Directional translucent glow sweep across the glass pill on tab change */}
        {navSheen && !reducedMotion && (
          <span
            key={navSheen.key}
            aria-hidden="true"
            data-testid="mobile-nav-sheen"
            className={`pointer-events-none absolute inset-y-0 left-0 w-2/5 rounded-full ${
              navSheen.dir === 1 ? 'udo-nav-sheen-right' : 'udo-nav-sheen-left'
            }`}
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(212,175,55,0.28) 45%, rgba(255,255,255,0.52) 55%, transparent 100%)',
            }}
          />
        )}
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id && !isAdminView;
          return (
            <button
              key={item.id}
              type="button"
              data-tour-id={`nav-${item.id}`}
              onClick={() => setActiveTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center h-full min-h-[48px] text-[10.5px] tracking-[-0.01em] transition-colors cursor-pointer active:scale-95 rounded-[22px] ${
                active
                  ? 'text-[var(--pc-action)] dark:text-[var(--pc-accent)] font-semibold'
                  : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)] font-medium'
              }`}
            >
              <span className="relative inline-flex items-center justify-center w-12 h-7 rounded-full">
                {active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--pc-action)]/11 dark:bg-[#D4AF37]/16 border border-[var(--pc-action)]/12 dark:border-[#D4AF37]/26 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                    aria-hidden="true"
                  />
                )}
                <span
                  key={active ? `${item.id}-active` : item.id}
                  className={`relative z-10 inline-flex ${active ? 'udo-active-icon-pop' : ''}`}
                >
                  <item.icon className="w-[20px] h-[20px]" aria-hidden="true" />
                </span>
              </span>
              <span className="mt-0.5 leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* First-Time & Replayable Live Spotlight Guided Walkthrough */}
      <GuidedWalkthroughOverlay />
    </div>
  );
};
