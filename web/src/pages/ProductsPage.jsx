import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function ProductsPage() {
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState({});
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  async function load() {
    setLoading(true);
    try { const d = await api('/api/products'); setItems(d.items || []); }
    catch (e) { setMsg(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  function toggle(id) { setSelected(s => ({ ...s, [id]: !s[id] })); }
  function all(v) { const n={}; items.forEach(i=>n[i.id]=v); setSelected(n); }
  const ids = items.filter(i => selected[i.id]).map(i => i.id);

  async function bulkPush() {
    if (!ids.length) return setMsg('Selecteer producten.');
    setMsg('Pushen naar Shopify...'); setLoading(true);
    try { const r = await api('/api/products/bulk-push', { method:'POST', body:{ ids, settings:{ publish:false } } }); setMsg(`✅ Push klaar: ${r.results.filter(x=>x.ok).length}/${r.results.length} gelukt.`); await load(); }
    catch(e){ setMsg(e.message); } finally { setLoading(false); }
  }
  async function bulkAi() {
    if (!ids.length) return setMsg('Selecteer producten.');
    setMsg('AI herschrijven...'); setLoading(true);
    try { const r = await api('/api/products/bulk-ai-rewrite', { method:'POST', body:{ ids, tone:'sportief, kort, Nederlands (jij-vorm), PadelKits-stijl' } }); setMsg(`✅ AI klaar: ${r.results.filter(x=>x.ok).length}/${r.results.length}.`); await load(); }
    catch(e){ setMsg(e.message); } finally { setLoading(false); }
  }
  async function bulkDelete() {
    if (!ids.length) return setMsg('Selecteer producten.');
    if (!confirm(`Verwijder ${ids.length} product(en)?`)) return;
    setLoading(true);
    try { await api('/api/products/bulk-delete', { method:'POST', body:{ ids } }); setMsg('Verwijderd.'); setSelected({}); await load(); }
    catch(e){ setMsg(e.message); } finally { setLoading(false); }
  }

  return (
    <div className="card">
      <div className="toolbar">
        <div>
          <h2 style={{margin:0}}>Producten (drafts)</h2>
          <p className="muted" style={{margin:'6px 0 0'}}>Selecteer massaal → AI herschrijven → Push naar Shopify.</p>
        </div>
        <div className="row">
          <button className="btn btn-ghost btn-small" onClick={()=>all(true)}>Alles</button>
          <button className="btn btn-ghost btn-small" onClick={()=>all(false)}>Geen</button>
          <button className="btn btn-ghost btn-small" onClick={bulkAi} disabled={loading}>AI herschrijven</button>
          <button className="btn btn-small" onClick={bulkPush} disabled={loading}>Push naar Shopify</button>
          <button className="btn btn-danger btn-small" onClick={bulkDelete} disabled={loading}>Verwijder</button>
        </div>
      </div>
      {msg && <p className={msg.startsWith('✅') ? 'success' : 'error'}>{msg}</p>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th></th><th>Product</th><th>Bron</th><th>Prijs</th><th>Status</th><th>Shopify</th>
            </tr>
          </thead>
          <tbody>
            {items.map(p => (
              <tr key={p.id}>
                <td><input type="checkbox" checked={!!selected[p.id]} onChange={()=>toggle(p.id)} /></td>
                <td>
                  <div style={{fontWeight:600}}>{p.title}</div>
                  <div className="muted" style={{fontSize:12}}>{(p.images||[]).length} afbeeldingen · {(p.tags||'')}</div>
                </td>
                <td><span className="pill">{p.source}</span></td>
                <td>{p.price != null ? `€${Number(p.price).toFixed(2)}` : '-'}</td>
                <td><span className={p.status==='pushed' ? 'pill ok' : 'pill warn'}>{p.status}</span></td>
                <td>{p.shopifyProductId ? <span className="muted">#{p.shopifyProductId}</span> : <span className="muted">-</span>}</td>
              </tr>
            ))}
            {!items.length && !loading && <tr><td colSpan="6" className="muted">Nog geen producten. Ga naar Importeren.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
