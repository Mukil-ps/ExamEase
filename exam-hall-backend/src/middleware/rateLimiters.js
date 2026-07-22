import rateLimit from "express-rate-limit";

/**
 * Three separate limiters, each tuned to the specific abuse it prevents.
 * All key off IP address by default (express-rate-limit's built-in behavior).
 */

// Prevents spamming someone's inbox with OTP requests, and prevents a bot
// from mass-triggering OTP emails as a cheap denial-of-service against SMTP.
export const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 3,                   // 3 requests per window
  message: { message: "Too many code requests. Please wait a few minutes and try again." },
  standardHeaders: true,
  legacyHeaders: false,
});

// Prevents brute-forcing a password by trying many combinations quickly.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,                   // 5 attempts per window
  message: { message: "Too many login attempts. Please try again in 15 minutes." },
  standardHeaders: true,
  legacyHeaders: false,
});

// Slightly looser than login, but still capped -- stops the forgot-password
// form from being used to spam a specific email address with reset links.
export const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { message: "Too many requests. Please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});
