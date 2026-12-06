import React, { useEffect, useState } from 'react';
import { Routes, Route, NavLink, useLocation } from 'react-router-dom';
import Dashboard from './pages/Dashboard.jsx';
import ImportPage from './pages/ImportPage.jsx';
import ProductsPage from './pages/ProductsPage.jsx';
import OrdersPage from './pages/OrdersPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import BillingPage from './pages/BillingPage.jsx';
import { api, getShop, setShop } from './api.js';

export default function App() {
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shop = params.get('shop');
    if (shop) setShop(shop);
  }, [location.search]);

  useEffect(() => {
    (async () => {
      try {
        const shop = getShop();
        if (!shop) {
          setError('Open de app via Shopify of voeg ?shop=jouw-store.myshopify.com toe aan de URL.');
          setLoading(false);
          return;
        }
        const data = await api('/api/me');
        setMe(data);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const shop = getShop();

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">D</div>
          <div>
            <div className="brand-name">DropAI</div>
            <div className="brand-sub">Dropshipping importer</div>
          </div>
        </div>

        <nav className="nav">
          <NavLink to={`/${location.search}`} end className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'}>Dashboard</NavLink>
          <NavLink to={`/import${location.search}`} className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'}>Importeren</NavLink>
          <NavLink to={`/products${location.search}`} className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'}>Producten</NavLink>
          <NavLink to={`/orders${location.search}`} className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'}>Orders</NavLink>
          <NavLink to={`/settings${location.search}`} className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'}>Settings / AI</NavLink>
          <NavLink to={`/billing${location.search}`} className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'}>Abonnement</NavLink>
        </nav>

        <div className="sidebar-foot">
          <div className="shop-pill">{shop || 'Geen shop'}</div>
          <div className="plan-pill">Plan: {me?.shop?.plan || '...'}</div>
          {me?.app?.forceFreeMode && <div className="free-pill">Alles gratis modus</div>}
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h1 className="page-title">DropAI</h1>
            <p className="page-sub">Importeer, herschrijf met AI, push naar Shopify.</p>
          </div>
          <div className="topbar-right">
            <a className="btn btn-ghost" href={`/dev-admin`} target="_blank" rel="noreferrer">Dev Admin</a>
          </div>
        </header>

        {loading && <div className="card">Laden...</div>}
        {error && <div className="card error-card">
          <strong>Let op:</strong> {error}
          {shop && <div style={{marginTop:12}}><a className="btn" href={`/auth?shop=${encodeURIComponent(shop)}`} target="_top">Installeer / Verbind app</a></div>}
        </div>}

        {!loading && !error && (
          <Routes>
            <Route path="/" element={<Dashboard me={me} />} />
            <Route path="/import" element={<ImportPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/settings" element={<SettingsPage me={me} onSaved={setMe} />} />
            <Route path="/billing" element={<BillingPage me={me} />} />
          </Routes>
        )}
      </main>
    </div>
  );
}
