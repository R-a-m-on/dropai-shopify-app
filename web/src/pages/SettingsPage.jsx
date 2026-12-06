import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function SettingsPage({ me, onSaved }) {
  const [form, setForm] = useState({ aiProvider:'openai', aiApiKey:'', aiModel:'gpt-4o-mini', aiBaseUrl:'https://api.openai.com/v1' });
  const [connectors, setConnectors] = useState([]);
  const [links, setLinks] = useState({});
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (me?.shop) {
      setForm(f => ({ ...f, aiProvider: me.shop.aiProvider || f.aiProvider, aiModel: me.shop.aiModel || f.aiModel, aiBaseUrl: me.shop.aiBaseUrl || f.aiBaseUrl }));
    }
  }, [me]);

  useEffect(() => { (async()=>{
    try { const d = await api('/api/connectors'); setConnectors(d.connectors||[]); 
      const map = {}; (d.linked||[]).forEach(l => map[l.supplier]=l); setLinks(map);
    } catch(e){ setMsg(e.message); }
  })(); }, []);

  async function saveAI(e) {
    e.preventDefault();
    setMsg('');
    try {
      await api('/api/settings', { method:'POST', body: form });
      setMsg('✅ AI instellingen opgeslagen.');
      const data = await api('/api/me');
      onSaved?.(data);
    } catch (e) { setMsg(e.message); }
  }

  async function saveConnector(supplier) {
    const v = links[supplier] || {};
    try {
      await api('/api/connectors/save', { method:'POST', body: { supplier, name: supplier, apiKey: v.apiKey||'', apiSecret: v.apiSecret||'', accessToken: v.accessToken||'', enabled: true } });
      setMsg(`✅ ${supplier} opgeslagen.`);
    } catch (e) { setMsg(e.message); }
  }

  return (
    <div className="grid grid-2">
      <div className="card">
        <h2>AI instellingen (gratis met eigen key)</h2>
        <p className="muted">Plak je eigen API key. Werkt met OpenAI-compatible providers (OpenAI, Groq, OpenRouter, lokale endpoint, etc.). Key wordt per shop opgeslagen.</p>
        <form className="stack" onSubmit={saveAI} style={{marginTop:16}}>
          <div className="field">
            <label>Provider</label>
            <select value={form.aiProvider} onChange={e=>setForm({...form, aiProvider:e.target.value})}>
              <option value="openai">OpenAI-compatible</option>
            </select>
          </div>
          <div className="field">
            <label>AI API Key</label>
            <input type="password" value={form.aiApiKey} onChange={e=>setForm({...form, aiApiKey:e.target.value})} placeholder="sk-..." />
          </div>
          <div className="field">
            <label>Model</label>
            <input value={form.aiModel} onChange={e=>setForm({...form, aiModel:e.target.value})} placeholder="gpt-4o-mini" />
          </div>
          <div className="field">
            <label>Base URL</label>
            <input value={form.aiBaseUrl} onChange={e=>setForm({...form, aiBaseUrl:e.target.value})} placeholder="https://api.openai.com/v1" />
          </div>
          <div className="row">
            <button className="btn" type="submit">Opslaan</button>
            {me?.shop?.hasAiKey && <span className="pill ok">Key ingesteld</span>}
          </div>
        </form>
      </div>

      <div className="card">
        <h2>Connectors (leveranciers/webshops)</h2>
        <p className="muted">Koppel leveranciers. AliExpress en Generic werken zonder key (URL-import). CJ/BigBuy/Spocket kunnen een key gebruiken.</p>
        <div className="stack" style={{marginTop:16}}>
          {connectors.map(c => (
            <div key={c.id} style={{border:'1px solid var(--line)', borderRadius:10, padding:14}}>
              <div className="row" style={{justifyContent:'space-between'}}>
                <div>
                  <strong>{c.name}</strong>
                  <div className="muted" style={{fontSize:12}}>{c.note}</div>
                </div>
                <span className={links[c.id]?.hasApiKey ? 'pill ok' : 'pill'}>{links[c.id]?.hasApiKey ? 'Gekoppeld' : (c.needsKey ? 'Key nodig' : 'Geen key nodig')}</span>
              </div>
              {c.needsKey && (
                <div className="stack" style={{marginTop:12}}>
                  <div className="field">
                    <label>API key / token</label>
                    <input type="password" value={links[c.id]?.apiKey || ''} onChange={e=>setLinks({...links, [c.id]:{...(links[c.id]||{}), apiKey:e.target.value}})} placeholder="Plak API key" />
                  </div>
                  <div className="row">
                    <button className="btn btn-small" onClick={()=>saveConnector(c.id)}>Opslaan</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
        {msg && <p style={{marginTop:12}} className={msg.startsWith('✅') ? 'success' : 'error'}>{msg}</p>}
      </div>
    </div>
  );
}
