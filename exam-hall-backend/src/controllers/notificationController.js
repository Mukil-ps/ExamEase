import Notification from "../models/Notification.js";
import { asyncHandler } from "../middleware/errorHandler.js";

/**
 * NEW -- small helper other controllers call to create a notification.
 * Not a route handler itself; imported directly by staffController.js and
 * repController.js wherever an event needs to notify someone.
 * Deliberately swallows its own errors: a failed notification should
 * never break the actual action (assigning an incharge, approving a hall,
 * etc.) that triggered it.
 */
export async function notify({ user, title, message, type, relatedTimetable }) {
  try {
    await Notification.create({ user, title, message, type, relatedTimetable });
  } catch (err) {
    console.error("Failed to create notification:", err.message);
  }
}

/** GET /api/notifications -- latest 30 for the logged-in user, newest first, plus an unread count */
export const getMyNotifications = asyncHandler(async (req, res) => {
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(30),
    Notification.countDocuments({ user: req.user.id, read: false }),
  ]);

  res.json({
    notifications: notifications.map((n) => ({
      id: n._id,
      title: n.title,
      message: n.message,
      type: n.type,
      read: n.read,
      createdAt: n.createdAt,
    })),
    unreadCount,
  });
});

/** PUT /api/notifications/:id/read */
export const markAsRead = asyncHandler(async (req, res) => {
  await Notification.updateOne({ _id: req.params.id, user: req.user.id }, { read: true });
  res.json({ message: "Marked as read." });
});

/** PUT /api/notifications/read-all */
export const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user.id, read: false }, { read: true });
  res.json({ message: "All notifications marked as read." });
});
