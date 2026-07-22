import mongoose from "mongoose";

/**
 * Each node is a real point on campus -- a junction, a building entrance,
 * or a hall. `lat`/`lng` are real-world GPS coordinates (compared against
 * the browser's geolocation reading). `x`/`y` are separate, simplified
 * coordinates just for drawing a clean 2D layout in Sigma.js -- real GPS
 * coordinates would make the graph render as a messy, oddly-scaled shape.
 */
const campusNodeSchema = new mongoose.Schema({
  nodeId: { type: String, required: true, unique: true }, // short human-readable id, e.g. "gate"
  label: { type: String, required: true },
  lat: { type: Number, required: true },
  lng: { type: Number, required: true },
  x: { type: Number, required: true },
  y: { type: Number, required: true },
  hall: { type: mongoose.Schema.Types.ObjectId, ref: "Hall" }, // set only if this node IS a hall entrance
});

export default mongoose.model("CampusNode", campusNodeSchema);
