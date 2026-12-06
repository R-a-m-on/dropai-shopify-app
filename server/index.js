import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import helmet from 'helmet';
import morgan from 'morgan';
import cors from 'cors';
import { config, assertConfig } from './config.js';
import { prisma, getOrCreateAppConfig } from './db.js';
import authRoutes from './routes/auth.js';
import apiRoutes from './routes/api.js';
import webhookRoutes from './routes/webhooks.js';
import billingRoutes from './routes/billing.js';
import devAdminRoutes from './routes/devAdmin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.join(__dirname, '..');

const app = express();

// Behind tunnel/proxy (Cloudflare/ngrok/Render)
app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: false, // embedded app / dev admin needs relaxed CSP for simplicity
  crossOriginEmbedderPolicy: false,
}));
app.use(compression());
app.use(morgan('tiny'));
app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser(config.sessionSecret));

// Webhooks need raw body for HMAC verification
app.use('/webhooks', express.raw({ type: 'application/json' }), webhookRoutes);

// JSON for rest
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Health
app.get('/health', (_req, res) => res.json({ ok: true, app: config.appName }));

// Auth routes (Shopify OAuth)
app.use('/auth', authRoutes);
app.use('/api/auth', authRoutes); // alias

// Billing
app.use('/billing', billingRoutes);

// API
app.use('/api', apiRoutes);

// Dev admin
app.use('/api/dev-admin', devAdminRoutes);
app.use('/dev-admin', express.static(path.join(rootDir, 'dev-admin')));

// Embedded web frontend
const webDist = path.join(rootDir, 'web', 'dist');
app.use(express.static(webDist));

// Fallback to embedded app (let frontend handle routing)
app.get('*', (req, res) => {
  // If request is for an API/webhook path that wasn't matched, 404 JSON
  if (req.path.startsWith('/api') || req.path.startsWith('/webhooks')) {
    return res.status(404).json({ error: 'Not found' });
  }
  // If dev-admin path
  if (req.path.startsWith('/dev-admin')) {
    return res.sendFile(path.join(rootDir, 'dev-admin', 'index.html'));
  }
  return res.sendFile(path.join(webDist, 'index.html'), (err) => {
    if (err) {
      res.status(200).send(`DropAI backend draait. Bouw de frontend met: cd web && npm install && npm run build. Of open /dev-admin`);
    }
  });
});

async function start() {
  const missing = assertConfig();
  if (missing.length) {
    console.warn('⚠️  Ontbrekende env vars:', missing.join(', '));
    console.warn('Vul .env in. Server start toch voor dev-admin.');
  }

  await getOrCreateAppConfig({
    appName: config.appName,
    versionName: '1.0.0',
    appUrl: config.appUrl,
    embedded: config.shopify.embedded,
    payoutProvider: config.payout.provider,
    payoutPaypalEmail: config.payout.paypalEmail,
    payoutStripeAccount: config.payout.stripeAccount,
  });

  app.listen(config.port, () => {
    console.log(`\n${config.appName} draait op http://localhost:${config.port}`);
    console.log(`App URL: ${config.appUrl || '(zet APP_URL in .env)'}`);
    console.log(`Dev admin: http://localhost:${config.port}/dev-admin`);
  });
}

start().catch((e) => {
  console.error('Failed to start', e);
  process.exit(1);
});
