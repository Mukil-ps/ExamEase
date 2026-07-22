/**
 * Classic Dijkstra's algorithm -- finds the shortest path between two
 * nodes in a weighted graph. No external library needed; it's about
 * 30 lines of plain JavaScript.
 *
 * How it works, in plain terms:
 *  1. Start at `startId` with distance 0, every other node at "infinity".
 *  2. Repeatedly visit the CLOSEST unvisited node, and check: does going
 *     through this node give a shorter path to its neighbors than what
 *     we already knew? If yes, update that neighbor's distance.
 *  3. Once every node has been visited, we know the shortest distance
 *     to all of them -- including `endId`. Then we walk backwards from
 *     `endId` using the `previous` map to reconstruct the actual path.
 *
 * @param nodes  array of { nodeId, label, x, y, lat, lng }
 * @param edges  array of { from, to, weight }
 * @param startId, endId  nodeId strings
 * @returns { path: string[] (nodeIds in order), distance: number } or null if unreachable
 */
export function dijkstra(nodes, edges, startId, endId) {
  // Build an adjacency list: for each node, a list of {to, weight} it connects to.
  // Edges are two-way, so each edge is added in both directions.
  const adjacency = new Map();
  nodes.forEach((n) => adjacency.set(n.nodeId, []));
  edges.forEach((e) => {
    adjacency.get(e.from)?.push({ to: e.to, weight: e.weight });
    adjacency.get(e.to)?.push({ to: e.from, weight: e.weight });
  });

  const distances = new Map(nodes.map((n) => [n.nodeId, Infinity]));
  const previous = new Map();
  const visited = new Set();
  distances.set(startId, 0);

  while (visited.size < nodes.length) {
    // Pick the unvisited node with the smallest known distance so far.
    let current = null;
    let currentDist = Infinity;
    for (const [nodeId, dist] of distances) {
      if (!visited.has(nodeId) && dist < currentDist) {
        current = nodeId;
        currentDist = dist;
      }
    }

    if (current === null) break; // remaining nodes are unreachable
    if (current === endId) break; // shortest path to destination is finalized

    visited.add(current);

    for (const neighbor of adjacency.get(current) || []) {
      if (visited.has(neighbor.to)) continue;
      const newDist = currentDist + neighbor.weight;
      if (newDist < distances.get(neighbor.to)) {
        distances.set(neighbor.to, newDist);
        previous.set(neighbor.to, current);
      }
    }
  }

  if (distances.get(endId) === Infinity) return null; // no path exists

  // Walk backwards from endId to startId using the `previous` map, then reverse it.
  const path = [];
  let step = endId;
  while (step !== undefined) {
    path.unshift(step);
    step = previous.get(step);
  }

  return { path, distance: distances.get(endId) };
}

/** Straight-line distance between two GPS points, in meters (Haversine formula).
 *  Used to find which campus node is closest to the student's actual live location. */
export function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000; // Earth's radius in meters
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
