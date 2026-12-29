import React, { useMemo, useState } from 'react';
import {
  AppErrorLogEntry,
  AppErrorSeverity,
  AppErrorSource,
  exportErrorLogsJson,
  filterErrorLogs,
  summarizeErrorLogs,
} from '../../utils/errorLogStore';
import {
  CalmButton,
  InputField,
  PrimaryButton,
  SecondaryButton,
  SurfaceCard,
} from '../ui/Primitives';
import {
  ZenCheckIcon,
  ZenShieldAlertIcon,
  ZenTrashIcon,
} from '../ui/ZenIcons';

interface AdminErrorLogsPanelProps {
  logs: AppErrorLogEntry[];
  onToggleResolved: (id: string, resolved: boolean) => void;
  onClearResolved: () => void;
  onClearAll: () => void;
  onRefresh: () => void;
  onNotify: (msg: string, tone?: 'calm' | 'success' | 'warning') => void;
}

const SEVERITY_BADGE: Record<AppErrorSeverity, string> = {
  fatal: 'bg-rose-700 text-white dark:bg-rose-500/90 dark:text-white',
  error: 'bg-amber-600/18 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200 border border-amber-600/30',
  warning: 'bg-[#E7ECE6] text-[#3B4A42] dark:bg-white/10 dark:text-[#C7D3CC] border border-[var(--pc-border)]',
};

const SOURCE_OPTIONS: (AppErrorSource | 'all')[] = [
  'all',
  'react',
  'audio',
  'webgl',
  'runtime',
  'promise',
  'storage',
  'network',
];

export const AdminErrorLogsPanel: React.FC<AdminErrorLogsPanelProps> = ({
  logs,
  onToggleResolved,
  onClearResolved,
  onClearAll,
  onRefresh,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<AppErrorSeverity | 'all'>('all');
  const [sourceFilter, setSourceFilter] = useState<AppErrorSource | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unresolved' | 'resolved'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const summary = useMemo(() => summarizeErrorLogs(logs), [logs]);
  const filtered = useMemo(
    () =>
      filterErrorLogs(logs, {
        search,
        severity: severityFilter,
        source: sourceFilter,
        status: statusFilter,
      }),
    [logs, search, severityFilter, sourceFilter, statusFilter]
  );

  const handleCopyJson = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      onNotify('Clipboard access is unavailable in this browser.', 'warning');
      return;
    }
    try {
      await navigator.clipboard.writeText(exportErrorLogsJson(filtered));
      onNotify(`Copied ${filtered.length} error log entries as JSON.`, 'success');
    } catch {
      onNotify('Could not copy logs to clipboard.', 'warning');
    }
  };

  const handleExportJson = () => {
    try {
      const payload = exportErrorLogsJson(filtered);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `udo-error-logs-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify(`Exported ${filtered.length} error logs.`, 'success');
    } catch {
      onNotify('Unable to export error log file.', 'warning');
    }
  };

  return (
    <div className="space-y-5" data-testid="admin-error-logs-panel">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SurfaceCard>
          <div className="text-xs text-[var(--pc-muted)]">Total Recorded</div>
          <div className="font-mono-tabular text-3xl font-semibold text-[var(--pc-charcoal)] mt-1">
            {summary.total}
          </div>
        </SurfaceCard>
        <SurfaceCard>
          <div className="text-xs text-[var(--pc-muted)]">Unresolved</div>
          <div className="font-mono-tabular text-3xl font-semibold text-amber-700 dark:text-[#D4AF37] mt-1">
            {summary.unresolved}
          </div>
        </SurfaceCard>
        <SurfaceCard>
          <div className="text-xs text-[var(--pc-muted)]">Fatal / Crashes</div>
          <div className="font-mono-tabular text-3xl font-semibold text-rose-700 dark:text-rose-400 mt-1">
            {summary.fatal}
          </div>
        </SurfaceCard>
        <SurfaceCard>
          <div className="text-xs text-[var(--pc-muted)]">Last 24 Hours</div>
          <div className="font-mono-tabular text-3xl font-semibold text-[var(--pc-charcoal)] mt-1">
            {summary.last24h}
          </div>
        </SurfaceCard>
      </div>

      {/* Filters & Export Controls */}
      <SurfaceCard className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <InputField
              label="Search error logs"
              placeholder="Search message, view, stack trace, or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="err-severity-filter" className="block text-xs font-medium text-[var(--pc-charcoal)] mb-1.5">
              Severity
            </label>
            <select
              id="err-severity-filter"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as AppErrorSeverity | 'all')}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-xs text-[var(--pc-charcoal)]"
            >
              <option value="all">All Severities</option>
              <option value="fatal">Fatal</option>
              <option value="error">Error</option>
              <option value="warning">Warning</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label htmlFor="err-source-filter" className="block text-xs font-medium text-[var(--pc-charcoal)] mb-1.5">
              Source
            </label>
            <select
              id="err-source-filter"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as AppErrorSource | 'all')}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-xs text-[var(--pc-charcoal)]"
            >
              {SOURCE_OPTIONS.map((src) => (
                <option key={src} value={src}>
                  {src === 'all' ? 'All Sources' : src.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="err-status-filter" className="block text-xs font-medium text-[var(--pc-charcoal)] mb-1.5">
              Status
            </label>
            <select
              id="err-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'unresolved' | 'resolved')}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-xs text-[var(--pc-charcoal)]"
            >
              <option value="all">All</option>
              <option value="unresolved">Unresolved</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--pc-border)]">
          <div className="text-xs text-[var(--pc-muted)]">
            Showing <span className="font-mono-tabular font-semibold text-[var(--pc-charcoal)]">{filtered.length}</span> of{' '}
            <span className="font-mono-tabular">{logs.length}</span> captured entries (on-device + server synced)
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CalmButton onClick={onRefresh} className="text-xs px-3.5">
              Refresh
            </CalmButton>
            <SecondaryButton onClick={() => void handleCopyJson()} className="text-xs px-3.5">
              Copy JSON
            </SecondaryButton>
            <SecondaryButton onClick={handleExportJson} className="text-xs px-3.5">
              Export JSON
            </SecondaryButton>
            {logs.some((l) => l.resolved) && (
              <CalmButton onClick={onClearResolved} className="text-xs px-3.5">
                Clear Resolved
              </CalmButton>
            )}
            {logs.length > 0 && !confirmClearAll && (
              <CalmButton
                onClick={() => setConfirmClearAll(true)}
                className="text-xs px-3.5 text-rose-700 dark:text-rose-300"
              >
                <ZenTrashIcon className="w-4 h-4" />
                Clear All
              </CalmButton>
            )}
            {confirmClearAll && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1">
                <span className="text-xs font-medium text-rose-800 dark:text-rose-200">
                  Clear all logs?
                </span>
                <PrimaryButton
                  onClick={() => {
                    setConfirmClearAll(false);
                    onClearAll();
                  }}
                  className="min-h-[36px] py-1 px-3 text-xs bg-rose-700 hover:bg-rose-800 text-white"
                >
                  Confirm
                </PrimaryButton>
                <CalmButton
                  onClick={() => setConfirmClearAll(false)}
                  className="min-h-[36px] py-1 px-2.5 text-xs"
                >
                  Cancel
                </CalmButton>
              </div>
            )}
          </div>
        </div>
      </SurfaceCard>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <SurfaceCard className="py-10 text-center space-y-2">
          <div className="w-11 h-11 mx-auto rounded-full bg-[#E7ECE6] dark:bg-[#1A3C2D] flex items-center justify-center text-[#1B3B2B] dark:text-[#D4AF37]">
            {logs.length === 0 ? (
              <ZenCheckIcon className="w-5 h-5" />
            ) : (
              <ZenShieldAlertIcon className="w-5 h-5" />
            )}
          </div>
          <h3 className="font-display text-xl font-medium text-[var(--pc-charcoal)]">
            {logs.length === 0 ? 'No errors recorded' : 'No matching error entries'}
          </h3>
          <p className="text-xs text-[var(--pc-muted)] max-w-md mx-auto">
            {logs.length === 0
              ? 'All React views, audio synthesis layers, WebGL stages, and storage checks are running cleanly.'
              : 'Adjust your search term or filters to view other recorded events.'}
          </p>
        </SurfaceCard>
      ) : (
        <div className="space-y-3">
          {filtered.map((entry) => {
            const expanded = expandedId === entry.id;
            return (
              <SurfaceCard
                key={entry.id}
                padding="sm"
                className={`space-y-3 transition-colors ${
                  entry.resolved
                    ? 'opacity-75'
                    : entry.severity === 'fatal'
                    ? 'border-rose-600/45 dark:border-rose-400/40'
                    : ''
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : entry.id)}
                    aria-expanded={expanded}
                    className="w-full sm:flex-1 min-w-0 text-left space-y-1.5 cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded-md font-semibold uppercase tracking-wide ${SEVERITY_BADGE[entry.severity]}`}
                      >
                        {entry.severity}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#E7ECE6] dark:bg-white/10 text-[var(--pc-charcoal)] font-mono-tabular uppercase">
                        {entry.source}
                      </span>
                      {entry.view && (
                        <span className="text-[var(--pc-muted)] font-mono-tabular">
                          view: {entry.view}
                        </span>
                      )}
                      {entry.count > 1 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#1B3B2B] text-[#F6F4EE] dark:bg-[#D4AF37] dark:text-[#0B1F17] font-mono-tabular font-semibold">
                          ×{entry.count}
                        </span>
                      )}
                      {entry.resolved && (
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          Resolved
                        </span>
                      )}
                    </div>

                    <div className="text-sm font-medium text-[var(--pc-charcoal)] break-words">
                      {entry.message}
                    </div>

                    <div className="text-[11px] text-[var(--pc-muted)] font-mono-tabular">
                      ID: {entry.id} · Last seen: {new Date(entry.lastSeenAt).toLocaleString()}
                      {entry.activeAudioTitle ? ` · Audio: ${entry.activeAudioTitle}` : ''}
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <CalmButton
                      className="min-h-[40px] py-1.5 px-3 text-xs"
                      onClick={() => setExpandedId(expanded ? null : entry.id)}
                    >
                      {expanded ? 'Hide Details' : 'Inspect'}
                    </CalmButton>
                    <SecondaryButton
                      className="min-h-[40px] py-1.5 px-3 text-xs"
                      onClick={() => onToggleResolved(entry.id, !entry.resolved)}
                    >
                      {entry.resolved ? 'Reopen' : 'Resolve'}
                    </SecondaryButton>
                  </div>
                </div>

                {expanded && (
                  <div className="pt-3 border-t border-[var(--pc-border)] space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-[var(--pc-muted)]">
                      <div>
                        <span className="font-semibold text-[var(--pc-charcoal)]">First seen:</span>{' '}
                        <span className="font-mono-tabular">
                          {new Date(entry.firstSeenAt).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold text-[var(--pc-charcoal)]">Tab / View:</span>{' '}
                        <span className="font-mono-tabular">
                          {entry.tab || '—'} / {entry.view || '—'}
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold text-[var(--pc-charcoal)]">Viewport:</span>{' '}
                        <span className="font-mono-tabular">{entry.viewport || '—'}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-[var(--pc-charcoal)]">Audio Context:</span>{' '}
                        <span className="font-mono-tabular">{entry.audioContextState || '—'}</span>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="font-semibold text-[var(--pc-charcoal)]">Active Layers:</span>{' '}
                        <span className="font-mono-tabular">
                          {entry.activeAudioLayers && entry.activeAudioLayers.length > 0
                            ? entry.activeAudioLayers.join(', ')
                            : 'None'}
                        </span>
                      </div>
                    </div>

                    {entry.stack && (
                      <div className="space-y-1">
                        <div className="font-semibold text-[var(--pc-charcoal)]">Stack Trace</div>
                        <pre className="p-3 rounded-xl bg-[#0B1F17] text-[#E7ECE6] font-mono text-[11px] overflow-x-auto whitespace-pre-wrap break-words max-h-56">
                          {entry.stack}
                        </pre>
                      </div>
                    )}

                    {entry.componentStack && (
                      <div className="space-y-1">
                        <div className="font-semibold text-[var(--pc-charcoal)]">
                          React Component Stack
                        </div>
                        <pre className="p-3 rounded-xl bg-[#0B1F17] text-[#E7ECE6] font-mono text-[11px] overflow-x-auto whitespace-pre-wrap break-words max-h-44">
                          {entry.componentStack}
                        </pre>
                      </div>
                    )}

                    {entry.userAgent && (
                      <div className="text-[11px] text-[var(--pc-muted)] break-all">
                        <span className="font-semibold text-[var(--pc-charcoal)]">Device:</span>{' '}
                        {entry.userAgent}
                      </div>
                    )}
                  </div>
                )}
              </SurfaceCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
