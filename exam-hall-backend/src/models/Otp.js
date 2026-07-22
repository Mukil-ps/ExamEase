import mongoose from "mongoose";

const otpSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true },
    codeHash: { type: String, required: true }, // OTP is hashed, never stored as plain text
    purpose: { type: String, enum: ["register", "reset-password"], required: true },
    attempts: { type: Number, default: 0 }, // used to rate-limit guesses at THIS specific code
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

/**
 * TTL (time-to-live) index. MongoDB runs a background task roughly every
 * 60 seconds that deletes any document whose `expiresAt` has passed --
 * `expireAfterSeconds: 0` means "expire exactly at the timestamp stored in
 * the field itself", rather than a fixed number of seconds after creation.
 * This means expired OTPs clean themselves up automatically -- no cron job,
 * no manual cleanup script needed.
 */
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("Otp", otpSchema);
