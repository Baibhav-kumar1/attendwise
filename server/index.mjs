import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const PORT = Number(process.env.PORT || 4000);
const DB_PATH = process.env.ATTENDWISE_DB_PATH || path.join(process.cwd(), 'data', 'attendwise.db');
const AUTH_SECRET =
  process.env.ATTENDWISE_AUTH_SECRET ||
  crypto.createHash('sha256').update(`attendwise-dev-secret-${process.cwd()}`).digest('hex');

mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    institution TEXT DEFAULT '',
    semester TEXT DEFAULT '',
    recovery_code TEXT,
    recovery_expires_at INTEGER,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_data (
    user_id TEXT PRIMARY KEY,
    state_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function verifyPassword(password, expectedHash, salt) {
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function signToken(userId) {
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, iat: Date.now(), exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded.sub || decoded.exp < Date.now()) return null;
    return decoded.sub;
  } catch {
    return null;
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function sanitizeUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    institution: row.institution || '',
    semester: row.semester || '',
    createdAt: row.created_at,
  };
}

function authenticate(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const userId = verifyToken(authHeader.slice(7).trim());
  if (!userId) return null;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  return user || null;
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      if (req.method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, { status: 'ok' });
      }

      if (req.method === 'POST' && pathname === '/api/auth/register') {
        const body = await readJsonBody(req);
        const name = String(body.name || '').trim();
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const institution = String(body.institution || '').trim();
        const semester = String(body.semester || '').trim();

        if (!name || name.length < 2) {
          return sendJson(res, 400, { error: 'Please enter your full name (at least 2 characters).' });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return sendJson(res, 400, { error: 'Please enter a valid email address.' });
        }
        if (password.length < 8) {
          return sendJson(res, 400, { error: 'Password must be at least 8 characters long.' });
        }

        const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
        if (existing) {
          return sendJson(res, 409, { error: 'An account with this email already exists.' });
        }

        const id = crypto.randomUUID();
        const createdAt = new Date().toISOString();
        const { hash, salt } = hashPassword(password);

        db.prepare(
          `INSERT INTO users (id, name, email, password_hash, password_salt, institution, semester, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(id, name, email, hash, salt, institution, semester, createdAt);

        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
        return sendJson(res, 201, {
          token: signToken(id),
          user: sanitizeUser(user),
          data: null,
        });
      }

      if (req.method === 'POST' && pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');

        const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
        if (!user || !verifyPassword(password, user.password_hash, user.password_salt)) {
          return sendJson(res, 401, { error: 'Invalid email or password.' });
        }

        const dataRow = db
          .prepare('SELECT state_json FROM user_data WHERE user_id = ?')
          .get(user.id);

        return sendJson(res, 200, {
          token: signToken(user.id),
          user: sanitizeUser(user),
          data: dataRow ? JSON.parse(dataRow.state_json) : null,
        });
      }

      if (req.method === 'POST' && pathname === '/api/auth/recover') {
        const body = await readJsonBody(req);
        const email = String(body.email || '').trim().toLowerCase();
        const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email);

        if (!user) {
          return sendJson(res, 200, {
            message: 'If an account matches that email, a recovery code has been issued.',
          });
        }

        const code = String(crypto.randomInt(100000, 999999));
        const expiresAt = Date.now() + 15 * 60 * 1000;
        db.prepare('UPDATE users SET recovery_code = ?, recovery_expires_at = ? WHERE id = ?').run(
          code,
          expiresAt,
          user.id
        );

        return sendJson(res, 200, {
          message: 'Recovery code generated (valid for 15 minutes).',
          recoveryCode: process.env.NODE_ENV === 'production' ? undefined : code,
        });
      }

      if (req.method === 'POST' && pathname === '/api/auth/reset') {
        const body = await readJsonBody(req);
        const email = String(body.email || '').trim().toLowerCase();
        const recoveryCode = String(body.recoveryCode || '').trim();
        const newPassword = String(body.newPassword || '');

        if (newPassword.length < 8) {
          return sendJson(res, 400, { error: 'New password must be at least 8 characters long.' });
        }

        const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
        if (
          !user ||
          !user.recovery_code ||
          user.recovery_code !== recoveryCode ||
          Number(user.recovery_expires_at) < Date.now()
        ) {
          return sendJson(res, 400, { error: 'Invalid or expired recovery code.' });
        }

        const { hash, salt } = hashPassword(newPassword);
        db.prepare(
          'UPDATE users SET password_hash = ?, password_salt = ?, recovery_code = NULL, recovery_expires_at = NULL WHERE id = ?'
        ).run(hash, salt, user.id);

        return sendJson(res, 200, { message: 'Password updated successfully. You can now sign in.' });
      }

      if (req.method === 'GET' && pathname === '/api/auth/me') {
        const user = authenticate(req);
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        const dataRow = db
          .prepare('SELECT state_json FROM user_data WHERE user_id = ?')
          .get(user.id);
        return sendJson(res, 200, {
          user: sanitizeUser(user),
          data: dataRow ? JSON.parse(dataRow.state_json) : null,
        });
      }

      if (req.method === 'GET' && pathname === '/api/data') {
        const user = authenticate(req);
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        const dataRow = db
          .prepare('SELECT state_json, updated_at FROM user_data WHERE user_id = ?')
          .get(user.id);
        return sendJson(res, 200, {
          data: dataRow ? JSON.parse(dataRow.state_json) : null,
          updatedAt: dataRow?.updated_at ?? null,
        });
      }

      if (req.method === 'PUT' && pathname === '/api/data') {
        const user = authenticate(req);
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        const body = await readJsonBody(req);
        if (!body || typeof body.state !== 'object' || body.state === null) {
          return sendJson(res, 400, { error: 'Invalid state payload.' });
        }

        const savedAt = new Date().toISOString();
        const stateJson = JSON.stringify(body.state);

        db.prepare(
          `INSERT INTO user_data (user_id, state_json, updated_at)
           VALUES (?, ?, ?)
           ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`
        ).run(user.id, stateJson, savedAt);

        const settings = body.state.settings || {};
        if (settings.studentName || settings.institution !== undefined || settings.semester !== undefined) {
          db.prepare('UPDATE users SET name = ?, institution = ?, semester = ? WHERE id = ?').run(
            String(settings.studentName || user.name).trim() || user.name,
            String(settings.institution ?? user.institution),
            String(settings.semester ?? user.semester),
            user.id
          );
        }

        return sendJson(res, 200, { savedAt });
      }

      if (req.method === 'GET' && pathname === '/api/data/export') {
        const user = authenticate(req);
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        const dataRow = db
          .prepare('SELECT state_json, updated_at FROM user_data WHERE user_id = ?')
          .get(user.id);
        return sendJson(res, 200, {
          exportedAt: new Date().toISOString(),
          user: sanitizeUser(user),
          attendanceData: dataRow ? JSON.parse(dataRow.state_json) : null,
        });
      }

      if (req.method === 'DELETE' && pathname === '/api/account') {
        const user = authenticate(req);
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        db.prepare('DELETE FROM user_data WHERE user_id = ?').run(user.id);
        db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
        return sendJson(res, 200, { message: 'Account and attendance records permanently deleted.' });
      }

      return sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      return sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal server error' });
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const server = createServer();
  server.listen(PORT, () => {
    console.log(`AttendWise API listening on http://localhost:${PORT}`);
  });
}
