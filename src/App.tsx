import React, { useLayoutEffect } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { WellnessProvider, useWellness } from './context/WellnessContext';
import { MobileThumbBarProvider } from './context/MobileThumbBarContext';
import { resetViewportScroll } from './utils/mobileBridge';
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
import { ToastViewport } from './components/ui/Primitives';

const SanctuaryRouter: React.FC = () => {
  const { profile, preferences, activeTab, view, toasts } = useWellness();

  useLayoutEffect(() => {
    resetViewportScroll();
  }, [view, activeTab, profile.onboarded]);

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
          <AnimatePresence mode="wait" initial={false} onExitComplete={resetViewportScroll}>
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onAnimationStart={resetViewportScroll}
            >
              {renderView()}
            </motion.div>
          </AnimatePresence>
        </AppShell>
      )}
    </MotionConfig>
  );
};

export default function App() {
  return (
    <WellnessProvider>
      <MobileThumbBarProvider>
        <SanctuaryRouter />
      </MobileThumbBarProvider>
    </WellnessProvider>
  );
}
