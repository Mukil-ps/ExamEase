import crypto from "crypto";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Otp from "../models/Otp.js";
import RefreshToken from "../models/RefreshToken.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { isValidEmail } from "../utils/validators.js";
import { generateOtp, hashOtp } from "../utils/otp.js";
import { sendEmail, otpEmailTemplate } from "../utils/sendEmail.js";
import {
  signAccessToken,
  signRefreshToken,
  saveRefreshToken,
  hashToken,
  setAuthCookies,
  clearAuthCookies,
} from "../utils/tokens.js";

/** GET /api/auth/email-available?email=... */
export const checkEmailAvailable = asyncHandler(async (req, res) => {
  const { email } = req.query;
  if (!isValidEmail(email)) return res.status(400).json({ message: "Invalid email." });

  const existing = await User.findOne({ email: email.toLowerCase() });
  res.json({ available: !existing });
});

/** POST /api/auth/register/send-otp   (rate-limited: see otpLimiter on the route) */
export const sendRegisterOtp = asyncHandler(async (req, res) => {
  // NEW -- section and category, required now (see the FIX note on
  // Register.jsx for why: without these, a student's dashboard could
  // never match a published exam).
  const { name, rollNo, department, section, category, email, password } = req.body;

  if (!name || !rollNo || !department || !section || !category || !email || !password) {
    return res.status(400).json({ message: "All fields are required." });
  }
  if (!isValidEmail(email)) return res.status(400).json({ message: "Invalid email." });

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) return res.status(409).json({ message: "This email is already registered." });

  // Validate password strength NOW, before sending an OTP for a password
  // that would fail anyway at account-creation time.
  await User.hashPassword(password); // throws if weak -- asyncHandler forwards it to errorHandler

  const code = generateOtp();
  await Otp.findOneAndDelete({ email: email.toLowerCase(), purpose: "register" }); // clear any old code
  await Otp.create({
    email: email.toLowerCase(),
    codeHash: hashOtp(code),
    purpose: "register",
    expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes
  });

  await sendEmail({ to: email, subject: "Your ExamEase verification code", html: otpEmailTemplate(code) });

  // Stash the pending registration details in a short-lived signed token
  // returned to the frontend, instead of a server session -- keeps this
  // endpoint stateless between send-otp and verify-otp.
  const pendingToken = jwt.sign(
    { name, rollNo, department, section, category, email: email.toLowerCase(), password }, // NEW -- section, category
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: "10m" }
  );

  res.json({ message: "Verification code sent.", pendingToken });
});

/** POST /api/auth/register/verify-otp */
export const verifyRegisterOtp = asyncHandler(async (req, res) => {
  const { email, otp, pendingToken } = req.body;
  if (!email || !otp || !pendingToken) {
    return res.status(400).json({ message: "Missing verification details." });
  }

  let pending;
  try {
    pending = jwt.verify(pendingToken, process.env.ACCESS_TOKEN_SECRET);
  } catch {
    return res.status(400).json({ message: "This session expired. Please register again." });
  }

  const record = await Otp.findOne({ email: email.toLowerCase(), purpose: "register" });
  if (!record) return res.status(400).json({ message: "Code expired or not found. Request a new one." });

  if (record.attempts >= 5) {
    return res.status(429).json({ message: "Too many incorrect attempts. Request a new code." });
  }

  if (hashOtp(otp) !== record.codeHash) {
    record.attempts += 1;
    await record.save();
    return res.status(400).json({ message: "Incorrect code." });
  }

  const passwordHash = await User.hashPassword(pending.password);
  const user = await User.create({
    name: pending.name,
    rollNo: pending.rollNo,
    department: pending.department,
    section: pending.section, // NEW
    category: pending.category, // NEW
    email: pending.email,
    passwordHash,
    role: "student", // registration ALWAYS creates a student -- staff/rep are provisioned separately
    isVerified: true,
  });

  await Otp.deleteOne({ _id: record._id });

  res.status(201).json({ message: "Account created.", user });
});

/** POST /api/auth/login   (rate-limited: see loginLimiter on the route) */
export const login = asyncHandler(async (req, res) => {
  const { identifier, password } = req.body;
  if (!identifier || !password) {
    return res.status(400).json({ message: "Both fields are required." });
  }

  // identifier can be an email OR a roll number -- check both fields.
  const user = await User.findOne({
    $or: [{ email: identifier.toLowerCase() }, { rollNo: identifier }],
  });

  // Deliberately the SAME error message whether the user doesn't exist or
  // the password is wrong -- confirming "that account doesn't exist" would
  // let an attacker enumerate valid emails/roll numbers one guess at a time.
  const genericError = { message: "Invalid credentials." };
  if (!user) return res.status(401).json(genericError);

  const matches = await user.comparePassword(password);
  if (!matches) return res.status(401).json(genericError);

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  await saveRefreshToken(user._id, refreshToken);
  setAuthCookies(res, accessToken, refreshToken);

  res.json({ user });
});

/** POST /api/auth/refresh -- called automatically by axios when an access token expires */
export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) return res.status(401).json({ message: "Not authenticated." });

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
  } catch {
    return res.status(401).json({ message: "Session expired. Please log in again." });
  }

  // Confirm this exact token hasn't been revoked (logout deletes its record).
  const record = await RefreshToken.findOne({ user: decoded.sub, tokenHash: hashToken(token) });
  if (!record) return res.status(401).json({ message: "Session expired. Please log in again." });

  const user = await User.findById(decoded.sub);
  if (!user) return res.status(401).json({ message: "Account no longer exists." });

  // Rotate: delete the old refresh token record and issue a brand new one.
  // This limits how long a stolen refresh token stays useful even if it
  // somehow leaked, since using it once invalidates it.
  await RefreshToken.deleteOne({ _id: record._id });
  const newAccessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user);
  await saveRefreshToken(user._id, newRefreshToken);
  setAuthCookies(res, newAccessToken, newRefreshToken);

  res.json({ user });
});

/** GET /api/auth/me */
export const me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(401).json({ message: "Not authenticated." });
  res.json({ user });
});

/** POST /api/auth/logout */
export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (token) {
    await RefreshToken.deleteOne({ tokenHash: hashToken(token) }); // revoke server-side
  }
  clearAuthCookies(res);
  res.json({ message: "Logged out." });
});

/** POST /api/auth/forgot-password   (rate-limited) */
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ message: "Email is required." });

  const user = await User.findOne({ email: email.toLowerCase() });

  if (user) {
    const rawToken = crypto.randomBytes(32).toString("hex");
    await Otp.findOneAndDelete({ email: user.email, purpose: "reset-password" });
    await Otp.create({
      email: user.email,
      codeHash: hashOtp(rawToken),
      purpose: "reset-password",
      expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 minutes
    });

    const resetLink = `${process.env.CLIENT_URL}/reset-password?token=${rawToken}&email=${encodeURIComponent(user.email)}`;
    await sendEmail({
      to: user.email,
      subject: "Reset your ExamEase password",
      html: `<p>Click the link below to reset your password. This link expires in 15 minutes.</p><a href="${resetLink}">${resetLink}</a>`,
    });
  }

  // SAME response whether or not the email exists -- see note in ForgotPassword.jsx
  // on the frontend for why this matters (prevents email enumeration).
  res.json({ message: "If that email is registered, a reset link is on its way." });
});

/** POST /api/auth/reset-password */
export const resetPassword = asyncHandler(async (req, res) => {
  const { email, token, password } = req.body;
  if (!email || !token || !password) {
    return res.status(400).json({ message: "Missing required fields." });
  }

  const record = await Otp.findOne({ email: email.toLowerCase(), purpose: "reset-password" });
  if (!record || hashOtp(token) !== record.codeHash) {
    return res.status(400).json({ message: "This reset link is invalid or expired." });
  }

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) return res.status(400).json({ message: "This reset link is invalid or expired." });

  user.passwordHash = await User.hashPassword(password); // throws if the new password is weak
  await user.save();
  await Otp.deleteOne({ _id: record._id });

  // Force re-login everywhere by revoking every existing refresh token for
  // this user -- a real security best practice after a password change,
  // in case the OLD password had already been compromised somewhere.
  await RefreshToken.deleteMany({ user: user._id });

  res.json({ message: "Password updated. Please log in with your new password." });
});
