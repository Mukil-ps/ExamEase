import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import { STAFF_LINKS } from "../../routes/navLinks";
import { api, invalidateCache } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import Spinner from "../../components/Spinner";

export default function StaffDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [allocations, setAllocations] = useState([]);
  const [inchargeRequests, setInchargeRequests] = useState([]); // NEW -- requests waiting on ME
  const [hallApprovals, setHallApprovals] = useState([]); // NEW -- rep hall bookings waiting on my approval
  const [busyId, setBusyId] = useState(null);

  function load() {
    api.get("/staff/dashboard").then((res) => {
      setStats(res.data.stats);
      setAllocations(res.data.allocations || []);
      setInchargeRequests(res.data.inchargeRequests || []);
      setHallApprovals(res.data.hallApprovals || []);
    });
  }
  useEffect(load, []);

  async function respondIncharge(id, accept) {
    setBusyId(id);
    try {
      await api.post(`/staff/incharge-requests/${id}/respond`, { accept });
      invalidateCache("/staff");
      load();
    } finally {
      setBusyId(null);
    }
  }

  async function respondHall(id, approve) {
    setBusyId(id);
    try {
      await api.post(`/staff/allocate/${id}/${approve ? "approve-hall" : "reject-hall"}`);
      invalidateCache("/staff");
      load();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <DashboardLayout links={STAFF_LINKS}>
      <p className="text-lg font-semibold text-accent">
        Welcome, {user?.qualification ? `${user.qualification} ` : ""}
        {user?.name || "Staff"}
      </p>
      <p className="text-sm text-muted">{user?.designation}{user?.designation && user?.department ? ", " : ""}{user?.department}</p>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Metric label="Total halls" value={stats?.totalHalls} />
        <Metric label="Booked today" value={stats?.bookedToday} />
        <Metric label="Pending" value={stats?.pending} />
        <Metric label="Utilization" value={stats?.utilization != null ? `${stats.utilization}%` : null} />
      </div>

      {/* NEW: in-app incharge assignment requests addressed to this staff member */}
      {inchargeRequests.length > 0 && (
        <div className="mt-8">
          <p className="text-lg font-semibold">Incharge requests for you</p>
          <div className="mt-3 flex flex-col gap-3">
            {inchargeRequests.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-panel p-4">
                <div>
                  <p className="font-medium">{r.subject}</p>
                  <p className="text-xs text-muted">{r.department} · {r.date} · {r.timeSlot}</p>
                </div>
                <div className="flex gap-2">
                  <button disabled={busyId === r.id} onClick={() => respondIncharge(r.id, true)}
                    className="rounded-field bg-dark px-4 py-2 text-xs font-medium text-white disabled:opacity-70">
                    {busyId === r.id ? <Spinner /> : "Accept"}
                  </button>
                  <button disabled={busyId === r.id} onClick={() => respondIncharge(r.id, false)}
                    className="rounded-field bg-panelSoft px-4 py-2 text-xs font-medium text-muted">
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* NEW: hall bookings a rep has made that need your sign-off before publishing */}
      {hallApprovals.length > 0 && (
        <div className="mt-8">
          <p className="text-lg font-semibold">Hall bookings awaiting your approval</p>
          <div className="mt-3 flex flex-col gap-3">
            {hallApprovals.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-panel p-4">
                <div>
                  <p className="font-medium">{r.subject}</p>
                  <p className="text-xs text-muted">{r.date} · Hall: {r.hall} · Booked by {r.assignedRep}</p>
                </div>
                <div className="flex gap-2">
                  <button disabled={busyId === r.id} onClick={() => respondHall(r.id, true)}
                    className="rounded-field bg-dark px-4 py-2 text-xs font-medium text-white disabled:opacity-70">
                    {busyId === r.id ? <Spinner /> : "Approve"}
                  </button>
                  <button disabled={busyId === r.id} onClick={() => respondHall(r.id, false)}
                    className="rounded-field bg-panelSoft px-4 py-2 text-xs font-medium text-muted">
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="mt-8 text-lg font-semibold">Recent allocations</p>
      <table className="mt-4 w-full text-sm">
        <thead>
          <tr className="text-left text-muted">
            <th className="py-2 font-normal">Subject</th>
            <th className="font-normal">Section</th>
            <th className="font-normal">Hall</th>
            <th className="font-normal">In-charge</th>
            <th className="font-normal">Status</th>
          </tr>
        </thead>
        <tbody>
          {allocations.map((row) => (
            <tr key={row.id} className="border-t border-panel">
              <td className="py-2">{row.subject}</td>
              <td>{row.section}</td>
              <td>{row.hall || "Not assigned"}</td>
              <td>{row.inCharge || (row.inChargeCandidate ? `Pending: ${row.inChargeCandidate}` : "Not assigned")}</td>
              <td>
                <span
                  className={`rounded-field px-2 py-1 text-xs ${
                    row.status === "Published" ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"
                  }`}
                >
                  {row.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </DashboardLayout>
  );
}

function Metric({ label, value }) {
  return (
    <div className="rounded-field bg-panel p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value ?? "—"}</p>
    </div>
  );
}
