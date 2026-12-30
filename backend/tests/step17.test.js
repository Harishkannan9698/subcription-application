import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import app from '../app.js';
import { sanitizeLogMeta } from '../utils/logger.js';

describe('Step 17 — Security, Reliability & Monitoring', () => {
  it('redacts secrets, tokens, connection strings, and Stripe keys from log metadata', () => {
    const clean = sanitizeLogMeta({
      password: 'plain-password',
      apiKey: 'secret-key',
      authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.abc.def',
      uri: 'mongodb+srv://admin:supersecret@cluster.example.com/db',
      stripe: 'sk_test_1234567890',
      webhook: 'whsec_1234567890',
      nestedNote: 'Bearer secretToken123',
      statusCode: 500,
    });

    assert.equal(clean.password, '<redacted>');
    assert.equal(clean.apiKey, '<redacted>');
    assert.equal(clean.authorization, '<redacted>');
    assert.ok(!clean.uri.includes('supersecret'));
    assert.ok(!clean.stripe.includes('1234567890'));
    assert.ok(!clean.webhook.includes('1234567890'));
    assert.ok(!clean.nestedNote.includes('secretToken123'));
    assert.equal(clean.statusCode, 500);
  });

  it('exposes /api/health/live (200), /api/health/ready (503 when DB down), and X-Request-Id', async () => {
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;
    try {
      const liveRes = await fetch(`${base}/api/health/live`);
      assert.equal(liveRes.status, 200);
      assert.ok(liveRes.headers.get('x-request-id'));
      const liveJson = await liveRes.json();
      assert.equal(liveJson.status, 'alive');
      assert.equal(typeof liveJson.uptimeSeconds, 'number');

      const readyRes = await fetch(`${base}/api/health/ready`);
      assert.equal(readyRes.status, 503);
      const readyJson = await readyRes.json();
      assert.equal(readyJson.status, 'not_ready');

      const customReqId = 'req-trace-12345678';
      const healthRes = await fetch(`${base}/api/health`, {
        headers: { 'X-Request-Id': customReqId },
      });
      assert.equal(healthRes.status, 503);
      assert.equal(healthRes.headers.get('x-request-id'), customReqId);
      const healthJson = await healthRes.json();
      assert.equal(typeof healthJson.data.uptimeSeconds, 'number');

      // Malformed JSON returns 400 with requestId
      const badJsonRes = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{bad json',
      });
      assert.equal(badJsonRes.status, 400);
      const badJson = await badJsonRes.json();
      assert.equal(badJson.error.code, 'INVALID_JSON');
      assert.ok(badJson.error.requestId);
    } finally {
      server.close();
    }
  });
});

