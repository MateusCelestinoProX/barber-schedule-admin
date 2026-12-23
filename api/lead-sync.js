import crypto from 'node:crypto';
import {
  DATE_RE,
  LEADS_PREFIX,
  TENANT_SLUG,
  TIME_RE,
  normalizePhone,
  parseBody,
  setCors,
  writeBlobJson,
} from './_lib/store.js';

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
    const name = String(payload.name || '').trim().slice(0, 120);
    const phone = normalizePhone(payload.phone || '');
    const serviceName = String(payload.service || payload.serviceName || 'Contato').trim().slice(0, 120);
    const preferredDate = String(payload.date || payload.preferred_date || '').trim();
    const preferredTime = String(payload.time || payload.preferred_time || '').trim();
    const notes = String(payload.notes || '').trim().slice(0, 1000);

    if (name.length < 2 || phone.length < 10) {
      return res.status(400).json({ ok: false, error: 'Informe nome e WhatsApp válidos com DDD.' });
    }

    const leadId = `ld-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const nowIso = new Date().toISOString();
    const record = {
      id: leadId,
      tenant_slug: TENANT_SLUG,
      name,
      phone,
      service_name: serviceName,
      preferred_date: DATE_RE.test(preferredDate) ? preferredDate : null,
      preferred_time: TIME_RE.test(preferredTime) ? preferredTime : null,
      notes,
      status: 'new',
      source: String(payload.source || 'barber-studio-schedule').slice(0, 80),
      created_at: nowIso,
      updated_at: nowIso,
    };

    await writeBlobJson(`${LEADS_PREFIX}${leadId}.json`, record);
    return res.status(200).json({ ok: true, persisted: true, leadId });
  } catch (err) {
    console.error('[BARBER_LEAD_SYNC_ERR]', err && err.message ? err.message : 'unknown');
    return res.status(502).json({ ok: false, error: 'Erro ao registrar contato.' });
  }
}
