const { getDb, initSchema, sendWebhookAlert } = require('./db');
const { setCorsHeaders, authenticateRequest } = require('./auth_util');

module.exports = async function handler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const session = authenticateRequest(req);
  if (!session) {
    return res.status(401).json({ ok: false, error: 'Authentication required to manage alerts.' });
  }

  try {
    await initSchema();
    const sql = getDb();

    if (req.method === 'GET') {
      const rows = await sql.query(`SELECT webhook_url, cpu_threshold, notify_boot, updated_at FROM fleet_alert_config WHERE id = 'default';`);
      const cfg = rows[0] || { webhook_url: '', cpu_threshold: 95, notify_boot: true };
      const hasUrl = Boolean(cfg.webhook_url || process.env.ALERT_WEBHOOK_URL);
      return res.status(200).json({
        ok: true,
        configured: hasUrl,
        cpu_threshold: cfg.cpu_threshold ?? 95,
        notify_boot: cfg.notify_boot !== false,
        updated_at: cfg.updated_at || null
      });
    }

    if (req.method === 'POST') {
      const body = req.body || {};
      if (body.action === 'test') {
        const rows = await sql.query(`SELECT webhook_url FROM fleet_alert_config WHERE id = 'default';`);
        const url = String(body.webhook_url || (rows[0] && rows[0].webhook_url) || process.env.ALERT_WEBHOOK_URL || '').trim();
        if (!url) {
          return res.status(400).json({ ok: false, error: 'No webhook URL configured.' });
        }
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

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    console.error('Alerts API Error:', err.message);
    return res.status(500).json({ ok: false, error: 'Failed to process alert settings.' });
  }
};
