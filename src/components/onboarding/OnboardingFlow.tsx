import React, { useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SANCTUARY_IMAGES } from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { ElementTheme } from '../../types/wellness';
import { mobileBridge, resetViewportScroll } from '../../utils/mobileBridge';
import { ELEMENTAL_THEME_META } from '../../utils/wellnessLogic';
import {
  CalmButton,
  InputField,
  PrimaryButton,
  ResilientImage,
  SecondaryButton,
  SurfaceCard,
  ToggleSwitch,
} from '../ui/Primitives';
import { UdoLogoMark } from '../ui/UdoLogo';
import { LegalSummaryModal } from '../profile/WellnessLegalView';
import { UDO_LEGAL_META } from '../../data/legalDocuments';
import {
  ZenArrowRightIcon,
  ZenCheckIcon,
  ZenChevronLeftIcon,
  ZenJournalIcon,
  ZenShieldCheckIcon,
  ZenTargetIcon,
  ZenVideoIcon,
} from '../ui/ZenIcons';

const FOCUS_GOALS = [
  'Calm anxiety & reset',
  'Sleep deeper tonight',
  'Build daily meditation',
  'Protect focus & flow',
  'Reset a stubborn habit',
  'Track life goals & voice notes',
];

const ELEMENT_ORDER: ElementTheme[] = ['earth', 'water', 'air', 'fire'];

export const OnboardingFlow: React.FC = () => {
  const { completeOnboarding, importUserData, profile, preferences, updatePreferences, showToast } =
    useWellness();

  // Streamlined 3-Tap Onboarding: 1 (Welcome & Vibe) -> 2 (Element & Focus) -> 3 (Rhythm & Reminders)
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [displayName, setDisplayName] = useState(profile.name === 'Jordan' ? '' : profile.name || '');
  const [selectedElement, setSelectedElement] = useState<ElementTheme>(
    preferences.elementTheme || 'earth'
  );
  const [selectedFocuses, setSelectedFocuses] = useState<string[]>(
    preferences.goals.length ? preferences.goals.slice(0, 3) : ['Calm anxiety & reset']
  );
  const [preferredMinutes, setPreferredMinutes] = useState<number>(preferences.preferredMinutes || 5);
  const [dailyReminders, setDailyReminders] = useState<boolean>(false);
  const [discreetLockScreen, setDiscreetLockScreen] = useState<boolean>(
    preferences.notifications.discreetLockScreen ?? true
  );
  const [reminderTime, setReminderTime] = useState<string>(
    preferences.notifications.reminderTime || '08:30'
  );
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useLayoutEffect(() => {
    resetViewportScroll();
  }, [step]);

  const toggleFocus = (item: string) => {
    setSelectedFocuses((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleSelectElement = (el: ElementTheme) => {
    setSelectedElement(el);
    updatePreferences((p) => ({
      ...p,
      elementTheme: el,
      autoSyncBirthElement: false,
    }));
  };

  const enterSanctuary = async (quickStart = false) => {
    if (!quickStart && dailyReminders) {
      await mobileBridge.requestNotificationPermission();
    }
    completeOnboarding({
      profile: {
        name: (displayName || 'Friend').trim(),
        email: 'local@udo.device',
        ageConfirmed: true,
        onboarded: true,
      },
      preferences: {
        ...preferences,
        elementTheme: selectedElement,
        autoSyncBirthElement: false,
        preferredMinutes: quickStart ? 5 : preferredMinutes,
        goals: selectedFocuses.length ? selectedFocuses : ['Calm anxiety & reset'],
        notifications: {
          ...preferences.notifications,
          dailyReminders: quickStart ? false : dailyReminders,
          discreetLockScreen,
          reminderTime,
        },
      },
    });
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importUserData(text);
    } catch {
      showToast('Could not read selected backup file.', 'warning');
    } finally {
      e.target.value = '';
    }
  };

  // Tap 1 — Welcome & Instant Start (No account or password friction)
  if (step === 1) {
    return (
      <div className="min-h-[100dvh] bg-[var(--pc-ivory)] flex items-center justify-center p-4 sm:p-8 pb-44 lg:pb-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
          <div className="lg:col-span-7 rounded-3xl overflow-hidden border border-[var(--pc-border)] bg-[var(--pc-surface)] min-h-[300px] sm:min-h-[380px] lg:min-h-[560px] relative">
            <ResilientImage
              src={SANCTUARY_IMAGES.welcome}
              alt="Peaceful stone courtyard sanctuary surrounded by foliage"
              className="w-full h-full object-cover"
              fallbackTitle="Udo Sanctuary"
            />
            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 pt-28 bg-gradient-to-t from-black/90 via-black/48 to-transparent text-white">
              <p className="text-xs font-semibold tracking-wide text-[#FDE68A] drop-shadow-sm">
                100% Local &amp; Open-Source Pocket Sanctuary
              </p>
              <p className="font-display text-lg sm:text-xl mt-1 leading-snug text-white drop-shadow-sm">
                No sign-ups, no paywalls, and no cloud tracking — your breath, goals, and voice notes stay on your phone.
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-6 py-1">
            <div>
              <div className="inline-flex items-center gap-3">
                <UdoLogoMark size="md" />
                <span className="font-display text-3xl font-semibold text-[var(--pc-charcoal)] tracking-tight">
                  Udo
                </span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-medium text-[var(--pc-charcoal)] mt-3 leading-tight">
                Breathe, focus, and journal in seconds.
              </h1>
              <p className="mt-3 text-sm sm:text-base text-[var(--pc-muted)] leading-relaxed">
                Built for calm daily rituals, offline voice journaling, and genuine personal progress—ready offline in three quick taps.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-2.5">
                {[
                  {
                    icon: ZenTargetIcon,
                    title: 'Personal Goals & Milestones',
                    text: 'Break intentions into realistic steps and celebrate every win.',
                  },
                  {
                    icon: ZenJournalIcon,
                    title: 'Offline Voice & Life Journal',
                    text: 'Record voice thoughts transcribed privately on-device — zero internet needed.',
                  },
                  {
                    icon: ZenVideoIcon,
                    title: '8D Soundscapes & Guided Videos',
                    text: 'Every mindful minute unlocks new visual lessons and sleep tools.',
                  },
                ].map((pillar) => (
                  <div
                    key={pillar.title}
                    className="flex items-start gap-3 p-3 rounded-2xl bg-[var(--pc-surface)] border border-[var(--pc-border)]"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[var(--pc-mist)] flex items-center justify-center shrink-0">
                      <pillar.icon className="w-4 h-4 text-[var(--pc-accent)]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--pc-charcoal)]">
                        {pillar.title}
                      </div>
                      <div className="text-[11px] text-[var(--pc-muted)] leading-snug mt-0.5">
                        {pillar.text}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="fixed inset-x-0 bottom-0 z-30 bg-[var(--pc-ivory)]/95 border-t border-[var(--pc-border)] px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-10px_28px_rgba(12,24,18,0.08)] lg:static lg:bg-transparent lg:border-0 lg:p-0 lg:pt-2 lg:shadow-none">
              <div className="max-w-xl mx-auto lg:max-w-none space-y-2.5 lg:space-y-3">
                <PrimaryButton fullWidth onClick={() => setStep(2)}>
                  Personalize in 2 Taps
                  <ZenArrowRightIcon className="w-5 h-5" />
                </PrimaryButton>
                <div className="grid grid-cols-2 gap-3">
                  <SecondaryButton fullWidth onClick={() => void enterSanctuary(true)}>
                    Quick Start
                  </SecondaryButton>
                  <CalmButton fullWidth onClick={() => fileInputRef.current?.click()}>
                    Restore Backup
                  </CalmButton>
                </div>
                <p className="text-[11px] text-center text-[var(--pc-muted)] leading-snug pt-0.5">
                  Personal wellness only — not medical advice.{' '}
                  <button
                    type="button"
                    onClick={() => setLegalModalOpen(true)}
                    className="underline underline-offset-2 font-medium text-[var(--pc-charcoal)] hover:text-[var(--pc-accent)] cursor-pointer whitespace-nowrap"
                  >
                    Terms &amp; Notice
                  </button>
                  <span className="block whitespace-nowrap opacity-85 mt-0.5">
                    © {UDO_LEGAL_META.effectiveYear} {UDO_LEGAL_META.copyrightHolder}
                  </span>
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                aria-label="Restore sanctuary backup JSON"
                onChange={handleRestoreFile}
                className="hidden"
              />
            </div>
          </div>
        </div>
        <LegalSummaryModal open={legalModalOpen} onClose={() => setLegalModalOpen(false)} />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--pc-ivory)] flex flex-col items-center justify-center p-4 sm:p-8 pb-28 lg:pb-8">
      <div className="w-full max-w-xl">
        {/* Compact 3-Step Mobile Progress Header */}
        <div className="flex items-center justify-between gap-4 mb-5">
          <button
            type="button"
            onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-sm text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)] cursor-pointer"
          >
            <ZenChevronLeftIcon className="w-5 h-5" />
            <span>Back</span>
          </button>
          <div className="flex items-center gap-1.5" aria-label={`Step ${step} of 3`}>
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  n <= step ? 'w-7 bg-[var(--pc-action)]' : 'w-2.5 bg-[var(--pc-mist)]'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => void enterSanctuary(true)}
            className="min-h-[44px] px-2 text-sm text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)] cursor-pointer"
          >
            Skip
          </button>
        </div>

        <SurfaceCard padding="lg">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {/* Tap 2 — Atmosphere & Focus Goal */}
              {step === 2 && (
                <div className="space-y-6">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[var(--pc-accent)]">
                      Tap 2 of 3
                    </div>
                    <h1 className="font-display text-2xl sm:text-3xl font-medium text-[var(--pc-charcoal)] mt-1">
                      Set your vibe &amp; focus
                    </h1>
                    <p className="mt-1.5 text-sm text-[var(--pc-muted)]">
                      Choose your pocket sanctuary atmosphere and what matters most right now.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-[var(--pc-charcoal)]">
                      Sanctuary Palette (Live Preview)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {ELEMENT_ORDER.map((el) => {
                        const meta = ELEMENTAL_THEME_META[el];
                        const active = selectedElement === el;
                        return (
                          <button
                            key={el}
                            type="button"
                            onClick={() => handleSelectElement(el)}
                            aria-pressed={active}
                            data-testid={`onboarding-element-${el}`}
                            className={`min-h-[60px] p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                              active
                                ? 'border-[var(--pc-action)] bg-[var(--pc-active-card)]'
                                : 'border-[var(--pc-border)] bg-[var(--pc-surface)] hover:bg-[var(--pc-hover)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span
                                className="w-4 h-4 rounded-full border border-white/30 shrink-0"
                                style={{
                                  background: `linear-gradient(135deg, ${meta.darkAccent} 0%, ${meta.darkSwatch} 100%)`,
                                }}
                                aria-hidden="true"
                              />
                              {active && <ZenCheckIcon className="w-4 h-4 text-[var(--pc-action)]" />}
                            </div>
                            <div className="text-xs font-semibold text-[var(--pc-charcoal)] mt-1.5">
                              {meta.name}
                            </div>
                            <div className="text-[11px] text-[var(--pc-muted)] truncate">
                              {meta.sanctuaryTitle}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-[var(--pc-charcoal)]">
                      What brings you here?
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {FOCUS_GOALS.map((goal) => {
                        const selected = selectedFocuses.includes(goal);
                        return (
                          <button
                            key={goal}
                            type="button"
                            onClick={() => toggleFocus(goal)}
                            aria-pressed={selected}
                            className={`flex items-center justify-between gap-2 min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                                : 'bg-[var(--pc-surface)] text-[var(--pc-charcoal)] border-[var(--pc-border)] hover:bg-[var(--pc-hover)]'
                            }`}
                          >
                            <span>{goal}</span>
                            {selected && <ZenCheckIcon className="w-4 h-4 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="hidden lg:block">
                    <PrimaryButton fullWidth onClick={() => setStep(3)}>
                      Continue
                      <ZenArrowRightIcon className="w-5 h-5" />
                    </PrimaryButton>
                  </div>
                </div>
              )}

              {/* Tap 3 — Rhythm, Optional Name & Local-Only Privacy */}
              {step === 3 && (
                <div className="space-y-5">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[var(--pc-accent)]">
                      Tap 3 of 3
                    </div>
                    <h1 className="font-display text-2xl sm:text-3xl font-medium text-[var(--pc-charcoal)] mt-1">
                      Daily rhythm &amp; privacy
                    </h1>
                    <p className="mt-1.5 text-sm text-[var(--pc-muted)]">
                      Everything stays 100% local on this device. No account or password required.
                    </p>
                  </div>

                  <InputField
                    label="What should Udo call you? (Optional)"
                    placeholder="e.g., Sam"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[var(--pc-charcoal)]">
                      Preferred session length
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {[3, 5, 10, 15].map((mins) => {
                        const active = preferredMinutes === mins;
                        return (
                          <button
                            key={mins}
                            type="button"
                            onClick={() => setPreferredMinutes(mins)}
                            aria-pressed={active}
                            className={`min-h-[46px] px-2 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                              active
                                ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                                : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]'
                            }`}
                          >
                            {mins}m
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[var(--pc-mist)]/55 border border-[var(--pc-border)] divide-y divide-[var(--pc-border)]">
                    <ToggleSwitch
                      label="Daily calm pause reminder"
                      description="Schedule a discreet local reminder on your device"
                      checked={dailyReminders}
                      onChange={setDailyReminders}
                    />
                    {dailyReminders && (
                      <div className="pt-3 pb-1 space-y-3">
                        <InputField
                          label="Preferred reminder time"
                          type="time"
                          value={reminderTime}
                          onChange={(e) => setReminderTime(e.target.value)}
                        />
                        <ToggleSwitch
                          label="Discreet lock-screen phrasing"
                          description="Shows neutral wording like 'Take three slow breaths'"
                          checked={discreetLockScreen}
                          onChange={setDiscreetLockScreen}
                        />
                      </div>
                    )}
                  </div>

                  <div className="hidden lg:block">
                    <PrimaryButton fullWidth onClick={() => void enterSanctuary(false)}>
                      <ZenShieldCheckIcon className="w-5 h-5" />
                      Enter Local Sanctuary
                    </PrimaryButton>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </SurfaceCard>
      </div>

      {/* Mobile bottom thumb bar for Steps 2 & 3 */}
      <div
        data-testid="onboarding-mobile-thumb-bar"
        className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-[var(--pc-ivory)]/95 border-t border-[var(--pc-border)] px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-10px_28px_rgba(12,24,18,0.08)]"
      >
        <div className="max-w-xl mx-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
            className="min-h-[48px] px-3.5 rounded-2xl border border-[var(--pc-border)] bg-[var(--pc-surface)] text-sm font-medium text-[var(--pc-charcoal)] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <ZenChevronLeftIcon className="w-4 h-4" />
            <span>Back</span>
          </button>
          <button
            type="button"
            onClick={() => void enterSanctuary(true)}
            className="min-h-[48px] px-3 rounded-2xl text-xs font-medium text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)] cursor-pointer shrink-0"
          >
            Skip
          </button>
          <PrimaryButton
            fullWidth
            onClick={() => (step === 2 ? setStep(3) : void enterSanctuary(false))}
            className="flex-1"
          >
            {step === 2 ? (
              <>
                Continue
                <ZenArrowRightIcon className="w-4 h-4" />
              </>
            ) : (
              <>
                <ZenShieldCheckIcon className="w-4 h-4" />
                Enter Local Sanctuary
              </>
            )}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
};
