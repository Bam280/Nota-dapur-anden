import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { storage, isSafeName } from './services/storage.js';
import { notFoundHandler, errorHandler } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import receiptRoutes from './routes/receipts.js';
import dashboardRoutes from './routes/dashboard.js';
import settingsRoutes from './routes/settings.js';
import menuRoutes from './routes/menu.js';
import adminRoutes from './routes/admin.js';

export function createApp() {
  const app = express();

  // Behind Cloud Run / a reverse proxy, trust X-Forwarded-* so req.protocol is
  // "https" — otherwise logoUrl would be built with http:// (mixed content).
  app.set('trust proxy', true);

  app.use(cors({
    origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((s) => s.trim()),
  }));
  app.use(express.json({ limit: '1mb' }));

  // Serve uploaded logos through the storage layer (disk or GCS) so the URL is
  // same-origin and stable regardless of where the bytes actually live.
  app.get('/uploads/:name', async (req, res, next) => {
    try {
      const { name } = req.params;
      if (!isSafeName(name)) return next();
      const obj = await storage.read(name);
      if (!obj) return next();
      res.set('Content-Type', obj.contentType);
      res.set('Cache-Control', obj.cacheControl);
      res.send(obj.buffer);
    } catch (err) {
      next(err);
    }
  });

  // Liveness / readiness probe.
  app.get('/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

  // Admin SPA shell (desktop). Registered before the guarded /admin API mount so
  // GET /admin serves the page (which handles its own login); the JSON API lives
  // under /admin/* behind adminRequired.
  const adminIndex = path.join(config.publicDir, 'admin.html');
  if (fs.existsSync(adminIndex)) {
    app.get('/admin', (_req, res) => res.sendFile(adminIndex));
  }

  app.use('/auth', authRoutes);
  app.use('/receipts', receiptRoutes);
  app.use('/dashboard', dashboardRoutes);
  app.use('/settings', settingsRoutes);
  app.use('/menu', menuRoutes);
  app.use('/admin', adminRoutes);

  // Serve the static PWA on the same origin (no CORS needed). The SPA is a
  // single HTML entry, so "/" maps to DapurAnden.html and assets are static.
  const indexFile = path.join(config.publicDir, 'DapurAnden.html');
  if (fs.existsSync(indexFile)) {
    app.use(express.static(config.publicDir, { index: false, maxAge: '1h' }));
    app.get('/', (_req, res) => res.sendFile(indexFile));
    app.get('/index.html', (_req, res) => res.sendFile(indexFile));
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
