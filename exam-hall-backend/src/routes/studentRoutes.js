import { Router } from "express";
import * as studentController from "../controllers/studentController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/roleMiddleware.js";

const router = Router();

// requireAuth confirms a valid session; requireRole confirms it's a
// student OR a rep (reps are students too, and use these same endpoints
// for their own personal exam info -- see MyExam.jsx on the frontend).
router.use(requireAuth, requireRole("student", "rep"));

router.get("/dashboard", studentController.getDashboard);
router.get("/timetable", studentController.getTimetable);
router.get("/seat", studentController.getSeat);
router.put("/profile", studentController.updateProfile);

export default router;
