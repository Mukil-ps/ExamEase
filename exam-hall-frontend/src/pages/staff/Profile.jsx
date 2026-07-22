import { useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import { STAFF_LINKS } from "../../routes/navLinks";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import Spinner from "../../components/Spinner";

/**
 * Same "draft copy" editing pattern as the student profile page: `draft`
 * is a working copy of `user` that inputs read/write while editing, and
 * `user` (the real, saved data) only updates once the backend confirms
 * the save succeeded. Only `phone` is actually editable here -- name,
 * qualification, designation, department, and years of experience are
 * all set by whoever created the staff account and shown read-only.
 */
export default function StaffProfile() {
  const { user, setUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(user || {});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function startEditing() {
    setDraft({ ...user });
    setError("");
    setEditing(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      // Reuses the SAME /student/profile endpoint -- the backend's
      // requireRole("student", "rep") on that route would block a staff
      // account though, so staff profile updates go through a small
      // staff-specific endpoint instead (see staffController.updateOwnProfile).
      const res = await api.put("/staff/profile", { phone: draft.phone });
      setUser(res.data.user);
      setEditing(false);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save your changes. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardLayout links={STAFF_LINKS}>
      <div className="max-w-md rounded-card bg-panel p-6">
        <div className="flex items-center gap-4">
          {/* Shows an actual image if profilePicUrl is set, otherwise falls
              back to initials in a circle -- same idea as the student page. */}
          {user?.profilePicUrl ? (
            <img src={user.profilePicUrl} alt="" className="h-14 w-14 rounded-full object-cover" />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-panelSoft text-lg font-semibold text-accent">
              {(user?.name || "?").slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <p className="text-lg font-semibold">
              {user?.qualification ? `${user.qualification} ` : ""}
              {user?.name}
            </p>
            <p className="text-sm text-muted">{user?.designation}</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-6 flex flex-col gap-4">
          <ProfileField label="Department" value={user?.department} editing={false} />
          <ProfileField label="Years of experience" value={user?.yearsOfExperience} editing={false} />
          <ProfileField label="Email" value={user?.email} editing={false} />
          <ProfileField
            label="Phone"
            value={editing ? draft.phone : user?.phone}
            editing={editing}
            onChange={(v) => setDraft((d) => ({ ...d, phone: v }))}
          />

          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="mt-2 flex gap-3">
            {editing ? (
              <>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center rounded-field bg-dark px-5 py-2 text-sm font-medium text-white disabled:opacity-70"
                >
                  {saving ? <Spinner label="Saving..." /> : "Save changes"}
                </button>
                <button type="button" onClick={() => setEditing(false)} className="rounded-field px-5 py-2 text-sm font-medium text-muted">
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={startEditing}
                className="rounded-field bg-dark px-5 py-2 text-sm font-medium text-white"
              >
                Edit phone number
              </button>
            )}
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}

function ProfileField({ label, value, editing, onChange }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      {editing ? (
        <input value={value || ""} onChange={(e) => onChange(e.target.value)} className="input mt-2" />
      ) : (
        <p className="mt-2 rounded-field bg-input px-4 py-3 text-sm text-muted">{value || "—"}</p>
      )}
    </label>
  );
}
