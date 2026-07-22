import mongoose from "mongoose";

// Simple record of "someone submitted the contact form" -- no auth needed
// to submit this, since it's on the public home page before login.
const contactMessageSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true },
  },
  { timestamps: true }
);

export default mongoose.model("ContactMessage", contactMessageSchema);
