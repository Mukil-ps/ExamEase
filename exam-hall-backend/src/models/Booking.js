import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    hall: { type: mongoose.Schema.Types.ObjectId, ref: "Hall", required: true },
    date: { type: Date, required: true },
    timeSlot: { type: String, required: true }, // e.g. "10:00-12:00"
    purpose: { type: String, required: true },   // e.g. "CA1, CSE-B"
    bookedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ["Upcoming", "Completed", "Cancelled"], default: "Upcoming" },
  },
  { timestamps: true }
);

/**
 * THE double-booking constraint. This is a compound, PARTIAL unique index:
 *  - "compound" = it looks at three fields together (hall + date + timeSlot),
 *    not each one individually.
 *  - "partial" = it only enforces uniqueness among documents matching the
 *    partialFilterExpression -- here, bookings that are NOT cancelled.
 *
 * Effect: two active bookings can never exist for the same hall on the same
 * date and time slot. A cancelled booking doesn't block a new one from
 * reusing that slot. MongoDB enforces this at the database level, so even
 * if two requests hit the server at the exact same millisecond, only one
 * insert can succeed -- the second throws a duplicate-key error (code 11000),
 * which the controller catches and turns into a friendly message.
 */
bookingSchema.index(
  { hall: 1, date: 1, timeSlot: 1 },
  { unique: true, partialFilterExpression: { status: { $ne: "Cancelled" } } }
);

// Reps look up "my bookings" often -- index speeds that query up too.
bookingSchema.index({ bookedBy: 1 });

export default mongoose.model("Booking", bookingSchema);
