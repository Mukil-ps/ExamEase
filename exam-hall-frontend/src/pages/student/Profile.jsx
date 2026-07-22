import { useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import { STUDENT_LINKS } from "../../routes/navLinks";
import { useAuth } from "../../context/AuthContext";
import { api, invalidateCache } from "../../services/api";
import Spinner from "../../components/Spinner";

/**
 * UPDATED: name is editable again alongside phone (matches EDITABLE_FIELDS
 * = ["name", "phone"] in studentController.js). Profile picture URL field
 * removed entirely per your request -- no alternative added, since the
 * initials-circle avatar below already covers the "show something
 * identifying" need without requiring anyone to manage an image URL.
 * semester stays permanently read-only -- see the comment on ProfileField
 * below.
 */
export default function Profile() {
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
    //setSaving(true);
    setError("");
    try {
      // UPDATED -- name is sent again alongside phone
      const res = await api.put("/student/profile", { name: draft.name, phone: draft.phone });
      setUser(res.data.user);
      invalidateCache("/student");
      setEditing(false);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save your changes. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardLayout links={STUDENT_LINKS}>
      <div className="max-w-md rounded-card bg-panel p-6">
        <div className="flex items-center gap-4">
          {/* No profile picture image field anymore -- always initials,
              derived live from whatever the current name is. */}
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-panelSoft text-lg font-semibold text-accent">
            {(user?.name || "?").slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p className="text-lg font-semibold">{user?.name}</p>
            <p className="text-sm text-muted">{user?.rollNo}</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-6 flex flex-col gap-4">
          {/* UPDATED -- Full name is editable again */}
          <ProfileField
            label="Full name"
            value={editing ? draft.name : user?.name}
            editing={editing}
            onChange={(v) => setDraft((d) => ({ ...d, name: v }))}
          />
          <ProfileField
            label="Phone"
            value={editing ? draft.phone : user?.phone}
            editing={editing}
            onChange={(v) => setDraft((d) => ({ ...d, phone: v }))}
          />

          {/* Read-only fields -- these NEVER become inputs, regardless of `editing` */}
          <ProfileField label="Roll number" value={user?.rollNo} editing={false} />
          <ProfileField label="Department" value={user?.department} editing={false} />
          <ProfileField label="Category" value={user?.category} editing={false} />
          {/* Semester -- read-only always. Bumped only by staff's
              "advance semester" action once per term (see
              staffController.advanceSemester). This field never appears
              as an <input> anywhere on this page. */}
          <ProfileField label="Semester" value={user?.semester} editing={false} />
          <ProfileField label="Email" value={user?.email} editing={false} />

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
                Edit profile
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
