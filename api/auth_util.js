const crypto = require('crypto');

// Auth configuration
const COOKIE_NAME = 'pxn_session';
const SESSION_MAX_AGE_SEC = 30 * 24 * 3600; // 30 days

// Secret key for HMAC signing tokens
function getSecretKey() {
  const key = process.env.SECRET_KEY || process.env.NEON_REALTIME_SECRET;
  if (!key) {
    throw new Error('SECRET_KEY or NEON_REALTIME_SECRET environment variable must be set.');
  }
  return key;
}

// Trusted origins for CORS
const ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/[a-zA-Z0-9-]+\.vercel\.app$/,
  /^https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com$/,
  /^http:\/\/localhost:\d+$/,
  /^http:\/\/127\.0\.0\.1:\d+$/
];

function isOriginAllowed(origin) {
  if (!origin) return false;
  return ALLOWED_ORIGIN_PATTERNS.some(p => p.test(origin));
}

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  } else {
    // If not in allowed list, do not reflect back wildcard with credentials
    res.setHeader('Access-Control-Allow-Origin', 'null');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-CSRF-Token');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

// Mint cryptographically signed tamper-proof session token
function mintSessionToken(role = 'admin', extraClaims = {}) {
  const payload = {
    ...extraClaims,
    role,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC,
    nonce: crypto.randomBytes(16).toString('hex')
  };
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecretKey()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

// Verify signed session token
function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  try {
    const expectedSig = crypto.createHmac('sha256', getSecretKey()).update(data).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf-8'));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch (err) {
    return null;
  }
}

// Parse cookies from request header
function parseCookies(req) {
  const list = {};
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return list;
  cookieHeader.split(';').forEach(cookie => {
    let [name, ...rest] = cookie.split('=');
    name = name?.trim();
    if (!name) return;
    const value = rest.join('=').trim();
    list[name] = decodeURIComponent(value);
  });
  return list;
}

// Authenticate request via Cookie or Authorization: Bearer (admin session only)
function authenticateRequest(req) {
  // 1. Check HttpOnly cookie
  const cookies = parseCookies(req);
  if (cookies[COOKIE_NAME]) {
    const session = verifySessionToken(cookies[COOKIE_NAME]);
    if (session && session.role !== 'agent') return session;
  }

  // 2. Check Authorization Bearer header
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const rawToken = authHeader.substring(7).trim();
    const session = verifySessionToken(rawToken);
    if (session && session.role !== 'agent') return session;
  }

  return null;
}

// Authenticate a host agent (scoped agent token, admin session, or configured AGENT_SECRET)
function authenticateAgent(req, deviceId = '') {
  const agentSecret = process.env.AGENT_SECRET;
  const agentKey = req.headers['x-agent-key'];
  if (agentSecret && typeof agentKey === 'string') {
    const a = Buffer.from(agentKey);
    const b = Buffer.from(agentSecret);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return { role: 'agent', device_id: deviceId || '*' };
    }
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const rawToken = authHeader.substring(7).trim();
    if (agentSecret) {
      const a = Buffer.from(rawToken);
      const b = Buffer.from(agentSecret);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        return { role: 'agent', device_id: deviceId || '*' };
      }
    }
    const session = verifySessionToken(rawToken);
    if (session) {
      if (session.role !== 'agent') return session;
      if (!deviceId || session.device_id === deviceId) return session;
    }
  }

  return authenticateRequest(req);
}

// In-memory rate limiting map: ip -> { count, resetTime }
const RATE_LIMIT_MAP = new Map();
function checkRateLimit(ip, maxAttempts = 10, windowMs = 60000) {
  const now = Date.now();
  const entry = RATE_LIMIT_MAP.get(ip) || { count: 0, resetTime: now + windowMs };
  if (now > entry.resetTime) {
    entry.count = 1;
    entry.resetTime = now + windowMs;
  } else {
    entry.count++;
  }
  RATE_LIMIT_MAP.set(ip, entry);
  return entry.count <= maxAttempts;
}

module.exports = {
  COOKIE_NAME,
  SESSION_MAX_AGE_SEC,
  setCorsHeaders,
  mintSessionToken,
  verifySessionToken,
  authenticateRequest,
  authenticateAgent,
  checkRateLimit
};
