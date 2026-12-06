import fetch from 'node-fetch';

/**
 * BigBuy (EU wholesale/dropshipping) connector.
 * Requires API key. https://www.bigbuy.eu
 */
export async function searchBigBuy({ query, url, limit = 20, connector }) {
  const apiKey = connector?.apiKey || connector?.accessToken || '';
  if (!apiKey) {
    return [{
      source: 'bigbuy',
      sourceProductId: 'bigbuy-setup',
      sourceUrl: 'https://www.bigbuy.eu',
      title: 'BigBuy: API key nodig',
      description: 'Ga naar Connectors → BigBuy en plak je BigBuy API key. BigBuy is EU-warehouse (snelle levering in EU).',
      price: null, currency: 'EUR', images: [], supplierName: 'BigBuy', shippingInfo: 'EU warehouse', raw: { needsKey: true }
    }];
  }
  try {
    const endpoint = `https://api.bigbuy.eu/rest/catalog/products.json?isoCode=nl&pageSize=${Math.min(limit,50)}&search=${encodeURIComponent(query||'')}`;
    const res = await fetch(endpoint, { headers: { 'Authorization': `Bearer ${apiKey}` } });
    if (!res.ok) throw new Error(`BigBuy API ${res.status}`);
    const list = await res.json();
    const arr = Array.isArray(list) ? list : (list?.results || []);
    return arr.slice(0, limit).map(p => ({
      source: 'bigbuy',
      sourceProductId: p.id || p.sku,
      sourceUrl: p.url || '',
      title: p.name || p.nameEn || 'BigBuy product',
      description: p.description || '',
      price: num(p.wholesalePrice || p.price),
      currency: 'EUR',
      images: (p.images || []).map(i => i.url || i).filter(Boolean),
      variants: [],
      supplierName: 'BigBuy',
      shippingInfo: 'EU warehouse (BigBuy). Levertijd meestal 24/48u - 7 dagen afhankelijk van land.',
      raw: p,
    }));
  } catch (e) {
    return [{ source:'bigbuy', sourceProductId:'bigbuy-error', sourceUrl:'', title:'BigBuy API fout', description:e.message, price:null, currency:'EUR', images:[], supplierName:'BigBuy', shippingInfo:'', raw:{error:e.message} }];
  }
}
function num(v){ const n=Number(v); return Number.isFinite(n)?n:null; }
