import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  async function load() {
    setLoading(true);
    try { const d = await api('/api/orders'); setOrders(d.orders || []); }
    catch (e) { setMsg(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function fulfill(id) {
    const trackingNumber = prompt('Tracking nummer (optioneel):') || '';
    const carrier = trackingNumber ? (prompt('Vervoerder (optioneel):') || '') : '';
    try {
      await api(`/api/orders/${id}/fulfill`, { method:'POST', body:{ trackingNumber, carrier } });
      setMsg('✅ Order gemarkeerd als fulfilled.');
      load();
    } catch (e) { setMsg(e.message); }
  }

  return (
    <div className="card">
      <div className="toolbar">
        <div>
          <h2 style={{margin:0}}>Orders</h2>
          <p className="muted" style={{margin:'6px 0 0'}}>Orders komen via Shopify webhook binnen. Fulfill hier (stuurt tracking naar Shopify).</p>
        </div>
        <button className="btn btn-ghost btn-small" onClick={load}>Vernieuwen</button>
      </div>
      {msg && <p className={msg.startsWith('✅') ? 'success' : 'error'}>{msg}</p>}
      <div className="table-wrap">
        <table>
          <thead><tr><th>Order</th><th>Klant</th><th>Totaal</th><th>Status</th><th>Tracking</th><th></th></tr></thead>
          <tbody>
            {orders.map(o => (
              <tr key={o.id}>
                <td><strong>{o.shopifyOrderName || o.shopifyOrderId}</strong></td>
                <td className="muted">{o.customerName || '-'}</td>
                <td>{o.totalPrice != null ? `${o.totalPrice} ${o.currency || ''}` : '-'}</td>
                <td><span className={o.status === 'fulfilled' ? 'pill ok' : 'pill warn'}>{o.status}</span></td>
                <td className="muted">{o.trackingNumber || '-'}</td>
                <td>{o.status !== 'fulfilled' && <button className="btn btn-small" onClick={()=>fulfill(o.id)}>Fulfill</button>}</td>
              </tr>
            ))}
            {!orders.length && !loading && <tr><td colSpan="6" className="muted">Nog geen orders. Zodra een klant bestelt, verschijnt die hier.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
