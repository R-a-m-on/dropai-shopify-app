export function getShop() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shop') || localStorage.getItem('dropai_shop') || '';
}
export function getHost() {
  const params = new URLSearchParams(window.location.search);
  return params.get('host') || '';
}

export function setShop(shop) {
  if (shop) localStorage.setItem('dropai_shop', shop);
}

export async function api(path, options = {}) {
  const shop = getShop();
  const url = new URL(path, window.location.origin);
  if (shop && !url.searchParams.get('shop')) url.searchParams.set('shop', shop);
  const host = getHost();
  if (host && !url.searchParams.get('host')) url.searchParams.set('host', host);

  const res = await fetch(url.toString(), {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
    body: options.body && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
