const fs = require('fs');
const path = require('path');
const http = require('http');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const { pool, query } = require('../src/config/db');

let server;
let baseUrl;
let csrfToken;
let csrfCookie;

async function reqJson(route, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (method !== 'GET' && method !== 'HEAD') {
    headers['X-CSRF-Token'] = csrfToken;
    headers.Cookie = csrfCookie;
  }
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, headers: res.headers, data: json };
}

before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;

  const csrfRes = await fetch(`${baseUrl}/api/csrf-token`);
  const setCookie = csrfRes.headers.get('set-cookie') || '';
  csrfCookie = setCookie.split(';')[0];
  const csrfData = await csrfRes.json();
  csrfToken = csrfData.csrfToken;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test('E2E email signup persists user in DB and resolves via /api/auth/me', async () => {
  const stamp = Date.now();
  const email = `e2e_mail_${stamp}@example.com`;
  const username = `e2email${String(stamp).slice(-5)}`;

  try {
    const reg = await reqJson('/api/auth/register', {
      method: 'POST',
      body: { email: email.toUpperCase(), username, password: 'TestPassword123!' }
    });
    assert.equal(reg.status, 201, `Expected 201, got ${reg.status}: ${JSON.stringify(reg.data)}`);
    assert.ok(reg.data.token);
    assert.equal(reg.data.user.email, email);

    const dbCheck = await query('SELECT id, email, auth_provider, is_verified FROM users WHERE LOWER(email) = LOWER($1)', [email]);
    assert.equal(dbCheck.rows.length, 1);
    assert.equal(dbCheck.rows[0].auth_provider, 'local');

    const me = await reqJson('/api/auth/me', { token: reg.data.token });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, email);
  } finally {
    await query('DELETE FROM users WHERE LOWER(email) = LOWER($1)', [email]);
  }
});

test('E2E Google signup persists user in DB and returning login avoids duplicates', async () => {
  const stamp = Date.now();
  const email = `e2e_google_${stamp}@gmail.com`;

  try {
    const first = await reqJson('/api/auth/social', {
      method: 'POST',
      body: { provider: 'google', email, username: 'Google Tester' }
    });
    assert.equal(first.status, 201, `Expected 201, got ${first.status}: ${JSON.stringify(first.data)}`);
    assert.equal(first.data.isNewUser, true);
    assert.equal(first.data.user.is_verified, true);
    assert.ok(first.data.token);

    const dbCheck = await query('SELECT id, email, auth_provider, is_verified FROM users WHERE LOWER(email) = LOWER($1)', [email]);
    assert.equal(dbCheck.rows.length, 1);
    assert.equal(dbCheck.rows[0].auth_provider, 'google');
    assert.equal(dbCheck.rows[0].is_verified, true);

    const second = await reqJson('/api/auth/social', {
      method: 'POST',
      body: { provider: 'google', email: email.toUpperCase() }
    });
    assert.equal(second.status, 200);
    assert.equal(second.data.isNewUser, false);
    assert.equal(second.data.user.id, first.data.user.id);
  } finally {
    await query('DELETE FROM users WHERE LOWER(email) = LOWER($1)', [email]);
  }
});

test('Content manager can list & manage audio meditations including Finding Peace in a Noisy World', async () => {
  const login = await reqJson('/api/auth/login', {
    method: 'POST',
    body: { email: 'content@faithflow.app', password: process.env.DEMO_PASSWORD || 'Faith123!' }
  });
  assert.equal(login.status, 200, `Content manager login failed: ${JSON.stringify(login.data)}`);
  const token = login.data.token;

  const list = await reqJson('/api/admin/podcast-episodes/list', { token });
  assert.equal(list.status, 200);
  const found = list.data.episodes.some((ep) =>
    String(ep.title || '').toLowerCase().includes('finding peace in a noisy world')
  );
  assert.equal(found, true, 'Expected "Finding Peace in a Noisy World" in admin podcast-episodes list');

  let createdId = null;
  try {
    const created = await reqJson('/api/admin/podcast-episodes/create', {
      method: 'POST',
      token,
      body: {
        title: 'Test Audio Meditation',
        description: 'Automated test meditation',
        audio_file_url: 'https://example.com/test.mp3',
        category_tags: ['peace'],
        duration: 120,
        is_published: false
      }
    });
    assert.equal(created.status, 201);
    createdId = created.data.episode.id;

    const updated = await reqJson(`/api/admin/podcast-episodes/update/${createdId}`, {
      method: 'PUT',
      token,
      body: { title: 'Test Audio Meditation Updated', is_published: true }
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.episode.title, 'Test Audio Meditation Updated');
    assert.equal(updated.data.episode.is_published, true);
  } finally {
    if (createdId) {
      await reqJson(`/api/admin/podcast-episodes/delete/${createdId}`, {
        method: 'DELETE',
        token
      });
    }
  }
});

test('120 concurrent read requests succeed without crashes or pool errors', async () => {
  const routes = [
    '/api/devotions/today',
    '/api/public/media',
    '/api/worship/songs',
    '/api/public/announcements'
  ];

  const start = Date.now();
  const requests = Array.from({ length: 120 }, (_, idx) => {
    const route = routes[idx % routes.length];
    return fetch(`${baseUrl}${route}`).then((res) => res.status);
  });
  const statuses = await Promise.all(requests);
  const elapsed = Date.now() - start;

  const non200 = statuses.filter((s) => s !== 200);
  assert.equal(non200.length, 0, `Expected all 120 requests HTTP 200, got failures: ${non200.join(',')}`);
  console.log(`120 concurrent reads completed in ${elapsed} ms (100% HTTP 200)`);
});

test('Local /uploads static handler supports HTTP 206 Partial Content range streaming', async () => {
  const mediaDir = path.resolve(__dirname, '../uploads/media');
  fs.mkdirSync(mediaDir, { recursive: true });
  const testFile = path.join(mediaDir, '__range_test__.bin');
  fs.writeFileSync(testFile, Buffer.alloc(4096, 65));

  try {
    const res = await fetch(`${baseUrl}/uploads/media/__range_test__.bin`, {
      headers: { Range: 'bytes=0-1023' }
    });
    assert.equal(res.status, 206);
    assert.equal(res.headers.get('accept-ranges'), 'bytes');
    const buf = Buffer.from(await res.arrayBuffer());
    assert.equal(buf.length, 1024);
  } finally {
    fs.unlinkSync(testFile);
  }
});
