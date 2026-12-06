import fetch from 'node-fetch';

/**
 * Rewrite product using an OpenAI-compatible chat completions API.
 * User can supply their own API key/baseUrl/model (free-tier key, local model, Groq, OpenRouter, etc).
 */
export async function rewriteProductWithAI({ product, tone, apiKey, baseUrl, model, provider }) {
  if (!apiKey) {
    // Fallback: basic local cleanup (no external AI)
    return localRewrite(product, tone);
  }

  const url = `${(baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '')}/chat/completions`;
  const system = `Je bent een e-commerce copywriter. Schrijf in het Nederlands, jij-vorm, kort en sportief. Geen poespas. Geef ALLEEN geldig JSON terug.`;
  const user = `Herschrijf dit dropshipping product voor mijn Shopify winkel.
Tone: ${tone}
Geef JSON met velden: title (max 70 tekens), description (HTML, kort, met <p> en <ul><li> bullets), tags (array van 3-6 korte tags), seoTitle, seoDescription.

Product:
Titel: ${product.title || ''}
Beschrijving: ${stripHtml(product.description || '').slice(0, 1500)}
Prijs: ${product.price ?? ''}
Bron: ${product.source || ''}`;

  const body = {
    model: model || 'gpt-4o-mini',
    temperature: 0.7,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ],
    response_format: { type: 'json_object' }
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`AI API fout ${res.status}: ${errText.slice(0, 300)}`);
  }
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || '{}';
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    // try to extract JSON
    const m = content.match(/\{[\s\S]*\}/);
    parsed = m ? JSON.parse(m[0]) : {};
  }

  return {
    title: parsed.title || product.title,
    description: parsed.description || product.description,
    tags: Array.isArray(parsed.tags) ? parsed.tags : (typeof parsed.tags === 'string' ? parsed.tags.split(',').map(s=>s.trim()).filter(Boolean) : []),
    seoTitle: parsed.seoTitle || parsed.title || product.title,
    seoDescription: parsed.seoDescription || '',
  };
}

function localRewrite(product, tone) {
  const title = (product.title || 'Product').replace(/\s+/g, ' ').trim().slice(0, 70);
  const desc = stripHtml(product.description || '').trim();
  const bullets = desc.split(/[.\n]/).map(s => s.trim()).filter(s => s.length > 20).slice(0, 4);
  const description = `<p>${escapeHtml(desc.slice(0, 180) || 'Kwaliteitsproduct voor jouw winkel.')}</p><ul>${(bullets.length ? bullets : ['Goede kwaliteit', 'Snel te bestellen', 'Geschikt voor dagelijks gebruik']).map(b => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`;
  return {
    title,
    description,
    tags: ['dropshipping', 'nieuw', 'shop'],
    seoTitle: title,
    seoDescription: desc.slice(0, 160),
  };
}

function stripHtml(s) { return String(s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); }
function escapeHtml(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
