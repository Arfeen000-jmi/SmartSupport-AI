'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';

const demo = { name: 'Demo Customer', email: 'customer@example.com', role: 'customer' };
const agents = ['Alex Morgan', 'Sam Taylor', 'Jordan Lee', 'Unassigned'];
const pill = value => `pill ${String(value).toLowerCase().replaceAll(' ', '-')}`;
function date(value) { return new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); }

export default function Home() {
  const [identity, setIdentity] = useState(demo);
  const [token, setToken] = useState('');
  const [tickets, setTickets] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [tab, setTab] = useState('overview');
  const [form, setForm] = useState({ title: '', description: '' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState({});

  const load = useCallback(async (t = token, role = identity.role) => {
    if (!t) return;
    try {
      const rows = await api('/tickets', t); setTickets(rows);
      if (role !== 'customer') setAnalytics(await api('/analytics', t));
      else setAnalytics(null);
    } catch (e) { setMessage(e.message); }
  }, [token, identity.role]);

  async function signIn(role = identity.role) {
    setBusy(true); setMessage('');
    try {
      const result = await api('/auth/demo', '', { method: 'POST', body: JSON.stringify({ ...identity, role }) });
      setToken(result.token); setIdentity(result.user); setTab('overview');
      await load(result.token, role);
    } catch (e) { setMessage(e.message); }
    finally { setBusy(false); }
  }
  useEffect(() => { if (token) load(token, identity.role); }, [token, identity.role, load]);

  async function createTicket(e) {
    e.preventDefault(); setBusy(true); setMessage('');
    try {
      await api('/tickets', token, { method: 'POST', body: JSON.stringify({ ...form, customerName: identity.name, customerEmail: identity.email }) });
      setForm({ title: '', description: '' }); setMessage('Ticket created. AI classification and routing completed.'); await load();
    } catch (e) { setMessage(e.message); }
    finally { setBusy(false); }
  }
  async function updateTicket(id, patch) {
    try { await api(`/tickets/${id}`, token, { method: 'PATCH', body: JSON.stringify(patch) }); await load(); }
    catch (e) { setMessage(e.message); }
  }
  async function submitFeedback(id) {
    try { await api(`/tickets/${id}/feedback`, token, { method: 'POST', body: JSON.stringify(feedback[id] || {}) }); setMessage('Thanks for your feedback!'); await load(); }
    catch (e) { setMessage(e.message); }
  }

  const stats = useMemo(() => ({ total: tickets.length, open: tickets.filter(t => t.status === 'Open').length,
    active: tickets.filter(t => t.status === 'In Progress').length,
    overdue: tickets.filter(t => !['Resolved','Closed'].includes(t.status) && new Date(t.slaDeadline) < new Date()).length }), [tickets]);

  return <main className="shell">
    <header className="topbar"><div className="brand"><div className="logo">S</div><div><b>SmartSupport</b><small>AI CUSTOMER SERVICE PLATFORM</small></div></div>
      <div className="userbox"><span>{identity.name}</span><span className="role">{identity.role}</span>{token && <button className="ghost small" onClick={() => { setToken(''); setTickets([]); }}>Sign out</button>}</div>
    </header>
    {!token ? <section className="login card"><div className="eyebrow">WELCOME TO SMARTSUPPORT AI</div><h1>Support that understands<br/>your customers.</h1><p className="muted">Sign in with a demo role to explore ticket automation, agent workflows, and analytics.</p>
      <label>Your name<input value={identity.name} onChange={e => setIdentity({ ...identity, name: e.target.value })}/></label>
      <label>Email<input type="email" value={identity.email} onChange={e => setIdentity({ ...identity, email: e.target.value })}/></label>
      <div className="role-buttons"><button disabled={busy} onClick={() => signIn('customer')}>Continue as customer</button><button className="secondary" disabled={busy} onClick={() => signIn('agent')}>Continue as agent</button><button className="secondary" disabled={busy} onClick={() => signIn('admin')}>Continue as admin</button></div>
      <p className="hint">Demo authentication only — do not use real credentials.</p></section> : <>
      <section className="welcome"><div><div className="eyebrow">{identity.role.toUpperCase()} WORKSPACE</div><h1>{identity.role === 'customer' ? 'How can we help today?' : 'Support operations overview'}</h1><p className="muted">AI-assisted ticket management, from first message to resolution.</p></div>
        {identity.role === 'customer' && <button onClick={() => setTab('new')}>＋ Create a ticket</button>}</section>
      <nav className="tabs"><button className={tab==='overview'?'active':''} onClick={()=>setTab('overview')}>Overview</button>{identity.role==='customer' && <button className={tab==='new'?'active':''} onClick={()=>setTab('new')}>New ticket</button>}<button className={tab==='tickets'?'active':''} onClick={()=>setTab('tickets')}>Tickets</button></nav>
      {message && <div className="notice" role="status">{message}<button onClick={()=>setMessage('')}>×</button></div>}
      {tab==='new' && identity.role==='customer' && <section className="card form-card"><div className="eyebrow">TELL US WHAT HAPPENED</div><h2>Create a support ticket</h2><p className="muted">Our ML service will classify your issue and route it to the right department.</p><form onSubmit={createTicket}>
        <label>Issue title<input required minLength="2" maxLength="160" placeholder="e.g. Payment was deducted twice" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label>
        <label>Describe your issue<textarea required minLength="5" rows="6" placeholder="Explain what happened and what you need help with..." value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
        <button disabled={busy}>{busy?'Submitting...':'Submit ticket and classify with AI'}</button></form></section>}
      {tab==='overview' && <>
        <div className="stats"><Stat label="Total tickets" value={identity.role==='customer'?stats.total:analytics?.total ?? '—'} tone="blue"/><Stat label="Open" value={identity.role==='customer'?stats.open:analytics?.open ?? '—'} tone="amber"/><Stat label="In progress" value={identity.role==='customer'?stats.active:analytics?.inProgress ?? '—'} tone="violet"/><Stat label="SLA overdue" value={identity.role==='customer'?stats.overdue:analytics?.overdue ?? '—'} tone="red"/></div>
        {identity.role!=='customer' && <div className="stats extra"><Stat label="Resolved" value={analytics?.resolved ?? '—'} tone="green"/><Stat label="Avg. resolution" value={analytics?`${analytics.averageResolutionHours}h`:'—'} tone="blue"/><Stat label="Avg. CSAT" value={analytics?.averageRating ? `${analytics.averageRating.toFixed(1)} / 5` : '—'} tone="green"/><Stat label="Feedback received" value={analytics?.feedbackCount ?? '—'} tone="violet"/></div>}
        <section className="card"><div className="section-head"><div><h2>Recent tickets</h2><p className="muted">Latest customer support activity</p></div><button className="ghost" onClick={()=>setTab('tickets')}>View all →</button></div><TicketTable tickets={tickets.slice(0,5)} role={identity.role} updateTicket={updateTicket} feedback={feedback} setFeedback={setFeedback} submitFeedback={submitFeedback}/></section>
        {identity.role!=='customer' && <section className="card"><h2>Tickets by category</h2><div className="category-list">{Object.entries(analytics?.byCategory || {}).sort((a,b)=>b[1]-a[1]).map(([name,count])=><div className="category-row" key={name}><span>{name}</span><div className="bar"><i style={{width:`${Math.max(5,count/Math.max(1,analytics.total)*100)}%`}}/></div><b>{count}</b></div>)}</div></section>}
      </>}
      {tab==='tickets' && <section className="card"><div className="section-head"><div><h2>All tickets</h2><p className="muted">{tickets.length} ticket(s) found</p></div><button className="ghost" onClick={()=>load()}>↻ Refresh</button></div><TicketTable tickets={tickets} role={identity.role} updateTicket={updateTicket} feedback={feedback} setFeedback={setFeedback} submitFeedback={submitFeedback}/></section>}
    </>}
    <footer>SmartSupport AI <span>•</span> Full-stack ML project MVP</footer>
  </main>;
}
function Stat({label,value,tone}) { return <div className="stat card"><div className={`stat-icon ${tone}`}>◈</div><div><div className="stat-value">{value}</div><div className="muted stat-label">{label}</div></div></div>; }
function TicketTable({tickets,role,updateTicket,feedback,setFeedback,submitFeedback}) {
  if (!tickets.length) return <div className="empty">No tickets yet. Create a ticket to see AI classification in action.</div>;
  return <div className="ticket-list">{tickets.map(t=>{const overdue=!['Resolved','Closed'].includes(t.status)&&new Date(t.slaDeadline)<new Date();return <article className="ticket" key={t._id}>
    <div className="ticket-main"><div className="ticket-title"><b>{t.title}</b><span className={pill(t.status)}>{t.status}</span></div><p>{t.description}</p><div className="meta"><span>#{t._id.slice(-6).toUpperCase()}</span><span>{t.category}</span><span>{t.department}</span><span>{t.customerName}</span></div></div>
    <div className="ticket-side"><span className={pill(t.priority)}>{t.priority}</span><span className={pill(t.sentiment)}>{t.sentiment}</span><small className={overdue?'overdue':''}>{overdue?'SLA overdue':'SLA due'}: {date(t.slaDeadline)}</small><small>AI confidence: {Math.round((t.confidence||0)*100)}%</small></div>
    {role!=='customer' && <div className="ticket-actions"><select aria-label="Update status" value={t.status} onChange={e=>updateTicket(t._id,{status:e.target.value})}><option>Open</option><option>In Progress</option><option>Resolved</option><option>Closed</option></select><select aria-label="Assign agent" value={t.assignedAgent} onChange={e=>updateTicket(t._id,{assignedAgent:e.target.value})}>{[...new Set([t.assignedAgent,...agents])].map(a=><option key={a}>{a}</option>)}</select></div>}
    {role==='customer' && ['Resolved','Closed'].includes(t.status) && !t.feedback?.rating && <div className="feedback"><select aria-label="Customer rating" value={feedback[t._id]?.rating||''} onChange={e=>setFeedback({...feedback,[t._id]:{...feedback[t._id],rating:Number(e.target.value)}})}><option value="">Rate support</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n} star{n>1?'s':''}</option>)}</select><input placeholder="Optional comment" value={feedback[t._id]?.comment||''} onChange={e=>setFeedback({...feedback,[t._id]:{...feedback[t._id],comment:e.target.value}})}/><button className="small" disabled={!feedback[t._id]?.rating} onClick={()=>submitFeedback(t._id)}>Send</button></div>}
    {t.feedback?.rating && <small className="muted">Customer rating: {'★'.repeat(t.feedback.rating)}{'☆'.repeat(5-t.feedback.rating)}</small>}
  </article>})}</div>;
}
