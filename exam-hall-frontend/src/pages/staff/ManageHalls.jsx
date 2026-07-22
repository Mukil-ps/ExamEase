import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import { STAFF_LINKS } from "../../routes/navLinks";
import { cachedGet, api, invalidateCache } from "../../services/api";
import Spinner from "../../components/Spinner";
import { useAuth } from "../../context/AuthContext"; // NEW -- need to know if this staff member is an admin

export default function ManageHalls() {
  const { user } = useAuth(); // NEW
  const [halls, setHalls] = useState([]);

  // FIX: previously the "Add hall" button existed but had no form behind
  // it at all -- clicking it did nothing. showForm now toggles a real
  // form open/closed, and newHall holds what's being typed into it.
  const [showForm, setShowForm] = useState(false);
  const [newHall, setNewHall] = useState({ name: "", block: "", floor: "", capacity: "", type: "Theory" });
  const [saving, setSaving] = useState(false);

  function load() {
    cachedGet("/staff/halls").then((data) => setHalls(data.halls || []));
  }
  useEffect(load, []);

  async function handleAddHall(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/staff/halls", newHall);
      invalidateCache("/staff");
      setShowForm(false);
      setNewHall({ name: "", block: "", floor: "", capacity: "", type: "Theory" });
      load(); // refresh the table so the new hall shows up immediately
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(hall) {
    await api.put(`/staff/halls/${hall.id}`, { active: !hall.active });
    invalidateCache("/staff");
    load();
  }

  return (
    <DashboardLayout links={STAFF_LINKS}>
      {/* NEW -- only an admin staff account can add or edit halls. Everyone
          else can still see this whole page (they need it to pick halls
          elsewhere in the app), just without the "Add hall" button or the
          ability to toggle Active/Inactive below. The backend enforces
          this too (requireAdmin on POST/PUT /api/staff/halls -- see
          staffRoutes.js), so this is a real permission, not just hidden UI. */}
      {user?.isAdmin ? (
        <div className="flex justify-end">
          <button
            onClick={() => setShowForm((v) => !v)}
            className="rounded-field bg-dark px-5 py-2 text-sm font-medium text-white"
          >
            {showForm ? "Cancel" : "Add hall"}
          </button>
        </div>
      ) : (
        <p className="text-right text-xs text-muted">Only an admin staff account can add or edit halls.</p>
      )}

      {showForm && user?.isAdmin && (
        <form onSubmit={handleAddHall} className="mt-4 flex flex-wrap items-end gap-2 rounded-card bg-panel p-4">
          <div>
            <label className="text-xs font-medium">Hall name</label>
            <input
              required
              value={newHall.name}
              onChange={(e) => setNewHall((h) => ({ ...h, name: e.target.value }))}
              placeholder="LT-204"
              className="input mt-1 w-32"
            />
          </div>
          <div>
            <label className="text-xs font-medium">Block</label>
            <input
              required
              value={newHall.block}
              onChange={(e) => setNewHall((h) => ({ ...h, block: e.target.value }))}
              placeholder="A"
              className="input mt-1 w-24"
            />
          </div>
          <div>
            <label className="text-xs font-medium">Floor</label>
            <input
              required
              type="number"
              value={newHall.floor}
              onChange={(e) => setNewHall((h) => ({ ...h, floor: e.target.value }))}
              placeholder="2"
              className="input mt-1 w-20"
            />
          </div>
          <div>
            <label className="text-xs font-medium">Capacity</label>
            <input
              required
              type="number"
              value={newHall.capacity}
              onChange={(e) => setNewHall((h) => ({ ...h, capacity: e.target.value }))}
              placeholder="90"
              className="input mt-1 w-24"
            />
          </div>
          <div>
            <label className="text-xs font-medium">Type</label>
            <select
              value={newHall.type}
              onChange={(e) => setNewHall((h) => ({ ...h, type: e.target.value }))}
              className="input mt-1 w-28"
            >
              <option>Theory</option>
              <option>Lab</option>
            </select>
          </div>
          <button disabled={saving} className="rounded-field bg-dark px-4 py-3 text-sm font-medium text-white disabled:opacity-70">
            {saving ? <Spinner /> : "Save"}
          </button>
        </form>
      )}

      <table className="mt-4 w-full text-sm">
        <thead>
          <tr className="text-left text-muted">
            <th className="py-2 font-normal">Hall</th>
            <th className="font-normal">Block</th>
            <th className="font-normal">Floor</th>
            <th className="font-normal">Capacity</th>
            <th className="font-normal">Type</th>
            <th className="font-normal">Status</th>
          </tr>
        </thead>
        <tbody>
          {halls.map((h) => (
            <tr key={h.id || h._id} className="border-t border-panel">
              <td className="py-2">{h.name}</td>
              <td>{h.block}</td>
              <td>{h.floor}</td>
              <td>{h.capacity}</td>
              <td>{h.type}</td>
              <td>
                {user?.isAdmin ? (
                  <button
                    onClick={() => toggleStatus(h)}
                    className={`rounded-field px-2 py-1 text-xs ${
                      h.active ? "bg-green-100 text-green-800" : "bg-panelSoft text-muted"
                    }`}
                  >
                    {h.active ? "Active" : "Inactive"}
                  </button>
                ) : (
                  <span
                    className={`rounded-field px-2 py-1 text-xs ${
                      h.active ? "bg-green-100 text-green-800" : "bg-panelSoft text-muted"
                    }`}
                  >
                    {h.active ? "Active" : "Inactive"}
                  </span>
                )}
              </td>
            </tr>
          ))}
          {halls.length === 0 && (
            <tr>
              <td colSpan={6} className="py-6 text-center text-muted">
                No halls yet -- click "Add hall" above to create your first one.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </DashboardLayout>
  );
}
