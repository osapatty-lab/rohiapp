const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const { pool } = require('../src/config/db');

let server;
let baseUrl;
let userToken;
let adminToken;
let createdNoteId;
let createdEventId;

async function reqJson(method, path, body = null, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

describe('Phase 5 — Church Suite (Bible, Notes, Events, Church Info, Paystack Giving)', () => {
  before(async () => {
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    const userLogin = await reqJson('POST', '/api/auth/login', {
      email: 'maya@faithflow.app',
      password: 'Faith123!'
    });
    assert.equal(userLogin.status, 200);
    userToken = userLogin.data.token;

    const adminLogin = await reqJson('POST', '/api/auth/login', {
      email: 'admin@faithflow.app',
      password: 'Admin123!'
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.data.token;
  });

  after(async () => {
    if (createdNoteId) await reqJson('DELETE', `/api/notes/${createdNoteId}`, null, userToken);
    if (createdEventId) await reqJson('DELETE', `/api/admin/events/delete/${createdEventId}`, null, adminToken);
    if (server) await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  it('lists Bible translations including KJV, NIV, NKJV, ESV, NLT, AMP, NASB, MSG, BSB, WEB and serves NIV preview cleanly', async () => {
    const res = await reqJson('GET', '/api/bible/translations');
    assert.equal(res.status, 200);
    const codes = res.data.translations.map((t) => t.code);
    for (const c of ['kjv', 'niv', 'nkjv', 'esv', 'nlt', 'amp', 'nasb', 'msg', 'bsb', 'web']) {
      assert.ok(codes.includes(c), `missing translation ${c}`);
    }
    const niv = await reqJson('GET', '/api/bible/passage?book=John&chapter=3&translation=niv');
    assert.equal(niv.status, 200);
    assert.ok(Array.isArray(niv.data.verses) && niv.data.verses.length > 0);
    assert.ok(String(niv.data.externalUrl || '').includes('biblegateway.com'));
  });

  it('runs Sermon Notes CRUD scoped to authenticated user', async () => {
    const unauth = await reqJson('GET', '/api/notes');
    assert.equal(unauth.status, 401);

    const created = await reqJson(
      'POST',
      '/api/notes',
      {
        title: 'Test Sermon Note',
        preacher: 'Pastor Test',
        scripture_ref: 'John 3:16',
        content: 'Grace and truth.',
        tags: ['grace', 'love'],
        is_pinned: true
      },
      userToken
    );
    assert.equal(created.status, 201);
    createdNoteId = created.data.note.id;

    const list = await reqJson('GET', '/api/notes?q=Test%20Sermon', null, userToken);
    assert.equal(list.status, 200);
    assert.ok(list.data.notes.some((n) => n.id === createdNoteId));

    const updated = await reqJson(
      'PUT',
      `/api/notes/${createdNoteId}`,
      { content: 'Updated sermon takeaway.' },
      userToken
    );
    assert.equal(updated.status, 200);
    assert.equal(updated.data.note.content, 'Updated sermon takeaway.');
  });

  it('runs Admin Church Event CRUD and user reminder toggle', async () => {
    const created = await reqJson(
      'POST',
      '/api/admin/events/create',
      {
        title: 'E2E Prayer Gathering',
        description: 'Automated test event',
        category: 'prayer',
        location: 'Main Hall',
        event_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        start_time: '18:00',
        end_time: '19:30',
        is_published: true
      },
      adminToken
    );
    assert.equal(created.status, 201);
    createdEventId = created.data.event.id;

    const remOn = await reqJson('POST', `/api/events/${createdEventId}/reminder`, { remind_before_minutes: 30 }, userToken);
    assert.equal(remOn.status, 201);
    assert.equal(remOn.data.has_reminder, true);

    const eventsRes = await reqJson('GET', '/api/events', null, userToken);
    assert.equal(eventsRes.status, 200);
    const ev = eventsRes.data.events.find((e) => e.id === createdEventId);
    assert.ok(ev);
    assert.equal(ev.has_reminder, true);

    const remOff = await reqJson('DELETE', `/api/events/${createdEventId}/reminder`, null, userToken);
    assert.equal(remOff.status, 200);
  });

  it('exposes church info and masks BOTH Paystack keys safely', async () => {
    const info = await reqJson('GET', '/api/public/church-info');
    assert.equal(info.status, 200);
    assert.ok(info.data.church?.name);
    assert.ok(Array.isArray(info.data.socialLinks));

    const givingCfg = await reqJson('GET', '/api/giving/config');
    assert.equal(givingCfg.status, 200);
    assert.equal(givingCfg.data.publicKey, undefined);
    assert.equal(givingCfg.data.secret_key, undefined);
    assert.equal(givingCfg.data.testMode, undefined);
    assert.equal(givingCfg.data.currency?.code, 'GHS');

    const adminSettings = await reqJson('GET', '/api/admin/settings', null, adminToken);
    assert.equal(adminSettings.status, 200);
    assert.equal(adminSettings.data.settings.paystack?.public_key, '');
    assert.equal(adminSettings.data.settings.paystack?.secret_key, '');
    assert.equal(adminSettings.data.settings.paystack?.secret_key_masked, undefined);
  });

  it('supports Admin Community Groups CRUD and auto-fetched media shape', async () => {
    const created = await reqJson(
      'POST',
      '/api/admin/groups/create',
      { name: 'E2E Test Group', description: 'Automated CRUD test', category: 'Prayer' },
      adminToken
    );
    assert.equal(created.status, 201);
    const gid = created.data.group.id;

    const list = await reqJson('GET', '/api/admin/groups/list', null, adminToken);
    assert.equal(list.status, 200);
    assert.ok(list.data.groups.some((g) => g.id === gid));

    const upd = await reqJson(
      'PUT',
      `/api/admin/groups/update/${gid}`,
      { name: 'E2E Test Group Updated' },
      adminToken
    );
    assert.equal(upd.status, 200);
    assert.equal(upd.data.group.name, 'E2E Test Group Updated');

    const del = await reqJson('DELETE', `/api/admin/groups/delete/${gid}`, null, adminToken);
    assert.equal(del.status, 200);

    const media = await reqJson('GET', '/api/public/media');
    assert.equal(media.status, 200);
    assert.ok(Array.isArray(media.data.autoPodcasts));
    assert.ok(Array.isArray(media.data.autoVideos));
  });

  it('supports Testimonies (anonymous privacy + named + Amen + delete)', async () => {
    const anonRes = await reqJson(
      'POST',
      '/api/testimonies',
      { title: 'Anon Praise', content: 'God answered my silent prayer!', is_anonymous: true },
      userToken
    );
    assert.equal(anonRes.status, 201);
    assert.equal(anonRes.data.testimony.display_name, 'Anonymous');
    assert.equal(anonRes.data.testimony.avatar_url, null);
    const anonId = anonRes.data.testimony.id;

    const listRes = await reqJson('GET', '/api/testimonies');
    assert.equal(listRes.status, 200);
    const listedAnon = listRes.data.testimonies.find((t) => t.id === anonId);
    assert.ok(listedAnon);
    assert.equal(listedAnon.display_name, 'Anonymous');
    assert.equal(listedAnon.username, undefined);

    const amenOn = await reqJson('POST', `/api/testimonies/${anonId}/amen`, null, userToken);
    assert.equal(amenOn.status, 200);
    assert.equal(amenOn.data.has_amened, true);
    assert.equal(amenOn.data.amen_count, 1);

    const del = await reqJson('DELETE', `/api/testimonies/${anonId}`, null, userToken);
    assert.equal(del.status, 200);
  });

  it('supports avatar upload, profile update, change password, reset password & social sign-in', async () => {
    // 1. Register a temporary test user via social sign-in (Google)
    const socialEmail = `e2e_social_${Date.now()}@example.com`;
    const gLogin = await reqJson('POST', '/api/auth/social', {
      provider: 'google',
      email: socialEmail,
      username: 'TestFriend'
    });
    assert.equal(gLogin.status, 201);
    const tToken = gLogin.data.token;

    // 2. Upload real 1x1 PNG avatar
    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );
    const fd = new FormData();
    fd.append('avatar', new Blob([pngBytes], { type: 'image/png' }), 'test.png');
    const avRes = await fetch(`${baseUrl}/api/users/avatar`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tToken}` },
      body: fd
    });
    const avData = await avRes.json();
    assert.equal(avRes.status, 200);
    assert.ok(avData.profile_picture);

    // 3. Change/set password on that account
    const chRes = await reqJson(
      'PUT',
      '/api/auth/change-password',
      { newPassword: 'NewPassword123!' },
      tToken
    );
    assert.equal(chRes.status, 200);

    // 4. End-to-end forgot-password -> reset-password -> login
    const fpRes = await reqJson('POST', '/api/auth/forgot-password', { email: socialEmail });
    assert.equal(fpRes.status, 200);
    assert.ok(fpRes.data.resetToken);

    const rpRes = await reqJson('POST', '/api/auth/reset-password', {
      token: fpRes.data.resetToken,
      newPassword: 'ResetPassword456!'
    });
    assert.equal(rpRes.status, 200);

    const loginNew = await reqJson('POST', '/api/auth/login', {
      email: socialEmail,
      password: 'ResetPassword456!'
    });
    assert.equal(loginNew.status, 200);

    // Clean up temporary user
    await reqJson('DELETE', `/api/admin/users/delete/${gLogin.data.user.id}`, null, adminToken);
  });
});
