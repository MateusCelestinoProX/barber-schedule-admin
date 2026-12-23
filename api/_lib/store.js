import crypto from 'node:crypto';
import { del, get, list, put } from '@vercel/blob';

export const TENANT_SLUG = 'barber-schedule';
export const CONFIG_PATH = 'barber/config.json';
export const BOOKINGS_PREFIX = 'barber/bookings/';
export const LEADS_PREFIX = 'barber/leads/';

export const ALLOWED_ORIGINS = new Set([
  'https://clients-minisites-booking.vercel.app',
  'https://barber-studio-schedule.vercel.app',
  'https://barber-schedule-admin.vercel.app',
]);

export const SLOT_INTERVALS = [15, 30, 45, 60];
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const BOOKING_STATUSES = new Set(['pending', 'confirmed', 'completed', 'cancelled']);
export const LEAD_STATUSES = new Set(['new', 'confirmed', 'completed', 'cancelled']);

export const DEFAULT_SCHEDULE_CONFIG = {
  days: [2, 3, 4, 5, 6],
  start: '09:00',
  end: '20:00',
  slot_min: 30,
  lunch_enabled: true,
  lunch_start: '12:00',
  lunch_end: '13:30',
};

export function setCors(req, res, methods = 'GET, POST, OPTIONS') {
  const origin = String(req.headers.origin || '');
  if (ALLOWED_ORIGINS.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', 'https://clients-minisites-booking.vercel.app');
  }
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Vary', 'Origin');
}

export function parseBody(req) {
  let raw = req.body;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return raw && typeof raw === 'object' ? raw : {};
}

export function safeEq(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export function signToken(email, secret) {
  const payload = Buffer.from(
    JSON.stringify({ email, exp: Date.now() + 12 * 60 * 60 * 1000 }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyToken(authHeader, secret) {
  if (!secret || !authHeader || !authHeader.startsWith('Bearer ')) return null;
  const raw = authHeader.slice(7).trim();
  const parts = raw.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  const a = Buffer.from(sigB64, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function normalizePhone(raw) {
  let d = String(raw || '').replace(/\D+/g, '');
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
  return d.slice(0, 20);
}

export function sanitizeId(raw) {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
}

export function parseTimeToMinutes(value, fallback) {
  if (typeof value !== 'string' || !TIME_RE.test(value)) return fallback;
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}

export function toBrtParts(date) {
  const brt = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  const year = brt.getUTCFullYear();
  const month = String(brt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(brt.getUTCDate()).padStart(2, '0');
  return {
    dateIso: `${year}-${month}-${day}`,
    dayOfWeek: brt.getUTCDay(),
    minutesOfDay: brt.getUTCHours() * 60 + brt.getUTCMinutes(),
  };
}

export function normalizeScheduleConfig(raw, fallback = DEFAULT_SCHEDULE_CONFIG) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const rawDays = Array.isArray(obj.days)
    ? Array.from(
        new Set(
          obj.days
            .map(Number)
            .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
        )
      ).sort((a, b) => a - b)
    : fallback.days;
  const rawSlot = Number(obj.slot_min);
  const slotMin = SLOT_INTERVALS.includes(rawSlot) ? rawSlot : fallback.slot_min;
  const start = typeof obj.start === 'string' && TIME_RE.test(obj.start) ? obj.start : fallback.start;
  const end = typeof obj.end === 'string' && TIME_RE.test(obj.end) ? obj.end : fallback.end;
  const lunchEnabled = typeof obj.lunch_enabled === 'boolean' ? obj.lunch_enabled : fallback.lunch_enabled;
  const lunchStart =
    typeof obj.lunch_start === 'string' && TIME_RE.test(obj.lunch_start)
      ? obj.lunch_start
      : fallback.lunch_start;
  const lunchEnd =
    typeof obj.lunch_end === 'string' && TIME_RE.test(obj.lunch_end)
      ? obj.lunch_end
      : fallback.lunch_end;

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

export function validateScheduleConfig(cfg) {
  if (!Array.isArray(cfg.days) || !cfg.days.length) {
    return 'Selecione pelo menos 1 dia da semana disponível.';
  }
  if (!TIME_RE.test(cfg.start) || !TIME_RE.test(cfg.end)) {
    return 'Informe horários de início e fim válidos (HH:MM).';
  }
  const startMin = parseTimeToMinutes(cfg.start, 0);
  const endMin = parseTimeToMinutes(cfg.end, 0);
  if (endMin <= startMin) {
    return 'O horário de término deve ser maior que o horário de início.';
  }
  if (endMin - startMin < cfg.slot_min) {
    return 'O expediente precisa comportar pelo menos 1 horário disponível.';
  }
  if (!SLOT_INTERVALS.includes(cfg.slot_min)) {
    return 'Escolha um intervalo válido: 15, 30, 45 ou 60 min.';
  }
  if (cfg.lunch_enabled) {
    if (!TIME_RE.test(cfg.lunch_start) || !TIME_RE.test(cfg.lunch_end)) {
      return 'Informe horários de almoço válidos (HH:MM).';
    }
    const lStart = parseTimeToMinutes(cfg.lunch_start, 0);
    const lEnd = parseTimeToMinutes(cfg.lunch_end, 0);
    if (lEnd <= lStart) {
      return 'O fim da pausa de almoço deve ser maior que o início.';
    }
    if (lStart < startMin || lEnd > endMin) {
      return 'A pausa de almoço deve ficar dentro do horário de expediente.';
    }
  }
  return null;
}

export async function readBlobJson(pathname) {
  try {
    const res = await get(pathname, { access: 'private', useCache: false });
    if (!res || res.statusCode !== 200 || !res.stream) return null;
    return await new Response(res.stream).json();
  } catch (err) {
    if (err && (err.name === 'BlobNotFoundError' || /not found/i.test(String(err.message || '')))) {
      return null;
    }
    throw err;
  }
}

export async function writeBlobJson(pathname, data) {
  return put(pathname, JSON.stringify(data), {
    access: 'private',
    contentType: 'application/json',
    allowOverwrite: true,
    addRandomSuffix: false,
  });
}

export async function deleteBlob(pathname) {
  try {
    await del(pathname);
  } catch (err) {
    if (err && (err.name === 'BlobNotFoundError' || /not found/i.test(String(err.message || '')))) {
      return;
    }
    throw err;
  }
}

export async function listAllJson(prefix) {
  const pathnames = [];
  let cursor;
  do {
    const page = await list({ prefix, limit: 1000, cursor });
    for (const blob of page.blobs || []) {
      if (blob.pathname.endsWith('.json')) {
        pathnames.push(blob.pathname);
      }
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  if (pathnames.length === 0) return [];
  const items = await Promise.all(pathnames.map((p) => readBlobJson(p)));
  return items.filter(Boolean);
}

export async function loadScheduleConfig() {
  const raw = await readBlobJson(CONFIG_PATH);
  return normalizeScheduleConfig(raw, DEFAULT_SCHEDULE_CONFIG);
}
