import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import { STAFF_LINKS } from "../../routes/navLinks";
import { api } from "../../services/api";

/**
 * NEW -- "My schedule": every exam THIS staff member is the confirmed
 * incharge for (i.e. they accepted an incharge request from their
 * dashboard's inbox). Read-only -- hall assignment and last-minute
 * changes still happen from Allocate Exams, this is purely "what am I
 * personally responsible for and when."
 */
export default function MySchedule() {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/staff/my-schedule")
      .then((res) => setExams(res.data.exams || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout links={STAFF_LINKS}>
      <p className="text-lg font-semibold">My schedule</p>
      <p className="mt-1 text-sm text-muted">Exams you're the confirmed incharge for, soonest first.</p>

      {loading ? (
        <p className="mt-6 text-sm text-muted">Loading...</p>
      ) : exams.length === 0 ? (
        <p className="mt-6 text-sm text-muted">
          You're not the confirmed incharge for any exam yet -- accepted incharge requests show up here.
        </p>
      ) : (
        <table className="mt-6 w-full text-sm">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-2 font-normal">Subject</th>
              <th className="font-normal">Type</th>
              <th className="font-normal">Department / Section</th>
              <th className="font-normal">Date</th>
              <th className="font-normal">Time slot</th>
              <th className="font-normal">Hall</th>
              <th className="font-normal">Rep</th>
              <th className="font-normal">Status</th>
            </tr>
          </thead>
          <tbody>
            {exams.map((e) => (
              <tr key={e.id} className="border-t border-panel">
                <td className="py-3">{e.subject}</td>
                <td className="text-xs text-muted">{e.examType}</td>
                <td>{e.department}{e.section ? ` - ${e.section}` : ""}</td>
                <td>{e.date}</td>
                <td>{e.timeSlot}</td>
                <td>{e.hall || (e.hallStatus === "NotRequested" ? "Not requested yet" : "Awaiting hall")}</td>
                <td>{e.assignedRep || "—"}</td>
                <td>
                  <span
                    className={`rounded-field px-2 py-1 text-xs ${
                      e.status === "Published" ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"
                    }`}
                  >
                    {e.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </DashboardLayout>
  );
}
