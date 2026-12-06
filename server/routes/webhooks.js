import express from 'express';
import crypto from 'crypto';
import { config } from '../config.js';
import { prisma, getShop, logUsage } from '../db.js';

const router = express.Router();

function verifyShopifyWebhook(req) {
  const hmac = req.get('X-Shopify-Hmac-Sha256');
  const rawBody = req.body; // buffer (express.raw)
  if (!hmac || !rawBody) return false;
  const digest = crypto
    .createHmac('sha256', config.shopify.apiSecret)
    .update(rawBody)
    .digest('base64');
  try {
    return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(hmac));
  } catch {
    return false;
  }
}

function parseBody(req) {
  try {
    return JSON.parse(req.body.toString('utf8'));
  } catch {
    return {};
  }
}

router.post('/orders-create', async (req, res) => {
  if (!verifyShopifyWebhook(req)) return res.status(401).send('Invalid HMAC');
  const shopDomain = req.get('X-Shopify-Shop-Domain');
  const topic = req.get('X-Shopify-Topic');
  const payload = parseBody(req);
  console.log('Webhook received', topic, shopDomain, payload?.id);

  try {
    const shop = await getShop(shopDomain);
    if (shop) {
      await prisma.orderMap.upsert({
        where: { id: `order_${shop.id}_${payload.id}` },
        update: {
          shopifyOrderName: payload.name || null,
          status: 'pending',
          customerName: payload?.customer ? `${payload.customer.first_name || ''} ${payload.customer.last_name || ''}`.trim() : null,
          totalPrice: payload?.total_price ? parseFloat(payload.total_price) : null,
          currency: payload?.currency || 'EUR',
          lineItemsJson: JSON.stringify(payload?.line_items || []),
          shippingAddressJson: JSON.stringify(payload?.shipping_address || {}),
        },
        create: {
          id: `order_${shop.id}_${payload.id}`,
          shopId: shop.id,
          shopifyOrderId: String(payload.id),
          shopifyOrderName: payload.name || null,
          status: 'pending',
          customerName: payload?.customer ? `${payload.customer.first_name || ''} ${payload.customer.last_name || ''}`.trim() : null,
          totalPrice: payload?.total_price ? parseFloat(payload.total_price) : null,
          currency: payload?.currency || 'EUR',
          lineItemsJson: JSON.stringify(payload?.line_items || []),
          shippingAddressJson: JSON.stringify(payload?.shipping_address || {}),
        },
      });
      await logUsage({ shopId: shop.id, type: 'order', meta: { shopifyOrderId: payload.id, name: payload.name } });
    }
  } catch (e) {
    console.error('orders-create webhook handler error', e);
  }

  res.status(200).send('ok');
});

router.post('/app-uninstalled', async (req, res) => {
  if (!verifyShopifyWebhook(req)) return res.status(401).send('Invalid HMAC');
  const shopDomain = req.get('X-Shopify-Shop-Domain');
  try {
    const shop = await getShop(shopDomain);
    if (shop) {
      await prisma.shop.update({
        where: { shopDomain },
        data: { isActive: false, accessToken: null, uninstalledAt: new Date() },
      });
      await logUsage({ shopId: shop.id, type: 'uninstall', meta: { shopDomain } });
    }
  } catch (e) {
    console.error('app-uninstalled handler error', e);
  }
  res.status(200).send('ok');
});

// GDPR mandatory endpoints (acknowledge)
router.post('/gdpr/customers-data-request', async (req, res) => {
  if (!verifyShopifyWebhook(req)) return res.status(401).send('Invalid HMAC');
  res.status(200).send('ok');
});
router.post('/gdpr/customers-redact', async (req, res) => {
  if (!verifyShopifyWebhook(req)) return res.status(401).send('Invalid HMAC');
  res.status(200).send('ok');
});
router.post('/gdpr/shop-redact', async (req, res) => {
  if (!verifyShopifyWebhook(req)) return res.status(401).send('Invalid HMAC');
  const payload = parseBody(req);
  const shopDomain = payload?.shop_domain;
  if (shopDomain) {
    try { await prisma.shop.delete({ where: { shopDomain } }); } catch {}
  }
  res.status(200).send('ok');
});

export default router;
