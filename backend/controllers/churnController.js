import mongoose from 'mongoose';
import {
  executeChurnAssessmentRun,
  getChurnJobStatus,
} from '../jobs/churnScoringJob.js';
import { ChurnRisk } from '../models/ChurnRisk.js';
import { Invoice } from '../models/Invoice.js';
import { Subscription } from '../models/Subscription.js';
import { User } from '../models/User.js';
import {
  ELIGIBLE_SUBSCRIPTION_STATUSES,
  RISK_LEVELS,
} from '../utils/churnConstants.js';

const MAX_PAGE_LIMIT = 50;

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
 * GET /api/admin/churn/summary
 * Returns aggregate churn risk distribution and last successful assessment metadata.
 */
export async function getChurnSummary(_req, res, next) {
  try {
    const [eligibleUserIds, levelCounts, latestAssessmentDoc] = await Promise.all([
      Subscription.distinct('user', {
        status: { $in: ELIGIBLE_SUBSCRIPTION_STATUSES },
      }),
      ChurnRisk.aggregate([
        { $match: { isLatest: true } },
        { $group: { _id: '$riskLevel', count: { $sum: 1 } } },
      ]),
      ChurnRisk.findOne({ isLatest: true })
        .sort({ assessmentDate: -1 })
        .select('assessmentDate'),
    ]);

    const counts = levelCounts.reduce((acc, row) => {
      acc[row._id] = row.count;
      return acc;
    }, {});

    const lowRisk = counts[RISK_LEVELS.LOW] || 0;
    const mediumRisk = counts[RISK_LEVELS.MEDIUM] || 0;
    const highRisk = counts[RISK_LEVELS.HIGH] || 0;

    return res.status(200).json({
      success: true,
      message: 'Churn risk summary retrieved.',
      data: {
        totalEligibleCustomers: eligibleUserIds.length,
        totalAssessedCustomers: lowRisk + mediumRisk + highRisk,
        lowRisk,
        mediumRisk,
        highRisk,
        requiringAttention: highRisk,
        distribution: [
          { level: 'LOW', count: lowRisk },
          { level: 'MEDIUM', count: mediumRisk },
          { level: 'HIGH', count: highRisk },
        ],
        lastAssessmentDate: latestAssessmentDoc?.assessmentDate || null,
        jobStatus: getChurnJobStatus(),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/churn
 * Paginated, filterable, sortable list of latest customer churn risk assessments.
 */
export async function getChurnList(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { riskLevel, search, sortBy = 'riskScore', sortOrder = 'desc' } = req.query;

    const filter = { isLatest: true };

    if (riskLevel && riskLevel !== 'all') {
      const normalizedLevel = String(riskLevel).toUpperCase();
      if (!Object.values(RISK_LEVELS).includes(normalizedLevel)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid riskLevel filter. Allowed values: LOW, MEDIUM, HIGH.',
          error: { code: 'INVALID_RISK_LEVEL', statusCode: 400 },
        });
      }
      filter.riskLevel = normalizedLevel;
    }

    if (search && String(search).trim()) {
      const safeRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
      const matchingUsers = await User.find({
        $or: [{ name: safeRegex }, { email: safeRegex }],
      }).select('_id');

      if (matchingUsers.length === 0) {
        return res.status(200).json({
          success: true,
          message: 'No matching churn assessments found.',
          data: {
            assessments: [],
            pagination: { page, limit, totalItems: 0, totalPages: 1 },
          },
        });
      }

      filter.user = { $in: matchingUsers.map((u) => u._id) };
    }

    const allowedSortFields = ['riskScore', 'assessmentDate'];
    const resolvedSortField = allowedSortFields.includes(sortBy)
      ? sortBy
      : 'riskScore';
    const resolvedDirection = sortOrder === 'asc' ? 1 : -1;

    const [items, totalItems] = await Promise.all([
      ChurnRisk.find(filter)
        .populate('user', 'name email isActive lastLoginAt')
        .sort({ [resolvedSortField]: resolvedDirection, assessmentDate: -1 })
        .skip(skip)
        .limit(limit),
      ChurnRisk.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Churn risk assessments retrieved.',
      data: {
        assessments: items.map((doc) => doc.toSafeObject()),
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
 * GET /api/admin/churn/:userId
 * Detailed churn breakdown, activity comparison, payment failure context, and history.
 */
export async function getChurnCustomerDetails(req, res, next) {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid customer user ID.',
        error: { code: 'INVALID_USER_ID', statusCode: 400 },
      });
    }

    const [customer, latestAssessment, history, subscription, failedInvoices] =
      await Promise.all([
        User.findById(userId).select('name email role isActive lastLoginAt createdAt'),
        ChurnRisk.findOne({ user: userId, isLatest: true }),
        ChurnRisk.find({ user: userId })
          .sort({ assessmentDate: -1 })
          .limit(10),
        Subscription.findOne({ user: userId }).sort({ createdAt: -1 }),
        Invoice.find({
          user: userId,
          status: { $in: ['open', 'uncollectible'] },
        })
          .sort({ createdAt: -1 })
          .limit(10)
          .select('invoiceNumber stripeInvoiceId amountDue currency status createdAt'),
      ]);

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
        error: { code: 'USER_NOT_FOUND', statusCode: 404 },
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Customer churn details retrieved.',
      data: {
        customer: {
          id: customer._id.toString(),
          name: customer.name,
          email: customer.email,
          isActive: customer.isActive,
          lastLoginAt: customer.lastLoginAt,
          createdAt: customer.createdAt,
        },
        subscription: subscription ? subscription.toSafeObject() : null,
        latestAssessment: latestAssessment ? latestAssessment.toSafeObject() : null,
        failedInvoices: failedInvoices.map((inv) => ({
          invoiceNumber: inv.invoiceNumber || inv.stripeInvoiceId,
          amountDue: inv.amountDue,
          currency: inv.currency,
          status: inv.status,
          createdAt: inv.createdAt,
        })),
        history: history.map((doc) => doc.toSafeObject()),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/admin/churn/run-assessment
 * Manually triggers churn scoring across all eligible customers (overlap-protected).
 */
export async function runManualAssessment(_req, res, next) {
  try {
    const result = await executeChurnAssessmentRun('manual_admin');

    if (result.alreadyRunning) {
      return res.status(409).json({
        success: false,
        message: result.message,
        error: { code: 'ASSESSMENT_IN_PROGRESS', statusCode: 409 },
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Churn risk assessment completed.',
      data: result.summary,
    });
  } catch (error) {
    return next(error);
  }
}

