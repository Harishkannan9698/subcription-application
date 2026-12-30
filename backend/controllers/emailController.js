import mongoose from 'mongoose';
import {
  getEmailTransporter,
  getFromHeader,
  sanitizeEmailError,
  validateEmailConfig,
} from '../config/email.js';
import {
  DELIVERY_STATUSES,
  EMAIL_TYPES,
  EmailLog,
} from '../models/EmailLog.js';
import { User } from '../models/User.js';

const MAX_PAGE_LIMIT = 50;
const MAX_EMAIL_RETRIES = 3;
const activeRetries = new Set();

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parsePagination(query) {
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);
  const page = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;
  const limit =
    Number.isNaN(rawLimit) || rawLimit < 1
      ? 10
      : Math.min(rawLimit, MAX_PAGE_LIMIT);
  return { page, limit, skip: (page - 1) * limit };
}

function parseDateRange(from, to) {
  const createdAt = {};
  if (from) {
    const start = new Date(from);
    if (Number.isNaN(start.getTime())) {
      return { error: 'Invalid "from" date filter. Use YYYY-MM-DD format.' };
    }
    createdAt.$gte = start;
  }
  if (to) {
    const end = new Date(to);
    if (Number.isNaN(end.getTime())) {
      return { error: 'Invalid "to" date filter. Use YYYY-MM-DD format.' };
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(to))) {
      end.setUTCHours(23, 59, 59, 999);
    }
    createdAt.$lte = end;
  }
  if (createdAt.$gte && createdAt.$lte && createdAt.$gte > createdAt.$lte) {
    return { error: '"from" date cannot be later than "to" date.' };
  }
  return {
    filter: Object.keys(createdAt).length > 0 ? createdAt : null,
    error: null,
  };
}

/**
 * GET /api/admin/emails/smtp-status
 * Safe non-secret SMTP configuration status check.
 */
export function getSmtpStatus(_req, res) {
  const check = validateEmailConfig();
  return res.status(200).json({
    success: true,
    message: check.isValid
      ? 'SMTP configuration is present (acceptance depends on provider verification).'
      : check.error,
    data: {
      configured: check.isValid,
      missing: check.missing,
    },
  });
}

/**
 * GET /api/admin/emails/summary
 */
export async function getEmailSummary(_req, res, next) {
  try {
    const [statusAgg, recentDocs] = await Promise.all([
      EmailLog.aggregate([
        { $group: { _id: '$deliveryStatus', count: { $sum: 1 } } },
      ]),
      EmailLog.find()
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .limit(6),
    ]);

    const counts = statusAgg.reduce((acc, row) => {
      acc[row._id] = row.count;
      return acc;
    }, {});

    const sent = counts.sent || 0;
    const failed = counts.failed || 0;
    const pending = (counts.queued || 0) + (counts.sending || 0);

    return res.status(200).json({
      success: true,
      message: 'Email summary retrieved.',
      data: {
        totalAttempts: sent + failed + pending,
        sent,
        failed,
        pending,
        smtpNote:
          'Status "sent" means accepted by the configured SMTP server — not guaranteed inbox delivery.',
        recentActivity: recentDocs.map((doc) => doc.toSafeObject()),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/emails
 */
export async function getEmailLogs(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { search, emailType, deliveryStatus, from, to } = req.query;

    const filter = {};

    if (emailType && emailType !== 'all') {
      if (!EMAIL_TYPES.includes(emailType)) {
        return res.status(400).json({
          success: false,
          message: `Invalid emailType filter. Allowed: ${EMAIL_TYPES.join(', ')}.`,
          error: { code: 'INVALID_EMAIL_TYPE', statusCode: 400 },
        });
      }
      filter.emailType = emailType;
    }

    if (deliveryStatus && deliveryStatus !== 'all') {
      if (!DELIVERY_STATUSES.includes(deliveryStatus)) {
        return res.status(400).json({
          success: false,
          message: `Invalid deliveryStatus filter. Allowed: ${DELIVERY_STATUSES.join(', ')}.`,
          error: { code: 'INVALID_DELIVERY_STATUS', statusCode: 400 },
        });
      }
      filter.deliveryStatus = deliveryStatus;
    }

    const dateResult = parseDateRange(from, to);
    if (dateResult.error) {
      return res.status(400).json({
        success: false,
        message: dateResult.error,
        error: { code: 'INVALID_DATE_FILTER', statusCode: 400 },
      });
    }
    if (dateResult.filter) {
      filter.createdAt = dateResult.filter;
    }

    if (search && String(search).trim()) {
      const safeRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
      filter.recipientEmail = safeRegex;
    }

    const [items, totalItems] = await Promise.all([
      EmailLog.find(filter)
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      EmailLog.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Email logs retrieved.',
      data: {
        emails: items.map((doc) => doc.toSafeObject()),
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.max(1, Math.ceil(totalItems / limit)),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/emails/:emailLogId
 */
export async function getEmailLogById(req, res, next) {
  try {
    const { emailLogId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(emailLogId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid email log ID.',
        error: { code: 'INVALID_EMAIL_LOG_ID', statusCode: 400 },
      });
    }

    const doc = await EmailLog.findById(emailLogId).populate('user', 'name email');
    if (!doc) {
      return res.status(404).json({
        success: false,
        message: 'Email log not found.',
        error: { code: 'EMAIL_LOG_NOT_FOUND', statusCode: 404 },
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Email log retrieved.',
      data: {
        email: {
          ...doc.toSafeObject(),
          textBody: doc.textBody || '',
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/admin/emails/:emailLogId/retry
 * Retries ONLY eligible failed emails, preserving original recipient and content.
 */
export async function retryFailedEmail(req, res, next) {
  const { emailLogId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(emailLogId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid email log ID.',
      error: { code: 'INVALID_EMAIL_LOG_ID', statusCode: 400 },
    });
  }

  if (activeRetries.has(emailLogId)) {
    return res.status(409).json({
      success: false,
      message: 'A retry for this email is already in progress.',
      error: { code: 'RETRY_IN_PROGRESS', statusCode: 409 },
    });
  }

  activeRetries.add(emailLogId);
  try {
    const doc = await EmailLog.findById(emailLogId);
    if (!doc) {
      return res.status(404).json({
        success: false,
        message: 'Email log not found.',
        error: { code: 'EMAIL_LOG_NOT_FOUND', statusCode: 404 },
      });
    }

    if (doc.deliveryStatus !== 'failed') {
      return res.status(400).json({
        success: false,
        message:
          'Only failed emails are eligible for manual retry. Sent or in-flight messages cannot be retried.',
        error: { code: 'RETRY_NOT_ELIGIBLE', statusCode: 400 },
      });
    }

    if ((doc.retryCount || 0) >= MAX_EMAIL_RETRIES) {
      return res.status(429).json({
        success: false,
        message: `Maximum retry limit (${MAX_EMAIL_RETRIES}) reached for this email. Verify recipient address or SMTP configuration before creating a new message.`,
        error: { code: 'MAX_RETRIES_REACHED', statusCode: 429 },
      });
    }

    if (!doc.textBody && !doc.htmlBody) {
      return res.status(400).json({
        success: false,
        message: 'Original message body is missing and cannot be retried safely.',
        error: { code: 'RETRY_CONTENT_MISSING', statusCode: 400 },
      });
    }

    doc.deliveryStatus = 'sending';
    doc.retryCount = (doc.retryCount || 0) + 1;
    await doc.save();

    try {
      const transporter = getEmailTransporter();
      const info = await transporter.sendMail({
        from: getFromHeader(),
        to: doc.recipientEmail,
        subject: doc.subject,
        text: doc.textBody || undefined,
        html: doc.htmlBody || undefined,
      });

      doc.deliveryStatus = 'sent';
      doc.messageId = info?.messageId || null;
      doc.sentAt = new Date();
      doc.errorMessage = null;
      await doc.save();

      return res.status(200).json({
        success: true,
        message: 'Email retry accepted by SMTP server.',
        data: { email: doc.toSafeObject() },
      });
    } catch (smtpError) {
      doc.deliveryStatus = 'failed';
      doc.errorMessage = sanitizeEmailError(smtpError.message);
      await doc.save();

      return res.status(smtpError.statusCode || 502).json({
        success: false,
        message: `Email retry failed: ${doc.errorMessage}`,
        error: {
          code: smtpError.code || 'SMTP_RETRY_FAILED',
          statusCode: smtpError.statusCode || 502,
        },
        data: { email: doc.toSafeObject() },
      });
    }
  } catch (error) {
    return next(error);
  } finally {
    activeRetries.delete(emailLogId);
  }
}

/**
 * GET /api/auth/notification-preferences
 */
export async function getNotificationPreferences(req, res, next) {
  try {
    const user = await User.findById(req.user.id).select('notificationPreferences');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
        error: { code: 'USER_NOT_FOUND', statusCode: 404 },
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Notification preferences retrieved.',
      data: {
        preferences: {
          paymentEmailsEnabled:
            user.notificationPreferences?.paymentEmailsEnabled ?? true,
          subscriptionEmailsEnabled:
            user.notificationPreferences?.subscriptionEmailsEnabled ?? true,
          productUpdatesEnabled:
            user.notificationPreferences?.productUpdatesEnabled ?? false,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/auth/notification-preferences
 * Essential billing/payment emails remain enforced for operational integrity.
 * Customers control optional product update emails.
 */
export async function updateNotificationPreferences(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
        error: { code: 'USER_NOT_FOUND', statusCode: 404 },
      });
    }

    const { productUpdatesEnabled } = req.body;
    if (typeof productUpdatesEnabled !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'productUpdatesEnabled must be a boolean value.',
        error: { code: 'INVALID_PREFERENCE', statusCode: 400 },
      });
    }

    user.notificationPreferences = {
      paymentEmailsEnabled: true,
      subscriptionEmailsEnabled: true,
      productUpdatesEnabled,
    };
    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      success: true,
      message: 'Notification preferences saved.',
      data: {
        preferences: user.notificationPreferences,
      },
    });
  } catch (error) {
    return next(error);
  }
}

