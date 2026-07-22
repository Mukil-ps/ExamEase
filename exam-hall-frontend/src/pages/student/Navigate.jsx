import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import Graph from "graphology";
import Sigma from "sigma";
import DashboardLayout from "../../components/DashboardLayout";
import { STUDENT_LINKS, REP_LINKS } from "../../routes/navLinks"; // UPDATED -- REP_LINKS added
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext"; // NEW -- needed to detect the logged-in user's role
import Spinner from "../../components/Spinner";

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const OFF_CAMPUS_THRESHOLD_METERS = 300;

/**
 * This ONE component is shared between /student/navigate and
 * /rep/navigate (see App.jsx). Everything about the navigation logic
 * itself is identical for both roles -- geolocation, geofence check,
 * Dijkstra route, Sigma.js rendering. The ONLY thing that needs to
 * differ is which sidebar is shown, so the person stays inside their
 * own dashboard's navigation instead of seeing links to pages their
 * role can't access.
 */
export default function Navigate() {
  const location = useLocation();
  const { user } = useAuth(); // NEW

  // NEW / FIX: this is the actual fix for "Navigate redirects to student
  // dashboard." Instead of hardcoding STUDENT_LINKS, we pick the sidebar
  // based on the REAL logged-in user's role. A rep opening this page now
  // sees REP_LINKS and stays fully within their own dashboard's navigation.
  const sidebarLinks = user?.role === "rep" ? REP_LINKS : STUDENT_LINKS;

  const preselectedHallId = location.state?.hallId;

  const containerRef = useRef(null);
  const sigmaRef = useRef(null);

  const [coords, setCoords] = useState(null);
  const [locationError, setLocationError] = useState("");
  const [locationStatus, setLocationStatus] = useState("checking");
  const [offCampus, setOffCampus] = useState(false);

  const [halls, setHalls] = useState([]);
  const [campusNodes, setCampusNodes] = useState([]);
  const [selectedHall, setSelectedHall] = useState(preselectedHallId || "");
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function requestLocation() {
    setLocationStatus("checking");
    setLocationError("");

    if (!navigator.geolocation) {
      setLocationStatus("denied");
      setLocationError("Geolocation isn't supported on this device.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationStatus("granted");
      },
      (err) => {
        setLocationStatus("denied");
        if (err.code === 1) {
          setLocationError("Location access was denied. Enable it in your browser's site settings, then click 'Try again' below.");
        } else {
          setLocationError("Couldn't get your location. Check your device's location settings and try again.");
        }
      }
    );
  }

  useEffect(() => {
    requestLocation();
  }, []);

  useEffect(() => {
    api.get("/halls").then((res) => setHalls(res.data.halls || [])).catch(() => setHalls([]));
    api.get("/navigation/nodes").then((res) => setCampusNodes(res.data.nodes || [])).catch(() => setCampusNodes([]));
  }, []);

  // Geofence check -- watches BOTH coords and campusNodes as dependencies,
  // so it re-runs correctly regardless of which one finishes loading first.
  useEffect(() => {
    if (!coords || campusNodes.length === 0) return;
    const distances = campusNodes.map((n) => haversineMeters(coords.lat, coords.lng, n.lat, n.lng));
    const closest = Math.min(...distances);
    setOffCampus(closest > OFF_CAMPUS_THRESHOLD_METERS);
  }, [coords, campusNodes]);

  async function handleGetRoute(e) {
    e.preventDefault();
    setError("");
    if (!coords) {
      setError("We need your location first -- allow location access and try again.");
      return;
    }
    if (!selectedHall) {
      setError("Choose which hall you're heading to.");
      return;
    }
    // Blocks navigation entirely if the geofence check found the person too far from campus.
    if (offCampus) {
      setError("You must be within the campus or near the entrance to use navigation.");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/navigation/route", { from: coords, hallId: selectedHall });
      renderGraph(res.data.graph, res.data.routeNodeIds);
      setRoute({ instructions: res.data.instructions || [] });
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't calculate a route right now.");
    } finally {
      setLoading(false);
    }
  }

  function renderGraph(graphData, routeNodeIds) {
    if (!containerRef.current || !graphData) return;
    if (sigmaRef.current) sigmaRef.current.kill();

    const graph = new Graph();
    const routeSet = new Set(routeNodeIds || []);

    graphData.nodes.forEach((node) => {
      graph.addNode(node.id, {
        x: node.x, y: node.y,
        size: routeSet.has(node.id) ? 8 : 5,
        label: node.label,
        color: routeSet.has(node.id) ? "#A97C73" : "#8C7B74",
      });
    });

    graphData.edges.forEach((edge) => {
      const onRoute = routeSet.has(edge.source) && routeSet.has(edge.target);
      graph.addEdge(edge.source, edge.target, {
        size: onRoute ? 4 : 1.5,
        color: onRoute ? "#A97C73" : "#DDCBC0",
      });
    });

    sigmaRef.current = new Sigma(graph, containerRef.current);
  }

  useEffect(() => {
    return () => sigmaRef.current?.kill();
  }, []);

  return (
    // UPDATED -- uses sidebarLinks (role-aware) instead of a hardcoded STUDENT_LINKS
    <DashboardLayout links={sidebarLinks}>
      <form onSubmit={handleGetRoute} className="flex flex-wrap items-end gap-3">
        <div>
          <label className="text-sm font-medium">Hall</label>
          <select value={selectedHall} onChange={(e) => setSelectedHall(e.target.value)} className="input mt-2 w-56">
            <option value="">Select a hall</option>
            {halls.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}, block {h.block}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-field bg-dark px-6 py-3 text-sm font-medium text-white disabled:opacity-70"
        >
          {loading ? <Spinner label="Finding route..." /> : "Go"}
        </button>
      </form>

      <p className="mt-3 text-xs text-muted">
        {locationStatus === "checking" && "Detecting your location..."}
        {locationStatus === "granted" && !offCampus && "Your location has been detected."}
        {locationStatus === "denied" && locationError}
      </p>

      {locationStatus === "granted" && offCampus && (
        <p className="mt-2 rounded-field bg-yellow-100 px-3 py-2 text-xs text-yellow-800">
          You must be within the campus or near the entrance to use navigation.
        </p>
      )}

      {locationStatus === "denied" && (
        <button onClick={requestLocation} className="mt-2 rounded-field bg-panel px-4 py-2 text-xs font-medium text-ink">
          Try again
        </button>
      )}

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}

      <div ref={containerRef} className="mt-6 h-72 w-full rounded-card bg-panelSoft" />

      {route && (
        <div className="mt-6">
          <p className="text-sm font-semibold">Directions</p>
          <ol className="mt-2 flex flex-col gap-2 text-sm">
            {route.instructions.map((step, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-accent">{i + 1}.</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      )}
    </DashboardLayout>
  );
}
