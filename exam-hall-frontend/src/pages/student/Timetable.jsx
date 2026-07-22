import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import { STUDENT_LINKS } from "../../routes/navLinks";
import { cachedGet } from "../../services/api";

// FIX -- this still listed the OLD Timetable.examType enum ("Internal",
// "Final"), from before an earlier round changed it to
// ["CA", "CA Lab", "Semester", "Semester Lab"]. Since no exam's `type`
// could ever equal "Internal" or "Final" anymore, clicking either of
// those tabs always showed an empty table -- and a "Semester" or
// "Semester Lab" exam had NO tab of its own to appear under at all
// (except "All"). This is likely a big part of why published exams
// looked like they "weren't showing" on this page specifically.
const TABS = ["All", "CA", "CA Lab", "Semester", "Semester Lab"];

export default function StudentTimetable() {
  const [tab, setTab] = useState("All");
  const [rows, setRows] = useState([]);
  const [profileIncomplete, setProfileIncomplete] = useState(false); // NEW

  useEffect(() => {
    cachedGet("/student/timetable").then((data) => {
      setRows(data.exams || []);
      setProfileIncomplete(!!data.profileIncomplete); // NEW
    });
  }, []);

  const filtered = tab === "All" ? rows : rows.filter((r) => r.type === tab);

  return (
    <DashboardLayout links={STUDENT_LINKS}>
      {/* NEW -- same diagnostic as the dashboard: an incomplete profile can
          never match any exam, so say that plainly instead of showing an
          empty table with no explanation. */}
      {profileIncomplete && (
        <p className="mb-4 rounded-field bg-red-100 px-3 py-2 text-xs text-red-700">
          Your profile is missing department, section, or category, so exams can't be matched to you yet.
          Contact a staff member to have your profile corrected.
        </p>
      )}

      <div className="flex gap-2">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`rounded-field px-4 py-2 text-sm font-medium ${tab === t ? "bg-panel" : "text-muted"}`}>
            {t}
          </button>
        ))}
      </div>

      <table className="mt-6 w-full text-sm">
        <thead>
          <tr className="text-left text-muted">
            <th className="py-2 font-normal">Subject</th>
            <th className="font-normal">Type</th>
            <th className="font-normal">Date</th>
            <th className="font-normal">Time</th>
            <th className="font-normal">Hall</th>
            <th className="font-normal">In-charge</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((row) => (
            <tr key={row.id} className="border-t border-panel">
              <td className="py-2">{row.subject}</td>
              <td>{row.type}</td>
              <td>{row.date}</td>
              <td>{row.time}</td>
              <td>{row.hall}</td>
              <td>{row.inCharge}</td>
            </tr>
          ))}
          {/* NEW -- previously silent, showed nothing but a header row */}
          {filtered.length === 0 && (
            <tr>
              <td colSpan={6} className="py-6 text-center text-muted">
                No published exams{tab !== "All" ? ` of type "${tab}"` : ""} yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </DashboardLayout>
  );
}