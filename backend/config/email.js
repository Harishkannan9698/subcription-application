import nodemailer from 'nodemailer';
import { env } from './env.js';

let transporter = null;

export function validateEmailConfig() {
  const missing = [];
  if (!env.smtpHost) missing.push('SMTP_HOST');
  if (!env.smtpUser) missing.push('SMTP_USER');
  if (!env.smtpPassword) missing.push('SMTP_PASSWORD');
  if (!env.emailFromAddress) missing.push('EMAIL_FROM_ADDRESS');

  if (missing.length > 0) {
    return {
      isValid: false,
      missing,
      error: `Missing SMTP configuration: ${missing.join(', ')}. Configure these in backend/.env.`,
    };
  }

  return { isValid: true, missing: [], error: null };
}

export function isEmailConfigured() {
  return validateEmailConfig().isValid;
}

export function getFromHeader() {
  const safeName = env.emailFromName.replace(/["\r\n]/g, '');
  return `"${safeName}" <${env.emailFromAddress}>`;
}

/**
 * Lazily creates the Nodemailer SMTP transport. Never logs credentials.
 */
export function getEmailTransporter() {
  const check = validateEmailConfig();
  if (!check.isValid) {
    const error = new Error(check.error);
    error.statusCode = 503;
    error.code = 'EMAIL_NOT_CONFIGURED';
    throw error;
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPassword,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
  }

  return transporter;
}

/**
 * Safely redacts SMTP password or user secrets from error messages.
 */
export function sanitizeEmailError(message = '') {
  let result = String(message);
  if (env.smtpPassword) {
    result = result.split(env.smtpPassword).join('<redacted>');
  }
  return result.slice(0, 300);
}

/**
 * Verifies SMTP connectivity without exposing credentials.
 */
export async function verifyEmailConnection() {
  const check = validateEmailConfig();
  if (!check.isValid) {
    return { ok: false, configured: false, error: check.error };
  }

  try {
    const transport = getEmailTransporter();
    await transport.verify();
    return { ok: true, configured: true, error: null };
  } catch (error) {
    return {
      ok: false,
      configured: true,
      error: sanitizeEmailError(error.message),
    };
  }
}

