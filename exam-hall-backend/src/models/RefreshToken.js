import mongoose from "mongoose";

/**
 * Why store refresh tokens at all, if they're already signed JWTs?
 * A signed JWT is valid until it expires -- there's no way to "cancel" one
 * early just by deleting it from a cookie (a stolen copy would still work).
 * By also keeping a hashed record of every issued refresh token here, logout
 * can DELETE this record, and /auth/refresh checks that a matching record
 * still exists before trusting the token -- giving us real server-side
 * revocation, which a stateless JWT alone can't provide.
 */
const refreshTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // auto-cleanup, same TTL trick as Otp
refreshTokenSchema.index({ user: 1 });

export default mongoose.model("RefreshToken", refreshTokenSchema);
