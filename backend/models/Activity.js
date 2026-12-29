import mongoose from 'mongoose';
import {
  ACTIVITY_FEATURES,
  ACTIVITY_TYPES,
  MAX_METADATA_BYTES,
} from '../utils/activityConstants.js';

const activitySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    activityType: {
      type: String,
      enum: ACTIVITY_TYPES,
      required: true,
      index: true,
    },
    feature: {
      type: String,
      enum: ACTIVITY_FEATURES,
      required: true,
      index: true,
    },
    action: {
      type: String,
      trim: true,
      maxlength: 80,
      default: null,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 240,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
      validate: {
        validator(value) {
          if (value === null || value === undefined) return true;
          if (typeof value !== 'object' || Array.isArray(value)) return false;
          return Buffer.byteLength(JSON.stringify(value), 'utf8') <= MAX_METADATA_BYTES;
        },
        message: 'Activity metadata must be a small JSON object (max 1 KB).',
      },
    },
    eventId: {
      type: String,
      trim: true,
      maxlength: 120,
      default: undefined,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: false,
  }
);

// Compound indexes for fast timeline lookups, summaries, and daily aggregations.
activitySchema.index({ user: 1, timestamp: -1 });
activitySchema.index({ user: 1, activityType: 1, timestamp: -1 });
activitySchema.index({ activityType: 1, timestamp: -1 });
activitySchema.index({ feature: 1, timestamp: -1 });
// Prevent duplicate client event submissions when an eventId is supplied.
activitySchema.index({ user: 1, eventId: 1 }, { unique: true, sparse: true });

activitySchema.methods.toSafeObject = function toSafeObject() {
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
    activityType: this.activityType,
    feature: this.feature,
    action: this.action,
    description: this.description,
    metadata: this.metadata || {},
    timestamp: this.timestamp,
  };
};

export const Activity = mongoose.model('Activity', activitySchema);

