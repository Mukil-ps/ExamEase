import mongoose from "mongoose";

const hallSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true }, // e.g. "Hall No 10" -- the human-readable venue name
    roomNo: { type: String, trim: true }, // NEW -- the actual assigned room number, distinct from the venue name
    block: { type: String, required: true, trim: true },
    floor: { type: Number, required: true },
    capacity: { type: Number, required: true, min: 1 },
    type: { type: String, enum: ["Theory", "Lab"], default: "Theory" },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

hallSchema.index({ block: 1 });

export default mongoose.model("Hall", hallSchema);
