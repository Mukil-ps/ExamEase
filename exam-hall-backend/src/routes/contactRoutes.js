import { Router } from "express";
import { submitContact } from "../controllers/contactController.js";

const router = Router();
router.post("/", submitContact); // no auth middleware -- public page, submitted before login

export default router;
