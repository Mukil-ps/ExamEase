import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import SearchableSelect from "../../components/SearchableSelect";
import { STAFF_LINKS } from "../../routes/navLinks";
import { api, cachedGet, invalidateCache } from "../../services/api";
import Spinner from "../../components/Spinner";
import { formatTimeSlot, to24Hour, isSlotPast, todayDateInputValue } from "../../utils/time";
import { useAuth } from "../../context/AuthContext"; // NEW -- needed to know who's logged in, for the createdBy check below

const DEPARTMENTS = ["CSE", "ECE", "Mech", "Civil", "IT", "EEE", "MCA"];

// NEW -- exam type, matches the backend's Timetable.examType enum
const EXAM_TYPES = ["CA", "CA Lab", "Semester", "Semester Lab"];

const EMPTY_FORM = {
  subject: "",
  examType: EXAM_TYPES[0], // NEW
  department: DEPARTMENTS[0],
  section: "",
  category: "Regular",
  students: "",
  date: "",
  timeSlot: "", // NEW -- set once time sessions load, see the useEffect below
};

// NEW -- form for adding a new staff-defined time session (12-hour picker,
// never raw 24-hour input)
const EMPTY_SESSION_FORM = {
  label: "",
  startHour: "9", startMinute: "00", startPeriod: "AM",
  endHour: "12", endMinute: "00", endPeriod: "PM",
};

export default function AllocateExams() {
  const { user } = useAuth(); // NEW -- used below to only show "Last-minute change" to this exam's own creator
  const [form, setForm] = useState(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [halls, setHalls] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  // NEW -- staff-editable time sessions (replaces the old hardcoded TIME_SLOTS array)
  const [timeSlots, setTimeSlots] = useState([]);
  const [showSessionManager, setShowSessionManager] = useState(false);
  const [sessionForm, setSessionForm] = useState(EMPTY_SESSION_FORM);
  const [savingSession, setSavingSession] = useState(false);

  function loadTimeSlots() {
    api.get("/halls/timeslots").then((res) => {
      const slots = res.data.timeSlots || [];
      setTimeSlots(slots);
      // Default the create-exam form to the first available session once slots load
      setForm((f) => (f.timeSlot ? f : { ...f, timeSlot: slots[0] ? formatTimeSlot(slots[0]) : "" }));
    });
  }

  function load() {
    setLoading(true);
    api
      .get("/staff/allocate")
      .then((res) => setEntries(res.data.entries || []))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    loadTimeSlots(); // NEW
    cachedGet("/staff/halls").then((data) => setHalls(data.halls || []));
  }, []);

  // NEW -- for TODAY's date, drop sessions that have already started/passed
  // (backend rejects these too, this just avoids offering them at all).
  const availableTimeSlots = timeSlots.filter((t) => !isSlotPast(form.date, t));

  useEffect(() => {
    if (form.timeSlot && !availableTimeSlots.some((t) => formatTimeSlot(t) === form.timeSlot)) {
      setForm((f) => ({ ...f, timeSlot: availableTimeSlots[0] ? formatTimeSlot(availableTimeSlots[0]) : "" }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.date, timeSlots]);

  async function handleCreate(e) {
    e.preventDefault();
    setCreating(true);
    setError("");
    try {
      await api.post("/staff/allocate", form);
      setForm((f) => ({ ...EMPTY_FORM, timeSlot: f.timeSlot })); // keep the last-used session selected
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't create this exam entry.");
    } finally {
      setCreating(false);
    }
  }

  // NEW -- add a new time session from the 12-hour picker
  async function handleAddSession(e) {
    e.preventDefault();
    setSavingSession(true);
    setError("");
    try {
      const startTime = to24Hour(sessionForm.startHour, sessionForm.startMinute, sessionForm.startPeriod);
      const endTime = to24Hour(sessionForm.endHour, sessionForm.endMinute, sessionForm.endPeriod);
      await api.post("/staff/timeslots", { label: sessionForm.label, startTime, endTime });
      setSessionForm(EMPTY_SESSION_FORM);
      loadTimeSlots();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't add that time session.");
    } finally {
      setSavingSession(false);
    }
  }

  // NEW -- remove a time session
  async function handleDeleteSession(id) {
    await api.delete(`/staff/timeslots/${id}`);
    loadTimeSlots();
  }

  async function withBusy(id, fn) {
    setBusyId(id);
    setError("");
    try {
      await fn();
      invalidateCache("/staff");
      load();
    } catch (err) {
      setError(err.response?.data?.message || "That action didn't go through.");
    } finally {
      setBusyId(null);
    }
  }

  const fetchStaff = (query) =>
    api.get("/staff/users/staff", { params: { search: query } }).then((res) =>
      res.data.staff.map((s) => ({ id: s._id, label: s.name, sublabel: s.department || s.email }))
    );
  const fetchReps = (query) =>
    api.get("/staff/users/reps", { params: { search: query } }).then((res) =>
      res.data.reps.map((r) => ({ id: r._id, label: r.name, sublabel: r.section || r.department || r.email }))
    );

  return (
    <DashboardLayout links={STAFF_LINKS}>
      <p className="text-lg font-semibold">Create an exam entry</p>
      <form onSubmit={handleCreate} className="mt-4 flex flex-wrap items-end gap-2 rounded-card bg-panel p-4">
        <Field label="Subject">
          <input required value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} placeholder="Data Structures" className="input w-44" />
        </Field>
        <Field label="Exam type">
          <select value={form.examType} onChange={(e) => setForm((f) => ({ ...f, examType: e.target.value }))} className="input w-32">
            {EXAM_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Department">
          <select value={form.department} onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))} className="input w-28">
            {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </Field>
        <Field label="Section">
          <input required value={form.section} onChange={(e) => setForm((f) => ({ ...f, section: e.target.value.toUpperCase() }))} placeholder="B" className="input w-20" />
        </Field>
        <Field label="Category">
          <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="input w-36">
            <option>Regular</option>
            <option>Self-supporting</option>
          </select>
        </Field>
        <Field label="Students">
          <input type="number" value={form.students} onChange={(e) => setForm((f) => ({ ...f, students: e.target.value }))} placeholder="60" className="input w-24" />
        </Field>
        <Field label="Exam date">
          {/* NEW -- min stops the date picker itself from offering any past date, on top of
              the backend rejecting one anyway (see timeSlotGuard.js) and the Time slot dropdown
              below filtering out today's already-passed sessions. */}
          <input required type="date" min={todayDateInputValue()} value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} className="input w-40" />
        </Field>
        <Field label="Time slot">
          <select required value={form.timeSlot} onChange={(e) => setForm((f) => ({ ...f, timeSlot: e.target.value }))} className="input w-56">
            <option value="" disabled>Select a session...</option>
            {availableTimeSlots.map((t) => (
              <option key={t._id} value={formatTimeSlot(t)}>{formatTimeSlot(t)}</option>
            ))}
          </select>
        </Field>
        <button disabled={creating} className="rounded-field bg-dark px-5 py-3 text-sm font-medium text-white disabled:opacity-70">
          {creating ? <Spinner label="Creating..." /> : "Create"}
        </button>
        <button
          type="button"
          onClick={() => setShowSessionManager((s) => !s)}
          className="rounded-field bg-panelSoft px-4 py-3 text-sm font-medium text-muted"
        >
          {showSessionManager ? "Hide sessions" : "Manage time sessions"}
        </button>
      </form>

      {/* NEW -- staff-editable time sessions, shown/hidden by the "Manage time sessions" button above.
          Sessions added here immediately show up in the "Time slot" dropdown, AND on the rep's
          ad-hoc CA/internal booking page, since both read from the same GET /api/halls/timeslots list. */}
      {showSessionManager && (
        <div className="mt-3 rounded-card bg-panel p-4">
          <p className="text-sm font-semibold">Time sessions</p>
          <p className="mt-1 text-xs text-muted">
            These are shared across Allocate Exams and the rep's "Book a hall" page -- always shown in
            12-hour AM/PM format, however they're stored.
          </p>

          <div className="mt-3 flex flex-col gap-2">
            {timeSlots.map((t) => (
              <div key={t._id} className="flex items-center justify-between rounded-field bg-panelSoft px-3 py-2 text-sm">
                <span>{formatTimeSlot(t)}</span>
                <button onClick={() => handleDeleteSession(t._id)} className="text-xs text-red-600 hover:underline">
                  Remove
                </button>
              </div>
            ))}
            {timeSlots.length === 0 && <p className="text-xs text-muted">No sessions yet -- add one below.</p>}
          </div>

          <form onSubmit={handleAddSession} className="mt-4 flex flex-wrap items-end gap-2">
            <Field label="Session name">
              <input required value={sessionForm.label} onChange={(e) => setSessionForm((f) => ({ ...f, label: e.target.value }))} placeholder="Forenoon" className="input w-32" />
            </Field>
            <Field label="Start">
              <TimePicker value={sessionForm} prefix="start" onChange={setSessionForm} />
            </Field>
            <Field label="End">
              <TimePicker value={sessionForm} prefix="end" onChange={setSessionForm} />
            </Field>
            <button disabled={savingSession} className="rounded-field bg-dark px-4 py-3 text-xs font-medium text-white disabled:opacity-70">
              {savingSession ? <Spinner label="Adding..." /> : "Add session"}
            </button>
          </form>
        </div>
      )}

      {error && <p className="mt-3 rounded-field bg-red-100 px-3 py-2 text-xs text-red-600">{error}</p>}

      <p className="mt-8 text-lg font-semibold">Allocations</p>
      {loading ? (
        <div className="mt-4"><Spinner label="Loading..." /></div>
      ) : (
        <table className="mt-4 w-full text-sm">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-2 font-normal">Subject</th>
              <th className="font-normal">Type</th>
              <th className="font-normal">Exam date</th>
              <th className="font-normal">Incharge</th>
              <th className="font-normal">Hall</th>
              <th className="font-normal">Status</th>
              <th className="font-normal">Actions</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((row) => (
              <tr key={row.id} className="border-t border-panel align-top">
                <td className="py-3">{row.subject}</td>
                <td className="py-3 text-xs text-muted">{row.examType}</td>
                <td className="py-3">{row.date}</td>

                {/* Incharge column */}
                <td className="py-3">
                  <StatusChip
                    status={row.inChargeStatus}
                    confirmedLabel={row.inCharge}
                    pendingLabel={row.inChargeCandidate}
                  />
                  {row.inChargeStatus !== "Accepted" && (
                    <div className="mt-2">
                      <SearchableSelect
                        placeholder="Assign incharge..."
                        fetchOptions={fetchStaff}
                        onSelect={(opt) =>
                          withBusy(row.id, () => api.post(`/staff/allocate/${row.id}/assign-incharge`, { staffId: opt.id }))
                        }
                      />
                    </div>
                  )}
                </td>

                {/* Hall column */}
                <td className="py-3">
                  <HallStatusChip row={row} />
                  {row.hallStatus === "NotRequested" && (
                    <div className="mt-2">
                      <SearchableSelect
                        placeholder="Assign rep..."
                        fetchOptions={fetchReps}
                        onSelect={(opt) =>
                          withBusy(row.id, () => api.post(`/staff/allocate/${row.id}/assign-rep`, { repId: opt.id }))
                        }
                      />
                    </div>
                  )}
                  {row.hallStatus === "AwaitingApproval" && (
                    <div className="mt-2 flex gap-2">
                      <button
                        disabled={busyId === row.id}
                        onClick={() => withBusy(row.id, () => api.post(`/staff/allocate/${row.id}/approve-hall`))}
                        className="rounded-field bg-dark px-3 py-1 text-xs font-medium text-white disabled:opacity-70"
                      >
                        Approve
                      </button>
                      <button
                        disabled={busyId === row.id}
                        onClick={() => withBusy(row.id, () => api.post(`/staff/allocate/${row.id}/reject-hall`))}
                        className="rounded-field bg-panelSoft px-3 py-1 text-xs font-medium text-muted"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                  {row.status === "Published" && (
                    <div className="mt-2">
                      {/* NEW -- last-minute hall changes are restricted to whichever
                          staff member created this exam (row.createdBy, set once at
                          creation -- see staffController.allocateExam). Everyone else
                          sees a disabled note instead of the control; the backend
                          enforces this too (staffController.changeHallLastMinute
                          returns 403 for anyone else), so this isn't just cosmetic. */}
                      {String(row.createdBy) === String(user?._id) ? (
                        <>
                          <label className="text-xs text-muted">Last-minute change:</label>
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (!e.target.value) return;
                              withBusy(row.id, () => api.put(`/staff/allocate/${row.id}/change-hall`, { hallId: e.target.value }));
                              e.target.value = "";
                            }}
                            className="input mt-1 w-40 text-xs"
                          >
                            <option value="">Change hall...</option>
                            {halls.map((h) => (
                              <option key={h.id || h._id} value={h.id || h._id}>{h.name}</option>
                            ))}
                          </select>
                        </>
                      ) : (
                        <p className="text-xs text-muted">Only the staff member who created this exam can change its hall.</p>
                      )}
                    </div>
                  )}
                </td>

                <td className="py-3">
                  <span className={`rounded-field px-2 py-1 text-xs ${row.status === "Published" ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}`}>
                    {row.status}
                  </span>
                  {/* NEW -- publishing is a deliberate, explicit action now (it used to
                      happen automatically the instant both incharge+hall were confirmed).
                      This button only appears once readyToPublish is true (both confirmed,
                      not already published) -- see isReadyToPublish in staffController.js.
                      Since Allocate Exams only ever lists exams THIS staff member created
                      (listAllocations is scoped server-side), every row here is already
                      theirs to publish -- no extra ownership check needed on the frontend,
                      though the backend's publishExam endpoint checks it anyway. */}
                  {row.readyToPublish && (
                    <button
                      disabled={busyId === row.id}
                      onClick={() => withBusy(row.id, () => api.post(`/staff/allocate/${row.id}/publish`))}
                      className="mt-2 block rounded-field bg-dark px-3 py-1 text-xs font-medium text-white disabled:opacity-70"
                    >
                      Publish
                    </button>
                  )}
                </td>
                <td className="py-3 text-xs text-muted">{busyId === row.id && <Spinner />}</td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr><td colSpan={7} className="py-6 text-center text-muted">No exams allocated yet -- create one above.</td></tr>
            )}
          </tbody>
        </table>
      )}
    </DashboardLayout>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="text-xs font-medium">{label}</label>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function StatusChip({ status, confirmedLabel, pendingLabel }) {
  if (status === "Accepted") return <span className="rounded-field bg-green-100 px-2 py-1 text-xs text-green-800">{confirmedLabel}</span>;
  if (status === "Pending") return <span className="rounded-field bg-yellow-100 px-2 py-1 text-xs text-yellow-800">Pending: {pendingLabel}</span>;
  if (status === "Rejected") return <span className="rounded-field bg-red-100 px-2 py-1 text-xs text-red-700">Rejected -- reassign</span>;
  return <span className="rounded-field bg-panelSoft px-2 py-1 text-xs text-muted">Not assigned</span>;
}

// NEW -- 12-hour hour/minute/AM-PM picker, used by the "Add session" form
// so staff never have to type or read a 24-hour time anywhere in the app.
function TimePicker({ value, prefix, onChange }) {
  const hourKey = `${prefix}Hour`, minuteKey = `${prefix}Minute`, periodKey = `${prefix}Period`;
  return (
    <div className="flex items-center gap-1">
      <select
        value={value[hourKey]}
        onChange={(e) => onChange((f) => ({ ...f, [hourKey]: e.target.value }))}
        className="input w-16"
      >
        {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => <option key={h} value={h}>{h}</option>)}
      </select>
      <span className="text-muted">:</span>
      <select
        value={value[minuteKey]}
        onChange={(e) => onChange((f) => ({ ...f, [minuteKey]: e.target.value }))}
        className="input w-16"
      >
        {["00", "15", "30", "45"].map((m) => <option key={m} value={m}>{m}</option>)}
      </select>
      <select
        value={value[periodKey]}
        onChange={(e) => onChange((f) => ({ ...f, [periodKey]: e.target.value }))}
        className="input w-16"
      >
        <option>AM</option>
        <option>PM</option>
      </select>
    </div>
  );
}

function HallStatusChip({ row }) {
  if (row.hallStatus === "Confirmed") return <span className="rounded-field bg-green-100 px-2 py-1 text-xs text-green-800">{row.hall}</span>;
  if (row.hallStatus === "AwaitingApproval") return <span className="rounded-field bg-yellow-100 px-2 py-1 text-xs text-yellow-800">Awaiting approval: {row.hall}</span>;
  if (row.hallStatus === "AwaitingHall") return <span className="rounded-field bg-panelSoft px-2 py-1 text-xs text-muted">Requested from {row.assignedRep}</span>;
  return <span className="rounded-field bg-panelSoft px-2 py-1 text-xs text-muted">Not requested</span>;
}
