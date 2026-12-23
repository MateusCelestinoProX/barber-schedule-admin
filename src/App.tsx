import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Trash2,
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

const TENANT_SLUG = 'barber-schedule';
const BRAND = 'Barber Studio';
const SITE_URL = 'https://barber-studio-schedule.vercel.app/';
const BOOK_URL = 'https://clients-minisites-booking.vercel.app/book/barber-schedule';
const AVATAR = '/logo-barber.jpg';
const MOCK_EMAIL = 'admin@barberstudio.demo';
const MOCK_PASS = 'admin123';
const SESSION_EMAIL_KEY = 'barber-schedule-admin:session';
const SESSION_TOKEN_KEY = 'barber-schedule-admin:token';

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

export default function App() {
  const isMobile = useIsMobile(768);

  const [email, setEmail] = useState(MOCK_EMAIL);
  const [password, setPassword] = useState(MOCK_PASS);
  const [showPass, setShowPass] = useState(false);
  const [sessionToken, setSessionToken] = useState<string | null>(() => {
    try { return window.sessionStorage.getItem(SESSION_TOKEN_KEY); } catch { return null; }
  });
  const [sessionEmail, setSessionEmail] = useState<string | null>(() => {
    try {
      const tok = window.sessionStorage.getItem(SESSION_TOKEN_KEY);
      if (!tok) return null;
      return window.sessionStorage.getItem(SESSION_EMAIL_KEY);
    } catch { return null; }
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
  const [dataErr, setDataErr] = useState<string | null>(null);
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
    document.title = sessionEmail && sessionToken ? `${BRAND} · Agenda Admin` : 'Admin Login';
  }, [sessionEmail, sessionToken]);

  const clearSession = useCallback((errMessage?: string) => {
    try {
      window.sessionStorage.removeItem(SESSION_EMAIL_KEY);
      window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
    } catch {
      // ignore storage errors
    }
    setSessionToken(null);
    setSessionEmail(null);
    setBookings([]);
    setLeads([]);
    setSelected(null);
    setDataErr(null);
    if (errMessage) setAuthErr(errMessage);
  }, []);

  const loadData = useCallback(async (opts?: { silent?: boolean }) => {
    if (!sessionToken) return;
    if (!opts?.silent) setLoading(true);
    try {
      const res = await fetch('/api/admin-data', {
        method: 'GET',
        headers: { Authorization: `Bearer ${sessionToken}` },
        cache: 'no-store',
      });
      if (res.status === 401) {
        clearSession('Sessão expirada. Faça login novamente.');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setDataErr(data?.error || 'Não foi possível carregar os agendamentos.');
        return;
      }
      setDataErr(null);
      setBookings(Array.isArray(data.bookings) ? (data.bookings as CalendarBooking[]) : []);
      setLeads(Array.isArray(data.leads) ? (data.leads as LeadRow[]) : []);
      if (data.config) {
        const normalized = normalizeScheduleConfig(data.config, DEFAULT_SCHEDULE_CONFIG);
        setScheduleConfig(normalized);
        saveLocalScheduleConfig(TENANT_SLUG, normalized);
      }
    } catch {
      if (!opts?.silent) {
        setDataErr('Sem conexão com o servidor. Tente atualizar novamente.');
      }
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, [sessionToken, clearSession]);

  // Carga inicial + auto-sync a cada 15s + ao retomar foco da aba
  useEffect(() => {
    if (!sessionToken) return;
    void loadData();
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadData({ silent: true });
      }
    }, 15_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadData({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [sessionToken, loadData]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    haptic();
    setAuthBusy(true);
    setAuthErr(null);
    const em = email.trim().toLowerCase();
    try {
      const res = await fetch('/api/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: em, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data?.token) {
        setAuthErr(data?.error || 'E-mail ou senha incorretos.');
        return;
      }
      try {
        window.sessionStorage.setItem(SESSION_TOKEN_KEY, data.token);
        window.sessionStorage.setItem(SESSION_EMAIL_KEY, data.email || em);
      } catch {
        // ignore storage errors
      }
      setSessionToken(data.token);
      setSessionEmail(data.email || em);
      setPassword(MOCK_PASS);
    } catch {
      setAuthErr('Não foi possível conectar ao servidor de login.');
    } finally {
      setAuthBusy(false);
    }
  }

  function handleLogout() {
    haptic();
    clearSession();
  }

  function changeView(next: MainView) {
    haptic();
    setView(next);
  }

  async function handleSaveScheduleConfig(next: ScheduleConfig) {
    if (!sessionToken) return;
    setSavingConfig(true);
    setConfigFeedback(null);
    const normalized = normalizeScheduleConfig(next, DEFAULT_SCHEDULE_CONFIG);
    try {
      const res = await fetch('/api/admin-data', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ config: normalized }),
      });
      if (res.status === 401) {
        clearSession('Sessão expirada. Faça login novamente.');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setConfigFeedback({ type: 'err', text: data?.error || 'Erro ao salvar configuração.' });
        return;
      }
      const saved = normalizeScheduleConfig(data.config || normalized, DEFAULT_SCHEDULE_CONFIG);
      setScheduleConfig(saved);
      saveLocalScheduleConfig(TENANT_SLUG, saved);
      setConfigFeedback({ type: 'ok', text: 'Configuração salva e publicada na agenda dos clientes.' });
    } catch {
      setConfigFeedback({ type: 'err', text: 'Falha de conexão ao salvar configuração.' });
    } finally {
      setSavingConfig(false);
    }
  }

  async function setRowStatus(kind: 'booking' | 'lead', id: string, status: string) {
    if (!sessionToken) return;
    haptic();
    try {
      const res = await fetch('/api/admin-data', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ kind, id, status }),
      });
      if (res.status === 401) {
        clearSession('Sessão expirada. Faça login novamente.');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setDataErr(data?.error || 'Erro ao atualizar status.');
        return;
      }
      setDataErr(null);
      if (kind === 'booking') {
        setBookings((p) => p.map((r) => (r.id === id ? { ...r, status } : r)));
        setSelected((cur) => (cur && cur.id === id ? { ...cur, status } : cur));
      } else {
        setLeads((p) => p.map((r) => (r.id === id ? { ...r, status } : r)));
      }
    } catch {
      setDataErr('Falha de rede ao atualizar status.');
    }
  }

  async function deleteRow(kind: 'booking' | 'lead', id: string) {
    if (!sessionToken) return;
    if (!window.confirm('Remover este registro permanentemente?')) return;
    haptic();
    try {
      const res = await fetch(`/api/admin-data?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        clearSession('Sessão expirada. Faça login novamente.');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setDataErr(data?.error || 'Erro ao excluir registro.');
        return;
      }
      setDataErr(null);
      if (kind === 'booking') {
        setBookings((p) => p.filter((r) => r.id !== id));
        setSelected((cur) => (cur && cur.id === id ? null : cur));
      } else {
        setLeads((p) => p.filter((r) => r.id !== id));
      }
    } catch {
      setDataErr('Falha de rede ao excluir registro.');
    }
  }

  const q = query.trim().toLowerCase();
  const fBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          (statusFilter === 'all' || b.status === statusFilter) &&
          (!q || `${b.guest_name} ${b.guest_phone} ${b.service_name} ${b.notes || ''}`.toLowerCase().includes(q))
      ),
    [bookings, statusFilter, q]
  );
  const fLeads = useMemo(
    () =>
      leads.filter(
        (l) =>
          (statusFilter === 'all' || l.status === statusFilter) &&
          (!q || `${l.name} ${l.phone} ${l.service_name} ${l.notes || ''}`.toLowerCase().includes(q))
      ),
    [leads, statusFilter, q]
  );

  const todayCount = useMemo(() => {
    const now = new Date();
    return bookings.filter((b) => b.status !== 'cancelled' && isSameDay(new Date(b.start_at), now)).length;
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

  const isAuthenticated = Boolean(sessionEmail && sessionToken);

  return (
    <div>
      {/* Hero Video Background with Blur + Scrim (visible on Login AND Admin) */}
      <video className="hero-video-bg" src="/bg-video.mp4" autoPlay loop muted playsInline />
      <div className="hero-video-scrim" />
      <div className="hero-video-grid" />

      <div className={`app-container ${isAuthenticated ? 'has-session' : ''}`}>
        {!isAuthenticated ? (
          <div className="mcp-login-stage">
            <form onSubmit={handleLogin} className="mcp-login-glass">
              <div className="mcp-login-avatar-ring">
                <img src={AVATAR} alt={BRAND} />
              </div>
              <h1 className="mcp-login-title">Admin Login</h1>
              <div className="field">
                <label htmlFor="admin-email">E-mail</label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="username"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="admin-pass">Senha</label>
                <div className="password-wrap">
                  <input
                    id="admin-pass"
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="pass-toggle"
                    aria-label={showPass ? 'Ocultar senha' : 'Mostrar senha'}
                    onClick={() => setShowPass((v) => !v)}
                  >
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
                  <div className="brand-sub">{sessionEmail} · tempo real</div>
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

            {dataErr && <div className="err-banner" role="alert">{dataErr}</div>}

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
                  bookings={fBookings}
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
                  isCloudConnected={true}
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
                                <button type="button" className="icon-btn" title="Confirmar" aria-label="Confirmar" onClick={() => void setRowStatus('booking', b.id, 'confirmed')}><CheckCircle2 size={16} /></button>
                                <button type="button" className="icon-btn" title="Cancelar" aria-label="Cancelar" onClick={() => void setRowStatus('booking', b.id, 'cancelled')}><XCircle size={16} /></button>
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
                                <button type="button" className="icon-btn" title="Confirmar" aria-label="Confirmar" onClick={() => void setRowStatus('lead', l.id, 'confirmed')}><CheckCircle2 size={16} /></button>
                                <button type="button" className="icon-btn" title="Cancelar" aria-label="Cancelar" onClick={() => void setRowStatus('lead', l.id, 'cancelled')}><XCircle size={16} /></button>
                                <button type="button" className="icon-btn" title="Excluir" aria-label="Excluir" onClick={() => void deleteRow('lead', l.id)}><Trash2 size={15} /></button>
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
      {isAuthenticated && (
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
              <button type="button" className="btn-ghost modal-action-btn" onClick={() => void setRowStatus('booking', selected.id, 'confirmed')}><CheckCircle2 size={15} /> Confirmar</button>
              <button type="button" className="btn-ghost modal-action-btn" onClick={() => void setRowStatus('booking', selected.id, 'completed')}>Concluir</button>
              <button type="button" className="btn-ghost modal-action-btn" onClick={() => void setRowStatus('booking', selected.id, 'cancelled')}><XCircle size={15} /> Cancelar</button>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <a href={waLink(selected.guest_phone)} target="_blank" rel="noopener noreferrer" className="btn-primary modal-wa-btn" style={{ flex: 1 }}>
                <MessageCircle size={18} /> Abrir no WhatsApp
              </a>
              <button
                type="button"
                className="btn-ghost"
                aria-label="Excluir agendamento"
                title="Excluir agendamento"
                onClick={() => void deleteRow('booking', selected.id)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
