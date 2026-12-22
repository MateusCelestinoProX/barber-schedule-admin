import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  List,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { CalendarBoard, type CalendarBooking, type CalViewMode } from './CalendarBoard';

interface LeadRow {
  id: string;
  name: string;
  phone: string;
  service_name: string;
  preferred_date: string | null;
  preferred_time: string | null;
  status: string;
  notes: string;
}

type MainView = CalViewMode | 'list' | 'leads';

const TENANT_SLUG = "barber-schedule";
const BRAND = "Barber Studio";
const AVATAR = "/logo-barber.jpg";
const MOCK_EMAIL = "admin@barberstudio.demo";
const MOCK_PASS = "admin123";
const SESSION_KEY = "barber-schedule-admin:session";
const SB_URL = (import.meta.env.VITE_CLIENTS_MINISITES_URL as string | undefined)?.trim() || '';
const SB_KEY = (import.meta.env.VITE_CLIENTS_MINISITES_ANON_KEY as string | undefined)?.trim() || '';
const isSB = Boolean(SB_URL && SB_KEY);
const sb = isSB ? createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

const STATUS_STYLE: Record<string, { label: string; bg: string; color: string; border: string }> = {
  new: { label: 'Novo', bg: 'rgba(56,189,248,0.18)', color: '#7dd3fc', border: 'rgba(56,189,248,0.5)' },
  pending: { label: 'Pendente', bg: 'rgba(245,158,11,0.18)', color: '#fcd34d', border: 'rgba(245,158,11,0.5)' },
  confirmed: { label: 'Confirmado', bg: 'rgba(16,185,129,0.18)', color: '#6ee7b7', border: 'rgba(16,185,129,0.5)' },
  completed: { label: 'Concluído', bg: 'rgba(139,92,246,0.18)', color: '#c4b5fd', border: 'rgba(139,92,246,0.5)' },
  cancelled: { label: 'Cancelado', bg: 'rgba(239,68,68,0.16)', color: '#fca5a5', border: 'rgba(239,68,68,0.48)' },
};

function seedBookings(): CalendarBooking[] {
  const now = new Date();
  return ([{"id":"b-1","guest_name":"Rafael Mendes","guest_phone":"31998120011","service_name":"Corte Degradê","dayOffset":0,"h":10,"m":0,"dur":45,"status":"confirmed","notes":"Degradê baixo na régua"},{"id":"b-2","guest_name":"Lucas Andrade","guest_phone":"31997441122","service_name":"Corte + Barba","dayOffset":0,"h":14,"m":30,"dur":60,"status":"pending","notes":"Toalha quente"},{"id":"b-3","guest_name":"Diego Lima","guest_phone":"31996108899","service_name":"Freestyle & Navalhado","dayOffset":0,"h":18,"m":0,"dur":60,"status":"pending","notes":"Risco geométrico lateral"},{"id":"b-4","guest_name":"Pedro Alves","guest_phone":"31995112233","service_name":"Corte Degradê","dayOffset":1,"h":9,"m":30,"dur":45,"status":"confirmed","notes":"High fade"},{"id":"b-5","guest_name":"Matheus Costa","guest_phone":"31994223344","service_name":"Barba & Acabamento","dayOffset":1,"h":16,"m":0,"dur":30,"status":"confirmed","notes":"Pezinho navalha"},{"id":"b-6","guest_name":"Victor Hugo","guest_phone":"31993334455","service_name":"Corte + Barba","dayOffset":2,"h":11,"m":0,"dur":60,"status":"pending","notes":"Primeira visita"},{"id":"b-7","guest_name":"Caio Ribeiro","guest_phone":"31992445566","service_name":"Freestyle & Navalhado","dayOffset":3,"h":15,"m":0,"dur":60,"status":"confirmed","notes":"Arte lateral"},{"id":"b-8","guest_name":"André Souza","guest_phone":"31991556677","service_name":"Corte Degradê","dayOffset":5,"h":10,"m":0,"dur":45,"status":"completed","notes":"Cliente fixo"},{"id":"b-9","guest_name":"Bruno Nunes","guest_phone":"31990667788","service_name":"Corte + Barba","dayOffset":-1,"h":17,"m":0,"dur":60,"status":"completed","notes":"Fade navalhado"}]).map((b) => {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + b.dayOffset, b.h, b.m, 0, 0);
    const end = new Date(start.getTime() + b.dur * 60 * 1000);
    return {
      id: b.id,
      guest_name: b.guest_name,
      guest_phone: b.guest_phone,
      service_name: b.service_name,
      start_at: start.toISOString(),
      end_at: end.toISOString(),
      status: b.status,
      notes: b.notes,
    };
  });
}

function seedLeads(): LeadRow[] {
  const dateStr = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  return ([{"id":"l-1","name":"Thiago Martins","phone":"31994001122","service_name":"Corte + Barba","preferred_time":"15:00","status":"new","notes":"Primeira visita pelo Instagram"},{"id":"l-2","name":"Henrique Dias","phone":"31998887766","service_name":"Freestyle & Navalhado","preferred_time":"18:30","status":"new","notes":"Quer orçamento para desenho"}]).map((l) => ({ ...l, preferred_date: dateStr }));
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

  const [view, setView] = useState<MainView>('week');
  const [cursor, setCursor] = useState<Date>(() => new Date());
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [bookings, setBookings] = useState<CalendarBooking[]>([]);
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [selected, setSelected] = useState<CalendarBooking | null>(null);

  useEffect(() => {
    document.title = sessionEmail ? `${BRAND} · Agenda Admin` : 'Admin Login';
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
        sb.from('minisite_bookings').select('*').eq('tenant_slug', TENANT_SLUG).order('start_at', { ascending: false }).limit(300),
        sb.from('minisite_leads').select('*').eq('tenant_slug', TENANT_SLUG).order('created_at', { ascending: false }).limit(300),
      ]);
      if (!bRes.error && bRes.data) setBookings(bRes.data as CalendarBooking[]);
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
    setSelected(null);
  }

  async function setRowStatus(table: 'minisite_bookings' | 'minisite_leads', id: string, status: string) {
    if (!sb || !isSB) {
      if (table === 'minisite_bookings') {
        setBookings((p) => p.map((r) => (r.id === id ? { ...r, status } : r)));
        setSelected((cur) => (cur && cur.id === id ? { ...cur, status } : cur));
      } else {
        setLeads((p) => p.map((r) => (r.id === id ? { ...r, status } : r)));
      }
      return;
    }
    const { error } = await sb.from(table).update({ status }).eq('id', id).eq('tenant_slug', TENANT_SLUG);
    if (!error) {
      setSelected((cur) => (cur && cur.id === id ? { ...cur, status } : cur));
      void loadData();
    }
  }

  const q = query.trim().toLowerCase();
  const fBookings = useMemo(() => bookings.filter((b) => (statusFilter === 'all' || b.status === statusFilter) && (!q || `${b.guest_name} ${b.guest_phone} ${b.service_name}`.toLowerCase().includes(q))), [bookings, statusFilter, q]);
  const fLeads = useMemo(() => leads.filter((l) => (statusFilter === 'all' || l.status === statusFilter) && (!q || `${l.name} ${l.phone} ${l.service_name} ${l.notes}`.toLowerCase().includes(q))), [leads, statusFilter, q]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const todayCount = bookings.filter((b) => b.start_at.slice(0, 10) === todayIso).length;

  return (
    <div>
      {/* Hero Video Background with Blur + Scrim (visible on Login AND Admin) */}
      <video className="hero-video-bg" src="/bg-video.mp4" autoPlay loop muted playsInline />
      <div className="hero-video-scrim" />
      <div className="hero-video-grid" />

      <div className="app-container">
        {!sessionEmail ? (
          <div className="mcp-login-stage">
            <form onSubmit={handleLogin} className="mcp-login-glass">
              <div className="mcp-login-avatar-ring">
                <img src={AVATAR} alt={BRAND} />
              </div>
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
              <button type="submit" className="btn-primary" disabled={authBusy} style={{ marginTop: 6 }}>
                {authBusy ? 'Entrando...' : 'Entrar'}
              </button>
            </form>
          </div>
        ) : (
          <div className="admin-wrap">
            {/* Top Bar Glass */}
            <header className="glass-box" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                <img src={AVATAR} alt={BRAND} className="brand-avatar" />
                <div>
                  <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 22, letterSpacing: '-0.02em' }}>{BRAND}</h1>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{sessionEmail}{!isSB ? ' · demo' : ''}</div>
                </div>
              </div>

              <div className="segmented" role="tablist" aria-label="Visualizações">
                <button type="button" className={`seg-btn ${view === 'day' ? 'is-active' : ''}`} onClick={() => setView('day')}>Dia</button>
                <button type="button" className={`seg-btn ${view === 'week' ? 'is-active' : ''}`} onClick={() => setView('week')}>7 Dias</button>
                <button type="button" className={`seg-btn ${view === 'month' ? 'is-active' : ''}`} onClick={() => setView('month')}>Mês</button>
                <button type="button" className={`seg-btn ${view === 'list' ? 'is-active' : ''}`} onClick={() => setView('list')}>
                  <List size={12} style={{ verticalAlign: -2, marginRight: 4 }} />Lista
                </button>
                <button type="button" className={`seg-btn ${view === 'leads' ? 'is-active' : ''}`} onClick={() => setView('leads')}>Leads ({leads.length})</button>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a href="https://barber-studio-schedule.vercel.app/" target="_blank" rel="noopener noreferrer" className="btn-ghost"><ExternalLink size={14} /> Site</a>
                <a href="https://clients-minisites-booking.vercel.app/book/barber-schedule" target="_blank" rel="noopener noreferrer" className="btn-ghost"><Calendar size={14} /> Agenda</a>
                <button type="button" className="icon-btn" title="Atualizar" onClick={() => void loadData()} disabled={loading}><RefreshCw size={15} /></button>
                <button type="button" className="icon-btn" title="Sair" onClick={handleLogout}><LogOut size={15} /></button>
              </div>
            </header>

            {/* KPIs */}
            <div className="kpi-grid">
              <div className="kpi-card"><div className="kpi-label">Agendamentos Hoje</div><div className="kpi-value">{todayCount}</div></div>
              <div className="kpi-card"><div className="kpi-label">Total na Agenda</div><div className="kpi-value">{bookings.length}</div></div>
              <div className="kpi-card"><div className="kpi-label">Pendentes</div><div className="kpi-value" style={{ color: '#fcd34d' }}>{bookings.filter((b) => b.status === 'pending').length}</div></div>
              <div className="kpi-card"><div className="kpi-label">Confirmados</div><div className="kpi-value" style={{ color: '#6ee7b7' }}>{bookings.filter((b) => b.status === 'confirmed').length}</div></div>
            </div>

            {/* Main Content */}
            <section className="glass-box">
              {view === 'day' || view === 'week' || view === 'month' ? (
                <CalendarBoard
                  mode={view}
                  cursor={cursor}
                  bookings={bookings}
                  onChangeCursor={setCursor}
                  onJumpToDay={(d) => {
                    setCursor(d);
                    setView('day');
                  }}
                  onSelectBooking={setSelected}
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
                    <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 19 }}>
                      {view === 'list' ? `Todos os Agendamentos (${fBookings.length})` : `Leads & Briefings (${fLeads.length})`}
                    </h2>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                      <div style={{ position: 'relative' }}>
                        <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-muted)' }} />
                        <input type="search" placeholder="Buscar..." value={query} onChange={(e) => setQuery(e.target.value)} style={{ width: 220, padding: '8px 12px 8px 32px', borderRadius: 11, background: 'rgba(6,8,14,0.74)', border: '1px solid var(--glass-border-strong)', color: '#fff', fontSize: 13, outline: 'none' }} />
                      </div>
                      <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: '8px 12px', borderRadius: 11, background: 'rgba(6,8,14,0.74)', border: '1px solid var(--glass-border-strong)', color: '#fff', fontSize: 13 }}>
                        <option value="all">Todos</option>
                        <option value="new">Novo</option>
                        <option value="pending">Pendente</option>
                        <option value="confirmed">Confirmado</option>
                        <option value="completed">Concluído</option>
                        <option value="cancelled">Cancelado</option>
                      </select>
                    </div>
                  </div>

                  {view === 'list' ? (
                    fBookings.length === 0 ? <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Nenhum agendamento encontrado.</p> : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {fBookings.map((b) => {
                          const st = STATUS_STYLE[b.status] ?? STATUS_STYLE.pending;
                          return (
                            <div key={b.id} className="row-card" style={{ cursor: 'pointer' }} onClick={() => setSelected(b)}>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 14.5, color: '#fff' }}>{b.guest_name} <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>· {b.service_name}</span></div>
                                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>{new Date(b.start_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · {b.guest_phone}{b.notes ? ` · ${b.notes}` : ''}</div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} onClick={(e) => e.stopPropagation()}>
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
                                <a href={`https://wa.me/55${l.phone.replace(/^55/, '')}`} target="_blank" rel="noopener noreferrer" className="icon-btn" title="WhatsApp"><MessageCircle size={15} /></a>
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
              )}
            </section>
          </div>
        )}
      </div>

      {/* Event Detail Glass Modal */}
      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal-glass" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
              <div>
                <span className="status-badge" style={{ background: (STATUS_STYLE[selected.status] ?? STATUS_STYLE.pending).bg, color: (STATUS_STYLE[selected.status] ?? STATUS_STYLE.pending).color, border: `1px solid ${(STATUS_STYLE[selected.status] ?? STATUS_STYLE.pending).border}` }}>
                  {(STATUS_STYLE[selected.status] ?? STATUS_STYLE.pending).label}
                </span>
                <h2 style={{ margin: '10px 0 2px', fontFamily: 'var(--font-display)', fontSize: 22 }}>{selected.guest_name}</h2>
                <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>{selected.service_name}</div>
              </div>
              <button type="button" className="icon-btn" onClick={() => setSelected(null)}><X size={16} /></button>
            </div>

            <div style={{ padding: 14, borderRadius: 14, background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)', fontSize: 13, lineHeight: 1.6, marginBottom: 16 }}>
              <div><strong>Data/Hora:</strong> {new Date(selected.start_at).toLocaleString('pt-BR', { dateStyle: 'full', timeStyle: 'short' })} – {new Date(selected.end_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
              <div><strong>WhatsApp:</strong> {selected.guest_phone}</div>
              {selected.notes && <div><strong>Obs:</strong> {selected.notes}</div>}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 10 }}>
              <button type="button" className="btn-ghost" onClick={() => void setRowStatus('minisite_bookings', selected.id, 'confirmed')}><CheckCircle2 size={14} /> Confirmar</button>
              <button type="button" className="btn-ghost" onClick={() => void setRowStatus('minisite_bookings', selected.id, 'completed')}>Concluir</button>
              <button type="button" className="btn-ghost" onClick={() => void setRowStatus('minisite_bookings', selected.id, 'cancelled')}><XCircle size={14} /> Cancelar</button>
            </div>
            <a href={`https://wa.me/55${selected.guest_phone.replace(/^55/, '')}`} target="_blank" rel="noopener noreferrer" className="btn-primary" style={{ textDecoration: 'none' }}>
              <MessageCircle size={16} /> Abrir no WhatsApp
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
