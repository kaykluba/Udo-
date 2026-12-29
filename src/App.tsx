import React, { useEffect, useLayoutEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { WellnessProvider, useWellness } from './context/WellnessContext';
import { MobileThumbBarProvider } from './context/MobileThumbBarContext';
import { resetViewportScroll } from './utils/mobileBridge';
import {
  computeDirectionalSlideOffsets,
  computeTabTransitionDirection,
  TabTransitionDirection,
} from './utils/wellnessLogic';
import { CALM_EASE, useIsReducedMotion } from './components/ui/MotionPrimitives';
import { AppShell } from './components/layout/AppShell';
import { OnboardingFlow } from './components/onboarding/OnboardingFlow';
import { HomeDashboard } from './components/home/HomeDashboard';
import { ExploreHub } from './components/explore/ExploreHub';
import { PracticeHub } from './components/studios/PracticeHub';
import { BreathingStudio } from './components/studios/BreathingStudio';
import { YogaStudio } from './components/studios/YogaStudio';
import { MeditationStudio } from './components/studios/MeditationStudio';
import { SoundStudio } from './components/studios/SoundStudio';
import { SleepStudio } from './components/studios/SleepStudio';
import { HabitTransformation } from './components/habits/HabitTransformation';
import { PersonalJournal } from './components/journal/PersonalJournal';
import { AffirmationBuilder } from './components/affirmations/AffirmationBuilder';
import { ProgressView } from './components/progress/ProgressView';
import { ProfileSettings } from './components/profile/ProfileSettings';
import { AdminWorkspace } from './components/admin/AdminWorkspace';
import { PersonalGoalsHub } from './components/goals/PersonalGoalsHub';
import { GuidedVideoStudio } from './components/videos/GuidedVideoStudio';
import { ChallengesHub } from './components/challenges/ChallengesHub';
import { ToastViewport } from './components/ui/Primitives';
import { AppErrorBoundary } from './components/system/AppErrorBoundary';

const SanctuaryRouter: React.FC = () => {
  const { profile, preferences, activeTab, view, toasts, setActiveTab } = useWellness();
  const reducedMotion = useIsReducedMotion();
  const [tabState, setTabState] = useState<{
    tab: typeof activeTab;
    view: typeof view;
    dir: TabTransitionDirection;
  }>({
    tab: activeTab,
    view,
    dir: 0,
  });
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const direction: TabTransitionDirection =
    tabState.tab !== activeTab
      ? computeTabTransitionDirection(tabState.tab, activeTab)
      : tabState.view !== view
      ? 0
      : tabState.dir;

  useLayoutEffect(() => {
    if (tabState.tab !== activeTab || tabState.view !== view) {
      setTabState({ tab: activeTab, view, dir: direction });
    }
  }, [activeTab, view, tabState.tab, tabState.view, direction]);

  useLayoutEffect(() => {
    resetViewportScroll();
  }, [view, activeTab, profile.onboarded]);

  const slideOffsets = computeDirectionalSlideOffsets(direction, isMobile, reducedMotion);

  const viewVariants = {
    enter: (dir: TabTransitionDirection) => {
      const o = computeDirectionalSlideOffsets(dir, isMobile, reducedMotion);
      return {
        opacity: reducedMotion ? 1 : 0,
        x: o.enterX,
        y: o.enterY,
        scale: o.enterScale,
      };
    },
    center: {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      transition: reducedMotion
        ? { duration: 0 }
        : {
            duration: 0.32,
            ease: CALM_EASE,
            opacity: { duration: 0.24, ease: CALM_EASE },
          },
    },
    exit: (dir: TabTransitionDirection) => {
      const o = computeDirectionalSlideOffsets(dir, isMobile, reducedMotion);
      return {
        opacity: reducedMotion ? 1 : 0,
        x: o.exitX,
        y: o.exitY,
        scale: reducedMotion ? 1 : 0.992,
        transition: reducedMotion
          ? { duration: 0 }
          : {
              duration: 0.14,
              ease: CALM_EASE,
            },
      };
    },
  };

  const renderView = () => {
    if (view === 'dashboard' || view === 'mood-checkin' || view === 'daily-recommendation') {
      return <HomeDashboard />;
    }
    if (view === 'affirmation-builder') {
      return <AffirmationBuilder />;
    }
    if (view === 'explore-hub') {
      return <ExploreHub />;
    }
    if (view === 'practice-hub') {
      return <PracticeHub />;
    }
    if (view.startsWith('breathing-')) {
      return <BreathingStudio />;
    }
    if (view.startsWith('yoga-')) {
      return <YogaStudio />;
    }
    if (view.startsWith('meditation-')) {
      return <MeditationStudio />;
    }
    if (view.startsWith('sound-')) {
      return <SoundStudio />;
    }
    if (view.startsWith('sleep-')) {
      return <SleepStudio />;
    }
    if (view.startsWith('habit-')) {
      return <HabitTransformation />;
    }
    if (view.startsWith('journal-')) {
      return <PersonalJournal />;
    }
    if (view.startsWith('goals-')) {
      return <PersonalGoalsHub />;
    }
    if (view === 'videos-library' || view === 'video-player') {
      return <GuidedVideoStudio />;
    }
    if (view.startsWith('progress-')) {
      return <ProgressView />;
    }
    if (view.startsWith('profile-')) {
      return <ProfileSettings />;
    }
    if (view === 'challenges-hub' || view.startsWith('challenge-')) {
      return <ChallengesHub />;
    }
    if (view.startsWith('admin-')) {
      return <AdminWorkspace />;
    }
    return <HomeDashboard />;
  };

  return (
    <MotionConfig reducedMotion={preferences.accessibility.reducedMotion ? 'always' : 'user'}>
      {!profile.onboarded ? (
        <>
          <ToastViewport toasts={toasts} />
          <OnboardingFlow />
        </>
      ) : (
        <AppShell>
          <ToastViewport toasts={toasts} />
          <AnimatePresence mode="wait" initial={false} custom={direction} onExitComplete={resetViewportScroll}>
            <motion.div
              key={view}
              custom={direction}
              variants={viewVariants}
              initial="enter"
              animate="center"
              exit="exit"
              data-tab-dir={reducedMotion ? 0 : direction}
              data-slide-enter-x={slideOffsets.enterX}
              onAnimationStart={resetViewportScroll}
            >
              <AppErrorBoundary
                scope={`View:${view}`}
                resetKey={view}
                onGoHome={() => setActiveTab('home')}
              >
                {renderView()}
              </AppErrorBoundary>
            </motion.div>
          </AnimatePresence>
        </AppShell>
      )}
    </MotionConfig>
  );
};

export default function App() {
  return (
    <AppErrorBoundary scope="App">
      <WellnessProvider>
        <MobileThumbBarProvider>
          <SanctuaryRouter />
        </MobileThumbBarProvider>
      </WellnessProvider>
    </AppErrorBoundary>
  );
}
