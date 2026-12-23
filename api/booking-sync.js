import crypto from 'node:crypto';
import {
  BOOKINGS_PREFIX,
  TENANT_SLUG,
  listAllJson,
  loadScheduleConfig,
  normalizePhone,
  parseBody,
  parseTimeToMinutes,
  setCors,
  toBrtParts,
  writeBlobJson,
} from './_lib/store.js';

// Endpoint público de criação de agendamento Barber Studio com validação de expediente e bloqueio de colisão.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  setCors(req, res, 'POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({ ok: false, error: 'Armazenamento não configurado.' });
  }

  try {
    const payload = parseBody(req);
    const tenantSlug = String(payload.tenantSlug || TENANT_SLUG).trim();
    if (tenantSlug !== TENANT_SLUG) {
      return res.status(400).json({ ok: false, error: 'Tenant inválido para este endpoint.' });
    }

    const guestName = String(payload.guestName || payload.name || '').trim().slice(0, 120);
    const phoneKey = normalizePhone(payload.guestPhone || payload.phone || '');
    const serviceName = String(payload.serviceName || payload.service || 'Agendamento').trim().slice(0, 120) || 'Agendamento';
    const startAt = String(payload.startAt || '').trim();
    const endAt = String(payload.endAt || '').trim();
    const notes = String(payload.notes || '').trim().slice(0, 1500);

    if (guestName.length < 2) {
      return res.status(400).json({ ok: false, error: 'Informe seu nome (mínimo 2 caracteres).' });
    }
    if (phoneKey.length < 10) {
      return res.status(400).json({ ok: false, error: 'Informe um WhatsApp válido com DDD.' });
    }

    const startDate = new Date(startAt);
    const endDate = new Date(endAt);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
      return res.status(400).json({ ok: false, error: 'Horário inválido.' });
    }

    const durationMin = Math.round((endDate.getTime() - startDate.getTime()) / 60000);
    if (durationMin < 15 || durationMin > 480) {
      return res.status(400).json({ ok: false, error: 'Duração do atendimento inválida.' });
    }

    if (startDate.getTime() < Date.now() - 5 * 60 * 1000) {
      return res.status(400).json({ ok: false, error: 'Escolha um horário futuro.' });
    }

    const config = await loadScheduleConfig();
    const startBrt = toBrtParts(startDate);
    const endBrt = toBrtParts(endDate);
    if (startBrt.dateIso !== endBrt.dateIso) {
      return res.status(400).json({ ok: false, error: 'O agendamento deve iniciar e terminar no mesmo dia.' });
    }
    if (!config.days.includes(startBrt.dayOfWeek)) {
      return res.status(400).json({ ok: false, error: 'Este dia da semana não está disponível para agendamento.' });
    }

    const cfgStart = parseTimeToMinutes(config.start, 540);
    const cfgEnd = parseTimeToMinutes(config.end, 1200);
    if (startBrt.minutesOfDay < cfgStart || endBrt.minutesOfDay > cfgEnd) {
      return res.status(400).json({ ok: false, error: 'Horário fora do expediente configurado.' });
    }
    if (config.lunch_enabled) {
      const lStart = parseTimeToMinutes(config.lunch_start, 720);
      const lEnd = parseTimeToMinutes(config.lunch_end, 810);
      if (startBrt.minutesOfDay < lEnd && endBrt.minutesOfDay > lStart) {
        return res.status(400).json({ ok: false, error: 'Este horário está dentro da pausa de almoço.' });
      }
    }

    // Bloqueio real de double-booking
    const startMs = startDate.getTime();
    const endMs = endDate.getTime();
    const existing = await listAllJson(BOOKINGS_PREFIX);
    const hasCollision = existing.some((b) => {
      if (!b || b.status === 'cancelled' || !b.start_at || !b.end_at) return false;
      const bStart = new Date(b.start_at).getTime();
      const bEnd = new Date(b.end_at).getTime();
      if (Number.isNaN(bStart) || Number.isNaN(bEnd)) return false;
      return startMs < bEnd && endMs > bStart;
    });

    if (hasCollision) {
      return res.status(409).json({
        ok: false,
        error: 'Este horário acabou de ser reservado. Escolha outro horário disponível.',
      });
    }

    const bookingId = `bk-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const nowIso = new Date().toISOString();

    const record = {
      id: bookingId,
      tenant_slug: TENANT_SLUG,
      guest_name: guestName,
      guest_phone: phoneKey,
      service_name: serviceName,
      start_at: startDate.toISOString(),
      end_at: endDate.toISOString(),
      duration_min: durationMin,
      status: 'pending',
      notes,
      source: String(payload.source || 'clients-minisites-booking').slice(0, 80),
      created_at: nowIso,
      updated_at: nowIso,
    };

    await writeBlobJson(`${BOOKINGS_PREFIX}${bookingId}.json`, record);

    return res.status(200).json({
      ok: true,
      persisted: true,
      bookingId,
      status: record.status,
      start_at: record.start_at,
      end_at: record.end_at,
    });
  } catch (err) {
    console.error('[BARBER_BOOKING_SYNC_ERR]', err && err.message ? err.message : 'unknown');
    return res.status(502).json({ ok: false, error: 'Erro ao registrar agendamento.' });
  }
}
