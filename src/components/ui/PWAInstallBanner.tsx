import React, { useEffect, useState } from 'react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { ZenCloseIcon, ZenDownloadIcon, ZenShareIcon, ZenShieldIcon } from './ZenIcons';

/**
 * User-initiated PWA install control mounted inside Profile without arrival nagging.
 * Automatically hides when already running in standalone installed mode.
 */
export const PWAInstallButton: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { hasNativePrompt, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showInstructions, setShowInstructions] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (hasNativePrompt) {
      await promptInstall();
      return;
    }
    setShowInstructions(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-2xl bg-[var(--pc-action)] text-[var(--pc-action-fg)] hover:bg-[var(--pc-action-hover)] text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer ${className}`}
      >
        <ZenDownloadIcon className="w-4 h-4" />
        <span>Install Udo Mobile App</span>
      </button>

      {showInstructions && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install Udo on your phone"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowInstructions(false);
          }}
        >
          <div className="w-full max-w-sm rounded-3xl bg-[var(--pc-surface)] text-[var(--pc-charcoal)] border border-[var(--pc-border)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-2xl font-semibold">Add Udo to Home Screen</h3>
              <button
                type="button"
                aria-label="Close install instructions"
                onClick={() => setShowInstructions(false)}
                className="min-h-[44px] min-w-[44px] rounded-full bg-[var(--pc-mist)] flex items-center justify-center cursor-pointer"
              >
                <ZenCloseIcon className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-[var(--pc-charcoal)]">
                <li className="flex items-start gap-2.5">
                  <ZenShareIcon className="w-5 h-5 text-[var(--pc-action)] shrink-0 mt-0.5" />
                  <span>
                    Tap the <strong>Share</strong> button at the bottom of Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ZenDownloadIcon className="w-5 h-5 text-[var(--pc-action)] shrink-0 mt-0.5" />
                  <span>
                    Scroll down and choose <strong>Add to Home Screen</strong>, then tap{' '}
                    <strong>Add</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <p className="text-sm text-[var(--pc-muted)] leading-relaxed">
                Open your browser menu and select <strong>Install app</strong> or{' '}
                <strong>Add to Home screen</strong> to launch Udo full-screen offline on your phone.
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
};

/**
 * Quiet static offline indicator shown only when offline (no pulsing dots).
 */
export const OfflineIndicator: React.FC<{ forcedOffline?: boolean }> = ({ forcedOffline = false }) => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline && !forcedOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="px-4 py-2 bg-[var(--pc-mist)] border-b border-[var(--pc-border)] text-xs font-medium text-[var(--pc-charcoal)] flex items-center justify-center gap-2"
    >
      <ZenShieldIcon className="w-4 h-4 text-[var(--pc-action)]" />
      <span>Offline Sanctuary Active · Saved practices and audio are available locally.</span>
    </div>
  );
};
