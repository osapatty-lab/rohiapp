const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const { pool, query } = require('../src/config/db');

let server;
let baseUrl;

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, data: json };
}

test.before(async () => {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await pool.end();
});

test('Store Readiness — User Blocking & In-App Account Deletion', async (t) => {
  const ts = Date.now();
  const userAEmail = `qa_store_a_${ts}@gmail.com`;
  const userBEmail = `qa_store_b_${ts}@gmail.com`;
  const userAPass = 'StorePass1!';
  const userBPass = 'StorePass2!';

  const regA = await api('/api/auth/register', {
    method: 'POST',
    body: {
      username: `qa_a_${ts}`,
      email: userAEmail,
      password: userAPass,
      formLoadedAt: Date.now() - 5000
    }
  });
  assert.equal(regA.status, 201, JSON.stringify(regA.data));
  const tokenA = regA.data.token;
  const userAId = regA.data.user.id;

  const regB = await api('/api/auth/register', {
    method: 'POST',
    body: {
      username: `qa_b_${ts}`,
      email: userBEmail,
      password: userBPass,
      formLoadedAt: Date.now() - 5000
    }
  });
  assert.equal(regB.status, 201, JSON.stringify(regB.data));
  const tokenB = regB.data.token;
  const userBId = regB.data.user.id;

  let testimonyId = null;

  await t.test('blocks self-blocking and supports block -> filter -> unblock flow', async () => {
    const selfBlock = await api(`/api/users/block/${userAId}`, {
      method: 'POST',
      token: tokenA
    });
    assert.equal(selfBlock.status, 400);

    // User B posts a testimony
    const postT = await api('/api/testimonies', {
      method: 'POST',
      token: tokenB,
      body: { title: `QA Testimony ${ts}`, content: 'Testing block filter visibility.', is_anonymous: false }
    });
    assert.equal(postT.status, 201, JSON.stringify(postT.data));
    testimonyId = postT.data.testimony.id;

    // Visible to User A before block
    const beforeFeed = await api('/api/testimonies', { token: tokenA });
    assert.equal(beforeFeed.status, 200);
    assert.ok(beforeFeed.data.testimonies.some((x) => x.id === testimonyId));

    // User A blocks User B
    const blockRes = await api(`/api/users/block/${userBId}`, {
      method: 'POST',
      token: tokenA
    });
    assert.equal(blockRes.status, 201);

    // Blocked list includes User B
    const listRes = await api('/api/users/blocked', { token: tokenA });
    assert.equal(listRes.status, 200);
    assert.ok(listRes.data.blockedUsers.some((u) => u.id === userBId));

    // Hidden from User A after block
    const afterFeed = await api('/api/testimonies', { token: tokenA });
    assert.equal(afterFeed.status, 200);
    assert.ok(!afterFeed.data.testimonies.some((x) => x.id === testimonyId));

    // Unblock User B
    const unblockRes = await api(`/api/users/block/${userBId}`, {
      method: 'DELETE',
      token: tokenA
    });
    assert.equal(unblockRes.status, 200);

    // Visible again after unblock
    const restoredFeed = await api('/api/testimonies', { token: tokenA });
    assert.ok(restoredFeed.data.testimonies.some((x) => x.id === testimonyId));

    // Clean up testimony
    if (testimonyId) {
      await api(`/api/testimonies/${testimonyId}`, { method: 'DELETE', token: tokenB });
    }
  });

  await t.test('enforces confirmation & password and permanently deletes account via DELETE /api/users/me', async () => {
    const missingConfirm = await api('/api/users/me', {
      method: 'DELETE',
      token: tokenA,
      body: { password: userAPass, confirmation: 'NOPE' }
    });
    assert.equal(missingConfirm.status, 400);

    const wrongPass = await api('/api/users/me', {
      method: 'DELETE',
      token: tokenA,
      body: { password: 'WrongPassword1!', confirmation: 'DELETE' }
    });
    assert.equal(wrongPass.status, 400);

    const delA = await api('/api/users/me', {
      method: 'DELETE',
      token: tokenA,
      body: { password: userAPass, confirmation: 'DELETE' }
    });
    assert.equal(delA.status, 200, JSON.stringify(delA.data));
    assert.equal(delA.data.deleted, true);

    // Login should now fail
    const loginA = await api('/api/auth/login', {
      method: 'POST',
      body: { email: userAEmail, password: userAPass }
    });
    assert.equal(loginA.status, 401);

    // Clean up User B
    const delB = await api('/api/users/me', {
      method: 'DELETE',
      token: tokenB,
      body: { password: userBPass, confirmation: 'DELETE' }
    });
    assert.equal(delB.status, 200);

    // Verify neither user remains in DB
    const check = await query('SELECT id FROM users WHERE id = ANY($1::int[])', [[userAId, userBId]]);
    assert.equal(check.rows.length, 0);
  });
});
