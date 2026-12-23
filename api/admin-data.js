import {
  BOOKINGS_PREFIX,
  BOOKING_STATUSES,
  CONFIG_PATH,
  LEADS_PREFIX,
  LEAD_STATUSES,
  deleteBlob,
  listAllJson,
  loadScheduleConfig,
  normalizeScheduleConfig,
  parseBody,
  readBlobJson,
  sanitizeId,
  validateScheduleConfig,
  verifyToken,
  writeBlobJson,
} from './_lib/store.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const sessionSecret = (process.env.ADMIN_API_SECRET || '').trim();
  if (!sessionSecret || !process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({ ok: false, error: 'Servidor admin não configurado.' });
  }

  const session = verifyToken(String(req.headers.authorization || ''), sessionSecret);
  if (!session) {
    return res.status(401).json({ ok: false, error: 'Sessão expirada. Faça login novamente.' });
  }

  try {
    if (req.method === 'GET') {
      const [bookings, leads, config] = await Promise.all([
        listAllJson(BOOKINGS_PREFIX),
        listAllJson(LEADS_PREFIX),
        loadScheduleConfig(),
      ]);
      bookings.sort((a, b) => String(b.start_at || '').localeCompare(String(a.start_at || '')));
      leads.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      return res.status(200).json({ ok: true, bookings, leads, config });
    }

    if (req.method === 'PATCH') {
      const body = parseBody(req);
      const kind = body.kind === 'lead' ? 'lead' : 'booking';
      const id = sanitizeId(body.id);
      const status = String(body.status || '').trim();
      const allowed = kind === 'lead' ? LEAD_STATUSES : BOOKING_STATUSES;
      if (!id || !allowed.has(status)) {
        return res.status(400).json({ ok: false, error: 'Dados inválidos para atualização.' });
      }
      const pathname = `${kind === 'lead' ? LEADS_PREFIX : BOOKINGS_PREFIX}${id}.json`;
      const existing = await readBlobJson(pathname);
      if (!existing) {
        return res.status(404).json({ ok: false, error: 'Registro não encontrado.' });
      }
      const updated = {
        ...existing,
        status,
        updated_at: new Date().toISOString(),
      };
      await writeBlobJson(pathname, updated);
      return res.status(200).json({ ok: true, item: updated });
    }

    if (req.method === 'PUT') {
      const body = parseBody(req);
      const normalized = normalizeScheduleConfig(body.config || body);
      const err = validateScheduleConfig(normalized);
      if (err) {
        return res.status(400).json({ ok: false, error: err });
      }
      await writeBlobJson(CONFIG_PATH, normalized);
      return res.status(200).json({ ok: true, config: normalized });
    }

    if (req.method === 'DELETE') {
      const kind = String((req.query && req.query.kind) || 'booking') === 'lead' ? 'lead' : 'booking';
      const id = sanitizeId(req.query && req.query.id);
      if (!id) {
        return res.status(400).json({ ok: false, error: 'ID inválido.' });
      }
      const pathname = `${kind === 'lead' ? LEADS_PREFIX : BOOKINGS_PREFIX}${id}.json`;
      await deleteBlob(pathname);
      return res.status(200).json({ ok: true, deleted: true, id, kind });
    }

    res.setHeader('Allow', 'GET, PATCH, PUT, DELETE');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    console.error('[BARBER_ADMIN_DATA_ERR]', err && err.message ? err.message : 'unknown');
    return res.status(502).json({ ok: false, error: 'Erro interno ao processar dados do admin.' });
  }
}
