import express from 'express';
import { prisma, getShop, getOrCreateAppConfig, logUsage } from '../db.js';
import { getSessionFromShop } from '../shopify.js';
import { config } from '../config.js';
import { shopify } from '../shopify.js';
import { searchProducts, normalizeProduct } from '../connectors/index.js';
import { rewriteProductWithAI } from '../services/ai.js';

const router = express.Router();

function requireShop(req, res, next) {
  const shop = req.query.shop || req.body.shop || req.headers['x-shop-domain'];
  if (!shop) return res.status(400).json({ ok: false, error: 'Missing shop parameter' });
  req.shopDomain = shop;
  next();
}

router.use(requireShop);

// GET /api/me
router.get('/me', async (req, res) => {
  const shop = await getShop(req.shopDomain);
  const appConfig = await getOrCreateAppConfig();
  if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
  res.json({
    ok: true,
    shop: {
      shopDomain: shop.shopDomain,
      plan: shop.plan,
      billingStatus: shop.billingStatus,
      isActive: shop.isActive,
      aiProvider: shop.aiProvider,
      aiModel: shop.aiModel,
      aiBaseUrl: shop.aiBaseUrl,
      hasAiKey: !!shop.aiApiKey,
    },
    app: {
      name: appConfig.appName,
      forceFreeMode: appConfig.forceFreeMode || !appConfig.billingEnabled,
      aiEnabled: appConfig.aiEnabled,
    },
  });
});

// POST /api/settings (save AI settings per shop)
router.post('/settings', async (req, res) => {
  const { aiProvider, aiApiKey, aiModel, aiBaseUrl } = req.body || {};
  const shop = await getShop(req.shopDomain);
  if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
  const updated = await prisma.shop.update({
    where: { shopDomain: req.shopDomain },
    data: {
      aiProvider: aiProvider ?? shop.aiProvider,
      aiApiKey: aiApiKey ?? shop.aiApiKey,
      aiModel: aiModel ?? shop.aiModel,
      aiBaseUrl: aiBaseUrl ?? shop.aiBaseUrl,
    },
  });
  res.json({ ok: true, shop: { aiProvider: updated.aiProvider, aiModel: updated.aiModel, aiBaseUrl: updated.aiBaseUrl, hasAiKey: !!updated.aiApiKey } });
});

// GET /api/connectors
router.get('/connectors', async (req, res) => {
  const shop = await getShop(req.shopDomain);
  if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
  const links = await prisma.supplierLink.findMany({ where: { shopId: shop.id } });
  res.json({
    ok: true,
    connectors: [
      { id: 'aliexpress', name: 'AliExpress', type: 'marketplace', needsKey: false, note: 'Import via URL of zoekterm (scrape-safe light). Beste voor EU-leveranciers.' },
      { id: 'cj', name: 'CJ Dropshipping', type: 'dropshipping', needsKey: true, note: 'API key/token nodig. Goed voor sourcing.' },
      { id: 'bigbuy', name: 'BigBuy (EU)', type: 'wholesale-eu', needsKey: true, note: 'EU warehouse. API key nodig.' },
      { id: 'spocket', name: 'Spocket (EU/US)', type: 'dropshipping', needsKey: true, note: 'EU/US leveranciers. API key nodig.' },
      { id: 'generic', name: 'Generic URL/Feed (CSV/JSON)', type: 'generic', needsKey: false, note: 'Plak product-URLs of een feed URL. Werkt met elke webshop.' },
    ],
    linked: links.map(l => ({ supplier: l.supplier, name: l.name, enabled: l.enabled, hasApiKey: !!l.apiKey, hasApiSecret: !!l.apiSecret })),
  });
});

// POST /api/connectors/save
router.post('/connectors/save', async (req, res) => {
  const shop = await getShop(req.shopDomain);
  if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
  const { supplier, name, apiKey, apiSecret, accessToken, enabled, extra } = req.body || {};
  if (!supplier) return res.status(400).json({ ok: false, error: 'supplier required' });
  const link = await prisma.supplierLink.upsert({
    where: { shopId_supplier: { shopId: shop.id, supplier } },
    update: { name, apiKey, apiSecret, accessToken, enabled: enabled !== false, extraJson: JSON.stringify(extra || {}) },
    create: { shopId: shop.id, supplier, name, apiKey, apiSecret, accessToken, enabled: enabled !== false, extraJson: JSON.stringify(extra || {}) },
  });
  res.json({ ok: true, link: { supplier: link.supplier, enabled: link.enabled } });
});

// POST /api/import/search  { source, query, url, limit }
router.post('/import/search', async (req, res) => {
  try {
    const shop = await getShop(req.shopDomain);
    if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
    const { source = 'generic', query = '', url = '', limit = 20 } = req.body || {};
    const link = await prisma.supplierLink.findUnique({ where: { shopId_supplier: { shopId: shop.id, supplier: source } } }).catch(() => null);
    const results = await searchProducts({ source, query, url, limit, connector: link });
    res.json({ ok: true, results });
  } catch (e) {
    console.error('search error', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

// POST /api/import/save  { items: [...] }  (save to ImportedProduct drafts)
router.post('/import/save', async (req, res) => {
  try {
    const shop = await getShop(req.shopDomain);
    if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    if (!items.length) return res.status(400).json({ ok: false, error: 'No items provided' });

    const created = [];
    for (const item of items) {
      const p = normalizeProduct(item);
      const row = await prisma.importedProduct.create({
        data: {
          shopId: shop.id,
          source: p.source,
          sourceProductId: p.sourceProductId,
          sourceUrl: p.sourceUrl,
          title: p.title,
          description: p.description,
          price: p.price,
          compareAtPrice: p.compareAtPrice,
          currency: p.currency || 'EUR',
          imagesJson: JSON.stringify(p.images || []),
          variantsJson: JSON.stringify(p.variants || []),
          tags: (p.tags || []).join(', '),
          supplierName: p.supplierName,
          shippingInfo: p.shippingInfo,
          rawJson: JSON.stringify(p.raw || {}),
          status: 'draft',
        },
      });
      created.push(row);
    }
    await logUsage({ shopId: shop.id, type: 'import', meta: { count: created.length } });
    res.json({ ok: true, count: created.length, items: created });
  } catch (e) {
    console.error('import save error', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

// GET /api/products (drafts/imported)
router.get('/products', async (req, res) => {
  const shop = await getShop(req.shopDomain);
  if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
  const items = await prisma.importedProduct.findMany({ where: { shopId: shop.id }, orderBy: { createdAt: 'desc' }, take: 200 });
  res.json({ ok: true, items: items.map(mapProductRow) });
});

function mapProductRow(r) {
  return {
    ...r,
    images: safeJson(r.imagesJson, []),
    variants: safeJson(r.variantsJson, []),
    raw: undefined,
  };
}
function safeJson(s, fallback) { try { return JSON.parse(s || ''); } catch { return fallback; } }

// DELETE /api/products/:id
router.delete('/products/:id', async (req, res) => {
  const shop = await getShop(req.shopDomain);
  if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
  await prisma.importedProduct.deleteMany({ where: { id: req.params.id, shopId: shop.id } });
  res.json({ ok: true });
});

// POST /api/products/bulk-delete { ids: [] }
router.post('/products/bulk-delete', async (req, res) => {
  const shop = await getShop(req.shopDomain);
  if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
  const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
  await prisma.importedProduct.deleteMany({ where: { id: { in: ids }, shopId: shop.id } });
  res.json({ ok: true, deleted: ids.length });
});

// POST /api/products/:id/ai-rewrite
router.post('/products/:id/ai-rewrite', async (req, res) => {
  try {
    const shop = await getShop(req.shopDomain);
    if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
    const product = await prisma.importedProduct.findFirst({ where: { id: req.params.id, shopId: shop.id } });
    if (!product) return res.status(404).json({ ok: false, error: 'Product not found' });

    const appConfig = await getOrCreateAppConfig();
    if (!appConfig.aiEnabled) return res.status(400).json({ ok: false, error: 'AI is uitgeschakeld door admin' });

    const rewritten = await rewriteProductWithAI({
      product: mapProductRow(product),
      tone: req.body?.tone || 'sportief, kort, Nederlands (jij-vorm)',
      apiKey: shop.aiApiKey || config.ai.apiKey,
      baseUrl: shop.aiBaseUrl || config.ai.baseUrl,
      model: shop.aiModel || config.ai.model,
      provider: shop.aiProvider || config.ai.provider,
    });

    const updated = await prisma.importedProduct.update({
      where: { id: product.id },
      data: {
        title: rewritten.title || product.title,
        description: rewritten.description || product.description,
        tags: rewritten.tags ? rewritten.tags.join(', ') : product.tags,
      },
    });
    await logUsage({ shopId: shop.id, type: 'ai', meta: { productId: product.id } });
    res.json({ ok: true, product: mapProductRow(updated), ai: rewritten });
  } catch (e) {
    console.error('ai rewrite error', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

// POST /api/products/bulk-ai-rewrite { ids: [], tone }
router.post('/products/bulk-ai-rewrite', async (req, res) => {
  try {
    const shop = await getShop(req.shopDomain);
    if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
    const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
    const tone = req.body.tone || 'sportief, kort, Nederlands (jij-vorm)';
    const appConfig = await getOrCreateAppConfig();
    if (!appConfig.aiEnabled) return res.status(400).json({ ok: false, error: 'AI is uitgeschakeld door admin' });
    const products = await prisma.importedProduct.findMany({ where: { shopId: shop.id, id: { in: ids } } });

    const results = [];
    for (const product of products) {
      try {
        const rewritten = await rewriteProductWithAI({
          product: mapProductRow(product),
          tone,
          apiKey: shop.aiApiKey || config.ai.apiKey,
          baseUrl: shop.aiBaseUrl || config.ai.baseUrl,
          model: shop.aiModel || config.ai.model,
          provider: shop.aiProvider || config.ai.provider,
        });
        const updated = await prisma.importedProduct.update({
          where: { id: product.id },
          data: {
            title: rewritten.title || product.title,
            description: rewritten.description || product.description,
            tags: rewritten.tags ? rewritten.tags.join(', ') : product.tags,
          },
        });
        results.push({ id: product.id, ok: true, title: updated.title });
      } catch (err) {
        results.push({ id: product.id, ok: false, error: err.message });
      }
    }
    await logUsage({ shopId: shop.id, type: 'ai', meta: { bulk: true, count: results.length } });
    res.json({ ok: true, results });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// POST /api/products/:id/push  (push to Shopify)
router.post('/products/:id/push', async (req, res) => {
  try {
    const shop = await getShop(req.shopDomain);
    if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
    const product = await prisma.importedProduct.findFirst({ where: { id: req.params.id, shopId: shop.id } });
    if (!product) return res.status(404).json({ ok: false, error: 'Product not found' });

    const session = await getSessionFromShop(req.shopDomain);
    if (!session) return res.status(400).json({ ok: false, error: 'No Shopify session/token' });

    const payload = buildShopifyProductPayload(mapProductRow(product), req.body || {});
    const client = new shopify.clients.Rest({ session });
    const result = await client.post({ path: 'products', data: { product: payload } });
    const shopifyProduct = result?.body?.product;

    const updated = await prisma.importedProduct.update({
      where: { id: product.id },
      data: { status: 'pushed', shopifyProductId: String(shopifyProduct?.id || ''), shopifyHandle: shopifyProduct?.handle || null, pushedAt: new Date() },
    });
    await logUsage({ shopId: shop.id, type: 'push', meta: { productId: product.id, shopifyProductId: shopifyProduct?.id } });
    res.json({ ok: true, product: mapProductRow(updated), shopifyProduct });
  } catch (e) {
    console.error('push error', e);
    res.status(500).json({ ok: false, error: e.message, details: e?.response?.body || null });
  }
});

// POST /api/products/bulk-push { ids: [] }
router.post('/products/bulk-push', async (req, res) => {
  try {
    const shop = await getShop(req.shopDomain);
    if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
    const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
    const products = await prisma.importedProduct.findMany({ where: { shopId: shop.id, id: { in: ids } } });
    const session = await getSessionFromShop(req.shopDomain);
    if (!session) return res.status(400).json({ ok: false, error: 'No Shopify session/token' });
    const client = new shopify.clients.Rest({ session });

    const results = [];
    for (const product of products) {
      try {
        const payload = buildShopifyProductPayload(mapProductRow(product), req.body.settings || {});
        const result = await client.post({ path: 'products', data: { product: payload } });
        const shopifyProduct = result?.body?.product;
        await prisma.importedProduct.update({
          where: { id: product.id },
          data: { status: 'pushed', shopifyProductId: String(shopifyProduct?.id || ''), shopifyHandle: shopifyProduct?.handle || null, pushedAt: new Date() },
        });
        results.push({ id: product.id, ok: true, shopifyProductId: shopifyProduct?.id });
      } catch (err) {
        await prisma.importedProduct.update({ where: { id: product.id }, data: { status: 'error' } }).catch(() => {});
        results.push({ id: product.id, ok: false, error: err.message });
      }
    }
    await logUsage({ shopId: shop.id, type: 'push', meta: { bulk: true, count: results.length } });
    res.json({ ok: true, results });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

function buildShopifyProductPayload(p, opts = {}) {
  const marginMultiplier = opts.marginMultiplier ? parseFloat(opts.marginMultiplier) : null;
  const fixedPrice = opts.price ? parseFloat(opts.price) : null;
  const price = fixedPrice || (marginMultiplier && p.price ? (p.price * marginMultiplier).toFixed(2) : (p.price || 0));
  const images = (p.images || []).slice(0, 8).map((src) => ({ src }));
  const variants = (p.variants && p.variants.length ? p.variants : [{ title: 'Default Title', price, sku: p.sourceProductId || '' }]).map(v => ({
    title: v.title || 'Default Title',
    price: v.price || price,
    sku: v.sku || p.sourceProductId || '',
    requires_shipping: true,
    inventory_management: 'shopify',
    inventory_policy: 'deny',
  }));

  return {
    title: p.title,
    body_html: p.description || '',
    vendor: opts.vendor || p.supplierName || 'DropAI',
    product_type: opts.productType || 'Dropshipping',
    tags: p.tags || '',
    status: opts.publish ? 'active' : 'draft',
    images,
    variants,
  };
}

// GET /api/orders
router.get('/orders', async (req, res) => {
  const shop = await getShop(req.shopDomain);
  if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
  const orders = await prisma.orderMap.findMany({ where: { shopId: shop.id }, orderBy: { createdAt: 'desc' }, take: 200 });
  res.json({ ok: true, orders: orders.map(o => ({ ...o, lineItems: safeJson(o.lineItemsJson, []), shippingAddress: safeJson(o.shippingAddressJson, {}) })) });
});

// POST /api/orders/:id/fulfill  (mark fulfilled in Shopify + save tracking)
router.post('/orders/:id/fulfill', async (req, res) => {
  try {
    const shop = await getShop(req.shopDomain);
    if (!shop) return res.status(404).json({ ok: false, error: 'Shop not installed' });
    const order = await prisma.orderMap.findFirst({ where: { id: req.params.id, shopId: shop.id } });
    if (!order) return res.status(404).json({ ok: false, error: 'Order not found' });

    const { trackingNumber, trackingUrl, carrier, supplierOrderId } = req.body || {};
    const session = await getSessionFromShop(req.shopDomain);
    if (!session) return res.status(400).json({ ok: false, error: 'No Shopify session/token' });
    const client = new shopify.clients.Rest({ session });

    // Create fulfillment (simple approach)
    let fulfillmentResult = null;
    try {
      // Get fulfillments/orders info
      const fo = await client.get({ path: `orders/${order.shopifyOrderId}/fulfillment_orders` });
      const fulfillmentOrders = fo?.body?.fulfillment_orders || [];
      if (fulfillmentOrders.length) {
        const lineItemsByFulfillmentOrder = fulfillmentOrders.map(foi => ({ fulfillment_order_id: foi.id }));
        fulfillmentResult = await client.post({
          path: 'fulfillments',
          data: {
            fulfillment: {
              line_items_by_fulfillment_order: lineItemsByFulfillmentOrder,
              tracking_info: {
                number: trackingNumber || undefined,
                url: trackingUrl || undefined,
                company: carrier || undefined,
              },
              notify_customer: true,
            },
          },
        });
      }
    } catch (err) {
      console.warn('Fulfillment API fallback/error:', err.message);
      // fallback: just mark status locally
    }

    const updated = await prisma.orderMap.update({
      where: { id: order.id },
      data: {
        status: 'fulfilled',
        trackingNumber: trackingNumber || order.trackingNumber,
        trackingUrl: trackingUrl || order.trackingUrl,
        carrier: carrier || order.carrier,
        supplierOrderId: supplierOrderId || order.supplierOrderId,
      },
    });

    res.json({ ok: true, order: updated, fulfillment: fulfillmentResult?.body || null });
  } catch (e) {
    console.error('fulfill error', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

export default router;
