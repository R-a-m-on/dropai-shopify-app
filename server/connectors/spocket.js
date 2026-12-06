import fetch from 'node-fetch';

/**
 * Spocket connector (EU/US suppliers).
 * Requires API token.
 */
export async function searchSpocket({ query, url, limit = 20, connector }) {
  const token = connector?.accessToken || connector?.apiKey || '';
  if (!token) {
    return [{
      source: 'spocket',
      sourceProductId: 'spocket-setup',
      sourceUrl: 'https://www.spocket.co',
      title: 'Spocket: API key nodig',
      description: 'Ga naar Connectors → Spocket en plak je Spocket API token. Spocket heeft EU/US leveranciers.',
      price: null, currency: 'EUR', images: [], supplierName: 'Spocket', shippingInfo: 'EU/US leveranciers', raw: { needsKey: true }
    }];
  }
  try {
    const endpoint = `https://api.spocket.co/api/v1/dropshipping/search?text=${encodeURIComponent(query||'')}&limit=${Math.min(limit,50)}`;
    const res = await fetch(endpoint, { headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } });
    if (!res.ok) throw new Error(`Spocket API ${res.status}`);
    const data = await res.json();
    const list = data?.data || data?.products || [];
    return (Array.isArray(list) ? list : []).slice(0, limit).map(p => ({
      source: 'spocket',
      sourceProductId: p.id || p.listing_id,
      sourceUrl: p.url || '',
      title: p.title || p.name || 'Spocket product',
      description: p.description || '',
      price: num(p.price || p.listing_price),
      currency: p.currency || 'USD',
      images: (p.images || []).map(i => i.src || i.url || i).filter(Boolean),
      variants: [],
      supplierName: 'Spocket',
      shippingInfo: p.shipping_origin || 'EU/US - check per product',
      raw: p,
    }));
  } catch (e) {
    return [{ source:'spocket', sourceProductId:'spocket-error', sourceUrl:'', title:'Spocket API fout', description:e.message, price:null, currency:'EUR', images:[], supplierName:'Spocket', shippingInfo:'', raw:{error:e.message} }];
  }
}
function num(v){ const n=Number(v); return Number.isFinite(n)?n:null; }
