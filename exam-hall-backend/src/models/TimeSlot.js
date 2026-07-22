import mongoose from "mongoose";

/**
 * NEW -- staff-managed exam time sessions, replacing the old hardcoded
 * TIME_SLOTS array that lived separately in AllocateExams.jsx and
 * rep/Dashboard.jsx (and was stuck in raw 24-hour "09:00-11:00" form).
 *
 * `startTime`/`endTime` are stored as 24-hour "HH:MM" strings -- easy to
 * validate and sort. The 12-hour AM/PM display ("9:00 AM - 11:00 AM") is
 * generated on the frontend from these two fields, so the clock format
 * shown to staff/reps is never tied to how it's stored.
 *
 * `label` is a short name staff pick for the session, e.g. "Forenoon" or
 * "Session 1" -- shown together with the formatted time range everywhere
 * a time slot is selected.
 */
const timeSlotSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):([0-5]\d)$/ }, // "HH:MM", 24-hour
    endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):([0-5]\d)$/ },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export default mongoose.model("TimeSlot", timeSlotSchema);
