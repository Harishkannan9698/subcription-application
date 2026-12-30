import cron from 'node-cron';
import { env } from '../config/env.js';
import { calculateAllCustomerChurnRisks } from '../services/churnScoringService.js';
import { logger } from '../utils/logger.js';

let scheduledTask = null;
let isRunning = false;
let lastRunSummary = null;

/**
 * Executes a single churn scoring run with overlap protection.
 * Used by both the nightly node-cron schedule and manual admin API triggers.
 */
export async function executeChurnAssessmentRun(trigger = 'manual') {
  if (isRunning) {
    return {
      started: false,
      alreadyRunning: true,
      message: 'A churn risk assessment run is already in progress.',
    };
  }

  isRunning = true;
  const startedAt = new Date();
  logger.info('churn_job', 'Starting churn risk assessment', { trigger });

  try {
    const summary = await calculateAllCustomerChurnRisks();
    lastRunSummary = {
      trigger,
      startedAt,
      ...summary,
    };

    logger.info('churn_job', 'Completed churn risk assessment', {
      trigger,
      eligible: summary.totalEligible,
      succeeded: summary.succeeded,
      skipped: summary.skipped,
      failed: summary.failed,
      durationMs: summary.durationMs,
    });

    return {
      started: true,
      alreadyRunning: false,
      summary: lastRunSummary,
    };
  } catch (error) {
    logger.error('churn_job', 'Churn assessment run failed', {
      trigger,
      error: error.message,
    });
    throw error;
  } finally {
    isRunning = false;
  }
}

export function getChurnJobStatus() {
  return {
    schedule: env.churnCronSchedule,
    timezone: env.churnCronTimezone,
    isScheduled: Boolean(scheduledTask),
    isRunning,
    lastRunSummary,
  };
}

/**
 * Starts the nightly node-cron job using configured schedule & explicit timezone.
 * Note: On sleeping/serverless hosts, cron jobs require an always-running process
 * or an external scheduler calling POST /api/admin/churn/run-assessment.
 */
export function startChurnScoringJob() {
  if (scheduledTask) {
    return scheduledTask;
  }

  if (!cron.validate(env.churnCronSchedule)) {
    console.error(
      `[CHURN JOB] Invalid CHURN_CRON_SCHEDULE "${env.churnCronSchedule}". Scheduled job not started.`
    );
    return null;
  }

  scheduledTask = cron.schedule(
    env.churnCronSchedule,
    () => {
      executeChurnAssessmentRun('scheduled_cron').catch((error) => {
        console.error(`[CHURN JOB] Scheduled run error: ${error.message}`);
      });
    },
    {
      timezone: env.churnCronTimezone,
    }
  );

  console.log(
    `[CHURN JOB] Scheduled nightly run "${env.churnCronSchedule}" (${env.churnCronTimezone}).`
  );

  return scheduledTask;
}

export function stopChurnScoringJob() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}

