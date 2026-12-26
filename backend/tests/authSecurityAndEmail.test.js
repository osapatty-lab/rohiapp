const fs = require('fs');
const path = require('path');
const http = require('http');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const env = require('../src/config/env');
const { pool, query } = require('../src/config/db');
const { sendVerificationEmail } = require('../src/services/emailService');
const { isDisposableEmail, validateHoneypotAndTiming, isStrongPassword } = require('../src/utils/antiSpam');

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
  csrfToken = (await csrfRes.json()).csrfToken;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test('Warm nature meditation audio file exists and default DB records reference it', async () => {
  const mp3Path = path.resolve(__dirname, '../../frontend/public/media/meditation-warm-nature.mp3');
  assert.equal(fs.existsSync(mp3Path), true, 'meditation-warm-nature.mp3 must exist');
  assert.ok(fs.statSync(mp3Path).size > 500_000, 'MP3 must be a substantial real audio file');

  const ep = await query(
    `SELECT audio_file_url FROM podcast_episodes WHERE LOWER(title) LIKE '%finding peace in a noisy world%' LIMIT 1`
  );
  assert.equal(ep.rows.length, 1);
  assert.ok(
    ep.rows[0].audio_file_url.includes('meditation-warm-nature.mp3'),
    `Expected warm nature MP3, got: ${ep.rows[0].audio_file_url}`
  );
});

test('Anti-spam rejects honeypot bots, disposable emails, and weak passwords', async () => {
  assert.equal(isDisposableEmail('bot@mailinator.com'), true);
  assert.equal(isDisposableEmail('real.member@gmail.com'), false);
  assert.equal(validateHoneypotAndTiming({ website: 'https://spam.biz' }).ok, false);
  assert.equal(validateHoneypotAndTiming({ formLoadedAt: Date.now() - 100 }).ok, false);
  assert.equal(validateHoneypotAndTiming({ website: '', formLoadedAt: Date.now() - 5000 }).ok, true);
  assert.equal(isStrongPassword('abcdefgh'), false);
  assert.equal(isStrongPassword('Faith123'), true);

  const bot = await reqJson('/api/auth/register', {
    method: 'POST',
    body: {
      email: 'bot@gmail.com',
      username: 'bot_user_1',
      password: 'Password123',
      website: 'http://spam-link.example'
    }
  });
  assert.equal(bot.status, 400);

  const disp = await reqJson('/api/auth/register', {
    method: 'POST',
    body: {
      email: 'throwaway@mailinator.com',
      username: 'throwaway_user',
      password: 'Password123'
    }
  });
  assert.equal(disp.status, 400);

  const weak = await reqJson('/api/auth/register', {
    method: 'POST',
    body: {
      email: 'weak_pw_test@gmail.com',
      username: 'weak_pw_user',
      password: 'onlyletters'
    }
  });
  assert.equal(weak.status, 400);
});

test('Church-signed verification email template includes church name & verify link, and E2E verify works', async () => {
  const stamp = Date.now();
  const email = `member_verify_${stamp}@example.com`;
  const username = `member_${String(stamp).slice(-5)}`;

  try {
    const reg = await reqJson('/api/auth/register', {
      method: 'POST',
      body: {
        email,
        username,
        password: 'Password123',
        website: '',
        formLoadedAt: Date.now() - 5000
      }
    });
    assert.equal(reg.status, 201, JSON.stringify(reg.data));

    const dbRow = await query(
      'SELECT id, verification_token, is_verified FROM users WHERE LOWER(email) = LOWER($1)',
      [email]
    );
    assert.equal(dbRow.rows.length, 1);
    assert.equal(dbRow.rows[0].is_verified, false);
    const vToken = dbRow.rows[0].verification_token;
    assert.ok(vToken);

    const preview = await sendVerificationEmail(email, vToken, { username });
    assert.ok(preview.html.includes('Grace &amp; Peace'));
    assert.ok(preview.html.includes(preview.churchName));
    assert.ok(preview.html.includes(`/verify-email?token=${encodeURIComponent(vToken)}`));

    const verified = await reqJson('/api/auth/verify-email', {
      method: 'POST',
      body: { token: vToken }
    });
    assert.equal(verified.status, 200);
    assert.equal(verified.data.user.is_verified, true);

    const login = await reqJson('/api/auth/login', {
      method: 'POST',
      body: { email, password: 'Password123' }
    });
    assert.equal(login.status, 200);
    assert.ok(login.data.token);
  } finally {
    await query('DELETE FROM users WHERE LOWER(email) = LOWER($1)', [email]);
  }
});

test('Google signup with academicsdocuments@gmail.com persists & production rejects unverified email spoofing', async () => {
  const targetEmail = 'academicsdocuments@gmail.com';
  const prevNodeEnv = env.nodeEnv;

  // Verify production mode rejects email-only unverified spoofing
  try {
    env.nodeEnv = 'production';
    const spoof = await reqJson('/api/auth/social', {
      method: 'POST',
      body: { provider: 'google', email: targetEmail }
    });
    assert.equal(spoof.status, 400, `Expected 400 in production without idToken, got ${spoof.status}`);
  } finally {
    env.nodeEnv = prevNodeEnv;
  }

  // Test full Google signup / returning login for academicsdocuments@gmail.com locally
  const gRes = await reqJson('/api/auth/social', {
    method: 'POST',
    body: { provider: 'google', email: targetEmail, username: 'Academics Documents' }
  });
  assert.ok([200, 201].includes(gRes.status), `Unexpected status ${gRes.status}: ${JSON.stringify(gRes.data)}`);
  assert.equal(gRes.data.user.email, targetEmail);
  assert.equal(gRes.data.user.is_verified, true);

  const gAgain = await reqJson('/api/auth/social', {
    method: 'POST',
    body: { provider: 'google', email: targetEmail }
  });
  assert.equal(gAgain.status, 200);
  assert.equal(gAgain.data.isNewUser, false);
  assert.equal(gAgain.data.user.id, gRes.data.user.id);

  // Clean up only if this test created it
  if (gRes.data.isNewUser) {
    await query('DELETE FROM users WHERE LOWER(email) = LOWER($1)', [targetEmail]);
  }
});

test('POST /api/admin/settings/test-email returns clean 400 (never 500) and masks smtp.api_key', async () => {
  const login = await reqJson('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@faithflow.app', password: process.env.ADMIN_PASSWORD || 'Admin123!' }
  });
  assert.equal(login.status, 200);
  const adminToken = login.data.token;

  const settings = await reqJson('/api/admin/settings', { token: adminToken });
  assert.equal(settings.status, 200);
  if (settings.data.settings.smtp) {
    assert.equal(settings.data.settings.smtp.api_key, '');
    assert.equal(settings.data.settings.smtp.pass, '');
  }

  const testMail = await reqJson('/api/admin/settings/test-email', {
    method: 'POST',
    token: adminToken,
    body: { email: 'admin@faithflow.app' }
  });
  assert.equal(testMail.status, 400, `Expected 400 instead of 500, got ${testMail.status}`);
  assert.ok(testMail.data.error && !/internal server error/i.test(testMail.data.error));
});
