import React, { useState } from 'react';
import { api } from '../api.js';

export default function ImportPage() {
  const [source, setSource] = useState('aliexpress');
  const [query, setQuery] = useState('');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState({});
  const [msg, setMsg] = useState('');

  async function onSearch(e) {
    e.preventDefault();
    setLoading(true); setMsg('');
    try {
      const data = await api('/api/import/search', { method: 'POST', body: { source, query, url, limit: 20 } });
      setResults(data.results || []);
      setSelected({});
      if (!(data.results || []).length) setMsg('Geen resultaten. Plak een product-URL of probeer andere zoekterm.');
    } catch (e) { setMsg(e.message); }
    finally { setLoading(false); }
  }

  function toggle(i) { setSelected(s => ({ ...s, [i]: !s[i] })); }
  function all(v) {
    const n = {}; results.forEach((_, i) => n[i] = v); setSelected(n);
  }

  async function saveSelected() {
    const items = results.filter((_, i) => selected[i]);
    if (!items.length) return setMsg('Selecteer eerst producten.');
    setLoading(true); setMsg('');
    try {
      const data = await api('/api/import/save', { method: 'POST', body: { items } });
      setMsg(`✅ ${data.count} product(en) opgeslagen in Producten.`);
    } catch (e) { setMsg(e.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="grid" style={{gap:18}}>
      <div className="card">
        <h2>Importeren / zoeken</h2>
        <p className="muted">Plak een product-URL (AliExpress/webshop) of gebruik een connector. Tip voor EU: filter op Spain/France/Poland bij AliExpress.</p>
        <form onSubmit={onSearch} className="grid grid-2" style={{marginTop:16}}>
          <div className="field">
            <label>Bron</label>
            <select value={source} onChange={e=>setSource(e.target.value)}>
              <option value="aliexpress">AliExpress (URL/search helper)</option>
              <option value="generic">Generic URL / Feed (CSV/JSON/webshop)</option>
              <option value="cj">CJ Dropshipping (API key nodig)</option>
              <option value="bigbuy">BigBuy EU (API key nodig)</option>
              <option value="spocket">Spocket EU/US (API key nodig)</option>
            </select>
          </div>
          <div className="field">
            <label>Zoekterm (optioneel)</label>
            <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="bv. padel overgrip 12pcs" />
          </div>
          <div className="field" style={{gridColumn:'1 / -1'}}>
            <label>Product URL / Feed URL (aanrader)</label>
            <input value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://www.aliexpress.com/item/... of https://.../feed.json" />
          </div>
          <div className="row" style={{gridColumn:'1 / -1'}}>
            <button className="btn" disabled={loading} type="submit">{loading ? 'Bezig...' : 'Zoek / Haal op'}</button>
            <button type="button" className="btn btn-ghost" onClick={()=>{setUrl(''); setQuery('padel overgrip 12pcs'); setSource('aliexpress');}}>Voorbeeld padel</button>
          </div>
        </form>
        {msg && <p style={{marginTop:12}} className={msg.startsWith('✅') ? 'success' : 'error'}>{msg}</p>}
      </div>

      <div className="card">
        <div className="toolbar">
          <h2 style={{margin:0}}>Resultaten ({results.length})</h2>
          <div className="row">
            <button className="btn btn-ghost btn-small" onClick={()=>all(true)}>Selecteer alles</button>
            <button className="btn btn-ghost btn-small" onClick={()=>all(false)}>Deselecteer</button>
            <button className="btn btn-small" onClick={saveSelected} disabled={loading}>Opslaan als draft</button>
          </div>
        </div>

        <div className="product-grid">
          {results.map((p, i) => (
            <div className="product-card" key={i}>
              <div className="product-img">
                {p.images?.[0] ? <img src={p.images[0]} alt={p.title} /> : <div className="muted">Geen afbeelding</div>}
              </div>
              <div className="product-body">
                <label className="checkrow">
                  <input type="checkbox" checked={!!selected[i]} onChange={()=>toggle(i)} />
                  <span className="muted">Selecteer</span>
                </label>
                <div className="product-title">{p.title}</div>
                <div className="product-meta">{p.supplierName || p.source} {p.price != null ? `· ${p.price} ${p.currency || ''}` : ''}</div>
                <div className="product-meta">{p.shippingInfo || ''}</div>
                {p.sourceUrl && <a className="muted" href={p.sourceUrl} target="_blank" rel="noreferrer" style={{fontSize:12, textDecoration:'underline'}}>Bron openen</a>}
              </div>
            </div>
          ))}
        </div>
        {!results.length && <p className="muted">Nog geen resultaten. Tip: plak een AliExpress product-URL (EU-warehouse) voor de beste import.</p>}
      </div>
    </div>
  );
}
