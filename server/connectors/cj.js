import fetch from 'node-fetch';

/**
 * CJ Dropshipping connector.
 * Requires API key/token (CJ Access Token). 
 * Docs-style: CJ provides product list/search endpoints; implementation uses a generic
 * API call pattern and falls back to helpful message when key missing.
 */
export async function searchCJ({ query, url, limit = 20, connector }) {
  const token = connector?.accessToken || connector?.apiKey || '';
  if (url) {
    return [{
      source: 'cj',
      sourceProductId: url,
      sourceUrl: url,
      title: `CJ product (URL)`,
      description: 'Plak CJ product details via API of gebruik Generic import. Voeg CJ token toe in Connectors voor automatische zoek.',
      price: null,
      currency: 'EUR',
      images: [],
      supplierName: 'CJ Dropshipping',
      shippingInfo: 'Controleer EU warehouse in CJ.',
      raw: { url }
    }];
  }

  if (!token) {
    return [{
      source: 'cj',
      sourceProductId: 'cj-setup',
      sourceUrl: 'https://cjdropshipping.com',
      title: 'CJ Dropshipping: API key nodig',
      description: 'Ga naar Connectors → CJ Dropshipping en plak je CJ Access Token/API key. Daarna kun je hier zoeken. (CJ heeft beperkte sourcing requests in gratis plan; gebruik AliExpress/Generic als alternatief.)',
      price: null,
      currency: 'EUR',
      images: [],
      supplierName: 'CJ Dropshipping',
      shippingInfo: 'EU warehouse mogelijk, check per product.',
      raw: { needsKey: true }
    }];
  }

  try {
    // CJ API v2 style endpoint (may vary by account); best-effort call.
    const endpoint = `https://developers.cjdropshipping.com/api2.0/v1/product/list?pageNum=1&pageSize=${Math.min(limit,50)}&productNameEn=${encodeURIComponent(query || '')}`;
    const res = await fetch(endpoint, {
      headers: { 'CJ-Access-Token': token, 'Content-Type': 'application/json' }
    });
    const data = await res.json().catch(() => ({}));
    const list = data?.data?.list || data?.data?.content || data?.list || [];
    if (!Array.isArray(list) || list.length === 0) {
      return [{
        source: 'cj',
        sourceProductId: 'cj-empty',
        sourceUrl: 'https://cjdropshipping.com',
        title: `CJ: geen resultaten voor "${query}"`,
        description: 'Geen resultaten via API. Controleer je token of probeer een andere zoekterm (Engels).',
        price: null, currency: 'EUR', images: [], supplierName: 'CJ Dropshipping', shippingInfo: '', raw: data
      }];
    }
    return list.slice(0, limit).map(p => ({
      source: 'cj',
      sourceProductId: p.pid || p.productId || p.id,
      sourceUrl: p.productUrl || `https://cjdropshipping.com/product/${p.pid || p.productId || ''}.html`,
      title: p.productNameEn || p.productName || p.nameEn || 'CJ Product',
      description: p.description || p.sellPoint || '',
      price: num(p.sellPrice || p.discountPrice || p.nowPrice),
      currency: p.currency || 'USD',
      images: [p.productImage, ...(p.productImageList || [])].filter(Boolean),
      variants: (p.variants || []).map(v => ({ title: v.variantNameEn || v.variantSku, price: num(v.variantSellPrice), sku: v.variantSku })),
      supplierName: 'CJ Dropshipping',
      shippingInfo: p.deliveryCycle ? `Levering: ${p.deliveryCycle}` : 'Check EU warehouse',
      raw: p,
    }));
  } catch (e) {
    return [{ source:'cj', sourceProductId:'cj-error', sourceUrl:'', title:'CJ API fout', description:e.message, price:null, currency:'EUR', images:[], supplierName:'CJ Dropshipping', shippingInfo:'', raw:{error:e.message} }];
  }
}
function num(v){ const n=Number(v); return Number.isFinite(n)?n:null; }
