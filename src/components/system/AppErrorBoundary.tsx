import React from 'react';
import { AppErrorLogEntry, normalizeErrorInput, recordAppError } from '../../utils/errorLogStore';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  scope?: string;
  onGoHome?: () => void;
  resetKey?: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  entry: AppErrorLogEntry | null;
  copied: boolean;
}

export class AppErrorBoundary extends React.Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      entry: null,
      copied: false,
    };
  }

  static getDerivedStateFromError(): Partial<AppErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: AppErrorBoundaryProps): void {
    if (this.state.hasError && this.props.resetKey && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, entry: null, copied: false });
    }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    const normalized = normalizeErrorInput(error, 'A screen encountered an unexpected issue.');
    const entry = recordAppError({
      severity: 'fatal',
      source: 'react',
      message: this.props.scope
        ? `[${this.props.scope}] ${normalized.message}`
        : normalized.message,
      stack: normalized.stack,
      componentStack: errorInfo.componentStack || undefined,
    });
    this.setState({ entry });
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, entry: null, copied: false });
  };

  private handleGoHome = (): void => {
    this.setState({ hasError: false, entry: null, copied: false });
    if (this.props.onGoHome) {
      this.props.onGoHome();
    }
  };

  private handleCopyDiagnostics = async (): Promise<void> => {
    const entry = this.state.entry;
    if (!entry || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(entry, null, 2));
      this.setState({ copied: true });
      window.setTimeout(() => this.setState({ copied: false }), 2200);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const errorId = this.state.entry?.id || 'pending';
    const message = this.state.entry?.message || 'Something unexpected interrupted this screen.';

    return (
      <div
        role="alert"
        data-testid="app-error-boundary"
        className="min-h-[60vh] flex items-center justify-center p-6"
      >
        <div className="w-full max-w-lg rounded-3xl bg-[var(--pc-surface,#F6F4EE)] border border-[var(--pc-border,#D8DDD7)] p-7 sm:p-8 shadow-xl space-y-5 text-[var(--pc-charcoal,#1B2822)]">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#B38B32] dark:text-[#D4AF37]">
              Sanctuary Recovery
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold">
              This screen paused safely
            </h2>
            <p className="text-sm text-[var(--pc-muted,#52635A)] leading-relaxed">
              We caught an unexpected error so the rest of Udo stays intact. Details have been saved
              for the Admin Error Log.
            </p>
          </div>

          <div className="rounded-2xl bg-[#E7ECE6]/70 dark:bg-[#1A3C2D]/80 border border-[var(--pc-border,#D8DDD7)] p-4 space-y-1">
            <div className="text-[11px] font-mono-tabular text-[var(--pc-muted,#52635A)]">
              Error ID: {errorId}
            </div>
            <div className="text-xs font-medium break-words">{message}</div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={this.handleRetry}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B3B2B] text-[#F6F4EE] dark:bg-[#D4AF37] dark:text-[#0B1F17] text-sm font-semibold hover:opacity-95 cursor-pointer"
            >
              Try Again
            </button>
            {this.props.onGoHome && (
              <button
                type="button"
                onClick={this.handleGoHome}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[var(--pc-border,#D8DDD7)] bg-transparent text-sm font-semibold hover:bg-[#E7ECE6]/60 dark:hover:bg-[#1A3C2D] cursor-pointer"
              >
                Return to Home
              </button>
            )}
            <button
              type="button"
              onClick={() => void this.handleCopyDiagnostics()}
              className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-medium text-[var(--pc-muted,#52635A)] hover:text-[var(--pc-charcoal,#1B2822)] cursor-pointer"
            >
              {this.state.copied ? 'Copied Details' : 'Copy Error Details'}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
