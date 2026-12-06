import { searchAliExpress } from './aliexpress.js';
import { searchCJ } from './cj.js';
import { searchBigBuy } from './bigbuy.js';
import { searchSpocket } from './spocket.js';
import { searchGeneric } from './generic.js';

export async function searchProducts({ source, query, url, limit = 20, connector }) {
  switch (source) {
    case 'aliexpress':
      return searchAliExpress({ query, url, limit, connector });
    case 'cj':
      return searchCJ({ query, url, limit, connector });
    case 'bigbuy':
      return searchBigBuy({ query, url, limit, connector });
    case 'spocket':
      return searchSpocket({ query, url, limit, connector });
    case 'generic':
    case 'url':
    default:
      return searchGeneric({ query, url, limit, connector });
  }
}

export function normalizeProduct(p) {
  const images = Array.isArray(p.images) ? p.images.filter(Boolean) : (p.image ? [p.image] : []);
  return {
    source: p.source || 'generic',
    sourceProductId: p.sourceProductId || p.id || '',
    sourceUrl: p.sourceUrl || p.url || '',
    title: p.title || 'Untitled product',
    description: p.description || '',
    price: p.price != null ? Number(p.price) : null,
    compareAtPrice: p.compareAtPrice != null ? Number(p.compareAtPrice) : null,
    currency: p.currency || 'EUR',
    images,
    variants: Array.isArray(p.variants) ? p.variants : [],
    tags: Array.isArray(p.tags) ? p.tags : (p.tags ? String(p.tags).split(',').map(s => s.trim()).filter(Boolean) : []),
    supplierName: p.supplierName || p.source || '',
    shippingInfo: p.shippingInfo || '',
    raw: p.raw || p,
  };
}
