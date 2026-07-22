import { Router } from "express";
import Hall from "../models/Hall.js";
import TimeSlot from "../models/TimeSlot.js"; // NEW
import { requireAuth } from "../middleware/authMiddleware.js";
import { asyncHandler } from "../middleware/errorHandler.js";

const router = Router();

// Any logged-in role can read the hall list (students need it for the
// Navigate dropdown) -- no requireRole restriction here, just requireAuth.
router.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const halls = await Hall.find({ active: true }).sort({ name: 1 });
    res.json({ halls: halls.map((h) => ({ id: h._id, name: h.name, block: h.block })) });
  })
);

// NEW -- read-only time-session list, shared by staff (Allocate Exams)
// and reps (ad-hoc CA/internal booking + final-exam hall requests).
// Creating/deleting sessions stays staff-only, under /api/staff/timeslots.
router.get(
  "/timeslots",
  requireAuth,
  asyncHandler(async (req, res) => {
    const timeSlots = await TimeSlot.find().sort({ startTime: 1 });
    res.json({ timeSlots });
  })
);

export default router;
