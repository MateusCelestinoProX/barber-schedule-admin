import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Clock, Coffee, MessageCircle } from 'lucide-react';
import { formatDaysSummary, parseTimeToMinutes, type ScheduleConfig } from './scheduleConfig';

export interface CalendarBooking {
  id: string;
  guest_name: string;
  guest_phone: string;
  service_name: string;
  start_at: string;
  end_at: string;
  status: string;
  notes: string;
}

export type CalViewMode = 'day' | 'week' | 'month';

const HOUR_PX_DESKTOP = 68;
const HOUR_PX_MOBILE = 66;
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WEEKDAYS_SHORT = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

const STATUS_COLORS: Record<string, { label: string; bg: string; border: string; text: string; dot: string }> = {
  pending: { label: 'Pendente', bg: 'rgba(245, 158, 11, 0.24)', border: 'rgba(245, 158, 11, 0.72)', text: '#fde68a', dot: '#fbbf24' },
  confirmed: { label: 'Confirmado', bg: 'rgba(16, 185, 129, 0.24)', border: 'rgba(16, 185, 129, 0.72)', text: '#a7f3d0', dot: '#34d399' },
  completed: { label: 'Concluído', bg: 'rgba(139, 92, 246, 0.24)', border: 'rgba(139, 92, 246, 0.72)', text: '#ddd6fe', dot: '#a78bfa' },
  cancelled: { label: 'Cancelado', bg: 'rgba(239, 68, 68, 0.16)', border: 'rgba(239, 68, 68, 0.5)', text: '#fecaca', dot: '#f87171' },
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

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function startOfWeek(d: Date): Date {
  const s = startOfDay(d);
  s.setDate(s.getDate() - s.getDay());
  return s;
}

export function CalendarBoard({
  mode,
  cursor,
  bookings,
  scheduleConfig,
  isMobile,
  onChangeCursor,
  onJumpToDay,
  onSelectBooking,
  onOpenSettings,
}: {
  mode: CalViewMode;
  cursor: Date;
  bookings: CalendarBooking[];
  scheduleConfig: ScheduleConfig;
  isMobile: boolean;
  onChangeCursor: (d: Date) => void;
  onJumpToDay: (d: Date) => void;
  onSelectBooking: (b: CalendarBooking) => void;
  onOpenSettings: () => void;
}) {
  const [vh, setVh] = useState(() => (typeof window !== 'undefined' ? window.innerHeight : 900));
  useEffect(() => {
    const onResize = () => setVh(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const cfgStartMin = parseTimeToMinutes(scheduleConfig.start, 9 * 60);
  const cfgEndMin = parseTimeToMinutes(scheduleConfig.end, 20 * 60);
  const lunchStartMin = parseTimeToMinutes(scheduleConfig.lunch_start, 12 * 60);
  const lunchEndMin = parseTimeToMinutes(scheduleConfig.lunch_end, 13 * 60 + 30);

  const { startHour, endHour, hours } = useMemo(() => {
    let minH = Math.floor(cfgStartMin / 60);
    let maxH = Math.max(minH + 2, Math.ceil(cfgEndMin / 60));
    bookings.forEach((b) => {
      const s = new Date(b.start_at);
      const e = new Date(b.end_at);
      minH = Math.min(minH, s.getHours());
      maxH = Math.max(maxH, e.getHours() + (e.getMinutes() > 0 ? 1 : 0));
    });
    minH = Math.max(0, minH);
    maxH = Math.min(23, maxH);
    const span = Math.max(1, maxH - minH);
    return {
      startHour: minH,
      endHour: maxH,
      hours: Array.from({ length: span + 1 }, (_, i) => minH + i),
    };
  }, [cfgStartMin, cfgEndMin, bookings]);

  const baseHourPx = scheduleConfig.slot_min === 15 ? 88 : scheduleConfig.slot_min === 30 ? 72 : 68;
  const hourPx = isMobile
    ? Math.max(HOUR_PX_MOBILE, scheduleConfig.slot_min === 15 ? 84 : HOUR_PX_MOBILE)
    : Math.min(114, Math.max(Math.max(HOUR_PX_DESKTOP, baseHourPx), Math.floor((vh - 260) / hours.length)));
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const today = useMemo(() => startOfDay(new Date()), []);
  const [nowMin, setNowMin] = useState(() => {
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes();
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const n = new Date();
      setNowMin(n.getHours() * 60 + n.getMinutes());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const showNowLine = nowMin >= startHour * 60 && nowMin <= (endHour + 1) * 60;
  const nowTop = ((nowMin - startHour * 60) / 60) * hourPx;

  useEffect(() => {
    if (mode === 'month') return;
    const el = scrollRef.current;
    if (!el) return;
    const targetHour = showNowLine ? Math.max(startHour, Math.floor(nowMin / 60) - 1) : Math.max(startHour, Math.floor(cfgStartMin / 60));
    const targetTop = Math.max(0, (targetHour - startHour) * hourPx - 12);
    el.scrollTo({ top: targetTop, behavior: 'auto' });
  }, [mode, hourPx, startHour, cfgStartMin]); // eslint-disable-line react-hooks/exhaustive-deps

  const weekDays = useMemo(() => {
    const sw = startOfWeek(cursor);
    return Array.from({ length: 7 }, (_, i) => new Date(sw.getFullYear(), sw.getMonth(), sw.getDate() + i));
  }, [cursor]);

  const monthCells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [cursor]);

  const selectedDayBookings = useMemo(
    () =>
      bookings
        .filter((b) => isSameDay(new Date(b.start_at), cursor))
        .sort((a, b) => a.start_at.localeCompare(b.start_at)),
    [bookings, cursor]
  );

  const periodTitle = useMemo(() => {
    if (mode === 'day') {
      if (isMobile) {
        return cursor.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
      }
      return cursor.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
    }
    if (mode === 'week') {
      const a = weekDays[0];
      const b = weekDays[6];
      const fmt = (d: Date) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
      return isMobile ? `${fmt(a)} – ${fmt(b)}` : `${fmt(a)} – ${fmt(b)} · ${b.getFullYear()}`;
    }
    return `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`;
  }, [mode, cursor, weekDays, isMobile]);

  const shift = (dir: -1 | 1) => {
    haptic();
    const next = new Date(cursor);
    if (mode === 'day') next.setDate(next.getDate() + dir);
    else if (mode === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setMonth(next.getMonth() + dir);
    onChangeCursor(next);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    // Do not hijack horizontal swipe on scrollable 7-day mobile grid
    if (isMobile && mode === 'week') return;
    const t = e.touches[0];
    if (!t) return;
    swipeStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!swipeStartRef.current) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - swipeStartRef.current.x;
    const dy = t.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.45) {
      shift(dx < 0 ? 1 : -1);
    }
  };

  const renderTimeGrid = (days: Date[]) => {
    const isSingleDay = days.length === 1;
    const axisW = isMobile ? 50 : 62;
    const colTemplate = isSingleDay
      ? `${axisW}px minmax(0, 1fr)`
      : `${axisW}px repeat(${days.length}, ${isMobile ? 'minmax(122px, 1fr)' : 'minmax(0, 1fr)'})`;

    return (
      <div
        ref={scrollRef}
        className={`time-grid-scroll ${isMobile && !isSingleDay ? 'is-mobile-week' : ''}`}
      >
        <div className="time-grid-header" style={{ gridTemplateColumns: colTemplate }}>
          <div className="time-axis-corner" />
          {days.map((d) => {
            const count = bookings.filter((b) => isSameDay(new Date(b.start_at), d)).length;
            const todayFlag = isSameDay(d, today);
            const isOpen = scheduleConfig.days.includes(d.getDay());
            return (
              <button
                key={d.toISOString()}
                type="button"
                className={`time-day-head ${todayFlag ? 'is-today' : ''} ${!isOpen ? 'is-closed' : ''}`}
                onClick={() => {
                  if (!isSingleDay) {
                    haptic();
                    onJumpToDay(d);
                  }
                }}
              >
                <div className="wd">
                  {WEEKDAYS[d.getDay()]}
                  {count > 0 && <span className="head-count">{count}</span>}
                  {!isOpen && <span className="closed-tag">Fechado</span>}
                </div>
                <div className="dn">{d.getDate()}</div>
              </button>
            );
          })}
        </div>

        <div className="time-grid-body" style={{ gridTemplateColumns: colTemplate }}>
          <div className="time-axis">
            {hours.map((h) => (
              <div key={h} className="time-axis-hour" style={{ height: hourPx }}>
                {String(h).padStart(2, '0')}:00
              </div>
            ))}
          </div>

          {days.map((day) => {
            const isOpen = scheduleConfig.days.includes(day.getDay());
            const dayBookings = bookings
              .filter((b) => isSameDay(new Date(b.start_at), day))
              .sort((a, b) => a.start_at.localeCompare(b.start_at));
            const subLinesCount = scheduleConfig.slot_min === 15 ? 3 : scheduleConfig.slot_min === 30 ? 1 : 0;
            const showLunch = isOpen && scheduleConfig.lunch_enabled && lunchEndMin > lunchStartMin;
            const lunchTop = Math.max(0, ((lunchStartMin - startHour * 60) / 60) * hourPx);
            const lunchHeight = Math.max(18, ((lunchEndMin - lunchStartMin) / 60) * hourPx);
            const offBeforeH = Math.max(0, ((cfgStartMin - startHour * 60) / 60) * hourPx);
            const offAfterTop = Math.max(0, ((cfgEndMin - startHour * 60) / 60) * hourPx);
            const totalGridH = hours.length * hourPx;
            const offAfterH = Math.max(0, totalGridH - offAfterTop);
            return (
              <div key={day.toISOString()} className={`time-col ${!isOpen ? 'is-closed' : ''}`}>
                {hours.map((h) => (
                  <div key={h} className="time-cell-line" style={{ height: hourPx }}>
                    {subLinesCount > 0 &&
                      Array.from({ length: subLinesCount }, (_, idx) => (
                        <div
                          key={idx}
                          className="slot-subline"
                          style={{ top: `${((idx + 1) / (subLinesCount + 1)) * 100}%` }}
                        />
                      ))}
                  </div>
                ))}
                {!isOpen && (
                  <div className="closed-day-overlay">
                    <span>Dia indisponível</span>
                  </div>
                )}
                {isOpen && offBeforeH > 2 && <div className="off-hours-overlay" style={{ top: 0, height: offBeforeH }} />}
                {isOpen && offAfterH > 2 && <div className="off-hours-overlay" style={{ top: offAfterTop, height: offAfterH }} />}
                {showLunch && (
                  <div className="lunch-overlay" style={{ top: lunchTop, height: lunchHeight }}>
                    <Coffee size={isSingleDay ? 13 : 11} />
                    <span>{isSingleDay ? `Pausa · Almoço (${scheduleConfig.lunch_start}–${scheduleConfig.lunch_end})` : `Almoço`}</span>
                  </div>
                )}
                {isSameDay(day, today) && showNowLine && <div className="now-line" style={{ top: nowTop }} />}
                {dayBookings.map((b) => {
                  const stDt = new Date(b.start_at);
                  const enDt = new Date(b.end_at);
                  const startM = stDt.getHours() * 60 + stDt.getMinutes();
                  const endM = Math.max(startM + 30, enDt.getHours() * 60 + enDt.getMinutes());
                  const top = Math.max(0, ((startM - startHour * 60) / 60) * hourPx);
                  const height = Math.max(isMobile ? 42 : 36, ((endM - startM) / 60) * hourPx - 3);
                  const isCompact = !isSingleDay && height < 44;
                  const col = STATUS_COLORS[b.status] ?? STATUS_COLORS.pending;
                  const timeStr = stDt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                  const endStr = enDt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className={`cal-event-block ${isSingleDay ? 'is-day-wide' : ''} ${isCompact ? 'is-compact' : ''}`}
                      style={{ top, height, background: col.bg, borderColor: col.border }}
                      onClick={() => {
                        haptic();
                        onSelectBooking(b);
                      }}
                    >
                      {isCompact ? (
                        <div className="cal-event-inline">
                          <span className="cal-event-time" style={{ color: col.text }}>{timeStr}</span>
                          <span className="cal-event-title">{b.guest_name}</span>
                        </div>
                      ) : (
                        <>
                          <div className="cal-event-top">
                            <span className="cal-event-time" style={{ color: col.text }}>
                              {isSingleDay ? `${timeStr} – ${endStr}` : timeStr}
                            </span>
                            {isSingleDay && (
                              <span className="cal-event-dot-label" style={{ color: col.text }}>
                                {col.label}
                              </span>
                            )}
                          </div>
                          <div className="cal-event-title">{b.guest_name}</div>
                          {(height >= 50 || isSingleDay) && (
                            <div className="cal-event-sub" style={{ color: col.text }}>
                              {b.service_name}
                              {isSingleDay && b.notes ? ` · ${b.notes}` : ''}
                            </div>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="cal-shell" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      <div className="cal-toolbar">
        <div className="cal-period-wrap">
          <div className="cal-period-label">{periodTitle}</div>
          {mode === 'day' && (
            <span className="cal-day-badge">
              {selectedDayBookings.length} {selectedDayBookings.length === 1 ? 'horário' : 'horários'}
            </span>
          )}
          <button type="button" className="cal-config-badge desktop-only" onClick={() => { haptic(); onOpenSettings(); }} title="Editar horários disponíveis">
            {formatDaysSummary(scheduleConfig.days)} · {scheduleConfig.start}–{scheduleConfig.end} · {scheduleConfig.slot_min}m
            {scheduleConfig.lunch_enabled ? ` · Almoço ${scheduleConfig.lunch_start}–${scheduleConfig.lunch_end}` : ''}
          </button>
        </div>
        <div className="cal-nav-group">
          <button type="button" className="icon-btn" aria-label="Anterior" onClick={() => shift(-1)}>
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="btn-ghost cal-today-btn"
            onClick={() => {
              haptic();
              onChangeCursor(new Date());
            }}
          >
            Hoje
          </button>
          <button type="button" className="icon-btn" aria-label="Próximo" onClick={() => shift(1)}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {/* Mobile 7-Day Quick Date Strip (Dia mode) */}
      {isMobile && mode === 'day' && (
        <div className="mobile-week-strip" role="tablist" aria-label="Dias da semana">
          {weekDays.map((d) => {
            const active = isSameDay(d, cursor);
            const isTd = isSameDay(d, today);
            const dayItems = bookings.filter((b) => isSameDay(new Date(b.start_at), d));
            return (
              <button
                key={d.toISOString()}
                type="button"
                role="tab"
                aria-selected={active}
                className={`strip-day ${active ? 'is-active' : ''} ${isTd ? 'is-today' : ''}`}
                onClick={() => {
                  haptic();
                  onChangeCursor(d);
                }}
              >
                <span className="strip-wd">{WEEKDAYS_SHORT[d.getDay()]}</span>
                <span className="strip-dn">{d.getDate()}</span>
                <span className="strip-dots" aria-hidden="true">
                  {dayItems.slice(0, 3).map((b) => (
                    <span
                      key={b.id}
                      className="strip-dot"
                      style={{ background: active ? '#090b12' : (STATUS_COLORS[b.status] ?? STATUS_COLORS.pending).dot }}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {mode === 'day' && renderTimeGrid([cursor])}
      {mode === 'week' && (
        <>
          {isMobile && (
            <div className="swipe-hint">Deslize horizontalmente para ver os 7 dias · toque no dia para abrir</div>
          )}
          {renderTimeGrid(weekDays)}
        </>
      )}
      {mode === 'month' && (
        <div className="month-shell">
          <div className="month-weekdays">
            {WEEKDAYS.map((w, i) => (
              <div key={w} className="month-weekday">
                {isMobile ? WEEKDAYS_SHORT[i] : w}
              </div>
            ))}
          </div>
          <div className="month-grid">
            {monthCells.map((day) => {
              const outside = day.getMonth() !== cursor.getMonth();
              const isToday = isSameDay(day, today);
              const isSelected = isSameDay(day, cursor);
              const isOpen = scheduleConfig.days.includes(day.getDay());
              const dayBookings = bookings
                .filter((b) => isSameDay(new Date(b.start_at), day))
                .sort((a, b) => a.start_at.localeCompare(b.start_at));
              return (
                <div
                  key={day.toISOString()}
                  role="button"
                  tabIndex={0}
                  className={`month-cell ${outside ? 'is-outside' : ''} ${!isOpen ? 'is-closed' : ''} ${isToday ? 'is-today' : ''} ${isMobile && isSelected ? 'is-selected' : ''}`}
                  onClick={() => {
                    haptic();
                    if (isMobile) {
                      onChangeCursor(day);
                    } else {
                      onJumpToDay(day);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      haptic();
                      if (isMobile) onChangeCursor(day);
                      else onJumpToDay(day);
                    }
                  }}
                >
                  <div className="month-cell-top">
                    <span className="month-cell-num">{day.getDate()}</span>
                    {!isMobile && !isOpen && <span className="closed-tag">Fechado</span>}
                    {!isMobile && isOpen && dayBookings.length > 0 && (
                      <span className="month-cell-count">{dayBookings.length}</span>
                    )}
                  </div>

                  {isMobile ? (
                    <div className="month-dots" aria-hidden="true">
                      {dayBookings.slice(0, 4).map((b) => (
                        <span
                          key={b.id}
                          className="month-dot"
                          style={{ background: (STATUS_COLORS[b.status] ?? STATUS_COLORS.pending).dot }}
                        />
                      ))}
                      {dayBookings.length > 4 && <span className="month-dot-more">+</span>}
                    </div>
                  ) : (
                    <>
                      {dayBookings.slice(0, 4).map((b) => {
                        const col = STATUS_COLORS[b.status] ?? STATUS_COLORS.pending;
                        const hh = new Date(b.start_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                        return (
                          <button
                            key={b.id}
                            type="button"
                            className="month-pill"
                            style={{ background: col.bg, borderColor: col.border }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectBooking(b);
                            }}
                          >
                            <span style={{ color: col.text, fontFamily: 'var(--font-mono)', marginRight: 5 }}>{hh}</span>
                            {b.guest_name}
                          </button>
                        );
                      })}
                      {dayBookings.length > 4 && (
                        <span className="month-more">+{dayBookings.length - 4} mais</span>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Mobile Selected-Day Agenda Sheet right below Month Grid */}
          {isMobile && (
            <div className="month-day-agenda">
              <div className="month-day-agenda-head">
                <div>
                  <div className="month-day-agenda-title">
                    {cursor.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}
                  </div>
                  <div className="month-day-agenda-sub">
                    {selectedDayBookings.length === 0
                      ? 'Nenhum horário agendado'
                      : `${selectedDayBookings.length} ${selectedDayBookings.length === 1 ? 'agendamento' : 'agendamentos'}`}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    haptic();
                    onJumpToDay(cursor);
                  }}
                >
                  Abrir dia <ArrowUpRight size={14} />
                </button>
              </div>

              {selectedDayBookings.length > 0 && (
                <div className="month-day-agenda-list">
                  {selectedDayBookings.map((b) => {
                    const col = STATUS_COLORS[b.status] ?? STATUS_COLORS.pending;
                    const startStr = new Date(b.start_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                    const endStr = new Date(b.end_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                    return (
                      <div
                        key={b.id}
                        className="agenda-item"
                        style={{ borderLeftColor: col.dot }}
                        onClick={() => {
                          haptic();
                          onSelectBooking(b);
                        }}
                      >
                        <div className="agenda-item-main">
                          <div className="agenda-item-time" style={{ color: col.text }}>
                            <Clock size={12} /> {startStr} – {endStr}
                          </div>
                          <div className="agenda-item-name">{b.guest_name}</div>
                          <div className="agenda-item-service">{b.service_name}</div>
                        </div>
                        <a
                          href={`https://wa.me/55${b.guest_phone.replace(/\D/g, '').replace(/^55/, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="icon-btn"
                          aria-label={`WhatsApp de ${b.guest_name}`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MessageCircle size={17} />
                        </a>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
