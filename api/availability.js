import {
  BOOKINGS_PREFIX,
  DATE_RE,
  TENANT_SLUG,
  listAllJson,
  loadScheduleConfig,
  setCors,
  toBrtParts,
} from './_lib/store.js';

// Endpoint público (ZERO PII): expõe apenas a configuração de horários e faixas ocupadas.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  setCors(req, res, 'GET, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, OPTIONS');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({ ok: false, error: 'Armazenamento não configurado.' });
  }

  try {
    const dateFilter = String((req.query && req.query.date) || '').trim();
    const filterValid = DATE_RE.test(dateFilter);
    const nowCutoffMs = Date.now() - 24 * 60 * 60 * 1000;

    const [config, bookings] = await Promise.all([
      loadScheduleConfig(),
      listAllJson(BOOKINGS_PREFIX),
    ]);

    const busySlots = bookings
      .filter((b) => b && b.status !== 'cancelled' && b.start_at && b.end_at)
      .filter((b) => {
        const s = new Date(b.start_at);
        if (Number.isNaN(s.getTime()) || s.getTime() < nowCutoffMs) return false;
        if (!filterValid) return true;
        return toBrtParts(s).dateIso === dateFilter;
      })
      .map((b) => ({
        start_at: b.start_at,
        end_at: b.end_at,
      }))
      .sort((a, b) => a.start_at.localeCompare(b.start_at));

    return res.status(200).json({
      ok: true,
      tenantSlug: TENANT_SLUG,
      config,
      busySlots,
    });
  } catch (err) {
    console.error('[BARBER_AVAILABILITY_ERR]', err && err.message ? err.message : 'unknown');
    return res.status(502).json({ ok: false, error: 'Erro ao consultar disponibilidade.' });
  }
}
