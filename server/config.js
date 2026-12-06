import dotenv from 'dotenv';
dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  appName: process.env.APP_NAME || 'DropAI',
  appUrl: (process.env.APP_URL || '').replace(/\/$/, ''),
  allowedRedirectUrls: (process.env.ALLOWED_REDIRECT_URLS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean),
  shopify: {
    apiKey: process.env.SHOPIFY_API_KEY || '',
    apiSecret: process.env.SHOPIFY_API_SECRET || '',
    scopes: (process.env.SHOPIFY_SCOPES || 'read_products,write_products,read_orders,write_orders').split(',').map(s => s.trim()).filter(Boolean),
    apiVersion: process.env.SHOPIFY_API_VERSION || '2026-01',
    embedded: String(process.env.SHOPIFY_APP_EMBEDDED || 'true') === 'true',
  },
  sessionSecret: process.env.SESSION_SECRET || 'dev_secret_change_me',
  devAdminPassword: process.env.DEV_ADMIN_PASSWORD || 'admin',
  ai: {
    provider: process.env.AI_PROVIDER || 'openai',
    apiKey: process.env.AI_API_KEY || '',
    model: process.env.AI_MODEL || 'gpt-4o-mini',
    baseUrl: process.env.AI_BASE_URL || 'https://api.openai.com/v1',
  },
  billing: {
    provider: process.env.BILLING_PROVIDER || 'stripe',
    stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    stripePricePro: process.env.STRIPE_PRICE_PRO_MONTHLY || '',
    stripePriceBusiness: process.env.STRIPE_PRICE_BUSINESS_MONTHLY || '',
    paypalClientId: process.env.PAYPAL_CLIENT_ID || '',
    paypalClientSecret: process.env.PAYPAL_CLIENT_SECRET || '',
  },
  payout: {
    provider: process.env.PAYOUT_PROVIDER || 'paypal',
    paypalEmail: process.env.PAYOUT_PAYPAL_EMAIL || '',
    stripeAccount: process.env.PAYOUT_STRIPE_ACCOUNT || '',
  }
};

export function assertConfig() {
  const missing = [];
  if (!config.shopify.apiKey) missing.push('SHOPIFY_API_KEY');
  if (!config.shopify.apiSecret) missing.push('SHOPIFY_API_SECRET');
  if (!config.appUrl) missing.push('APP_URL');
  return missing;
}
