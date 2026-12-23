import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Calendar,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  List,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { CalendarBoard, isSameDay, type CalendarBooking, type CalViewMode } from './CalendarBoard';
import { ScheduleSettings } from './ScheduleSettings';
import {
  DEFAULT_SCHEDULE_CONFIG,
  loadLocalScheduleConfig,
  normalizeScheduleConfig,
  saveLocalScheduleConfig,
  type ScheduleConfig,
} from './scheduleConfig';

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

type MainView = CalViewMode | 'list' | 'leads' | 'config';

const TENANT_SLUG = "barber-schedule";
const BRAND = "Barber Studio";
const SITE_URL = "https://barber-studio-schedule.vercel.app/";
const BOOK_URL = "https://clients-minisites-booking.vercel.app/book/barber-schedule";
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

function haptic() {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
  } catch {
    // ignore unsupported vibration API
  }
}

function useIsMobile(breakpoint = 768): boolean {
  const [mobile, setMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= breakpoint : false
  );
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [breakpoint]);
  return mobile;
}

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
  const isMobile = useIsMobile(768);

  const [email, setEmail] = useState(MOCK_EMAIL);
  const [password, setPassword] = useState(MOCK_PASS);
  const [showPass, setShowPass] = useState(false);
  const [sessionEmail, setSessionEmail] = useState<string | null>(() => {
    try { return window.sessionStorage.getItem(SESSION_KEY); } catch { return null; }
  });
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [view, setView] = useState<MainView>(() =>
    typeof window !== 'undefined' && window.innerWidth <= 768 ? 'day' : 'week'
  );
  const [cursor, setCursor] = useState<Date>(() => new Date());
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [bookings, setBookings] = useState<CalendarBooking[]>([]);
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [scheduleConfig, setScheduleConfig] = useState<ScheduleConfig>(() =>
    loadLocalScheduleConfig(TENANT_SLUG, DEFAULT_SCHEDULE_CONFIG)
  );
  const [savingConfig, setSavingConfig] = useState(false);
  const [configFeedback, setConfigFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [selected, setSelected] = useState<CalendarBooking | null>(null);
  const sheetDragStart = useRef<number | null>(null);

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
      setScheduleConfig(loadLocalScheduleConfig(TENANT_SLUG, DEFAULT_SCHEDULE_CONFIG));
      return;
    }
    setLoading(true);
    try {
      const [bRes, lRes, tRes] = await Promise.all([
        sb.from('minisite_bookings').select('*').eq('tenant_slug', TENANT_SLUG).order('start_at', { ascending: false }).limit(300),
        sb.from('minisite_leads').select('*').eq('tenant_slug', TENANT_SLUG).order('created_at', { ascending: false }).limit(300),
        sb.from('minisite_tenants').select('working_hours_json').eq('slug', TENANT_SLUG).maybeSingle(),
      ]);
      if (!bRes.error && bRes.data) setBookings(bRes.data as CalendarBooking[]);
      if (!lRes.error && lRes.data) setLeads(lRes.data as LeadRow[]);
      if (!tRes.error && tRes.data?.working_hours_json) {
        const normalized = normalizeScheduleConfig(tRes.data.working_hours_json, DEFAULT_SCHEDULE_CONFIG);
        setScheduleConfig(normalized);
        saveLocalScheduleConfig(TENANT_SLUG, normalized);
      }
    } finally {
      setLoading(false);
    }
  }, [sessionEmail]);

  useEffect(() => { void loadData(); }, [loadData]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    haptic();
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
    haptic();
    if (sb && isSB) void sb.auth.signOut();
    try { window.sessionStorage.removeItem(SESSION_KEY); } catch {}
    setSessionEmail(null);
    setBookings([]);
    setLeads([]);
    setSelected(null);
  }

  function changeView(next: MainView) {
    haptic();
    setView(next);
  }

  async function handleSaveScheduleConfig(next: ScheduleConfig) {
    setSavingConfig(true);
    setConfigFeedback(null);
    const normalized = normalizeScheduleConfig(next, DEFAULT_SCHEDULE_CONFIG);
    try {
      if (sb && isSB) {
        const { error } = await sb
          .from('minisite_tenants')
          .update({ working_hours_json: normalized })
          .eq('slug', TENANT_SLUG);
        if (error) {
          setConfigFeedback({ type: 'err', text: 'Erro ao salvar no Supabase. Verifique permissões de admin.' });
          return;
        }
        setScheduleConfig(normalized);
        saveLocalScheduleConfig(TENANT_SLUG, normalized);
        setConfigFeedback({ type: 'ok', text: 'Configuração salva e publicada na agenda dos clientes.' });
      } else {
        setScheduleConfig(normalized);
        saveLocalScheduleConfig(TENANT_SLUG, normalized);
        setConfigFeedback({ type: 'ok', text: 'Salvo neste navegador (modo demo). Conecte o Supabase para publicar ao vivo.' });
      }
    } finally {
      setSavingConfig(false);
    }
  }

  async function setRowStatus(table: 'minisite_bookings' | 'minisite_leads', id: string, status: string) {
    haptic();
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

  const todayCount = useMemo(() => {
    const now = new Date();
    return bookings.filter((b) => isSameDay(new Date(b.start_at), now)).length;
  }, [bookings]);
  const pendingCount = useMemo(() => bookings.filter((b) => b.status === 'pending').length, [bookings]);
  const confirmedCount = useMemo(() => bookings.filter((b) => b.status === 'confirmed').length, [bookings]);

  const waLink = (phone: string) => `https://wa.me/55${phone.replace(/\D/g, '').replace(/^55/, '')}`;

  const onSheetTouchStart = (e: React.TouchEvent) => {
    sheetDragStart.current = e.touches[0]?.clientY ?? null;
  };
  const onSheetTouchEnd = (e: React.TouchEvent) => {
    if (sheetDragStart.current === null) return;
    const endY = e.changedTouches[0]?.clientY ?? 0;
    if (endY - sheetDragStart.current > 70) {
      haptic();
      setSelected(null);
    }
    sheetDragStart.current = null;
  };

  return (
    <div>
      {/* Hero Video Background with Blur + Scrim (visible on Login AND Admin) */}
      <video className="hero-video-bg" src="/bg-video.mp4" autoPlay loop muted playsInline />
      <div className="hero-video-scrim" />
      <div className="hero-video-grid" />

      <div className={`app-container ${sessionEmail ? 'has-session' : ''}`}>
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
                <div className="password-wrap">
                  <input id="admin-pass" type={showPass ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                  <button type="button" className="pass-toggle" aria-label={showPass ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShowPass((v) => !v)}>
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
              {authErr && <div className="err-banner">{authErr}</div>}
              <button type="submit" className="btn-primary login-submit" disabled={authBusy}>
                {authBusy ? 'Entrando...' : 'Entrar'}
              </button>
            </form>
          </div>
        ) : (
          <div className="admin-wrap">
            {/* Top Bar Glass */}
            <header className="glass-box admin-header">
              <div className="brand-cluster">
                <img src={AVATAR} alt={BRAND} className="brand-avatar" />
                <div className="brand-text">
                  <h1 className="brand-title">{BRAND}</h1>
                  <div className="brand-sub">{sessionEmail}{!isSB ? ' · demo' : ''}</div>
                </div>
              </div>

              {/* Desktop Segmented Switcher */}
              <div className="segmented desktop-only" role="tablist" aria-label="Visualizações">
                <button type="button" role="tab" aria-selected={view === 'day'} className={`seg-btn ${view === 'day' ? 'is-active' : ''}`} onClick={() => changeView('day')}>Dia</button>
                <button type="button" role="tab" aria-selected={view === 'week'} className={`seg-btn ${view === 'week' ? 'is-active' : ''}`} onClick={() => changeView('week')}>7 Dias</button>
                <button type="button" role="tab" aria-selected={view === 'month'} className={`seg-btn ${view === 'month' ? 'is-active' : ''}`} onClick={() => changeView('month')}>Mês</button>
                <button type="button" role="tab" aria-selected={view === 'list'} className={`seg-btn ${view === 'list' ? 'is-active' : ''}`} onClick={() => changeView('list')}>
                  <List size={13} /> Lista
                </button>
                <button type="button" role="tab" aria-selected={view === 'leads'} className={`seg-btn ${view === 'leads' ? 'is-active' : ''}`} onClick={() => changeView('leads')}>Leads ({leads.length})</button>
                <button type="button" role="tab" aria-selected={view === 'config'} className={`seg-btn ${view === 'config' ? 'is-active' : ''}`} onClick={() => { setConfigFeedback(null); changeView('config'); }}>
                  <SlidersHorizontal size={13} /> Horários
                </button>
              </div>

              <div className="header-actions">
                <a href={SITE_URL} target="_blank" rel="noopener noreferrer" className="btn-ghost desktop-only"><ExternalLink size={14} /> Site</a>
                <a href={BOOK_URL} target="_blank" rel="noopener noreferrer" className="btn-ghost desktop-only"><Calendar size={14} /> Agenda</a>
                <button type="button" className="icon-btn" title="Atualizar" aria-label="Atualizar dados" onClick={() => { haptic(); void loadData(); }} disabled={loading}>
                  <RefreshCw size={16} className={loading ? 'spin' : ''} />
                </button>
                <button type="button" className="icon-btn" title="Sair" aria-label="Sair" onClick={handleLogout}>
                  <LogOut size={16} />
                </button>
              </div>
            </header>

            {/* Mobile Quick External Pills */}
            {isMobile && (
              <div className="mobile-quick-links">
                <a href={SITE_URL} target="_blank" rel="noopener noreferrer" className="btn-ghost quick-pill"><ExternalLink size={13} /> Ver Site</a>
                <a href={BOOK_URL} target="_blank" rel="noopener noreferrer" className="btn-ghost quick-pill"><Calendar size={13} /> Link Agenda</a>
                <button
                  type="button"
                  className={`btn-ghost quick-pill ${view === 'config' ? 'is-active-pill' : ''}`}
                  onClick={() => { setConfigFeedback(null); changeView('config'); }}
                >
                  <SlidersHorizontal size={13} /> Horários
                </button>
              </div>
            )}

            {/* Slim Compact KPI Strip (maximizes calendar height!) */}
            <div className="kpi-strip">
              <div className="kpi-pill">
                <span className="kpi-label">Hoje</span>
                <span className="kpi-value">{todayCount}</span>
              </div>
              <div className="kpi-pill">
                <span className="kpi-label">Total</span>
                <span className="kpi-value">{bookings.length}</span>
              </div>
              <div className="kpi-pill">
                <span className="kpi-label">Pendentes</span>
                <span className="kpi-value" style={{ color: '#fcd34d' }}>{pendingCount}</span>
              </div>
              <div className="kpi-pill">
                <span className="kpi-label">Confirmados</span>
                <span className="kpi-value" style={{ color: '#6ee7b7' }}>{confirmedCount}</span>
              </div>
            </div>

            {/* Main Calendar / List Panel */}
            <section className="glass-box main-board">
              {view === 'day' || view === 'week' || view === 'month' ? (
                <CalendarBoard
                  mode={view}
                  cursor={cursor}
                  bookings={bookings}
                  scheduleConfig={scheduleConfig}
                  isMobile={isMobile}
                  onChangeCursor={setCursor}
                  onJumpToDay={(d) => {
                    setCursor(d);
                    setView('day');
                  }}
                  onSelectBooking={setSelected}
                  onOpenSettings={() => { setConfigFeedback(null); changeView('config'); }}
                />
              ) : view === 'config' ? (
                <ScheduleSettings
                  value={scheduleConfig}
                  saving={savingConfig}
                  isCloudConnected={isSB}
                  saveFeedback={configFeedback}
                  onSave={handleSaveScheduleConfig}
                />
              ) : (
                <div className="list-shell">
                  <div className="list-toolbar">
                    <h2 className="list-title">
                      {view === 'list' ? `Agendamentos (${fBookings.length})` : `Leads & Briefings (${fLeads.length})`}
                    </h2>
                    <div className="list-filters">
                      <div className="search-wrap">
                        <Search size={15} className="search-icon" />
                        <input type="search" placeholder="Buscar..." value={query} onChange={(e) => setQuery(e.target.value)} className="search-input" />
                      </div>
                      <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="filter-select" aria-label="Filtrar status">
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
                    fBookings.length === 0 ? <p className="empty-state">Nenhum agendamento encontrado.</p> : (
                      <div className="cards-stack">
                        {fBookings.map((b) => {
                          const st = STATUS_STYLE[b.status] ?? STATUS_STYLE.pending;
                          return (
                            <div key={b.id} className="row-card" onClick={() => { haptic(); setSelected(b); }}>
                              <div className="row-card-main">
                                <div className="row-card-head">
                                  <span className="row-card-name">{b.guest_name}</span>
                                  <span className="status-badge" style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}` }}>{st.label}</span>
                                </div>
                                <div className="row-card-service">{b.service_name}</div>
                                <div className="row-card-meta">
                                  <Clock size={12} /> {new Date(b.start_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · {b.guest_phone}{b.notes ? ` · ${b.notes}` : ''}
                                </div>
                              </div>
                              <div className="row-card-actions" onClick={(e) => e.stopPropagation()}>
                                <a href={waLink(b.guest_phone)} target="_blank" rel="noopener noreferrer" className="icon-btn" title="WhatsApp" aria-label="Abrir WhatsApp"><MessageCircle size={16} /></a>
                                <button type="button" className="icon-btn" title="Confirmar" aria-label="Confirmar" onClick={() => void setRowStatus('minisite_bookings', b.id, 'confirmed')}><CheckCircle2 size={16} /></button>
                                <button type="button" className="icon-btn" title="Cancelar" aria-label="Cancelar" onClick={() => void setRowStatus('minisite_bookings', b.id, 'cancelled')}><XCircle size={16} /></button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )
                  ) : (
                    fLeads.length === 0 ? <p className="empty-state">Nenhum lead encontrado.</p> : (
                      <div className="cards-stack">
                        {fLeads.map((l) => {
                          const st = STATUS_STYLE[l.status] ?? STATUS_STYLE.new;
                          return (
                            <div key={l.id} className="row-card">
                              <div className="row-card-main">
                                <div className="row-card-head">
                                  <span className="row-card-name">{l.name}</span>
                                  <span className="status-badge" style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}` }}>{st.label}</span>
                                </div>
                                <div className="row-card-service">{l.service_name}</div>
                                <div className="row-card-meta">
                                  {l.phone}{l.preferred_date ? ` · ${l.preferred_date} ${l.preferred_time || ''}` : ''}{l.notes ? ` · ${l.notes}` : ''}
                                </div>
                              </div>
                              <div className="row-card-actions">
                                <a href={waLink(l.phone)} target="_blank" rel="noopener noreferrer" className="icon-btn" title="WhatsApp" aria-label="Abrir WhatsApp"><MessageCircle size={16} /></a>
                                <button type="button" className="icon-btn" title="Confirmar" aria-label="Confirmar" onClick={() => void setRowStatus('minisite_leads', l.id, 'confirmed')}><CheckCircle2 size={16} /></button>
                                <button type="button" className="icon-btn" title="Cancelar" aria-label="Cancelar" onClick={() => void setRowStatus('minisite_leads', l.id, 'cancelled')}><XCircle size={16} /></button>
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

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      {sessionEmail && (
        <nav className="mobile-tabbar" aria-label="Navegação principal">
          <button type="button" className={`mtab ${view === 'day' ? 'is-active' : ''}`} aria-current={view === 'day' ? 'page' : undefined} onClick={() => changeView('day')}>
            <Calendar size={20} />
            <span>Dia</span>
          </button>
          <button type="button" className={`mtab ${view === 'week' ? 'is-active' : ''}`} aria-current={view === 'week' ? 'page' : undefined} onClick={() => changeView('week')}>
            <CalendarRange size={20} />
            <span>7 Dias</span>
          </button>
          <button type="button" className={`mtab ${view === 'month' ? 'is-active' : ''}`} aria-current={view === 'month' ? 'page' : undefined} onClick={() => changeView('month')}>
            <CalendarDays size={20} />
            <span>Mês</span>
          </button>
          <button type="button" className={`mtab ${view === 'list' ? 'is-active' : ''}`} aria-current={view === 'list' ? 'page' : undefined} onClick={() => changeView('list')}>
            <List size={20} />
            <span>Lista</span>
          </button>
          <button type="button" className={`mtab ${view === 'leads' ? 'is-active' : ''}`} aria-current={view === 'leads' ? 'page' : undefined} onClick={() => changeView('leads')}>
            <span className="mtab-icon-wrap">
              <Users size={20} />
              {leads.length > 0 && <span className="mtab-badge">{leads.length}</span>}
            </span>
            <span>Leads</span>
          </button>
        </nav>
      )}

      {/* Event Detail Modal (Desktop) / Bottom Sheet (Mobile) */}
      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div
            className="modal-glass"
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-modal-title"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={onSheetTouchStart}
            onTouchEnd={onSheetTouchEnd}
          >
            <div className="sheet-handle" aria-hidden="true" />
            <div className="modal-head">
              <div>
                <span className="status-badge" style={{ background: (STATUS_STYLE[selected.status] ?? STATUS_STYLE.pending).bg, color: (STATUS_STYLE[selected.status] ?? STATUS_STYLE.pending).color, border: `1px solid ${(STATUS_STYLE[selected.status] ?? STATUS_STYLE.pending).border}` }}>
                  {(STATUS_STYLE[selected.status] ?? STATUS_STYLE.pending).label}
                </span>
                <h2 id="event-modal-title" className="modal-title">{selected.guest_name}</h2>
                <div className="modal-service">{selected.service_name}</div>
              </div>
              <button type="button" className="icon-btn" aria-label="Fechar" onClick={() => setSelected(null)}><X size={18} /></button>
            </div>

            <div className="modal-info-box">
              <div><strong>Data/Hora:</strong> {new Date(selected.start_at).toLocaleString('pt-BR', { dateStyle: 'full', timeStyle: 'short' })} – {new Date(selected.end_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
              <div><strong>WhatsApp:</strong> {selected.guest_phone}</div>
              {selected.notes && <div><strong>Obs:</strong> {selected.notes}</div>}
            </div>

            <div className="modal-actions-grid">
              <button type="button" className="btn-ghost modal-action-btn" onClick={() => void setRowStatus('minisite_bookings', selected.id, 'confirmed')}><CheckCircle2 size={15} /> Confirmar</button>
              <button type="button" className="btn-ghost modal-action-btn" onClick={() => void setRowStatus('minisite_bookings', selected.id, 'completed')}>Concluir</button>
              <button type="button" className="btn-ghost modal-action-btn" onClick={() => void setRowStatus('minisite_bookings', selected.id, 'cancelled')}><XCircle size={15} /> Cancelar</button>
            </div>
            <a href={waLink(selected.guest_phone)} target="_blank" rel="noopener noreferrer" className="btn-primary modal-wa-btn">
              <MessageCircle size={18} /> Abrir no WhatsApp
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
