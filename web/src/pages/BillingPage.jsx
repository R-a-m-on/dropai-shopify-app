import React, { useEffect, useState } from 'react';
import { getShop } from '../api.js';

async function billingApi(path, options = {}) {
  const shop = getShop();
  const url = new URL(path, window.location.origin);
  if (shop && !url.searchParams.get('shop')) url.searchParams.set('shop', shop);
  const res = await fetch(url.toString(), {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
    body: options.body && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export default function BillingPage({ me }) {
  const [plans, setPlans] = useState([]);
  const [status, setStatus] = useState(null);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { (async()=>{
    try {
      const [p, s] = await Promise.all([billingApi('/billing/plans'), billingApi('/billing/status')]);
      setPlans(p.plans || []);
      setStatus(s);
    } catch (e) { setMsg(e.message); }
  })(); }, []);

  async function choose(plan) {
    setLoading(true); setMsg('');
    try {
      const shop = getShop();
      const r = await billingApi('/billing/subscribe', { method:'POST', body:{ shop, plan } });
      if (r.confirmationUrl) {
        window.top.location.href = r.confirmationUrl;
        return;
      }
      setMsg('✅ ' + (r.message || 'Plan geactiveerd.'));
      const s = await billingApi('/billing/status');
      setStatus(s);
    } catch (e) { setMsg(e.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="grid" style={{gap:18}}>
      <div className="card">
        <h2>Abonnement</h2>
        <p className="muted">Free modus is beschikbaar. Betalende plannen lopen via Shopify Billing (of force-free door admin).</p>
        <div className="row" style={{marginTop:10}}>
          <span className="pill">Huidig plan: {status?.plan || me?.shop?.plan || '...'}</span>
          {status?.forceFreeMode && <span className="pill ok">Force free mode aan</span>}
        </div>
        {msg && <p style={{marginTop:10}} className={msg.startsWith('✅') ? 'success' : 'error'}>{msg}</p>}
      </div>

      <div className="grid grid-4" style={{gridTemplateColumns:'repeat(3,minmax(0,1fr))'}}>
        {plans.map(p => (
          <div className="card" key={p.id} style={{borderColor: status?.plan === p.id ? '#6d8a3a' : 'var(--line)'}}>
            <div className="muted" style={{textTransform:'uppercase', fontSize:12, letterSpacing:'.05em'}}>{p.id}</div>
            <h3 style={{marginTop:8}}>{p.name}</h3>
            <div className="stat" style={{fontSize:34}}>€{p.price}<span style={{fontSize:14, color:'var(--muted)', fontWeight:500}}>{p.price ? '/maand' : ''}</span></div>
            <div className="stack" style={{margin:'16px 0'}}>
              {(p.features||[]).map((f,i)=><div key={i} className="muted">• {f}</div>)}
            </div>
            <button className="btn" disabled={loading || status?.plan === p.id} onClick={()=>choose(p.id)}>
              {status?.plan === p.id ? 'Actief' : (p.price === 0 ? 'Gebruik gratis' : 'Kies plan')}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
