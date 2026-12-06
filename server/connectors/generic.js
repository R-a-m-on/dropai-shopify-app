import fetch from 'node-fetch';

/**
 * Generic connector:
 * - If url points to JSON feed: parse products
 * - If url points to CSV feed: parse rows
 * - If url is a normal product page: extract basic OG/meta info
 * - If query is a URL: treat as product page
 */
export async function searchGeneric({ query, url, limit = 20 }) {
  const target = (url || '').trim() || ((query || '').startsWith('http') ? query.trim() : '');
  if (!target) {
    return sampleProducts(limit);
  }

  try {
    const res = await fetch(target, {
      headers: { 'user-agent': 'Mozilla/5.0 (DropAI Importer)' },
      redirect: 'follow',
    });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const text = await res.text();

    if (contentType.includes('application/json') || target.endsWith('.json')) {
      const data = JSON.parse(text);
      return parseJsonFeed(data, limit);
    }
    if (contentType.includes('text/csv') || target.endsWith('.csv')) {
      return parseCsvFeed(text, limit);
    }
    // HTML page
    return [parseHtmlProduct(target, text)];
  } catch (e) {
    return [{
      source: 'generic',
      sourceProductId: target,
      sourceUrl: target,
      title: `Geïmporteerd product (${safeHost(target)})`,
      description: `Kon pagina niet volledig lezen (${e.message}). Pas titel/prijs/foto's aan voor je pusht.`,
      price: null,
      currency: 'EUR',
      images: [],
      supplierName: safeHost(target),
      shippingInfo: 'Onbekend - controleer leverancier',
      raw: { error: e.message },
    }];
  }
}

function parseJsonFeed(data, limit) {
  const items = Array.isArray(data) ? data : (Array.isArray(data.products) ? data.products : []);
  return items.slice(0, limit).map((p, i) => ({
    source: 'generic',
    sourceProductId: p.id || p.sku || String(i),
    sourceUrl: p.url || p.link || '',
    title: p.title || p.name || 'Product',
    description: p.description || p.body_html || '',
    price: num(p.price),
    compareAtPrice: num(p.compare_at_price || p.compareAtPrice),
    currency: p.currency || 'EUR',
    images: Array.isArray(p.images) ? p.images.map(x => typeof x === 'string' ? x : x.src).filter(Boolean) : (p.image ? [p.image] : []),
    variants: p.variants || [],
    tags: p.tags || [],
    supplierName: p.vendor || p.supplier || 'Feed',
    shippingInfo: p.shipping || '',
    raw: p,
  }));
}

function parseCsvFeed(csvText, limit) {
  const lines = csvText.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = splitCsvLine(lines[0]).map(h => h.trim().toLowerCase());
  const rows = [];
  for (let i = 1; i < lines.length && rows.length < limit; i++) {
    const cols = splitCsvLine(lines[i]);
    const row = {};
    headers.forEach((h, idx) => row[h] = cols[idx] ?? '');
    rows.push({
      source: 'generic',
      sourceProductId: row.id || row.sku || String(i),
      sourceUrl: row.url || row.link || '',
      title: row.title || row.name || 'Product',
      description: row.description || '',
      price: num(row.price),
      currency: row.currency || 'EUR',
      images: row.image ? [row.image] : (row.images ? row.images.split('|').map(s=>s.trim()).filter(Boolean) : []),
      tags: row.tags ? row.tags.split(',').map(s=>s.trim()) : [],
      supplierName: row.vendor || row.supplier || 'CSV Feed',
      shippingInfo: row.shipping || '',
      raw: row,
    });
  }
  return rows;
}

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === ',' && !inQ) {
      out.push(cur); cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function parseHtmlProduct(url, html) {
  const og = (prop) => {
    const m = html.match(new RegExp(`<meta[^>]+property=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i'))
      || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${prop}["']`, 'i'));
    return m ? decodeHtml(m[1]) : '';
  };
  const metaName = (name) => {
    const m = html.match(new RegExp(`<meta[^>]+name=["']${name}["'][^>]+content=["']([^"']+)["']`, 'i'))
      || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${name}["']`, 'i'));
    return m ? decodeHtml(m[1]) : '';
  };
  const title = og('og:title') || metaName('twitter:title') || (html.match(/<title>([^<]+)<\/title>/i)?.[1] ? decodeHtml(html.match(/<title>([^<]+)<\/title>/i)[1]) : `Product van ${safeHost(url)}`);
  const description = og('og:description') || metaName('description') || '';
  const image = og('og:image') || metaName('twitter:image') || '';
  const priceMatch = html.match(/"price"\s*:\s*"?([0-9]+[\.,]?[0-9]*)"?/i) || html.match(/data-price=["']([0-9]+[\.,]?[0-9]*)["']/i);
  const currencyMatch = html.match(/"priceCurrency"\s*:\s*"([A-Z]{3})"/i);

  return {
    source: 'generic',
    sourceProductId: url,
    sourceUrl: url,
    title: title.trim(),
    description: description.trim(),
    price: priceMatch ? num(priceMatch[1].replace(',', '.')) : null,
    currency: currencyMatch ? currencyMatch[1] : 'EUR',
    images: image ? [image] : [],
    variants: [],
    tags: [],
    supplierName: safeHost(url),
    shippingInfo: 'Controleer levertijd/land bij leverancier (EU aanbevolen).',
    raw: { url },
  };
}

function decodeHtml(s) {
  return String(s)
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
}
function safeHost(url) { try { return new URL(url).hostname; } catch { return 'supplier'; } }
function num(v) { const n = Number(v); return Number.isFinite(n) ? n : null; }

function sampleProducts(limit) {
  const samples = [
    { source:'generic', sourceProductId:'sample-overgrip', sourceUrl:'https://www.aliexpress.com/w/wholesale-padel-overgrip-12pcs.html', title:'Padel Overgrip Set (voorbeeld)', description:'Voorbeelditem. Zoek via AliExpress connector of plak een echte product-URL.', price:3.5, currency:'EUR', images:['/placeholder-product.svg'], supplierName:'AliExpress (voorbeeld)', shippingInfo:'Kies EU-warehouse voor 3-7 werkdagen' },
    { source:'generic', sourceProductId:'sample-pressurizer', sourceUrl:'https://www.aliexpress.com/w/wholesale-padel-ball-pressurizer.html', title:'Padel Ballen Pressurizer (voorbeeld)', description:'Voorbeelditem. Plak een echte URL voor echte import.', price:7.5, currency:'EUR', images:['/placeholder-product.svg'], supplierName:'AliExpress (voorbeeld)', shippingInfo:'Kies EU-warehouse voor 3-7 werkdagen' },
  ];
  return samples.slice(0, limit);
}
