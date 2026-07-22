import { Router } from "express";
import * as navigationController from "../controllers/navigationController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

router.post("/route", requireAuth, navigationController.getRoute);
router.get("/nodes", requireAuth, navigationController.getNodes); // NEW -- lightweight list for the frontend's geofence check

export default router;
