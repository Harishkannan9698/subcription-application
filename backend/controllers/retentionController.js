import mongoose from 'mongoose';
import { ChurnRisk } from '../models/ChurnRisk.js';
import {
  RECOMMENDATION_STATUSES,
  RECOMMENDATION_TYPES,
  RetentionRecommendation,
} from '../models/RetentionRecommendation.js';
import { User } from '../models/User.js';
import { buildCustomerRetentionContext } from '../services/customerContextService.js';
import { sendRetentionEmail } from '../services/emailService.js';
import { generateRetentionRecommendation } from '../services/geminiRetentionService.js';
import { createNotification } from '../services/notificationService.js';
import { RISK_LEVELS } from '../utils/churnConstants.js';

const MAX_PAGE_LIMIT = 50;
// Prevents accidental concurrent duplicate Gemini requests for the same customer.
const inFlightUsers = new Set();
const inFlightEmailSends = new Set();
const lastManualSendByAdmin = new Map();
const MANUAL_SEND_COOLDOWN_MS = 2000;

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

/**
 * POST /api/admin/retention/generate/:userId
 * Generates a Gemini AI recommendation from the customer's real churn assessment
 * and stores it as "pending" for admin review. Never sends emails automatically.
 */
export async function generateForCustomer(req, res, next) {
  const { userId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid customer user ID.',
      error: { code: 'INVALID_USER_ID', statusCode: 400 },
    });
  }

  if (inFlightUsers.has(userId)) {
    return res.status(409).json({
      success: false,
      message: 'A retention recommendation is already being generated for this customer.',
      error: { code: 'GENERATION_IN_PROGRESS', statusCode: 409 },
    });
  }

  inFlightUsers.add(userId);
  try {
    const { user, churnRisk, customerContext } =
      await buildCustomerRetentionContext(userId);

    const { recommendation, modelUsed } =
      await generateRetentionRecommendation(customerContext);

    const saved = await RetentionRecommendation.create({
      user: user._id,
      churnRisk: churnRisk._id,
      riskScore: churnRisk.riskScore,
      riskLevel: churnRisk.riskLevel,
      customerContext,
      ...recommendation,
      status: 'pending',
      modelUsed,
      generatedAt: new Date(),
    });

    await saved.populate('user', 'name email');

    return res.status(201).json({
      success: true,
      message:
        'AI retention recommendation generated and saved as pending review. No email was sent.',
      data: {
        recommendation: saved.toSafeObject(),
      },
    });
  } catch (error) {
    return next(error);
  } finally {
    inFlightUsers.delete(userId);
  }
}

/**
 * GET /api/admin/retention/summary
 * Real MongoDB aggregation analytics — never invents retention success rates.
 */
export async function getRetentionSummary(_req, res, next) {
  try {
    const [statusAgg, riskAgg, typeAgg, highRiskCount] = await Promise.all([
      RetentionRecommendation.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      RetentionRecommendation.aggregate([
        { $group: { _id: '$riskLevel', count: { $sum: 1 } } },
        { $project: { _id: 0, riskLevel: '$_id', count: 1 } },
      ]),
      RetentionRecommendation.aggregate([
        { $group: { _id: '$recommendationType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $project: { _id: 0, type: '$_id', count: 1 } },
      ]),
      ChurnRisk.countDocuments({ isLatest: true, riskLevel: RISK_LEVELS.HIGH }),
    ]);

    const statusCounts = statusAgg.reduce((acc, row) => {
      acc[row._id] = row.count;
      return acc;
    }, {});

    const totalRecommendations = Object.values(statusCounts).reduce(
      (sum, n) => sum + n,
      0
    );

    return res.status(200).json({
      success: true,
      message: 'Retention summary retrieved.',
      data: {
        totalRecommendations,
        pending: statusCounts.pending || 0,
        approved: statusCounts.approved || 0,
        rejected: statusCounts.rejected || 0,
        edited: statusCounts.edited || 0,
        highRiskCustomers: highRiskCount,
        byRiskLevel: riskAgg,
        byType: typeAgg,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/retention
 * Paginated, filterable, searchable recommendation history (newest first).
 */
export async function getRecommendations(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { status, riskLevel, recommendationType, search } = req.query;

    const filter = {};

    if (status && status !== 'all') {
      if (!RECOMMENDATION_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status filter. Allowed: ${RECOMMENDATION_STATUSES.join(', ')}.`,
          error: { code: 'INVALID_STATUS_FILTER', statusCode: 400 },
        });
      }
      filter.status = status;
    }

    if (riskLevel && riskLevel !== 'all') {
      const normalizedRisk = String(riskLevel).toUpperCase();
      if (!Object.values(RISK_LEVELS).includes(normalizedRisk)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid riskLevel filter. Allowed: LOW, MEDIUM, HIGH.',
          error: { code: 'INVALID_RISK_LEVEL', statusCode: 400 },
        });
      }
      filter.riskLevel = normalizedRisk;
    }

    if (recommendationType && recommendationType !== 'all') {
      if (!RECOMMENDATION_TYPES.includes(recommendationType)) {
        return res.status(400).json({
          success: false,
          message: `Invalid recommendationType filter. Allowed: ${RECOMMENDATION_TYPES.join(', ')}.`,
          error: { code: 'INVALID_TYPE_FILTER', statusCode: 400 },
        });
      }
      filter.recommendationType = recommendationType;
    }

    if (search && String(search).trim()) {
      const safeRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
      const users = await User.find({
        $or: [{ email: safeRegex }, { name: safeRegex }],
      }).select('_id');

      if (users.length === 0) {
        return res.status(200).json({
          success: true,
          message: 'No matching recommendations found.',
          data: {
            recommendations: [],
            pagination: { page, limit, totalItems: 0, totalPages: 1 },
          },
        });
      }

      filter.user = { $in: users.map((u) => u._id) };
    }

    const [items, totalItems] = await Promise.all([
      RetentionRecommendation.find(filter)
        .populate('user', 'name email')
        .populate('reviewedBy', 'name email')
        .sort({ generatedAt: -1 })
        .skip(skip)
        .limit(limit),
      RetentionRecommendation.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Retention recommendations retrieved.',
      data: {
        recommendations: items.map((doc) => doc.toSafeObject()),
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
 * GET /api/admin/retention/:recommendationId
 * Full recommendation details for admin review.
 */
export async function getRecommendationById(req, res, next) {
  try {
    const { recommendationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(recommendationId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid recommendation ID.',
        error: { code: 'INVALID_RECOMMENDATION_ID', statusCode: 400 },
      });
    }

    const doc = await RetentionRecommendation.findById(recommendationId)
      .populate('user', 'name email')
      .populate('reviewedBy', 'name email');

    if (!doc) {
      return res.status(404).json({
        success: false,
        message: 'Retention recommendation not found.',
        error: { code: 'RECOMMENDATION_NOT_FOUND', statusCode: 404 },
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Retention recommendation retrieved.',
      data: {
        recommendation: doc.toSafeObject(),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/admin/retention/:recommendationId
 * Allows admin to edit subject/message/notes and mark approved, rejected, or edited.
 * Never sends emails automatically.
 */
export async function updateRecommendation(req, res, next) {
  try {
    const { recommendationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(recommendationId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid recommendation ID.',
        error: { code: 'INVALID_RECOMMENDATION_ID', statusCode: 400 },
      });
    }

    const doc = await RetentionRecommendation.findById(recommendationId);
    if (!doc) {
      return res.status(404).json({
        success: false,
        message: 'Retention recommendation not found.',
        error: { code: 'RECOMMENDATION_NOT_FOUND', statusCode: 404 },
      });
    }

    const { subject, generatedMessage, adminNotes, status } = req.body;
    const allowedReviewStatuses = ['approved', 'rejected', 'edited'];

    if (status !== undefined) {
      if (!allowedReviewStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: 'Status must be one of: approved, rejected, edited.',
          error: { code: 'INVALID_STATUS', statusCode: 400 },
        });
      }
      doc.status = status;
    }

    if (subject !== undefined) {
      const cleanSubject = String(subject).trim();
      if (!cleanSubject || cleanSubject.length > 140) {
        return res.status(400).json({
          success: false,
          message: 'Subject must be between 1 and 140 characters.',
          error: { code: 'INVALID_SUBJECT', statusCode: 400 },
        });
      }
      doc.subject = cleanSubject;
    }

    if (generatedMessage !== undefined) {
      const cleanMessage = String(generatedMessage).trim();
      if (!cleanMessage || cleanMessage.length > 2000) {
        return res.status(400).json({
          success: false,
          message: 'Generated message must be between 1 and 2000 characters.',
          error: { code: 'INVALID_MESSAGE', statusCode: 400 },
        });
      }
      doc.generatedMessage = cleanMessage;
    }

    if (adminNotes !== undefined) {
      doc.adminNotes = String(adminNotes).trim().slice(0, 1000);
    }

    const previousStatus = doc.status;
    doc.reviewedBy = req.user.id;
    doc.reviewedAt = new Date();
    await doc.save();

    await doc.populate('user', 'name email');
    await doc.populate('reviewedBy', 'name email');

    // Notify the approving admin (never leak internal retention drafts to customers).
    if (status === 'approved' && previousStatus !== 'approved') {
      createNotification({
        userId: req.user.id,
        type: 'retention_approved',
        title: 'Retention draft approved',
        message: `Draft for ${doc.user?.name || 'customer'} is approved and ready to review before sending.`,
        link: '/admin/retention',
        idempotencyKey: `notif-retention-approved-${doc._id.toString()}-${Date.now()}`,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Recommendation updated. No email was automatically sent.',
      data: {
        recommendation: doc.toSafeObject(),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/admin/retention/:recommendationId/send-email
 * Sends an admin-APPROVED retention email strictly to the User record's email.
 * Pending and rejected recommendations are blocked; duplicate sends are rejected.
 */
export async function sendApprovedRetentionEmail(req, res, next) {
  const { recommendationId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(recommendationId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid recommendation ID.',
      error: { code: 'INVALID_RECOMMENDATION_ID', statusCode: 400 },
    });
  }

  const lastSendAt = lastManualSendByAdmin.get(req.user.id) || 0;
  if (Date.now() - lastSendAt < MANUAL_SEND_COOLDOWN_MS) {
    return res.status(429).json({
      success: false,
      message: 'Please wait a moment before sending another email.',
      error: { code: 'SEND_RATE_LIMITED', statusCode: 429 },
    });
  }

  if (inFlightEmailSends.has(recommendationId)) {
    return res.status(409).json({
      success: false,
      message: 'This retention email is already being sent.',
      error: { code: 'SEND_IN_PROGRESS', statusCode: 409 },
    });
  }

  inFlightEmailSends.add(recommendationId);
  try {
    const doc = await RetentionRecommendation.findById(recommendationId).populate(
      'user',
      'name email'
    );

    if (!doc) {
      return res.status(404).json({
        success: false,
        message: 'Retention recommendation not found.',
        error: { code: 'RECOMMENDATION_NOT_FOUND', statusCode: 404 },
      });
    }

    if (doc.status !== 'approved') {
      return res.status(400).json({
        success: false,
        message:
          'Only admin-approved recommendations can be sent. Pending, edited, or rejected drafts must be approved first.',
        error: { code: 'APPROVAL_REQUIRED', statusCode: 400 },
      });
    }

    if (doc.emailSent) {
      return res.status(409).json({
        success: false,
        message: 'An email for this recommendation has already been accepted by SMTP.',
        error: { code: 'EMAIL_ALREADY_SENT', statusCode: 409 },
      });
    }

    if (!doc.user?.email) {
      return res.status(400).json({
        success: false,
        message: 'Customer email address is missing on the User record.',
        error: { code: 'CUSTOMER_EMAIL_MISSING', statusCode: 400 },
      });
    }

    lastManualSendByAdmin.set(req.user.id, Date.now());

    // Always use the email address stored on the MongoDB User document (never req.body).
    const result = await sendRetentionEmail({
      user: doc.user,
      recommendation: doc,
    });

    if (result.duplicate) {
      return res.status(409).json({
        success: false,
        message: 'Duplicate send blocked: an email log already exists for this recommendation.',
        error: { code: 'DUPLICATE_EMAIL', statusCode: 409 },
      });
    }

    if (!result.success) {
      return res.status(result.code === 'EMAIL_NOT_CONFIGURED' ? 503 : 502).json({
        success: false,
        message: `Email could not be sent: ${result.error}`,
        error: {
          code: result.code || 'SMTP_SEND_FAILED',
          statusCode: result.code === 'EMAIL_NOT_CONFIGURED' ? 503 : 502,
        },
        data: {
          emailLog: result.emailLog ? result.emailLog.toSafeObject() : null,
        },
      });
    }

    doc.emailSent = true;
    doc.emailSentAt = new Date();
    doc.emailLog = result.emailLog._id;
    await doc.save();

    return res.status(200).json({
      success: true,
      message:
        'Retention email accepted by the SMTP server for delivery (inbox delivery is not guaranteed by SMTP acceptance).',
      data: {
        recommendation: doc.toSafeObject(),
        emailLog: result.emailLog.toSafeObject(),
      },
    });
  } catch (error) {
    return next(error);
  } finally {
    inFlightEmailSends.delete(recommendationId);
  }
}

