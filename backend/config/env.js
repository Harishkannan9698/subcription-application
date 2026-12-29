import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Resolve backend/.env explicitly so loading works regardless of where the command is run.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const parsedPort = Number(process.env.PORT || 5000);
const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

// Support comma-separated approved origins for CORS (e.g., Vercel primary + custom domain).
const rawFrontendUrl =
  process.env.FRONTEND_URL?.trim() || (isProduction ? '' : 'http://localhost:5173');
const frontendOrigins = rawFrontendUrl
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);
const frontendUrl = frontendOrigins[0] || '';

// Support both MONGODB_URI (Render/Atlas convention) and MONGO_URI (Step 1 convention).
const mongoUri =
  process.env.MONGODB_URI?.trim() || process.env.MONGO_URI?.trim() || '';

const jwtSecret = process.env.JWT_SECRET?.trim() || '';
const jwtExpiresIn = process.env.JWT_EXPIRES_IN?.trim() || '1d';
const adminName = process.env.ADMIN_NAME?.trim() || '';
const adminEmail = process.env.ADMIN_EMAIL?.trim() || '';
const adminPassword = process.env.ADMIN_PASSWORD || '';

const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
const stripePrices = {
  starter: {
    month: process.env.STRIPE_STARTER_MONTHLY_PRICE_ID?.trim() || '',
    year: process.env.STRIPE_STARTER_YEARLY_PRICE_ID?.trim() || '',
  },
  professional: {
    month: process.env.STRIPE_PRO_MONTHLY_PRICE_ID?.trim() || '',
    year: process.env.STRIPE_PRO_YEARLY_PRICE_ID?.trim() || '',
  },
  enterprise: {
    month: process.env.STRIPE_ENTERPRISE_MONTHLY_PRICE_ID?.trim() || '',
    year: process.env.STRIPE_ENTERPRISE_YEARLY_PRICE_ID?.trim() || '',
  },
};

const churnCronSchedule = process.env.CHURN_CRON_SCHEDULE?.trim() || '0 2 * * *';
const churnCronTimezone = process.env.CHURN_CRON_TIMEZONE?.trim() || 'UTC';
const enableChurnCron =
  String(process.env.ENABLE_CHURN_CRON ?? 'true').toLowerCase() !== 'false';

const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || '';
const geminiModel = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

const smtpHost = process.env.SMTP_HOST?.trim() || '';
const smtpPort = Number(process.env.SMTP_PORT || 587);
const smtpSecure = String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true';
const smtpUser = process.env.SMTP_USER?.trim() || '';
const smtpPassword = process.env.SMTP_PASSWORD || '';
const emailFromName = process.env.EMAIL_FROM_NAME?.trim() || 'SubscribeBox';
const emailFromAddress = process.env.EMAIL_FROM_ADDRESS?.trim() || '';

export const env = {
  port: Number.isNaN(parsedPort) ? 5000 : parsedPort,
  nodeEnv,
  isProduction,
  frontendUrl,
  frontendOrigins,
  mongoUri,
  jwtSecret,
  jwtExpiresIn,
  adminName,
  adminEmail,
  adminPassword,
  stripeSecretKey,
  stripeWebhookSecret,
  stripePrices,
  churnCronSchedule,
  churnCronTimezone,
  enableChurnCron,
  geminiApiKey,
  geminiModel,
  smtpHost,
  smtpPort: Number.isNaN(smtpPort) ? 587 : smtpPort,
  smtpSecure,
  smtpUser,
  smtpPassword,
  emailFromName,
  emailFromAddress,
};

/**
 * Validates required environment variables and returns clear, secret-free errors.
 * In production, critical variables (MongoDB URI, JWT_SECRET, FRONTEND_URL) are mandatory.
 */
export function validateEnv() {
  const missingCritical = [];
  const warnings = [];
  const errors = [];

  if (!env.mongoUri || env.mongoUri === 'your_mongodb_connection_string') {
    missingCritical.push('MONGODB_URI');
    errors.push(
      'MONGODB_URI (or MONGO_URI) is missing. Configure your MongoDB Atlas connection string.'
    );
  }

  if (!env.jwtSecret) {
    missingCritical.push('JWT_SECRET');
    errors.push('JWT_SECRET is missing. Provide a strong random secret (32+ chars recommended).');
  } else if (env.jwtSecret.length < 32) {
    warnings.push(
      'JWT_SECRET is shorter than 32 characters. Use a stronger secret in production.'
    );
  }

  if (env.frontendOrigins.length === 0) {
    missingCritical.push('FRONTEND_URL');
    errors.push(
      'FRONTEND_URL is missing. Set your deployed frontend origin (comma-separated for multiple).'
    );
  } else {
    for (const origin of env.frontendOrigins) {
      try {
        const parsed = new URL(origin);
        if (env.isProduction && parsed.hostname === 'localhost') {
          warnings.push(
            `FRONTEND_URL includes localhost origin "${origin}" in production mode.`
          );
        }
      } catch {
        errors.push(`FRONTEND_URL contains an invalid URL: "${origin}".`);
      }
    }
  }

  if (Number.isNaN(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
    errors.push(
      `PORT must be a valid number between 1 and 65535 (received "${process.env.PORT}").`
    );
  }

  if (!env.stripeSecretKey) {
    warnings.push(
      'STRIPE_SECRET_KEY is not set. Checkout and Stripe endpoints will return 503 until configured.'
    );
  } else if (env.stripeSecretKey.startsWith('sk_live_')) {
    errors.push(
      'STRIPE_SECRET_KEY appears to be a LIVE key. Initial production verification must use Stripe TEST MODE keys (sk_test_*).'
    );
  }

  if (!env.geminiApiKey) {
    warnings.push(
      'GEMINI_API_KEY is not set. AI retention generation will return 503 until configured.'
    );
  }

  if (!env.smtpHost || !env.smtpUser || !env.smtpPassword || !env.emailFromAddress) {
    warnings.push(
      'SMTP variables are incomplete. Email delivery will fail/return 503 until configured.'
    );
  }

  return {
    isValid: missingCritical.length === 0 && errors.length === 0,
    missing: missingCritical,
    errors,
    warnings,
  };
}
