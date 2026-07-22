import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import { REP_LINKS } from "../../routes/navLinks";
import { cachedGet } from "../../services/api";
import { useAuth } from "../../context/AuthContext";

/**
 * A rep is a student first -- this hits the exact same /student/dashboard
 * endpoint a student would, which now correctly returns a real seat
 * number (see studentController.js's fix).
 */
export default function MyExam() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [nextExam, setNextExam] = useState(null);
  const [profileIncomplete, setProfileIncomplete] = useState(false); // NEW

  useEffect(() => {
    cachedGet("/student/dashboard").then((data) => {
      setNextExam(data.nextExam);
      setProfileIncomplete(!!data.profileIncomplete); // NEW
    });
  }, []);

  return (
    <DashboardLayout links={REP_LINKS}>
      <p className="text-lg font-semibold text-accent">Welcome back, {user?.name || "Rep"}</p>
      <p className="text-sm text-muted">Your own exam schedule, same as any student.</p>

      {/* NEW -- same diagnostic as the student dashboard: a rep is a student
          first for THIS page, so an incomplete profile (missing department/
          section/category) means it can never match any exam either. */}
      {profileIncomplete && (
        <p className="mt-4 rounded-field bg-red-100 px-3 py-2 text-xs text-red-700">
          Your profile is missing department, section, or category, so exams can't be matched to you yet.
          Contact a staff member to have your profile corrected.
        </p>
      )}

      {nextExam ? (
        <div className="mt-6 max-w-md rounded-card bg-panel p-6">
          <p className="text-sm text-muted">Next exam</p>
          <p className="mt-1 text-lg font-semibold">{nextExam.subject}</p>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Date" value={nextExam.date} />
            <Stat label="Time" value={nextExam.time} />
            <Stat label="Hall" value={nextExam.hall} />
            {/* FIX: this now shows a real seat, since the backend actually looks it up now */}
            <Stat label="Seat" value={nextExam.seat} />
          </div>
          <button
            // FIX: this used to point at "/rep/navigate", a route that
            // never existed -- that's why it "didn't work." It now points
            // at the shared Navigate page, mounted at /rep/navigate in
            // App.jsx (see the App.jsx update below).
            onClick={() => navigate("/rep/navigate", { state: { hallId: nextExam.hallId } })}
            className="mt-5 rounded-field bg-dark px-5 py-2 text-sm font-medium text-white"
          >
            Navigate to hall
          </button>
        </div>
      ) : (
        <p className="mt-6 text-sm text-muted">No upcoming exam found yet.</p>
      )}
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
