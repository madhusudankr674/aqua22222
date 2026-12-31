import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import uploadHandler from './api/uploads.ts';

const PORT = Number(process.env.PORT) || 3000;
const app = express();

// Read Firebase public web config once so server-side ID token verification
// works even if FIREBASE_API_KEY is not duplicated in .env.
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath) && !process.env.FIREBASE_API_KEY && !process.env.VITE_FIREBASE_API_KEY) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { apiKey?: string };
    if (cfg.apiKey) {
      process.env.FIREBASE_API_KEY = cfg.apiKey;
    }
  }
} catch {
  // Ignore config read errors; upload handler will return explicit 503 if missing.
}

app.use(express.json({ limit: '6mb' }));

// Health check for storage configuration (returns booleans only, never secrets)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    blobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
  });
});

// Unified permanent upload endpoint (shared logic with Vercel Serverless Function)
app.all('/api/uploads', (req, res) => {
  void uploadHandler(req, res);
});

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aqua Connect server listening on http://localhost:${PORT}`);
  });
}

void start();
