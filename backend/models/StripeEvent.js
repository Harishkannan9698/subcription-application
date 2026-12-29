import mongoose from 'mongoose';

/**
 * Tracks processed Stripe webhook event IDs so duplicate deliveries
 * are acknowledged cleanly without reprocessing side effects.
 */
const stripeEventSchema = new mongoose.Schema(
  {
    stripeEventId: {
      type: String,
      required: true,
      unique: true,
    },
    type: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['processing', 'processed', 'failed'],
      default: 'processing',
    },
    processedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const StripeEvent = mongoose.model('StripeEvent', stripeEventSchema);

