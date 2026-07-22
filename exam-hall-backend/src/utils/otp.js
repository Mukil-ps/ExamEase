import crypto from "crypto";

/** Generates a 6-digit numeric code, e.g. "483920". */
export function generateOtp() {
  return crypto.randomInt(100000, 999999).toString();
}

/** Same hashing approach as refresh tokens -- never store the raw OTP,
 *  so a leaked database alone never reveals valid codes. */
export function hashOtp(code) {
  return crypto.createHash("sha256").update(code).digest("hex");
}
