import React, { useMemo, useState } from 'react';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import { AffirmationMode } from '../../types/wellness';
import { buildAffirmationSentence } from '../../utils/wellnessLogic';
import {
  CalmButton,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  SurfaceCard,
} from '../ui/Primitives';
import { FluidCard } from '../ui/FluidCard';
import {
  ZenCheckIcon,
  ZenDawnStarIcon,
  ZenPlusIcon,
  ZenRefreshIcon,
  ZenTrashIcon,
} from '../ui/ZenIcons';

interface WordChipMeta {
  word: string;
  tiltClass: string;
  accentClass: string;
}

const POSITIVE_CHIPS: WordChipMeta[] = [
  { word: 'steady', tiltClass: '-rotate-2', accentClass: 'bg-emerald-100 text-emerald-950 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-100 dark:border-emerald-700' },
  { word: 'calm', tiltClass: 'rotate-1', accentClass: 'bg-sky-100 text-sky-950 border-sky-300 dark:bg-sky-950/60 dark:text-sky-100 dark:border-sky-700' },
  { word: 'grounded', tiltClass: '-rotate-1', accentClass: 'bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-950/60 dark:text-amber-100 dark:border-amber-700' },
  { word: 'present', tiltClass: 'rotate-2', accentClass: 'bg-teal-100 text-teal-950 border-teal-300 dark:bg-teal-950/60 dark:text-teal-100 dark:border-teal-700' },
  { word: 'hopeful', tiltClass: '-rotate-2', accentClass: 'bg-indigo-100 text-indigo-950 border-indigo-300 dark:bg-indigo-950/60 dark:text-indigo-100 dark:border-indigo-700' },
  { word: 'patient', tiltClass: 'rotate-1', accentClass: 'bg-lime-100 text-lime-950 border-lime-300 dark:bg-lime-950/60 dark:text-lime-100 dark:border-lime-700' },
  { word: 'resilient', tiltClass: '-rotate-1', accentClass: 'bg-orange-100 text-orange-950 border-orange-300 dark:bg-orange-950/60 dark:text-orange-100 dark:border-orange-700' },
  { word: 'open', tiltClass: 'rotate-2', accentClass: 'bg-cyan-100 text-cyan-950 border-cyan-300 dark:bg-cyan-950/60 dark:text-cyan-100 dark:border-cyan-700' },
];

const RELEASE_CHIPS: WordChipMeta[] = [
  { word: 'criticism', tiltClass: '-rotate-2', accentClass: 'bg-rose-100 text-rose-950 border-rose-300 dark:bg-rose-950/60 dark:text-rose-100 dark:border-rose-700' },
  { word: 'worries', tiltClass: 'rotate-2', accentClass: 'bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-950/60 dark:text-amber-100 dark:border-amber-700' },
  { word: 'perfectionism', tiltClass: '-rotate-1', accentClass: 'bg-violet-100 text-violet-950 border-violet-300 dark:bg-violet-950/60 dark:text-violet-100 dark:border-violet-700' },
  { word: 'fear', tiltClass: 'rotate-1', accentClass: 'bg-sky-100 text-sky-950 border-sky-300 dark:bg-sky-950/60 dark:text-sky-100 dark:border-sky-700' },
  { word: 'regret', tiltClass: '-rotate-2', accentClass: 'bg-stone-200 text-stone-900 border-stone-300 dark:bg-stone-800/70 dark:text-stone-100 dark:border-stone-600' },
  { word: 'rush', tiltClass: 'rotate-2', accentClass: 'bg-orange-100 text-orange-950 border-orange-300 dark:bg-orange-950/60 dark:text-orange-100 dark:border-orange-700' },
  { word: 'doubt', tiltClass: '-rotate-1', accentClass: 'bg-indigo-100 text-indigo-950 border-indigo-300 dark:bg-indigo-950/60 dark:text-indigo-100 dark:border-indigo-700' },
  { word: 'tension', tiltClass: 'rotate-1', accentClass: 'bg-teal-100 text-teal-950 border-teal-300 dark:bg-teal-950/60 dark:text-teal-100 dark:border-teal-700' },
];

export const AffirmationBuilder: React.FC = () => {
  const {
    affirmations,
    addAffirmation,
    deleteAffirmation,
    addJournalEntry,
    todayMood,
    navigate,
    showToast,
  } = useWellness();

  const [mode, setMode] = useState<AffirmationMode>('today-am');
  const [selectedWords, setSelectedWords] = useState<string[]>([]);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [alsoJournal, setAlsoJournal] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const chipPool = useMemo(() => {
    const base = mode === 'today-am' ? POSITIVE_CHIPS : RELEASE_CHIPS;
    if (shuffleSeed === 0) return base;
    const rotated = [...base];
    const offset = shuffleSeed % rotated.length;
    return [...rotated.slice(offset), ...rotated.slice(0, offset)];
  }, [mode, shuffleSeed]);

  const sentencePreview = buildAffirmationSentence(mode, selectedWords);

  const toggleWord = (word: string) => {
    setSelectedWords((prev) => {
      if (prev.includes(word)) {
        return prev.filter((w) => w !== word);
      }
      if (prev.length >= 2) {
        return [prev[1], word];
      }
      return [...prev, word];
    });
  };

  const handleModeSwitch = (nextMode: AffirmationMode) => {
    setMode(nextMode);
    setSelectedWords([]);
  };

  const handleDropWord = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const word = e.dataTransfer.getData('text/plain');
    if (word && !selectedWords.includes(word)) {
      toggleWord(word);
    }
  };

  const handleSave = () => {
    if (selectedWords.length === 0) {
      showToast('Tap or drag at least one word into your sentence first.', 'calm');
      return;
    }
    const saved = addAffirmation(mode, selectedWords);
    if (alsoJournal) {
      addJournalEntry({
        mood: todayMood || 'calm',
        notebook: mode === 'today-am' ? 'gratitude' : 'stoic',
        promptUsed: mode === 'today-am' ? 'Today, I am...' : 'I leave behind...',
        title: saved.sentence,
        body: `Crafted in Udo Affirmation Builder with words: ${saved.words.join(' & ')}.`,
        tags: ['affirmation', mode],
      });
    }
    setSelectedWords([]);
  };

  useMobileThumbBar({
    back: { label: 'Back', onClick: () => navigate('dashboard', { tab: 'home' }) },
    secondary: {
      label: 'Shuffle',
      icon: <ZenRefreshIcon className="w-4 h-4" />,
      onClick: () => setShuffleSeed((s) => s + 1),
    },
    primary: {
      label: 'Save',
      icon: <ZenCheckIcon className="w-4 h-4" />,
      disabled: selectedWords.length === 0,
      onClick: handleSave,
    },
  });

  return (
    <div className="space-y-8">
      <SectionHeading
        title="Affirmation Builder"
        subtitle="Drag or tap up to two words to shape a grounding sentence for today."
        onBack={() => navigate('dashboard', { tab: 'home' })}
        action={
          <div className="hidden lg:block">
            <SecondaryButton
              onClick={() => {
                setShuffleSeed((s) => s + 1);
              }}
            >
              <ZenRefreshIcon className="w-4 h-4" />
              Shuffle words
            </SecondaryButton>
          </div>
        }
      />

      {/* Mode Switcher */}
      <div className="inline-flex p-1.5 rounded-2xl bg-[var(--pc-mist)] border border-[var(--pc-border)]">
        <button
          type="button"
          onClick={() => handleModeSwitch('today-am')}
          className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
            mode === 'today-am'
              ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] shadow-xs'
              : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
          }`}
        >
          Today, I am...
        </button>
        <button
          type="button"
          onClick={() => handleModeSwitch('leave-behind')}
          className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
            mode === 'leave-behind'
              ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] shadow-xs'
              : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
          }`}
        >
          I leave behind...
        </button>
      </div>

      {/* Main Interactive Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Fluid Sentence Preview & Dropzone */}
        <div className="lg:col-span-6 space-y-5">
          <FluidCard variant={mode === 'today-am' ? 'primary' : 'warm'} padding="lg">
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider opacity-90">
                <span>{mode === 'today-am' ? 'Grounding intention' : 'Gentle release'}</span>
                <ZenDawnStarIcon className="w-5 h-5" />
              </div>

              <h3 className="font-display text-3xl sm:text-4xl font-semibold leading-tight">
                {sentencePreview}
              </h3>

              {/* Drag / Tap Target Box */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDropWord}
                aria-label="Sentence word drop zone"
                className={`rounded-2xl border-2 border-dashed p-5 min-h-[112px] flex flex-wrap items-center justify-center gap-3 transition-colors ${
                  isDragOver
                    ? 'border-white bg-white/25'
                    : 'border-white/55 bg-black/15'
                }`}
              >
                {selectedWords.length === 0 ? (
                  <div className="flex items-center gap-2 text-sm font-medium opacity-95">
                    <ZenPlusIcon className="w-5 h-5" />
                    <span>Drag or tap 1–2 words to place here</span>
                  </div>
                ) : (
                  selectedWords.map((word) => (
                    <button
                      key={word}
                      type="button"
                      onClick={() => toggleWord(word)}
                      className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-[#14261D] font-semibold text-base shadow-md hover:scale-95 transition-transform cursor-pointer"
                      aria-label={`Remove ${word}`}
                    >
                      <span>{word}</span>
                      <span aria-hidden="true" className="text-xs opacity-60">✕</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </FluidCard>

          <SurfaceCard className="space-y-4">
            <label className="min-h-[44px] py-1 flex items-center gap-3 text-sm text-[var(--pc-charcoal)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={alsoJournal}
                onChange={(e) => setAlsoJournal(e.target.checked)}
                className="w-5 h-5 rounded accent-[var(--pc-action)] cursor-pointer"
              />
              <span>Also save a reflection note in Personal Journal</span>
            </label>

            <div className="flex flex-wrap gap-3">
              <PrimaryButton onClick={handleSave} disabled={selectedWords.length === 0}>
                <ZenCheckIcon className="w-5 h-5" />
                Save Affirmation
              </PrimaryButton>
              {selectedWords.length > 0 && (
                <CalmButton onClick={() => setSelectedWords([])}>Clear words</CalmButton>
              )}
            </div>
          </SurfaceCard>
        </div>

        {/* Right: Tilted Expressive Word-Chip Tray */}
        <SurfaceCard className="lg:col-span-6 space-y-5" padding="lg">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]">
              {mode === 'today-am' ? 'Choose qualities to embody' : 'Choose weights to set down'}
            </h3>
            <p className="text-sm text-[var(--pc-muted)] mt-1">
              Tap any word chip below or drag it straight into your card on the left.
            </p>
          </div>

          <div className="flex flex-wrap gap-3.5 py-2">
            {chipPool.map((item) => {
              const selected = selectedWords.includes(item.word);
              return (
                <button
                  key={item.word}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', item.word);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => toggleWord(item.word)}
                  aria-pressed={selected}
                  className={`min-h-[48px] px-5 py-2.5 rounded-2xl border-2 text-base font-semibold shadow-sm transition-all duration-150 cursor-grab active:cursor-grabbing ${
                    item.tiltClass
                  } ${item.accentClass} ${
                    selected
                      ? 'ring-2 ring-offset-2 ring-[var(--pc-action)] scale-105'
                      : 'hover:rotate-0 hover:-translate-y-0.5 hover:shadow-md'
                  }`}
                >
                  {item.word}
                </button>
              );
            })}
          </div>
        </SurfaceCard>
      </div>

      {/* Saved Affirmations Shelf */}
      <section aria-labelledby="saved-affirmations-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3
            id="saved-affirmations-heading"
            className="font-display text-2xl font-semibold text-[var(--pc-charcoal)]"
          >
            Your Saved Affirmations
          </h3>
          <span className="text-xs font-mono-tabular text-[var(--pc-muted)]">
            {affirmations.length} saved
          </span>
        </div>

        {affirmations.length === 0 ? (
          <SurfaceCard>
            <p className="text-sm text-[var(--pc-muted)]">
              No saved affirmations yet. Pick two words above to create your first Udo reminder.
            </p>
          </SurfaceCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {affirmations.map((aff) => (
              <SurfaceCard key={aff.id} className="flex flex-col justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--pc-accent)]">
                    {aff.mode === 'today-am' ? 'Intention' : 'Release'}
                  </div>
                  <p className="font-display text-xl font-semibold text-[var(--pc-charcoal)] mt-1.5 leading-snug">
                    “{aff.sentence}”
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--pc-border)] text-xs text-[var(--pc-muted)]">
                  <span>{new Date(aff.createdAt).toLocaleDateString()}</span>
                  <button
                    type="button"
                    onClick={() => deleteAffirmation(aff.id)}
                    aria-label={`Remove affirmation: ${aff.sentence}`}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-[var(--pc-hover)] hover:text-[var(--pc-charcoal)] cursor-pointer"
                  >
                    <ZenTrashIcon className="w-4 h-4" />
                    Remove
                  </button>
                </div>
              </SurfaceCard>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
