import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  LEGAL_DOCUMENTS_MAP,
  LEGAL_TABS,
  LegalSectionId,
  UDO_LEGAL_META,
  WELLNESS_SCOPE_COMPARISON,
} from '../../data/legalDocuments';
import { ModalDialog, SectionHeading, SurfaceCard } from '../ui/Primitives';
import { UdoLogoMark } from '../ui/UdoLogo';
import {
  ZenCheckIcon,
  ZenScrollIcon,
  ZenShieldAlertIcon,
  ZenShieldCheckIcon,
} from '../ui/ZenIcons';

export interface WellnessLegalViewProps {
  initialSection?: LegalSectionId;
  onBack: () => void;
  onSectionChange?: (section: LegalSectionId) => void;
}

const LegalDocumentBody: React.FC<{ section: LegalSectionId }> = ({ section }) => {
  const articles = LEGAL_DOCUMENTS_MAP[section];

  return (
    <div className="space-y-4">
      {section === 'wellness' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <SurfaceCard className="bg-[var(--pc-mist)]/65 border-[var(--pc-border)] space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--pc-action)] dark:text-[var(--pc-accent)]">
              <ZenShieldCheckIcon className="w-4 h-4 shrink-0" />
              <span>What Udo Can Help Support</span>
            </div>
            <ul className="space-y-2">
              {WELLNESS_SCOPE_COMPARISON.supports.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-xs text-[var(--pc-charcoal)] leading-relaxed"
                >
                  <ZenCheckIcon className="w-3.5 h-3.5 text-[var(--pc-action)] dark:text-[var(--pc-accent)] mt-0.5 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </SurfaceCard>

          <SurfaceCard className="bg-[#FFF9F2] dark:bg-[#231D15] border-[#D4AF37]/30 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#7A5912] dark:text-[#E8C970]">
              <ZenShieldAlertIcon className="w-4 h-4 shrink-0" />
              <span>What Udo Is Not</span>
            </div>
            <ul className="space-y-2">
              {WELLNESS_SCOPE_COMPARISON.doesNotDo.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-xs text-[var(--pc-charcoal)] leading-relaxed"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#B58927] dark:bg-[#E8C970] mt-1.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </SurfaceCard>
        </div>
      )}

      {articles.map((article) => (
        <SurfaceCard key={article.heading} className="space-y-2.5">
          <h3 className="font-display text-lg font-semibold text-[var(--pc-charcoal)]">
            {article.heading}
          </h3>
          {article.body.map((paragraph, idx) => (
            <p key={idx} className="text-sm text-[var(--pc-muted)] leading-relaxed">
              {paragraph}
            </p>
          ))}
          {article.bullets && (
            <ul className="space-y-1.5 pt-1">
              {article.bullets.map((bullet) => (
                <li
                  key={bullet}
                  className="flex items-start gap-2.5 text-sm text-[var(--pc-charcoal)] leading-relaxed"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[var(--pc-accent)] mt-2 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          )}
        </SurfaceCard>
      ))}
    </div>
  );
};

export const WellnessLegalView: React.FC<WellnessLegalViewProps> = ({
  initialSection = 'wellness',
  onBack,
  onSectionChange,
}) => {
  const [activeSection, setActiveSection] = useState<LegalSectionId>(initialSection);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  const handleSelect = (section: LegalSectionId) => {
    setActiveSection(section);
    onSectionChange?.(section);
  };

  const activeMeta = LEGAL_TABS.find((t) => t.id === activeSection) || LEGAL_TABS[0];

  return (
    <div className="max-w-3xl space-y-6">
      <SectionHeading
        title="Wellness Notice & Legal"
        subtitle="Clear, plain-language guidance on what Udo supports, privacy, terms, and copyright."
        onBack={onBack}
      />

      {/* Brand Identity & Non-Medical Summary Banner */}
      <SurfaceCard className="bg-[var(--pc-mist)]/75 border-[var(--pc-border)] flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-3.5 shrink-0">
          <UdoLogoMark size="md" />
          <div className="sm:hidden">
            <div className="font-display text-lg font-semibold text-[var(--pc-charcoal)] leading-tight">
              {UDO_LEGAL_META.copyrightHolder}
            </div>
            <div className="text-xs text-[var(--pc-muted)]">
              Updated {UDO_LEGAL_META.lastUpdated} · v{UDO_LEGAL_META.version}
            </div>
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="hidden sm:flex items-center justify-between gap-2">
            <span className="font-display text-lg font-semibold text-[var(--pc-charcoal)]">
              {UDO_LEGAL_META.copyrightHolder}
            </span>
            <span className="text-xs text-[var(--pc-muted)] whitespace-nowrap">
              Updated {UDO_LEGAL_META.lastUpdated} · v{UDO_LEGAL_META.version}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[var(--pc-charcoal)]/90 leading-relaxed">
            Udo is a personal wellness and mindfulness companion — <strong>not a medical company</strong>.
            It makes no medical promises and never replaces professional healthcare or emergency support.
          </p>
        </div>
      </SurfaceCard>

      {/* Scrollable Rounded Tab Strip */}
      <div
        role="tablist"
        aria-label="Wellness and legal documents"
        className="grid grid-cols-4 gap-1 p-1 rounded-[20px] bg-[var(--pc-mist)] border border-[var(--pc-border)]"
      >
        {LEGAL_TABS.map((tab) => {
          const active = tab.id === activeSection;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`legal-tab-${tab.id}`}
              onClick={() => handleSelect(tab.id)}
              className={`relative min-h-[44px] px-2 rounded-[15px] text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center text-center whitespace-nowrap ${
                active
                  ? 'text-[var(--pc-action-fg)]'
                  : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="legal-section-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-[15px] bg-[var(--pc-action)] shadow-sm"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10 sm:hidden">{tab.shortLabel}</span>
              <span className="relative z-10 hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Document Header + Body */}
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 px-1">
          <ZenScrollIcon className="w-5 h-5 text-[var(--pc-accent)] mt-0.5 shrink-0" />
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--pc-charcoal)]">
              {activeMeta.title}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--pc-muted)] mt-0.5 leading-relaxed">
              {activeMeta.subtitle}
            </p>
          </div>
        </div>

        <LegalDocumentBody section={activeSection} />
      </div>

      {/* Copyright Sign-Off */}
      <div className="pt-2 pb-4 text-center space-y-1">
        <p className="text-xs font-medium text-[var(--pc-charcoal)]/85">
          {UDO_LEGAL_META.copyrightLine}
        </p>
        <p className="text-[11px] text-[var(--pc-muted)]">
          For general wellness &amp; self-reflection only · Not medical advice or a substitute for clinical care.
        </p>
      </div>
    </div>
  );
};

export const LegalSummaryModal: React.FC<{
  open: boolean;
  onClose: () => void;
  initialSection?: LegalSectionId;
}> = ({ open, onClose, initialSection = 'wellness' }) => {
  const [section, setSection] = useState<LegalSectionId>(initialSection);

  useEffect(() => {
    if (open) setSection(initialSection);
  }, [open, initialSection]);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Wellness Notice & Legal"
    >
      <div className="space-y-4">
        <p className="text-xs text-[var(--pc-muted)] leading-relaxed">
          Udo is a self-guided wellness companion — <strong>not a medical company</strong>. We do not
          diagnose, treat, cure, or guarantee outcomes.
        </p>

        <div
          role="tablist"
          aria-label="Legal notice tabs"
          className="grid grid-cols-4 gap-1 p-1 rounded-[18px] bg-[var(--pc-mist)] border border-[var(--pc-border)]"
        >
          {LEGAL_TABS.map((tab) => {
            const active = tab.id === section;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSection(tab.id)}
                className={`min-h-[40px] px-1.5 rounded-[13px] text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] shadow-xs'
                    : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
                }`}
              >
                {tab.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="space-y-3 max-h-[52vh] overflow-y-auto pr-1">
          <LegalDocumentBody section={section} />
        </div>

        <div className="pt-2 border-t border-[var(--pc-border)] text-center text-[11px] text-[var(--pc-muted)]">
          {UDO_LEGAL_META.copyrightLine}
        </div>
      </div>
    </ModalDialog>
  );
};
