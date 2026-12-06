import '@shopify/shopify-api/adapters/node';
import { shopifyApi, LATEST_API_VERSION, Session } from '@shopify/shopify-api';
import { restResources } from '@shopify/shopify-api/rest/admin/2024-10';
import { config } from './config.js';
import { prisma, upsertShop, getShop, logUsage } from './db.js';

export const shopify = shopifyApi({
  apiKey: config.shopify.apiKey,
  apiSecretKey: config.shopify.apiSecret,
  scopes: config.shopify.scopes,
  hostName: config.appUrl.replace(/^https?:\/\//, ''),
  hostScheme: config.appUrl.startsWith('https') ? 'https' : 'http',
  apiVersion: config.shopify.apiVersion || LATEST_API_VERSION,
  isEmbeddedApp: config.shopify.embedded,
  // restResources,
});

export function buildSession(shop) {
  return new Session({
    id: `offline_${shop.shopDomain}`,
    shop: shop.shopDomain,
    state: 'offline',
    isOnline: false,
    accessToken: shop.accessToken,
    scope: shop.scope || config.shopify.scopes.join(','),
  });
}

export async function getSessionFromShop(shopDomain) {
  const shop = await getShop(shopDomain);
  if (!shop || !shop.accessToken) return null;
  return buildSession(shop);
}

export async function registerWebhooks(session) {
  const host = config.appUrl;
  const topics = [
    { topic: 'ORDERS_CREATE', path: '/webhooks/orders-create' },
    { topic: 'APP_UNINSTALLED', path: '/webhooks/app-uninstalled' },
    { topic: 'CUSTOMERS_DATA_REQUEST', path: '/webhooks/gdpr/customers-data-request' },
    { topic: 'CUSTOMERS_REDACT', path: '/webhooks/gdpr/customers-redact' },
    { topic: 'SHOP_REDACT', path: '/webhooks/gdpr/shop-redact' },
  ];

  const client = new shopify.clients.Graphql({ session });
  for (const t of topics) {
    const callbackUrl = `${host}${t.path}`;
    const mutation = `#graphql
      mutation webhookSubscriptionCreate($topic: WebhookSubscriptionTopic!, $webhookSubscription: WebhookSubscriptionInput!) {
        webhookSubscriptionCreate(topic: $topic, webhookSubscription: $webhookSubscription) {
          webhookSubscription { id topic endpoint { __typename ... on WebhookHttpEndpoint { callbackUrl } } }
          userErrors { field message }
        }
      }`;
    try {
      const res = await client.request(mutation, {
        variables: {
          topic: t.topic,
          webhookSubscription: {
            callbackUrl,
            format: 'JSON',
          },
        },
      });
      const errs = res?.data?.webhookSubscriptionCreate?.userErrors || [];
      if (errs.length) {
        console.warn('Webhook register warning', t.topic, errs);
      } else {
        console.log('Webhook registered', t.topic, callbackUrl);
      }
    } catch (e) {
      console.warn('Webhook register failed', t.topic, e.message);
    }
  }
}

export async function ensureActiveSubscription(shop) {
  // Placeholder: actual check is done via billing route.
  return shop;
}

export function verifyShopParam(shop) {
  if (!shop) return false;
  return /^[a-zA-Z0-9][a-zA-Z0-9\-]*\.myshopify\.com$/.test(shop);
}
