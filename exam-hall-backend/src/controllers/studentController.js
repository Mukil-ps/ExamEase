import User from "../models/User.js";
import Timetable from "../models/Timetable.js";
import SeatAssignment from "../models/SeatAssignment.js";
import { asyncHandler } from "../middleware/errorHandler.js";

/**
 * FIX -- an earlier round made User.section/Timetable.section uppercase
 * automatically, but that schema-level `uppercase: true` setter ONLY
 * applies to documents saved AFTER that change went live. Any account or
 * exam already sitting in your database from before that fix keeps
 * whatever casing it already had (e.g. a student registered with section
 * "b" while an exam was created with section "B") -- a schema change
 * can never retroactively rewrite rows that already exist.
 *
 * This helper makes the QUERY itself case-insensitive (and trims
 * whitespace), so matching works correctly regardless of what's already
 * sitting in the database, old data included -- not just newly created
 * records. escapeRegex keeps a value like "A+" from being interpreted as
 * regex syntax.
 */
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function exactCaseInsensitive(value) {
  if (!value) return value; // leave undefined/empty alone -- don't turn "no value" into "matches everything"
  return { $regex: `^${escapeRegex(String(value).trim())}$`, $options: "i" };
}

/** GET /api/student/dashboard */
export const getDashboard = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);

  // NEW -- an account created before section/category became required
  // (see Register.jsx's fix) would have these unset. Rather than run an
  // ambiguous query with an undefined filter value, fail clearly: no
  // exams can ever correctly match an incomplete profile.
  if (!user.department || !user.section || !user.category) {
    return res.json({
      nextExam: null,
      upcoming: [],
      profileIncomplete: true, // NEW -- frontend can use this to prompt "ask staff to fix your profile"
    });
  }

  const filter = {
    department: exactCaseInsensitive(user.department), // FIX -- was a plain exact match, see comment above
    section: exactCaseInsensitive(user.section),
    category: exactCaseInsensitive(user.category),
    date: { $gte: new Date() },
    status: "Published",
  };
  const upcoming = await Timetable.find(filter).sort({ date: 1 }).populate("hall").populate("inCharge");

  let nextExam = null;
  if (upcoming[0]) {
    const exam = upcoming[0];

    const seatDoc = await SeatAssignment.findOne({
      timetable: exam._id,
      regNo: user.rollNo?.toUpperCase(),
    });

    // UPDATED: roomNo is back, but now pulls the REAL room number field
    // from the Hall document (exam.hall?.roomNo) instead of the hall's
    // display name. "Hall" still shows the friendly venue name; "Room
    // No" now shows genuinely different data.
    nextExam = {
      subject: exam.subject,
      date: exam.date.toDateString(),
      time: exam.timeSlot,
      hall: exam.hall?.name,
      hallId: exam.hall?._id,
      roomNo: exam.hall?.roomNo || "—", // NEW -- real room number, falls back to a dash if not set
      seat: seatDoc ? `Row ${seatDoc.row}, Seat ${seatDoc.seat}` : "Not assigned yet",
    };
  }

  res.json({
    nextExam,
    upcoming: upcoming.map((t) => ({
      id: t._id,
      subject: t.subject,
      date: t.date.toDateString(),
      hall: t.hall?.name,
      status: "Confirmed",
    })),
  });
});

/** GET /api/student/timetable */
export const getTimetable = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);

  // NEW -- same guard as getDashboard above.
  if (!user.department || !user.section || !user.category) {
    return res.json({ exams: [], profileIncomplete: true });
  }

  const rows = await Timetable.find({
    department: exactCaseInsensitive(user.department), // FIX -- same case-insensitive matching as getDashboard above
    section: exactCaseInsensitive(user.section),
    category: exactCaseInsensitive(user.category),
    status: "Published",
  })
    .sort({ date: 1 })
    .populate("hall")
    .populate("inCharge");

  res.json({
    exams: rows.map((t) => ({
      id: t._id,
      subject: t.subject,
      type: t.examType,
      date: t.date.toDateString(),
      time: t.timeSlot,
      hall: t.hall?.name,
      inCharge: t.inCharge?.name,
    })),
  });
});

/** GET /api/student/seat?regNo=... */
export const getSeat = asyncHandler(async (req, res) => {
  const { regNo } = req.query;
  if (!regNo) return res.status(400).json({ message: "Register number is required." });

  const normalizedRegNo = regNo.trim().toUpperCase();

  const assignment = await SeatAssignment.findOne({ regNo: normalizedRegNo })
    .sort({ createdAt: -1 })
    .populate("hall")
    .populate("timetable");

  if (!assignment) return res.status(404).json({ message: "No seat found for that register number." });

  res.json({
    subject: assignment.timetable?.subject,
    hall: assignment.hall?.name,
    row: assignment.row,
    seat: assignment.seat,
  });
});

/**
 * PUT /api/student/profile
 * UPDATED: "name" is back in the editable list per your latest spec --
 * only name and phone can change. Everything else (rollNo, department,
 * category, semester, email) stays read-only. semester is intentionally
 * NEVER in this list -- it can only change via
 * staffController.advanceSemester, triggered by staff once per term,
 * never by the student/rep themselves.
 */
const EDITABLE_FIELDS = ["name", "phone"]; // UPDATED -- name added back

export const updateProfile = asyncHandler(async (req, res) => {
  const updates = {};
  for (const field of EDITABLE_FIELDS) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }

  const user = await User.findByIdAndUpdate(req.user.id, updates, { new: true, runValidators: true });
  res.json({ user });
});
