import React, { useState } from 'react';
import { GUIDED_VIDEO_LESSONS, MOOD_OPTIONS, UNLOCKABLE_FEATURES } from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import { GoalCategory } from '../../types/wellness';
import {
  computeGoalProgress,
  evaluateFeatureUnlocks,
  evaluateSanctuaryStage,
  getNextUnlockPreview,
} from '../../utils/wellnessLogic';
import {
  CalmButton,
  ConfirmDialog,
  EmptyState,
  InputField,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  SurfaceCard,
  TextAreaField,
} from '../ui/Primitives';
import {
  ZenArrowRightIcon,
  ZenCheckIcon,
  ZenCloseIcon,
  ZenDawnStarIcon,
  ZenJournalIcon,
  ZenPlusIcon,
  ZenTargetIcon,
  ZenTrashIcon,
  ZenUnlockIcon,
  ZenVideoIcon,
} from '../ui/ZenIcons';

const GOAL_CATEGORIES: GoalCategory[] = [
  'Mind & Calm',
  'Body & Health',
  'Sleep & Rest',
  'Growth & Craft',
  'Life & Connection',
];

const SUGGESTED_STEP_IDEAS = [
  'Spend 5 calm minutes practicing toward this today',
  'Write one short reflection in my Life Journal',
  'Complete an afternoon energy check-in',
];

export const PersonalGoalsHub: React.FC = () => {
  const {
    view,
    navigate,
    personalGoals,
    selectedGoalId,
    setSelectedGoalId,
    journalEntries,
    completedSessions,
    savedMixes,
    habits,
    preferences,
    addPersonalGoal,
    toggleGoalStep,
    addGoalStep,
    markGoalAccomplished,
    deletePersonalGoal,
    setJournalDraft,
    showToast,
  } = useWellness();

  const [tabFilter, setTabFilter] = useState<'active' | 'accomplished'>('active');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GoalCategory>('Mind & Calm');
  const [why, setWhy] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [draftSteps, setDraftSteps] = useState<string[]>([
    'Take one small calm step tomorrow morning',
    'Log my first reflection in Life & Goals journal',
  ]);
  const [stepInput, setStepInput] = useState('');
  const [detailNewStep, setDetailNewStep] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const stage = evaluateSanctuaryStage(
    completedSessions,
    journalEntries,
    savedMixes,
    habits,
    preferences.elementTheme || 'earth',
    personalGoals
  );
  const featureUnlocks = evaluateFeatureUnlocks(UNLOCKABLE_FEATURES, stage.mindfulPoints);
  const masterySealUnlocked =
    featureUnlocks.find((f) => f.id === 'goal-mastery-seal')?.unlocked ?? false;
  const nextUnlock = getNextUnlockPreview(
    GUIDED_VIDEO_LESSONS,
    UNLOCKABLE_FEATURES,
    stage.mindfulPoints
  );

  const selectedGoal = personalGoals.find((g) => g.id === selectedGoalId) || personalGoals[0];
  const selectedGoalStats = selectedGoal ? computeGoalProgress(selectedGoal) : null;

  const submitNewGoal = () => {
    if (!title.trim()) {
      showToast('Give your goal a clear title first.', 'warning');
      return;
    }
    const cleanedSteps = draftSteps
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s, idx) => ({
        id: `step-${Date.now()}-${idx}`,
        title: s,
        completed: false,
      }));

    const finalSteps =
      cleanedSteps.length > 0
        ? cleanedSteps
        : [{ id: `step-${Date.now()}-0`, title: 'Begin Day 1 action', completed: false }];

    const created = addPersonalGoal({
      title: title.trim(),
      category,
      why: why.trim() || 'Living intentionally one calm step at a time.',
      targetDate: targetDate.trim() || undefined,
      steps: finalSteps,
    });

    setTitle('');
    setWhy('');
    setTargetDate('');
    setDraftSteps([
      'Take one small calm step tomorrow morning',
      'Log my first reflection in Life & Goals journal',
    ]);
    setSelectedGoalId(created.id);
    navigate('goals-detail', { tab: 'progress', id: created.id });
  };

  const openGoalReflection = (goalId: string) => {
    setJournalDraft((prev) => ({
      ...prev,
      notebook: 'life-chapters',
      linkedGoalId: goalId,
      editingEntryId: null,
      promptUsed: 'What concrete step toward your current goal felt meaningful today?',
    }));
    navigate('journal-new', { tab: 'explore' });
  };

  useMobileThumbBar(
    view === 'goals-create'
      ? {
          back: { label: 'Back', onClick: () => navigate('goals-home', { tab: 'progress' }) },
          primary: {
            label: 'Save Goal',
            icon: <ZenCheckIcon className="w-4 h-4" />,
            onClick: submitNewGoal,
          },
        }
      : view === 'goals-detail'
        ? {
            back: { label: 'Back', onClick: () => navigate('goals-home', { tab: 'progress' }) },
            secondary: selectedGoal
              ? {
                  label: 'Reflection',
                  icon: <ZenJournalIcon className="w-4 h-4" />,
                  onClick: () => openGoalReflection(selectedGoal.id),
                }
              : undefined,
            primary:
              selectedGoal && !selectedGoalStats?.isAccomplished
                ? {
                    label: 'Accomplish',
                    icon: <ZenCheckIcon className="w-4 h-4" />,
                    onClick: () => markGoalAccomplished(selectedGoal.id),
                  }
                : undefined,
          }
        : {
            back: { label: 'Back', onClick: () => navigate('progress-dashboard', { tab: 'progress' }) },
            primary: {
              label: 'Create Goal',
              icon: <ZenPlusIcon className="w-4 h-4" />,
              onClick: () => navigate('goals-create', { tab: 'progress' }),
            },
          }
  );

  // Create Goal View
  if (view === 'goals-create') {
    const handleAddDraftStep = () => {
      const clean = stepInput.trim();
      if (!clean) return;
      setDraftSteps((prev) => [...prev, clean]);
      setStepInput('');
    };

    const handleSubmitGoal = (e: React.FormEvent) => {
      e.preventDefault();
      submitNewGoal();
    };

    return (
      <div className="max-w-3xl space-y-6">
        <SectionHeading
          title="Set a Personal Goal"
          subtitle="Break something meaningful in your life into calm, doable action steps."
          onBack={() => navigate('goals-home', { tab: 'progress' })}
        />

        <SurfaceCard>
          <form onSubmit={handleSubmitGoal} className="space-y-6">
            <InputField
              label="What goal are you working toward?"
              placeholder="e.g., Read 12 books this year, Sleep before 10:30 PM, Launch my studio"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />

            <div>
              <div className="text-sm font-medium text-[var(--pc-charcoal)] mb-2">Life focus area</div>
              <div className="flex flex-wrap gap-2">
                {GOAL_CATEGORIES.map((cat) => {
                  const selected = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      aria-pressed={selected}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                          : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputField
                label="Target date (optional)"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
              <div className="rounded-xl bg-[var(--pc-mist)]/55 border border-[var(--pc-border)] p-3.5 flex items-center gap-3">
                <ZenUnlockIcon className="w-5 h-5 text-[var(--pc-accent)] shrink-0" />
                <div className="text-xs text-[var(--pc-muted)] leading-relaxed">
                  Checking off each step earns <strong className="text-[var(--pc-charcoal)]">+12 pts</strong> toward Guided Videos.
                </div>
              </div>
            </div>

            <TextAreaField
              label="Why does this matter to you?"
              rows={3}
              placeholder="Remind your future self why this chapter is worth showing up for..."
              value={why}
              onChange={(e) => setWhy(e.target.value)}
            />

            {/* Action Steps Builder */}
            <div className="space-y-3">
              <div className="text-sm font-medium text-[var(--pc-charcoal)]">
                Action steps ({draftSteps.length})
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  aria-label="New action step"
                  placeholder="Add a concrete small step..."
                  value={stepInput}
                  onChange={(e) => setStepInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddDraftStep();
                    }
                  }}
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm text-[var(--pc-charcoal)] focus:outline-none focus:ring-2 focus:ring-[var(--pc-accent)]"
                />
                <SecondaryButton onClick={handleAddDraftStep}>
                  <ZenPlusIcon className="w-4 h-4" />
                  Add Step
                </SecondaryButton>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_STEP_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => setDraftSteps((prev) => [...prev, idea])}
                    className="min-h-[44px] text-xs px-3 py-2 rounded-xl bg-[var(--pc-mist)]/75 hover:bg-[var(--pc-hover)] text-[var(--pc-charcoal)] border border-[var(--pc-border)] cursor-pointer transition-colors text-left"
                  >
                    + {idea}
                  </button>
                ))}
              </div>

              <div className="space-y-2 pt-1">
                {draftSteps.map((s, idx) => (
                  <div
                    key={`${idx}-${s}`}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[var(--pc-mist)]/50 border border-[var(--pc-border)]"
                  >
                    <span className="text-sm text-[var(--pc-charcoal)]">{s}</span>
                    <button
                      type="button"
                      aria-label={`Remove step ${s}`}
                      onClick={() => setDraftSteps((prev) => prev.filter((_, i) => i !== idx))}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--pc-muted)] hover:text-rose-600 cursor-pointer"
                    >
                      <ZenCloseIcon className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <CalmButton onClick={() => navigate('goals-home', { tab: 'progress' })}>Cancel</CalmButton>
              <PrimaryButton type="submit">Save Personal Goal</PrimaryButton>
            </div>
          </form>
        </SurfaceCard>
      </div>
    );
  }

  // Goal Detail View
  if (view === 'goals-detail') {
    const goal = personalGoals.find((g) => g.id === selectedGoalId) || personalGoals[0];
    if (!goal) {
      return (
        <EmptyState
          title="No personal goal selected"
          description="Create your first meaningful life goal to start tracking steps and reflections."
          actionLabel="Create Goal"
          onAction={() => navigate('goals-create', { tab: 'progress' })}
        />
      );
    }

    const stats = computeGoalProgress(goal);
    const linkedEntries = journalEntries
      .filter((entry) => entry.linkedGoalId === goal.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const handleAddStepInDetail = (e: React.FormEvent) => {
      e.preventDefault();
      if (!detailNewStep.trim()) return;
      addGoalStep(goal.id, detailNewStep);
      setDetailNewStep('');
    };

    const handleWriteGoalReflection = () => {
      openGoalReflection(goal.id);
    };

    return (
      <div className="space-y-6">
        <SectionHeading
          title={goal.title}
          subtitle={`${goal.category}${goal.targetDate ? ` · Target ${goal.targetDate}` : ''} · ${
            stats.isAccomplished ? 'Accomplished' : `${stats.progressPct}% complete`
          }`}
          onBack={() => navigate('goals-home', { tab: 'progress' })}
          action={
            <div className="hidden lg:flex flex-wrap gap-2">
              {!stats.isAccomplished && (
                <PrimaryButton onClick={() => markGoalAccomplished(goal.id)}>
                  <ZenCheckIcon className="w-5 h-5" />
                  Mark Accomplished
                </PrimaryButton>
              )}
              <SecondaryButton onClick={handleWriteGoalReflection}>
                <ZenJournalIcon className="w-4 h-4" />
                Write Reflection
              </SecondaryButton>
            </div>
          }
        />

        <SurfaceCard elevated className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--pc-accent)] flex items-center gap-1.5">
                <ZenTargetIcon className="w-4 h-4" />
                <span>
                  {stats.isAccomplished
                    ? 'Goal Accomplished'
                    : `${stats.completedSteps} of ${stats.totalSteps} action steps`}
                </span>
                {masterySealUnlocked && stats.isAccomplished && (
                  <span className="inline-flex items-center gap-1 ml-2 text-[var(--pc-cyan-ink)]">
                    · <ZenDawnStarIcon className="w-3.5 h-3.5" /> Mastery Seal
                  </span>
                )}
              </div>
              <p className="text-sm text-[var(--pc-muted)] leading-relaxed">{goal.why}</p>
            </div>
            <div className="font-mono-tabular text-3xl font-semibold text-[var(--pc-charcoal)]">
              {stats.progressPct}%
            </div>
          </div>

          <div className="h-2.5 rounded-full bg-[var(--pc-mist)] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[var(--pc-action)] to-[var(--pc-accent)] transition-all duration-500"
              style={{ width: `${stats.progressPct}%` }}
            />
          </div>
        </SurfaceCard>

        {/* Action Steps Checklist */}
        <SurfaceCard className="space-y-4">
          <h3 className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]">
            Action Steps
          </h3>
          <div className="space-y-2.5">
            {goal.steps.map((step) => (
              <button
                key={step.id}
                type="button"
                onClick={() => toggleGoalStep(goal.id, step.id)}
                aria-pressed={step.completed}
                className={`w-full flex items-center justify-between gap-3 p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  step.completed
                    ? 'bg-[var(--pc-mist)]/75 border-[var(--pc-action)]/45 text-[var(--pc-charcoal)]'
                    : 'bg-[var(--pc-surface)] border-[var(--pc-border)] hover:bg-[var(--pc-hover)] text-[var(--pc-charcoal)]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                      step.completed
                        ? 'bg-[var(--pc-action)] border-[var(--pc-action)] text-[var(--pc-action-fg)]'
                        : 'border-[var(--pc-border)] bg-[var(--pc-surface)]'
                    }`}
                  >
                    {step.completed && <ZenCheckIcon className="w-4 h-4" />}
                  </span>
                  <span className={`text-sm font-medium ${step.completed ? 'line-through opacity-75' : ''}`}>
                    {step.title}
                  </span>
                </div>
                <span className="font-mono-tabular text-xs text-[var(--pc-muted)] shrink-0">
                  {step.completed ? '+12 pts' : 'Tap to complete'}
                </span>
              </button>
            ))}
          </div>

          <form onSubmit={handleAddStepInDetail} className="flex gap-2 pt-2">
            <input
              type="text"
              aria-label="Add another action step"
              placeholder="Add another step toward this goal..."
              value={detailNewStep}
              onChange={(e) => setDetailNewStep(e.target.value)}
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm text-[var(--pc-charcoal)]"
            />
            <SecondaryButton type="submit">
              <ZenPlusIcon className="w-4 h-4" />
              Add
            </SecondaryButton>
          </form>
        </SurfaceCard>

        {/* Linked Life Journal Reflections */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]">
              Linked Life Reflections ({linkedEntries.length})
            </h3>
            <button
              type="button"
              onClick={handleWriteGoalReflection}
              className="inline-flex items-center min-h-[44px] px-2 -mr-2 text-xs font-semibold text-[var(--pc-accent)] hover:underline cursor-pointer"
            >
              + Document progress
            </button>
          </div>

          {linkedEntries.length === 0 ? (
            <EmptyState
              title="No reflections tied to this goal yet"
              description="Capture a breakthrough, lesson learned, or daily win to build your story alongside your steps."
              actionLabel="Write Goal Reflection"
              onAction={handleWriteGoalReflection}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {linkedEntries.map((entry) => (
                <SurfaceCard key={entry.id} className="space-y-1.5">
                  <div className="text-xs text-[var(--pc-muted)]">
                    {new Date(entry.createdAt).toLocaleDateString()} ·{' '}
                    {MOOD_OPTIONS.find((m) => m.id === entry.mood)?.label || entry.mood}
                    {entry.momentType ? ` · ${entry.momentType}` : ''}
                  </div>
                  <div className="font-display text-lg font-semibold text-[var(--pc-charcoal)]">
                    {entry.title}
                  </div>
                  <p className="text-xs text-[var(--pc-muted)] leading-relaxed">{entry.body}</p>
                </SurfaceCard>
              ))}
            </div>
          )}
        </section>

        <div className="flex justify-end pt-2">
          <CalmButton onClick={() => setConfirmDeleteId(goal.id)}>
            <ZenTrashIcon className="w-4 h-4" />
            Delete Goal
          </CalmButton>
        </div>

        <ConfirmDialog
          open={confirmDeleteId !== null}
          title="Delete this personal goal?"
          description="Your saved journal reflections will remain safe in your journal, but this goal checklist will be removed."
          confirmLabel="Delete Goal"
          onCancel={() => setConfirmDeleteId(null)}
          onConfirm={() => {
            if (confirmDeleteId) {
              deletePersonalGoal(confirmDeleteId);
            }
            setConfirmDeleteId(null);
            navigate('goals-home', { tab: 'progress' });
          }}
        />
      </div>
    );
  }

  // Goals Home View
  const activeGoals = personalGoals.filter((g) => g.status === 'active');
  const accomplishedGoals = personalGoals.filter((g) => g.status === 'accomplished');
  const displayedGoals = tabFilter === 'active' ? activeGoals : accomplishedGoals;
  const totalCompletedSteps = personalGoals.reduce(
    (sum, g) => sum + g.steps.filter((s) => s.completed).length,
    0
  );
  const linkedNotesCount = journalEntries.filter((e) => Boolean(e.linkedGoalId)).length;

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Personal Goals & Milestones"
        subtitle="Decide what matters most, work steady daily steps, and tie your Life Journal notes to real accomplishment."
        onBack={() => navigate('progress-dashboard', { tab: 'progress' })}
        action={
          <div className="hidden lg:block">
            <PrimaryButton onClick={() => navigate('goals-create', { tab: 'progress' })}>
              <ZenPlusIcon className="w-5 h-5" />
              Create Goal
            </PrimaryButton>
          </div>
        }
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <SurfaceCard padding="sm">
          <div className="text-xs text-[var(--pc-muted)]">Active goals</div>
          <div className="font-mono-tabular text-2xl font-semibold text-[var(--pc-charcoal)] mt-1">
            {activeGoals.length}
          </div>
        </SurfaceCard>
        <SurfaceCard padding="sm">
          <div className="text-xs text-[var(--pc-muted)]">Steps completed</div>
          <div className="font-mono-tabular text-2xl font-semibold text-[var(--pc-charcoal)] mt-1">
            {totalCompletedSteps}
          </div>
        </SurfaceCard>
        <SurfaceCard padding="sm">
          <div className="text-xs text-[var(--pc-muted)]">Accomplished</div>
          <div className="font-mono-tabular text-2xl font-semibold text-[var(--pc-accent)] mt-1">
            {accomplishedGoals.length}
          </div>
        </SurfaceCard>
        <SurfaceCard padding="sm">
          <div className="text-xs text-[var(--pc-muted)]">Goal journal notes</div>
          <div className="font-mono-tabular text-2xl font-semibold text-[var(--pc-charcoal)] mt-1">
            {linkedNotesCount}
          </div>
        </SurfaceCard>
      </div>

      {/* Reward Loop Banner connecting Goals -> Video Unlocks */}
      {nextUnlock && (
        <SurfaceCard className="bg-[var(--pc-mist)]/65 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[var(--pc-accent)] flex items-center gap-1.5">
              <ZenVideoIcon className="w-4 h-4" />
              <span>Goal Progress Unlocks Guided Videos</span>
            </div>
            <div className="text-sm font-medium text-[var(--pc-charcoal)]">
              Next unlock: <strong>{nextUnlock.title}</strong> ({nextUnlock.remainingPoints} pts left)
            </div>
            <div className="text-xs text-[var(--pc-muted)]">
              Check off any step (+12 pts) or mark a goal accomplished (+35 pts) to unlock new films and sanctuary features.
            </div>
          </div>
          <SecondaryButton onClick={() => navigate('videos-library', { tab: 'practice' })}>
            <ZenVideoIcon className="w-4 h-4" />
            View Video Vault
          </SecondaryButton>
        </SurfaceCard>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--pc-mist)] w-fit">
        <button
          type="button"
          onClick={() => setTabFilter('active')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
            tabFilter === 'active'
              ? 'bg-[var(--pc-surface)] text-[var(--pc-charcoal)] shadow-xs'
              : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
          }`}
        >
          Active ({activeGoals.length})
        </button>
        <button
          type="button"
          onClick={() => setTabFilter('accomplished')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
            tabFilter === 'accomplished'
              ? 'bg-[var(--pc-surface)] text-[var(--pc-charcoal)] shadow-xs'
              : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
          }`}
        >
          Accomplished ({accomplishedGoals.length})
        </button>
      </div>

      {displayedGoals.length === 0 ? (
        <EmptyState
          title={
            tabFilter === 'active'
              ? 'No active goals yet'
              : 'No accomplished goals yet'
          }
          description={
            tabFilter === 'active'
              ? 'Define one meaningful life goal and break it into approachable steps.'
              : 'Complete action steps on your active goals and mark them accomplished to honor your wins.'
          }
          actionLabel={tabFilter === 'active' ? 'Create Your First Goal' : 'View Active Goals'}
          onAction={() =>
            tabFilter === 'active'
              ? navigate('goals-create', { tab: 'progress' })
              : setTabFilter('active')
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {displayedGoals.map((goal) => {
            const stats = computeGoalProgress(goal);
            const linkedCount = journalEntries.filter((e) => e.linkedGoalId === goal.id).length;
            const nextStep = goal.steps.find((s) => !s.completed);
            return (
              <SurfaceCard key={goal.id} interactive className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-medium text-[var(--pc-accent)]">
                        {goal.category}
                        {goal.targetDate ? ` · Target ${goal.targetDate}` : ''}
                      </div>
                      <h3 className="font-display text-2xl font-semibold text-[var(--pc-charcoal)] mt-1">
                        {goal.title}
                      </h3>
                    </div>
                    <span className="font-mono-tabular text-lg font-semibold text-[var(--pc-charcoal)] shrink-0">
                      {stats.progressPct}%
                    </span>
                  </div>

                  <p className="text-xs text-[var(--pc-muted)] leading-relaxed line-clamp-2">
                    {goal.why}
                  </p>

                  <div className="h-2 rounded-full bg-[var(--pc-mist)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[var(--pc-action)] to-[var(--pc-accent)] transition-all duration-500"
                      style={{ width: `${stats.progressPct}%` }}
                    />
                  </div>

                  {/* Quick Next Step Checkbox right on the card */}
                  {nextStep && !stats.isAccomplished && (
                    <button
                      type="button"
                      onClick={() => toggleGoalStep(goal.id, nextStep.id)}
                      className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--pc-mist)]/60 hover:bg-[var(--pc-hover)] border border-[var(--pc-border)] text-left cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 h-5 rounded-md border border-[var(--pc-action)]/60 bg-[var(--pc-surface)] shrink-0" />
                        <span className="text-xs font-medium text-[var(--pc-charcoal)] truncate">
                          Next: {nextStep.title}
                        </span>
                      </span>
                      <span className="font-mono-tabular text-[11px] font-semibold text-[var(--pc-accent)] shrink-0">
                        +12 pts
                      </span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--pc-border)]">
                  <span className="text-xs text-[var(--pc-muted)] tabular-nums">
                    {stats.completedSteps}/{stats.totalSteps} steps · {linkedCount} journal{' '}
                    {linkedCount === 1 ? 'note' : 'notes'}
                  </span>
                  <div className="flex items-center gap-2">
                    {!stats.isAccomplished && stats.completedSteps === stats.totalSteps && (
                      <CalmButton onClick={() => markGoalAccomplished(goal.id)}>
                        Finish Goal
                      </CalmButton>
                    )}
                    <SecondaryButton
                      onClick={() => {
                        setSelectedGoalId(goal.id);
                        navigate('goals-detail', { tab: 'progress', id: goal.id });
                      }}
                    >
                      Open
                      <ZenArrowRightIcon className="w-4 h-4" />
                    </SecondaryButton>
                  </div>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
