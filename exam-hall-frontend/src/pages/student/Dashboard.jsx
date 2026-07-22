import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import { STUDENT_LINKS } from "../../routes/navLinks";
import { cachedGet } from "../../services/api";
import { useAuth } from "../../context/AuthContext";

export default function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [nextExam, setNextExam] = useState(null);
  const [upcoming, setUpcoming] = useState([]);
  const [profileIncomplete, setProfileIncomplete] = useState(false); // NEW

  useEffect(() => {
    cachedGet("/student/dashboard").then((data) => {
      setNextExam(data.nextExam);
      setUpcoming(data.upcoming || []);
      setProfileIncomplete(!!data.profileIncomplete); // NEW
    });
  }, []);

  return (
    <DashboardLayout links={STUDENT_LINKS}>
      <p className="text-lg font-semibold text-accent">Welcome back, {user?.name || "Student"}</p>
      {(user?.department || user?.category) && (
        <p className="text-sm text-muted">
          {[user?.department, user?.category].filter(Boolean).join(", ")}
        </p>
      )}

      {/* NEW -- if department/section/category aren't all set on this account
          (most likely an account registered before those became required
          fields), no exam can ever correctly match it. Say so plainly instead
          of just silently showing nothing, which looked like "published
          exams aren't showing" when the real issue is the account's own data. */}
      {profileIncomplete && (
        <p className="mt-4 rounded-field bg-red-100 px-3 py-2 text-xs text-red-700">
          Your profile is missing department, section, or category, so exams can't be matched to you yet.
          Contact a staff member to have your profile corrected.
        </p>
      )}

      {nextExam && (
        <div className="mt-6 rounded-card bg-panel p-6">
          <p className="text-sm text-muted">Next exam</p>
          <p className="mt-1 text-lg font-semibold">{nextExam.subject}</p>
          {/* UPDATED: "Room no" is back, now showing exam.hall.roomNo
              (a real, distinct field) instead of duplicating the hall
              name. Back to 5 stats, grid restored to sm:grid-cols-5. */}
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
            <Stat label="Date" value={nextExam.date} />
            <Stat label="Time" value={nextExam.time} />
            <Stat label="Hall" value={nextExam.hall} />
            <Stat label="Room no" value={nextExam.roomNo} /> {/* UPDATED -- real room number now */}
            <Stat label="Seat" value={nextExam.seat} />
          </div>
          <button
            onClick={() => navigate("/student/navigate", { state: { hallId: nextExam.hallId } })}
            className="mt-5 rounded-field bg-dark px-5 py-2 text-sm font-medium text-white"
          >
            Navigate to hall
          </button>
        </div>
      )}

      <p className="mt-8 text-lg font-semibold text-accent">Upcoming exams</p>
      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="text-left text-muted">
            <th className="py-2 font-normal">Subject</th>
            <th className="font-normal">Date</th>
            <th className="font-normal">Hall</th>
            <th className="font-normal">Status</th>
          </tr>
        </thead>
        <tbody>
          {upcoming.map((row) => (
            <tr key={row.id} className="border-t border-panel">
              <td className="py-2">{row.subject}</td>
              <td>{row.date}</td>
              <td>{row.hall}</td>
              <td>
                <span className="rounded-field bg-green-100 px-2 py-1 text-xs text-green-800">{row.status}</span>
              </td>
            </tr>
          ))}
          {/* NEW -- previously an empty result just showed a blank table with
              no explanation, which looked identical to "this is broken." */}
          {upcoming.length === 0 && !profileIncomplete && (
            <tr>
              <td colSpan={4} className="py-6 text-center text-muted">
                No published exams for your department/section/category yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </DashboardLayout>
  );
}

function Stat({ label, value }) {
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-sm font-semibold">{value || "—"}</p>
    </div>
  );
}
