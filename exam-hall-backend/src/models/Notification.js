import mongoose from "mongoose";

/**
 * NEW -- generic in-app notification, used by the incharge-request,
 * hall-request, and last-minute hall-change workflows in staffController.js
 * and repController.js. One document per (user, event) -- e.g. if a hall
 * change affects both the rep and the incharge, TWO Notification documents
 * are created, one for each `user`.
 *
 * Kept deliberately generic (title/message/type) so any future workflow
 * can reuse it without a schema change -- just add a new `type` string.
 */
const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, // who this notification is FOR
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },

    // Loose enum -- lets the frontend show a different icon/color per type
    // without needing to parse the message text.
    type: {
      type: String,
      enum: [
        "InchargeRequest",
        "InchargeAccepted",
        "InchargeRejected",
        "HallRequest",
        "HallAwaitingApproval",
        "HallApproved",
        "HallRejected",
        "HallChanged",
        "ContactSubmission",
      ],
      required: true,
    },

    // Optional link back to the exam this notification is about, so the
    // frontend can eventually deep-link "View exam" (not wired up yet,
    // but the reference is there for when you build that).
    relatedTimetable: { type: mongoose.Schema.Types.ObjectId, ref: "Timetable" },

    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Every notification fetch is "give me MY unread-first list" -- this index
// keeps that fast even as the collection grows.
notificationSchema.index({ user: 1, read: 1, createdAt: -1 });

export default mongoose.model("Notification", notificationSchema);
