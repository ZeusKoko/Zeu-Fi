import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import {randomBytes} from 'node:crypto';
import {join} from 'node:path';
import {ZltBridgeClient} from './server/zlt-bridge';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();
const zltBridge = new ZltBridgeClient();

// Pre-generate 2 MB of uncompressible bytes once for accurate download speed tests
const SPEEDTEST_CHUNK = randomBytes(2 * 1024 * 1024);

const ALLOWED_ZLT_GOFORMS = new Set([
  'REBOOT_DEVICE',
  'SET_WIFI_INFO',
  'SET_BEARER_PREFERENCE',
  'SET_MAC_FILTER',
  'SET_RADIO_SWITCH',
  'SET_MOBILE_DATA_SWITCH',
]);

// --- Real Network Speed Test Endpoints ---

app.get('/api/speedtest/ping', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.json({ok: true, ts: Date.now()});
});

app.get('/api/speedtest/download', (req, res) => {
  const requestedKb = Number(req.query['kb'] ?? 1536);
  const clampedKb = Number.isFinite(requestedKb)
    ? Math.min(2048, Math.max(128, Math.round(requestedKb)))
    : 1536;
  const byteLength = clampedKb * 1024;

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Length', String(byteLength));
  res.send(SPEEDTEST_CHUNK.subarray(0, byteLength));
});

app.post(
  '/api/speedtest/upload',
  express.raw({type: '*/*', limit: '4mb'}),
  (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as Buffer | undefined;
    const receivedBytes = Buffer.isBuffer(body) ? body.byteLength : 0;
    res.json({ok: true, receivedBytes});
  }
);

// --- ZLT X17U Local Router Bridge Endpoints ---

app.use('/api/zlt', express.json({limit: '64kb'}));

app.get('/api/zlt/status', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(zltBridge.getStatus());
});

app.post('/api/zlt/probe', async (req, res) => {
  const body = (req.body ?? {}) as {routerUrl?: unknown};
  const routerUrl = typeof body.routerUrl === 'string' ? body.routerUrl : '';
  const result = await zltBridge.probe(routerUrl);
  if (!result.ok) {
    res.status(400).json({ok: false, error: result.error});
    return;
  }
  res.json({ok: true, report: result.report});
});

app.post('/api/zlt/connect', async (req, res) => {
  const body = (req.body ?? {}) as {routerUrl?: unknown; password?: unknown; sessionId?: unknown};
  const routerUrl = typeof body.routerUrl === 'string' ? body.routerUrl : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';

  const result = await zltBridge.connect(routerUrl, password, sessionId);
  if (!result.ok) {
    res.status(400).json({
      ok: false,
      error: result.error,
      report: result.report,
      ...zltBridge.getStatus(),
    });
    return;
  }
  res.json({ok: true, report: result.report, ...zltBridge.getStatus()});
});

app.post('/api/zlt/disconnect', (_req, res) => {
  zltBridge.disconnect();
  res.json({ok: true, ...zltBridge.getStatus()});
});

app.get('/api/zlt/telemetry', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const result = await zltBridge.fetchTelemetry();
  if (!result.ok) {
    res.status(502).json({
      ok: false,
      error: result.error,
      connected: zltBridge.getStatus().connected,
    });
    return;
  }
  res.json({ok: true, telemetry: result.data});
});

app.post('/api/zlt/command', async (req, res) => {
  const body = (req.body ?? {}) as {
    goformId?: unknown;
    params?: Record<string, unknown>;
  };
  const goformId = typeof body.goformId === 'string' ? body.goformId : '';
  if (!ALLOWED_ZLT_GOFORMS.has(goformId)) {
    res.status(400).json({ok: false, error: 'Unsupported ZLT command.'});
    return;
  }

  const safeParams: Record<string, string> = {};
  if (body.params && typeof body.params === 'object') {
    for (const [k, v] of Object.entries(body.params)) {
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        safeParams[k] = String(v);
      }
    }
  }

  const result = await zltBridge.sendCommand(goformId, safeParams);
  if (!result.ok) {
    res.status(502).json({ok: false, error: result.error});
    return;
  }
  res.json({ok: true});
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
