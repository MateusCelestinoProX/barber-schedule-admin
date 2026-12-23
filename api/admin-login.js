import { safeEq, signToken } from './_lib/store.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  const email = String((body && body.email) || '').trim().toLowerCase();
  const password = String((body && body.password) || '');

  const expectedEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const expectedPass = process.env.ADMIN_PASS || '';
  const sessionSecret = (process.env.ADMIN_API_SECRET || '').trim();

  if (!sessionSecret || !expectedEmail || !expectedPass) {
    return res.status(503).json({ ok: false, error: 'Autenticação do servidor não configurada.' });
  }
  if (!safeEq(email, expectedEmail) || !safeEq(password, expectedPass)) {
    return res.status(401).json({ ok: false, error: 'E-mail ou senha incorretos.' });
  }

  const token = signToken(expectedEmail, sessionSecret);
  return res.status(200).json({ ok: true, email: expectedEmail, token });
}
