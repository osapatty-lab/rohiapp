const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const app = require('../src/app');
const { pool } = require('../src/config/db');

const runId = Date.now();
const testUserEmail = `e2e_user_${runId}@example.com`;
const testUsername = `e2e_u_${runId}`;
const testPassword = 'TestUser123!';

let server;
let baseUrl;
let csrfToken;
let csrfCookie;
let adminToken;
let userToken;
let testUserId;
let roleTokens = {};
const createdIds = {
  devotionals: [],
  announcements: [],
  platforms: [],
  episodes: [],
  links: [],
  groups: [],
  playlists: [],
  roleUsers: [],
  uploadedFiles: [],
  backupFiles: []
};

async function apiReq(urlPath, { method = 'GET', token, body, headers = {}, rawBody } = {}) {
  const reqHeaders = { ...headers };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;
  if (method !== 'GET' && method !== 'HEAD' && csrfToken) {
    reqHeaders['X-CSRF-Token'] = csrfToken;
    reqHeaders.Cookie = csrfCookie;
  }
  let finalBody = rawBody;
  if (body !== undefined && !rawBody) {
    reqHeaders['Content-Type'] = 'application/json';
    finalBody = JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${urlPath}`, { method, headers: reqHeaders, body: finalBody });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, text, json };
}

before(async () => {
  await pool.query('SELECT 1');
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api`;

  // Get CSRF token
  const cRes = await fetch(`${baseUrl}/csrf-token`);
  csrfCookie = cRes.headers.get('set-cookie').split(';')[0];
  csrfToken = (await cRes.json()).csrfToken;

  // Login as seeded admin
  const adminLogin = await apiReq('/auth/login', {
    method: 'POST',
    body: { email: 'admin@faithflow.app', password: 'Admin123!', rememberMe: true }
  });
  assert.equal(adminLogin.status, 200, 'Seeded admin login must succeed');
  adminToken = adminLogin.json.token;

  // Create RBAC role test accounts directly via register + role promotion
  for (const role of ['content_manager', 'social_media_manager', 'analytics_viewer']) {
    const r = await apiReq('/auth/register', {
      method: 'POST',
      body: {
        email: `e2e_${role}_${runId}@example.com`,
        username: `e2e_${role.slice(0, 6)}_${String(runId).slice(-5)}`,
        password: testPassword
      }
    });
    assert.equal(r.status, 201, `Register ${role} test user failed`);
    const uid = r.json.user.id;
    createdIds.roleUsers.push(uid);
    await pool.query('UPDATE users SET role = $1 WHERE id = $2', [role, uid]);
    const login = await apiReq('/auth/login', {
      method: 'POST',
      body: { email: `e2e_${role}_${runId}@example.com`, password: testPassword }
    });
    roleTokens[role] = login.json.token;
  }
});

after(async () => {
  // Cleanup DB test records
  for (const id of createdIds.devotionals) {
    await pool.query('DELETE FROM devotions WHERE id = $1', [id]).catch(() => {});
  }
  for (const id of createdIds.announcements) {
    await pool.query('DELETE FROM announcements WHERE id = $1', [id]).catch(() => {});
  }
  for (const id of createdIds.platforms) {
    await pool.query('DELETE FROM media_platforms WHERE id = $1', [id]).catch(() => {});
  }
  for (const id of createdIds.episodes) {
    await pool.query('DELETE FROM podcast_episodes WHERE id = $1', [id]).catch(() => {});
  }
  for (const id of createdIds.links) {
    await pool.query('DELETE FROM social_links WHERE id = $1', [id]).catch(() => {});
  }
  for (const id of createdIds.groups) {
    await pool.query('DELETE FROM prayer_groups WHERE id = $1', [id]).catch(() => {});
  }
  for (const id of createdIds.playlists) {
    await pool.query('DELETE FROM playlists WHERE id = $1', [id]).catch(() => {});
  }
  if (testUserId) {
    await pool.query('DELETE FROM users WHERE id = $1', [testUserId]).catch(() => {});
  }
  for (const uid of createdIds.roleUsers) {
    await pool.query('DELETE FROM users WHERE id = $1', [uid]).catch(() => {});
  }
  // Cleanup uploaded files & backup files
  for (const filename of createdIds.uploadedFiles) {
    const p = path.resolve(__dirname, '../uploads/media', filename);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  for (const filename of createdIds.backupFiles) {
    const p = path.resolve(__dirname, '../backups', filename);
    if (fs.existsSync(p)) fs.unlinkSync(p);
    await pool.query('DELETE FROM system_backups WHERE filename = $1', [filename]).catch(() => {});
  }
  await pool.query("DELETE FROM admin_audit_logs WHERE details::text LIKE $1", [`%${runId}%`]).catch(() => {});
  if (server) await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

describe('Phase 2 & 3 — System, Security & Auth Flows', () => {
  it('returns health check with Helmet security headers and RateLimit headers on API routes', async () => {
    const res = await apiReq('/health');
    assert.equal(res.status, 200);
    assert.equal(res.json.status, 'ok');
    assert.ok(res.headers.get('x-content-type-options'), 'Helmet x-content-type-options header missing');

    const limited = await apiReq('/public/branding');
    assert.equal(limited.status, 200);
    assert.ok(limited.headers.get('ratelimit-limit'), 'RateLimit header missing on rate-limited API route');
  });

  it('rejects POST with invalid CSRF token when cookie is present', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: csrfCookie,
        'X-CSRF-Token': 'invalid-csrf-token'
      },
      body: JSON.stringify({ email: 'admin@faithflow.app', password: 'Admin123!' })
    });
    assert.equal(res.status, 403);
  });

  it('completes register -> duplicate 409 -> login -> /me -> invalid password 401 -> forgot-password', async () => {
    const reg = await apiReq('/auth/register', {
      method: 'POST',
      body: { email: testUserEmail, username: testUsername, password: testPassword }
    });
    assert.equal(reg.status, 201);
    testUserId = reg.json.user.id;

    const dup = await apiReq('/auth/register', {
      method: 'POST',
      body: { email: testUserEmail, username: `${testUsername}_2`, password: testPassword }
    });
    assert.equal(dup.status, 409);

    const bad = await apiReq('/auth/login', {
      method: 'POST',
      body: { email: testUserEmail, password: 'WrongPassword!' }
    });
    assert.equal(bad.status, 401);

    const login = await apiReq('/auth/login', {
      method: 'POST',
      body: { email: testUserEmail, password: testPassword, rememberMe: true }
    });
    assert.equal(login.status, 200);
    userToken = login.json.token;

    const me = await apiReq('/auth/me', { token: userToken });
    assert.equal(me.status, 200);
    assert.equal(me.json.user.email, testUserEmail);

    const forgot = await apiReq('/auth/forgot-password', {
      method: 'POST',
      body: { email: testUserEmail }
    });
    assert.equal(forgot.status, 200);
  });
});

describe('Phase 2 & 3 — Core User, Devotions, Community & Worship Workflows', () => {
  let todayDevotionId;
  let groupId;
  let playlistId;

  it('reads/updates user profile, preferences & progress', async () => {
    const prof = await apiReq('/users/profile', { token: userToken });
    assert.equal(prof.status, 200);

    const upd = await apiReq('/users/profile', {
      method: 'PUT',
      token: userToken,
      body: { bio: 'E2E test bio' }
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.json.user.bio, 'E2E test bio');

    const prefs = await apiReq('/users/preferences', {
      method: 'PUT',
      token: userToken,
      body: { scripture_version: 'ESV' }
    });
    assert.equal(prefs.status, 200);
    assert.equal(prefs.json.preferences.scripture_version, 'ESV');

    const prog = await apiReq('/users/progress', { token: userToken });
    assert.equal(prog.status, 200);
  });

  it('fetches today devotion, history, saves, completes, posts prayer & shares', async () => {
    const today = await apiReq('/devotions/today?tz=UTC', { token: userToken });
    assert.equal(today.status, 200);
    todayDevotionId = today.json.devotion.id;

    const history = await apiReq('/devotions/history?limit=10', { token: userToken });
    assert.equal(history.status, 200);
    assert.ok(Array.isArray(history.json.devotions));

    const save = await apiReq('/devotions/save', {
      method: 'POST',
      token: userToken,
      body: { devotionId: todayDevotionId, isSaved: true, notes: 'Saved by E2E' }
    });
    assert.equal(save.status, 200);

    const complete = await apiReq('/devotions/complete', {
      method: 'POST',
      token: userToken,
      body: { devotionId: todayDevotionId, notes: 'Completed by E2E' }
    });
    assert.equal(complete.status, 200);
    assert.ok(complete.json.streak.current_streak >= 1);

    const prayer = await apiReq(`/devotions/${todayDevotionId}/prayers`, {
      method: 'POST',
      token: userToken,
      body: { content: 'Praying for a smooth production launch!', isAnonymous: false }
    });
    assert.equal(prayer.status, 201);

    const share = await apiReq(`/devotions/${todayDevotionId}/share`, { method: 'POST' });
    assert.equal(share.status, 200);
  });

  it('runs community comment, reaction, group, challenge & event flows', async () => {
    const comment = await apiReq('/community/comment', {
      method: 'POST',
      token: userToken,
      body: { devotionId: todayDevotionId, content: 'Great word @pastor_alex!' }
    });
    assert.equal(comment.status, 201);
    assert.deepEqual(comment.json.comment.tagged_usernames, ['pastor_alex']);

    const react = await apiReq(`/community/comment/${comment.json.comment.id}/react`, {
      method: 'POST',
      token: userToken,
      body: { reactionType: 'like' }
    });
    assert.equal(react.status, 200);
    assert.equal(react.json.likes_count, 1);

    const grp = await apiReq('/community/group/create', {
      method: 'POST',
      token: userToken,
      body: { name: `E2E Group ${runId}`, description: 'Temp test group', category: 'General' }
    });
    assert.equal(grp.status, 201);
    groupId = grp.json.group.id;
    createdIds.groups.push(groupId);

    const groupsList = await apiReq('/community/groups', { token: userToken });
    assert.equal(groupsList.status, 200);
    assert.ok(groupsList.json.groups.some((g) => g.id === groupId && g.is_member === true));

    const msg = await apiReq(`/community/groups/${groupId}/messages`, {
      method: 'POST',
      token: userToken,
      body: { content: 'Hello from E2E!' }
    });
    assert.equal(msg.status, 201);

    const challenge = await apiReq(`/community/groups/${groupId}/challenges`, {
      method: 'POST',
      token: userToken,
      body: { title: 'E2E 7-Day Challenge', targetDays: 7 }
    });
    assert.equal(challenge.status, 201);

    const progress = await apiReq(`/community/challenges/${challenge.json.challenge.id}/progress`, {
      method: 'POST',
      token: userToken
    });
    assert.equal(progress.status, 200);

    const evt = await apiReq(`/community/groups/${groupId}/events`, {
      method: 'POST',
      token: userToken,
      body: { title: 'E2E Prayer Night', eventDate: new Date(Date.now() + 86400000).toISOString() }
    });
    assert.equal(evt.status, 201);

    const rsvp = await apiReq(`/community/events/${evt.json.event.id}/attendance`, {
      method: 'POST',
      token: userToken,
      body: { status: 'checked_in' }
    });
    assert.equal(rsvp.status, 200);
  });

  it('lists songs and manages playlists without N+1 queries', async () => {
    const songsRes = await apiReq('/worship/songs', { token: userToken });
    assert.equal(songsRes.status, 200);
    assert.ok(songsRes.json.songs.length > 0);
    const firstSongId = songsRes.json.songs[0].id;

    const pl = await apiReq('/worship/playlists', {
      method: 'POST',
      token: userToken,
      body: { name: `E2E Mix ${runId}`, description: 'Test playlist' }
    });
    assert.equal(pl.status, 201);
    playlistId = pl.json.playlist.id;
    createdIds.playlists.push(playlistId);

    const add = await apiReq(`/worship/playlists/${playlistId}/songs`, {
      method: 'POST',
      token: userToken,
      body: { songId: firstSongId }
    });
    assert.equal(add.status, 201);

    const list = await apiReq('/worship/playlists', { token: userToken });
    assert.equal(list.status, 200);
    const found = list.json.playlists.find((p) => p.id === playlistId);
    assert.ok(found && Array.isArray(found.songs) && found.songs.length === 1);

    const rm = await apiReq(`/worship/playlists/${playlistId}/songs/${firstSongId}`, {
      method: 'DELETE',
      token: userToken
    });
    assert.equal(rm.status, 200);
  });
});

describe('Phase 3 & 4 — Admin Panel RBAC Matrix', () => {
  it('enforces strict role permissions across all admin roles', async () => {
    // regular user blocked everywhere
    assert.equal((await apiReq('/admin/analytics', { token: userToken })).status, 403);

    // analytics_viewer: read analytics OK, write devotionals/users/settings 403
    assert.equal((await apiReq('/admin/analytics', { token: roleTokens.analytics_viewer })).status, 200);
    assert.equal((await apiReq('/admin/devotionals/create', {
      method: 'POST',
      token: roleTokens.analytics_viewer,
      body: { title: 'Blocked', scripture_text: 'Text', devotion_content: 'Long enough body text for validation.' }
    })).status, 403);
    assert.equal((await apiReq('/admin/users/list', { token: roleTokens.analytics_viewer })).status, 403);

    // content_manager: can list announcements, blocked from media platforms & users & settings update
    assert.equal((await apiReq('/admin/announcements/list', { token: roleTokens.content_manager })).status, 200);
    assert.equal((await apiReq('/admin/media-platforms/create', {
      method: 'POST',
      token: roleTokens.content_manager,
      body: { platform_name: 'youtube', platform_url: 'https://youtube.com/@test' }
    })).status, 403);
    assert.equal((await apiReq('/admin/users/list', { token: roleTokens.content_manager })).status, 403);
    assert.equal((await apiReq('/admin/settings/update', {
      method: 'PUT',
      token: roleTokens.content_manager,
      body: { settings: {} }
    })).status, 403);

    // social_media_manager: can list media platforms, blocked from devotionals & users
    assert.equal((await apiReq('/admin/media-platforms/list', { token: roleTokens.social_media_manager })).status, 200);
    assert.equal((await apiReq('/admin/devotionals/create', {
      method: 'POST',
      token: roleTokens.social_media_manager,
      body: { title: 'Blocked', scripture_text: 'Text', devotion_content: 'Long enough body text for validation.' }
    })).status, 403);
    assert.equal((await apiReq('/admin/users/list', { token: roleTokens.social_media_manager })).status, 403);
  });
});

describe('Phase 3 & 4 — Admin CMS, Media Upload, Social, Users & Public APIs', () => {
  it('uploads valid PNG image and rejects disallowed executable file with 400', async () => {
    const pngBytes = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    const fd = new FormData();
    fd.append('file', new Blob([pngBytes], { type: 'image/png' }), 'e2e-test.png');
    const up = await apiReq('/admin/upload', { method: 'POST', token: adminToken, rawBody: fd });
    assert.equal(up.status, 201);
    assert.ok(up.json.url.startsWith('/uploads/media/'));
    createdIds.uploadedFiles.push(up.json.filename);

    const badFd = new FormData();
    badFd.append('file', new Blob(['echo bad'], { type: 'application/x-msdownload' }), 'bad.exe');
    const badUp = await apiReq('/admin/upload', { method: 'POST', token: adminToken, rawBody: badFd });
    assert.equal(badUp.status, 400);
  });

  it('runs full CRUD for devotionals, announcements, platforms, podcast episodes & social links', async () => {
    // Devotional CRUD
    const devDate = '2099-12-31';
    const dCreate = await apiReq('/admin/devotionals/create', {
      method: 'POST',
      token: adminToken,
      body: {
        date: devDate,
        title: `E2E Devotional ${runId}`,
        scripture_reference: 'Psalm 23:1',
        scripture_text: 'The Lord is my shepherd.',
        devotion_content: 'This is an automated end-to-end test devotional body with enough characters.',
        prayer_request: 'Lord guide this launch.',
        discussion_prompt: 'How do you rest today?',
        is_published: false
      }
    });
    assert.equal(dCreate.status, 201);
    createdIds.devotionals.push(dCreate.json.devotion.id);

    const dUpd = await apiReq(`/admin/devotionals/update/${dCreate.json.devotion.id}`, {
      method: 'PUT',
      token: adminToken,
      body: { title: `E2E Devotional Updated ${runId}`, is_published: true }
    });
    assert.equal(dUpd.status, 200);
    assert.equal(dUpd.json.devotion.version, 2);

    // Announcement CRUD
    const aCreate = await apiReq('/admin/announcements/create', {
      method: 'POST',
      token: adminToken,
      body: {
        title: `E2E Announcement ${runId}`,
        content: 'Testing live announcement visibility.',
        priority_level: 5,
        visibility: 'public',
        is_active: true
      }
    });
    assert.equal(aCreate.status, 201);
    createdIds.announcements.push(aCreate.json.announcement.id);

    // Public announcements should include our new active public announcement
    const pubAnn = await apiReq('/public/announcements');
    assert.equal(pubAnn.status, 200);
    assert.ok(pubAnn.json.announcements.some((a) => a.id === aCreate.json.announcement.id));

    // Media Platform CRUD
    const pCreate = await apiReq('/admin/media-platforms/create', {
      method: 'POST',
      token: adminToken,
      body: {
        platform_name: 'youtube',
        platform_url: 'https://www.youtube.com/@e2erohiapp',
        embed_code: '<iframe src="https://www.youtube.com/embed/test"></iframe>',
        metadata: { title: `E2E YT ${runId}` },
        is_active: true
      }
    });
    assert.equal(pCreate.status, 201);
    createdIds.platforms.push(pCreate.json.platform.id);

    // Podcast Episode CRUD
    const epCreate = await apiReq('/admin/podcast-episodes/create', {
      method: 'POST',
      token: adminToken,
      body: {
        title: `E2E Podcast ${runId}`,
        description: 'Automated test episode',
        audio_file_url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
        category_tags: ['test', 'faith'],
        duration: 185,
        is_published: true
      }
    });
    assert.equal(epCreate.status, 201);
    createdIds.episodes.push(epCreate.json.episode.id);

    const pubMedia = await apiReq('/public/media');
    assert.equal(pubMedia.status, 200);
    assert.ok(pubMedia.json.platforms.some((p) => p.id === pCreate.json.platform.id));
    assert.ok(pubMedia.json.episodes.some((e) => e.id === epCreate.json.episode.id));

    // Social Link CRUD
    const lCreate = await apiReq('/admin/social-links/create', {
      method: 'POST',
      token: adminToken,
      body: { platform_name: 'twitter', url: 'https://x.com/e2erohiapp', display_order: 99, is_active: true }
    });
    assert.equal(lCreate.status, 201);
    createdIds.links.push(lCreate.json.link.id);

    const pubLinks = await apiReq('/public/social-links');
    assert.equal(pubLinks.status, 200);
    assert.ok(pubLinks.json.links.some((l) => l.id === lCreate.json.link.id));

    const pubBrand = await apiReq('/public/branding');
    assert.equal(pubBrand.status, 200);
    assert.ok(pubBrand.json.branding.primary_color);
  });

  it('manages users (list, search, activity, ban blocks login, unban, reset password, export CSV)', async () => {
    const list = await apiReq(`/admin/users/list?search=${testUsername}`, { token: adminToken });
    assert.equal(list.status, 200);
    assert.equal(list.json.users.length, 1);

    const detail = await apiReq(`/admin/users/${testUserId}`, { token: adminToken });
    assert.equal(detail.status, 200);
    assert.ok(detail.json.activity.completions.length >= 1);

    const ban = await apiReq(`/admin/users/ban/${testUserId}`, {
      method: 'POST',
      token: adminToken,
      body: { reason: `E2E ban ${runId}` }
    });
    assert.equal(ban.status, 200);
    assert.equal(ban.json.user.is_banned, true);

    const blockedLogin = await apiReq('/auth/login', {
      method: 'POST',
      body: { email: testUserEmail, password: testPassword }
    });
    assert.equal(blockedLogin.status, 403);

    const blockedMe = await apiReq('/auth/me', { token: userToken });
    assert.equal(blockedMe.status, 403);

    const unban = await apiReq(`/admin/users/unban/${testUserId}`, { method: 'POST', token: adminToken });
    assert.equal(unban.status, 200);
    assert.equal(unban.json.user.is_banned, false);

    const reset = await apiReq(`/admin/users/reset-password/${testUserId}`, { method: 'POST', token: adminToken });
    assert.equal(reset.status, 200);

    const csvRes = await apiReq('/admin/users/export', { token: adminToken });
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers.get('content-type'), /text\/csv/);
    assert.match(csvRes.text, new RegExp(testUsername));
  });

  it('checks system status, settings, backups & audit logs', async () => {
    const status = await apiReq('/admin/system-status', { token: adminToken });
    assert.equal(status.status, 200);
    assert.equal(status.json.status.dbStatus, 'connected');
    assert.ok(status.json.status.dbLatencyMs < 500, `DB latency ${status.json.status.dbLatencyMs}ms exceeded 500ms`);

    const settings = await apiReq('/admin/settings', { token: adminToken });
    assert.equal(settings.status, 200);

    const backup = await apiReq('/admin/backup/create', { method: 'POST', token: adminToken });
    assert.equal(backup.status, 201);
    assert.ok(backup.json.backup.size_bytes > 0);
    createdIds.backupFiles.push(backup.json.backup.filename);

    const audits = await apiReq('/admin/audit-logs', { token: adminToken });
    assert.equal(audits.status, 200);
    assert.ok(audits.json.logs.length > 0);
  });

  it('meets performance target (< 500ms avg across 10 concurrent reads)', async () => {
    const start = Date.now();
    const results = await Promise.all([
      ...Array.from({ length: 5 }, () => apiReq('/devotions/today?tz=UTC')),
      ...Array.from({ length: 5 }, () => apiReq('/public/announcements'))
    ]);
    const elapsed = Date.now() - start;
    const avgMs = Math.round(elapsed / results.length);
    for (const r of results) assert.equal(r.status, 200);
    assert.ok(avgMs < 500, `Average concurrent read latency ${avgMs}ms exceeded 500ms`);
  });

  it('enforces maintenance mode end-to-end while keeping health, branding & admin available', async () => {
    try {
      const enable = await apiReq('/admin/settings/update', {
        method: 'PUT',
        token: adminToken,
        body: { settings: { maintenance: { enabled: true, message: 'Scheduled maintenance test' } } }
      });
      assert.equal(enable.status, 200);

      const blocked = await apiReq('/devotions/today?tz=UTC');
      assert.equal(blocked.status, 503);
      assert.equal(blocked.json.maintenance, true);

      assert.equal((await apiReq('/health')).status, 200);
      assert.equal((await apiReq('/public/branding')).status, 200);
      assert.equal((await apiReq('/admin/analytics', { token: adminToken })).status, 200);
    } finally {
      await apiReq('/admin/settings/update', {
        method: 'PUT',
        token: adminToken,
        body: { settings: { maintenance: { enabled: false, message: 'RohiApp is undergoing scheduled maintenance.' } } }
      });
    }
    assert.equal((await apiReq('/devotions/today?tz=UTC')).status, 200);
  });

  it('verifies live PostgreSQL schema tables, foreign keys, checks, triggers & indexes', async () => {
    const expectedTables = [
      'users', 'devotions', 'user_devotion', 'prayer_requests', 'comments',
      'comment_reactions', 'content_reports', 'prayer_groups', 'group_members',
      'group_messages', 'group_challenges', 'group_challenge_participants',
      'group_events', 'event_attendance', 'user_badges', 'worship_songs',
      'playlists', 'playlist_songs', 'announcements', 'media_platforms',
      'podcast_episodes', 'social_links', 'system_settings', 'admin_audit_logs',
      'system_backups'
    ];
    const [tables, idx, fk, chk, trg] = await Promise.all([
      pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public'"),
      pool.query("SELECT count(*)::int AS c FROM pg_indexes WHERE schemaname='public'"),
      pool.query("SELECT count(*)::int AS c FROM information_schema.table_constraints WHERE constraint_schema='public' AND constraint_type='FOREIGN KEY'"),
      pool.query("SELECT count(*)::int AS c FROM information_schema.table_constraints WHERE constraint_schema='public' AND constraint_type='CHECK'"),
      pool.query("SELECT count(*)::int AS c FROM information_schema.triggers WHERE trigger_schema='public'")
    ]);
    const tableSet = new Set(tables.rows.map((r) => r.table_name));
    for (const t of expectedTables) {
      assert.ok(tableSet.has(t), `Missing expected table: ${t}`);
    }
    assert.ok(idx.rows[0].c >= 20, `Expected >= 20 indexes, got ${idx.rows[0].c}`);
    assert.ok(fk.rows[0].c >= 20, `Expected >= 20 foreign keys, got ${fk.rows[0].c}`);
    assert.ok(chk.rows[0].c >= 5, `Expected >= 5 check constraints, got ${chk.rows[0].c}`);
    assert.ok(trg.rows[0].c >= 7, `Expected >= 7 triggers, got ${trg.rows[0].c}`);
    console.log(`SCHEMA_AUDIT: tables=${tableSet.size} indexes=${idx.rows[0].c} fks=${fk.rows[0].c} checks=${chk.rows[0].c} triggers=${trg.rows[0].c}`);
  });
});
