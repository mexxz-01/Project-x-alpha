const { neon } = require('@neondatabase/serverless');

let cachedSql = null;

function getDb() {
  if (cachedSql) return cachedSql;
  const connectionString = process.env.PXN_DATABASE_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('PXN_DATABASE_URL or DATABASE_URL environment variable is not defined.');
  }
  cachedSql = neon(connectionString);
  return cachedSql;
}

let schemaPromise = null;

async function initSchema() {
  if (schemaPromise) return schemaPromise;
  schemaPromise = (async () => {
    const sql = getDb();
    await sql.query(`
      CREATE TABLE IF NOT EXISTS fleet_devices (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        host_url TEXT,
        tunnel_url TEXT,
        public_ip VARCHAR(64),
        lan_ip VARCHAR(64),
        port INT DEFAULT 8765,
        cpu NUMERIC(5, 2) DEFAULT 0,
        ram NUMERIC(5, 2) DEFAULT 0,
        os VARCHAR(255),
        status VARCHAR(32) DEFAULT 'online',
        last_seen TIMESTAMPTZ DEFAULT NOW(),
        revoked BOOLEAN DEFAULT false,
        token_version INT DEFAULT 1,
        stream_until TIMESTAMPTZ,
        metadata JSONB DEFAULT '{}'::jsonb
      );
    `);

    await sql.query(`ALTER TABLE fleet_devices ADD COLUMN IF NOT EXISTS revoked BOOLEAN DEFAULT false;`);
    await sql.query(`ALTER TABLE fleet_devices ADD COLUMN IF NOT EXISTS token_version INT DEFAULT 1;`);
    await sql.query(`ALTER TABLE fleet_devices ADD COLUMN IF NOT EXISTS stream_until TIMESTAMPTZ;`);
    await sql.query(`ALTER TABLE fleet_devices ADD COLUMN IF NOT EXISTS last_alert_at TIMESTAMPTZ;`);

    await sql.query(`
      CREATE TABLE IF NOT EXISTS fleet_alert_config (
        id VARCHAR(32) PRIMARY KEY,
        webhook_url TEXT,
        cpu_threshold INT DEFAULT 95,
        notify_boot BOOLEAN DEFAULT true,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    await sql.query(`
      CREATE TABLE IF NOT EXISTS fleet_audit (
        id VARCHAR(64) PRIMARY KEY,
        device_id VARCHAR(64) NOT NULL,
        command VARCHAR(64) NOT NULL,
        ip VARCHAR(64),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    await sql.query(`
      CREATE INDEX IF NOT EXISTS idx_fleet_audit_created
        ON fleet_audit (created_at DESC);
    `);

    await sql.query(`
      CREATE TABLE IF NOT EXISTS fleet_commands (
        id VARCHAR(64) PRIMARY KEY,
        device_id VARCHAR(64) NOT NULL,
        command VARCHAR(64) NOT NULL,
        payload JSONB DEFAULT '{}'::jsonb,
        status VARCHAR(32) DEFAULT 'pending',
        result JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        completed_at TIMESTAMPTZ
      );
    `);

    await sql.query(`
      CREATE TABLE IF NOT EXISTS fleet_screens (
        device_id VARCHAR(64) PRIMARY KEY,
        image_data TEXT NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    await sql.query(`
      CREATE INDEX IF NOT EXISTS idx_fleet_commands_poll
        ON fleet_commands (device_id, status, created_at);
    `);

    await sql.query(`
      CREATE INDEX IF NOT EXISTS idx_fleet_devices_last_seen
        ON fleet_devices (last_seen DESC);
    `);
  })().catch((err) => {
    schemaPromise = null;
    throw err;
  });
  return schemaPromise;
}

async function listFleetDevices(sql) {
  return sql.query(`
    SELECT
      id, name, host_url, tunnel_url, public_ip, lan_ip, port, cpu, ram, os,
      CASE
        WHEN last_seen > NOW() - INTERVAL '90 seconds' THEN true
        ELSE false
      END as online,
      CASE
        WHEN last_seen > NOW() - INTERVAL '90 seconds' THEN 'online'
        ELSE 'offline'
      END as status,
      revoked, token_version, stream_until,
      last_seen, metadata
    FROM fleet_devices
    ORDER BY last_seen DESC;
  `);
}

async function logAudit(sql, { deviceId, command, ip }) {
  const id = 'aud_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  await sql.query(
    `INSERT INTO fleet_audit (id, device_id, command, ip, created_at)
     VALUES ($1, $2, $3, $4, NOW());`,
    [id, deviceId, command, ip || 'unknown']
  ).catch(() => {});
}

async function sendWebhookAlert(webhookUrl, title, message) {
  const url = String(webhookUrl || process.env.ALERT_WEBHOOK_URL || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) return false;
  try {
    const isDiscord = url.includes('discord.com/api/webhooks') || url.includes('discordapp.com/api/webhooks');
    const isNtfy = url.includes('ntfy.sh');
    const headers = isNtfy
      ? { 'Title': title, 'Priority': 'high' }
      : { 'Content-Type': 'application/json' };
    const body = isNtfy
      ? message
      : isDiscord
        ? JSON.stringify({ content: `**${title}**\n${message}` })
        : JSON.stringify({ title, message, timestamp: new Date().toISOString() });
    const res = await fetch(url, { method: 'POST', headers, body });
    return res.ok;
  } catch {
    return false;
  }
}

module.exports = { getDb, initSchema, listFleetDevices, logAudit, sendWebhookAlert };
