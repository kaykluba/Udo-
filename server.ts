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
  UserRole,
} from './src/types/wellness.ts';

const PORT = Number(process.env.PORT) || 3000;

let adminContent: AdminContentItem[] = structuredClone(INITIAL_ADMIN_CONTENT);
let adminUsers: AdminManagedUser[] = structuredClone(INITIAL_ADMIN_USERS);
let auditLogs: AuditLogEntry[] = structuredClone(INITIAL_AUDIT_LOGS);
const syncedKeys = new Set<string>();

const ADMIN_ROLES: UserRole[] = ['Admin', 'SuperAdmin', 'Reviewer', 'Instructor', 'Creator'];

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
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'anonymounation-sanctuary' });
  });

  // Idempotent offline synchronization endpoint
  app.post('/api/sync', (req, res) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    let accepted = 0;
    let duplicatesSkipped = 0;
    for (const item of items) {
      const key = String(item?.clientSyncId || item?.id || '');
      if (!key) continue;
      if (syncedKeys.has(key)) {
        duplicatesSkipped++;
      } else {
        syncedKeys.add(key);
        accepted++;
      }
    }
    res.json({ accepted, duplicatesSkipped, syncedAt: new Date().toISOString() });
  });

  // Protected Administration Endpoints
  app.get('/api/admin/overview', requireAdminRole, (_req, res) => {
    res.json({
      content: adminContent,
      users: adminUsers,
      logs: auditLogs,
    });
  });

  app.post('/api/admin/content', requireAdminRole, (req, res) => {
    const { actor } = getRequestRole(req);
    const body = req.body as Partial<AdminContentItem>;
    if (!body.title || !body.studio) {
      res.status(400).json({ error: 'Title and studio are required.' });
      return;
    }

    const item: AdminContentItem = {
      id: body.id || `cnt-${Date.now()}`,
      studio: body.studio,
      title: body.title.trim(),
      category: body.category?.trim() || 'General',
      difficulty: body.difficulty || 'Beginner',
      durationMinutes: Number(body.durationMinutes) || 5,
      language: body.language || 'English',
      mediaRef: body.mediaRef || 'procedural://sanctuary',
      status: body.status || 'Draft',
      author: body.author || actor,
      reviewer: body.reviewer || 'Pending Review',
      updatedAt: new Date().toISOString().slice(0, 10),
      version: body.version || '1.0',
      summary: body.summary?.trim() || 'Wellness content draft.',
      history: body.history || [
        {
          version: body.version || '1.0',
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

    auditLogs.unshift({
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
    const { decision, note } = req.body as { decision: 'Published' | 'Needs Revision'; note?: string };
    const idx = adminContent.findIndex((c) => c.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Content item not found.' });
      return;
    }
    const target = adminContent[idx];
    const nextVersion = decision === 'Published' ? `${(parseFloat(target.version) + 0.1).toFixed(1)}` : target.version;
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
          note: note?.trim() || (decision === 'Published' ? 'Approved for sanctuary release' : 'Returned for revision'),
        },
        ...target.history,
      ],
    };
    adminContent[idx] = updated;
    auditLogs.unshift({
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
    const { role, status } = req.body as { role?: UserRole; status?: 'Active' | 'Paused' };
    adminUsers[idx] = {
      ...adminUsers[idx],
      role: role || adminUsers[idx].role,
      status: status || adminUsers[idx].status,
    };
    auditLogs.unshift({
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

startServer();
