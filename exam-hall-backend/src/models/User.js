import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { PASSWORD_REGEX } from "../utils/validators.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    rollNo: { type: String, unique: true, sparse: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["student", "rep", "staff"], required: true, default: "student" },

    department: { type: String, trim: true },
    category: { type: String, enum: ["Regular", "Self-supporting"] },
    // FIX -- uppercase + trim at the schema level, so "b" and "B" (or
    // " B") are always stored identically. This is what makes the
    // department+section+category exact-match filter in
    // studentController.getDashboard/getTimetable actually work reliably,
    // regardless of whether a value came from Register.jsx, ManageUsers.jsx,
    // or an old record from before this fix.
    section: { type: String, trim: true, uppercase: true },
    phone: { type: String, trim: true },

    // NEW -- student/rep only. Bumped by staff's "advance semester" action
    // at the start of each new term, never editable by the student directly
    // (enforced in studentController.js's EDITABLE_FIELDS whitelist).
    semester: { type: Number, default: 1, min: 1, max: 8 },

    // NEW -- staff-only profile fields
    qualification: { type: String, trim: true },      // e.g. "Dr.", "Prof.", "Mr.", "Ms."
    designation: { type: String, trim: true },          // e.g. "Assistant Professor"
    yearsOfExperience: { type: Number },
    profilePicUrl: { type: String },

    // NEW -- true right after staff creates a new staff account with a
    // temporary password; the frontend can use this to force a password
    // change prompt on first login (not yet wired into the UI -- the
    // backend field and generation logic are ready for when you build that).
    mustChangePassword: { type: Boolean, default: false },

    // NEW -- staff-only. Only an "admin" staff member can add/edit/remove
    // halls (see requireAdmin in middleware/roleMiddleware.js and
    // staffRoutes.js) -- every other staff account can still VIEW halls
    // (they need the list for Allocate Exams), just not manage them.
    isAdmin: { type: Boolean, default: false },

    isVerified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

userSchema.index({ role: 1 });

userSchema.methods.comparePassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

userSchema.statics.hashPassword = async function (plainPassword) {
  if (!PASSWORD_REGEX.test(plainPassword)) {
    const err = new Error(
      "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character."
    );
    err.status = 400;
    throw err;
  }
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plainPassword, salt);
};

userSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.passwordHash;
    return ret;
  },
});

export default mongoose.model("User", userSchema);
