import app from './app.js';
import { env, validateEnv } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import {
  startChurnScoringJob,
  stopChurnScoringJob,
} from './jobs/churnScoringJob.js';

let server;

async function startServer() {
  const envCheck = validateEnv();

  if (envCheck.warnings?.length) {
    console.warn('[CONFIG] Environment warnings:');
    envCheck.warnings.forEach((warning) => console.warn(`  - ${warning}`));
  }

  if (!envCheck.isValid) {
    console.error('[CONFIG] Environment configuration errors:');
    envCheck.errors.forEach((issue) => console.error(`  - ${issue}`));

    // In production, refuse to start without critical configuration (DB, JWT, FRONTEND_URL).
    if (env.isProduction) {
      console.error('[SERVER] Refusing to start in production with invalid configuration.');
      process.exit(1);
    }
  }

  // Attempt database connection before starting so startup logs reflect true state.
  const dbResult = await connectDatabase();

  if (env.isProduction && !dbResult.connected) {
    console.error('[SERVER] Production startup aborted: MongoDB connection failed.');
    process.exit(1);
  }

  server = app.listen(env.port, () => {
    console.log(
      `[SERVER] SubscribeBox API listening on port ${env.port} (${env.nodeEnv})`
    );
    console.log(
      `[SERVER] Allowed frontend origin(s): ${env.frontendOrigins.join(', ') || 'none'}`
    );

    if (!dbResult.connected) {
      console.warn(
        '[SERVER] Running in degraded mode: /api/health will return 503 until MongoDB connects.'
      );
    } else if (env.enableChurnCron) {
      startChurnScoringJob();
    } else {
      console.log('[CHURN JOB] Disabled via ENABLE_CHURN_CRON=false.');
    }
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`[SERVER] Startup failed: port ${env.port} is already in use.`);
    } else {
      console.error(`[SERVER] Startup error: ${error.message}`);
    }
    process.exit(1);
  });
}

async function shutdown(signal) {
  console.log(`\n[SERVER] Received ${signal}. Shutting down gracefully...`);

  const closeServer = () =>
    new Promise((resolve) => {
      if (!server) {
        resolve();
        return;
      }
      server.close(() => resolve());
    });

  try {
    stopChurnScoringJob();
    await closeServer();
    await disconnectDatabase();
    console.log('[SERVER] Shutdown complete.');
    process.exit(0);
  } catch (error) {
    console.error(`[SERVER] Error during shutdown: ${error.message}`);
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer().catch((error) => {
  console.error(`[SERVER] Fatal startup failure: ${error.message}`);
  process.exit(1);
});
