import mongoose from 'mongoose';

export const EMAIL_TYPES = [
  'retention',
  'payment_failed',
  'payment_success',
  'subscription_created',
  'subscription_canceled',
  'subscription_renewed',
];

export const DELIVERY_STATUSES = [
  'queued',
  'sending',
  'sent',
  'failed',
];

const emailLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    recipientEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    emailType: {
      type: String,
      enum: EMAIL_TYPES,
      required: true,
      index: true,
    },
    relatedRecommendation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RetentionRecommendation',
      default: null,
      index: true,
    },
    relatedInvoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
      default: null,
    },
    relatedSubscription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subscription',
      default: null,
    },
    deliveryStatus: {
      type: String,
      enum: DELIVERY_STATUSES,
      default: 'queued',
      index: true,
    },
    idempotencyKey: {
      type: String,
      default: undefined,
    },
    textBody: {
      type: String,
      default: '',
      maxlength: 4000,
    },
    htmlBody: {
      type: String,
      default: '',
      maxlength: 20000,
    },
    messageId: {
      type: String,
      default: null,
    },
    errorMessage: {
      type: String,
      default: null,
      maxlength: 500,
    },
    retryCount: {
      type: Number,
      default: 0,
    },
    sentAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

emailLogSchema.index({ user: 1, createdAt: -1 });
emailLogSchema.index({ emailType: 1, deliveryStatus: 1, createdAt: -1 });
emailLogSchema.index({ deliveryStatus: 1, createdAt: -1 });
// Prevent duplicate sends for the exact same recommendation or webhook event.
emailLogSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });

emailLogSchema.methods.toSafeObject = function toSafeObject() {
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
    recipientEmail: this.recipientEmail,
    subject: this.subject,
    emailType: this.emailType,
    relatedRecommendationId: this.relatedRecommendation?.toString() || null,
    relatedInvoiceId: this.relatedInvoice?.toString() || null,
    relatedSubscriptionId: this.relatedSubscription?.toString() || null,
    deliveryStatus: this.deliveryStatus,
    messageId: this.messageId,
    errorMessage: this.errorMessage,
    retryCount: this.retryCount,
    sentAt: this.sentAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const EmailLog = mongoose.model('EmailLog', emailLogSchema);

