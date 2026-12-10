import React, { useEffect, useState } from 'react';
import { COPING_HELPLINES } from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import { CurrencyCode, HabitCategory, HabitPlan } from '../../types/wellness';
import { audioEngine } from '../../utils/audioEngine';
import {
  calculateHabitJourneyDays,
  CURRENCY_OPTIONS,
  estimateSmokeFreeSavings,
  formatCurrencyValue,
  getSupportTiersForCurrency,
} from '../../utils/wellnessLogic';
import {
  CalmButton,
  CharacterSlotCard,
  EmptyState,
  InputField,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  SurfaceCard,
  TextAreaField,
} from '../ui/Primitives';
import {
  ZenBreathIcon,
  ZenCheckIcon,
  ZenDawnStarIcon,
  ZenJournalIcon,
  ZenPhoneIcon,
  ZenPlusIcon,
  ZenRefreshIcon,
  ZenShieldCheckIcon,
  ZenSproutIcon,
} from '../ui/ZenIcons';

const HABIT_CATEGORIES: { id: HabitCategory; desc: string }[] = [
  { id: 'Smoking', desc: 'Quit, reduce, or understand smoking triggers gently.' },
  { id: 'Alcohol reduction', desc: 'Build mindful boundaries around drinking routines.' },
  { id: 'Unhealthy routines', desc: 'Shift late-night scrolling, stress snacking, or overwhelm loops.' },
  { id: 'Other personal habits', desc: 'Design your own custom intention and coping plan.' },
];

const GROUNDING_STEPS = [
  'Notice 5 calm objects you can see around you',
  'Notice 4 textures you can physically touch',
  'Notice 3 subtle sounds in the room or outside',
  'Notice 2 scents in the air',
  'Take 1 slow, unhurried breath out',
];

export const HabitTransformation: React.FC = () => {
  const {
    view,
    navigate,
    habits,
    selectedHabitId,
    setSelectedHabitId,
    preferences,
    addHabitPlan,
    recordHabitCheckIn,
    recordCravingReflection,
    recordHabitSetback,
    showToast,
  } = useWellness();

  const activeHabit = habits.find((h) => h.id === selectedHabitId) || habits[0] || null;
  const todayIso = new Date().toISOString().slice(0, 10);

  // Create plan form state (Screens 37–38)
  const [newCategory, setNewCategory] = useState<HabitCategory>('Smoking');
  const [goalMode, setGoalMode] = useState<'quit' | 'reduce' | 'observe'>('quit');
  const [newTitle, setNewTitle] = useState('Smoke-Free Mornings');
  const [newGoal, setNewGoal] = useState('Navigate cravings calmly without reaching for a cigarette');
  const [newStartDate, setNewStartDate] = useState(todayIso);
  const [newMotivation, setNewMotivation] = useState('Clearer breathing and peaceful energy');
  const [newApproach, setNewApproach] = useState<HabitPlan['approach']>('Mindful replacement');
  const [newCoping, setNewCoping] = useState('Drink cool water and take 3 slow breaths');
  const [cigsPerDay, setCigsPerDay] = useState(10);
  const [currency, setCurrency] = useState<CurrencyCode>(preferences.currency);
  const [packCost, setPackCost] = useState(
    getSupportTiersForCurrency(preferences.currency).defaultPackPrice
  );
  const [packCostCustomized, setPackCostCustomized] = useState(false);

  // Craving support interactive state (Screen 40)
  const [quickBreathRunning, setQuickBreathRunning] = useState(false);
  const [quickBreathSeconds, setQuickBreathSeconds] = useState(60);
  const [groundingChecks, setGroundingChecks] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
  ]);

  // Craving reflection state (Screen 41)
  const [cravingTrigger, setCravingTrigger] = useState('');
  const [cravingFeeling, setCravingFeeling] = useState('');
  const [cravingHelped, setCravingHelped] = useState('');

  // Setback support state (Screen 42)
  const [setbackTrigger, setSetbackTrigger] = useState('');
  const [setbackReflection, setSetbackReflection] = useState('');
  const [setbackNextStep, setSetbackNextStep] = useState('');

  useEffect(() => {
    if (!quickBreathRunning) return;
    const t = window.setInterval(() => {
      setQuickBreathSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [quickBreathRunning]);

  useEffect(() => {
    if (!quickBreathRunning || quickBreathSeconds > 0) return;
    setQuickBreathRunning(false);
    setQuickBreathSeconds(60);
    showToast('60-second breathing wave complete.', 'success');
  }, [quickBreathRunning, quickBreathSeconds, showToast]);

  const checkedInToday = activeHabit ? activeHabit.checkInDates.includes(todayIso) : false;

  const submitHabitPlan = () => {
    if (!newTitle.trim() || !newGoal.trim()) {
      showToast('Please enter a title and personal goal.', 'warning');
      return;
    }
    const plan: HabitPlan = {
      id: `habit-${Date.now()}`,
      category: newCategory,
      title: newTitle.trim(),
      goalMode,
      goal: newGoal.trim(),
      startDate: newStartDate,
      motivation: newMotivation.trim(),
      approach: newApproach,
      copingStrategy: newCoping.trim(),
      smokingBaseline:
        newCategory === 'Smoking'
          ? {
              cigarettesPerDay: Math.max(1, cigsPerDay),
              costPerPack: Math.max(1, packCost),
              cigarettesPerPack: 20,
              currency,
            }
          : undefined,
      checkInDates: [],
      setbacks: [],
      cravingReflections: [],
    };
    addHabitPlan(plan);
    navigate('habit-dashboard', { tab: 'home', id: plan.id });
  };

  const submitCravingReflection = () => {
    if (!activeHabit) return;
    if (!cravingTrigger.trim()) {
      showToast('Please note what triggered the craving.', 'warning');
      return;
    }
    recordCravingReflection(activeHabit.id, {
      trigger: cravingTrigger.trim(),
      feeling: cravingFeeling.trim() || 'Restless',
      whatHelped: cravingHelped.trim() || 'Paused for slow breathing',
    });
    setCravingTrigger('');
    setCravingFeeling('');
    setCravingHelped('');
    navigate('habit-dashboard', { tab: 'home', id: activeHabit.id });
  };

  const submitSetbackReflection = () => {
    if (!activeHabit) return;
    recordHabitSetback(activeHabit.id, {
      trigger: setbackTrigger.trim() || 'Unexpected stress',
      reflection: setbackReflection.trim() || 'Learning what support I need in that moment',
      nextStep: setbackNextStep.trim() || 'Begin again gently today',
    });
    setSetbackTrigger('');
    setSetbackReflection('');
    setSetbackNextStep('');
    navigate('habit-dashboard', { tab: 'home', id: activeHabit.id });
  };

  useMobileThumbBar(
    view === 'habit-home'
      ? {
          back: { label: 'Back', onClick: () => navigate('explore-hub', { tab: 'explore' }) },
          secondary: {
            label: 'Craving Help',
            onClick: () => navigate('habit-craving', { tab: 'home' }),
          },
          primary: {
            label: 'New Journey',
            icon: <ZenPlusIcon className="w-4 h-4" />,
            onClick: () => navigate('habit-select', { tab: 'explore' }),
          },
        }
      : view === 'habit-select'
        ? {
            back: { label: 'Back', onClick: () => navigate('habit-home', { tab: 'explore' }) },
          }
        : view === 'habit-create'
          ? {
              back: { label: 'Back', onClick: () => navigate('habit-select', { tab: 'explore' }) },
              primary: {
                label: 'Save Plan',
                icon: <ZenCheckIcon className="w-4 h-4" />,
                onClick: submitHabitPlan,
              },
            }
          : view === 'habit-craving'
            ? {
                back: { label: 'Back', onClick: () => navigate('habit-dashboard', { tab: 'home' }) },
                secondary: {
                  label: quickBreathRunning ? 'Pause Breath' : '60s Breath',
                  icon: <ZenBreathIcon className="w-4 h-4" />,
                  onClick: () => {
                    audioEngine.unlockAudio();
                    setQuickBreathRunning((r) => !r);
                  },
                },
                primary: {
                  label: 'Log Reflection',
                  icon: <ZenJournalIcon className="w-4 h-4" />,
                  onClick: () => navigate('habit-craving-reflection', { tab: 'home' }),
                },
              }
            : view === 'habit-craving-reflection'
              ? {
                  back: { label: 'Back', onClick: () => navigate('habit-craving', { tab: 'home' }) },
                  primary: {
                    label: 'Save Reflection',
                    icon: <ZenCheckIcon className="w-4 h-4" />,
                    onClick: submitCravingReflection,
                  },
                }
              : view === 'habit-setback'
                ? {
                    back: {
                      label: 'Back',
                      onClick: () => navigate('habit-dashboard', { tab: 'home' }),
                    },
                    primary: {
                      label: 'Save & Continue',
                      icon: <ZenRefreshIcon className="w-4 h-4" />,
                      onClick: submitSetbackReflection,
                    },
                  }
                : view === 'habit-milestone'
                  ? {
                      back: {
                        label: 'Back to Dashboard',
                        onClick: () => navigate('habit-dashboard', { tab: 'home' }),
                      },
                    }
                  : activeHabit
                    ? {
                        back: {
                          label: 'Back',
                          onClick: () => navigate('habit-home', { tab: 'explore' }),
                        },
                        secondary: {
                          label: checkedInToday ? 'Checked In' : 'Check In',
                          icon: <ZenCheckIcon className="w-4 h-4" />,
                          disabled: checkedInToday,
                          onClick: () => recordHabitCheckIn(activeHabit.id),
                        },
                        primary: {
                          label: 'Need Support',
                          icon: <ZenSproutIcon className="w-4 h-4" />,
                          onClick: () => navigate('habit-craving', { tab: 'home' }),
                        },
                      }
                    : null
  );

  // Screen 36 — Transformation Home
  if (view === 'habit-home') {
    return (
      <div className="space-y-6">
        <SectionHeading
          title="Habit Transformation"
          subtitle="Compassionate change without guilt or punishment. Every mindful moment counts."
          action={
            <div className="hidden lg:flex flex-wrap gap-2">
              <SecondaryButton onClick={() => navigate('habit-craving', { tab: 'home' })}>
                Craving Support
              </SecondaryButton>
              <PrimaryButton onClick={() => navigate('habit-select', { tab: 'explore' })}>
                <ZenPlusIcon className="w-5 h-5" />
                New Journey
              </PrimaryButton>
            </div>
          }
        />

        {habits.length === 0 ? (
          <EmptyState
            title="Begin a gentle habit journey"
            description="Choose a routine you would like to change, reduce, or simply observe with kindness."
            actionLabel="Select a Habit"
            onAction={() => navigate('habit-select', { tab: 'explore' })}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {habits.map((habit) => {
              const stats = calculateHabitJourneyDays(habit, todayIso);
              const savings = estimateSmokeFreeSavings(habit, todayIso);
              return (
                <SurfaceCard key={habit.id} className="flex flex-col justify-between gap-4">
                  <div>
                    <div className="text-xs text-[var(--pc-muted)]">
                      {habit.category} · {habit.approach}
                    </div>
                    <h3 className="font-display text-xl font-medium text-[var(--pc-charcoal)] mt-1">
                      {habit.title}
                    </h3>
                    <p className="text-xs text-[var(--pc-muted)] mt-1.5 leading-relaxed">
                      {habit.goal}
                    </p>
                    <div className="mt-4 grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#E7ECE6]/70 dark:bg-[#1A3C2D]">
                      <div>
                        <div className="text-xs text-[var(--pc-muted)]">Days steady</div>
                        <div className="font-mono-tabular text-lg font-semibold text-[var(--pc-charcoal)]">
                          {stats.daysSinceLastReset}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-[var(--pc-muted)]">Check-ins</div>
                        <div className="font-mono-tabular text-lg font-semibold text-[var(--pc-charcoal)]">
                          {stats.mindfulCheckIns}
                        </div>
                      </div>
                    </div>
                    {savings && (
                      <p className="text-xs text-[var(--pc-muted)] mt-2.5 tabular-nums">
                        Estimated savings: {formatCurrencyValue(savings.estimatedSaved, savings.currency)}{' '}
                        ({savings.cigarettesAvoidedEstimate} cigarettes avoided estimate)
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2.5">
                    <PrimaryButton
                      fullWidth
                      onClick={() => {
                        setSelectedHabitId(habit.id);
                        navigate('habit-dashboard', { tab: 'home', id: habit.id });
                      }}
                    >
                      Open Dashboard
                    </PrimaryButton>
                    <CalmButton onClick={() => navigate('habit-craving', { tab: 'home' })}>
                      Craving Help
                    </CalmButton>
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Screen 37 — Select a Habit
  if (view === 'habit-select') {
    return (
      <div className="space-y-6 max-w-3xl">
        <SectionHeading
          title="Select a focus area"
          subtitle="Choose what you would like to change, reduce, or observe mindfully."
          onBack={() => navigate('habit-home', { tab: 'explore' })}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {HABIT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setNewCategory(cat.id);
                setNewTitle(
                  cat.id === 'Smoking'
                    ? 'Smoke-Free Living'
                    : cat.id === 'Alcohol reduction'
                    ? 'Mindful Drinking Pause'
                    : cat.id
                );
                navigate('habit-create', { tab: 'explore' });
              }}
              className="text-left p-5 rounded-2xl bg-[var(--pc-surface)] border border-[var(--pc-border)] hover:border-[#B38B32] dark:hover:border-[#D4AF37] transition-colors cursor-pointer"
            >
              <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)]">{cat.id}</h3>
              <p className="text-xs text-[var(--pc-muted)] mt-1.5 leading-relaxed">{cat.desc}</p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Screen 38 — Create Transformation Plan
  if (view === 'habit-create') {
    const handleCreatePlan = (e: React.FormEvent) => {
      e.preventDefault();
      submitHabitPlan();
    };

    return (
      <div className="space-y-6 max-w-2xl">
        <SectionHeading
          title={`Create ${newCategory} Plan`}
          subtitle="Set an encouraging, realistic pace tailored to your life."
          onBack={() => navigate('habit-select', { tab: 'explore' })}
        />

        <SurfaceCard>
          <form onSubmit={handleCreatePlan} className="space-y-5">
            <div>
              <div className="text-sm font-medium text-[var(--pc-charcoal)] mb-2">Your intention</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'quit', label: 'Quit completely' },
                    { id: 'reduce', label: 'Reduce gradually' },
                    { id: 'observe', label: 'Simply observe' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setGoalMode(mode.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                      goalMode === mode.id
                        ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                        : 'border-[var(--pc-border)] text-[var(--pc-charcoal)]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <InputField
              label="Journey title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
            />
            <InputField
              label="Personal goal"
              value={newGoal}
              onChange={(e) => setNewGoal(e.target.value)}
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputField
                label="Start date"
                type="date"
                value={newStartDate}
                onChange={(e) => setNewStartDate(e.target.value)}
              />
              <div>
                <label
                  htmlFor="habit-approach"
                  className="block text-sm font-medium text-[var(--pc-charcoal)] mb-1.5"
                >
                  Preferred approach
                </label>
                <select
                  id="habit-approach"
                  value={newApproach}
                  onChange={(e) => setNewApproach(e.target.value as HabitPlan['approach'])}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm"
                >
                  <option value="Mindful replacement">Mindful replacement</option>
                  <option value="Gradual tapering">Gradual tapering</option>
                  <option value="Fresh start">Fresh start</option>
                </select>
              </div>
            </div>

            {newCategory === 'Smoking' && (
              <div className="p-4 rounded-xl bg-[var(--pc-mist)]/75 border border-[var(--pc-border)] space-y-3">
                <div className="text-xs font-semibold text-[var(--pc-charcoal)]">
                  Optional Smoking Baseline (for spend estimates only)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <InputField
                    label="Cigarettes / day"
                    type="number"
                    min={1}
                    max={80}
                    value={cigsPerDay}
                    onChange={(e) => setCigsPerDay(Number(e.target.value))}
                  />
                  <InputField
                    label="Pack price"
                    type="number"
                    min={1}
                    value={packCost}
                    onChange={(e) => {
                      setPackCost(Number(e.target.value));
                      setPackCostCustomized(true);
                    }}
                  />
                  <div>
                    <label
                      htmlFor="habit-currency"
                      className="block text-sm font-medium text-[var(--pc-charcoal)] mb-1.5"
                    >
                      Currency
                    </label>
                    <select
                      id="habit-currency"
                      value={currency}
                      onChange={(e) => {
                        const next = e.target.value as CurrencyCode;
                        setCurrency(next);
                        if (!packCostCustomized) {
                          setPackCost(getSupportTiersForCurrency(next).defaultPackPrice);
                        }
                      }}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm"
                    >
                      {CURRENCY_OPTIONS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} ({c.symbol})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            <TextAreaField
              label="Your deeper motivation"
              rows={2}
              value={newMotivation}
              onChange={(e) => setNewMotivation(e.target.value)}
            />
            <InputField
              label="Go-to calming replacement"
              value={newCoping}
              onChange={(e) => setNewCoping(e.target.value)}
            />

            <PrimaryButton type="submit" fullWidth>
              Save Transformation Plan
            </PrimaryButton>
          </form>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 40 — Craving Support Screen (Quickly accessible, never paywalled)
  if (view === 'habit-craving') {
    const breathPhase = quickBreathSeconds % 10 >= 5 ? 'Inhale slowly (4s)' : 'Exhale gently (6s)';
    return (
      <div className="space-y-6 max-w-3xl mx-auto">
        <SectionHeading
          title="Pause — this wave will pass"
          subtitle="A craving usually peaks within a few minutes. You do not have to fight it alone."
          onBack={() => navigate('habit-dashboard', { tab: 'home' })}
        />

        {/* Immediate 60-second breathing */}
        <SurfaceCard
          padding="lg"
          elevated
          className="bg-[#E7ECE6]/75 dark:bg-[#1A3C2D]/90 border-[#B38B32]/35 dark:border-[#D4AF37]/35 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[var(--pc-accent)]">Immediate Calming Action</div>
              <h3 className="font-display text-2xl font-semibold text-[var(--pc-charcoal)] mt-0.5">
                60-Second Urge Surfing Breath
              </h3>
              <p className="text-sm text-[var(--pc-muted)] mt-1">
                {quickBreathRunning ? breathPhase : 'Press start for a slow 1-minute breath anchor.'}
              </p>
            </div>
            <div className="font-mono-tabular text-3xl font-semibold text-[#1B3B2B] dark:text-[#D4AF37]">
              {quickBreathSeconds}s
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <PrimaryButton
              onClick={() => {
                audioEngine.unlockAudio();
                setQuickBreathRunning((r) => !r);
              }}
            >
              <ZenBreathIcon className="w-5 h-5" />
              {quickBreathRunning ? 'Pause Breath' : 'Start 60s Breath'}
            </PrimaryButton>
            <SecondaryButton onClick={() => navigate('habit-craving-reflection', { tab: 'home' })}>
              Log Craving Reflection
            </SecondaryButton>
          </div>
        </SurfaceCard>

        {/* 5-4-3-2-1 Grounding */}
        <SurfaceCard className="space-y-3">
          <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)]">
            5–4–3–2–1 Grounding Exercise
          </h3>
          <p className="text-xs text-[var(--pc-muted)]">
            Tap each step slowly to bring your attention back into the room.
          </p>
          <div className="space-y-2 pt-1">
            {GROUNDING_STEPS.map((step, i) => {
              const checked = groundingChecks[i];
              return (
                <button
                  key={step}
                  type="button"
                  onClick={() =>
                    setGroundingChecks((prev) => prev.map((v, idx) => (idx === i ? !v : v)))
                  }
                  className={`w-full flex items-center gap-3 min-h-[44px] px-4 py-2.5 rounded-xl border text-left text-sm cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[#C9DACD]/45 dark:bg-[#214736]/60 border-[#6FA88A]/60 dark:border-[#6FA88A]/40 text-[var(--pc-charcoal)]'
                      : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[#E7ECE6]/50 dark:hover:bg-[#1A3C2D]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                      checked
                        ? 'bg-[#1B3B2B] border-[#1B3B2B] text-[#F6F4EE] dark:bg-[#D4AF37] dark:border-[#D4AF37] dark:text-[#0B1F17]'
                        : 'border-[var(--pc-muted)]'
                    }`}
                  >
                    {checked && <ZenCheckIcon className="w-4 h-4" />}
                  </span>
                  <span>{step}</span>
                </button>
              );
            })}
          </div>
        </SurfaceCard>

        {/* Personal coping strategy + distraction */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SurfaceCard>
            <h4 className="font-display text-base font-medium text-[var(--pc-charcoal)]">
              Your personal coping reminder
            </h4>
            <p className="text-sm text-[var(--pc-muted)] mt-2 leading-relaxed">
              {activeHabit?.copingStrategy ||
                'Drink a glass of cool water, step into fresh air, or hold something textured for two minutes.'}
            </p>
          </SurfaceCard>
          <SurfaceCard>
            <h4 className="font-display text-base font-medium text-[var(--pc-charcoal)]">
              Gentle 3-minute distractions
            </h4>
            <ul className="mt-2 space-y-1.5 text-xs text-[var(--pc-muted)] list-disc list-inside">
              <li>Wash your hands slowly with cool water</li>
              <li>Listen to Courtyard Rain in Sound Studio</li>
              <li>Text a trusted friend about anything ordinary</li>
            </ul>
          </SurfaceCard>
        </div>

        {/* Professional Support Information */}
        <SurfaceCard className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--pc-charcoal)]">
            <ZenPhoneIcon className="w-5 h-5 text-[#255A3F] dark:text-[#D4AF37]" />
            <span>Free &amp; Confidential Professional Support</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {COPING_HELPLINES.map((h) => (
              <div key={h.service} className="p-3 rounded-xl border border-[var(--pc-border)]">
                <div className="text-xs text-[var(--pc-muted)]">{h.region}</div>
                <div className="text-sm font-medium text-[var(--pc-charcoal)] mt-0.5">{h.service}</div>
                <div className="font-mono-tabular text-xs text-[#1B3B2B] dark:text-[#D4AF37] mt-0.5">
                  {h.contact}
                </div>
                <div className="text-xs text-[var(--pc-muted)] mt-0.5">{h.note}</div>
              </div>
            ))}
          </div>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 41 — Craving Reflection
  if (view === 'habit-craving-reflection') {
    return (
      <div className="max-w-2xl space-y-6">
        <SectionHeading
          title="Craving Reflection"
          subtitle="Understanding triggers gently builds awareness for next time."
          onBack={() => navigate('habit-craving', { tab: 'home' })}
        />
        <SurfaceCard>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              submitCravingReflection();
            }}
          >
            <InputField
              label="What triggered the craving?"
              placeholder="e.g., After lunch, stressful message, habit cue"
              value={cravingTrigger}
              onChange={(e) => setCravingTrigger(e.target.value)}
              required
            />
            <InputField
              label="What were you feeling?"
              placeholder="e.g., Tense, tired, bored, overwhelmed"
              value={cravingFeeling}
              onChange={(e) => setCravingFeeling(e.target.value)}
            />
            <TextAreaField
              label="What helped (or could help next time)?"
              rows={3}
              placeholder="e.g., 60-second breath and stepping outside"
              value={cravingHelped}
              onChange={(e) => setCravingHelped(e.target.value)}
            />
            <PrimaryButton type="submit" fullWidth>
              Save Craving Reflection
            </PrimaryButton>
          </form>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 42 — Setback Support
  if (view === 'habit-setback') {
    return (
      <div className="max-w-2xl space-y-6">
        <SectionHeading
          title="Setback Support"
          subtitle="One difficult moment does not erase the progress you’ve made. Let’s understand what happened and decide what you’d like to do next."
          onBack={() => navigate('habit-dashboard', { tab: 'home' })}
        />
        <SurfaceCard>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              submitSetbackReflection();
            }}
          >
            <p className="text-xs text-[var(--pc-muted)] p-3.5 rounded-xl bg-[#E7ECE6]/70 dark:bg-[#1A3C2D]">
              Your historical check-ins, reflections, and total journey days remain safely preserved.
            </p>
            <InputField
              label="What led up to this moment?"
              placeholder="e.g., Exhaustion at the end of a long day"
              value={setbackTrigger}
              onChange={(e) => setSetbackTrigger(e.target.value)}
            />
            <TextAreaField
              label="Gentle reflection (what do you notice without judgement?)"
              rows={3}
              placeholder="e.g., I needed real rest before trying to push through work."
              value={setbackReflection}
              onChange={(e) => setSetbackReflection(e.target.value)}
            />
            <InputField
              label="One small next step"
              placeholder="e.g., Drink water and check in tomorrow morning"
              value={setbackNextStep}
              onChange={(e) => setSetbackNextStep(e.target.value)}
            />
            <PrimaryButton type="submit" fullWidth>
              <ZenRefreshIcon className="w-5 h-5" />
              Preserve History &amp; Continue Gently
            </PrimaryButton>
          </form>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 43 — Milestone Celebration
  if (view === 'habit-milestone') {
    const stats = activeHabit
      ? calculateHabitJourneyDays(activeHabit, todayIso)
      : { daysSinceLastReset: 0, totalDaysElapsed: 0, mindfulCheckIns: 0 };

    return (
      <div className="max-w-xl mx-auto space-y-6">
        <SurfaceCard padding="lg" className="text-center space-y-5">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#B38B32]/15 dark:bg-[#D4AF37]/15 text-[#B38B32] dark:text-[#D4AF37] flex items-center justify-center">
            <ZenDawnStarIcon className="w-7 h-7" />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-medium text-[var(--pc-charcoal)]">
            Quiet Milestone Reached
          </h2>
          <p className="text-sm text-[var(--pc-muted)] leading-relaxed">
            {stats.daysSinceLastReset} steady days and {stats.mindfulCheckIns} mindful check-ins on{' '}
            <span className="font-medium text-[var(--pc-charcoal)]">{activeHabit?.title}</span>.
          </p>
          <CharacterSlotCard contextLabel="Milestone Companion Celebration" compact />
          <div className="p-4 rounded-xl bg-[#E7ECE6]/70 dark:bg-[#1A3C2D] text-left">
            <div className="text-xs text-[var(--pc-muted)]">Next gentle milestone</div>
            <div className="text-sm font-medium text-[var(--pc-charcoal)] mt-0.5">
              Reach {stats.daysSinceLastReset < 7 ? '7 days' : stats.daysSinceLastReset < 30 ? '30 days' : '60 days'} at your own steady pace.
            </div>
          </div>
          <PrimaryButton
            fullWidth
            onClick={() => navigate('habit-dashboard', { tab: 'home' })}
          >
            Back to Recovery Dashboard
          </PrimaryButton>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 39 — Personal Recovery Dashboard
  if (!activeHabit) {
    return (
      <EmptyState
        title="No active habit journey yet"
        description="Start a supportive habit transformation journey whenever you feel ready."
        actionLabel="Create Habit Plan"
        onAction={() => navigate('habit-select', { tab: 'explore' })}
      />
    );
  }

  const stats = calculateHabitJourneyDays(activeHabit, todayIso);
  const savings = estimateSmokeFreeSavings(activeHabit, todayIso);

  return (
    <div className="space-y-6">
      <SectionHeading
        title={activeHabit.title}
        subtitle={`${activeHabit.category} · ${activeHabit.approach}`}
        onBack={() => navigate('habit-home', { tab: 'explore' })}
        action={
          <div className="hidden lg:block">
            <PrimaryButton onClick={() => navigate('habit-craving', { tab: 'home' })}>
              <ZenSproutIcon className="w-4 h-4" />
              I Need Support Now
            </PrimaryButton>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SurfaceCard>
          <div className="text-xs text-[var(--pc-muted)]">Current steady rhythm</div>
          <div className="font-mono-tabular text-3xl font-semibold text-[var(--pc-charcoal)] mt-1">
            {stats.daysSinceLastReset} days
          </div>
          <p className="text-xs text-[var(--pc-muted)] mt-1">
            Total journey span: {stats.totalDaysElapsed} days
          </p>
        </SurfaceCard>

        <SurfaceCard>
          <div className="text-xs text-[var(--pc-muted)]">Mindful check-ins</div>
          <div className="font-mono-tabular text-3xl font-semibold text-[var(--pc-charcoal)] mt-1">
            {stats.mindfulCheckIns}
          </div>
          <p className="text-xs text-[var(--pc-muted)] mt-1">
            {checkedInToday ? 'Checked in today' : 'Ready for today’s check-in'}
          </p>
        </SurfaceCard>

        <SurfaceCard>
          <div className="text-xs text-[var(--pc-muted)]">
            {savings ? 'Estimated Spend Saved' : 'Motivation Anchor'}
          </div>
          {savings ? (
            <>
              <div className="font-mono-tabular text-3xl font-semibold text-[#255A3F] dark:text-[#88C5A4] mt-1">
                {formatCurrencyValue(savings.estimatedSaved, savings.currency)}
              </div>
              <p className="text-xs text-[var(--pc-muted)] mt-1">
                Estimate only (~{savings.cigarettesAvoidedEstimate} cigarettes avoided)
              </p>
            </>
          ) : (
            <p className="text-sm text-[var(--pc-charcoal)] mt-2 leading-relaxed">
              {activeHabit.motivation}
            </p>
          )}
        </SurfaceCard>
      </div>

      {/* Primary actions */}
      <SurfaceCard className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)]">
            Daily Check-In &amp; Reflection
          </h3>
          <p className="text-xs text-[var(--pc-muted)] mt-0.5">{activeHabit.goal}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <PrimaryButton
            disabled={checkedInToday}
            onClick={() => recordHabitCheckIn(activeHabit.id)}
          >
            <ZenCheckIcon className="w-5 h-5" />
            {checkedInToday ? 'Checked In Today' : 'Complete Daily Check-In'}
          </PrimaryButton>
          <SecondaryButton onClick={() => navigate('habit-milestone', { tab: 'home' })}>
            <ZenDawnStarIcon className="w-4 h-4" />
            Milestones
          </SecondaryButton>
          <CalmButton onClick={() => navigate('journal-new', { tab: 'home' })}>
            <ZenJournalIcon className="w-4 h-4" />
            Journal Note
          </CalmButton>
          <CalmButton onClick={() => navigate('habit-setback', { tab: 'home' })}>
            Record a Setback
          </CalmButton>
        </div>
      </SurfaceCard>

      {/* Craving & Setback History */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SurfaceCard>
          <div className="flex items-center justify-between mb-3">
            <h4 className="font-display text-base font-medium text-[var(--pc-charcoal)]">
              Recent Craving Reflections
            </h4>
            <button
              type="button"
              onClick={() => navigate('habit-craving-reflection', { tab: 'home' })}
              className="inline-flex items-center min-h-[44px] px-2 -mr-2 text-xs font-medium text-[#1B3B2B] dark:text-[#D4AF37] hover:underline cursor-pointer"
            >
              + Add
            </button>
          </div>
          {activeHabit.cravingReflections.length === 0 ? (
            <p className="text-xs text-[var(--pc-muted)]">No craving reflections logged yet.</p>
          ) : (
            <div className="space-y-2.5">
              {activeHabit.cravingReflections.slice(0, 3).map((cr) => (
                <div key={cr.id} className="p-3 rounded-xl border border-[var(--pc-border)]">
                  <div className="text-xs text-[var(--pc-muted)]">
                    {cr.date} · {cr.feeling}
                  </div>
                  <div className="text-sm font-medium text-[var(--pc-charcoal)] mt-0.5">
                    Trigger: {cr.trigger}
                  </div>
                  <div className="text-xs text-[var(--pc-muted)] mt-0.5">
                    Helped: {cr.whatHelped}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard>
          <h4 className="font-display text-base font-medium text-[var(--pc-charcoal)] mb-3">
            Compassionate Care Notes
          </h4>
          <div className="flex items-start gap-2.5 text-xs text-[var(--pc-muted)] leading-relaxed">
            <ZenShieldCheckIcon className="w-5 h-5 text-[#255A3F] dark:text-[#88C5A4] mt-0.5" />
            <span>
              Udo preserves all progress even after setbacks. Your habit notes are private and never
              shared for advertising.
            </span>
          </div>
          {activeHabit.setbacks.length > 0 && (
            <div className="mt-3 space-y-2">
              {activeHabit.setbacks.slice(0, 2).map((sb) => (
                <div key={sb.id} className="p-3 rounded-xl border border-[var(--pc-border)] text-xs">
                  <div className="text-[var(--pc-muted)]">{sb.date} · {sb.trigger}</div>
                  <div className="text-[var(--pc-charcoal)] mt-0.5">Next step: {sb.nextStep}</div>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
};
