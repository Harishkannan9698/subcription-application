import { Notification } from '../models/Notification.js';

/**
 * Creates a real, user-scoped in-app notification safely and idempotently.
 * Never throws so webhook sync or admin actions are never disrupted by a notification error.
 */
export async function createNotification({
  userId,
  type,
  title,
  message,
  link = null,
  idempotencyKey = undefined,
}) {
  if (!userId || !type || !title || !message) {
    return null;
  }

  try {
    const doc = await Notification.create({
      user: userId,
      type,
      title: String(title).trim().slice(0, 120),
      message: String(message).trim().slice(0, 400),
      link: link && typeof link === 'string' && link.startsWith('/') ? link.slice(0, 160) : null,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });
    return doc;
  } catch (error) {
    if (error.code === 11000) {
      return null;
    }
    console.warn(`[NOTIFICATION] Could not create notification (${type}): ${error.message}`);
    return null;
  }
}

/**
 * Pure ownership check used by controller and unit tests.
 */
export function isNotificationOwnedByUser(notification, userId) {
  if (!notification || !userId) return false;
  const owner =
    notification.user && typeof notification.user === 'object' && notification.user._id
      ? notification.user._id.toString()
      : notification.user?.toString();
  return owner === String(userId);
}

