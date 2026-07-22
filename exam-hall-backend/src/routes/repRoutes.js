import { Router } from "express";
import * as repController from "../controllers/repController.js";
import * as studentController from "../controllers/studentController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/roleMiddleware.js";

const router = Router();

router.use(requireAuth, requireRole("rep"));

// The ad-hoc CA/internal hall-booking tool
router.get("/halls/available", repController.getAvailableHalls);
router.post("/bookings", repController.createBooking);
router.get("/bookings", repController.getMyBookings);
router.delete("/bookings/:id", repController.cancelBooking);

// NEW -- final-exam hall requests sent by staff (Allocate Exams -> Assign rep)
router.get("/hall-requests", repController.getHallRequests);
router.post("/hall-requests/:id/suggest", repController.suggestHallForRequest);
router.post("/hall-requests/:id/book", repController.bookHallForRequest);

/**
 * A rep's OWN exam schedule, timetable, and profile editing reuse the
 * SAME functions as the student controller (a rep is a student first).
 * Mounting them here too, under /api/rep/..., means the frontend can
 * call either /api/student/... or /api/rep/... and get identical
 * behavior -- we use /api/rep/... paths from the rep's pages for clarity.
 */
router.get("/dashboard", studentController.getDashboard);
router.get("/timetable", studentController.getTimetable);
router.put("/profile", studentController.updateProfile);

export default router;
