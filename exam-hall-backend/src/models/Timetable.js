import mongoose from "mongoose";

const timetableSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true, trim: true },

    // UPDATED -- was ["CA", "Internal", "Final"]. Staff asked for the exam
    // type to distinguish theory vs lab for both CA and semester exams.
    examType: {
      type: String,
      enum: ["CA", "CA Lab", "Semester", "Semester Lab"],
      default: "Semester",
    },
    department: { type: String, required: true },
    // FIX -- was optional and un-normalized. Staff previously could (and
    // routinely did) leave this blank when creating an exam, which meant
    // the exam could never match any student's section in
    // studentController's exact-match filter -- the exam existed and was
    // "Published", but no student or rep would ever see it. Now required,
    // and uppercase+trim keeps it consistent with User.section's same fix.
    section: { type: String, required: true, trim: true, uppercase: true },
    category: { type: String, enum: ["Regular", "Self-supporting"], required: true },

    date: { type: Date, required: true },
    timeSlot: { type: String, required: true },

    hall: { type: mongoose.Schema.Types.ObjectId, ref: "Hall" },
    inCharge: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // confirmed incharge only

    // NEW -- the staff member who created this exam entry. Used purely to
    // route notifications back to them (incharge accepted/rejected, rep
    // booked a hall, etc.) -- see staffController.js and repController.js.
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    // NEW -- in-app incharge assignment workflow. `inChargeCandidate` is the
    // staff member currently being asked; `inChargeStatus` tracks where that
    // request stands. `inCharge` itself is only ever set once the candidate
    // accepts (see staffController.respondInchargeRequest).
    inChargeCandidate: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    inChargeStatus: {
      type: String,
      enum: ["NotAssigned", "Pending", "Accepted", "Rejected"],
      default: "NotAssigned",
    },

    // NEW -- hall booking request workflow. Staff assigns a specific rep,
    // the rep books a hall (ML-assisted), staff approves before it's final.
    assignedRep: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    hallStatus: {
      type: String,
      enum: ["NotRequested", "AwaitingHall", "AwaitingApproval", "Confirmed"],
      default: "NotRequested",
    },

    registeredStrength: { type: Number, default: 0 },

    // Published only once BOTH inChargeStatus === "Accepted" AND
    // hallStatus === "Confirmed" -- see staffController's publishIfReady().
    status: { type: String, enum: ["Pending", "Published"], default: "Pending" },
  },
  { timestamps: true }
);

// Staff look up "requests waiting on me" and reps look up "hall requests
// assigned to me" very often -- these keep both lookups fast.
timetableSchema.index({ inChargeCandidate: 1, inChargeStatus: 1 });
timetableSchema.index({ assignedRep: 1, hallStatus: 1 });

// Students/reps query their own timetable by department+section+category very
// often -- a compound index on the fields that make up "which students see this
// entry" keeps that lookup fast even as the collection grows.
timetableSchema.index({ department: 1, section: 1, category: 1, date: 1 });

export default mongoose.model("Timetable", timetableSchema);
