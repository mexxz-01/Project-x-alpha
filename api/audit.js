const { getDb, initSchema } = require('./db');
const { setCorsHeaders, authenticateRequest } = require('./auth_util');

module.exports = async function handler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const session = authenticateRequest(req);
  if (!session) {
    return res.status(401).json({ ok: false, error: 'Authentication required to view audit logs.' });
  }

  try {
    await initSchema();
    const sql = getDb();
    const deviceId = String(req.query.device_id || '').trim();
    const rows = deviceId
      ? await sql.query(
          `SELECT id, device_id, command, ip, created_at FROM fleet_audit WHERE device_id = $1 ORDER BY created_at DESC LIMIT 50;`,
          [deviceId]
        )
      : await sql.query(
          `SELECT id, device_id, command, ip, created_at FROM fleet_audit ORDER BY created_at DESC LIMIT 50;`
        );

    return res.status(200).json({ ok: true, count: rows.length, logs: rows });
  } catch (err) {
    console.error('Audit API Error:', err.message);
    return res.status(500).json({ ok: false, error: 'Failed to load audit logs.' });
  }
};
