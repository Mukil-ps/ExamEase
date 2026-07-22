import { Router } from "express";
import * as staffController from "../controllers/staffController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { requireRole, requireAdmin } from "../middleware/roleMiddleware.js"; // NEW -- requireAdmin

const router = Router();

router.use(requireAuth, requireRole("staff"));

router.get("/dashboard", staffController.getDashboard);
// NEW -- viewing halls stays open to every staff member (Allocate Exams
// needs the list); only ADDING/EDITING a hall is admin-only now.
router.get("/halls", staffController.getHalls);
router.post("/halls", requireAdmin, staffController.createHall);
router.put("/halls/:id", requireAdmin, staffController.updateHall);

// Allocate Exams -- create + list, then the incharge-request and
// hall-request workflows that replace the old direct-assignment flow.
router.get("/allocate", staffController.listAllocations);
router.post("/allocate", staffController.allocateExam);
router.post("/allocate/:id/assign-incharge", staffController.assignIncharge);
router.post("/allocate/:id/assign-rep", staffController.assignRep);
router.post("/allocate/:id/approve-hall", staffController.approveHallBooking);
router.post("/allocate/:id/reject-hall", staffController.rejectHallBooking);
router.post("/allocate/:id/publish", staffController.publishExam); // NEW -- explicit publish, replaces auto-publish
router.put("/allocate/:id/change-hall", staffController.changeHallLastMinute); // last-minute hall change

// In-app incharge accept/reject inbox (for whichever staff member was asked)
router.get("/incharge-requests", staffController.getInchargeRequests);
router.post("/incharge-requests/:id/respond", staffController.respondInchargeRequest);

// Searchable staff/rep lookups -- backs the assignment dropdowns (no more "type an email")
router.get("/users/staff", staffController.listStaffAccounts);
router.get("/users/reps", staffController.listReps);
router.post("/users/promote-rep", staffController.promoteToRep);
router.post("/users/invite-staff", staffController.inviteStaff);

router.post("/advance-semester", staffController.advanceSemester);
router.put("/profile", staffController.updateOwnProfile);

// NEW -- a staff member's own schedule: exams where THEY are the
// confirmed incharge (inChargeStatus: "Accepted").
router.get("/my-schedule", staffController.getMySchedule);

// NEW -- staff-editable exam time sessions (create/delete). Reading the
// list is available to every role at GET /api/halls/timeslots instead.
router.get("/timeslots", staffController.listTimeSlots);
router.post("/timeslots", staffController.createTimeSlot);
router.delete("/timeslots/:id", staffController.deleteTimeSlot);

export default router;
