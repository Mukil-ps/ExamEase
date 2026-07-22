import { Router } from "express";
import * as notificationController from "../controllers/notificationController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

// NEW -- no requireRole here on purpose: students, reps, AND staff all
// receive notifications, so any logged-in user can read their own.
router.use(requireAuth);

router.get("/", notificationController.getMyNotifications);
router.put("/:id/read", notificationController.markAsRead);
router.put("/read-all", notificationController.markAllAsRead);

export default router;
