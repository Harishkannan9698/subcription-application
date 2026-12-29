import mongoose from 'mongoose';

export const INVOICE_STATUSES = [
  'draft',
  'open',
  'paid',
  'void',
  'uncollectible',
];

const invoiceSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    subscription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subscription',
      default: null,
      index: true,
    },
    stripeInvoiceId: {
      type: String,
      required: true,
      unique: true,
    },
    invoiceNumber: {
      type: String,
      default: null,
      index: true,
    },
    amountDue: {
      type: Number,
      required: true,
      default: 0,
    },
    amountPaid: {
      type: Number,
      required: true,
      default: 0,
    },
    currency: {
      type: String,
      default: 'usd',
      lowercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: INVOICE_STATUSES,
      lowercase: true,
      default: 'open',
      index: true,
    },
    hostedInvoiceUrl: {
      type: String,
      default: null,
    },
    invoicePdfUrl: {
      type: String,
      default: null,
    },
    billingReason: {
      type: String,
      default: null,
    },
    periodStart: {
      type: Date,
      default: null,
    },
    periodEnd: {
      type: Date,
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for fast customer billing history, admin filtering, and aggregation
invoiceSchema.index({ user: 1, createdAt: -1 });
invoiceSchema.index({ status: 1, createdAt: -1 });
invoiceSchema.index({ currency: 1, status: 1 });

invoiceSchema.methods.toSafeObject = function toSafeObject() {
  const populatedUser =
    this.user && typeof this.user === 'object' && this.user.email
      ? {
          id: this.user._id?.toString(),
          name: this.user.name,
          email: this.user.email,
        }
      : null;

  const populatedSubscription =
    this.subscription && typeof this.subscription === 'object' && this.subscription.planId
      ? {
          id: this.subscription._id?.toString(),
          planId: this.subscription.planId,
          billingInterval: this.subscription.billingInterval,
          status: this.subscription.status,
        }
      : null;

  return {
    id: this._id.toString(),
    userId: populatedUser ? populatedUser.id : this.user?.toString() || null,
    customer: populatedUser,
    subscriptionId: populatedSubscription
      ? populatedSubscription.id
      : this.subscription?.toString() || null,
    subscription: populatedSubscription,
    stripeInvoiceId: this.stripeInvoiceId,
    invoiceNumber: this.invoiceNumber,
    amountDue: this.amountDue,
    amountPaid: this.amountPaid,
    currency: this.currency,
    status: this.status,
    hostedInvoiceUrl: this.hostedInvoiceUrl,
    invoicePdfUrl: this.invoicePdfUrl,
    billingReason: this.billingReason,
    periodStart: this.periodStart,
    periodEnd: this.periodEnd,
    paidAt: this.paidAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Invoice = mongoose.model('Invoice', invoiceSchema);
