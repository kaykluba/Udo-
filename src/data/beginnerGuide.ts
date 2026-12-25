import { PrimaryTab, StudioView } from '../types/wellness';

export interface TourStepDefinition {
  id: string;
  targetTourId: string | null;
  title: string;
  description: string;
  tip: string;
  targetTab?: PrimaryTab;
  targetView?: StudioView;
}

export interface NavigationGuideItem {
  id: string;
  label: string;
  area: 'Bottom Bar / Sidebar' | 'Top Bar';
  summary: string;
  bestFor: string;
  targetView: StudioView;
  targetTab: PrimaryTab;
}

export interface BeginnerSopGuide {
  id: string;
  title: string;
  durationLabel: string;
  summary: string;
  steps: string[];
  actionLabel: string;
  targetView: StudioView;
  targetTab: PrimaryTab;
}

export interface GlossaryTermEntry {
  term: string;
  shortLabel?: string;
  category: 'Wellness' | 'Audio' | 'App Features' | 'Privacy & Backups';
  plainMeaning: string;
  whereSeen: string;
}

export interface BeginnerFaqItem {
  id: string;
  question: string;
  answer: string;
}

export const TOUR_STEPS: TourStepDefinition[] = [
  {
    id: 'welcome-brand',
    targetTourId: 'calm-help',
    title: 'Quick Calm Help Anytime',
    description:
      'Tap this sprout icon in the top corner whenever stress or a craving hits. It opens immediate grounding tools in one tap.',
    tip: 'On the left side of the top bar, you can also switch between light and dark mode.',
    targetTab: 'home',
    targetView: 'dashboard',
  },
  {
    id: 'home-daily',
    targetTourId: 'home-daily',
    title: 'Start With Your Daily Check-In',
    description:
      'Home gives you one calm starting point each day. Tap here to pick how you feel and Udo will gently tailor your daily suggestion.',
    tip: 'Nothing is graded or pressured—skip days whenever you need.',
    targetTab: 'home',
    targetView: 'dashboard',
  },
  {
    id: 'nav-explore',
    targetTourId: 'nav-explore',
    title: 'Discover in Explore',
    description:
      'Use Explore to browse themed journeys, Life Journal notebooks, and curated programs grouped by how you want to feel.',
    tip: 'Great when you are curious to try something new.',
    targetTab: 'home',
    targetView: 'dashboard',
  },
  {
    id: 'nav-practice',
    targetTourId: 'nav-practice',
    title: 'All Studios Live in Practice',
    description:
      'Practice holds every hands-on tool: Breathing, Meditation, Yoga, Sleep Sanctuary, Sound Mixer, and Guided Videos.',
    tip: 'Most sessions start in 3 minutes or less.',
    targetTab: 'home',
    targetView: 'dashboard',
  },
  {
    id: 'nav-progress',
    targetTourId: 'nav-progress',
    title: 'Track Gently in Progress',
    description:
      'See your mindful days, Personal Goals, Habit Tracker milestones, and completed session history—celebrating every small step.',
    tip: 'Progress is private on your device and never shared publicly.',
    targetTab: 'home',
    targetView: 'dashboard',
  },
  {
    id: 'nav-profile',
    targetTourId: 'nav-profile',
    title: 'Customize & Find Help in Profile',
    description:
      'Open Profile for themes, narrator voices, offline backups, the Wellness Notice, and the Help Guide where you can replay this tour anytime.',
    tip: 'Tip: Back up your sanctuary from Profile whenever you switch phones.',
    targetTab: 'home',
    targetView: 'dashboard',
  },
  {
    id: 'tour-finish',
    targetTourId: null,
    title: 'You Are Ready to Begin',
    description:
      'You know where everything lives. Take a calm 3-minute breath now, or open the Help Guide for step-by-step instructions and plain-English terms.',
    tip: 'Remember: Profile → Help Guide & App Tour lets you replay this walkthrough anytime.',
    targetTab: 'home',
    targetView: 'dashboard',
  },
];

export const NAVIGATION_GUIDE_ITEMS: NavigationGuideItem[] = [
  {
    id: 'nav-home-guide',
    label: 'Home',
    area: 'Bottom Bar / Sidebar',
    summary: 'Your calm starting screen with today’s mood check-in, daily featured pick, 3-minute quick breath, and quick links.',
    bestFor: 'Opening the app each morning or evening and starting fast.',
    targetView: 'dashboard',
    targetTab: 'home',
  },
  {
    id: 'nav-explore-guide',
    label: 'Explore',
    area: 'Bottom Bar / Sidebar',
    summary: 'Browse guided collections, Affirmations, Life Journal notebooks, and 7-day calm journeys by mood or topic.',
    bestFor: 'Finding inspiration or writing a personal journal entry.',
    targetView: 'explore-hub',
    targetTab: 'explore',
  },
  {
    id: 'nav-practice-guide',
    label: 'Practice',
    area: 'Bottom Bar / Sidebar',
    summary: 'Direct access to every guided studio: Breathing, Meditation, Yoga, Sleep Sanctuary, Sound Mixer, and Guided Videos.',
    bestFor: 'Launching a session or mixing ambient rain, wind, and calming tones.',
    targetView: 'practice-hub',
    targetTab: 'practice',
  },
  {
    id: 'nav-progress-guide',
    label: 'Progress',
    area: 'Bottom Bar / Sidebar',
    summary: 'View mindful days practiced, session history, Personal Goals, Habit Tracker streaks, and gentle milestones.',
    bestFor: 'Looking back on your consistency and celebrating wins.',
    targetView: 'progress-dashboard',
    targetTab: 'progress',
  },
  {
    id: 'nav-profile-guide',
    label: 'Profile',
    area: 'Bottom Bar / Sidebar',
    summary: 'Control colors, light/dark mode, narrator voices, notifications, backups, Wellness Notice & Legal, and this Help Guide.',
    bestFor: 'Personalizing Udo, saving backups, or replaying the app tour.',
    targetView: 'profile-home',
    targetTab: 'profile',
  },
  {
    id: 'top-calm-help',
    label: 'Calm Help (Sprout Button)',
    area: 'Top Bar',
    summary: 'Always tucked in the top-right corner on mobile (and sidebar on desktop) for fast grounding and craving support.',
    bestFor: 'Sudden stress, overwhelm, or moments when you want to reset an urge.',
    targetView: 'habit-craving',
    targetTab: 'home',
  },
];

export const BEGINNER_SOP_GUIDES: BeginnerSopGuide[] = [
  {
    id: 'sop-first-breath',
    title: 'Start Your First 3-Minute Breathwork Session',
    durationLabel: '3 min',
    summary: 'Learn the gentle start ritual, breathing rhythm, closing stillness, and encouragement plan.',
    steps: [
      'Open Home and tap “Breathe Now” on the Quick Reset card (or go to Practice → Breathing).',
      'Pick a simple beginner rhythm like Box Breathing or 4-7-8, then tap “Begin Setup” in the bottom bar.',
      'Choose a comfortable length (3 minutes is ideal for your first time) and tap Start.',
      'Follow the 3-second settle-in chime, breathe smoothly with the blooming visual, and rest through the closing fade-out.',
      'Review your “Well done!” Encouragement Plan at the end for gentle next steps.',
    ],
    actionLabel: 'Open Breathing Studio',
    targetView: 'breathing-home',
    targetTab: 'practice',
  },
  {
    id: 'sop-mood-checkin',
    title: 'Log a Daily Mood Check-In',
    durationLabel: '30 sec',
    summary: 'Tell Udo how you feel so today’s recommendation matches your energy.',
    steps: [
      'On Home, tap the “Daily Check-In” row just below your greeting.',
      'Select the feeling closest to your current mood (such as Calm, Stressed, Tired, or Anxious).',
      'Return to Home—your featured “Today’s Pick” updates automatically to match.',
    ],
    actionLabel: 'Check In Now',
    targetView: 'mood-checkin',
    targetTab: 'home',
  },
  {
    id: 'sop-sound-sleep',
    title: 'Create a Sound Mix or Sleep Timer',
    durationLabel: '2 min',
    summary: 'Blend calming rain, forest, ocean, or gentle tones with an automatic fade-out timer.',
    steps: [
      'Tap Practice in the bottom bar, then choose Sound Mixer or Sleep Sanctuary.',
      'Adjust volume sliders for the layers you enjoy (keep overall volume comfortable).',
      'Optional: pick a gentle timer so the sound fades smoothly to silence when you drift off.',
      'Tap Save Mix if you want to reuse your favorite blend later.',
    ],
    actionLabel: 'Open Sound Mixer',
    targetView: 'sound-mixer',
    targetTab: 'practice',
  },
  {
    id: 'sop-journal',
    title: 'Write a Journal Entry or Voice Note',
    durationLabel: '2 min',
    summary: 'Capture private reflections, gratitude notes, or check-ins stored strictly on your device.',
    steps: [
      'Open Explore and select Life Journal (or use the desktop sidebar shortcut).',
      'Tap New Entry and pick a notebook or optional prompt if you are unsure what to write.',
      'Type your thoughts—or use the microphone option if supported on your device—and tap Save.',
      'Your entries stay strictly on this device and can be exported to a readable Markdown (.md) file anytime.',
    ],
    actionLabel: 'Open Life Journal',
    targetView: 'journal-home',
    targetTab: 'explore',
  },
  {
    id: 'sop-goals-habits',
    title: 'Track a Personal Goal or Habit',
    durationLabel: '2 min',
    summary: 'Break intentions into realistic tiny steps and celebrate gentle progress.',
    steps: [
      'From Home (quick tiles) or Progress, open Personal Goals or Habit Tracker.',
      'Tap Create Goal (or New Habit) and write a simple, realistic name.',
      'Add 2 to 3 small check-off steps so each day feels achievable.',
      'Come back anytime to mark progress—missing a day never erases your effort.',
    ],
    actionLabel: 'Open Personal Goals',
    targetView: 'goals-home',
    targetTab: 'progress',
  },
  {
    id: 'sop-craving-support',
    title: 'Use Craving Support in an Urgent Moment',
    durationLabel: '1–3 min',
    summary: 'Fast grounding flow when stress, restlessness, or an urge feels strong.',
    steps: [
      'Tap the small sprout icon in the top-right corner of the app from almost any screen.',
      'Follow the calm prompt to pause, breathe slowly, and wait out the peak wave.',
      'Optionally log what triggered the moment afterward so you can spot helpful patterns.',
    ],
    actionLabel: 'Open Craving Support',
    targetView: 'habit-craving',
    targetTab: 'home',
  },
  {
    id: 'sop-backup-restore',
    title: 'Back Up & Restore Your Data Safely',
    durationLabel: '1 min',
    summary: 'Keep a safe copy of your journals, goals, and settings before clearing your browser or switching phones.',
    steps: [
      'Open Profile and tap “Privacy & Vault Backup”.',
      'Tap “Export Backup (JSON)” to save a complete backup file to your phone or computer.',
      'To save a human-readable copy of your journals, tap “Export Life Chronicle (.md)”.',
      'On a new device, tap “Restore Backup (.json)” on the Welcome screen or inside Profile.',
    ],
    actionLabel: 'Open Privacy & Backup',
    targetView: 'profile-privacy',
    targetTab: 'profile',
  },
  {
    id: 'sop-install-offline',
    title: 'Install Udo on Your Phone & Use Offline',
    durationLabel: '1 min',
    summary: 'Add Udo to your home screen so it launches cleanly like a native mobile app.',
    steps: [
      'Open Profile and tap “Install Udo Mobile App” (if supported by your browser).',
      'On iPhone/Safari, tap Share → “Add to Home Screen”. On Android/Chrome, tap Menu → “Install App”.',
      'Launch Udo from your home screen icon anytime—saved tools and journals work smoothly on your device.',
    ],
    actionLabel: 'Open Profile',
    targetView: 'profile-home',
    targetTab: 'profile',
  },
];

export const GLOSSARY_TERMS: GlossaryTermEntry[] = [
  {
    term: '4-7-8 Breathing',
    category: 'Wellness',
    plainMeaning: 'A slow calming breath rhythm: inhale gently for 4 seconds, hold softly for 7 seconds, and exhale slowly for 8 seconds. Lower or skip holds if you feel uncomfortable.',
    whereSeen: 'Breathing Studio',
  },
  {
    term: '8D Spatial Audio',
    category: 'Audio',
    plainMeaning: 'Stereo sound that gently drifts left and right around your head to create a spacious, immersive feeling. Works best with headphones.',
    whereSeen: 'Sound Studio · Audio Settings',
  },
  {
    term: 'Alpha / Theta / Delta Waves',
    category: 'Audio',
    plainMeaning: 'Names for gentle sound frequency bands: Alpha is commonly linked with relaxed focus, Theta with quiet unwinding, and Delta with deep bedtime wind-down. Relaxation support only, not medical therapy.',
    whereSeen: 'Sound Studio · Sleep Sanctuary',
  },
  {
    term: 'Binaural Beats',
    category: 'Audio',
    plainMeaning: 'Two slightly different soft tones played in the left and right ears with headphones to create a subtle gentle pulse for relaxation or focus.',
    whereSeen: 'Sound Studio',
  },
  {
    term: 'Box Breathing',
    category: 'Wellness',
    plainMeaning: 'Four equal breathing steps—inhale, hold, exhale, rest—each for the same number of seconds (like 4-4-4-4) to help steady your attention.',
    whereSeen: 'Home · Breathing Studio',
  },
  {
    term: 'Calm Help / Craving Support',
    category: 'Wellness',
    plainMeaning: 'A quick one-tap reset area for sudden stress, overwhelm, or unwanted habit urges.',
    whereSeen: 'Top-right sprout button · Sidebar',
  },
  {
    term: 'Element Theme (Earth, Water, Air, Fire)',
    category: 'App Features',
    plainMeaning: 'Four calm color palettes you can pick inside Profile to personalize the look and feel of your sanctuary.',
    whereSeen: 'Profile · Personal Preferences',
  },
  {
    term: 'Encouragement Plan',
    category: 'Wellness',
    plainMeaning: 'A short three-step gentle note shown after finishing a breathwork session: right now, later today, and next session.',
    whereSeen: 'After Breathwork completes',
  },
  {
    term: 'Guided Affirmation',
    category: 'Wellness',
    plainMeaning: 'Short, supportive phrases you build or read aloud to encourage a kinder mindset during the day.',
    whereSeen: 'Explore · Affirmation Builder',
  },
  {
    term: 'Hz (Hertz)',
    category: 'Audio',
    plainMeaning: 'A unit showing how fast a sound tone vibrates per second. Lower numbers sound deeper and warmer; higher numbers sound brighter.',
    whereSeen: 'Sound Mixer · Sleep audio',
  },
  {
    term: 'JSON Backup (.json)',
    category: 'Privacy & Backups',
    plainMeaning: 'A single portable backup file storing all your Udo settings, journals, goals, and habits so you can restore them later or on a new phone.',
    whereSeen: 'Profile · Privacy & Vault Backup',
  },
  {
    term: 'Local-First / On-Device Vault',
    category: 'Privacy & Backups',
    plainMeaning: 'Means your private notes, moods, and goals are saved directly on your own phone or computer instead of on a company cloud server.',
    whereSeen: 'Welcome · Privacy Policy',
  },
  {
    term: 'Markdown (.md) Life Chronicle',
    category: 'Privacy & Backups',
    plainMeaning: 'A clean plain-text export of your written journal entries that you can open and read comfortably in any notes app or computer.',
    whereSeen: 'Profile · Privacy & Vault Backup',
  },
  {
    term: 'Offline Mode',
    category: 'App Features',
    plainMeaning: 'Keeps Udo focused on content saved locally on your device so you can keep practicing without needing an active internet connection.',
    whereSeen: 'Profile · Privacy & Vault Backup',
  },
  {
    term: 'PWA (Installable Web App)',
    category: 'App Features',
    plainMeaning: 'Progressive Web App—a website that can be added to your phone’s home screen so it opens full-screen and behaves like a native mobile app.',
    whereSeen: 'Profile · Install Udo Mobile App',
  },
  {
    term: 'RBAC (Role-Based Access Control)',
    category: 'App Features',
    plainMeaning: 'Permission settings used inside the optional Administration console to control who can review or edit catalog content.',
    whereSeen: 'Profile · Administration Console',
  },
  {
    term: 'Reduced Motion',
    category: 'App Features',
    plainMeaning: 'An accessibility toggle that softens or turns off moving animations if you prefer a still, gentler screen.',
    whereSeen: 'Profile · Accessibility Settings',
  },
  {
    term: 'SOP (Step-by-Step Guide)',
    category: 'App Features',
    plainMeaning: 'Standard Operating Procedure—simply a clear numbered checklist explaining how to finish a task inside the app from start to finish.',
    whereSeen: 'Profile · Help Guide & App Tour',
  },
];

export const BEGINNER_FAQS: BeginnerFaqItem[] = [
  {
    id: 'faq-account',
    question: 'Do I need to create an account or pay to use Udo?',
    answer:
      'No. Udo opens directly with no sign-up wall, no password required, and no paywall blocking your breathing, journaling, or sleep tools.',
  },
  {
    id: 'faq-lose-data',
    question: 'Will I lose my journals or goals if I clear my browser or switch phones?',
    answer:
      'Yes—because Udo keeps your data strictly on your device for privacy, clearing browser storage or switching phones removes local records. Visit Profile → Privacy & Vault Backup to export a quick JSON backup anytime.',
  },
  {
    id: 'faq-medical',
    question: 'Is Udo a medical or therapy app?',
    answer:
      'No. Udo is a self-guided wellness and mindfulness companion—not a medical company. It does not diagnose, treat, cure, or replace a licensed doctor, therapist, or emergency service. Read full details in Profile → Wellness Notice, Terms & Copyright.',
  },
  {
    id: 'faq-breath-start-end',
    question: 'Why does breathwork have a short start and ending pause?',
    answer:
      'The 3-second settle-in ritual lets you drop your shoulders before the first inhale, and the gentle closing stillness with an Encouragement Plan gives your body time to transition calmly back into your day.',
  },
  {
    id: 'faq-replay-tour',
    question: 'How do I replay the app tour if I skipped it?',
    answer:
      'Go to Profile → Help Guide & App Tour and tap “Replay Guided Tour”. It brings you back to Home and walks through every key control step by step.',
  },
  {
    id: 'faq-theme-dark',
    question: 'How do I switch between Light and Dark mode or change colors?',
    answer:
      'On mobile, tap the moon/sun circle in the top-left corner for instant Light or Dark mode. For full color palettes (Earth, Water, Air, Fire), go to Profile → Personal Preferences.',
  },
  {
    id: 'faq-offline-audio',
    question: 'Can I use the soundscapes and breathing tools offline?',
    answer:
      'Yes. Udo’s breathing timers, journaling, and procedural calming soundscapes run directly inside your device once opened. Keep your headphone volume comfortable.',
  },
  {
    id: 'faq-feel-dizzy',
    question: 'What if a breathing rhythm feels too long or makes me dizzy?',
    answer:
      'Stop immediately and return to natural, easy breathing. Everyone’s lungs feel different—pick a shorter rhythm, skip breath holds, and consult a healthcare professional if you have respiratory or heart conditions.',
  },
];
