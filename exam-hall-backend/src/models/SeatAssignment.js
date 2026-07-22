import mongoose from "mongoose";

const seatAssignmentSchema = new mongoose.Schema(
  {
    timetable: { type: mongoose.Schema.Types.ObjectId, ref: "Timetable", required: true },
    regNo: { type: String, required: true, trim: true },
    hall: { type: mongoose.Schema.Types.ObjectId, ref: "Hall", required: true },
    row: { type: String, required: true },
    seat: { type: String, required: true },
  },
  { timestamps: true }
);

// The seat finder looks students up by regNo constantly -- this is the
// single most important index for that page to feel instant.
seatAssignmentSchema.index({ regNo: 1, timetable: 1 });

export default mongoose.model("SeatAssignment", seatAssignmentSchema);
