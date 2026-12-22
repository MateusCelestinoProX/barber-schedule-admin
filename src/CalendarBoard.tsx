import { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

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

const START_HOUR = 8;
const END_HOUR = 21;
const HOUR_PX = 56;
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

const STATUS_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  pending: { bg: 'rgba(245, 158, 11, 0.24)', border: 'rgba(245, 158, 11, 0.7)', text: '#fde68a' },
  confirmed: { bg: 'rgba(16, 185, 129, 0.24)', border: 'rgba(16, 185, 129, 0.7)', text: '#a7f3d0' },
  completed: { bg: 'rgba(139, 92, 246, 0.24)', border: 'rgba(139, 92, 246, 0.7)', text: '#ddd6fe' },
  cancelled: { bg: 'rgba(239, 68, 68, 0.16)', border: 'rgba(239, 68, 68, 0.5)', text: '#fecaca' },
};

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function isSameDay(a: Date, b: Date): boolean {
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
  onChangeCursor,
  onJumpToDay,
  onSelectBooking,
}: {
  mode: CalViewMode;
  cursor: Date;
  bookings: CalendarBooking[];
  onChangeCursor: (d: Date) => void;
  onJumpToDay: (d: Date) => void;
  onSelectBooking: (b: CalendarBooking) => void;
}) {
  const today = useMemo(() => startOfDay(new Date()), []);
  const nowMin = useMemo(() => {
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes();
  }, []);
  const showNowLine = nowMin >= START_HOUR * 60 && nowMin <= (END_HOUR + 1) * 60;
  const nowTop = ((nowMin - START_HOUR * 60) / 60) * HOUR_PX;

  const weekDays = useMemo(() => {
    const sw = startOfWeek(cursor);
    return Array.from({ length: 7 }, (_, i) => new Date(sw.getFullYear(), sw.getMonth(), sw.getDate() + i));
  }, [cursor]);

  const monthCells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [cursor]);

  const periodTitle = useMemo(() => {
    if (mode === 'day') {
      return cursor.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
    }
    if (mode === 'week') {
      const a = weekDays[0];
      const b = weekDays[6];
      const fmt = (d: Date) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
      return `${fmt(a)} – ${fmt(b)} · ${b.getFullYear()}`;
    }
    return `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`;
  }, [mode, cursor, weekDays]);

  const shift = (dir: -1 | 1) => {
    const next = new Date(cursor);
    if (mode === 'day') next.setDate(next.getDate() + dir);
    else if (mode === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setMonth(next.getMonth() + dir);
    onChangeCursor(next);
  };

  const renderTimeGrid = (days: Date[]) => {
    const colTemplate = `60px repeat(${days.length}, minmax(0, 1fr))`;
    return (
      <div className="time-grid-scroll">
        <div className="time-grid-header" style={{ gridTemplateColumns: colTemplate }}>
          <div />
          {days.map((d) => (
            <div key={d.toISOString()} className={`time-day-head ${isSameDay(d, today) ? 'is-today' : ''}`}>
              <div className="wd">{WEEKDAYS[d.getDay()]}</div>
              <div className="dn">{d.getDate()}</div>
            </div>
          ))}
        </div>

        <div className="time-grid-body" style={{ gridTemplateColumns: colTemplate }}>
          <div className="time-axis">
            {HOURS.map((h) => (
              <div key={h} className="time-axis-hour">
                {String(h).padStart(2, '0')}:00
              </div>
            ))}
          </div>

          {days.map((day) => {
            const dayBookings = bookings.filter((b) => isSameDay(new Date(b.start_at), day));
            return (
              <div key={day.toISOString()} className="time-col">
                {HOURS.map((h) => (
                  <div key={h} className="time-cell-line" />
                ))}
                {isSameDay(day, today) && showNowLine && <div className="now-line" style={{ top: nowTop }} />}
                {dayBookings.map((b) => {
                  const stDt = new Date(b.start_at);
                  const enDt = new Date(b.end_at);
                  const startM = stDt.getHours() * 60 + stDt.getMinutes();
                  const endM = Math.max(startM + 30, enDt.getHours() * 60 + enDt.getMinutes());
                  const top = Math.max(0, ((startM - START_HOUR * 60) / 60) * HOUR_PX);
                  const height = Math.max(32, ((endM - startM) / 60) * HOUR_PX - 3);
                  const col = STATUS_COLORS[b.status] ?? STATUS_COLORS.pending;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className="cal-event-block"
                      style={{ top, height, background: col.bg, borderColor: col.border }}
                      onClick={() => onSelectBooking(b)}
                    >
                      <div className="cal-event-time" style={{ color: col.text }}>
                        {stDt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      <div className="cal-event-title">{b.guest_name}</div>
                      {height >= 48 && <div className="cal-event-sub" style={{ color: col.text }}>{b.service_name}</div>}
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
    <div>
      <div className="cal-toolbar">
        <div className="cal-period-label">{periodTitle}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button type="button" className="icon-btn" aria-label="Anterior" onClick={() => shift(-1)}>
            <ChevronLeft size={16} />
          </button>
          <button type="button" className="btn-ghost" onClick={() => onChangeCursor(new Date())}>
            Hoje
          </button>
          <button type="button" className="icon-btn" aria-label="Próximo" onClick={() => shift(1)}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {mode === 'day' && renderTimeGrid([cursor])}
      {mode === 'week' && renderTimeGrid(weekDays)}
      {mode === 'month' && (
        <div>
          <div className="month-weekdays">
            {WEEKDAYS.map((w) => (
              <div key={w} className="month-weekday">{w}</div>
            ))}
          </div>
          <div className="month-grid">
            {monthCells.map((day) => {
              const outside = day.getMonth() !== cursor.getMonth();
              const isToday = isSameDay(day, today);
              const dayBookings = bookings
                .filter((b) => isSameDay(new Date(b.start_at), day))
                .sort((a, b) => a.start_at.localeCompare(b.start_at));
              return (
                <div
                  key={day.toISOString()}
                  className={`month-cell ${outside ? 'is-outside' : ''} ${isToday ? 'is-today' : ''}`}
                  onClick={() => onJumpToDay(day)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="month-cell-num">{day.getDate()}</span>
                    {dayBookings.length > 0 && (
                      <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                        {dayBookings.length}
                      </span>
                    )}
                  </div>
                  {dayBookings.slice(0, 3).map((b) => {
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
                        <span style={{ color: col.text, fontFamily: 'var(--font-mono)', marginRight: 4 }}>{hh}</span>
                        {b.guest_name}
                      </button>
                    );
                  })}
                  {dayBookings.length > 3 && (
                    <span style={{ fontSize: 10, color: 'var(--text-muted)', paddingLeft: 4 }}>
                      +{dayBookings.length - 3} mais
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
