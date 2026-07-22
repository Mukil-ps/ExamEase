import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import { REP_LINKS } from "../../routes/navLinks";
import { api, invalidateCache } from "../../services/api";
import Spinner from "../../components/Spinner";

/**
 * NEW page -- final-exam hall requests staff has assigned to this rep
 * (via Allocate Exams -> "Assign rep"). This is separate from the ad-hoc
 * "Book a hall" page: those are CA/internal bookings the rep starts
 * themselves; these are final-exam requests staff is waiting on.
 */
export default function RepHallRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [suggestions, setSuggestions] = useState({}); // { [requestId]: { predictedAttendance, suggestions } }
  const [suggestingId, setSuggestingId] = useState(null);
  const [bookingId, setBookingId] = useState(null);
  const [error, setError] = useState("");

  function load() {
    setLoading(true);
    api.get("/rep/hall-requests").then((res) => setRequests(res.data.requests || [])).finally(() => setLoading(false));
  }
  useEffect(load, []);

  async function handleSuggest(id) {
    setSuggestingId(id);
    setError("");
    try {
      const res = await api.post(`/rep/hall-requests/${id}/suggest`);
      setSuggestions((s) => ({ ...s, [id]: res.data }));
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't get suggestions right now.");
    } finally {
      setSuggestingId(null);
    }
  }

  async function handleBook(id, hallId) {
    setBookingId(hallId);
    setError("");
    try {
      await api.post(`/rep/hall-requests/${id}/book`, { hallId });
      invalidateCache("/rep");
      setSuggestions((s) => {
        const next = { ...s };
        delete next[id];
        return next;
      });
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't book this hall.");
    } finally {
      setBookingId(null);
    }
  }

  return (
    <DashboardLayout links={REP_LINKS}>
      <p className="text-lg font-semibold">Hall requests from staff</p>
      <p className="mt-1 text-sm text-muted">
        These are final-exam halls staff has asked you to book. Get an ML suggestion, or just book whichever free hall fits.
      </p>

      {error && <p className="mt-3 rounded-field bg-red-100 px-3 py-2 text-xs text-red-600">{error}</p>}

      {loading ? (
        <div className="mt-6"><Spinner label="Loading requests..." /></div>
      ) : requests.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No hall requests waiting on you right now.</p>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {requests.map((r) => {
            const data = suggestions[r.id];
            return (
              <div key={r.id} className="rounded-card bg-panel p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{r.subject}</p>
                    <p className="text-xs text-muted">
                      {r.examType} · {r.department}{r.section ? ` - ${r.section}` : ""} · {r.date} · {r.timeSlot} · {r.registeredStrength} registered
                    </p>
                  </div>
                  <button
                    onClick={() => handleSuggest(r.id)}
                    disabled={suggestingId === r.id}
                    className="rounded-field bg-dark px-4 py-2 text-xs font-medium text-white disabled:opacity-70"
                  >
                    {suggestingId === r.id ? <Spinner label="Thinking..." /> : "Get ML suggestion"}
                  </button>
                </div>

                {data && (
                  <div className="mt-4">
                    <p className="text-xs text-muted">Predicted attendance: ~{data.predictedAttendance}</p>
                    <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {data.suggestions.map((h) => (
                        <div key={h.id} className="rounded-field bg-panelSoft p-3">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium">{h.name}</p>
                            {h.mlSuggested && (
                              <span className="rounded-field bg-[#F0E2DC] px-2 py-1 text-[10px] text-[#A97C73]">ML pick</span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-muted">{h.reason}</p>
                          <button
                            onClick={() => handleBook(r.id, h.id)}
                            disabled={bookingId === h.id}
                            className="mt-2 w-full rounded-field bg-dark py-1.5 text-xs font-medium text-white disabled:opacity-70"
                          >
                            {bookingId === h.id ? <Spinner label="Booking..." /> : "Book this hall"}
                          </button>
                        </div>
                      ))}
                      {data.suggestions.length === 0 && (
                        <p className="col-span-full text-xs text-muted">No free hall large enough was found for this slot.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
}
