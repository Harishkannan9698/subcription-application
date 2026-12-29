import mongoose from 'mongoose';

export const RECOMMENDATION_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'edited',
];

export const RECOMMENDATION_TYPES = [
  'engagement',
  'payment_recovery',
  'usage_reactivation',
  'loyalty',
  'subscription_retention',
];

export const OFFER_TYPES = [
  'none',
  'trial_extension',
  'temporary_discount',
  'plan_rightsizing',
  'onboarding_session',
  'grace_period',
];

const retentionRecommendationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    churnRisk: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChurnRisk',
      required: true,
      index: true,
    },
    riskScore: {
      type: Number,
      required: true,
      min: 0,
      max: 95,
    },
    riskLevel: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH'],
      required: true,
      index: true,
    },
    customerContext: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    recommendationType: {
      type: String,
      enum: RECOMMENDATION_TYPES,
      required: true,
      index: true,
    },
    suggestedStrategy: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    reason: {
      type: String,
      default: '',
      trim: true,
      maxlength: 600,
    },
    suggestedOffer: {
      type: {
        type: String,
        enum: OFFER_TYPES,
        default: 'none',
      },
      description: {
        type: String,
        default: 'No discount required',
        trim: true,
        maxlength: 300,
      },
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    generatedMessage: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    adminNextAction: {
      type: String,
      default: 'Review and approve the message before sending.',
      trim: true,
      maxlength: 400,
    },
    status: {
      type: String,
      enum: RECOMMENDATION_STATUSES,
      default: 'pending',
      index: true,
    },
    adminNotes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    modelUsed: {
      type: String,
      default: null,
    },
    generatedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    emailSent: {
      type: Boolean,
      default: false,
    },
    emailSentAt: {
      type: Date,
      default: null,
    },
    emailLog: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmailLog',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for admin filtering, history timelines, and analytics aggregations.
retentionRecommendationSchema.index({ user: 1, generatedAt: -1 });
retentionRecommendationSchema.index({ status: 1, generatedAt: -1 });
retentionRecommendationSchema.index({ riskLevel: 1, generatedAt: -1 });
retentionRecommendationSchema.index({ recommendationType: 1, generatedAt: -1 });

retentionRecommendationSchema.methods.toSafeObject = function toSafeObject() {
  const populatedUser =
    this.user && typeof this.user === 'object' && this.user.email
      ? {
          id: this.user._id?.toString(),
          name: this.user.name,
          email: this.user.email,
        }
      : null;

  const populatedReviewer =
    this.reviewedBy && typeof this.reviewedBy === 'object' && this.reviewedBy.email
      ? {
          id: this.reviewedBy._id?.toString(),
          name: this.reviewedBy.name,
          email: this.reviewedBy.email,
        }
      : null;

  return {
    id: this._id.toString(),
    userId: populatedUser ? populatedUser.id : this.user?.toString() || null,
    customer: populatedUser,
    churnRiskId: this.churnRisk?.toString() || null,
    riskScore: this.riskScore,
    riskLevel: this.riskLevel,
    customerContext: this.customerContext || {},
    recommendationType: this.recommendationType,
    suggestedStrategy: this.suggestedStrategy,
    reason: this.reason,
    suggestedOffer: this.suggestedOffer,
    subject: this.subject,
    generatedMessage: this.generatedMessage,
    adminNextAction: this.adminNextAction,
    status: this.status,
    adminNotes: this.adminNotes,
    modelUsed: this.modelUsed,
    generatedAt: this.generatedAt,
    reviewedAt: this.reviewedAt,
    reviewedBy: populatedReviewer,
    emailSent: Boolean(this.emailSent),
    emailSentAt: this.emailSentAt,
    emailLogId: this.emailLog?.toString() || null,
  };
};

export const RetentionRecommendation = mongoose.model(
  'RetentionRecommendation',
  retentionRecommendationSchema
);

