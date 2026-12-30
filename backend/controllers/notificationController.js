import mongoose from 'mongoose';
import { Notification } from '../models/Notification.js';
import { isNotificationOwnedByUser } from '../services/notificationService.js';

const MAX_PAGE_LIMIT = 50;

function parsePagination(query = {}) {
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
 * GET /api/notifications
 * Returns paginated notifications strictly belonging to the authenticated user.
 */
export async function getMyNotifications(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = { user: new mongoose.Types.ObjectId(req.user.id) };

    if (req.query.unreadOnly === 'true') {
      filter.isRead = false;
    }

    const [items, totalItems, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({
        user: new mongoose.Types.ObjectId(req.user.id),
        isRead: false,
      }),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Notifications retrieved.',
      data: {
        notifications: items.map((doc) => doc.toSafeObject()),
        unreadCount,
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
 * PATCH /api/notifications/:id/read
 * Marks a single notification read after strict ownership verification.
 */
export async function markNotificationRead(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid notification ID.',
        error: { code: 'INVALID_NOTIFICATION_ID', statusCode: 400 },
      });
    }

    const doc = await Notification.findById(id);
    if (!doc) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
        error: { code: 'NOTIFICATION_NOT_FOUND', statusCode: 404 },
      });
    }

    if (!isNotificationOwnedByUser(doc, req.user.id)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You cannot modify another user notification.',
        error: { code: 'FORBIDDEN', statusCode: 403 },
      });
    }

    if (!doc.isRead) {
      doc.isRead = true;
      doc.readAt = new Date();
      await doc.save();
    }

    return res.status(200).json({
      success: true,
      message: 'Notification marked as read.',
      data: { notification: doc.toSafeObject() },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/notifications/read-all
 * Marks all unread notifications belonging to the authenticated user as read.
 */
export async function markAllNotificationsRead(req, res, next) {
  try {
    const result = await Notification.updateMany(
      { user: new mongoose.Types.ObjectId(req.user.id), isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read.',
      data: { modifiedCount: result.modifiedCount || 0 },
    });
  } catch (error) {
    return next(error);
  }
}

