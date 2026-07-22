import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import { STAFF_LINKS } from "../../routes/navLinks";
import { cachedGet } from "../../services/api";

export default function Analytics() {
  const [data, setData] = useState(null);

  useEffect(() => {
    cachedGet("/staff/analytics").then(setData);
  }, []);

  const bars = data?.utilizationByBlock || [];
  const max = Math.max(1, ...bars.map((b) => b.value));

  return (
    <DashboardLayout links={STAFF_LINKS}>
      <div className="grid grid-cols-3 gap-4">
        <Metric label="Utilization" value={data ? `${data.utilization}%` : null} />
        <Metric label="Most booked" value={data?.mostBooked} />
        <Metric label="Avg attendance" value={data ? `${data.avgAttendance}%` : null} />
      </div>

      <p className="mt-8 text-sm font-medium text-muted">Hall utilization by block</p>
      <div className="mt-4 flex h-40 items-end gap-6 px-2">
        {bars.map((b) => (
          <div key={b.block} className="flex flex-col items-center gap-2">
            <div className="w-8 rounded-t bg-[#A97C73]" style={{ height: `${(b.value / max) * 100}%` }} />
            <span className="text-xs text-muted">Block {b.block}</span>
          </div>
        ))}
      </div>
    </DashboardLayout>
  );
}

function Metric({ label, value }) {
  return (
    <div className="rounded-field bg-panel p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value ?? "—"}</p>
    </div>
  );
}