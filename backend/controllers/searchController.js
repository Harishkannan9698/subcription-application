import { Invoice } from '../models/Invoice.js';
import { Subscription } from '../models/Subscription.js';
import { User } from '../models/User.js';

const MAX_QUERY_LEN = 80;
const MAX_RESULTS_PER_GROUP = 10;

export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function validateSearchQuery(rawQuery) {
  const q = String(rawQuery || '').trim();
  if (q.length < 2) {
    return { error: 'Search query must be at least 2 characters.' };
  }
  if (q.length > MAX_QUERY_LEN) {
    return { error: `Search query cannot exceed ${MAX_QUERY_LEN} characters.` };
  }
  return { query: q, regex: new RegExp(escapeRegex(q), 'i'), error: null };
}

/**
 * GET /api/admin/search?q=<term>&page=1&limit=5
 * Strictly admin-only backend search across customers, subscriptions, and invoices.
 * Uses safe regex escaping and explicit projections (never exposes passwords/tokens).
 */
export async function adminGlobalSearch(req, res, next) {
  try {
    const validated = validateSearchQuery(req.query.q);
    if (validated.error) {
      return res.status(400).json({
        success: false,
        message: validated.error,
        error: { code: 'INVALID_SEARCH_QUERY', statusCode: 400 },
      });
    }

    const rawPage = Number.parseInt(req.query.page, 10);
    const rawLimit = Number.parseInt(req.query.limit, 10);
    const page = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;
    const limit =
      Number.isNaN(rawLimit) || rawLimit < 1
        ? 5
        : Math.min(rawLimit, MAX_RESULTS_PER_GROUP);
    const skip = (page - 1) * limit;

    const { query, regex } = validated;

    const [
      customers,
      customerTotal,
      subscriptions,
      subscriptionTotal,
      invoices,
      invoiceTotal,
    ] = await Promise.all([
      User.find({
        role: 'customer',
        $or: [{ name: regex }, { email: regex }],
      })
        .select('name email isActive lastLoginAt createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      User.countDocuments({
        role: 'customer',
        $or: [{ name: regex }, { email: regex }],
      }),
      Subscription.find({
        $or: [
          { stripeSubscriptionId: regex },
          { stripeCustomerId: regex },
          { planId: regex },
        ],
      })
        .select('stripeSubscriptionId planId billingInterval status user createdAt')
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Subscription.countDocuments({
        $or: [
          { stripeSubscriptionId: regex },
          { stripeCustomerId: regex },
          { planId: regex },
        ],
      }),
      Invoice.find({
        $or: [{ invoiceNumber: regex }, { stripeInvoiceId: regex }],
      })
        .select('invoiceNumber stripeInvoiceId amountDue amountPaid currency status user createdAt')
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Invoice.countDocuments({
        $or: [{ invoiceNumber: regex }, { stripeInvoiceId: regex }],
      }),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Search results retrieved.',
      data: {
        query,
        page,
        limit,
        customers: {
          total: customerTotal,
          items: customers.map((u) => ({
            id: u._id.toString(),
            name: u.name,
            email: u.email,
            isActive: u.isActive,
            lastLoginAt: u.lastLoginAt,
          })),
        },
        subscriptions: {
          total: subscriptionTotal,
          items: subscriptions.map((s) => ({
            id: s._id.toString(),
            stripeSubscriptionId: s.stripeSubscriptionId,
            planId: s.planId,
            billingInterval: s.billingInterval,
            status: s.status,
            customerName: s.user?.name || '—',
            customerEmail: s.user?.email || '—',
          })),
        },
        invoices: {
          total: invoiceTotal,
          items: invoices.map((i) => ({
            id: i._id.toString(),
            invoiceNumber: i.invoiceNumber || i.stripeInvoiceId,
            amount: i.status === 'paid' ? i.amountPaid : i.amountDue,
            currency: (i.currency || 'usd').toUpperCase(),
            status: i.status,
            customerName: i.user?.name || '—',
            customerEmail: i.user?.email || '—',
          })),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

