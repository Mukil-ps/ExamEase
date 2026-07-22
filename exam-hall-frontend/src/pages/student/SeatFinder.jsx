import { useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import { STUDENT_LINKS } from "../../routes/navLinks";
import { api } from "../../services/api";
import Spinner from "../../components/Spinner";

export default function SeatFinder() {
  const [regNo, setRegNo] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSearch(e) {
    e.preventDefault();
    setError("");
    if (!regNo.trim()) {
      setError("Enter your register number.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.get("/student/seat", { params: { regNo: regNo.trim() } });
      setResult(res.data);
    } catch (err) {
      setResult(null);
      setError("No seat found for that register number.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <DashboardLayout links={STUDENT_LINKS}>
      <form onSubmit={handleSearch} className="max-w-sm">
        <label className="block text-sm font-medium">Register number</label>
        <div className="mt-2 flex gap-2">
          <input value={regNo} onChange={(e) => setRegNo(e.target.value)} placeholder="21CS045" className="input flex-1" />
          <button type="submit" disabled={loading} className="rounded-field bg-dark px-5 text-sm font-medium text-white disabled:opacity-70">
            {loading ? <Spinner /> : "Find seat"}
          </button>
        </div>
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      </form>

      {result && (
        <div className="mt-6 max-w-sm rounded-card bg-panel p-6">
          <p className="text-sm text-muted">{result.subject}</p>
          <div className="mt-4 grid grid-cols-3 gap-4">
            <Stat label="Hall" value={result.hall} />
            <Stat label="Row" value={result.row} />
            <Stat label="Seat" value={result.seat} />
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

function Stat({ label, value }) {
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-base font-semibold">{value}</p>
    </div>
  );
}