import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ToastMessage } from '../../types/wellness';
import { RippleLayer, usePressRipple } from './MotionPrimitives';
import {
  ZenAlertIcon,
  ZenCheckIcon,
  ZenChevronLeftIcon,
  ZenCloseIcon,
  ZenDawnStarIcon,
  ZenSpinnerIcon,
} from './ZenIcons';

export const PrimaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    loading?: boolean;
    fullWidth?: boolean;
  }
> = ({ children, loading, fullWidth, disabled, className = '', onPointerDown, ...props }) => {
  const { ripples, triggerRipple } = usePressRipple();
  return (
    <button
      type={props.type || 'button'}
      disabled={disabled || loading}
      onPointerDown={(e) => {
        if (!disabled && !loading) triggerRipple(e);
        onPointerDown?.(e);
      }}
      className={`relative overflow-hidden inline-flex items-center justify-center gap-2.5 min-h-[50px] px-6 py-3 rounded-2xl font-semibold text-base tracking-[-0.01em] transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer
        bg-[var(--pc-action)] text-[var(--pc-action-fg)] shadow-md shadow-black/15 dark:shadow-black/40
        hover:bg-[var(--pc-action-hover)] hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 active:scale-[0.98]
        disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:shadow-none
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pc-accent)]
        ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      <RippleLayer ripples={ripples} tone="light" />
      {loading && <ZenSpinnerIcon className="relative z-10 w-5 h-5 shrink-0" />}
      <span className="relative z-10 inline-flex items-center justify-center gap-2.5">{children}</span>
    </button>
  );
};

export const SecondaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { fullWidth?: boolean }
> = ({ children, fullWidth, className = '', onPointerDown, disabled, ...props }) => {
  const { ripples, triggerRipple } = usePressRipple();
  return (
    <button
      type={props.type || 'button'}
      disabled={disabled}
      onPointerDown={(e) => {
        if (!disabled) triggerRipple(e);
        onPointerDown?.(e);
      }}
      className={`relative overflow-hidden inline-flex items-center justify-center gap-2 min-h-[48px] px-4.5 py-2.5 rounded-xl font-semibold text-sm transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer
        bg-[var(--pc-mist)] text-[var(--pc-charcoal)] border-[1.5px] border-[var(--pc-accent)]/35 hover:bg-[var(--pc-hover)] hover:border-[var(--pc-accent)]/60 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]
        disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:translate-y-0
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pc-accent)]
        ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      <RippleLayer ripples={ripples} tone="accent" />
      <span className="relative z-10 inline-flex items-center justify-center gap-2">{children}</span>
    </button>
  );
};

export const CalmButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { fullWidth?: boolean }
> = ({ children, fullWidth, className = '', ...props }) => (
  <button
    type={props.type || 'button'}
    className={`inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2 rounded-xl font-medium text-sm transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer
      border border-[var(--pc-border)] bg-[var(--pc-surface)] text-[var(--pc-muted)]
      hover:text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)] hover:border-[var(--pc-accent)]/45 active:scale-[0.98]
      disabled:opacity-45 disabled:cursor-not-allowed
      focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pc-accent)]
      ${fullWidth ? 'w-full' : ''} ${className}`}
    {...props}
  >
    {children}
  </button>
);

export const IconButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }
> = ({ children, label, className = '', ...props }) => (
  <button
    type={props.type || 'button'}
    aria-label={label}
    title={label}
    className={`inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl transition-colors duration-150 cursor-pointer
      text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]
      disabled:opacity-40 disabled:cursor-not-allowed
      focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pc-accent)]
      ${className}`}
    {...props}
  >
    {children}
  </button>
);

export const SurfaceCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
  elevated?: boolean;
}> = ({ children, className = '', padding = 'md', interactive = false, elevated = false }) => {
  const padMap = { none: '', sm: 'p-4', md: 'p-5 sm:p-6', lg: 'p-6 sm:p-8' };
  return (
    <div
      className={`rounded-[22px] bg-[var(--pc-surface)] border transition-all duration-200 ${
        elevated
          ? 'border-[var(--pc-accent)]/28 shadow-[0_6px_24px_rgba(16,36,26,0.08)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.42)]'
          : 'border-[var(--pc-border)]/75 shadow-[0_2px_12px_rgba(16,36,26,0.045)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.28)]'
      } ${
        interactive
          ? 'hover:-translate-y-0.5 hover:border-[var(--pc-accent)]/45 hover:shadow-[0_8px_24px_rgba(16,36,26,0.09)] active:scale-[0.985]'
          : ''
      } ${padMap[padding]} ${className}`}
    >
      {children}
    </div>
  );
};

export const SanctuaryAura: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none absolute -inset-12 rounded-full blur-3xl sanctuary-drift ${className}`}
    style={{
      background:
        'radial-gradient(circle at 38% 35%, var(--pc-aura-1) 0%, var(--pc-aura-2) 45%, transparent 74%)',
    }}
  />
);

export const SectionHeading: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  onBack?: () => void;
  hideBackOnMobile?: boolean;
}> = ({ title, subtitle, action, onBack, hideBackOnMobile = false }) => (
  <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
    <div className="flex items-start gap-2.5 min-w-0">
      {onBack && (
        <IconButton
          label="Go back"
          onClick={onBack}
          className={`-ml-2 mt-1 shrink-0 ${hideBackOnMobile ? 'hidden lg:inline-flex' : ''}`}
        >
          <ZenChevronLeftIcon className="w-6 h-6" />
        </IconButton>
      )}
      <div className="min-w-0">
        <h2 className="font-display text-3xl sm:text-[34px] font-semibold tracking-tight leading-tight text-[var(--pc-charcoal)]">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1.5 text-sm sm:text-[15px] text-[var(--pc-muted)] max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const InputField: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & {
    label: string;
    error?: string;
    hint?: string;
  }
> = ({ label, error, hint, id, className = '', ...props }) => {
  const inputId = id || `input-${label.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium text-[var(--pc-charcoal)]">
        {label}
      </label>
      <input
        id={inputId}
        className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--pc-surface)] border text-sm text-[var(--pc-charcoal)]
          placeholder:text-[var(--pc-muted)] transition-colors
          focus:outline-none focus:ring-2 focus:ring-[var(--pc-accent)]
          ${error ? 'border-rose-500' : 'border-[var(--pc-border)]'} ${className}`}
        aria-invalid={Boolean(error)}
        {...props}
      />
      {hint && !error && <p className="text-xs text-[var(--pc-muted)]">{hint}</p>}
      {error && (
        <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

export const TextAreaField: React.FC<
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
    label: string;
    error?: string;
  }
> = ({ label, error, id, className = '', ...props }) => {
  const inputId = id || `textarea-${label.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium text-[var(--pc-charcoal)]">
        {label}
      </label>
      <textarea
        id={inputId}
        className={`w-full px-3.5 py-2.5 rounded-xl bg-[var(--pc-surface)] border text-sm text-[var(--pc-charcoal)]
          placeholder:text-[var(--pc-muted)] transition-colors leading-relaxed
          focus:outline-none focus:ring-2 focus:ring-[var(--pc-accent)]
          ${error ? 'border-rose-500' : 'border-[var(--pc-border)]'} ${className}`}
        {...props}
      />
      {error && (
        <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

export const ToggleSwitch: React.FC<{
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}> = ({ label, description, checked, onChange, disabled }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className="w-full min-h-[52px] flex items-center justify-between gap-4 py-2.5 text-left cursor-pointer rounded-xl px-1 -mx-1 hover:bg-[var(--pc-hover)]/45 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pc-accent)] disabled:opacity-45 disabled:cursor-not-allowed"
  >
    <div className="min-w-0">
      <div className="text-sm font-medium text-[var(--pc-charcoal)]">{label}</div>
      {description && <div className="text-xs text-[var(--pc-muted)] mt-0.5">{description}</div>}
    </div>
    <span
      aria-hidden="true"
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full px-1 transition-colors duration-200
        ${checked ? 'bg-[var(--pc-action)]' : 'bg-[var(--pc-mist)]'}`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
        className={`inline-block h-5 w-5 rounded-full shadow-xs ${
          checked ? 'ml-auto bg-[var(--pc-action-fg)]' : 'mr-auto bg-[var(--pc-surface)]'
        }`}
      />
    </span>
  </button>
);

export const SliderControl: React.FC<{
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  valueLabel?: string;
  onChange: (value: number) => void;
}> = ({ label, value, min = 0, max = 1, step = 0.05, valueLabel, onChange }) => {
  const id = `slider-${label.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <label htmlFor={id} className="font-medium text-[var(--pc-charcoal)]">
          {label}
        </label>
        <span className="font-mono-tabular text-xs text-[var(--pc-muted)]">
          {valueLabel ?? `${Math.round(value * 100)}%`}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-[var(--pc-mist)] accent-[var(--pc-action)]"
      />
    </div>
  );
};

export const ModalDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => (
  <AnimatePresence>
    {open && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-[var(--pc-surface)] border border-[var(--pc-border)] p-6 max-h-[90vh] overflow-y-auto shadow-2xl"
        >
          <div className="flex items-center justify-between gap-4 mb-4">
            <h3 className="font-display text-xl font-semibold text-[var(--pc-charcoal)]">{title}</h3>
            <IconButton label={`Close ${title}`} onClick={onClose}>
              <ZenCloseIcon className="w-5 h-5" />
            </IconButton>
          </div>
          {children}
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, description, confirmLabel, onConfirm, onCancel }) => (
  <ModalDialog open={open} onClose={onCancel} title={title}>
    <p className="text-sm text-[var(--pc-muted)] leading-relaxed mb-6">{description}</p>
    <div className="flex items-center justify-end gap-3">
      <CalmButton onClick={onCancel}>Cancel</CalmButton>
      <PrimaryButton onClick={onConfirm}>{confirmLabel}</PrimaryButton>
    </div>
  </ModalDialog>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <SurfaceCard className="text-center py-10">
    <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--pc-mist)] flex items-center justify-center text-[var(--pc-accent)] mb-3">
      <ZenDawnStarIcon className="w-5 h-5" />
    </div>
    <h3 className="font-display text-xl font-semibold text-[var(--pc-charcoal)]">{title}</h3>
    <p className="mt-1.5 text-sm text-[var(--pc-muted)] max-w-md mx-auto leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <div className="mt-5">
        <PrimaryButton onClick={onAction}>{actionLabel}</PrimaryButton>
      </div>
    )}
  </SurfaceCard>
);

export const ErrorBanner: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <div
    role="alert"
    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200"
  >
    <div className="flex items-center gap-2.5">
      <ZenAlertIcon className="w-5 h-5 shrink-0" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <CalmButton onClick={onRetry} className="min-h-[44px] py-1.5 px-3.5 text-xs">
        Try again
      </CalmButton>
    )}
  </div>
);

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div className="space-y-3" aria-busy="true" aria-label="Loading content">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-14 rounded-xl bg-[var(--pc-mist)] animate-pulse" />
    ))}
  </div>
);

export const ToastViewport: React.FC<{ toasts: ToastMessage[] }> = ({ toasts }) => {
  return (
    <div
      className="fixed bottom-[calc(5.65rem+env(safe-area-inset-bottom))] lg:bottom-auto lg:top-5 inset-x-4 lg:inset-x-auto lg:right-5 z-[60] flex flex-col items-center lg:items-end gap-2 pointer-events-none"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto max-w-sm inline-flex items-center gap-2 rounded-full bg-[#14261D]/95 dark:bg-[#1B3328]/95 backdrop-blur-md text-[#F7F5EF] border border-[#D4AF37]/30 px-4 py-2 text-xs sm:text-sm font-medium shadow-[0_8px_28px_rgba(8,20,14,0.28)]"
          >
            <ZenCheckIcon className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <span className="truncate">{t.text}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

export const CharacterSlotCard: React.FC<{
  contextLabel?: string;
  compact?: boolean;
}> = ({ contextLabel = 'Reserved Companion Illustration Slot', compact = false }) => (
  <div
    className={`rounded-2xl border border-dashed border-[var(--pc-accent)]/45 bg-[var(--pc-mist)]/55 flex items-center gap-4 ${
      compact ? 'p-3.5' : 'p-5'
    }`}
  >
    <div
      className={`${
        compact ? 'w-11 h-11' : 'w-14 h-14'
      } rounded-2xl bg-[var(--pc-surface)] border border-[var(--pc-border)] flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="w-7 h-7 text-[var(--pc-accent)]" fill="none">
        <circle cx="20" cy="20" r="13" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
        <path d="M14 23C16 17 24 17 26 23" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="20" cy="14" r="2.2" fill="currentColor" opacity="0.7" />
      </svg>
    </div>
    <div className="min-w-0">
      <div className="text-xs font-medium text-[var(--pc-charcoal)]">{contextLabel}</div>
      <p className="text-xs text-[var(--pc-muted)] mt-0.5 leading-relaxed">
        Space reserved for the Udo open-source companion artwork.
      </p>
    </div>
  </div>
);

export const ResilientImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}> = ({ src, alt, className = '', fallbackTitle }) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[var(--pc-mist)] via-[var(--pc-surface)] to-[var(--pc-sage)] text-[var(--pc-muted)] p-4 text-center ${className}`}
      >
        <ZenDawnStarIcon className="w-6 h-6 mb-2 text-[var(--pc-accent)]" />
        <span className="text-xs font-medium">{fallbackTitle || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
