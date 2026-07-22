import crypto from "crypto";
import Hall from "../models/Hall.js";
import Timetable from "../models/Timetable.js";
import Booking from "../models/Booking.js";
import User from "../models/User.js";
import TimeSlot from "../models/TimeSlot.js"; // NEW -- staff-editable exam sessions
import { asyncHandler } from "../middleware/errorHandler.js";
import { sendEmail } from "../utils/sendEmail.js";
import { notify } from "./notificationController.js"; // NEW -- creates in-app notifications
import { isSlotInPast } from "../utils/timeSlotGuard.js"; // NEW

/**
 * CHANGED -- this used to auto-publish (flip status to "Published") the
 * instant BOTH the incharge and the hall were confirmed. Per request,
 * that's now a manual, explicit action: this only checks whether an
 * entry IS ready to publish (both confirmed, not already published) --
 * it does NOT publish it. The actual publish only happens through the
 * new publishExam endpoint below, triggered by the exam's creator
 * clicking "Publish" in Allocate Exams.
 */
function isReadyToPublish(entry) {
  return entry.inChargeStatus === "Accepted" && entry.hallStatus === "Confirmed" && entry.status !== "Published";
}

function serializeAllocation(t) {
  return {
    id: t._id,
    subject: t.subject,
    examType: t.examType, // NEW
    department: t.department,
    section: t.section,
    category: t.category,
    date: t.date.toDateString(),
    timeSlot: t.timeSlot,
    registeredStrength: t.registeredStrength,
    status: t.status,
    readyToPublish: isReadyToPublish(t), // NEW -- backs the "Publish" button in Allocate Exams
    createdBy: t.createdBy ? String(t.createdBy) : null, // NEW -- lets the frontend show "Last-minute change" only to its creator

    inChargeStatus: t.inChargeStatus,
    inCharge: t.inCharge?.name || null,
    inChargeCandidate: t.inChargeCandidate?.name || null,

    hallStatus: t.hallStatus,
    hall: t.hall?.name || null,
    assignedRep: t.assignedRep?.name || null,
  };
}

/** GET /api/staff/dashboard */
export const getDashboard = asyncHandler(async (req, res) => {
  const totalHalls = await Hall.countDocuments({ active: true });
  const bookedToday = await Booking.countDocuments({
    date: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) },
    status: { $ne: "Cancelled" },
  });
  const pending = await Timetable.countDocuments({ status: { $ne: "Published" } });

  // CHANGED -- only THIS staff member's own created exams, not everyone's.
  // Per request: a staff member should only see/manage rep responses and
  // hall approvals for exams they personally created -- other staff can't
  // see or act on them at all (they still see incharge requests addressed
  // to THEM specifically, via inchargeRequests below, which is unrelated).
  const allocations = await Timetable.find({ createdBy: req.user.id })
    .sort({ date: -1 })
    .limit(10)
    .populate("hall")
    .populate("inCharge")
    .populate("inChargeCandidate")
    .populate("assignedRep");

  // NEW -- incharge requests addressed to ME, still awaiting my Accept/Reject
  const inchargeRequests = await Timetable.find({
    inChargeCandidate: req.user.id,
    inChargeStatus: "Pending",
  }).sort({ date: 1 });

  // CHANGED -- only hall bookings on exams I created are mine to approve/reject.
  const hallApprovals = await Timetable.find({ hallStatus: "AwaitingApproval", createdBy: req.user.id })
    .sort({ date: 1 })
    .populate("hall")
    .populate("assignedRep");

  res.json({
    stats: {
      totalHalls,
      bookedToday,
      pending,
      utilization: totalHalls ? Math.round((bookedToday / totalHalls) * 100) : 0,
    },
    allocations: allocations.map(serializeAllocation),
    inchargeRequests: inchargeRequests.map((t) => ({
      id: t._id,
      subject: t.subject,
      examType: t.examType, // NEW
      date: t.date.toDateString(),
      timeSlot: t.timeSlot,
      department: t.department,
    })),
    hallApprovals: hallApprovals.map((t) => ({
      id: t._id,
      subject: t.subject,
      date: t.date.toDateString(),
      hall: t.hall?.name,
      assignedRep: t.assignedRep?.name,
    })),
  });
});

/** GET /api/staff/halls */
export const getHalls = asyncHandler(async (req, res) => {
  const halls = await Hall.find().sort({ block: 1, name: 1 });
  res.json({ halls });
});

/** POST /api/staff/halls */
export const createHall = asyncHandler(async (req, res) => {
  const { name, block, floor, capacity, type } = req.body;
  if (!name || !block || !floor || !capacity) {
    return res.status(400).json({ message: "Name, block, floor, and capacity are required." });
  }
  const hall = await Hall.create({ name, block, floor, capacity, type });
  res.status(201).json({ hall });
});

/** PUT /api/staff/halls/:id */
export const updateHall = asyncHandler(async (req, res) => {
  const hall = await Hall.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!hall) return res.status(404).json({ message: "Hall not found." });
  res.json({ hall });
});

/**
 * ---------------------------------------------------------------------
 * Allocate Exams -- rewritten workflow
 * ---------------------------------------------------------------------
 * Staff no longer picks a hall directly. Creating an entry only records
 * WHAT is being examined (subject, date, section, expected strength).
 * The hall and the incharge are each confirmed later through their own
 * request/response flows below.
 */

/** POST /api/staff/allocate -- create a new exam entry, no hall/incharge yet */
export const allocateExam = asyncHandler(async (req, res) => {
  // NEW -- examType added: CA / CA Lab / Semester / Semester Lab
  const { subject, examType, department, section, category, students, date, timeSlot } = req.body;
  if (!subject || !department || !section || !category || !date || !timeSlot) {
    return res.status(400).json({
      message: "Subject, department, section, category, date, and time slot are required.",
    });
  }

  // NEW -- same guard as the rep's ad-hoc booking: can't create an exam
  // entry for a session today that's already passed.
  if (isSlotInPast(date, timeSlot)) {
    return res.status(400).json({ message: "That date/time has already passed. Pick a current or future session." });
  }

  const entry = await Timetable.create({
    subject,
    examType: examType || "Semester",
    department,
    section,
    category,
    date: new Date(date),
    timeSlot,
    registeredStrength: Number(students) || 0,
    status: "Pending",
    inChargeStatus: "NotAssigned",
    hallStatus: "NotRequested",
    createdBy: req.user.id, // NEW -- remembered so we know who to notify later
  });

  res.status(201).json({ entry });
});

/** GET /api/staff/allocate -- the full list for the Allocate Exams table (Subject / Exam Date / Incharge, plus hall status for actions) */
export const listAllocations = asyncHandler(async (req, res) => {
  // CHANGED -- was Timetable.find() (everyone's exams). Per request: only
  // the staff member who created an exam can see or act on it here --
  // other staff shouldn't see its rep-assignment/hall-approval state at
  // all, let alone be able to act on it. They still get their OWN
  // "Incharge requests for you" inbox separately (getInchargeRequests),
  // regardless of who created the exam that request came from.
  const entries = await Timetable.find({ createdBy: req.user.id })
    .sort({ date: -1 })
    .populate("hall")
    .populate("inCharge")
    .populate("inChargeCandidate")
    .populate("assignedRep");

  res.json({ entries: entries.map(serializeAllocation) });
});

/**
 * POST /api/staff/allocate/:id/assign-incharge   Body: { staffId }
 * Sends an IN-APP request (not email) to another staff member. Nothing is
 * confirmed yet -- inChargeStatus becomes "Pending" until that staff member
 * accepts or rejects it from their own dashboard.
 */
export const assignIncharge = asyncHandler(async (req, res) => {
  const { staffId } = req.body;
  if (!staffId) return res.status(400).json({ message: "Select a staff member." });

  const candidate = await User.findOne({ _id: staffId, role: "staff" });
  if (!candidate) return res.status(404).json({ message: "Staff account not found." });

  const entry = await Timetable.findById(req.params.id);
  if (!entry) return res.status(404).json({ message: "Exam not found." });

  // NEW -- only the staff member who created this exam can assign an
  // incharge for it. Belt-and-suspenders: listAllocations already only
  // shows a staff member their OWN exams, so the frontend can't normally
  // reach this for someone else's exam -- this is the real enforcement
  // in case of a direct API call.
  if (String(entry.createdBy) !== String(req.user.id)) {
    return res.status(403).json({ message: "Only the staff member who created this exam can assign its incharge." });
  }

  entry.inChargeCandidate = candidate._id;
  entry.inChargeStatus = "Pending";
  entry.inCharge = undefined; // any previous confirmed incharge is cleared while a new request is pending
  await entry.save();

  // NEW -- notify the candidate so it shows up in their bell + "Incharge requests for you" inbox
  await notify({
    user: candidate._id,
    title: "New incharge request",
    message: `${req.user.role === "staff" ? "A staff member" : "Someone"} asked you to be incharge for ${entry.subject} on ${entry.date.toDateString()}.`,
    type: "InchargeRequest",
    relatedTimetable: entry._id,
  });

  res.json({ message: `Incharge request sent to ${candidate.name}.`, entry });
});

/** GET /api/staff/incharge-requests -- requests addressed to ME, awaiting my Accept/Reject */
/**
 * GET /api/staff/my-schedule -- NEW
 * A staff member's own exam schedule: every exam where THEY are the
 * confirmed incharge (inChargeStatus: "Accepted"), i.e. exams they said
 * yes to from their "Incharge requests for you" inbox. Separate from
 * listAllocations, which shows every exam any staff member created --
 * this is specifically "what am I personally responsible for."
 */
export const getMySchedule = asyncHandler(async (req, res) => {
  const exams = await Timetable.find({ inCharge: req.user.id })
    .sort({ date: 1 })
    .populate("hall")
    .populate("assignedRep");

  res.json({
    exams: exams.map((t) => ({
      id: t._id,
      subject: t.subject,
      examType: t.examType,
      department: t.department,
      section: t.section,
      date: t.date.toDateString(),
      timeSlot: t.timeSlot,
      hall: t.hall?.name || null,
      hallStatus: t.hallStatus,
      assignedRep: t.assignedRep?.name || null,
      status: t.status,
    })),
  });
});

export const getInchargeRequests = asyncHandler(async (req, res) => {
  const requests = await Timetable.find({ inChargeCandidate: req.user.id, inChargeStatus: "Pending" }).sort({
    date: 1,
  });
  res.json({
    requests: requests.map((t) => ({
      id: t._id,
      subject: t.subject,
      department: t.department,
      section: t.section,
      date: t.date.toDateString(),
      timeSlot: t.timeSlot,
    })),
  });
});

/**
 * POST /api/staff/incharge-requests/:id/respond   Body: { accept: boolean }
 * Accept -> this staff member becomes the confirmed incharge.
 * Reject -> goes back to "NotAssigned" so the requesting staff can pick
 * someone else from Allocate Exams.
 */
export const respondInchargeRequest = asyncHandler(async (req, res) => {
  const { accept } = req.body;
  const entry = await Timetable.findById(req.params.id);
  if (!entry) return res.status(404).json({ message: "Request not found." });

  if (String(entry.inChargeCandidate) !== String(req.user.id) || entry.inChargeStatus !== "Pending") {
    return res.status(400).json({ message: "This request is no longer waiting on you." });
  }

  if (accept) {
    entry.inCharge = req.user.id;
    entry.inChargeStatus = "Accepted";
    entry.inChargeCandidate = undefined;
    await entry.save(); // CHANGED -- was publishIfReady(entry); publishing is now a separate, explicit step (see publishExam)
  } else {
    entry.inChargeStatus = "Rejected";
    entry.inChargeCandidate = undefined;
    await entry.save();
  }

  // NEW -- let the staff member who created the exam know either way
  if (entry.createdBy) {
    await notify({
      user: entry.createdBy,
      title: accept ? "Incharge request accepted" : "Incharge request rejected",
      message: accept
        ? `Your incharge request for ${entry.subject} on ${entry.date.toDateString()} was accepted.`
        : `Your incharge request for ${entry.subject} on ${entry.date.toDateString()} was rejected -- assign someone else.`,
      type: accept ? "InchargeAccepted" : "InchargeRejected",
      relatedTimetable: entry._id,
    });
  }

  res.json({ message: accept ? "You're now the exam incharge." : "Request rejected.", entry });
});

/**
 * POST /api/staff/allocate/:id/assign-rep   Body: { repId }
 * Sends the hall-booking request to a specific representative. The rep
 * books the hall through their own existing flow (with ML help) -- see
 * repController's getHallRequests/suggestHallForRequest/bookHallForRequest.
 */
export const assignRep = asyncHandler(async (req, res) => {
  const { repId } = req.body;
  if (!repId) return res.status(400).json({ message: "Select a representative." });

  const rep = await User.findOne({ _id: repId, role: "rep" });
  if (!rep) return res.status(404).json({ message: "Representative not found." });

  const entry = await Timetable.findById(req.params.id);
  if (!entry) return res.status(404).json({ message: "Exam not found." });

  // NEW -- same ownership rule as assignIncharge above.
  if (String(entry.createdBy) !== String(req.user.id)) {
    return res.status(403).json({ message: "Only the staff member who created this exam can assign a rep to it." });
  }

  entry.assignedRep = rep._id;
  entry.hallStatus = "AwaitingHall";
  entry.hall = undefined;
  await entry.save();

  // NEW -- notify the rep so it shows up in their "Hall requests" page
  await notify({
    user: rep._id,
    title: "New hall booking request",
    message: `Book a hall for ${entry.subject} on ${entry.date.toDateString()} (${entry.timeSlot}).`,
    type: "HallRequest",
    relatedTimetable: entry._id,
  });

  res.json({ message: `Hall booking request sent to ${rep.name}.`, entry });
});

/**
 * POST /api/staff/allocate/:id/approve-hall
 * The rep already booked a hall (hallStatus === "AwaitingApproval"); staff
 * confirms it here. CHANGED -- this used to auto-publish the entry once
 * both incharge and hall were confirmed. Now it only confirms the hall;
 * the exam's creator has to separately click "Publish" once ready (see
 * publishExam below) -- see isReadyToPublish/readyToPublish for how the
 * frontend knows when that button should appear.
 */
export const approveHallBooking = asyncHandler(async (req, res) => {
  const entry = await Timetable.findById(req.params.id);
  if (!entry) return res.status(404).json({ message: "Exam not found." });

  // NEW -- same ownership rule as assignIncharge/assignRep.
  if (String(entry.createdBy) !== String(req.user.id)) {
    return res.status(403).json({ message: "Only the staff member who created this exam can approve its hall booking." });
  }

  if (entry.hallStatus !== "AwaitingApproval") {
    return res.status(400).json({ message: "This exam has no pending hall booking to approve." });
  }

  entry.hallStatus = "Confirmed";
  await entry.save();

  // NEW -- let the rep know their booking is final
  if (entry.assignedRep) {
    await notify({
      user: entry.assignedRep,
      title: "Hall booking approved",
      message: `Your hall booking for ${entry.subject} on ${entry.date.toDateString()} was approved.`,
      type: "HallApproved",
      relatedTimetable: entry._id,
    });
  }

  res.json({ message: "Hall approved.", entry });
});

/**
 * POST /api/staff/allocate/:id/reject-hall
 * Sends it back to the rep to book a different hall -- keeps the same
 * assignedRep, just resets hallStatus so they see it as an open request again.
 */
export const rejectHallBooking = asyncHandler(async (req, res) => {
  const entry = await Timetable.findById(req.params.id);
  if (!entry) return res.status(404).json({ message: "Exam not found." });

  // NEW -- same ownership rule as the other actions.
  if (String(entry.createdBy) !== String(req.user.id)) {
    return res.status(403).json({ message: "Only the staff member who created this exam can reject its hall booking." });
  }

  if (entry.hallStatus !== "AwaitingApproval") {
    return res.status(400).json({ message: "This exam has no pending hall booking to reject." });
  }

  entry.hallStatus = "AwaitingHall";
  entry.hall = undefined;
  await entry.save();

  // NEW -- let the rep know they need to book a different hall
  if (entry.assignedRep) {
    await notify({
      user: entry.assignedRep,
      title: "Hall booking rejected",
      message: `Your hall booking for ${entry.subject} on ${entry.date.toDateString()} was rejected -- please book a different hall.`,
      type: "HallRejected",
      relatedTimetable: entry._id,
    });
  }

  res.json({ message: "Hall booking rejected. Sent back to the rep.", entry });
});

/**
 * POST /api/staff/allocate/:id/publish -- NEW
 * The explicit "make this exam visible on Student/Rep dashboards and
 * Timetable" action. Replaces the old auto-publish behavior: publishing
 * now only ever happens when the exam's creator deliberately clicks
 * "Publish" -- never automatically, even once both the incharge and hall
 * are confirmed (readyToPublish just tells the frontend when to SHOW that
 * button, it doesn't publish anything by itself).
 */
export const publishExam = asyncHandler(async (req, res) => {
  const entry = await Timetable.findById(req.params.id).populate("assignedRep").populate("inCharge");
  if (!entry) return res.status(404).json({ message: "Exam not found." });

  // NEW -- only the creator can publish, same ownership rule as every
  // other action on this exam.
  if (String(entry.createdBy) !== String(req.user.id)) {
    return res.status(403).json({ message: "Only the staff member who created this exam can publish it." });
  }

  if (entry.status === "Published") {
    return res.status(400).json({ message: "This exam is already published." });
  }
  if (entry.inChargeStatus !== "Accepted" || entry.hallStatus !== "Confirmed") {
    return res.status(400).json({
      message: "Both the incharge and the hall must be confirmed before you can publish this exam.",
    });
  }

  entry.status = "Published";
  await entry.save();

  // NEW -- let the rep and incharge know it's live now
  const recipients = [entry.assignedRep?._id, entry.inCharge?._id].filter(Boolean);
  await Promise.all(
    recipients.map((userId) =>
      notify({
        user: userId,
        title: "Exam published",
        message: `${entry.subject} on ${entry.date.toDateString()} (${entry.timeSlot}) is now published.`,
        type: "HallApproved", // reuses an existing notification type rather than adding a one-off enum value
        relatedTimetable: entry._id,
      })
    )
  );

  res.json({ message: "Exam published -- now visible on Student and Rep dashboards.", entry });
});

/**
 * PUT /api/staff/allocate/:id/change-hall   Body: { hallId }
 * Last-minute hall change on an ALREADY PUBLISHED exam. Since Student,
 * Rep, and Timetable pages all read this same Timetable document live,
 * updating `hall` here propagates to all three automatically -- no
 * separate notification step needed.
 */
export const changeHallLastMinute = asyncHandler(async (req, res) => {
  const { hallId } = req.body;
  if (!hallId) return res.status(400).json({ message: "Select a new hall." });

  const entry = await Timetable.findById(req.params.id);
  if (!entry) return res.status(404).json({ message: "Exam not found." });
  if (entry.status !== "Published") {
    return res.status(400).json({ message: "Only published exams can have a last-minute hall change." });
  }

  // NEW -- only the staff member who created this exam can make a
  // last-minute change to it. Everyone else gets a 403, and the frontend
  // hides the control entirely for them (see AllocateExams.jsx) so this
  // is a genuine security boundary, not just a UI nicety.
  if (String(entry.createdBy) !== String(req.user.id)) {
    return res.status(403).json({ message: "Only the staff member who created this exam can change its hall." });
  }

  const hall = await Hall.findById(hallId);
  if (!hall) return res.status(404).json({ message: "Hall not found." });

  entry.hall = hall._id;
  entry.hallStatus = "Confirmed";
  await entry.save();

  // NEW -- notify whoever's affected: the rep who booked it, and the
  // confirmed incharge, if either exists. Both get the same message so
  // there's no ambiguity about what changed and when.
  const changeMessage = `Hall changed to ${hall.name} for ${entry.subject} on ${entry.date.toDateString()} (${entry.timeSlot}).`;
  const recipients = [entry.assignedRep, entry.inCharge].filter(Boolean);
  await Promise.all(
    recipients.map((userId) =>
      notify({
        user: userId,
        title: "Hall changed",
        message: changeMessage,
        type: "HallChanged",
        relatedTimetable: entry._id,
      })
    )
  );

  res.json({
    message: recipients.length
      ? `Hall changed to ${hall.name} -- notified.`
      : `Hall changed to ${hall.name}.`,
    entry,
  });
});

/**
 * ---------------------------------------------------------------------
 * NEW: GET /api/staff/users/staff?search=
 * ---------------------------------------------------------------------
 * Backs the searchable incharge-assignment dropdown -- replaces the old
 * "type someone's email" approach with a real list pulled from the
 * database, filterable by name/email/department. Excludes the requesting
 * staff member (can't assign yourself as your own incharge).
 */
export const listStaffAccounts = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const filter = { role: "staff", _id: { $ne: req.user.id } };
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
      { department: { $regex: search, $options: "i" } },
    ];
  }
  const staff = await User.find(filter).select("name email department designation").limit(20).sort({ name: 1 });
  res.json({ staff });
});

/** NEW: GET /api/staff/users/reps?search= -- backs the searchable rep dropdown for hall-booking requests */
export const listReps = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const filter = { role: "rep" };
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
      { department: { $regex: search, $options: "i" } },
      { section: { $regex: search, $options: "i" } },
    ];
  }
  const reps = await User.find(filter).select("name email department section").limit(20).sort({ name: 1 });
  res.json({ reps });
});

/**
 * ---------------------------------------------------------------------
 * POST /api/staff/users/promote-rep    Body: { email }
 * ---------------------------------------------------------------------
 * A rep is NOT a separate account -- it's the exact same User document
 * as the student, we just flip `role` from "student" to "rep".
 */
export const promoteToRep = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ message: "Email is required." });

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) return res.status(404).json({ message: "No student found with that email." });
  if (user.role !== "student") {
    return res.status(400).json({ message: "Only existing students can be promoted to rep." });
  }

  user.role = "rep";
  await user.save();

  res.json({ message: `${user.name} is now a rep.`, user });
});

/**
 * ---------------------------------------------------------------------
 * POST /api/staff/users/invite-staff    Body: { name, email, department }
 * ---------------------------------------------------------------------
 * Only an EXISTING staff member can reach this endpoint. There is
 * deliberately no public staff signup form anywhere in the app.
 */
export const inviteStaff = asyncHandler(async (req, res) => {
  const { name, email, department } = req.body;
  if (!name || !email) return res.status(400).json({ message: "Name and email are required." });

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) return res.status(409).json({ message: "This email is already registered." });

  const randomPart = crypto.randomBytes(6).toString("base64").replace(/[^a-zA-Z0-9]/g, "").slice(0, 8);
  const tempPassword = `${randomPart}1A!`;
  const passwordHash = await User.hashPassword(tempPassword);

  const staffUser = await User.create({
    name,
    email: email.toLowerCase(),
    department,
    passwordHash,
    role: "staff",
    isVerified: true,
    mustChangePassword: true,
  });

  await sendEmail({
    to: email,
    subject: "Your ExamEase staff account",
    html: `<p>Hello ${name},</p>
           <p>An account has been created for you on ExamEase.</p>
           <p><b>Email:</b> ${email}<br/><b>Temporary password:</b> ${tempPassword}</p>
           <p>Please log in and change this password as soon as possible.</p>`,
  });

  res.status(201).json({ message: "Staff invited. Credentials sent by email.", user: staffUser });
});

/** POST /api/staff/advance-semester    Body: { department } */
export const advanceSemester = asyncHandler(async (req, res) => {
  const { department } = req.body;
  if (!department) return res.status(400).json({ message: "Department is required." });

  const result = await User.updateMany(
    { department, role: { $in: ["student", "rep"] }, semester: { $lt: 8 } },
    { $inc: { semester: 1 } }
  );

  res.json({ message: `Advanced semester for ${result.modifiedCount} students in ${department}.` });
});

/**
 * ---------------------------------------------------------------------
 * NEW: Time sessions -- staff-editable, replaces the old hardcoded
 * 24-hour TIME_SLOTS array. Shared by Allocate Exams (final exams) AND
 * the rep's ad-hoc CA/internal booking page, so both parts of the app
 * always offer the same list of sessions.
 * ---------------------------------------------------------------------
 */

/** GET /api/staff/timeslots -- sorted by start time so they always list in day order */
export const listTimeSlots = asyncHandler(async (req, res) => {
  const slots = await TimeSlot.find().sort({ startTime: 1 });
  res.json({ timeSlots: slots });
});

/** POST /api/staff/timeslots   Body: { label, startTime, endTime } -- startTime/endTime as 24-hour "HH:MM" */
export const createTimeSlot = asyncHandler(async (req, res) => {
  const { label, startTime, endTime } = req.body;
  if (!label || !startTime || !endTime) {
    return res.status(400).json({ message: "Label, start time, and end time are required." });
  }
  const slot = await TimeSlot.create({ label, startTime, endTime, createdBy: req.user.id });
  res.status(201).json({ timeSlot: slot });
});

/** DELETE /api/staff/timeslots/:id */
export const deleteTimeSlot = asyncHandler(async (req, res) => {
  const slot = await TimeSlot.findByIdAndDelete(req.params.id);
  if (!slot) return res.status(404).json({ message: "Time session not found." });
  res.json({ message: "Time session removed." });
});

/**
 * PUT /api/staff/profile    Body: { phone }
 * Only phone is editable -- name, qualification, designation, and
 * department are set once by whoever created/invited the account.
 */
export const updateOwnProfile = asyncHandler(async (req, res) => {
  const updates = {};
  if (req.body.phone !== undefined) updates.phone = req.body.phone;

  const user = await User.findByIdAndUpdate(req.user.id, updates, { new: true, runValidators: true });
  res.json({ user });
});
