import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Dashboard({ me }) {
  const [stats, setStats] = useState({ products: 0, orders: 0 });

  useEffect(() => {
    (async () => {
      try {
        const [p, o] = await Promise.all([api('/api/products'), api('/api/orders')]);
        setStats({ products: (p.items || []).length, orders: (o.orders || []).length, pushed: (p.items || []).filter(x => x.status === 'pushed').length });
      } catch {}
    })();
  }, []);

  return (
    <div className="grid" style={{gap: 18}}>
      <div className="grid grid-4">
        <div className="card"><div className="muted">Shop</div><div className="stat" style={{fontSize:20}}>{me?.shop?.shopDomain}</div></div>
        <div className="card"><div className="muted">Plan</div><div className="stat">{me?.shop?.plan}</div></div>
        <div className="card"><div className="muted">Geïmporteerde producten</div><div className="stat">{stats.products}</div></div>
        <div className="card"><div className="muted">Orders</div><div className="stat">{stats.orders}</div></div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h2>Snel starten</h2>
          <div className="stack">
            <div className="muted">1. Ga naar <strong>Settings / AI</strong> en plak je AI API key (optioneel).</div>
            <div className="muted">2. Ga naar <strong>Importeren</strong> en plak een AliExpress/EU product-URL of feed.</div>
            <div className="muted">3. Selecteer producten → <strong>AI herschrijven</strong> → <strong>Push naar Shopify</strong>.</div>
            <div className="muted">4. Orders komen binnen op <strong>Orders</strong> (webhook) en kun je afhandelen.</div>
          </div>
        </div>
        <div className="card">
          <h2>Status</h2>
          <div className="stack">
            <div>AI: <span className={me?.shop?.hasAiKey ? 'pill ok' : 'pill warn'}>{me?.shop?.hasAiKey ? 'Ingesteld' : 'Geen key (lokaal fallback)'}</span></div>
            <div>Billing: <span className="pill">{me?.app?.forceFreeMode ? 'Force free mode' : 'Actief'}</span></div>
            <div className="muted">Tip: voor EU-snelle levering kies producten met <strong>EU-warehouse</strong> (Spanje/Polen/Frankrijk/Duitsland).</div>
          </div>
        </div>
      </div>
    </div>
  );
}
