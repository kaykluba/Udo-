export type AppErrorSeverity = 'fatal' | 'error' | 'warning';

export type AppErrorSource =
  | 'react'
  | 'runtime'
  | 'promise'
  | 'audio'
  | 'webgl'
  | 'storage'
  | 'network';

export interface AppErrorLogEntry {
  id: string;
  fingerprint: string;
  severity: AppErrorSeverity;
  source: AppErrorSource;
  message: string;
  stack?: string;
  componentStack?: string;
  view?: string;
  tab?: string;
  activeAudioTitle?: string;
  activeAudioLayers?: string[];
  audioContextState?: string;
  viewport?: string;
  userAgent?: string;
  count: number;
  firstSeenAt: string;
  lastSeenAt: string;
  resolved: boolean;
  resolvedAt?: string;
}

export interface ErrorCaptureContext {
  view?: string;
  tab?: string;
  activeAudioTitle?: string;
  activeAudioLayers?: string[];
  audioContextState?: string;
}

export interface ErrorLogSummary {
  total: number;
  unresolved: number;
  fatal: number;
  last24h: number;
  bySource: Record<AppErrorSource, number>;
}

export interface ErrorLogFilterOptions {
  search?: string;
  severity?: AppErrorSeverity | 'all';
  source?: AppErrorSource | 'all';
  status?: 'all' | 'unresolved' | 'resolved';
}

export interface RecordAppErrorInput {
  severity?: AppErrorSeverity;
  source: AppErrorSource;
  message: string;
  stack?: string;
  componentStack?: string;
  view?: string;
  tab?: string;
  activeAudioTitle?: string;
  activeAudioLayers?: string[];
  audioContextState?: string;
  viewport?: string;
  userAgent?: string;
  timestamp?: string;
}

export const ERROR_LOG_STORAGE_KEY = 'udo_error_logs_v1';
export const MAX_CLIENT_ERROR_LOGS = 150;
export const MAX_ERROR_MESSAGE_LENGTH = 500;
export const MAX_ERROR_STACK_LENGTH = 3500;

const ALLOWED_SEVERITIES = new Set<AppErrorSeverity>(['fatal', 'error', 'warning']);
const ALLOWED_SOURCES = new Set<AppErrorSource>([
  'react',
  'runtime',
  'promise',
  'audio',
  'webgl',
  'storage',
  'network',
]);

let memoryLogs: AppErrorLogEntry[] | null = null;
let contextGetter: (() => ErrorCaptureContext) | null = null;
let globalListenersBound = false;
let remoteReporterEnabled = true;
const listeners = new Set<(logs: AppErrorLogEntry[]) => void>();

export function truncateText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxLen - 1))}…`;
}

export function normalizeErrorInput(unknownError: unknown, fallbackMessage = 'Unexpected error'): {
  message: string;
  stack?: string;
} {
  if (unknownError instanceof Error) {
    return {
      message: truncateText(unknownError.message || unknownError.name || fallbackMessage, MAX_ERROR_MESSAGE_LENGTH),
      stack: unknownError.stack ? truncateText(unknownError.stack, MAX_ERROR_STACK_LENGTH) : undefined,
    };
  }
  if (typeof unknownError === 'string') {
    return { message: truncateText(unknownError || fallbackMessage, MAX_ERROR_MESSAGE_LENGTH) };
  }
  if (unknownError && typeof unknownError === 'object') {
    const maybeErr = unknownError as { message?: unknown; stack?: unknown; reason?: unknown };
    if (typeof maybeErr.message === 'string' && maybeErr.message.trim()) {
      return {
        message: truncateText(maybeErr.message, MAX_ERROR_MESSAGE_LENGTH),
        stack: typeof maybeErr.stack === 'string' ? truncateText(maybeErr.stack, MAX_ERROR_STACK_LENGTH) : undefined,
      };
    }
    try {
      return { message: truncateText(JSON.stringify(unknownError), MAX_ERROR_MESSAGE_LENGTH) };
    } catch {
      return { message: fallbackMessage };
    }
  }
  return { message: fallbackMessage };
}

export function buildErrorFingerprint(source: AppErrorSource, message: string, view?: string): string {
  const normalizedMsg = message
    .toLowerCase()
    .replace(/\b\d{4}-\d{2}-\d{2}t\d{2}:\d{2}:\d{2}(\.\d+)?z\b/g, '<ts>')
    .replace(/\b\d+\b/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  return `${source}::${view || 'global'}::${normalizedMsg}`;
}

export function sanitizeErrorLogEntry(raw: Partial<RecordAppErrorInput> & { source?: unknown; severity?: unknown }): RecordAppErrorInput | null {
  const sourceStr = String(raw?.source || '');
  const source: AppErrorSource = ALLOWED_SOURCES.has(sourceStr as AppErrorSource)
    ? (sourceStr as AppErrorSource)
    : 'runtime';

  const severityStr = String(raw?.severity || 'error');
  const severity: AppErrorSeverity = ALLOWED_SEVERITIES.has(severityStr as AppErrorSeverity)
    ? (severityStr as AppErrorSeverity)
    : 'error';

  const message = truncateText(raw?.message, MAX_ERROR_MESSAGE_LENGTH);
  if (!message) return null;

  const layers = Array.isArray(raw?.activeAudioLayers)
    ? raw.activeAudioLayers
        .filter((l): l is string => typeof l === 'string' && l.trim().length > 0)
        .slice(0, 16)
        .map((l) => truncateText(l, 48))
    : undefined;

  return {
    severity,
    source,
    message,
    stack: raw?.stack ? truncateText(raw.stack, MAX_ERROR_STACK_LENGTH) : undefined,
    componentStack: raw?.componentStack
      ? truncateText(raw.componentStack, MAX_ERROR_STACK_LENGTH)
      : undefined,
    view: raw?.view ? truncateText(raw.view, 64) : undefined,
    tab: raw?.tab ? truncateText(raw.tab, 32) : undefined,
    activeAudioTitle: raw?.activeAudioTitle ? truncateText(raw.activeAudioTitle, 120) : undefined,
    activeAudioLayers: layers,
    audioContextState: raw?.audioContextState ? truncateText(raw.audioContextState, 32) : undefined,
    viewport: raw?.viewport ? truncateText(raw.viewport, 40) : undefined,
    userAgent: raw?.userAgent ? truncateText(raw.userAgent, 220) : undefined,
    timestamp:
      typeof raw?.timestamp === 'string' && !Number.isNaN(Date.parse(raw.timestamp))
        ? new Date(raw.timestamp).toISOString()
        : new Date().toISOString(),
  };
}

/**
 * Pure ring-buffer upsert helper (easy to unit test without DOM/localStorage).
 */
export function appendErrorEntry(
  existing: AppErrorLogEntry[],
  input: RecordAppErrorInput,
  maxEntries = MAX_CLIENT_ERROR_LOGS
): { logs: AppErrorLogEntry[]; entry: AppErrorLogEntry } {
  const clean = sanitizeErrorLogEntry(input);
  if (!clean) {
    throw new Error('Cannot append empty error log entry.');
  }
  const nowIso = clean.timestamp || new Date().toISOString();
  const fingerprint = buildErrorFingerprint(clean.source, clean.message, clean.view);
  const existingIdx = existing.findIndex((item) => item.fingerprint === fingerprint && !item.resolved);

  if (existingIdx >= 0) {
    const prev = existing[existingIdx];
    const updated: AppErrorLogEntry = {
      ...prev,
      severity:
        prev.severity === 'fatal' || clean.severity === 'fatal'
          ? 'fatal'
          : prev.severity === 'error' || clean.severity === 'error'
          ? 'error'
          : 'warning',
      stack: clean.stack || prev.stack,
      componentStack: clean.componentStack || prev.componentStack,
      activeAudioTitle: clean.activeAudioTitle ?? prev.activeAudioTitle,
      activeAudioLayers: clean.activeAudioLayers ?? prev.activeAudioLayers,
      audioContextState: clean.audioContextState ?? prev.audioContextState,
      viewport: clean.viewport ?? prev.viewport,
      userAgent: clean.userAgent ?? prev.userAgent,
      count: prev.count + 1,
      lastSeenAt: nowIso,
    };
    const next = [updated, ...existing.filter((_, idx) => idx !== existingIdx)].slice(0, maxEntries);
    return { logs: next, entry: updated };
  }

  const rand = Math.random().toString(36).slice(2, 7);
  const created: AppErrorLogEntry = {
    id: `err-${Date.now().toString(36)}-${rand}`,
    fingerprint,
    severity: clean.severity || 'error',
    source: clean.source,
    message: clean.message,
    stack: clean.stack,
    componentStack: clean.componentStack,
    view: clean.view,
    tab: clean.tab,
    activeAudioTitle: clean.activeAudioTitle,
    activeAudioLayers: clean.activeAudioLayers,
    audioContextState: clean.audioContextState,
    viewport: clean.viewport,
    userAgent: clean.userAgent,
    count: 1,
    firstSeenAt: nowIso,
    lastSeenAt: nowIso,
    resolved: false,
  };

  return { logs: [created, ...existing].slice(0, maxEntries), entry: created };
}

export function mergeErrorLogs(
  local: AppErrorLogEntry[],
  remote: AppErrorLogEntry[],
  maxEntries = MAX_CLIENT_ERROR_LOGS
): AppErrorLogEntry[] {
  const byKey = new Map<string, AppErrorLogEntry>();
  for (const item of [...local, ...remote]) {
    if (!item || typeof item !== 'object' || !item.id || !item.message) continue;
    const key = item.fingerprint || item.id;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, item);
      continue;
    }
    const latest =
      Date.parse(item.lastSeenAt || '') >= Date.parse(existing.lastSeenAt || '') ? item : existing;
    const earliest =
      Date.parse(item.firstSeenAt || '') <= Date.parse(existing.firstSeenAt || '') ? item : existing;
    byKey.set(key, {
      ...latest,
      count: Math.max(existing.count || 1, item.count || 1),
      firstSeenAt: earliest.firstSeenAt || latest.firstSeenAt,
      resolved: existing.resolved && item.resolved ? true : latest.resolved,
    });
  }
  return Array.from(byKey.values())
    .sort((a, b) => Date.parse(b.lastSeenAt || '') - Date.parse(a.lastSeenAt || ''))
    .slice(0, maxEntries);
}

export function filterErrorLogs(
  logs: AppErrorLogEntry[],
  options: ErrorLogFilterOptions
): AppErrorLogEntry[] {
  const q = (options.search || '').trim().toLowerCase();
  const severity = options.severity || 'all';
  const source = options.source || 'all';
  const status = options.status || 'all';

  return logs.filter((entry) => {
    if (severity !== 'all' && entry.severity !== severity) return false;
    if (source !== 'all' && entry.source !== source) return false;
    if (status === 'unresolved' && entry.resolved) return false;
    if (status === 'resolved' && !entry.resolved) return false;
    if (!q) return true;
    const haystack = [
      entry.id,
      entry.message,
      entry.source,
      entry.severity,
      entry.view || '',
      entry.tab || '',
      entry.activeAudioTitle || '',
      entry.stack || '',
      entry.componentStack || '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function summarizeErrorLogs(
  logs: AppErrorLogEntry[],
  nowMs = Date.now()
): ErrorLogSummary {
  const bySource: Record<AppErrorSource, number> = {
    react: 0,
    runtime: 0,
    promise: 0,
    audio: 0,
    webgl: 0,
    storage: 0,
    network: 0,
  };
  let unresolved = 0;
  let fatal = 0;
  let last24h = 0;
  const cutoff = nowMs - 24 * 60 * 60 * 1000;

  for (const entry of logs) {
    if (!entry.resolved) unresolved += 1;
    if (entry.severity === 'fatal' && !entry.resolved) fatal += 1;
    const seenMs = Date.parse(entry.lastSeenAt || entry.firstSeenAt || '');
    if (Number.isFinite(seenMs) && seenMs >= cutoff) last24h += 1;
    if (entry.source in bySource) {
      bySource[entry.source] += 1;
    }
  }

  return {
    total: logs.length,
    unresolved,
    fatal,
    last24h,
    bySource,
  };
}

export function exportErrorLogsJson(logs: AppErrorLogEntry[]): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'Udo Sanctuary',
      count: logs.length,
      logs,
    },
    null,
    2
  );
}

function readFromStorage(): AppErrorLogEntry[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(ERROR_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is AppErrorLogEntry => Boolean(item && typeof item === 'object' && 'id' in item && 'message' in item))
      .slice(0, MAX_CLIENT_ERROR_LOGS);
  } catch {
    return [];
  }
}

function writeToStorage(logs: AppErrorLogEntry[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ERROR_LOG_STORAGE_KEY, JSON.stringify(logs.slice(0, MAX_CLIENT_ERROR_LOGS)));
  } catch {
    // Storage quota full — try trimming aggressively to keep newest fatal/errors
    try {
      window.localStorage.setItem(ERROR_LOG_STORAGE_KEY, JSON.stringify(logs.slice(0, 30)));
    } catch {
      // Never allow error logging itself to throw
    }
  }
}

function emit(): void {
  const snapshot = getErrorLogs();
  for (const listener of listeners) {
    try {
      listener(snapshot);
    } catch {
      // Isolate listener errors
    }
  }
}

function sendToServerAsync(entry: AppErrorLogEntry): void {
  if (!remoteReporterEnabled || typeof window === 'undefined' || typeof fetch !== 'function') {
    return;
  }
  try {
    void fetch('/api/error-logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
      keepalive: true,
    }).catch(() => {
      // Never log fetch failure from inside error reporter (prevents infinite loop)
    });
  } catch {
    // Silent guard
  }
}

export function setErrorCaptureContextGetter(getter: () => ErrorCaptureContext): void {
  contextGetter = getter;
}

export function setRemoteErrorReporting(enabled: boolean): void {
  remoteReporterEnabled = enabled;
}

export function getErrorLogs(): AppErrorLogEntry[] {
  if (memoryLogs === null) {
    memoryLogs = readFromStorage();
  }
  return memoryLogs;
}

export function subscribeErrorLogs(listener: (logs: AppErrorLogEntry[]) => void): () => void {
  listeners.add(listener);
  listener(getErrorLogs());
  return () => {
    listeners.delete(listener);
  };
}

export function recordAppError(input: RecordAppErrorInput): AppErrorLogEntry | null {
  try {
    const liveCtx = contextGetter ? contextGetter() : {};
    const viewport =
      typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight}` : undefined;
    const userAgent =
      typeof navigator !== 'undefined' && navigator.userAgent ? navigator.userAgent : undefined;

    const merged: RecordAppErrorInput = {
      ...input,
      view: input.view ?? liveCtx.view,
      tab: input.tab ?? liveCtx.tab,
      activeAudioTitle: input.activeAudioTitle ?? liveCtx.activeAudioTitle,
      activeAudioLayers: input.activeAudioLayers ?? liveCtx.activeAudioLayers,
      audioContextState: input.audioContextState ?? liveCtx.audioContextState,
      viewport: input.viewport ?? viewport,
      userAgent: input.userAgent ?? userAgent,
    };

    const current = getErrorLogs();
    const { logs, entry } = appendErrorEntry(current, merged);
    memoryLogs = logs;
    writeToStorage(logs);
    emit();
    sendToServerAsync(entry);
    return entry;
  } catch {
    return null;
  }
}

export function markErrorResolved(id: string, resolved: boolean): AppErrorLogEntry[] {
  const current = getErrorLogs();
  const next = current.map((item) =>
    item.id === id
      ? {
          ...item,
          resolved,
          resolvedAt: resolved ? new Date().toISOString() : undefined,
        }
      : item
  );
  memoryLogs = next;
  writeToStorage(next);
  emit();
  return next;
}

export function clearResolvedErrorLogs(): AppErrorLogEntry[] {
  const next = getErrorLogs().filter((item) => !item.resolved);
  memoryLogs = next;
  writeToStorage(next);
  emit();
  return next;
}

export function clearAllErrorLogs(): AppErrorLogEntry[] {
  memoryLogs = [];
  writeToStorage([]);
  emit();
  return [];
}

export function replaceErrorLogs(logs: AppErrorLogEntry[]): void {
  memoryLogs = logs.slice(0, MAX_CLIENT_ERROR_LOGS);
  writeToStorage(memoryLogs);
  emit();
}

export function installGlobalErrorCapture(): void {
  if (globalListenersBound || typeof window === 'undefined') return;
  globalListenersBound = true;

  window.addEventListener('error', (event: ErrorEvent) => {
    // Ignore benign cross-origin script noise and Vite WebSocket HMR messages
    const msg = String(event.message || event.error?.message || '');
    if (!msg || /ResizeObserver loop|Script error\./i.test(msg)) return;
    const normalized = normalizeErrorInput(event.error || msg, msg);
    recordAppError({
      severity: 'error',
      source: 'runtime',
      message: normalized.message,
      stack: normalized.stack || (event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : undefined),
    });
  });

  window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
    const normalized = normalizeErrorInput(event.reason, 'Unhandled promise rejection');
    if (/AbortError|ResizeObserver loop|WebSocket/i.test(normalized.message)) return;
    recordAppError({
      severity: 'error',
      source: 'promise',
      message: normalized.message,
      stack: normalized.stack,
    });
  });
}
