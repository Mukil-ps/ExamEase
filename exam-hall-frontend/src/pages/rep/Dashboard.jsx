import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import { REP_LINKS } from "../../routes/navLinks";
import { api, invalidateCache } from "../../services/api";
import Spinner from "../../components/Spinner";
import { formatTimeSlot, isSlotPast, todayDateInputValue } from "../../utils/time"; // NEW

/**
 * NEW BEHAVIOR: once this rep has booked ANY hall for the currently
 * selected date+timeSlot, `myBookingForSlot` (from the backend) tells us
 * which one -- we show a banner explaining that, and disable every other
 * hall's "Book" button for that same slot, so it's impossible to
 * accidentally double-book two different halls for the same exam period.
 */
export default function RepDashboard() {
  const [filters, setFilters] = useState({ date: "", block: "", timeSlot: "" });
  const [halls, setHalls] = useState([]);
  const [timeSlots, setTimeSlots] = useState([]); // NEW -- staff-editable sessions, was a hardcoded array
  const [myBookingForSlot, setMyBookingForSlot] = useState(null); // NEW
  const [loading, setLoading] = useState(false);
  const [bookingId, setBookingId] = useState(null);
  const [bookError, setBookError] = useState(""); // NEW -- shows the backend's rejection message if it still slips through

  useEffect(() => {
    // NEW -- same sessions staff manage from Allocate Exams, so a rep never
    // sees a time slot that doesn't match what staff actually scheduled.
    api.get("/halls/timeslots").then((res) => setTimeSlots(res.data.timeSlots || []));
  }, []);

  // NEW -- for TODAY's date, drop sessions whose start time has already
  // gone by (e.g. it's 6 PM, the "Afternoon" session ran 1:30-4:30 PM).
  // For any other date this is just the full list, unfiltered.
  const availableTimeSlots = timeSlots.filter((t) => !isSlotPast(filters.date, t));

  // NEW -- if the date changes (e.g. from a future date to today) and the
  // currently-picked slot is no longer valid, clear it so a stale, already
  // -passed slot can't silently stay selected.
  useEffect(() => {
    if (filters.timeSlot && !availableTimeSlots.some((t) => formatTimeSlot(t) === filters.timeSlot)) {
      setFilters((f) => ({ ...f, timeSlot: "" }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.date, timeSlots]);

  async function handleSearch(e) {
    e?.preventDefault();
    setLoading(true);
    try {
      const res = await api.get("/rep/halls/available", { params: filters });
      setHalls(res.data.halls || []);
      setMyBookingForSlot(res.data.myBookingForSlot || null); // NEW
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    handleSearch();
  }, []);

  async function handleBook(hallId) {
    if (!filters.date || !filters.timeSlot) {
      alert("Pick a date and time slot before booking.");
      return;
    }
    setBookingId(hallId);
    setBookError("");
    try {
      await api.post("/rep/bookings", { hallId, date: filters.date, timeSlot: filters.timeSlot, purpose: "CA / Internal exam" });
      invalidateCache("/rep");
      handleSearch(); // refreshes the list AND re-checks myBookingForSlot
    } catch (err) {
      // NEW -- if the backend's guard rejects this (race condition, or
      // frontend state was stale), show its exact message rather than
      // failing silently.
      setBookError(err.response?.data?.message || "Couldn't book this hall.");
    } finally {
      setBookingId(null);
    }
  }

  return (
    <DashboardLayout links={REP_LINKS}>
      <p className="text-lg font-semibold">Book a hall for CA1</p>

      <form onSubmit={handleSearch} className="mt-4 flex flex-wrap gap-3">
        <input
          type="date"
          value={filters.date}
          onChange={(e) => setFilters((f) => ({ ...f, date: e.target.value }))}
          className="input w-40"
        />
        <select
          value={filters.block}
          onChange={(e) => setFilters((f) => ({ ...f, block: e.target.value }))}
          className="input w-32"
        >
          <option value="">All blocks</option>
          <option>A</option>
          <option>B</option>
          <option>C</option>
        </select>
        <select
          value={filters.timeSlot}
          onChange={(e) => setFilters((f) => ({ ...f, timeSlot: e.target.value }))}
          className="input w-40"
        >
          <option value="">Select time</option>
          {availableTimeSlots.map((t) => (
            <option key={t._id} value={formatTimeSlot(t)}>{formatTimeSlot(t)}</option>
          ))}
        </select>
        <button className="rounded-field bg-dark px-5 text-sm font-medium text-white">Search</button>
      </form>

      {/* NEW -- shown only when TODAY's date is picked and every session for today has already passed */}
      {filters.date === todayDateInputValue() && timeSlots.length > 0 && availableTimeSlots.length === 0 && (
        <p className="mt-3 rounded-field bg-panelSoft px-3 py-2 text-xs text-muted">
          All of today's sessions have already passed -- pick a later date, or check back tomorrow.
        </p>
      )}

      {/* NEW: banner shown once this rep has already booked a hall for this exact slot */}
      {myBookingForSlot && (
        <p className="mt-4 rounded-field bg-yellow-100 px-3 py-2 text-xs text-yellow-800">
          You've already booked <strong>{myBookingForSlot}</strong> for this date and time slot. Cancel it from
          "My bookings" if you need to book a different hall instead.
        </p>
      )}
      {bookError && <p className="mt-2 rounded-field bg-red-100 px-3 py-2 text-xs text-red-600">{bookError}</p>}

      {loading ? (
        <div className="mt-6">
          <Spinner label="Loading halls..." />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {halls.map((hall) => {
            // NEW: a hall's Book button is disabled if EITHER that specific
            // hall is already taken by someone else, OR this rep already
            // has a different hall booked for this exact slot.
            const disabledByMySlot = Boolean(myBookingForSlot) && hall.name !== myBookingForSlot;

            return (
              <div key={hall.id} className="rounded-card bg-panel p-4">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{hall.name}</p>
                  <span
                    className={`rounded-field px-2 py-1 text-xs ${
                      hall.free ? "bg-green-100 text-green-800" : "bg-red-100 text-red-700"
                    }`}
                  >
                    {hall.free ? "Free" : "Booked"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Block {hall.block}, floor {hall.floor}, {hall.capacity} seats
                </p>

                {hall.name === myBookingForSlot ? (
                  <p className="mt-3 text-xs font-medium text-accent">This is your booking for this slot</p>
                ) : hall.free ? (
                  <button
                    onClick={() => handleBook(hall.id)}
                    disabled={bookingId === hall.id || disabledByMySlot} // NEW -- disabled when this rep already booked elsewhere for this slot
                    className="mt-3 w-full rounded-field bg-dark py-2 text-sm font-medium text-white disabled:opacity-50"
                  >
                    {bookingId === hall.id ? <Spinner label="Booking..." /> : "Book"}
                  </button>
                ) : (
                  <p className="mt-3 text-xs text-muted">Booked by {hall.bookedBy}</p>
                )}
              </div>
            );
          })}
          {halls.length === 0 && (
            <p className="col-span-full py-6 text-center text-muted">
              No halls found -- try a different date, block, or search again.
            </p>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
