import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appendErrorEntry,
  buildErrorFingerprint,
  exportErrorLogsJson,
  filterErrorLogs,
  mergeErrorLogs,
  normalizeErrorInput,
  sanitizeErrorLogEntry,
  summarizeErrorLogs,
} from './errorLogStore.ts';

test('appendErrorEntry creates structured entries and deduplicates repeating unresolved errors', () => {
  const first = appendErrorEntry([], {
    severity: 'error',
    source: 'audio',
    message: 'Failed to create AudioContext at 1234',
    view: 'sound-player',
    activeAudioTitle: 'Rain Soundscape',
    timestamp: '2026-12-25T10:00:00.000Z',
  });
  assert.equal(first.logs.length, 1);
  assert.equal(first.entry.count, 1);
  assert.equal(first.entry.source, 'audio');
  assert.equal(first.entry.view, 'sound-player');

  const second = appendErrorEntry(first.logs, {
    severity: 'fatal',
    source: 'audio',
    message: 'Failed to create AudioContext at 9876',
    view: 'sound-player',
    timestamp: '2026-12-25T10:01:00.000Z',
  });
  assert.equal(second.logs.length, 1, 'repeating numeric variants should dedupe cleanly');
  assert.equal(second.entry.count, 2);
  assert.equal(second.entry.severity, 'fatal', 'severity should escalate to fatal');
  assert.equal(second.entry.firstSeenAt, '2026-12-25T10:00:00.000Z');
  assert.equal(second.entry.lastSeenAt, '2026-12-25T10:01:00.000Z');
});

test('appendErrorEntry creates a fresh record if the prior matching error was resolved and enforces ring cap', () => {
  let logs = appendErrorEntry([], {
    source: 'react',
    message: 'Icon missing',
    view: 'sound-player',
  }).logs;
  logs = [{ ...logs[0], resolved: true, resolvedAt: '2026-12-25T10:05:00.000Z' }];
  const after = appendErrorEntry(logs, {
    source: 'react',
    message: 'Icon missing',
    view: 'sound-player',
  });
  assert.equal(after.logs.length, 2);
  assert.equal(after.logs[0].resolved, false);

  let capped = after.logs;
  const distinctMessages = [
    'Alpha shader compile',
    'Beta audio buffer',
    'Gamma storage quota',
    'Delta hydration mismatch',
    'Epsilon network timeout',
    'Zeta icon lookup',
    'Eta worker termination',
    'Theta decoder fault',
  ];
  for (const message of distinctMessages) {
    capped = appendErrorEntry(capped, { source: 'runtime', message }, 5).logs;
  }
  assert.equal(capped.length, 5);
  assert.equal(capped[0].message, 'Theta decoder fault');
});

test('sanitizeErrorLogEntry and normalizeErrorInput safely clamp untrusted fields', () => {
  const normalized = normalizeErrorInput(new Error('Boom'));
  assert.equal(normalized.message, 'Boom');
  assert.ok(normalized.stack && normalized.stack.includes('Boom'));

  const sanitized = sanitizeErrorLogEntry({
    source: 'unknown-source' as never,
    severity: 'weird' as never,
    message: 'x'.repeat(900),
    activeAudioLayers: ['rain', '', 42 as never, 'thunder'],
  });
  assert.ok(sanitized);
  assert.equal(sanitized.source, 'runtime');
  assert.equal(sanitized.severity, 'error');
  assert.equal(sanitized.message.length, 500);
  assert.deepEqual(sanitized.activeAudioLayers, ['rain', 'thunder']);
});

test('filterErrorLogs, summarizeErrorLogs, mergeErrorLogs, and exportErrorLogsJson work accurately', () => {
  const baseNow = Date.parse('2026-12-25T12:00:00.000Z');
  const e1 = appendErrorEntry([], {
    source: 'audio',
    severity: 'error',
    message: 'Audio suspended',
    view: 'sleep-player',
    timestamp: '2026-12-25T11:30:00.000Z',
  }).entry;
  const e2 = appendErrorEntry([], {
    source: 'webgl',
    severity: 'fatal',
    message: 'WebGL context lost',
    view: 'sound-player',
    timestamp: '2026-12-23T08:00:00.000Z',
  }).entry;
  const e3 = {
    ...appendErrorEntry([], {
      source: 'storage',
      severity: 'warning',
      message: 'Quota exceeded',
      timestamp: '2026-12-25T10:00:00.000Z',
    }).entry,
    resolved: true,
  };

  const merged = mergeErrorLogs([e1, e3], [e2, { ...e1, count: 4 }]);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].message, 'Audio suspended');
  assert.equal(merged[0].count, 4);

  const summary = summarizeErrorLogs(merged, baseNow);
  assert.equal(summary.total, 3);
  assert.equal(summary.unresolved, 2);
  assert.equal(summary.fatal, 1);
  assert.equal(summary.last24h, 2);
  assert.equal(summary.bySource.audio, 1);
  assert.equal(summary.bySource.webgl, 1);
  assert.equal(summary.bySource.storage, 1);

  assert.equal(filterErrorLogs(merged, { source: 'webgl' }).length, 1);
  assert.equal(filterErrorLogs(merged, { status: 'unresolved' }).length, 2);
  assert.equal(filterErrorLogs(merged, { search: 'suspended' }).length, 1);

  const exported = JSON.parse(exportErrorLogsJson(merged)) as { count: number; logs: unknown[] };
  assert.equal(exported.count, 3);
  assert.equal(exported.logs.length, 3);

  assert.equal(
    buildErrorFingerprint('audio', 'Failed at 12: 2026-12-25T10:00:00Z', 'sound-player'),
    buildErrorFingerprint('audio', 'Failed at 99: 2026-12-25T11:22:33Z', 'sound-player')
  );
});
