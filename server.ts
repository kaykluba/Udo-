import fs from 'fs';
import express from 'express';
import { createServer } from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  INITIAL_ADMIN_CONTENT,
  INITIAL_ADMIN_USERS,
  INITIAL_AUDIT_LOGS,
} from './src/data/seedCatalog.ts';
import {
  AdminContentItem,
  AdminManagedUser,
  AuditLogEntry,
  ChallengeSuggestion,
  UserRole,
} from './src/types/wellness.ts';
import { validateChallengeSuggestion } from './src/utils/challengeEngine.ts';
import {
  AppErrorLogEntry,
  appendErrorEntry,
  sanitizeErrorLogEntry,
} from './src/utils/errorLogStore.ts';
import {
  getPublicVapidKey,
  getPushStats,
  initPushService,
  removePushSubscription,
  sendTestPush,
  updatePushActivityState,
  upsertPushSubscription,
} from './src/utils/pushServer.ts';

const PORT = Number(process.env.PORT) || 3000;
const MAX_SERVER_ERROR_LOGS = 200;
const MAX_AUDIT_LOGS = 500;
const MAX_SYNCED_KEYS = 5000;

let adminContent: AdminContentItem[] = structuredClone(INITIAL_ADMIN_CONTENT);
let adminUsers: AdminManagedUser[] = structuredClone(INITIAL_ADMIN_USERS);
let auditLogs: AuditLogEntry[] = structuredClone(INITIAL_AUDIT_LOGS);
let errorLogs: AppErrorLogEntry[] = [];
const syncedKeys = new Set<string>();

const SUGGESTIONS_FILE = path.resolve(process.cwd(), '.data', 'challenge-suggestions.json');
const MAX_SUGGESTIONS = 500;
const ALLOWED_SUGGESTION_STATUSES: ChallengeSuggestion['status'][] = [
  'Pending',
  'Reviewed',
  'Planned',
  'Dismissed',
];

function loadChallengeSuggestions(): ChallengeSuggestion[] {
  try {
    if (fs.existsSync(SUGGESTIONS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SUGGESTIONS_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed.slice(0, MAX_SUGGESTIONS);
    }
  } catch {
    // Ignore unreadable file
  }
  return [];
}

function saveChallengeSuggestions(): void {
  try {
    const dir = path.dirname(SUGGESTIONS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(SUGGESTIONS_FILE, JSON.stringify(challengeSuggestions, null, 2), { mode: 0o600 });
  } catch {
    // Ignore read-only filesystem
  }
}

let challengeSuggestions: ChallengeSuggestion[] = loadChallengeSuggestions();

const ADMIN_ROLES: UserRole[] = ['Admin', 'SuperAdmin', 'Reviewer', 'Instructor', 'Creator'];
const SUPER_ADMIN_ROLES: UserRole[] = ['Admin', 'SuperAdmin'];
const ALLOWED_STUDIOS: AdminContentItem['studio'][] = ['Breathing', 'Yoga', 'Meditation', 'Sound'];
const ALLOWED_CONTENT_STATUSES: AdminContentItem['status'][] = [
  'Draft',
  'In Review',
  'Published',
  'Needs Revision',
];
const ALLOWED_DIFFICULTIES: AdminContentItem['difficulty'][] = [
  'Beginner',
  'Intermediate',
  'Experienced',
];
const ALLOWED_USER_ROLES: UserRole[] = [
  'Member',
  'Supporter',
  'Creator',
  'Instructor',
  'Reviewer',
  'Admin',
  'SuperAdmin',
];
const ALLOWED_USER_STATUSES: AdminManagedUser['status'][] = ['Active', 'Paused'];

function pushAuditLog(entry: AuditLogEntry): void {
  auditLogs.unshift(entry);
  if (auditLogs.length > MAX_AUDIT_LOGS) {
    auditLogs.length = MAX_AUDIT_LOGS;
  }
}

function getRequestRole(req: express.Request): { role: UserRole; actor: string } {
  const roleHeader = String(req.headers['x-user-role'] || 'Member') as UserRole;
  const actorHeader = String(req.headers['x-user-actor'] || 'Sanctuary User');
  return { role: roleHeader, actor: actorHeader };
}

function requireAdminRole(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const { role, actor } = getRequestRole(req);
  if (!ADMIN_ROLES.includes(role)) {
    auditLogs.unshift({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor,
      category: 'Security',
      event: `Blocked unauthorized admin request (${req.method} ${req.path}) for role ${role}`,
      severity: 'Warning',
    });
    res.status(403).json({
      error: 'Administrator or Reviewer permissions required.',
      code: 'RBAC_FORBIDDEN',
    });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use((err: { type?: string; status?: number }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && (err.type === 'entity.parse.failed' || err.status === 400)) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'udo-sanctuary' });
  });

  // Hybrid Web Push Endpoints (VAPID keys & scheduler kept strictly server-side)
  initPushService();

  app.get('/api/push/public-key', (_req, res) => {
    res.json({
      publicKey: getPublicVapidKey(),
      activeCount: getPushStats().activeCount,
    });
  });

  app.post('/api/push/subscribe', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : null;
    if (!body) {
      res.status(400).json({ error: 'Invalid subscription payload.' });
      return;
    }
    const result = upsertPushSubscription(body);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  app.patch('/api/push/activity', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : null;
    if (!body) {
      res.status(400).json({ error: 'Invalid activity sync payload.' });
      return;
    }
    const result = updatePushActivityState(body);
    if (!result.ok) {
      res.status(400).json({ error: 'Valid push subscription endpoint required.' });
      return;
    }
    res.json(result);
  });

  app.post('/api/push/unsubscribe', (req, res) => {
    const endpoint = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>).endpoint : undefined;
    const result = removePushSubscription(endpoint);
    if (!result.ok) {
      res.status(400).json({ error: 'Valid push subscription endpoint required.' });
      return;
    }
    res.json(result);
  });

  app.post('/api/push/test', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const tone =
      body.tone === 'gentle' || body.tone === 'warm' || body.tone === 'playful' ? body.tone : 'warm';
    const discreet = body.discreetLockScreen !== false;
    const rawStreak = Number(body.streakDays);
    const streakDays = Number.isFinite(rawStreak) ? Math.max(0, Math.round(rawStreak)) : 3;
    const result = await sendTestPush(body.endpoint, tone, discreet, streakDays);
    if (!result.ok) {
      res.status(400).json({ ok: false, error: result.error || 'Could not send test push notification.' });
      return;
    }
    res.json({ ok: true });
  });

  // Community Challenge Suggestions (validated, persisted, moderated by admins)
  app.post('/api/challenges/suggestions', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const validated = validateChallengeSuggestion(body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const actorHeader = String(req.headers['x-user-actor'] || body.submittedBy || 'Sanctuary Member')
      .trim()
      .slice(0, 60);
    const suggestion: ChallengeSuggestion = {
      id: `sug-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...validated.data,
      submittedBy: actorHeader || 'Sanctuary Member',
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };
    challengeSuggestions.unshift(suggestion);
    if (challengeSuggestions.length > MAX_SUGGESTIONS) {
      challengeSuggestions.length = MAX_SUGGESTIONS;
    }
    saveChallengeSuggestions();
    pushAuditLog({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: suggestion.submittedBy,
      category: 'Content',
      event: `Submitted challenge suggestion: "${suggestion.title}" (${suggestion.durationDays}d)`,
      severity: 'Info',
    });
    res.status(201).json({ ok: true, suggestion });
  });

  app.get('/api/admin/challenge-suggestions', requireAdminRole, (_req, res) => {
    res.json({ suggestions: challengeSuggestions });
  });

  app.patch('/api/admin/challenge-suggestions/:id', requireAdminRole, (req, res) => {
    const { role, actor } = getRequestRole(req);
    if (!['Admin', 'SuperAdmin', 'Reviewer'].includes(role)) {
      res.status(403).json({ error: 'Reviewer or Admin role required.' });
      return;
    }
    const statusRaw = (req.body as { status?: string } | undefined)?.status;
    if (!statusRaw || !ALLOWED_SUGGESTION_STATUSES.includes(statusRaw as ChallengeSuggestion['status'])) {
      res.status(400).json({ error: 'Invalid suggestion status.' });
      return;
    }
    const idx = challengeSuggestions.findIndex((s) => s.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Suggestion not found.' });
      return;
    }
    challengeSuggestions[idx] = {
      ...challengeSuggestions[idx],
      status: statusRaw as ChallengeSuggestion['status'],
    };
    saveChallengeSuggestions();
    pushAuditLog({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor,
      category: 'Content',
      event: `Marked suggestion "${challengeSuggestions[idx].title}" → ${statusRaw}`,
      severity: 'Info',
    });
    res.json({ suggestion: challengeSuggestions[idx], suggestions: challengeSuggestions });
  });

  // Idempotent offline synchronization endpoint
  app.post('/api/sync', (req, res) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    let accepted = 0;
    let duplicatesSkipped = 0;
    for (const item of items) {
      const key = String(item?.clientSyncId || item?.id || '').slice(0, 128);
      if (!key) continue;
      if (syncedKeys.has(key)) {
        duplicatesSkipped++;
      } else {
        if (syncedKeys.size >= MAX_SYNCED_KEYS) {
          const oldest = syncedKeys.values().next().value;
          if (typeof oldest === 'string') syncedKeys.delete(oldest);
        }
        syncedKeys.add(key);
        accepted++;
      }
    }
    res.json({ accepted, duplicatesSkipped, syncedAt: new Date().toISOString() });
  });

  // Client error telemetry ingestion (bounded, sanitized, deduplicated; no auth required so boot crashes still record)
  app.post('/api/error-logs', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : null;
    if (!body) {
      res.status(400).json({ error: 'Invalid error report payload.' });
      return;
    }
    const sanitized = sanitizeErrorLogEntry({
      severity: body.severity as never,
      source: body.source as never,
      message: typeof body.message === 'string' ? body.message : '',
      stack: typeof body.stack === 'string' ? body.stack : undefined,
      componentStack: typeof body.componentStack === 'string' ? body.componentStack : undefined,
      view: typeof body.view === 'string' ? body.view : undefined,
      tab: typeof body.tab === 'string' ? body.tab : undefined,
      activeAudioTitle: typeof body.activeAudioTitle === 'string' ? body.activeAudioTitle : undefined,
      activeAudioLayers: Array.isArray(body.activeAudioLayers)
        ? (body.activeAudioLayers as string[])
        : undefined,
      audioContextState: typeof body.audioContextState === 'string' ? body.audioContextState : undefined,
      viewport: typeof body.viewport === 'string' ? body.viewport : undefined,
      userAgent: typeof body.userAgent === 'string' ? body.userAgent : undefined,
      timestamp: typeof body.lastSeenAt === 'string' ? body.lastSeenAt : typeof body.timestamp === 'string' ? body.timestamp : undefined,
    });
    if (!sanitized) {
      res.status(400).json({ error: 'Error message is required.' });
      return;
    }
    const { logs, entry } = appendErrorEntry(errorLogs, sanitized, MAX_SERVER_ERROR_LOGS);
    errorLogs = logs;
    res.status(201).json({ ok: true, id: entry.id, count: entry.count });
  });

  // Protected Administration Endpoints
  app.get('/api/admin/overview', requireAdminRole, (req, res) => {
    const { role } = getRequestRole(req);
    const isSuper = SUPER_ADMIN_ROLES.includes(role);
    res.json({
      content: adminContent,
      users: adminUsers,
      logs: auditLogs,
      ...(isSuper ? { errorLogs } : {}),
    });
  });

  app.get('/api/admin/error-logs', requireAdminRole, (req, res) => {
    const { role } = getRequestRole(req);
    if (!SUPER_ADMIN_ROLES.includes(role)) {
      res.status(403).json({ error: 'Admin or SuperAdmin role required to inspect error logs.' });
      return;
    }
    res.json({ errorLogs });
  });

  app.patch('/api/admin/error-logs/:id', requireAdminRole, (req, res) => {
    const { role, actor } = getRequestRole(req);
    if (!SUPER_ADMIN_ROLES.includes(role)) {
      res.status(403).json({ error: 'Admin or SuperAdmin role required to update error logs.' });
      return;
    }
    const targetId = String(req.params.id || '');
    const resolved = Boolean(req.body?.resolved);
    const idx = errorLogs.findIndex((item) => item.id === targetId);
    if (idx < 0) {
      res.status(404).json({ error: 'Error log entry not found.' });
      return;
    }
    errorLogs[idx] = {
      ...errorLogs[idx],
      resolved,
      resolvedAt: resolved ? new Date().toISOString() : undefined,
    };
    auditLogs.unshift({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor,
      category: 'System',
      event: `${resolved ? 'Resolved' : 'Reopened'} error log ${targetId}`,
      severity: 'Info',
    });
    res.json({ entry: errorLogs[idx], errorLogs });
  });

  app.delete('/api/admin/error-logs', requireAdminRole, (req, res) => {
    const { role, actor } = getRequestRole(req);
    if (!SUPER_ADMIN_ROLES.includes(role)) {
      res.status(403).json({ error: 'Admin or SuperAdmin role required to clear error logs.' });
      return;
    }
    const scope = req.query.scope === 'resolved' ? 'resolved' : 'all';
    errorLogs = scope === 'resolved' ? errorLogs.filter((item) => !item.resolved) : [];
    auditLogs.unshift({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor,
      category: 'System',
      event: scope === 'resolved' ? 'Cleared resolved error logs' : 'Cleared all error logs',
      severity: 'Notice',
    });
    res.json({ ok: true, errorLogs });
  });

  app.post('/api/admin/content', requireAdminRole, (req, res) => {
    const { actor } = getRequestRole(req);
    const body = req.body as Partial<AdminContentItem>;
    const cleanTitle = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
    if (!cleanTitle || !body.studio || !ALLOWED_STUDIOS.includes(body.studio)) {
      res.status(400).json({ error: 'A valid title and studio are required.' });
      return;
    }

    const rawDuration = Number(body.durationMinutes);
    const safeDuration = Number.isFinite(rawDuration)
      ? Math.max(1, Math.min(180, Math.round(rawDuration)))
      : 5;
    const safeDifficulty =
      body.difficulty && ALLOWED_DIFFICULTIES.includes(body.difficulty)
        ? body.difficulty
        : 'Beginner';
    const safeStatus =
      body.status && ALLOWED_CONTENT_STATUSES.includes(body.status) ? body.status : 'Draft';
    const safeVersion =
      typeof body.version === 'string' && /^\d+\.\d+$/.test(body.version.trim())
        ? body.version.trim()
        : '1.0';

    const item: AdminContentItem = {
      id: typeof body.id === 'string' && body.id.trim() ? body.id.trim().slice(0, 80) : `cnt-${Date.now()}`,
      studio: body.studio,
      title: cleanTitle,
      category: typeof body.category === 'string' ? body.category.trim().slice(0, 60) || 'General' : 'General',
      difficulty: safeDifficulty,
      durationMinutes: safeDuration,
      language: typeof body.language === 'string' ? body.language.trim().slice(0, 40) || 'English' : 'English',
      mediaRef:
        typeof body.mediaRef === 'string' ? body.mediaRef.trim().slice(0, 240) || 'procedural://sanctuary' : 'procedural://sanctuary',
      status: safeStatus,
      author: typeof body.author === 'string' ? body.author.trim().slice(0, 80) || actor : actor,
      reviewer: typeof body.reviewer === 'string' ? body.reviewer.trim().slice(0, 80) || 'Pending Review' : 'Pending Review',
      updatedAt: new Date().toISOString().slice(0, 10),
      version: safeVersion,
      summary:
        typeof body.summary === 'string' ? body.summary.trim().slice(0, 600) || 'Wellness content draft.' : 'Wellness content draft.',
      history: Array.isArray(body.history)
        ? body.history.slice(0, 50)
        : [
            {
              version: safeVersion,
              date: new Date().toISOString().slice(0, 10),
              editor: actor,
              note: 'Saved via Content Editor',
            },
          ],
    };

    const existingIdx = adminContent.findIndex((c) => c.id === item.id);
    if (existingIdx >= 0) {
      adminContent[existingIdx] = item;
    } else {
      adminContent.unshift(item);
    }

    pushAuditLog({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor,
      category: 'Content',
      event: `Saved "${item.title}" (${item.status})`,
      severity: 'Info',
    });

    res.json({ item, logs: auditLogs });
  });

  app.post('/api/admin/review/:id', requireAdminRole, (req, res) => {
    const { actor, role } = getRequestRole(req);
    if (!['Admin', 'SuperAdmin', 'Reviewer'].includes(role)) {
      res.status(403).json({ error: 'Reviewer or Admin role required to approve/reject content.' });
      return;
    }
    const { decision, note } = (req.body || {}) as {
      decision?: string;
      note?: string;
    };
    if (decision !== 'Published' && decision !== 'Needs Revision') {
      res.status(400).json({ error: 'Review decision must be Published or Needs Revision.' });
      return;
    }
    const idx = adminContent.findIndex((c) => c.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Content item not found.' });
      return;
    }
    const target = adminContent[idx];
    const parsedVersion = Number.parseFloat(target.version);
    const baseVersion = Number.isFinite(parsedVersion) ? parsedVersion : 1.0;
    const nextVersion = decision === 'Published' ? (baseVersion + 0.1).toFixed(1) : target.version;
    const cleanNote = typeof note === 'string' ? note.trim().slice(0, 300) : '';
    const updated: AdminContentItem = {
      ...target,
      status: decision,
      reviewer: actor,
      updatedAt: new Date().toISOString().slice(0, 10),
      version: nextVersion,
      history: [
        {
          version: nextVersion,
          date: new Date().toISOString().slice(0, 10),
          editor: actor,
          note:
            cleanNote ||
            (decision === 'Published' ? 'Approved for sanctuary release' : 'Returned for revision'),
        },
        ...target.history,
      ],
    };
    adminContent[idx] = updated;
    pushAuditLog({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor,
      category: 'Content',
      event: `${decision === 'Published' ? 'Approved' : 'Returned'} "${updated.title}" (v${nextVersion})`,
      severity: decision === 'Published' ? 'Info' : 'Notice',
    });
    res.json({ item: updated, logs: auditLogs });
  });

  app.patch('/api/admin/users/:id', requireAdminRole, (req, res) => {
    const { actor, role: actorRole } = getRequestRole(req);
    if (!['Admin', 'SuperAdmin'].includes(actorRole)) {
      res.status(403).json({ error: 'Admin role required to update user permissions.' });
      return;
    }
    const idx = adminUsers.findIndex((u) => u.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const { role, status } = (req.body || {}) as { role?: UserRole; status?: AdminManagedUser['status'] };
    if (role !== undefined && !ALLOWED_USER_ROLES.includes(role)) {
      res.status(400).json({ error: 'Invalid user role.' });
      return;
    }
    if (status !== undefined && !ALLOWED_USER_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid account status.' });
      return;
    }
    adminUsers[idx] = {
      ...adminUsers[idx],
      role: role ?? adminUsers[idx].role,
      status: status ?? adminUsers[idx].status,
    };
    pushAuditLog({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor,
      category: 'User',
      event: `Updated ${adminUsers[idx].email} → role: ${adminUsers[idx].role}, status: ${adminUsers[idx].status}`,
      severity: 'Notice',
    });
    res.json({ user: adminUsers[idx], logs: auditLogs });
  });

  const httpServer = createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Udo sanctuary server running at http://localhost:${PORT}`);
  });
}

process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled promise rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[server] Uncaught exception:', err);
});

startServer().catch((err) => {
  console.error('[server] Startup failure:', err);
  process.exit(1);
});
