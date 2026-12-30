import express from 'express';
import { env } from '../config/env.js';
import { getDatabaseStatus } from '../config/db.js';

const router = express.Router();

/**
 * GET /api/health/live
 * Liveness probe: indicates whether the Node.js process is up and responsive.
 */
router.get('/live', (_req, res) => {
  res.status(200).json({
    success: true,
    status: 'alive',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /api/health/ready
 * Readiness probe: returns 200 only when MongoDB is connected and ready to serve traffic.
 */
router.get('/ready', (_req, res) => {
  const databaseStatus = getDatabaseStatus();
  const ready = databaseStatus === 'connected';
  res.status(ready ? 200 : 503).json({
    success: ready,
    status: ready ? 'ready' : 'not_ready',
    database: databaseStatus,
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /api/health
 * Combined safe health status (no secrets or internal host details exposed).
 */
router.get('/', (_req, res) => {
  const databaseStatus = getDatabaseStatus();
  const isDatabaseConnected = databaseStatus === 'connected';
  const statusCode = isDatabaseConnected ? 200 : 503;

  res.status(statusCode).json({
    success: isDatabaseConnected,
    message: isDatabaseConnected
      ? 'SubscribeBox API is running'
      : 'SubscribeBox API is running in degraded mode (database unavailable)',
    data: {
      application: 'SubscribeBox',
      environment: env.nodeEnv,
      server: 'online',
      database: databaseStatus,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

export default router;
