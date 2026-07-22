import { Router } from "express";
import * as authController from "../controllers/authController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { otpLimiter, loginLimiter, forgotPasswordLimiter } from "../middleware/rateLimiters.js";

const router = Router();

router.get("/email-available", authController.checkEmailAvailable);

// otpLimiter sits BEFORE the controller -- if the limit is exceeded, the
// controller function never even runs, express-rate-limit responds directly.
router.post("/register/send-otp", otpLimiter, authController.sendRegisterOtp);
router.post("/register/verify-otp", authController.verifyRegisterOtp);

router.post("/login", loginLimiter, authController.login);
router.post("/refresh", authController.refresh);
router.post("/logout", authController.logout);
router.get("/me", requireAuth, authController.me);

router.post("/forgot-password", forgotPasswordLimiter, authController.forgotPassword);
router.post("/reset-password", authController.resetPassword);

export default router;
