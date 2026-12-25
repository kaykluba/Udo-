import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BEGINNER_FAQS,
  BEGINNER_SOP_GUIDES,
  GLOSSARY_TERMS,
  NAVIGATION_GUIDE_ITEMS,
} from '../../data/beginnerGuide';
import { useWellness } from '../../context/WellnessContext';
import { filterGlossaryTerms } from '../../utils/wellnessLogic';
import { PrimaryButton, SectionHeading, SurfaceCard } from '../ui/Primitives';
import { UdoLogoMark } from '../ui/UdoLogo';
import {
  ZenArrowRightIcon,
  ZenBookIcon,
  ZenChevronRightIcon,
  ZenPlayIcon,
  ZenSearchIcon,
} from '../ui/ZenIcons';

export type HelpGuideSectionId = 'navigation' | 'guides' | 'glossary' | 'faqs';

const HELP_TABS: { id: HelpGuideSectionId; label: string }[] = [
  { id: 'navigation', label: 'Map' },
  { id: 'guides', label: 'Guides' },
  { id: 'glossary', label: 'Glossary' },
  { id: 'faqs', label: 'FAQs' },
];

const GLOSSARY_CATEGORIES = ['All', 'Wellness', 'Audio', 'App Features', 'Privacy & Backups'];

export const HelpGuideView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { navigate, startWalkthrough } = useWellness();
  const [activeTab, setActiveTab] = useState<HelpGuideSectionId>('navigation');
  const [expandedSopId, setExpandedSopId] = useState<string>(BEGINNER_SOP_GUIDES[0].id);
  const [expandedFaqId, setExpandedFaqId] = useState<string>(BEGINNER_FAQS[0].id);
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [glossaryCategory, setGlossaryCategory] = useState('All');

  const filteredGlossary = useMemo(
    () => filterGlossaryTerms(GLOSSARY_TERMS, glossaryQuery, glossaryCategory),
    [glossaryQuery, glossaryCategory]
  );

  return (
    <div className="max-w-3xl space-y-6">
      <SectionHeading
        title="Help Guide & App Tour"
        subtitle="Simple, beginner-friendly walkthroughs for every tab, task, and term inside Udo."
        onBack={onBack}
      />

      {/* Replay Interactive Spotlight Tour Hero Card */}
      <SurfaceCard className="bg-[var(--pc-mist)]/75 border-[var(--pc-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <UdoLogoMark size="md" />
          <div className="min-w-0 space-y-0.5">
            <h2 className="font-display text-lg font-semibold text-[var(--pc-charcoal)] leading-snug">
              Take the 1-minute live app tour
            </h2>
            <p className="text-xs text-[var(--pc-muted)] leading-relaxed">
              We highlight each real button and tab on your screen so you can learn by seeing.
            </p>
          </div>
        </div>
        <div className="hidden lg:block shrink-0">
          <PrimaryButton
            onClick={() => startWalkthrough(true)}
            data-testid="replay-tour-btn"
          >
            <ZenPlayIcon filled className="w-4 h-4 shrink-0" />
            <span>Replay Guided Tour</span>
          </PrimaryButton>
        </div>
      </SurfaceCard>

      {/* Four Clean Rounded Tabs */}
      <div
        role="tablist"
        aria-label="Help guide sections"
        className="grid grid-cols-4 gap-1 p-1 rounded-[20px] bg-[var(--pc-mist)] border border-[var(--pc-border)]"
      >
        {HELP_TABS.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`help-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`relative min-h-[44px] px-2 rounded-[15px] text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center whitespace-nowrap ${
                active
                  ? 'text-[var(--pc-action-fg)]'
                  : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="help-guide-tab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-[15px] bg-[var(--pc-action)] shadow-sm"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Navigation Map */}
      {activeTab === 'navigation' && (
        <div className="space-y-3.5">
          <p className="text-sm text-[var(--pc-muted)] px-1 leading-relaxed">
            Every area of Udo is one tap away in the floating bottom bar on mobile (or the left
            sidebar on desktop). Tap <strong>Go Here</strong> to jump right in.
          </p>
          <div className="space-y-3">
            {NAVIGATION_GUIDE_ITEMS.map((item) => (
              <SurfaceCard key={item.id} className="space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-xs text-[var(--pc-muted)] font-medium">{item.area}</div>
                    <h3 className="font-display text-lg font-semibold text-[var(--pc-charcoal)]">
                      {item.label}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(item.targetView, { tab: item.targetTab })}
                    className="inline-flex items-center gap-1 min-h-[40px] px-3.5 rounded-full bg-[var(--pc-mist)] hover:bg-[var(--pc-hover)] border border-[var(--pc-border)] text-xs font-semibold text-[var(--pc-charcoal)] cursor-pointer whitespace-nowrap shrink-0 active:scale-95 transition-transform"
                  >
                    <span>Go Here</span>
                    <ZenArrowRightIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-sm text-[var(--pc-charcoal)]/85 leading-relaxed">
                  {item.summary}
                </p>
                <p className="text-xs text-[var(--pc-muted)]">
                  Best for: {item.bestFor}
                </p>
              </SurfaceCard>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Step-by-Step Guides (SOPs) */}
      {activeTab === 'guides' && (
        <div className="space-y-3.5">
          <p className="text-sm text-[var(--pc-muted)] px-1 leading-relaxed">
            Simple numbered checklists (SOPs) for every common task inside Udo. Expand any guide
            below to follow along at your own pace.
          </p>
          <div className="space-y-3">
            {BEGINNER_SOP_GUIDES.map((guide, guideIdx) => {
              const expanded = expandedSopId === guide.id;
              return (
                <SurfaceCard key={guide.id} padding="none" className="overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpandedSopId(expanded ? '' : guide.id)}
                    className="w-full min-h-[60px] p-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--pc-hover)]/45 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="font-mono-tabular w-7 h-7 rounded-full bg-[var(--pc-mist)] text-xs font-semibold text-[var(--pc-action)] dark:text-[var(--pc-accent)] flex items-center justify-center shrink-0 mt-0.5">
                        {guideIdx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm sm:text-base font-semibold text-[var(--pc-charcoal)] leading-snug">
                          {guide.title}
                        </div>
                        <div className="text-xs text-[var(--pc-muted)] mt-0.5">
                          {guide.durationLabel} · {guide.summary}
                        </div>
                      </div>
                    </div>
                    <ZenChevronRightIcon
                      className={`w-5 h-5 text-[var(--pc-muted)] shrink-0 transition-transform duration-200 ${
                        expanded ? 'rotate-90' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {expanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-4 pt-1 border-t border-[var(--pc-border)]/70 space-y-3.5">
                          <ol className="space-y-2.5 pt-2">
                            {guide.steps.map((stepText, sIdx) => (
                              <li
                                key={sIdx}
                                className="flex items-start gap-2.5 text-sm text-[var(--pc-charcoal)] leading-relaxed"
                              >
                                <span className="font-mono-tabular text-xs font-semibold text-[var(--pc-accent)] mt-0.5 w-4 shrink-0">
                                  {sIdx + 1}.
                                </span>
                                <span>{stepText}</span>
                              </li>
                            ))}
                          </ol>
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => navigate(guide.targetView, { tab: guide.targetTab })}
                              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-[14px] bg-[var(--pc-action)] text-[var(--pc-action-fg)] hover:bg-[var(--pc-action-hover)] text-xs font-semibold cursor-pointer whitespace-nowrap active:scale-[0.98] transition-transform"
                            >
                              <span>{guide.actionLabel}</span>
                              <ZenArrowRightIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </SurfaceCard>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Searchable Terms & Abbreviations Glossary */}
      {activeTab === 'glossary' && (
        <div className="space-y-4">
          <div className="space-y-3">
            <div className="relative">
              <ZenSearchIcon
                className="w-4 h-4 text-[var(--pc-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                data-testid="glossary-search-input"
                placeholder="Search terms like Hz, JSON, PWA, SOP, 4-7-8..."
                aria-label="Search glossary terms and abbreviations"
                className="w-full min-h-[48px] pl-10 pr-4 rounded-[18px] bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm text-[var(--pc-charcoal)] placeholder:text-[var(--pc-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--pc-accent)]"
              />
            </div>

            <div className="relative -mx-1 px-1">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pr-6 no-scrollbar">
                {GLOSSARY_CATEGORIES.map((cat) => {
                  const active = glossaryCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setGlossaryCategory(cat)}
                      className={`min-h-[38px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)]'
                          : 'bg-[var(--pc-mist)] text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[var(--pc-ivory)] to-transparent"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[var(--pc-muted)] px-1">
            <span className="font-mono-tabular">
              Showing {filteredGlossary.length} of {GLOSSARY_TERMS.length} terms
            </span>
            {(glossaryQuery || glossaryCategory !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setGlossaryQuery('');
                  setGlossaryCategory('All');
                }}
                className="font-semibold text-[var(--pc-accent)] hover:underline cursor-pointer"
              >
                Clear search
              </button>
            )}
          </div>

          {filteredGlossary.length === 0 ? (
            <SurfaceCard className="text-center py-8 space-y-2">
              <ZenBookIcon className="w-6 h-6 text-[var(--pc-accent)] mx-auto" />
              <div className="font-display text-lg font-semibold text-[var(--pc-charcoal)]">
                No matching term found
              </div>
              <p className="text-xs text-[var(--pc-muted)]">
                Try searching a simpler word like “breath”, “audio”, “backup”, or “offline”.
              </p>
            </SurfaceCard>
          ) : (
            <div className="space-y-2.5">
              {filteredGlossary.map((entry) => (
                <SurfaceCard key={entry.term} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-base sm:text-lg font-semibold text-[var(--pc-charcoal)]">
                      {entry.term}
                    </h3>
                    <span className="text-[11px] text-[var(--pc-muted)] font-medium">
                      {entry.category} · {entry.whereSeen}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--pc-charcoal)]/85 leading-relaxed">
                    {entry.plainMeaning}
                  </p>
                </SurfaceCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Beginner FAQs */}
      {activeTab === 'faqs' && (
        <div className="space-y-3">
          {BEGINNER_FAQS.map((faq) => {
            const expanded = expandedFaqId === faq.id;
            return (
              <SurfaceCard key={faq.id} padding="none" className="overflow-hidden">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setExpandedFaqId(expanded ? '' : faq.id)}
                  className="w-full min-h-[56px] p-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--pc-hover)]/45 transition-colors cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-semibold text-[var(--pc-charcoal)] leading-snug">
                    {faq.question}
                  </span>
                  <ZenChevronRightIcon
                    className={`w-5 h-5 text-[var(--pc-muted)] shrink-0 transition-transform duration-200 ${
                      expanded ? 'rotate-90' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="px-4 pb-4 pt-2 border-t border-[var(--pc-border)]/70 text-sm text-[var(--pc-muted)] leading-relaxed">
                        {faq.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </SurfaceCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
