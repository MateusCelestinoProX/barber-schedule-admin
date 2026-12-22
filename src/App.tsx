import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { CheckCircle2, ExternalLink, Eye, EyeOff, Lock, LogOut, RefreshCw, Scissors, Search, XCircle } from 'lucide-react';

interface BookingRow { id: string; guest_name: string; guest_phone: string; service_name: string; start_at: string; status: string; notes: string; }
interface LeadRow { id: string; name: string; phone: string; service_name: string; preferred_date: string | null; preferred_time: string | null; status: string; notes: string; }

const TENANT_SLUG = "barber-schedule";
const BRAND = "Barber Studio";
const MOCK_EMAIL = "admin@barberstudio.demo";
const MOCK_PASS = "admin123";
const SESSION_KEY = "barber-schedule-admin:session";
const SB_URL = (import.meta.env.VITE_CLIENTS_MINISITES_URL as string | undefined)?.trim() || '';
const SB_KEY = (import.meta.env.VITE_CLIENTS_MINISITES_ANON_KEY as string | undefined)?.trim() || '';
const isSB = Boolean(SB_URL && SB_KEY);
const sb = isSB ? createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

const STATUS_STYLE: Record<string, { label: string; bg: string; color: string; border: string }> = {
  new: { label: 'Novo', bg: 'rgba(56,189,248,0.16)', color: '#7dd3fc', border: 'rgba(56,189,248,0.45)' },
  pending: { label: 'Pendente', bg: 'rgba(245,158,11,0.16)', color: '#fcd34d', border: 'rgba(245,158,11,0.45)' },
  confirmed: { label: 'Confirmado', bg: 'rgba(16,185,129,0.16)', color: '#6ee7b7', border: 'rgba(16,185,129,0.45)' },
  completed: { label: 'Concluído', bg: 'rgba(139,92,246,0.16)', color: '#c4b5fd', border: 'rgba(139,92,246,0.45)' },
  cancelled: { label: 'Cancelado', bg: 'rgba(239,68,68,0.14)', color: '#fca5a5', border: 'rgba(239,68,68,0.42)' },
};

function seedBookings(): BookingRow[] {
  const base = new Date(Date.now() + 86400000);
  return ([{"id":"b-1","guest_name":"Rafael Mendes","guest_phone":"31998120011","service_name":"Corte Degradê","offsetH":10,"offsetM":0,"status":"pending","notes":"Degradê baixo na régua"},{"id":"b-2","guest_name":"Lucas Andrade","guest_phone":"31997441122","service_name":"Corte + Barba","offsetH":14,"offsetM":30,"status":"confirmed","notes":"Toalha quente"},{"id":"b-3","guest_name":"Diego Lima","guest_phone":"31996108899","service_name":"Freestyle & Navalhado","offsetH":17,"offsetM":0,"status":"pending","notes":"Risco geométrico lateral"}]).map((b) => {
    const d = new Date(base);
    d.setHours(b.offsetH, b.offsetM, 0, 0);
    return { id: b.id, guest_name: b.guest_name, guest_phone: b.guest_phone, service_name: b.service_name, start_at: d.toISOString(), status: b.status, notes: b.notes };
  });
}

function seedLeads(): LeadRow[] {
  const dateStr = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  return ([{"id":"l-1","name":"Thiago Martins","phone":"31994001122","service_name":"Corte + Barba","preferred_time":"15:00","status":"new","notes":"Primeira visita pelo Instagram"}]).map((l) => ({ ...l, preferred_date: dateStr }));
}

export default function App() {
  const [email, setEmail] = useState(MOCK_EMAIL);
  const [password, setPassword] = useState(MOCK_PASS);
  const [showPass, setShowPass] = useState(false);
  const [sessionEmail, setSessionEmail] = useState<string | null>(() => {
    try { return window.sessionStorage.getItem(SESSION_KEY); } catch { return null; }
  });
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [tab, setTab] = useState<'bookings' | 'leads'>('bookings');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [leads, setLeads] = useState<LeadRow[]>([]);

  useEffect(() => {
    document.title = sessionEmail ? `${BRAND} · Painel Admin` : 'Admin Login';
  }, [sessionEmail]);

  useEffect(() => {
    if (!sb) return;
    void sb.auth.getSession().then(({ data }) => { if (data.session?.user?.email) setSessionEmail(data.session.user.email); });
    const { data: sub } = sb.auth.onAuthStateChange((_ev, sess) => { if (sess?.user?.email) setSessionEmail(sess.user.email); });
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadData = useCallback(async () => {
    if (!sessionEmail) return;
    if (!sb || !isSB) {
      setBookings(seedBookings());
      setLeads(seedLeads());
      return;
    }
    setLoading(true);
    try {
      const [bRes, lRes] = await Promise.all([
        sb.from('minisite_bookings').select('*').eq('tenant_slug', TENANT_SLUG).order('start_at', { ascending: false }).limit(200),
        sb.from('minisite_leads').select('*').eq('tenant_slug', TENANT_SLUG).order('created_at', { ascending: false }).limit(200),
      ]);
      if (!bRes.error && bRes.data) setBookings(bRes.data as BookingRow[]);
      if (!lRes.error && lRes.data) setLeads(lRes.data as LeadRow[]);
    } finally {
      setLoading(false);
    }
  }, [sessionEmail]);

  useEffect(() => { void loadData(); }, [loadData]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthErr(null);
    const em = email.trim();
    if (sb && isSB) {
      const { error } = await sb.auth.signInWithPassword({ email: em, password });
      if (error) setAuthErr('Credenciais inválidas.');
      else setSessionEmail(em);
      setAuthBusy(false);
      return;
    }
    if (em === MOCK_EMAIL && password === MOCK_PASS) {
      try { window.sessionStorage.setItem(SESSION_KEY, em); } catch {}
      setSessionEmail(em);
    } else {
      setAuthErr('E-mail ou senha incorretos.');
    }
    setAuthBusy(false);
  }

  function handleLogout() {
    if (sb && isSB) void sb.auth.signOut();
    try { window.sessionStorage.removeItem(SESSION_KEY); } catch {}
    setSessionEmail(null);
    setBookings([]);
    setLeads([]);
  }

  async function setRowStatus(table: 'minisite_bookings' | 'minisite_leads', id: string, status: string) {
    if (!sb || !isSB) {
      if (table === 'minisite_bookings') setBookings((p) => p.map((r) => (r.id === id ? { ...r, status } : r)));
      else setLeads((p) => p.map((r) => (r.id === id ? { ...r, status } : r)));
      return;
    }
    const { error } = await sb.from(table).update({ status }).eq('id', id).eq('tenant_slug', TENANT_SLUG);
    if (!error) void loadData();
  }

  const q = query.trim().toLowerCase();
  const fBookings = useMemo(() => bookings.filter((b) => (statusFilter === 'all' || b.status === statusFilter) && (!q || `${b.guest_name} ${b.guest_phone} ${b.service_name}`.toLowerCase().includes(q))), [bookings, statusFilter, q]);
  const fLeads = useMemo(() => leads.filter((l) => (statusFilter === 'all' || l.status === statusFilter) && (!q || `${l.name} ${l.phone} ${l.service_name} ${l.notes}`.toLowerCase().includes(q))), [leads, statusFilter, q]);

  return (
    <div>
      <div className="ambient-stage" />
      <div className="ambient-grid" />
      <div className="app-container">
        {!sessionEmail ? (
          <div className="mcp-login-stage">
            <form onSubmit={handleLogin} className="mcp-login-glass">
              <div className="mcp-login-icon"><Lock size={20} /></div>
              <h1 className="mcp-login-title">Admin Login</h1>
              <div className="field">
                <label htmlFor="admin-email">E-mail</label>
                <input id="admin-email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="admin-pass">Senha</label>
                <div style={{ position: 'relative' }}>
                  <input id="admin-pass" type={showPass ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ paddingRight: 42 }} />
                  <button type="button" aria-label={showPass ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShowPass((v) => !v)} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'inline-flex', padding: 4 }}>
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              {authErr && <div className="err-banner">{authErr}</div>}
              <button type="submit" className="btn-primary" disabled={authBusy} style={{ marginTop: 6 }}>{authBusy ? 'Entrando...' : 'Entrar'}</button>
            </form>
          </div>
        ) : (
          <div className="admin-wrap">
            <div className="glass-box" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ width: 42, height: 42, borderRadius: 12, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'var(--accent-soft)', border: '1px solid var(--accent)', color: '#fff' }}>
                  <Scissors size={18} />
                </span>
                <div>
                  <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 22 }}>{BRAND}</h1>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{sessionEmail}{!isSB ? ' · demo' : ''}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a href="https://barber-studio-schedule.vercel.app/" target="_blank" rel="noopener noreferrer" className="btn-ghost"><ExternalLink size={14} /> Site</a>
                <a href="https://clients-minisites-booking.vercel.app/book/barber-schedule" target="_blank" rel="noopener noreferrer" className="btn-ghost"><ExternalLink size={14} /> Agenda</a>
                <button type="button" className="btn-ghost" onClick={() => void loadData()} disabled={loading}><RefreshCw size={14} /> Atualizar</button>
                <button type="button" className="btn-ghost" onClick={handleLogout}><LogOut size={14} /> Sair</button>
              </div>
            </div>

            <div className="kpi-grid">
              <div className="kpi-card"><div className="kpi-label">Agendamentos</div><div className="kpi-value">{bookings.length}</div></div>
              <div className="kpi-card"><div className="kpi-label">Pendentes</div><div className="kpi-value" style={{ color: '#fcd34d' }}>{bookings.filter((b) => b.status === 'pending').length}</div></div>
              <div className="kpi-card"><div className="kpi-label">Confirmados</div><div className="kpi-value" style={{ color: '#6ee7b7' }}>{bookings.filter((b) => b.status === 'confirmed').length}</div></div>
              <div className="kpi-card"><div className="kpi-label">Leads</div><div className="kpi-value" style={{ color: '#7dd3fc' }}>{leads.length}</div></div>
            </div>

            <div className="glass-box" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className={`pill-link ${tab === 'bookings' ? 'is-active' : ''}`} onClick={() => setTab('bookings')}>Agendamentos ({bookings.length})</button>
                  <button type="button" className={`pill-link ${tab === 'leads' ? 'is-active' : ''}`} onClick={() => setTab('leads')}>Leads ({leads.length})</button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <div style={{ position: 'relative' }}>
                    <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-muted)' }} />
                    <input type="search" placeholder="Buscar..." value={query} onChange={(e) => setQuery(e.target.value)} style={{ padding: '8px 12px 8px 32px', borderRadius: 10, background: 'rgba(9,11,18,0.85)', border: '1px solid var(--glass-border-strong)', color: '#fff', fontSize: 13, outline: 'none' }} />
                  </div>
                  <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: '8px 12px', borderRadius: 10, background: 'rgba(9,11,18,0.85)', border: '1px solid var(--glass-border-strong)', color: '#fff', fontSize: 13 }}>
                    <option value="all">Todos</option>
                    <option value="new">Novo</option>
                    <option value="pending">Pendente</option>
                    <option value="confirmed">Confirmado</option>
                    <option value="cancelled">Cancelado</option>
                  </select>
                </div>
              </div>

              {tab === 'bookings' ? (
                fBookings.length === 0 ? <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Nenhum agendamento encontrado.</p> : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {fBookings.map((b) => {
                      const st = STATUS_STYLE[b.status] ?? STATUS_STYLE.pending;
                      return (
                        <div key={b.id} className="row-card">
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 14.5, color: '#fff' }}>{b.guest_name} <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>· {b.service_name}</span></div>
                            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>{new Date(b.start_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · {b.guest_phone}{b.notes ? ` · ${b.notes}` : ''}</div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span className="status-badge" style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}` }}>{st.label}</span>
                            <button type="button" className="icon-btn" title="Confirmar" onClick={() => void setRowStatus('minisite_bookings', b.id, 'confirmed')}><CheckCircle2 size={15} /></button>
                            <button type="button" className="icon-btn" title="Cancelar" onClick={() => void setRowStatus('minisite_bookings', b.id, 'cancelled')}><XCircle size={15} /></button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                fLeads.length === 0 ? <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Nenhum lead encontrado.</p> : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {fLeads.map((l) => {
                      const st = STATUS_STYLE[l.status] ?? STATUS_STYLE.new;
                      return (
                        <div key={l.id} className="row-card">
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 14.5, color: '#fff' }}>{l.name} <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>· {l.service_name}</span></div>
                            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>{l.phone}{l.preferred_date ? ` · ${l.preferred_date} ${l.preferred_time || ''}` : ''}{l.notes ? ` · ${l.notes}` : ''}</div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span className="status-badge" style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}` }}>{st.label}</span>
                            <button type="button" className="icon-btn" title="Confirmar" onClick={() => void setRowStatus('minisite_leads', l.id, 'confirmed')}><CheckCircle2 size={15} /></button>
                            <button type="button" className="icon-btn" title="Cancelar" onClick={() => void setRowStatus('minisite_leads', l.id, 'cancelled')}><XCircle size={15} /></button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
