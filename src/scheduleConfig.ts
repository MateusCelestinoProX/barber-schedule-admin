export type SlotInterval = 15 | 30 | 45 | 60;

export interface ScheduleConfig {
  days: number[]; // 0=Dom .. 6=Sab
  start: string; // "HH:MM"
  end: string; // "HH:MM"
  slot_min: SlotInterval;
  lunch_enabled: boolean;
  lunch_start: string; // "HH:MM"
  lunch_end: string; // "HH:MM"
}

export const SLOT_INTERVALS: SlotInterval[] = [15, 30, 45, 60];

export const WEEKDAYS_META: { id: number; short: string; full: string }[] = [
  { id: 0, short: 'Dom', full: 'Domingo' },
  { id: 1, short: 'Seg', full: 'Segunda' },
  { id: 2, short: 'Ter', full: 'Terça' },
  { id: 3, short: 'Qua', full: 'Quarta' },
  { id: 4, short: 'Qui', full: 'Quinta' },
  { id: 5, short: 'Sex', full: 'Sexta' },
  { id: 6, short: 'Sáb', full: 'Sábado' },
];

export const DEFAULT_SCHEDULE_CONFIG: ScheduleConfig = {
  days: [2, 3, 4, 5, 6],
  start: '09:00',
  end: '20:00',
  slot_min: 30,
  lunch_enabled: true,
  lunch_start: '12:00',
  lunch_end: '13:30',
};

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function parseTimeToMinutes(value: string, fallback: number): number {
  if (!TIME_RE.test(value)) return fallback;
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}

export function formatMinutesToTime(totalMin: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMin)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function normalizeScheduleConfig(raw: unknown, fallback: ScheduleConfig = DEFAULT_SCHEDULE_CONFIG): ScheduleConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawDays = Array.isArray(obj.days)
    ? Array.from(new Set(obj.days.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))).sort((a, b) => a - b)
    : fallback.days;
  const rawSlot = Number(obj.slot_min);
  const slotMin: SlotInterval = SLOT_INTERVALS.includes(rawSlot as SlotInterval)
    ? (rawSlot as SlotInterval)
    : fallback.slot_min;

  const start = typeof obj.start === 'string' && TIME_RE.test(obj.start) ? obj.start : fallback.start;
  const end = typeof obj.end === 'string' && TIME_RE.test(obj.end) ? obj.end : fallback.end;
  const lunchEnabled = typeof obj.lunch_enabled === 'boolean' ? obj.lunch_enabled : fallback.lunch_enabled;
  const lunchStart = typeof obj.lunch_start === 'string' && TIME_RE.test(obj.lunch_start) ? obj.lunch_start : fallback.lunch_start;
  const lunchEnd = typeof obj.lunch_end === 'string' && TIME_RE.test(obj.lunch_end) ? obj.lunch_end : fallback.lunch_end;

  return {
    days: rawDays.length > 0 ? rawDays : [...fallback.days],
    start,
    end,
    slot_min: slotMin,
    lunch_enabled: lunchEnabled,
    lunch_start: lunchStart,
    lunch_end: lunchEnd,
  };
}

export function validateScheduleConfig(cfg: ScheduleConfig): string | null {
  if (!cfg.days.length) return 'Selecione pelo menos 1 dia da semana disponível.';
  if (!TIME_RE.test(cfg.start) || !TIME_RE.test(cfg.end)) return 'Informe horários de início e fim válidos (HH:MM).';
  const startMin = parseTimeToMinutes(cfg.start, 0);
  const endMin = parseTimeToMinutes(cfg.end, 0);
  if (endMin <= startMin) return 'O horário de término deve ser maior que o horário de início.';
  if (endMin - startMin < cfg.slot_min) return 'O expediente precisa comportar pelo menos 1 horário disponível.';
  if (!SLOT_INTERVALS.includes(cfg.slot_min)) return 'Escolha um intervalo válido: 15, 30, 45 ou 60 min.';

  if (cfg.lunch_enabled) {
    if (!TIME_RE.test(cfg.lunch_start) || !TIME_RE.test(cfg.lunch_end)) {
      return 'Informe horários de almoço válidos (HH:MM).';
    }
    const lStart = parseTimeToMinutes(cfg.lunch_start, 0);
    const lEnd = parseTimeToMinutes(cfg.lunch_end, 0);
    if (lEnd <= lStart) return 'O fim da pausa de almoço deve ser maior que o início.';
    if (lStart < startMin || lEnd > endMin) {
      return 'A pausa de almoço deve ficar dentro do horário de expediente.';
    }
  }
  return null;
}

export function generatePreviewSlots(cfg: ScheduleConfig): string[] {
  const err = validateScheduleConfig(cfg);
  if (err) return [];
  const startMin = parseTimeToMinutes(cfg.start, 540);
  const endMin = parseTimeToMinutes(cfg.end, 1200);
  const lStart = parseTimeToMinutes(cfg.lunch_start, 720);
  const lEnd = parseTimeToMinutes(cfg.lunch_end, 810);
  const step = cfg.slot_min;
  const out: string[] = [];

  for (let m = startMin; m + step <= endMin; m += step) {
    const overlapsLunch = cfg.lunch_enabled && m < lEnd && m + step > lStart;
    if (overlapsLunch) continue;
    out.push(formatMinutesToTime(m));
  }
  return out;
}

export function formatDaysSummary(days: number[]): string {
  const sorted = Array.from(new Set(days)).sort((a, b) => a - b);
  if (sorted.length === 7) return 'Todos os dias';
  const key = sorted.join(',');
  if (key === '1,2,3,4,5') return 'Seg–Sex';
  if (key === '1,2,3,4,5,6') return 'Seg–Sáb';
  if (key === '2,3,4,5,6') return 'Ter–Sáb';
  return sorted.map((d) => WEEKDAYS_META.find((w) => w.id === d)?.short ?? '').filter(Boolean).join(', ');
}

export function loadLocalScheduleConfig(slug: string, fallback: ScheduleConfig): ScheduleConfig {
  try {
    const raw = window.localStorage.getItem(`schedule-config:${slug}`);
    if (!raw) return fallback;
    return normalizeScheduleConfig(JSON.parse(raw), fallback);
  } catch {
    return fallback;
  }
}

export function saveLocalScheduleConfig(slug: string, cfg: ScheduleConfig): void {
  try {
    window.localStorage.setItem(`schedule-config:${slug}`, JSON.stringify(cfg));
  } catch {
    // ignore quota errors
  }
}
