import mongoose from 'mongoose';

const SUBSCRIPTION_STATUSES = [
  'trialing',
  'active',
  'past_due',
  'canceled',
  'incomplete',
  'incomplete_expired',
  'unpaid',
  'paused',
];

const subscriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    stripeCustomerId: {
      type: String,
      required: true,
      index: true,
    },
    stripeSubscriptionId: {
      type: String,
      required: true,
      unique: true,
    },
    stripePriceId: {
      type: String,
      required: true,
    },
    planId: {
      type: String,
      enum: ['starter', 'professional', 'enterprise'],
      required: true,
    },
    billingInterval: {
      type: String,
      enum: ['month', 'year'],
      required: true,
    },
    status: {
      type: String,
      enum: SUBSCRIPTION_STATUSES,
      required: true,
      index: true,
    },
    trialStart: {
      type: Date,
      default: null,
    },
    trialEnd: {
      type: Date,
      default: null,
    },
    currentPeriodStart: {
      type: Date,
      default: null,
    },
    currentPeriodEnd: {
      type: Date,
      default: null,
    },
    cancelAtPeriodEnd: {
      type: Boolean,
      default: false,
    },
    canceledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

subscriptionSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    userId: this.user.toString(),
    stripeCustomerId: this.stripeCustomerId,
    stripeSubscriptionId: this.stripeSubscriptionId,
    stripePriceId: this.stripePriceId,
    planId: this.planId,
    billingInterval: this.billingInterval,
    status: this.status,
    trialStart: this.trialStart,
    trialEnd: this.trialEnd,
    currentPeriodStart: this.currentPeriodStart,
    currentPeriodEnd: this.currentPeriodEnd,
    cancelAtPeriodEnd: this.cancelAtPeriodEnd,
    canceledAt: this.canceledAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Subscription = mongoose.model('Subscription', subscriptionSchema);

