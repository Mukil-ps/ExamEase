import CampusNode from "../models/CampusNode.js";
import CampusEdge from "../models/CampusEdge.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { dijkstra, haversineDistance } from "../utils/dijkstra.js";

/**
 * POST /api/navigation/route
 * Body: { from: { lat, lng }, hallId }
 * Unchanged from before -- geolocation -> backend looks into MongoDB ->
 * runs Dijkstra -> sends the route back for Sigma.js to draw.
 */
export const getRoute = asyncHandler(async (req, res) => {
  const { from, hallId } = req.body;
  if (!from?.lat || !from?.lng || !hallId) {
    return res.status(400).json({ message: "Location and destination hall are required." });
  }

  const nodes = await CampusNode.find();
  const edges = await CampusEdge.find();
  if (nodes.length === 0) {
    return res.status(503).json({ message: "Campus map isn't set up yet." });
  }

  let startNode = nodes[0];
  let startDist = Infinity;
  for (const n of nodes) {
    const d = haversineDistance(from.lat, from.lng, n.lat, n.lng);
    if (d < startDist) {
      startDist = d;
      startNode = n;
    }
  }

  const endNode = nodes.find((n) => n.hall?.toString() === hallId);
  if (!endNode) return res.status(404).json({ message: "That hall isn't mapped yet." });

  const result = dijkstra(nodes, edges, startNode.nodeId, endNode.nodeId);
  if (!result) return res.status(404).json({ message: "No walkable route found to that hall." });

  const pathLabels = result.path.map((id) => nodes.find((n) => n.nodeId === id)?.label);
  const instructions = pathLabels.slice(0, -1).map((label, i) => `Head towards ${pathLabels[i + 1]} from ${label}`);

  res.json({
    graph: {
      nodes: nodes.map((n) => ({ id: n.nodeId, label: n.label, x: n.x, y: n.y })),
      edges: edges.map((e) => ({ source: e.from, target: e.to })),
    },
    routeNodeIds: result.path,
    distanceMeters: Math.round(result.distance),
    instructions,
  });
});

/**
 * NEW: GET /api/navigation/nodes
 * -----------------------------------------------------------------
 * This is what powers correction 3(iii) -- the "you're outside campus"
 * warning. It's deliberately lightweight: just id/label/lat/lng for
 * every campus node, NOT the full graph with edges. The frontend uses
 * this purely to check "is the student's real GPS position anywhere
 * near a known campus location?" BEFORE it even tries to calculate an
 * actual route -- there's no point running Dijkstra for someone who
 * isn't on campus at all yet.
 */
export const getNodes = asyncHandler(async (req, res) => {
  const nodes = await CampusNode.find().select("nodeId label lat lng");
  res.json({
    nodes: nodes.map((n) => ({ id: n.nodeId, label: n.label, lat: n.lat, lng: n.lng })),
  });
});
