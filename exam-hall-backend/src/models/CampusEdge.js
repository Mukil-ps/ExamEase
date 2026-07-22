import mongoose from "mongoose";

/**
 * An edge is a walkable path between two nodes. `weight` is the walking
 * distance in meters -- this is the number Dijkstra actually minimizes.
 * Edges are treated as two-way (see dijkstra.js building the adjacency
 * list in both directions from each edge).
 */
const campusEdgeSchema = new mongoose.Schema({
  from: { type: String, required: true }, // references CampusNode.nodeId (kept as plain string, not ObjectId ref, since the pathfinding algorithm works of these ids directly)
  to: { type: String, required: true },
  weight: { type: Number, required: true }, // meters
});

export default mongoose.model("CampusEdge", campusEdgeSchema);
