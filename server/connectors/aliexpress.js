import { searchGeneric } from './generic.js';

/**
 * AliExpress connector (lightweight).
 * - If a URL is provided: fetch/parse that product page.
 * - If query is provided: return search URL helpers + attempt lightweight fetch of search page.
 * For full AliExpress API access you need official affiliate/API credentials; this connector
 * supports URL import and manual search-link workflow without paid keys.
 */
export async function searchAliExpress({ query, url, limit = 20 }) {
  if (url) {
    const items = await searchGeneric({ url, limit: 1 });
    return items.map(p => ({ ...p, source: 'aliexpress', supplierName: 'AliExpress' }));
  }

  const q = (query || '').trim();
  if (!q) return [];

  // Provide actionable search results (no paid API required)
  const searchUrl = `https://www.aliexpress.com/wholesale?SearchText=${encodeURIComponent(q)}`;
  const euUrls = [
    { label: 'Spanje', url: `https://www.aliexpress.com/wholesale?SearchText=${encodeURIComponent(q)}&shipFromCountry=ES` },
    { label: 'Frankrijk', url: `https://www.aliexpress.com/wholesale?SearchText=${encodeURIComponent(q)}&shipFromCountry=FR` },
    { label: 'Polen', url: `https://www.aliexpress.com/wholesale?SearchText=${encodeURIComponent(q)}&shipFromCountry=PL` },
  ];

  return [{
    source: 'aliexpress',
    sourceProductId: `search_${q}`,
    sourceUrl: searchUrl,
    title: `AliExpress zoekresultaten: "${q}"`,
    description: `Geen betaalde AliExpress API key nodig. Open de zoeklink, kies een product met EU-warehouse (Spain/France/Poland), kopieer de product-URL en plak die hier bij "Import via URL".\n\nEU-snelle links:\n${euUrls.map(e => `- ${e.label}: ${e.url}`).join('\n')}`,
    price: null,
    currency: 'EUR',
    images: [],
    supplierName: 'AliExpress',
    shippingInfo: 'Kies Ship From: Spain/France/Poland/Germany voor 3-7 werkdagen EU.',
    raw: { searchUrl, euUrls },
  }];
}
