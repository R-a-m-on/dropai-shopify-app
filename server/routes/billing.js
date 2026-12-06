import express from 'express';
import { config } from '../config.js';
import { prisma, getShop, getOrCreateAppConfig, logUsage } from '../db.js';
import { shopify, getSessionFromShop } from '../shopify.js';

const router = express.Router();

// GET /billing/plans?shop=...
router.get('/plans', async (req, res) => {
  const appConfig = await getOrCreateAppConfig();
  res.json({
    ok: true,
    forceFreeMode: appConfig.forceFreeMode || !appConfig.billingEnabled,
    plans: [
      { id: 'free', name: appConfig.freePlanName, price: 0, currency: appConfig.currency, features: ['Import producten', 'Bulk push naar Shopify', 'Order mapping', 'Handmatige fulfillment'] },
      { id: 'pro', name: appConfig.proPlanName, price: appConfig.proPrice, currency: appConfig.currency, interval: 'EVERY_30_DAYS', features: ['Alles van Free', 'AI herschrijven (bulk)', 'Hogere importlimieten', 'Prijsregels/marges'] },
      { id: 'business', name: appConfig.businessPlanName, price: appConfig.businessPrice, currency: appConfig.currency, interval: 'EVERY_30_DAYS', features: ['Alles van Pro', 'Onbeperkte imports (fair use)', 'Meerdere leveranciers', 'Prioriteit support'] },
    ],
  });
});

// POST /billing/subscribe { shop, plan }
router.post('/subscribe', async (req, res) => {
  try {
    const { shop, plan } = req.body || {};
    if (!shop) return res.status(400).json({ ok: false, error: 'shop is required' });
    const shopRecord = await getShop(shop);
    if (!shopRecord || !shopRecord.accessToken) return res.status(400).json({ ok: false, error: 'Shop not installed' });

    const appConfig = await getOrCreateAppConfig();

    if (plan === 'free' || appConfig.forceFreeMode || !appConfig.billingEnabled) {
      await prisma.shop.update({ where: { shopDomain: shop }, data: { plan: 'free', billingStatus: 'active' } });
      return res.json({ ok: true, mode: 'free', message: 'Free plan geactiveerd.' });
    }

    const session = await getSessionFromShop(shop);
    const client = new shopify.clients.Graphql({ session });

    const planPrice = plan === 'business' ? appConfig.businessPrice : appConfig.proPrice;
    const planName = plan === 'business' ? appConfig.businessPlanName : appConfig.proPlanName;

    const mutation = `#graphql
      mutation appSubscriptionCreate($name: String!, $returnUrl: URL!, $trialDays: Int, $lineItems: [AppSubscriptionLineItemInput!]!, $test: Boolean) {
        appSubscriptionCreate(name: $name, returnUrl: $returnUrl, trialDays: $trialDays, lineItems: $lineItems, test: $test) {
          confirmationUrl
          appSubscription { id status }
          userErrors { field message }
        }
      }`;

    const returnUrl = `${config.appUrl}/billing/callback?shop=${encodeURIComponent(shop)}&plan=${encodeURIComponent(plan)}`;

    const result = await client.request(mutation, {
      variables: {
        name: `${config.appName} ${planName}`,
        returnUrl,
        trialDays: appConfig.trialDays || 0,
        test: config.env !== 'production',
        lineItems: [
          {
            plan: {
              appRecurringPricingDetails: {
                price: { amount: planPrice, currencyCode: appConfig.currency || 'EUR' },
                interval: 'EVERY_30_DAYS',
              },
            },
          },
        ],
      },
    });

    const payload = result?.data?.appSubscriptionCreate;
    const errs = payload?.userErrors || [];
    if (errs.length) {
      return res.status(400).json({ ok: false, error: errs.map(e => e.message).join('; ') });
    }

    await prisma.shop.update({
      where: { shopDomain: shop },
      data: { billingId: payload?.appSubscription?.id || null, billingStatus: 'pending', plan },
    });
    await logUsage({ shopId: shopRecord.id, type: 'billing', meta: { action: 'subscribe', plan } });

    return res.json({ ok: true, confirmationUrl: payload.confirmationUrl });
  } catch (e) {
    console.error('billing subscribe error', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

// GET /billing/callback
router.get('/callback', async (req, res) => {
  const { shop, plan } = req.query;
  try {
    if (!shop) return res.status(400).send('Missing shop');
    await prisma.shop.update({
      where: { shopDomain: shop },
      data: { plan: plan || 'pro', billingStatus: 'active' },
    });
    const host = req.query.host || '';
    res.redirect(`/?shop=${encodeURIComponent(shop)}${host ? `&host=${encodeURIComponent(host)}` : ''}&billing=success`);
  } catch (e) {
    res.status(500).send(e.message);
  }
});

// GET /billing/status?shop=...
router.get('/status', async (req, res) => {
  const { shop } = req.query;
  if (!shop) return res.status(400).json({ ok: false, error: 'shop required' });
  const shopRecord = await getShop(shop);
  if (!shopRecord) return res.status(404).json({ ok: false, error: 'not found' });
  const appConfig = await getOrCreateAppConfig();
  res.json({
    ok: true,
    plan: shopRecord.plan,
    billingStatus: shopRecord.billingStatus,
    forceFreeMode: appConfig.forceFreeMode || !appConfig.billingEnabled,
  });
});

export default router;
