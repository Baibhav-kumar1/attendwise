import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { rmSync } from 'node:fs';

const tmpDb = path.join(os.tmpdir(), `attendwise-test-${Date.now()}.db`);
process.env.ATTENDWISE_DB_PATH = tmpDb;
process.env.ATTENDWISE_AUTH_SECRET = 'test-secret-key';

const { createServer } = await import('./index.mjs');

let server;
let baseUrl;

async function req(urlPath, options = {}) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

describe('AttendWise API Security & Data Isolation', () => {
  before(async () => {
    server = createServer();
    await new Promise((resolve) => server.listen(0, resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    rmSync(tmpDb, { force: true });
    rmSync(`${tmpDb}-wal`, { force: true });
    rmSync(`${tmpDb}-shm`, { force: true });
  });

  it('registers, authenticates, isolates user data, recovers password, and deletes account', async () => {
    // 1. Reject unauthenticated access
    const unauth = await req('/api/data');
    assert.equal(unauth.status, 401);

    // 2. Register User A
    const regA = await req('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Student A',
        email: 'studenta@example.com',
        password: 'Password123!',
      }),
    });
    assert.equal(regA.status, 201);
    assert.ok(regA.body.token);

    // 3. Register User B
    const regB = await req('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Student B',
        email: 'studentb@example.com',
        password: 'Password456!',
      }),
    });
    assert.equal(regB.status, 201);

    // 4. Save distinct data for User A and User B
    const saveA = await req('/api/data', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${regA.body.token}` },
      body: JSON.stringify({ state: { calculatorTotal: 80, calculatorAttended: 72 } }),
    });
    assert.equal(saveA.status, 200);

    const saveB = await req('/api/data', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${regB.body.token}` },
      body: JSON.stringify({ state: { calculatorTotal: 50, calculatorAttended: 30 } }),
    });
    assert.equal(saveB.status, 200);

    // 5. Verify strict isolation
    const getA = await req('/api/data', {
      headers: { Authorization: `Bearer ${regA.body.token}` },
    });
    const getB = await req('/api/data', {
      headers: { Authorization: `Bearer ${regB.body.token}` },
    });
    assert.equal(getA.body.data.calculatorTotal, 80);
    assert.equal(getB.body.data.calculatorTotal, 50);

    // 6. Password recovery + reset for User A
    const recover = await req('/api/auth/recover', {
      method: 'POST',
      body: JSON.stringify({ email: 'studenta@example.com' }),
    });
    assert.equal(recover.status, 200);
    assert.ok(recover.body.recoveryCode);

    const reset = await req('/api/auth/reset', {
      method: 'POST',
      body: JSON.stringify({
        email: 'studenta@example.com',
        recoveryCode: recover.body.recoveryCode,
        newPassword: 'NewPassword789!',
      }),
    });
    assert.equal(reset.status, 200);

    const loginNew = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'studenta@example.com',
        password: 'NewPassword789!',
      }),
    });
    assert.equal(loginNew.status, 200);

    // 7. Export & Delete User A account
    const exp = await req('/api/data/export', {
      headers: { Authorization: `Bearer ${loginNew.body.token}` },
    });
    assert.equal(exp.status, 200);
    assert.equal(exp.body.attendanceData.calculatorTotal, 80);

    const del = await req('/api/account', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${loginNew.body.token}` },
    });
    assert.equal(del.status, 200);

    const afterDel = await req('/api/auth/me', {
      headers: { Authorization: `Bearer ${loginNew.body.token}` },
    });
    assert.equal(afterDel.status, 401);

    // User B remains intact
    const stillB = await req('/api/data', {
      headers: { Authorization: `Bearer ${regB.body.token}` },
    });
    assert.equal(stillB.status, 200);
    assert.equal(stillB.body.data.calculatorTotal, 50);
  });
});
