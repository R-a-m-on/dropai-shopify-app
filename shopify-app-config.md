# Shopify App Config (copy-paste)

Gebruik deze waarden in Shopify Partner Dashboard (Create app manually).

## Velden
- **App name:** `DropAI`
- **Version name:** `1.0.0`
- **App URL:** `https://JOUW-DOMEIN.COM/`
- **Embed app in Shopify admin:** `Yes` (embedded)
- **Use legacy install flow:** `No` (gebruik OAuth / managed install)

## Allowed redirection URL(s)
Plak exact (één per regel):
```text
https://JOUW-DOMEIN.COM/auth/callback
https://JOUW-DOMEIN.COM/auth/shopify/callback
https://JOUW-DOMEIN.COM/api/auth/callback
https://JOUW-DOMEIN.COM/billing/callback
```

## API access scopes
```text
read_products,write_products,read_orders,write_orders,read_inventory,write_inventory,read_fulfillments,write_fulfillments
```

## Webhook API version
```text
2026-01
```

## Webhooks (als je ze handmatig instelt)
| Topic | Endpoint |
|---|---|
| `orders/create` | `https://JOUW-DOMEIN.COM/webhooks/orders-create` |
| `app/uninstalled` | `https://JOUW-DOMEIN.COM/webhooks/app-uninstalled` |
| GDPR `customers/data_request` | `https://JOUW-DOMEIN.COM/webhooks/gdpr/customers-data-request` |
| GDPR `customers/redact` | `https://JOUW-DOMEIN.COM/webhooks/gdpr/customers-redact` |
| GDPR `shop/redact` | `https://JOUW-DOMEIN.COM/webhooks/gdpr/shop-redact` |

> De app registreert webhooks ook automatisch bij installatie (best effort).

## Waar vul je dit in?
- Partner Dashboard → Apps → jouw app → Configuration
- Client ID = `SHOPIFY_API_KEY` in `.env`
- Client secret = `SHOPIFY_API_SECRET` in `.env`
