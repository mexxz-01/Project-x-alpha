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
        metadata JSONB DEFAULT '{}'::jsonb
      );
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
      last_seen, metadata
    FROM fleet_devices
    ORDER BY last_seen DESC;
  `);
}

module.exports = { getDb, initSchema, listFleetDevices };
