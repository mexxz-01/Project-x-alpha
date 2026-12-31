const { getDb, initSchema, logAudit } = require('./db');
const { setCorsHeaders, authenticateRequest, authenticateAgent } = require('./auth_util');
const crypto = require('crypto');

module.exports = async function handler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    await initSchema();
    const sql = getDb();

    // 1. GET: Poll pending command (for PC agent) or check command status (for UI)
    if (req.method === 'GET') {
      const deviceId = String(req.query.device_id || '').trim();
      const commandId = String(req.query.id || req.query.command_id || '').trim();
      const isPoll = req.query.poll === '1' || req.query.poll === 'true';

      // Agent polling for work (authenticated, revocation-checked, atomic claim in a single round-trip)
      if (isPoll && deviceId) {
        const agent = authenticateAgent(req, deviceId);
        if (!agent) {
          return res.status(401).json({ ok: false, error: 'Unauthorized: Agent authentication required to poll commands.' });
        }

        if (agent.role === 'agent') {
          const devRows = await sql.query(`SELECT revoked, token_version FROM fleet_devices WHERE id = $1;`, [deviceId]);
          if (devRows.length > 0 && (devRows[0].revoked || (devRows[0].token_version || 1) !== (agent.token_version || 1))) {
            return res.status(401).json({ ok: false, error: 'Unauthorized: Agent token revoked or expired.' });
          }
        }

        const rows = await sql.query(
          `UPDATE fleet_commands
           SET status = 'running'
           WHERE id = (
             SELECT id
             FROM fleet_commands
             WHERE device_id = $1 AND status = 'pending'
             ORDER BY created_at ASC
             LIMIT 1
             FOR UPDATE SKIP LOCKED
           )
           RETURNING id, device_id, command, payload, status, created_at;`,
          [deviceId]
        );

        return res.status(200).json({ ok: true, command: rows[0] || null });
      }

      // Querying commands, audit log, or inspection requires user authentication
      const session = authenticateRequest(req);
      if (!session) {
        return res.status(401).json({ ok: false, error: 'Authentication required to inspect command history.' });
      }

      if (req.query.audit === '1') {
        const rows = deviceId
          ? await sql.query(`SELECT id, device_id, command, ip, created_at FROM fleet_audit WHERE device_id = $1 ORDER BY created_at DESC LIMIT 50;`, [deviceId])
          : await sql.query(`SELECT id, device_id, command, ip, created_at FROM fleet_audit ORDER BY created_at DESC LIMIT 50;`);
        return res.status(200).json({ ok: true, count: rows.length, logs: rows });
      }

      // Query single command status
      if (commandId) {
        const rows = await sql.query(
          `SELECT id, device_id, command, payload, status, result, created_at, completed_at
           FROM fleet_commands
           WHERE id = $1;`,
          [commandId]
        );
        if (rows.length === 0) {
          return res.status(404).json({ ok: false, error: 'Command not found' });
        }
        return res.status(200).json({ ok: true, command: rows[0] });
      }

      // List recent commands for a device
      if (deviceId) {
        const rows = await sql.query(
          `SELECT id, device_id, command, status, created_at, completed_at
           FROM fleet_commands
           WHERE device_id = $1
           ORDER BY created_at DESC
           LIMIT 25;`,
          [deviceId]
        );
        return res.status(200).json({ ok: true, commands: rows });
      }

      return res.status(400).json({ error: 'device_id or id parameter required.' });
    }

    // 2. POST: Queue a new command (from UI - AUTH REQUIRED) or return execution result (from PC Agent)
    if (req.method === 'POST') {
      const body = req.body || {};

      // A: Agent returning execution result (authenticated agent reporting)
      if (body.action === 'result' || (body.command_id && (body.result !== undefined || body.error !== undefined))) {
        const agent = authenticateAgent(req);
        if (!agent) {
          return res.status(401).json({ ok: false, error: 'Unauthorized: Agent authentication required to report command results.' });
        }

        const cmdId = String(body.command_id || body.id || '').trim();
        const status = body.status === 'failed' || body.error ? 'failed' : 'completed';
        const resultPayload = JSON.stringify(body.result || { output: body.output, error: body.error } || {});

        if (!cmdId) return res.status(400).json({ error: 'command_id is required' });

        await sql.query(
          `UPDATE fleet_commands
           SET status = $1, result = $2::jsonb, completed_at = NOW()
           WHERE id = $3;`,
          [status, resultPayload, cmdId]
        );

        return res.status(200).json({ ok: true, msg: 'Execution result saved.' });
      }

      // B: Queue new sensitive command for a remote PC (STRICT AUTHENTICATION & AUTHORIZATION)
      const session = authenticateRequest(req);
      if (!session) {
        return res.status(401).json({ ok: false, error: 'Unauthorized: Authentication required to trigger remote device commands.' });
      }

      const deviceId = String(body.device_id || body.target || '').trim();
      const command = String(body.command || body.action || '').trim().toLowerCase();
      const payload = JSON.stringify(body.payload || body.args || {});

      if (!deviceId || !command) {
        return res.status(400).json({ error: 'device_id and command are required.' });
      }

      const cmdId = 'cmd_' + crypto.randomBytes(8).toString('hex');

      await sql.query(
        `INSERT INTO fleet_commands (id, device_id, command, payload, status, created_at)
         VALUES ($1, $2, $3, $4::jsonb, 'pending', NOW());`,
        [cmdId, deviceId, command, payload]
      );

      const clientIp = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
      await logAudit(sql, { deviceId, command, ip: clientIp });

      // Periodically prune old completed/failed commands (>24h) to keep index lean
      if (Math.random() < 0.05) {
        sql.query(
          `DELETE FROM fleet_commands
           WHERE status IN ('completed', 'failed')
             AND created_at < NOW() - INTERVAL '24 hours';`
        ).catch(() => {});
      }

      return res.status(200).json({
        ok: true,
        command_id: cmdId,
        msg: `Command '${command}' queued for ${deviceId}`
      });
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    console.error('Commands API Error:', err.message);
    return res.status(500).json({ ok: false, error: 'Failed to process command.' });
  }
};
