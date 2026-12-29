import express from 'express';
import { env } from '../config/env.js';
import { getDatabaseStatus } from '../config/db.js';

const router = express.Router();

/**
 * GET /api/health
 * Reports real server status and live Mongoose connection state.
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
      timestamp: new Date().toISOString(),
    },
  });
});

export default router;

