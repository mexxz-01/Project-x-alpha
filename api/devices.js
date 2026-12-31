const { getDb, initSchema, listFleetDevices, sendWebhookAlert } = require('./db');
const { setCorsHeaders, authenticateRequest, authenticateAgent, mintSessionToken } = require('./auth_util');

module.exports = async function handler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    await initSchema();
    const sql = getDb();

    // 1. GET: List all registered fleet devices or alert config (Protected: requires admin session)
    if (req.method === 'GET') {
      const session = authenticateRequest(req);
      if (!session) {
        return res.status(401).json({ ok: false, error: 'Authentication required to view device fleet.' });
      }

      if (req.query.alerts === '1') {
        const aRows = await sql.query(`SELECT webhook_url, cpu_threshold, notify_boot, updated_at FROM fleet_alert_config WHERE id = 'default';`);
        const cfg = aRows[0] || { webhook_url: '', cpu_threshold: 95, notify_boot: true };
        return res.status(200).json({
          ok: true,
          configured: Boolean(cfg.webhook_url || process.env.ALERT_WEBHOOK_URL),
          cpu_threshold: cfg.cpu_threshold ?? 95,
          notify_boot: cfg.notify_boot !== false,
          updated_at: cfg.updated_at || null
        });
      }

      const rows = await listFleetDevices(sql);
      return res.status(200).json({ ok: true, count: rows.length, devices: rows });
    }

    // 2. POST: Register/Heartbeat from Agent OR Revoke/Unrevoke from Admin
    if (req.method === 'POST') {
      const body = req.body || {};

      if (body.action === 'save_alert' || body.action === 'test_alert') {
        const session = authenticateRequest(req);
        if (!session) {
          return res.status(401).json({ ok: false, error: 'Authentication required to manage alerts.' });
        }
        if (body.action === 'test_alert') {
          const rows = await sql.query(`SELECT webhook_url FROM fleet_alert_config WHERE id = 'default';`);
          const url = String(body.webhook_url || (rows[0] && rows[0].webhook_url) || process.env.ALERT_WEBHOOK_URL || '').trim();
          if (!url) return res.status(400).json({ ok: false, error: 'No webhook URL configured.' });
          const ok = await sendWebhookAlert(url, 'Project-X-Nano Test Alert', 'Push notifications are connected and operational.');
          return res.status(ok ? 200 : 502).json({ ok, msg: ok ? 'Test alert delivered!' : 'Webhook delivery failed.' });
        }
        const webhookUrl = String(body.webhook_url || '').trim();
        const cpuThreshold = Math.max(50, Math.min(100, Number(body.cpu_threshold) || 95));
        const notifyBoot = body.notify_boot !== false;
        await sql.query(
          `INSERT INTO fleet_alert_config (id, webhook_url, cpu_threshold, notify_boot, updated_at)
           VALUES ('default', $1, $2, $3, NOW())
           ON CONFLICT (id) DO UPDATE SET
             webhook_url = EXCLUDED.webhook_url,
             cpu_threshold = EXCLUDED.cpu_threshold,
             notify_boot = EXCLUDED.notify_boot,
             updated_at = NOW();`,
          [webhookUrl, cpuThreshold, notifyBoot]
        );
        return res.status(200).json({ ok: true, msg: 'Alert configuration saved.', cpu_threshold: cpuThreshold, notify_boot: notifyBoot });
      }

      if (body.action === 'revoke' || body.action === 'unrevoke') {
        const session = authenticateRequest(req);
        if (!session) {
          return res.status(401).json({ ok: false, error: 'Authentication required to revoke or restore a device.' });
        }
        const targetId = String(body.id || body.device_id || '').trim();
        if (!targetId) return res.status(400).json({ error: 'Device ID is required.' });
        const isRevoke = body.action === 'revoke';
        await sql.query(
          `UPDATE fleet_devices
           SET revoked = $1,
               token_version = CASE WHEN $1 THEN COALESCE(token_version, 1) + 1 ELSE COALESCE(token_version, 1) END
           WHERE id = $2;`,
          [isRevoke, targetId]
        );
        return res.status(200).json({ ok: true, msg: isRevoke ? `Device ${targetId} revoked.` : `Device ${targetId} restored.`, id: targetId, revoked: isRevoke });
      }

      const rawHost = body.host || body.hostname || body.name || '';
      const fallbackId = rawHost ? rawHost.toLowerCase().replace(/[^a-z0-9_-]/g, '-') : ('device-' + Date.now().toString(36));
      const id = String(body.id || body.device_id || fallbackId).trim();
      const name = String(body.name || body.device_name || body.hostname || body.host || 'Unknown PC').trim();
      const host_url = String(body.host_url || body.public_url || body.url || '').trim();
      const tunnel_url = String(body.tunnel_url || body.public_url || '').trim();
      const lan_ip = String(body.lan_ip || '').trim();
      const port = Number(body.port) || 8765;
      const cpu = Number(body.cpu || (body.stats && body.stats.cpu) || 0);
      const ram = Number(body.ram || (body.stats && body.stats.ram) || (body.stats && body.stats.memory) || 0);
      const os = String(body.os || body.platform || '').trim();
      const metadata = JSON.stringify(body.metadata || body.stats || {});

      const clientIp = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();

      if (!id) {
        return res.status(400).json({ error: 'Device ID is required.' });
      }

      if (process.env.AGENT_SECRET && !authenticateAgent(req, id)) {
        return res.status(401).json({ ok: false, error: 'Unauthorized: Valid agent key or session required.' });
      }

      const activeUrl = tunnel_url || host_url || 'cloud-managed';

      const existing = await sql.query(
        `SELECT revoked, token_version, stream_until, last_seen, last_alert_at FROM fleet_devices WHERE id = $1;`,
        [id]
      );
      if (existing.length > 0 && existing[0].revoked) {
        return res.status(403).json({ ok: false, error: 'Device token revoked by administrator.' });
      }
      const wasOffline = existing.length === 0 || !existing[0].last_seen || (Date.now() - new Date(existing[0].last_seen).getTime() > 180000);
      const lastAlertMs = existing[0] && existing[0].last_alert_at ? new Date(existing[0].last_alert_at).getTime() : 0;

      const rows = await sql.query(
        `
        INSERT INTO fleet_devices (id, name, host_url, tunnel_url, public_ip, lan_ip, port, cpu, ram, os, status, last_seen, metadata)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'online', NOW(), $11::jsonb)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          host_url = COALESCE(NULLIF(EXCLUDED.host_url, ''), fleet_devices.host_url),
          tunnel_url = COALESCE(NULLIF(EXCLUDED.tunnel_url, ''), fleet_devices.tunnel_url),
          public_ip = EXCLUDED.public_ip,
          lan_ip = EXCLUDED.lan_ip,
          port = EXCLUDED.port,
          cpu = EXCLUDED.cpu,
          ram = EXCLUDED.ram,
          os = EXCLUDED.os,
          status = 'online',
          last_seen = NOW(),
          metadata = EXCLUDED.metadata
        RETURNING token_version, stream_until;
      `,
        [id, name, activeUrl, tunnel_url, clientIp, lan_ip, port, cpu, ram, os, metadata]
      );

      const tokenVersion = (rows[0] && rows[0].token_version) || 1;
      const streamUntil = rows[0] && rows[0].stream_until;
      const streamActive = Boolean(streamUntil && new Date(streamUntil).getTime() > Date.now());
      const agent_token = mintSessionToken('agent', { device_id: id, token_version: tokenVersion });

      // Dispatch push alerts on boot or high CPU (with 5-min cooldown)
      if (wasOffline || cpu >= 80) {
        try {
          const alertRows = await sql.query(`SELECT webhook_url, cpu_threshold, notify_boot FROM fleet_alert_config WHERE id = 'default';`);
          const cfg = alertRows[0];
          const webhookUrl = (cfg && cfg.webhook_url) || process.env.ALERT_WEBHOOK_URL;
          if (webhookUrl) {
            if (wasOffline && (!cfg || cfg.notify_boot !== false)) {
              await sendWebhookAlert(webhookUrl, `🟢 PC Online: ${name}`, `Device ${id} (${lan_ip || clientIp}) connected.`);
            }
            const thresh = (cfg && cfg.cpu_threshold) || 95;
            if (cpu >= thresh && (Date.now() - lastAlertMs > 300000)) {
              await sql.query(`UPDATE fleet_devices SET last_alert_at = NOW() WHERE id = $1;`, [id]);
              await sendWebhookAlert(webhookUrl, `🔥 High CPU: ${name}`, `CPU at ${cpu}% (RAM ${ram}%) on ${id}.`);
            }
          }
        } catch {}
      }

      return res.status(200).json({ ok: true, msg: `Heartbeat registered for ${name}`, id, agent_token, stream_active: streamActive });
    }

    // 3. DELETE: Remove device from cloud coordinator (Protected: requires admin session)
    if (req.method === 'DELETE') {
      const session = authenticateRequest(req);
      if (!session) {
        return res.status(401).json({ ok: false, error: 'Authentication required to delete a device.' });
      }

      const id = String(req.query.id || (req.body && req.body.id) || '').trim();
      if (!id) return res.status(400).json({ error: 'Device ID required.' });
      await sql.query(`DELETE FROM fleet_devices WHERE id = $1;`, [id]);
      return res.status(200).json({ ok: true, msg: 'Device removed from fleet registry.' });
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    console.error('API Error:', err.message);
    return res.status(500).json({ ok: false, error: 'Internal server error while processing devices.' });
  }
};
