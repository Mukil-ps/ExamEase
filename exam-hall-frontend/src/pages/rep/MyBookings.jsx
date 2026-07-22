import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import { REP_LINKS } from "../../routes/navLinks";
import { api, invalidateCache } from "../../services/api";

/**
 * FIX -- this used to only show ad-hoc bookings from the (now-removed)
 * "Book a hall" tool. It now also shows final-exam hall bookings made
 * through "Hall requests" (staff assigns you an exam, you book + staff
 * approves) -- see repController.js's getMyBookings for how the two
 * sources are merged. Each row's `source` tells them apart: "adHoc" ones
 * can still be cancelled here; "examRequest" ones can't (that hall came
 * from a staff-driven workflow -- undoing it happens through staff's
 * Allocate Exams "Reject" action, not by cancelling here), so those rows
 * show a plain status instead of a Cancel button.
 */
export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [dateFilter, setDateFilter] = useState("");

  function load() {
    api.get("/rep/bookings", { params: { date: dateFilter } }).then((res) => setBookings(res.data.bookings || []));
  }

  useEffect(load, [dateFilter]); // re-fetches automatically whenever the filter changes

  async function handleCancel(id) {
    await api.delete(`/rep/bookings/${id}`);
    invalidateCache("/rep");
    load();
  }

  return (
    <DashboardLayout links={REP_LINKS}>
      <div className="mb-4 flex items-center gap-2">
        <label className="text-sm font-medium">Filter by date</label>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="input w-48"
        />
        {dateFilter && (
          <button onClick={() => setDateFilter("")} className="text-xs text-link">
            Clear
          </button>
        )}
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-muted">
            <th className="py-2 font-normal">Hall</th>
            <th className="font-normal">Date</th>
            <th className="font-normal">Purpose</th>
            <th className="font-normal">Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {bookings.map((b) => (
            <tr key={b.id} className="border-t border-panel">
              <td className="py-2">{b.hall}</td>
              <td>{b.date}</td>
              <td>{b.purpose}</td>
              <td>
                <span className="rounded-field bg-panelSoft px-2 py-1 text-xs">{b.status}</span>
              </td>
              <td className="text-right">
                {/* NEW -- only ad-hoc bookings can be cancelled here; exam-request
                    ones (source === "examRequest") show no button at all. */}
                {b.source === "adHoc" && b.status === "Upcoming" && (
                  <button onClick={() => handleCancel(b.id)} className="text-xs text-red-600">
                    Cancel
                  </button>
                )}
              </td>
            </tr>
          ))}
          {bookings.length === 0 && (
            <tr>
              <td colSpan={5} className="py-6 text-center text-muted">
                No bookings {dateFilter ? "on this date" : "yet"} -- hall bookings from "Hall requests" show up here automatically.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </DashboardLayout>
  );
}
