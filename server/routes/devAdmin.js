import express from 'express';
import { prisma, getOrCreateAppConfig } from '../db.js';
import { config } from '../config.js';

const router = express.Router();

// Simple password auth (dev-admin)
router.post('/login', (req, res) => {
  const { password } = req.body || {};
  if (!password || password !== config.devAdminPassword) {
    return res.status(401).json({ ok: false, error: 'Onjuist wachtwoord' });
  }
  // signed cookie
  res.cookie('dropai_admin', '1', { httpOnly: true, signed: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 12 });
  res.json({ ok: true });
});

router.post('/logout', (_req, res) => {
  res.clearCookie('dropai_admin');
  res.json({ ok: true });
});

function requireAdmin(req, res, next) {
  if (req.signedCookies?.dropai_admin === '1') return next();
  return res.status(401).json({ ok: false, error: 'Niet ingelogd' });
}

router.get('/me', requireAdmin, (_req, res) => res.json({ ok: true }));

// Stats
router.get('/stats', requireAdmin, async (_req, res) => {
  const [shopCount, activeShops, productCount, pushedCount, orderCount, usageCount] = await Promise.all([
    prisma.shop.count(),
    prisma.shop.count({ where: { isActive: true } }),
    prisma.importedProduct.count(),
    prisma.importedProduct.count({ where: { status: 'pushed' } }),
    prisma.orderMap.count(),
    prisma.usageLog.count(),
  ]);

  const plans = await prisma.shop.groupBy({ by: ['plan'], _count: { plan: true } });
  const recentShops = await prisma.shop.findMany({ orderBy: { createdAt: 'desc' }, take: 20, select: { shopDomain: true, plan: true, billingStatus: true, isActive: true, createdAt: true, installedAt: true } });
  const recentUsage = await prisma.usageLog.findMany({ orderBy: { createdAt: 'desc' }, take: 30 });

  // simple revenue estimate based on active paying plans
  const appConfig = await getOrCreateAppConfig();
  const proCount = plans.find(p => p.plan === 'pro')?._count?.plan || 0;
  const bizCount = plans.find(p => p.plan === 'business')?._count?.plan || 0;
  const mrr = (proCount * appConfig.proPrice) + (bizCount * appConfig.businessPrice);

  res.json({
    ok: true,
    stats: { shopCount, activeShops, productCount, pushedCount, orderCount, usageCount, proCount, bizCount, mrr, currency: appConfig.currency },
    plans,
    recentShops,
    recentUsage: recentUsage.map(u => ({ ...u, meta: safeJson(u.metaJson, {}) })),
  });
});

function safeJson(s, fallback) { try { return JSON.parse(s || ''); } catch { return fallback; } }

// Config
router.get('/config', requireAdmin, async (_req, res) => {
  const cfg = await getOrCreateAppConfig();
  res.json({ ok: true, config: cfg });
});

router.post('/config', requireAdmin, async (req, res) => {
  const allowed = [
    'appName','versionName','appUrl','embedded','billingEnabled','forceFreeMode',
    'freePlanName','proPlanName','businessPlanName','proPrice','businessPrice','currency','trialDays',
    'maxImportsFree','maxImportsPro','maxImportsBusiness','aiEnabled',
    'payoutProvider','payoutPaypalEmail','payoutStripeAccount','payoutBankInfo','supportEmail'
  ];
  const data = {};
  for (const k of allowed) if (k in req.body) data[k] = req.body[k];
  const cfg = await prisma.appConfig.update({ where: { id: 'global' }, data });
  res.json({ ok: true, config: cfg });
});

// Shops list
router.get('/shops', requireAdmin, async (_req, res) => {
  const shops = await prisma.shop.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
  res.json({ ok: true, shops: shops.map(s => ({ ...s, accessToken: s.accessToken ? '***' : null, aiApiKey: s.aiApiKey ? '***' : null })) });
});

router.post('/shops/:shopDomain/plan', requireAdmin, async (req, res) => {
  const { plan } = req.body || {};
  const shop = await prisma.shop.update({ where: { shopDomain: req.params.shopDomain }, data: { plan: plan || 'free', billingStatus: 'active' } });
  res.json({ ok: true, shop: { shopDomain: shop.shopDomain, plan: shop.plan } });
});

export default router;
