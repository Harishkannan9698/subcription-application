import {
  getEmailTransporter,
  getFromHeader,
  sanitizeEmailError,
} from '../config/email.js';
import { env } from '../config/env.js';
import { EmailLog } from '../models/EmailLog.js';
import { buildPaymentFailedEmail } from '../templates/emails/paymentFailedTemplate.js';
import { buildPaymentSuccessEmail } from '../templates/emails/paymentSuccessTemplate.js';
import { buildRetentionEmail } from '../templates/emails/retentionTemplate.js';
import { buildSubscriptionCanceledEmail } from '../templates/emails/subscriptionCanceledTemplate.js';
import { buildSubscriptionCreatedEmail } from '../templates/emails/subscriptionCreatedTemplate.js';
import { buildSubscriptionRenewedEmail } from '../templates/emails/subscriptionRenewedTemplate.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatShortDate(dateValue) {
  if (!dateValue) return null;
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

/**
 * Core email delivery function.
 * Note: deliveryStatus = "sent" means ACCEPTED by the configured SMTP server,
 * NOT guaranteed delivery to the recipient's inbox.
 */
export async function sendEmail({
  userId = null,
  to,
  subject,
  html,
  text,
  emailType,
  relatedRecommendation = null,
  relatedInvoice = null,
  relatedSubscription = null,
  idempotencyKey = undefined,
  transporterOverride = null,
}) {
  const recipient = String(to || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(recipient)) {
    return {
      success: false,
      code: 'INVALID_RECIPIENT',
      error: 'Invalid recipient email address.',
    };
  }

  const safeSubject = String(subject || '').trim().slice(0, 200);
  if (!safeSubject || (!html && !text)) {
    return {
      success: false,
      code: 'INVALID_CONTENT',
      error: 'Email subject and content are required.',
    };
  }

  let logDoc;
  try {
    logDoc = await EmailLog.create({
      user: userId,
      recipientEmail: recipient,
      subject: safeSubject,
      emailType,
      relatedRecommendation,
      relatedInvoice,
      relatedSubscription,
      deliveryStatus: 'queued',
      textBody: String(text || '').slice(0, 4000),
      htmlBody: String(html || '').slice(0, 20000),
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });
  } catch (error) {
    if (error.code === 11000) {
      return {
        success: false,
        duplicate: true,
        code: 'DUPLICATE_EMAIL',
        error: 'An email for this event has already been queued or sent.',
      };
    }
    throw error;
  }

  logDoc.deliveryStatus = 'sending';
  await logDoc.save();

  try {
    const transporter = transporterOverride || getEmailTransporter();
    const info = await transporter.sendMail({
      from: getFromHeader(),
      to: recipient,
      subject: safeSubject,
      text,
      html,
    });

    logDoc.deliveryStatus = 'sent';
    logDoc.messageId = info?.messageId || null;
    logDoc.sentAt = new Date();
    logDoc.errorMessage = null;
    await logDoc.save();

    return {
      success: true,
      duplicate: false,
      status: 'sent',
      messageId: logDoc.messageId,
      emailLog: logDoc,
    };
  } catch (error) {
    const safeError = sanitizeEmailError(error.message || 'SMTP delivery failed.');
    logDoc.deliveryStatus = 'failed';
    logDoc.errorMessage = safeError;
    await logDoc.save();

    return {
      success: false,
      duplicate: false,
      status: 'failed',
      code: error.code || 'SMTP_SEND_FAILED',
      error: safeError,
      emailLog: logDoc,
    };
  }
}

export async function sendRetentionEmail({
  user,
  recommendation,
  transporterOverride = null,
}) {
  const frontendBase = env.frontendUrl.replace(/\/$/, '');
  const content = buildRetentionEmail({
    customerName: user.name,
    subject: recommendation.subject,
    message: recommendation.generatedMessage,
    supportEmail: env.emailFromAddress || 'support@subscribebox.example',
    ctaUrl: `${frontendBase}/customer/subscription`,
  });

  return sendEmail({
    userId: user._id || user.id,
    to: user.email,
    subject: content.subject,
    html: content.html,
    text: content.text,
    emailType: 'retention',
    relatedRecommendation: recommendation._id || recommendation.id,
    idempotencyKey: `retention-${(recommendation._id || recommendation.id).toString()}`,
    transporterOverride,
  });
}

export async function sendPaymentFailedEmail({
  user,
  invoice,
  eventId,
  transporterOverride = null,
}) {
  const frontendBase = env.frontendUrl.replace(/\/$/, '');
  const content = buildPaymentFailedEmail({
    customerName: user.name,
    invoiceNumber: invoice.invoiceNumber || invoice.stripeInvoiceId,
    amountDue: invoice.amountDue,
    currency: invoice.currency,
    hostedInvoiceUrl: invoice.hostedInvoiceUrl,
    billingUrl: `${frontendBase}/customer/billing`,
  });

  return sendEmail({
    userId: user._id || user.id,
    to: user.email,
    subject: content.subject,
    html: content.html,
    text: content.text,
    emailType: 'payment_failed',
    relatedInvoice: invoice._id || invoice.id,
    idempotencyKey: eventId ? `evt-${eventId}-payment_failed` : undefined,
    transporterOverride,
  });
}

export async function sendPaymentSuccessEmail({
  user,
  invoice,
  eventId,
  transporterOverride = null,
}) {
  const frontendBase = env.frontendUrl.replace(/\/$/, '');
  const content = buildPaymentSuccessEmail({
    customerName: user.name,
    invoiceNumber: invoice.invoiceNumber || invoice.stripeInvoiceId,
    amountPaid: invoice.amountPaid,
    currency: invoice.currency,
    hostedInvoiceUrl: invoice.hostedInvoiceUrl,
    billingUrl: `${frontendBase}/customer/billing`,
  });

  return sendEmail({
    userId: user._id || user.id,
    to: user.email,
    subject: content.subject,
    html: content.html,
    text: content.text,
    emailType: 'payment_success',
    relatedInvoice: invoice._id || invoice.id,
    idempotencyKey: eventId ? `evt-${eventId}-payment_success` : undefined,
    transporterOverride,
  });
}

export async function sendSubscriptionCreatedEmail({
  user,
  subscription,
  eventId,
  transporterOverride = null,
}) {
  const frontendBase = env.frontendUrl.replace(/\/$/, '');
  const isTrialing = subscription.status === 'trialing';
  const content = buildSubscriptionCreatedEmail({
    customerName: user.name,
    planName: subscription.planId,
    billingInterval: subscription.billingInterval,
    isTrialing,
    trialEndDate: formatShortDate(subscription.trialEnd),
    dashboardUrl: `${frontendBase}/customer/subscription`,
  });

  return sendEmail({
    userId: user._id || user.id,
    to: user.email,
    subject: content.subject,
    html: content.html,
    text: content.text,
    emailType: 'subscription_created',
    relatedSubscription: subscription._id || subscription.id,
    idempotencyKey: eventId ? `evt-${eventId}-subscription_created` : undefined,
    transporterOverride,
  });
}

export async function sendSubscriptionCanceledEmail({
  user,
  subscription,
  eventId,
  transporterOverride = null,
}) {
  const frontendBase = env.frontendUrl.replace(/\/$/, '');
  const content = buildSubscriptionCanceledEmail({
    customerName: user.name,
    planName: subscription.planId,
    effectiveDate: formatShortDate(subscription.canceledAt),
    pricingUrl: `${frontendBase}/pricing`,
  });

  return sendEmail({
    userId: user._id || user.id,
    to: user.email,
    subject: content.subject,
    html: content.html,
    text: content.text,
    emailType: 'subscription_canceled',
    relatedSubscription: subscription._id || subscription.id,
    idempotencyKey: eventId ? `evt-${eventId}-subscription_canceled` : undefined,
    transporterOverride,
  });
}

export async function sendSubscriptionRenewedEmail({
  user,
  subscription,
  invoice,
  eventId,
  transporterOverride = null,
}) {
  const frontendBase = env.frontendUrl.replace(/\/$/, '');
  const content = buildSubscriptionRenewedEmail({
    customerName: user.name,
    planName: subscription?.planId || 'SubscribeBox',
    amountPaid: invoice.amountPaid,
    currency: invoice.currency,
    invoiceNumber: invoice.invoiceNumber || invoice.stripeInvoiceId,
    billingUrl: `${frontendBase}/customer/billing`,
  });

  return sendEmail({
    userId: user._id || user.id,
    to: user.email,
    subject: content.subject,
    html: content.html,
    text: content.text,
    emailType: 'subscription_renewed',
    relatedInvoice: invoice._id || invoice.id,
    relatedSubscription: subscription?._id || subscription?.id || null,
    idempotencyKey: eventId ? `evt-${eventId}-subscription_renewed` : undefined,
    transporterOverride,
  });
}

