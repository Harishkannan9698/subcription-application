import mongoose from 'mongoose';
import { INVOICE_STATUSES, Invoice } from '../models/Invoice.js';
import { User } from '../models/User.js';
import { recordAction } from '../services/activityService.js';

const MAX_PAGE_LIMIT = 50;

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isSafeHttpsUrl(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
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

function parseDateFilter(from, to) {
  const createdAt = {};

  if (from) {
    const fromDate = new Date(from);
    if (Number.isNaN(fromDate.getTime())) {
      return { error: 'Invalid "from" date filter. Use YYYY-MM-DD format.' };
    }
    createdAt.$gte = fromDate;
  }

  if (to) {
    const toDate = new Date(to);
    if (Number.isNaN(toDate.getTime())) {
      return { error: 'Invalid "to" date filter. Use YYYY-MM-DD format.' };
    }
    // Include the entire end date day.
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(to))) {
      toDate.setUTCHours(23, 59, 59, 999);
    }
    createdAt.$lte = toDate;
  }

  if (createdAt.$gte && createdAt.$lte && createdAt.$gte > createdAt.$lte) {
    return { error: '"from" date cannot be later than "to" date.' };
  }

  return {
    filter: Object.keys(createdAt).length > 0 ? createdAt : null,
    error: null,
  };
}

function buildInvoiceLookup(invoiceId) {
  if (mongoose.Types.ObjectId.isValid(invoiceId)) {
    return { $or: [{ _id: invoiceId }, { stripeInvoiceId: invoiceId }] };
  }
  return { stripeInvoiceId: invoiceId };
}

/**
 * GET /api/invoices/my-invoices
 * Returns paginated invoices owned by the authenticated customer plus currency-safe totals.
 */
export async function getMyInvoices(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { status, from, to, search } = req.query;

    const filter = { user: new mongoose.Types.ObjectId(req.user.id) };

    if (status && status !== 'all') {
      const normalizedStatus = String(status).toLowerCase();
      if (!INVOICE_STATUSES.includes(normalizedStatus)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status filter. Allowed values: ${INVOICE_STATUSES.join(', ')}.`,
          error: { code: 'INVALID_STATUS_FILTER', statusCode: 400 },
        });
      }
      filter.status = normalizedStatus;
    }

    const dateResult = parseDateFilter(from, to);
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
      const safeSearch = new RegExp(escapeRegex(String(search).trim()), 'i');
      filter.$or = [{ invoiceNumber: safeSearch }, { stripeInvoiceId: safeSearch }];
    }

    const userObjectId = new mongoose.Types.ObjectId(req.user.id);

    const [invoices, totalItems, currencyStats, latestDoc] = await Promise.all([
      Invoice.find(filter)
        .populate('user', 'name email')
        .populate('subscription', 'planId billingInterval status')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Invoice.countDocuments(filter),
      Invoice.aggregate([
        { $match: { user: userObjectId } },
        {
          $group: {
            _id: '$currency',
            invoiceCount: { $sum: 1 },
            totalPaid: { $sum: '$amountPaid' },
            totalOutstanding: {
              $sum: {
                $cond: [{ $eq: ['$status', 'open'] }, '$amountDue', 0],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Invoice.findOne({ user: userObjectId }).sort({ createdAt: -1 }).select('createdAt'),
    ]);

    const totalInvoicesCount = currencyStats.reduce(
      (sum, row) => sum + row.invoiceCount,
      0
    );

    return res.status(200).json({
      success: true,
      message: 'Invoices retrieved.',
      data: {
        invoices: invoices.map((inv) => inv.toSafeObject()),
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.max(1, Math.ceil(totalItems / limit)),
        },
        summary: {
          totalInvoices: totalInvoicesCount,
          latestBillingDate: latestDoc?.createdAt || null,
          byCurrency: currencyStats.map((row) => ({
            currency: row._id || 'usd',
            invoiceCount: row.invoiceCount,
            totalPaid: Number(row.totalPaid.toFixed(2)),
            totalOutstanding: Number(row.totalOutstanding.toFixed(2)),
          })),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/invoices/:invoiceId
 * Returns invoice details only when owned by the authenticated customer.
 */
export async function getInvoiceById(req, res, next) {
  try {
    const invoice = await Invoice.findOne(buildInvoiceLookup(req.params.invoiceId))
      .populate('user', 'name email')
      .populate('subscription', 'planId billingInterval status');

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found.',
        error: { code: 'INVOICE_NOT_FOUND', statusCode: 404 },
      });
    }

    const ownerId =
      invoice.user && typeof invoice.user === 'object'
        ? invoice.user._id.toString()
        : invoice.user?.toString();

    if (ownerId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You cannot view another customer invoice.',
        error: { code: 'FORBIDDEN', statusCode: 403 },
      });
    }

    await recordAction(req.user.id, 'viewed_invoice', {
      invoiceNumber: invoice.invoiceNumber || invoice.stripeInvoiceId,
      status: invoice.status,
    });

    return res.status(200).json({
      success: true,
      message: 'Invoice retrieved.',
      data: {
        invoice: invoice.toSafeObject(),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/invoices/:invoiceId/pdf
 * Verifies ownership and returns a validated Stripe-hosted HTTPS PDF URL.
 */
export async function getInvoicePdf(req, res, next) {
  try {
    const invoice = await Invoice.findOne(buildInvoiceLookup(req.params.invoiceId));

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found.',
        error: { code: 'INVOICE_NOT_FOUND', statusCode: 404 },
      });
    }

    if (invoice.user?.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You cannot download another customer invoice.',
        error: { code: 'FORBIDDEN', statusCode: 403 },
      });
    }

    if (!isSafeHttpsUrl(invoice.invoicePdfUrl)) {
      return res.status(404).json({
        success: false,
        message: 'A downloadable Stripe PDF is not available for this invoice yet.',
        error: { code: 'INVOICE_PDF_UNAVAILABLE', statusCode: 404 },
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Invoice PDF URL retrieved.',
      data: {
        url: invoice.invoicePdfUrl,
        invoiceNumber: invoice.invoiceNumber || invoice.stripeInvoiceId,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/invoices
 * Admin-only paginated invoice listing across all customers.
 */
export async function getAdminInvoices(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { status, from, to, search } = req.query;

    const filter = {};

    if (status && status !== 'all') {
      const normalizedStatus = String(status).toLowerCase();
      if (!INVOICE_STATUSES.includes(normalizedStatus)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status filter. Allowed values: ${INVOICE_STATUSES.join(', ')}.`,
          error: { code: 'INVALID_STATUS_FILTER', statusCode: 400 },
        });
      }
      filter.status = normalizedStatus;
    }

    const dateResult = parseDateFilter(from, to);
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
      const safeSearch = new RegExp(escapeRegex(String(search).trim()), 'i');
      const matchingUsers = await User.find({
        $or: [{ email: safeSearch }, { name: safeSearch }],
      }).select('_id');
      const userIds = matchingUsers.map((u) => u._id);

      filter.$or = [
        { invoiceNumber: safeSearch },
        { stripeInvoiceId: safeSearch },
        ...(userIds.length > 0 ? [{ user: { $in: userIds } }] : []),
      ];
    }

    const [invoices, totalItems] = await Promise.all([
      Invoice.find(filter)
        .populate('user', 'name email')
        .populate('subscription', 'planId billingInterval status')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Invoice.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Admin invoices retrieved.',
      data: {
        invoices: invoices.map((inv) => inv.toSafeObject()),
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
 * GET /api/admin/invoices/summary
 * Admin-only real MongoDB billing aggregation grouped strictly by currency.
 */
export async function getAdminBillingSummary(_req, res, next) {
  try {
    const [statusCounts, currencyAgg] = await Promise.all([
      Invoice.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
      Invoice.aggregate([
        {
          $group: {
            _id: '$currency',
            invoiceCount: { $sum: 1 },
            paidInvoices: {
              $sum: { $cond: [{ $eq: ['$status', 'paid'] }, 1, 0] },
            },
            outstandingInvoices: {
              $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] },
            },
            totalCollected: { $sum: '$amountPaid' },
            totalOutstanding: {
              $sum: {
                $cond: [{ $eq: ['$status', 'open'] }, '$amountDue', 0],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const countsByStatus = statusCounts.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {});

    const totalInvoices = Object.values(countsByStatus).reduce(
      (sum, count) => sum + count,
      0
    );

    return res.status(200).json({
      success: true,
      message: 'Billing summary retrieved.',
      data: {
        totalInvoices,
        paidInvoices: countsByStatus.paid || 0,
        outstandingInvoices: countsByStatus.open || 0,
        draftInvoices: countsByStatus.draft || 0,
        voidInvoices: countsByStatus.void || 0,
        uncollectibleInvoices: countsByStatus.uncollectible || 0,
        byCurrency: currencyAgg.map((row) => ({
          currency: row._id || 'usd',
          invoiceCount: row.invoiceCount,
          paidInvoices: row.paidInvoices,
          outstandingInvoices: row.outstandingInvoices,
          totalCollected: Number(row.totalCollected.toFixed(2)),
          totalOutstanding: Number(row.totalOutstanding.toFixed(2)),
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/invoices/:invoiceId
 * Admin-only single invoice detail endpoint.
 */
export async function getAdminInvoiceById(req, res, next) {
  try {
    const invoice = await Invoice.findOne(buildInvoiceLookup(req.params.invoiceId))
      .populate('user', 'name email')
      .populate('subscription', 'planId billingInterval status');

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found.',
        error: { code: 'INVOICE_NOT_FOUND', statusCode: 404 },
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Invoice retrieved.',
      data: {
        invoice: invoice.toSafeObject(),
      },
    });
  } catch (error) {
    return next(error);
  }
}

