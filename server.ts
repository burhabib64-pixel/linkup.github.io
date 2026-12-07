import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  evaluateReportEscalation,
  parseHostingProvider,
} from './src/shared/moderation.ts';
import type {
  AppCategory,
  AppListing,
  CatalogPayload,
  ModerationLogEntry,
  ModerationReport,
  VideoCategory,
  VideoItem,
  ViolationCategory,
} from './src/shared/types.ts';
import { moderateSubmission } from './server/moderationService.ts';
import { createSeedCatalog } from './server/seedData.ts';

function resolveServerPort(): number {
  const portFlagIndex = process.argv.indexOf('--port');
  if (portFlagIndex !== -1 && process.argv[portFlagIndex + 1]) {
    const cliPort = Number(process.argv[portFlagIndex + 1]);
    if (Number.isFinite(cliPort) && cliPort > 0) {
      return cliPort;
    }
  }
  const envPort = process.env.PORT;
  const nginxPort = process.env.NGINX_PORT;
  if (envPort && envPort !== nginxPort) {
    const parsedEnvPort = Number(envPort);
    if (Number.isFinite(parsedEnvPort) && parsedEnvPort > 0) {
      return parsedEnvPort;
    }
  }
  return Number(process.env.DEFAULT_APP_PORT || 3000);
}

const PORT = resolveServerPort();
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'linkflix-db.json');
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function loadDatabase(): CatalogPayload {
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedCatalog();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<CatalogPayload>;
    const seed = createSeedCatalog();
    return {
      videos: Array.isArray(parsed.videos) ? parsed.videos : seed.videos,
      apps: Array.isArray(parsed.apps) ? parsed.apps : seed.apps,
      reports: Array.isArray(parsed.reports) ? parsed.reports : seed.reports,
      moderationLogs: Array.isArray(parsed.moderationLogs)
        ? parsed.moderationLogs
        : seed.moderationLogs,
    };
  } catch {
    const seed = createSeedCatalog();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
}

function saveDatabase(db: CatalogPayload): void {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

function addModerationLog(
  db: CatalogPayload,
  entry: Omit<ModerationLogEntry, 'id' | 'timestamp'>
): void {
  db.moderationLogs.unshift({
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (db.moderationLogs.length > 100) {
    db.moderationLogs = db.moderationLogs.slice(0, 100);
  }
}

async function startServer(): Promise<void> {
  const app = express();

  app.use('/uploads', express.static(UPLOADS_DIR));

  // Raw binary video upload endpoint (before express.json)
  app.post(
    '/api/videos/upload-file',
    express.raw({ type: ['video/*', 'application/octet-stream'], limit: '50mb' }),
    (req, res) => {
      try {
        const buffer = req.body as Buffer;
        if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
          res.status(400).json({ error: 'Empty video file received.' });
          return;
        }
        const rawName = String(req.headers['x-file-name'] || 'upload.mp4');
        const safeExt = path.extname(rawName).toLowerCase();
        const allowedExts = new Set(['.mp4', '.webm', '.mov', '.m4v', '.ogg']);
        if (!allowedExts.has(safeExt)) {
          res.status(400).json({
            error: 'Unsupported video format. Upload MP4, WebM, MOV, M4V, or OGG files only.',
          });
          return;
        }
        const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${safeExt}`;
        fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
        res.json({ videoUrl: `/uploads/${filename}`, fileName: rawName });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Upload failed.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/catalog', (_req, res) => {
    const db = loadDatabase();
    res.json(db);
  });

  app.post('/api/videos', async (req, res) => {
    const body = req.body as {
      title?: string;
      description?: string;
      creator?: string;
      category?: VideoCategory;
      duration?: string;
      videoUrl?: string;
      fileName?: string;
    };

    const title = (body.title || '').trim();
    const description = (body.description || '').trim();
    const creator = (body.creator || 'Community Creator').trim();
    const category = body.category || 'Community';
    const duration = (body.duration || '01:00').trim();
    const videoUrl = (body.videoUrl || '').trim();

    if (!videoUrl) {
      res.status(400).json({ error: 'Please upload a video file or select a valid stream.' });
      return;
    }

    const db = loadDatabase();
    const modResult = await moderateSubmission({
      targetType: 'video',
      title,
      description,
      author: creator,
      fileName: body.fileName,
    });

    if (modResult.upstreamError) {
      res.status(502).json({
        error: modResult.reason,
        moderation: modResult,
      });
      return;
    }

    if (!modResult.allowed) {
      addModerationLog(db, {
        action: 'blocked',
        targetType: 'video',
        targetTitle: title || 'Untitled submission',
        reason: modResult.reason,
        engine: modResult.engine,
      });
      saveDatabase(db);
      res.status(422).json({
        error: modResult.reason,
        moderation: modResult,
      });
      return;
    }

    const newVideo: VideoItem = {
      id: `vid-${crypto.randomUUID().slice(0, 8)}`,
      title,
      description,
      creator,
      category,
      duration,
      views: 1,
      likes: 0,
      thumbnailUrl: '',
      videoUrl,
      createdAt: new Date().toISOString(),
      moderationStatus: 'approved',
      moderationEngine: modResult.engine,
      moderationSummary: modResult.summary,
      reportCount: 0,
    };

    db.videos.unshift(newVideo);
    addModerationLog(db, {
      action: 'approved',
      targetType: 'video',
      targetTitle: title,
      reason: modResult.reason,
      engine: modResult.engine,
    });
    saveDatabase(db);
    res.status(201).json({ item: newVideo, moderation: modResult });
  });

  app.post('/api/videos/:id/view', (req, res) => {
    const db = loadDatabase();
    const video = db.videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }
    video.views += 1;
    saveDatabase(db);
    res.json({ item: video });
  });

  app.post('/api/videos/:id/like', (req, res) => {
    const db = loadDatabase();
    const video = db.videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }
    video.likes += 1;
    saveDatabase(db);
    res.json({ item: video });
  });

  app.post('/api/apps', async (req, res) => {
    const body = req.body as {
      name?: string;
      summary?: string;
      description?: string;
      developer?: string;
      category?: AppCategory;
      platform?: string;
      version?: string;
      externalUrl?: string;
      extractCode?: string;
      sha256?: string;
      fileSize?: string;
    };

    const name = (body.name || '').trim();
    const summary = (body.summary || '').trim();
    const description = (body.description || summary).trim();
    const developer = (body.developer || 'Community Publisher').trim();
    const externalUrl = (body.externalUrl || '').trim();

    const parsedHost = parseHostingProvider(externalUrl);
    if (!parsedHost.valid) {
      const db = loadDatabase();
      addModerationLog(db, {
        action: 'blocked',
        targetType: 'app',
        targetTitle: name || externalUrl || 'Invalid link submission',
        reason: parsedHost.reason || 'External hosting link rejected.',
        engine: 'Automated Policy Engine',
      });
      saveDatabase(db);
      res.status(422).json({
        error: parsedHost.reason || 'External hosting link rejected.',
      });
      return;
    }

    const db = loadDatabase();
    const modResult = await moderateSubmission({
      targetType: 'app',
      title: name,
      description: `${summary} ${description}`.trim(),
      author: developer,
      externalUrl: parsedHost.normalizedUrl,
      extractCode: body.extractCode,
    });

    if (modResult.upstreamError) {
      res.status(502).json({
        error: modResult.reason,
        moderation: modResult,
      });
      return;
    }

    if (!modResult.allowed) {
      addModerationLog(db, {
        action: 'blocked',
        targetType: 'app',
        targetTitle: name || 'Untitled listing',
        reason: modResult.reason,
        engine: modResult.engine,
      });
      saveDatabase(db);
      res.status(422).json({
        error: modResult.reason,
        moderation: modResult,
      });
      return;
    }

    const newApp: AppListing = {
      id: `app-${crypto.randomUUID().slice(0, 8)}`,
      name,
      summary: summary || description.slice(0, 110),
      description,
      developer,
      category: body.category || 'Apps',
      platform: (body.platform || 'Cross-Platform').trim(),
      version: (body.version || 'v1.0.0').trim(),
      hostProvider: parsedHost.hostProvider,
      externalUrl: parsedHost.normalizedUrl,
      teraboxShareId: parsedHost.teraboxShareId,
      extractCode: body.extractCode?.trim() || undefined,
      sha256: body.sha256?.trim() || undefined,
      fileSize: (body.fileSize || 'Variable').trim(),
      downloads: 1,
      createdAt: new Date().toISOString(),
      moderationStatus: 'approved',
      moderationEngine: modResult.engine,
      moderationSummary: modResult.summary,
      reportCount: 0,
    };

    db.apps.unshift(newApp);
    addModerationLog(db, {
      action: 'approved',
      targetType: 'app',
      targetTitle: name,
      reason: `${modResult.reason} (${parsedHost.hostProvider})`,
      engine: modResult.engine,
    });
    saveDatabase(db);
    res.status(201).json({ item: newApp, moderation: modResult });
  });

  app.post('/api/apps/:id/download', (req, res) => {
    const db = loadDatabase();
    const item = db.apps.find((a) => a.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'App listing not found.' });
      return;
    }
    item.downloads += 1;
    saveDatabase(db);
    res.json({ item });
  });

  app.post('/api/reports', (req, res) => {
    const body = req.body as {
      targetType?: 'video' | 'app';
      targetId?: string;
      category?: ViolationCategory;
      details?: string;
    };

    const targetType = body.targetType;
    const targetId = body.targetId;
    const category = body.category;
    const details = (body.details || '').trim();

    if (!targetType || !targetId || !category) {
      res.status(400).json({ error: 'Target and violation category are required.' });
      return;
    }

    const db = loadDatabase();
    const target =
      targetType === 'video'
        ? db.videos.find((v) => v.id === targetId)
        : db.apps.find((a) => a.id === targetId);

    if (!target) {
      res.status(404).json({ error: 'Reported item could not be found.' });
      return;
    }

    const targetTitle = 'title' in target ? target.title : target.name;
    const existingOpen = db.reports.filter(
      (r) => r.targetId === targetId && r.status === 'open'
    ).length;
    const escalation = evaluateReportEscalation(category, existingOpen);

    target.reportCount += 1;
    target.moderationStatus = escalation.nextModerationStatus;
    target.moderationSummary = escalation.automatedAction;

    const newReport: ModerationReport = {
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      targetType,
      targetId,
      targetTitle,
      category,
      details: details || 'Reported via community safety dialog.',
      severity: escalation.severity,
      status: escalation.reportStatus,
      automatedAction: escalation.automatedAction,
      createdAt: new Date().toISOString(),
    };

    db.reports.unshift(newReport);
    addModerationLog(db, {
      action:
        escalation.nextModerationStatus === 'quarantined'
          ? 'quarantined'
          : 'reported',
      targetType,
      targetTitle,
      reason: `${category.toUpperCase()} report: ${escalation.automatedAction}`,
      engine: 'Community Report + Policy Escalation',
    });

    saveDatabase(db);
    res.status(201).json({ report: newReport, targetStatus: target.moderationStatus });
  });

  app.post('/api/moderation/reports/:id/resolve', (req, res) => {
    const body = req.body as { decision?: 'quarantine' | 'restore' };
    const decision = body.decision;
    if (decision !== 'quarantine' && decision !== 'restore') {
      res.status(400).json({ error: 'Decision must be quarantine or restore.' });
      return;
    }

    const db = loadDatabase();
    const report = db.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    const target =
      report.targetType === 'video'
        ? db.videos.find((v) => v.id === report.targetId)
        : db.apps.find((a) => a.id === report.targetId);

    if (decision === 'quarantine') {
      report.status = 'quarantined';
      report.automatedAction = 'Quarantined and removed from public discovery.';
      if (target) {
        target.moderationStatus = 'quarantined';
        target.moderationSummary = 'Quarantined following safety review.';
      }
      addModerationLog(db, {
        action: 'quarantined',
        targetType: report.targetType,
        targetTitle: report.targetTitle,
        reason: `Moderator quarantined item (${report.category}).`,
        engine: 'Safety Review Console',
      });
    } else {
      report.status = 'dismissed';
      report.automatedAction = 'Report dismissed; item restored as policy compliant.';
      if (target) {
        target.moderationStatus = 'approved';
        target.moderationSummary = 'Cleared and restored after safety review.';
      }
      addModerationLog(db, {
        action: 'restored',
        targetType: report.targetType,
        targetTitle: report.targetTitle,
        reason: 'Moderator verified compliance and dismissed report.',
        engine: 'Safety Review Console',
      });
    }

    saveDatabase(db);
    res.json({ report });
  });

  // Ensure API errors always return clean JSON instead of HTML error pages
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api')) {
      next(err);
      return;
    }
    const status =
      typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
        ? err.status
        : 500;
    const message =
      err instanceof Error ? err.message : 'Unexpected server error handling API request.';
    res.status(status).json({ error: message });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Linkflix server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Linkflix server:', err);
  process.exit(1);
});
