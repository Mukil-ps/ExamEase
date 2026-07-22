import { useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import { STAFF_LINKS } from "../../routes/navLinks";
import { api } from "../../services/api";
import Spinner from "../../components/Spinner";

/**
 * Two separate forms on one page, solving two of your questions at once:
 *
 * 1. "How does a rep get identified, since they're a student too?"
 *    A rep is literally the SAME User document as a student -- same email,
 *    same login -- just with `role` changed from "student" to "rep" on
 *    that one document. No duplicate accounts, no email conflict. This
 *    form just tells the backend "flip this existing student's role."
 *
 * 2. "How do staff get their own credentials by email?"
 *    Only an EXISTING staff member can create a new one here (never a
 *    public signup form). The backend generates a random temporary
 *    password and emails it directly to the new staff member.
 */
export default function ManageUsers() {
  // --- Promote to rep ---
  const [promoteEmail, setPromoteEmail] = useState("");
  const [promoteMsg, setPromoteMsg] = useState("");
  const [promoteError, setPromoteError] = useState("");
  const [promoting, setPromoting] = useState(false);

  async function handlePromote(e) {
    e.preventDefault();
    setPromoteError(""); setPromoteMsg("");
    setPromoting(true);
    try {
      const res = await api.post("/staff/users/promote-rep", { email: promoteEmail });
      setPromoteMsg(res.data.message);
      setPromoteEmail("");
    } catch (err) {
      setPromoteError(err.response?.data?.message || "Couldn't promote this user.");
    } finally {
      setPromoting(false);
    }
  }

  // --- Invite new staff ---
  const [staffForm, setStaffForm] = useState({ name: "", email: "", department: "" });
  const [inviteMsg, setInviteMsg] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [inviting, setInviting] = useState(false);

  async function handleInvite(e) {
    e.preventDefault();
    setInviteError(""); setInviteMsg("");
    setInviting(true);
    try {
      const res = await api.post("/staff/users/invite-staff", staffForm);
      setInviteMsg(res.data.message);
      setStaffForm({ name: "", email: "", department: "" });
    } catch (err) {
      setInviteError(err.response?.data?.message || "Couldn't create this staff account.");
    } finally {
      setInviting(false);
    }
  }

  return (
    <DashboardLayout links={STAFF_LINKS}>
      {/* --- Section 1: promote an existing student to rep --- */}
      <div className="max-w-lg rounded-card bg-panel p-6">
        <p className="text-lg font-semibold">Promote a student to rep</p>
        <p className="mt-1 text-sm text-muted">
          Enter the student's registered email. Their existing account becomes a rep --
          no new account is created, and they'll be redirected to the rep dashboard
          next time they log in.
        </p>

        <form onSubmit={handlePromote} className="mt-4 flex flex-wrap gap-2">
          <input
            value={promoteEmail}
            onChange={(e) => setPromoteEmail(e.target.value)}
            placeholder="student@student.annauniv.edu"
            className="input flex-1"
          />
          <button disabled={promoting} className="rounded-field bg-dark px-5 text-sm font-medium text-white disabled:opacity-70">
            {promoting ? <Spinner /> : "Promote"}
          </button>
        </form>

        {promoteMsg && <p className="mt-3 text-sm text-green-700">{promoteMsg}</p>}
        {promoteError && <p className="mt-3 text-sm text-red-600">{promoteError}</p>}
      </div>

      {/* --- Section 2: invite a brand new staff account --- */}
      <div className="mt-8 max-w-lg rounded-card bg-panel p-6">
        <p className="text-lg font-semibold">Invite a new staff member</p>
        <p className="mt-1 text-sm text-muted">
          A temporary password is generated automatically and emailed directly to them.
          They'll be asked to change it on first login.
        </p>

        <form onSubmit={handleInvite} className="mt-4 flex flex-col gap-3">
          <input
            required
            value={staffForm.name}
            onChange={(e) => setStaffForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Full name"
            className="input"
          />
          <input
            required
            type="email"
            value={staffForm.email}
            onChange={(e) => setStaffForm((f) => ({ ...f, email: e.target.value }))}
            placeholder="staff.email@annauniv.edu"
            className="input"
          />
          <input
            value={staffForm.department}
            onChange={(e) => setStaffForm((f) => ({ ...f, department: e.target.value }))}
            placeholder="Department"
            className="input"
          />
          <button disabled={inviting} className="rounded-field bg-dark py-3 text-sm font-medium text-white disabled:opacity-70">
            {inviting ? <Spinner label="Sending invite..." /> : "Send invite"}
          </button>
        </form>

        {inviteMsg && <p className="mt-3 text-sm text-green-700">{inviteMsg}</p>}
        {inviteError && <p className="mt-3 text-sm text-red-600">{inviteError}</p>}
      </div>
    </DashboardLayout>
  );
}
