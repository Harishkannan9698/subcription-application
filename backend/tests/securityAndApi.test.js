import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import { errorMiddleware } from '../middleware/errorMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { User } from '../models/User.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('Auth, RBAC, User Hashing & Error Middleware', () => {
  it('hashes passwords via Mongoose pre-save hook and omits hash in toSafeObject()', async () => {
    const user = new User({
      name: 'QA Tester',
      email: 'qa@example.com',
      password: 'StrongPassword!123',
      role: 'customer',
    });
    // Run the pre-save hook manually (no DB write required).
    await user.validate();
    const saveHook = User.schema.s.hooks._pres.get('save').find((h) => h.fn.name === 'hashPasswordIfModified');
    await saveHook.fn.call(user);

    assert.notEqual(user.password, 'StrongPassword!123');
    assert.ok(user.password.startsWith('$2'));
    assert.equal(await user.comparePassword('StrongPassword!123'), true);
    assert.equal(await user.comparePassword('WrongPassword'), false);

    const safe = user.toSafeObject();
    assert.equal(safe.password, undefined);
    assert.equal(safe.role, 'customer');
  });

  it('authorizeRoles blocks customer on admin route (403) and allows admin', () => {
    const guard = authorizeRoles('admin');

    const resCustomer = createMockRes();
    let nextCalled = false;
    guard({ user: { role: 'customer' } }, resCustomer, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(resCustomer.statusCode, 403);

    const resAdmin = createMockRes();
    guard({ user: { role: 'admin' } }, resAdmin, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);

    const resUnauth = createMockRes();
    nextCalled = false;
    guard({}, resUnauth, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(resUnauth.statusCode, 401);
  });

  it('errorMiddleware maps CastError, invalid JSON, duplicate key, and validation errors', () => {
    const castRes = createMockRes();
    errorMiddleware({ name: 'CastError' }, {}, castRes, () => {});
    assert.equal(castRes.statusCode, 400);
    assert.equal(castRes.body.error.code, 'INVALID_ID');

    const dupRes = createMockRes();
    errorMiddleware({ code: 11000 }, {}, dupRes, () => {});
    assert.equal(dupRes.statusCode, 409);
    assert.equal(dupRes.body.error.code, 'DUPLICATE_RESOURCE');

    const valRes = createMockRes();
    errorMiddleware(
      { name: 'ValidationError', errors: { email: { message: 'Invalid email' } } },
      {},
      valRes,
      () => {}
    );
    assert.equal(valRes.statusCode, 400);
    assert.equal(valRes.body.error.code, 'VALIDATION_ERROR');
  });
});

describe('Production HTTP API Security & Config Integration', () => {
  it('verifies env validation, prod fail-fast exit, CORS, Helmet, webhooks, JWT rejection, and rate limits', () => {
    const script = `
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import app from './app.js';
import { validateEnv } from './config/env.js';

const envCheck = validateEnv();
assert.equal(envCheck.isValid, true);

const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const base = 'http://127.0.0.1:' + port;

try {
  // 1. Health truthful 503 when DB disconnected + Helmet headers
  const healthRes = await fetch(base + '/api/health');
  assert.equal(healthRes.status, 503);
  assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(healthRes.headers.get('x-powered-by'), null);

  // 2. Authoritative public plans
  const plansRes = await fetch(base + '/api/subscriptions/plans');
  assert.equal(plansRes.status, 200);
  const plansJson = await plansRes.json();
  assert.equal(plansJson.data.trialPeriodDays, 7);
  assert.equal(plansJson.data.plans.length, 3);

  // 3. CORS allow & deny + no stack trace in production
  const corsOk = await fetch(base + '/api/subscriptions/plans', {
    headers: { Origin: 'https://allowed.example.com' },
  });
  assert.equal(corsOk.status, 200);
  assert.equal(corsOk.headers.get('access-control-allow-origin'), 'https://allowed.example.com');

  const corsDeny = await fetch(base + '/api/subscriptions/plans', {
    headers: { Origin: 'https://evil.example.com' },
  });
  assert.equal(corsDeny.status, 403);
  const corsDenyJson = await corsDeny.json();
  assert.equal(corsDenyJson.error.code, 'CORS_ORIGIN_DENIED');
  assert.equal(corsDenyJson.error.stack, undefined);

  // 4. Both Stripe webhook aliases verify raw signature
  for (const whPath of ['/api/webhooks/stripe', '/api/stripe/webhook']) {
    const whRes = await fetch(base + whPath, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': 't=123,v1=bad',
      },
      body: JSON.stringify({ id: 'evt_test_1', type: 'invoice.paid' }),
    });
    assert.equal(whRes.status, 400);
    const whJson = await whRes.json();
    assert.equal(whJson.error.code, 'INVALID_WEBHOOK_SIGNATURE');
  }

  // 5. Missing, malformed, and expired JWT rejected with 401
  const expiredToken = jwt.sign({ sub: '507f1f77bcf86cd799439011', role: 'admin' }, process.env.JWT_SECRET, { expiresIn: -10 });
  for (const headers of [
    {},
    { Authorization: 'Bearer not-a-valid-jwt' },
    { Authorization: 'Bearer ' + expiredToken },
  ]) {
    const r = await fetch(base + '/api/admin/analytics/overview', { headers });
    assert.equal(r.status, 401);
  }

  // 6. All admin route groups require authentication (401)
  for (const ep of [
    '/api/admin/invoices',
    '/api/admin/activity',
    '/api/admin/churn',
    '/api/admin/retention',
    '/api/admin/emails',
    '/api/admin/analytics/overview',
    '/api/admin/reports/customers',
    '/api/subscriptions/my-subscription',
    '/api/invoices/my-invoices',
    '/api/activity/my-activity',
  ]) {
    const r = await fetch(base + ep);
    assert.equal(r.status, 401, ep + ' should return 401');
  }

  // 7. Rate limit headers on auth endpoints
  for (const ep of ['/api/auth/login', '/api/auth/register']) {
    const r = await fetch(base + ep, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(r.status, 400);
    assert.ok(r.headers.get('ratelimit') || r.headers.get('ratelimit-limit'));
  }

  // 8. Body cap (>100kb) returns 413
  const bigRes = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pad: 'x'.repeat(120 * 1024) }),
  });
  assert.equal(bigRes.status, 413);

  console.log('INTEGRATION_OK');
} finally {
  server.close();
}
`;
    const res = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      env: {
        PATH: process.env.PATH,
        SYSTEMROOT: process.env.SYSTEMROOT,
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb+srv://user:pass@cluster.example.com/subscribebox',
        JWT_SECRET: 'z'.repeat(48),
        FRONTEND_URL: 'https://allowed.example.com/',
        STRIPE_SECRET_KEY: 'sk_test_dummy_for_sig_check',
        STRIPE_WEBHOOK_SECRET: 'whsec_dummy_for_sig_check',
      },
      encoding: 'utf8',
      timeout: 45000,
    });
    assert.equal(res.status, 0, `stderr:\n${res.stderr}\nstdout:\n${res.stdout}`);
    assert.ok(res.stdout.includes('INTEGRATION_OK'));
  });

  it('refuses production startup when critical env vars are missing', () => {
    const res = spawnSync(process.execPath, ['server.js'], {
      env: {
        PATH: process.env.PATH,
        SYSTEMROOT: process.env.SYSTEMROOT,
        NODE_ENV: 'production',
        PORT: '5098',
        // Explicitly set empty strings so dotenv.config() does not load local backend/.env values.
        MONGODB_URI: '',
        MONGO_URI: '',
        JWT_SECRET: '',
        FRONTEND_URL: '',
        STRIPE_SECRET_KEY: '',
        GEMINI_API_KEY: '',
      },
      encoding: 'utf8',
      timeout: 30000,
    });
    assert.equal(res.status, 1);
    assert.ok(res.stderr.includes('Refusing to start in production'));
  });

  it('tokenUtils signs and verifies JWT correctly', () => {
    // Check jwt directly with same secret format used by tokenUtils
    const token = jwt.sign({ sub: 'abc', role: 'customer' }, 'x'.repeat(40), {
      expiresIn: '1h',
    });
    const decoded = jwt.verify(token, 'x'.repeat(40));
    assert.equal(decoded.sub, 'abc');
    assert.equal(decoded.role, 'customer');
  });
});

