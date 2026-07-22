import jwt from "jsonwebtoken";
import crypto from "crypto";
import RefreshToken from "../models/RefreshToken.js";

/**
 * ACCESS TOKEN: short-lived (15 min), signed with its own secret. This is
 * what authMiddleware checks on every request to a protected route. Short
 * lifetime means if one is ever stolen, the window of usefulness is tiny.
 */
export function signAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRES || "15m" }
  );
}

/**
 * REFRESH TOKEN: long-lived (7 days), signed with a DIFFERENT secret than
 * the access token (so leaking one secret doesn't compromise both token
 * types). Used only to silently obtain a new access token via /auth/refresh.
 * We also store a hash of it in the database (see saveRefreshToken) so it
 * can be revoked server-side on logout.
 */
export function signRefreshToken(user) {
  return jwt.sign(
    { sub: user._id.toString() },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRES || "7d" }
  );
}

/** SHA-256 hash of the refresh token, so the raw token never sits in the database
 *  (same principle as password hashing -- if the DB ever leaked, the tokens
 *  inside it would be useless to an attacker without also having the JWT secret). */
export function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function saveRefreshToken(userId, token) {
  const decoded = jwt.decode(token);
  await RefreshToken.create({
    user: userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(decoded.exp * 1000), // JWT exp is in seconds, Date wants milliseconds
  });
}

/**
 * Both tokens are set as httpOnly cookies -- JavaScript on the frontend
 * can never read either one directly (this is what protects them from
 * XSS). `withCredentials: true` on the frontend's axios instance is what
 * makes the browser actually send these cookies back on every request.
 */
export function setAuthCookies(res, accessToken, refreshToken) {
  const isProd = process.env.NODE_ENV === "production";

  res.cookie("accessToken", accessToken, {
    httpOnly: true,
    secure: isProd,       // only sent over HTTPS in production
    sameSite: "lax",
    maxAge: 15 * 60 * 1000, // 15 minutes, matches ACCESS_TOKEN_EXPIRES
  });

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: "/api/auth/refresh", // only sent back on the refresh endpoint itself -- extra containment
  });
}

export function clearAuthCookies(res) {
  res.clearCookie("accessToken");
  res.clearCookie("refreshToken", { path: "/api/auth/refresh" });
}
