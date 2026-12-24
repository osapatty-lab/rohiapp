const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const env = require('../src/config/env');
const {
  ADMIN_ROLES,
  SUPER_ROLES,
  signToken,
  requireAdmin,
  requireAdminRole
} = require('../src/middleware/auth');
const { csrfProtection, issueCsrfToken } = require('../src/middleware/csrf');
const {
  notFoundHandler,
  errorHandler,
  isDbConnectionError
} = require('../src/middleware/errorHandler');

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    cookies: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    cookie(name, value, opts) {
      this.cookies[name] = { value, opts };
      return this;
    }
  };
  return res;
}

describe('Phase 1 — Unit Tests: Auth & RBAC', () => {
  it('signToken generates valid JWT with default and custom expiry', () => {
    const user = { id: 42, email: 't@example.com', username: 'tester', role: 'user' };
    const tokenDefault = signToken(user);
    const decoded = jwt.verify(tokenDefault, env.jwtSecret);
    assert.equal(decoded.id, 42);
    assert.equal(decoded.role, 'user');

    const tokenLong = signToken(user, '30d');
    const decodedLong = jwt.verify(tokenLong, env.jwtSecret);
    assert.ok(decodedLong.exp > decoded.exp, '30d token should expire later than default 7d token');
  });

  it('requireAdmin allows all ADMIN_ROLES and blocks user/guest', () => {
    for (const role of ADMIN_ROLES) {
      let nextCalled = false;
      const res = createMockRes();
      requireAdmin({ user: { role } }, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, true, `Role ${role} should be allowed by requireAdmin`);
    }

    const resUser = createMockRes();
    requireAdmin({ user: { role: 'user' } }, resUser, () => assert.fail('user should be blocked'));
    assert.equal(resUser.statusCode, 403);

    const resGuest = createMockRes();
    requireAdmin({}, resGuest, () => assert.fail('guest should be blocked'));
    assert.equal(resGuest.statusCode, 403);
  });

  it('requireAdminRole enforces fine-grained permissions across all roles', () => {
    const contentGuard = requireAdminRole('content_manager');
    for (const role of [...SUPER_ROLES, 'content_manager']) {
      let called = false;
      contentGuard({ user: { role } }, createMockRes(), () => { called = true; });
      assert.equal(called, true, `${role} should pass content_manager guard`);
    }
    for (const role of ['social_media_manager', 'analytics_viewer', 'user']) {
      const res = createMockRes();
      contentGuard({ user: { role } }, res, () => assert.fail(`${role} must be blocked`));
      assert.equal(res.statusCode, 403);
    }

    const superOnly = requireAdminRole();
    for (const role of ['content_manager', 'social_media_manager', 'analytics_viewer', 'user']) {
      const res = createMockRes();
      superOnly({ user: { role } }, res, () => assert.fail(`${role} must be blocked from superOnly`));
      assert.equal(res.statusCode, 403);
    }
    let superPassed = false;
    superOnly({ user: { role: 'super_admin' } }, createMockRes(), () => { superPassed = true; });
    assert.equal(superPassed, true);
  });
});

describe('Phase 1 — Unit Tests: CSRF Protection', () => {
  it('issueCsrfToken sets cookie and returns csrfToken', () => {
    const res = createMockRes();
    issueCsrfToken({}, res);
    assert.equal(res.statusCode, 200);
    assert.ok(res.body.csrfToken && res.body.csrfToken.length >= 32);
    assert.equal(res.cookies['XSRF-TOKEN'].value, res.body.csrfToken);
  });

  it('csrfProtection allows safe methods and Bearer-only clients without cookie', () => {
    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      let called = false;
      csrfProtection({ method, cookies: {}, headers: {} }, createMockRes(), () => { called = true; });
      assert.equal(called, true);
    }
    let calledNoCookie = false;
    csrfProtection({ method: 'POST', cookies: {}, headers: {} }, createMockRes(), () => { calledNoCookie = true; });
    assert.equal(calledNoCookie, true);
  });

  it('csrfProtection rejects missing/mismatched token and accepts matching token', () => {
    const resMissing = createMockRes();
    csrfProtection({ method: 'POST', cookies: { 'XSRF-TOKEN': 'abc' }, headers: {} }, resMissing, () => assert.fail());
    assert.equal(resMissing.statusCode, 403);

    const resMismatch = createMockRes();
    csrfProtection({ method: 'POST', cookies: { 'XSRF-TOKEN': 'abc' }, headers: { 'x-csrf-token': 'xyz' } }, resMismatch, () => assert.fail());
    assert.equal(resMismatch.statusCode, 403);

    let ok = false;
    csrfProtection({ method: 'POST', cookies: { 'XSRF-TOKEN': 'abc' }, headers: { 'x-csrf-token': 'abc' } }, createMockRes(), () => { ok = true; });
    assert.equal(ok, true);
  });
});

describe('Phase 1 — Unit Tests: Error Handler & DB Error Mapping', () => {
  it('notFoundHandler returns 404 with method and URL', () => {
    const res = createMockRes();
    notFoundHandler({ method: 'GET', originalUrl: '/api/missing' }, res);
    assert.equal(res.statusCode, 404);
    assert.match(res.body.error, /GET \/api\/missing/);
  });

  it('isDbConnectionError detects ECONNREFUSED and AggregateError', () => {
    assert.equal(isDbConnectionError({ code: 'ECONNREFUSED' }), true);
    const agg = new AggregateError([{ code: 'ECONNREFUSED' }], '');
    assert.equal(isDbConnectionError(agg), true);
    assert.equal(isDbConnectionError(new Error('other')), false);
  });

  it('errorHandler maps DB/Multer/AggregateError codes properly and never returns empty message', () => {
    const cases = [
      { err: new AggregateError([{ code: 'ECONNREFUSED' }], ''), status: 503 },
      { err: Object.assign(new Error('dup'), { code: '23505' }), status: 409 },
      { err: Object.assign(new Error('fk'), { code: '23503' }), status: 400 },
      { err: Object.assign(new Error('chk'), { code: '23514' }), status: 400 },
      { err: Object.assign(new Error('syntax'), { code: '22P02' }), status: 400 },
      { err: Object.assign(new Error('File too large'), { name: 'MulterError' }), status: 400 },
      { err: new Error(''), status: 500 }
    ];
    for (const c of cases) {
      const res = createMockRes();
      errorHandler(c.err, {}, res, () => {});
      assert.equal(res.statusCode, c.status, `Expected ${c.status} for ${c.err.code || c.err.name}`);
      assert.ok(typeof res.body.error === 'string' && res.body.error.length > 0, 'Error message must never be empty');
    }
  });
});

describe('Phase 1 — Unit Tests: Password Hashing', () => {
  it('bcrypt hashes and verifies demo passwords correctly', () => {
    const adminHash = '$2a$10$7S7E03BTJjUIcq9FBgSoDuxVW2RPGcDQ90DXDSBfNUsyifHLyKQDm';
    const userHash = '$2a$10$p.FCztImsVVzKZzHKnFijOzuse/Zb/zVp..2FNBP7rNRvpw2RwNJe';
    assert.equal(bcrypt.compareSync('Admin123!', adminHash), true);
    assert.equal(bcrypt.compareSync('WrongPass!', adminHash), false);
    assert.equal(bcrypt.compareSync('Faith123!', userHash), true);
    assert.equal(bcrypt.compareSync('Admin123!', userHash), false);
  });
});
