import express from 'express';
import { shopify, registerWebhooks, verifyShopParam } from '../shopify.js';
import { upsertShop, getShop, logUsage } from '../db.js';
import { config } from '../config.js';

const router = express.Router();

// Start OAuth install
router.get('/', async (req, res) => {
  try {
    const shop = req.query.shop;
    if (!verifyShopParam(shop)) {
      return res.status(400).send('Missing or invalid ?shop=your-store.myshopify.com');
    }

    const existing = await getShop(shop);
    if (existing && existing.accessToken && existing.isActive) {
      // Already installed, go to app
      const host = req.query.host;
      const redirect = host
        ? `/?shop=${encodeURIComponent(shop)}&host=${encodeURIComponent(host)}`
        : `/?shop=${encodeURIComponent(shop)}`;
      return res.redirect(redirect);
    }

    return await shopify.auth.begin({
      shop,
      callbackPath: '/auth/callback',
      isOnline: false,
      rawRequest: req,
      rawResponse: res,
    });
  } catch (e) {
    console.error('Auth begin error', e);
    res.status(500).send(`Auth error: ${e.message}`);
  }
});

// OAuth callback
router.get('/callback', async (req, res) => {
  try {
    const callback = await shopify.auth.callback({
      rawRequest: req,
      rawResponse: res,
    });

    const { session } = callback;
    const shopDomain = session.shop;

    const shop = await upsertShop(shopDomain, {
      accessToken: session.accessToken,
      scope: session.scope,
      installedAt: new Date(),
      isActive: true,
      uninstalledAt: null,
    });

    await logUsage({ shopId: shop.id, type: 'install', meta: { shopDomain } });

    // Register webhooks (best effort)
    try {
      await registerWebhooks(session);
    } catch (e) {
      console.warn('Webhook registration issue:', e.message);
    }

    const host = req.query.host;
    // Redirect to embedded app home
    const redirectUrl = `/?shop=${encodeURIComponent(shopDomain)}${host ? `&host=${encodeURIComponent(host)}` : ''}`;
    return res.redirect(redirectUrl);
  } catch (e) {
    console.error('Auth callback error', e);
    res.status(500).send(`Auth callback error: ${e.message}`);
  }
});

// Simple status endpoint
router.get('/status', async (req, res) => {
  const shop = req.query.shop;
  if (!verifyShopParam(shop)) return res.status(400).json({ ok: false, error: 'Invalid shop' });
  const record = await getShop(shop);
  res.json({ ok: true, installed: !!(record && record.accessToken && record.isActive), shop: record ? { shopDomain: record.shopDomain, plan: record.plan, isActive: record.isActive } : null });
});

export default router;
