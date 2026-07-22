import axios from "axios";
import Hall from "../models/Hall.js";
import Booking from "../models/Booking.js";
import Timetable from "../models/Timetable.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { notify } from "./notificationController.js"; // NEW
import { isSlotInPast } from "../utils/timeSlotGuard.js"; // NEW

/**
 * A hall counts as free for a given date+timeSlot if it's neither an
 * active ad-hoc Booking NOR already the confirmed/pending hall on another
 * Timetable entry for that same date+timeSlot. Both collections have to
 * be checked since CA/internal bookings and final-exam hall assignments
 * live separately.
 */
async function getFreeHallIds(date, timeSlot, excludeTimetableId) {
  const [bookings, timetableClashes] = await Promise.all([
    Booking.find({ date: new Date(date), timeSlot, status: { $ne: "Cancelled" } }).select("hall"),
    Timetable.find({
      _id: { $ne: excludeTimetableId },
      date: new Date(date),
      timeSlot,
      hall: { $ne: null },
      hallStatus: { $in: ["AwaitingApproval", "Confirmed"] },
    }).select("hall"),
  ]);
  const taken = new Set([...bookings, ...timetableClashes].map((b) => String(b.hall)));
  return taken;
}

/** GET /api/rep/halls/available?date=...&block=...&timeSlot=... -- the ad-hoc CA/internal booking tool */
export const getAvailableHalls = asyncHandler(async (req, res) => {
  const { date, block, timeSlot } = req.query;

  const hallFilter = { active: true };
  if (block) hallFilter.block = block;
  const halls = await Hall.find(hallFilter).sort({ name: 1 });

  const bookings = date
    ? await Booking.find({ date: new Date(date), status: { $ne: "Cancelled" } }).populate("bookedBy")
    : [];
  const bookedHallIds = new Map(bookings.map((b) => [b.hall.toString(), b]));

  let myBookingForSlot = null;
  if (date && timeSlot) {
    const mine = await Booking.findOne({
      bookedBy: req.user.id,
      date: new Date(date),
      timeSlot,
      status: { $ne: "Cancelled" },
    }).populate("hall");
    if (mine) myBookingForSlot = mine.hall?.name;
  }

  res.json({
    halls: halls.map((h) => {
      const booking = bookedHallIds.get(h._id.toString());
      return {
        id: h._id, name: h.name, block: h.block, floor: h.floor, capacity: h.capacity,
        free: !booking, bookedBy: booking?.bookedBy?.name,
      };
    }),
    myBookingForSlot,
  });
});

/** POST /api/rep/bookings -- a rep can only book ONE hall per date+timeSlot, enforced server-side */
export const createBooking = asyncHandler(async (req, res) => {
  const { hallId, date, timeSlot, purpose } = req.body;
  if (!hallId || !date || !timeSlot) {
    return res.status(400).json({ message: "Hall, date, and time slot are required." });
  }

  // NEW -- can't book a session for today that's already started/ended,
  // e.g. it's 6 PM and the request is for a slot that ran 1:30-4:30 PM.
  if (isSlotInPast(date, timeSlot)) {
    return res.status(400).json({ message: "That date/time has already passed. Pick a current or future session." });
  }

  const existing = await Booking.findOne({
    bookedBy: req.user.id,
    date: new Date(date),
    timeSlot,
    status: { $ne: "Cancelled" },
  }).populate("hall");

  if (existing) {
    return res.status(409).json({
      message: `You've already booked ${existing.hall?.name} for this date and time slot. Cancel that booking first if you need a different hall.`,
    });
  }

  const booking = await Booking.create({
    hall: hallId, date: new Date(date), timeSlot,
    purpose: purpose || "CA / Internal exam", bookedBy: req.user.id, status: "Upcoming",
  });

  res.status(201).json({ booking });
});

/** GET /api/rep/bookings?date=... */
/**
 * FIX -- this used to ONLY show ad-hoc CA/internal bookings (the Booking
 * model). A hall a rep booked through a staff-assigned "Hall request" for
 * a final exam (bookHallForRequest, below) never showed up here at all --
 * it only lived on the Timetable entry itself, with no way to see it from
 * "My bookings." Now both sources are merged into one list, newest first,
 * tagged with `source` so the frontend knows the exam-request ones can't
 * be cancelled the same way an ad-hoc booking can (that hall came from a
 * staff-driven workflow -- rejecting it happens through staff's Allocate
 * Exams "Reject" action, not by the rep cancelling here).
 */
export const getMyBookings = asyncHandler(async (req, res) => {
  const filter = { bookedBy: req.user.id };
  if (req.query.date) filter.date = new Date(req.query.date);

  const adHocBookings = await Booking.find(filter).sort({ date: -1 }).populate("hall");

  // NEW -- exam-request-driven hall bookings: any exam assigned to this
  // rep where they've actually booked a hall (hallStatus is past
  // "AwaitingHall" -- i.e. they picked one, whether or not staff has
  // approved it yet).
  const examRequestFilter = {
    assignedRep: req.user.id,
    hallStatus: { $in: ["AwaitingApproval", "Confirmed"] },
  };
  if (req.query.date) examRequestFilter.date = new Date(req.query.date);
  const examRequestBookings = await Timetable.find(examRequestFilter).sort({ date: -1 }).populate("hall");

  const merged = [
    ...adHocBookings.map((b) => ({
      id: b._id,
      hall: b.hall?.name,
      date: b.date.toDateString(),
      purpose: b.purpose,
      status: b.status,
      source: "adHoc", // can be cancelled via DELETE /api/rep/bookings/:id
    })),
    ...examRequestBookings.map((t) => ({
      id: t._id,
      hall: t.hall?.name,
      date: t.date.toDateString(),
      purpose: `${t.subject} (${t.examType}) -- final exam hall request`,
      status: t.hallStatus === "Confirmed" ? "Confirmed" : "Awaiting staff approval",
      source: "examRequest", // NOT cancellable here -- see comment above
    })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  res.json({ bookings: merged });
});

/** DELETE /api/rep/bookings/:id */
export const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, bookedBy: req.user.id });
  if (!booking) return res.status(404).json({ message: "Booking not found." });
  booking.status = "Cancelled";
  await booking.save();
  res.json({ message: "Booking cancelled." });
});

/**
 * ---------------------------------------------------------------------
 * Final-exam hall requests -- what staff's "Assign rep" action in
 * Allocate Exams sends to this rep.
 * ---------------------------------------------------------------------
 */

/** GET /api/rep/hall-requests -- exams staff has assigned to ME, still needing a hall booked */
export const getHallRequests = asyncHandler(async (req, res) => {
  const requests = await Timetable.find({ assignedRep: req.user.id, hallStatus: "AwaitingHall" }).sort({
    date: 1,
  });
  res.json({
    requests: requests.map((t) => ({
      id: t._id,
      subject: t.subject,
      examType: t.examType, // NEW
      department: t.department,
      section: t.section,
      date: t.date.toDateString(),
      timeSlot: t.timeSlot,
      registeredStrength: t.registeredStrength,
    })),
  });
});

/**
 * POST /api/rep/hall-requests/:id/suggest
 * NEW ML LOGIC: predicts attendance from registeredStrength, then ranks
 * only halls that are genuinely FREE for this exact date+timeSlot (checked
 * against both ad-hoc Bookings and other Timetable entries) -- the old
 * staff-side version only checked capacity, never real-time availability.
 */
export const suggestHallForRequest = asyncHandler(async (req, res) => {
  const entry = await Timetable.findById(req.params.id);
  if (!entry) return res.status(404).json({ message: "Request not found." });
  if (String(entry.assignedRep) !== String(req.user.id)) {
    return res.status(403).json({ message: "This hall request wasn't assigned to you." });
  }

  let predictedAttendance = entry.registeredStrength;
  try {
    const mlRes = await axios.post(`${process.env.ML_SERVICE_URL}/predict-attendance`, {
      registeredStrength: entry.registeredStrength,
    });
    predictedAttendance = mlRes.data.predictedAttendance;
  } catch (err) {
    console.error("ML service unavailable, falling back to registered strength:", err.message);
  }

  const takenHallIds = await getFreeHallIds(entry.date, entry.timeSlot, entry._id);
  const candidateHalls = await Hall.find({ active: true, capacity: { $gte: predictedAttendance } }).sort({
    capacity: 1,
  });
  const freeHalls = candidateHalls.filter((h) => !takenHallIds.has(String(h._id))).slice(0, 5);

  res.json({
    predictedAttendance,
    suggestions: freeHalls.map((h, i) => ({
      id: h._id,
      name: h.name,
      block: h.block,
      capacity: h.capacity,
      mlSuggested: i === 0,
      reason:
        i === 0
          ? `ML predicts ~${predictedAttendance} attending, best fit among free halls with ${h.capacity} seats`
          : `Free, ${h.capacity} seats available`,
    })),
  });
});

/**
 * POST /api/rep/hall-requests/:id/book   Body: { hallId }
 * Books the hall, then sends it back to staff for approval -- it does NOT
 * publish immediately (see staffController.approveHallBooking).
 */
export const bookHallForRequest = asyncHandler(async (req, res) => {
  const { hallId } = req.body;
  if (!hallId) return res.status(400).json({ message: "Select a hall." });

  const entry = await Timetable.findById(req.params.id);
  if (!entry) return res.status(404).json({ message: "Request not found." });
  if (String(entry.assignedRep) !== String(req.user.id)) {
    return res.status(403).json({ message: "This hall request wasn't assigned to you." });
  }
  if (entry.hallStatus !== "AwaitingHall") {
    return res.status(400).json({ message: "This exam isn't awaiting a hall booking." });
  }

  const takenHallIds = await getFreeHallIds(entry.date, entry.timeSlot, entry._id);
  if (takenHallIds.has(String(hallId))) {
    return res.status(409).json({ message: "That hall was just taken for this date and time slot. Pick another." });
  }

  entry.hall = hallId;
  entry.hallStatus = "AwaitingApproval";
  await entry.save();

  // NEW -- let the staff member who created this exam know a hall is waiting on their approval
  if (entry.createdBy) {
    const hall = await Hall.findById(hallId);
    await notify({
      user: entry.createdBy,
      title: "Hall booked, awaiting your approval",
      message: `A hall (${hall?.name || "a hall"}) was booked for ${entry.subject} on ${entry.date.toDateString()} -- approve it in Allocate Exams.`,
      type: "HallAwaitingApproval",
      relatedTimetable: entry._id,
    });
  }

  res.json({ message: "Hall booked. Sent to staff for final approval.", entry });
});
