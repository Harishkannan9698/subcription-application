import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';
import app from '../app.js';
import { escapeRegex, validateSearchQuery } from '../controllers/searchController.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { isNotificationOwnedByUser } from '../services/notificationService.js';

describe('Step 16 — Notifications, Onboarding & Global Search', () => {
  it('enforces strict notification ownership isolation', () => {
    const ownerId = new mongoose.Types.ObjectId();
    const otherId = new mongoose.Types.ObjectId();
    const doc = new Notification({
      user: ownerId,
      type: 'payment_succeeded',
      title: 'Payment succeeded',
      message: 'Invoice paid.',
      link: '/customer/billing',
    });

    assert.equal(isNotificationOwnedByUser(doc, ownerId.toString()), true);
    assert.equal(isNotificationOwnedByUser(doc, otherId.toString()), false);
    assert.equal(isNotificationOwnedByUser(doc, null), false);

    const safe = doc.toSafeObject();
    assert.equal(safe.isRead, false);
    assert.equal(safe.user, undefined);
    assert.equal(safe.idempotencyKey, undefined);
  });

  it('defaults User.onboardingCompleted to false and exposes it safely', () => {
    const user = new User({
      name: 'New Customer',
      email: 'new@example.com',
      password: 'Password!123',
      role: 'customer',
    });
    const safe = user.toSafeObject();
    assert.equal(safe.onboardingCompleted, false);
    assert.equal(safe.onboardingCompletedAt, null);
    assert.equal(safe.password, undefined);
  });

  it('validates global admin search queries and escapes regex metacharacters', () => {
    assert.ok(validateSearchQuery('').error);
    assert.ok(validateSearchQuery('a').error);
    assert.ok(validateSearchQuery('x'.repeat(81)).error);

    const ok = validateSearchQuery('test.*(abc)+[1]');
    assert.equal(ok.error, null);
    assert.equal(escapeRegex('test.*(abc)+[1]'), 'test\\.\\*\\(abc\\)\\+\\[1\\]');
    assert.equal(ok.regex.test('test.*(abc)+[1]'), true);
    assert.equal(ok.regex.test('testXYZabc1'), false);
  });

  it('requires authentication on all new Step 16 endpoints', async () => {
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;
    try {
      for (const [method, endpoint] of [
        ['GET', '/api/notifications'],
        ['PATCH', '/api/notifications/read-all'],
        ['PATCH', '/api/notifications/507f1f77bcf86cd799439011/read'],
        ['PATCH', '/api/auth/onboarding'],
        ['GET', '/api/admin/search?q=alice'],
      ]) {
        const res = await fetch(base + endpoint, { method });
        assert.equal(res.status, 401, `${method} ${endpoint} must return 401 unauthenticated`);
      }
    } finally {
      server.close();
    }
  });
});

