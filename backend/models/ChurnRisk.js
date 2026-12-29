import mongoose from 'mongoose';
import {
  CHURN_SCORE_MAX,
  CHURN_SCORE_MIN,
  DATA_QUALITY,
  RISK_LEVELS,
} from '../utils/churnConstants.js';

const factorSchema = new mongoose.Schema(
  {
    points: { type: Number, default: 0 },
    triggered: { type: Boolean, default: false },
    reason: { type: String, required: true },
    dataStatus: {
      type: String,
      enum: Object.values(DATA_QUALITY),
      default: DATA_QUALITY.INSUFFICIENT,
    },
  },
  { _id: false }
);

const churnRiskSchema = new mongoose.Schema(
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
    },
    planId: {
      type: String,
      default: null,
    },
    subscriptionStatus: {
      type: String,
      default: null,
    },
    riskScore: {
      type: Number,
      required: true,
      min: CHURN_SCORE_MIN,
      max: CHURN_SCORE_MAX,
      index: true,
    },
    riskLevel: {
      type: String,
      enum: Object.values(RISK_LEVELS),
      required: true,
      index: true,
    },
    triggeredRules: {
      type: [String],
      default: [],
    },
    loginRisk: {
      type: factorSchema,
      required: true,
    },
    usageRisk: {
      type: factorSchema,
      required: true,
    },
    paymentRisk: {
      type: factorSchema,
      required: true,
    },
    previousUsageCount: {
      type: Number,
      default: 0,
    },
    recentUsageCount: {
      type: Number,
      default: 0,
    },
    unresolvedFailedInvoices: {
      type: Number,
      default: 0,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    assessmentDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    dataQuality: {
      loginData: {
        type: String,
        enum: Object.values(DATA_QUALITY),
        default: DATA_QUALITY.MISSING,
      },
      usageData: {
        type: String,
        enum: Object.values(DATA_QUALITY),
        default: DATA_QUALITY.INSUFFICIENT,
      },
      paymentData: {
        type: String,
        enum: Object.values(DATA_QUALITY),
        default: DATA_QUALITY.INSUFFICIENT,
      },
    },
    isLatest: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate latest records per customer while preserving historical assessments.
churnRiskSchema.index(
  { user: 1, isLatest: 1 },
  { unique: true, partialFilterExpression: { isLatest: true } }
);
churnRiskSchema.index({ user: 1, assessmentDate: -1 });
churnRiskSchema.index({ isLatest: 1, riskLevel: 1, riskScore: -1 });

churnRiskSchema.methods.toSafeObject = function toSafeObject() {
  const populatedUser =
    this.user && typeof this.user === 'object' && this.user.email
      ? {
          id: this.user._id?.toString(),
          name: this.user.name,
          email: this.user.email,
        }
      : null;

  return {
    id: this._id.toString(),
    userId: populatedUser ? populatedUser.id : this.user?.toString() || null,
    customer: populatedUser,
    subscriptionId: this.subscription ? this.subscription.toString() : null,
    planId: this.planId,
    subscriptionStatus: this.subscriptionStatus,
    riskScore: this.riskScore,
    riskLevel: this.riskLevel,
    triggeredRules: this.triggeredRules || [],
    loginRisk: this.loginRisk,
    usageRisk: this.usageRisk,
    paymentRisk: this.paymentRisk,
    previousUsageCount: this.previousUsageCount,
    recentUsageCount: this.recentUsageCount,
    unresolvedFailedInvoices: this.unresolvedFailedInvoices,
    lastLoginAt: this.lastLoginAt,
    assessmentDate: this.assessmentDate,
    dataQuality: this.dataQuality,
    isLatest: this.isLatest,
    createdAt: this.createdAt,
  };
};

export const ChurnRisk = mongoose.model('ChurnRisk', churnRiskSchema);

