import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import { REP_LINKS } from "../../routes/navLinks";
import { cachedGet } from "../../services/api";

export default function RepTimetable() {
  const [rows, setRows] = useState([]);
  const [profileIncomplete, setProfileIncomplete] = useState(false); // NEW

  useEffect(() => {
    cachedGet("/student/timetable").then((data) => {
      setRows(data.exams || []);
      setProfileIncomplete(!!data.profileIncomplete); // NEW
    });
  }, []);

  return (
    <DashboardLayout links={REP_LINKS}>
      {/* NEW -- same diagnostic as the student timetable page */}
      {profileIncomplete && (
        <p className="mb-4 rounded-field bg-red-100 px-3 py-2 text-xs text-red-700">
          Your profile is missing department, section, or category, so exams can't be matched to you yet.
          Contact a staff member to have your profile corrected.
        </p>
      )}

      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-muted">
            <th className="py-2 font-normal">Subject</th>
            <th className="font-normal">Date</th>
            <th className="font-normal">Hall</th>
            <th className="font-normal">In-charge</th>
            {/* FIX: "Request change" column removed entirely -- timetable
                dates/times are fixed by staff only, a rep never edits
                them directly. (A rep CAN still request a hall change on
                an already-published exam, but that's a separate action
                on the Hall Requests page, not this table.) */}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-panel">
              <td className="py-2">{row.subject}</td>
              <td>{row.date}</td>
              <td>{row.hall}</td>
              <td>{row.inCharge}</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={4} className="py-6 text-center text-muted">
                No published exams yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </DashboardLayout>
  );
}
