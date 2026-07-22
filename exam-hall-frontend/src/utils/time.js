/**
 * NEW -- TimeSlot documents store startTime/endTime as 24-hour "HH:MM"
 * (easy to validate/sort on the backend), but staff and reps should never
 * have to read or type in 24-hour clock. Everything user-facing goes
 * through these two helpers instead.
 */

/** "14:30" -> "2:30 PM" */
export function to12Hour(hhmm) {
  if (!hhmm) return "";
  const [hStr, mStr] = hhmm.split(":");
  let h = Number(hStr);
  const period = h >= 12 ? "PM" : "AM";
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${mStr} ${period}`;
}

/** { label: "Forenoon", startTime: "09:30", endTime: "12:30" } -> "Forenoon (9:30 AM - 12:30 PM)" */
export function formatTimeSlot(slot) {
  if (!slot) return "";
  return `${slot.label} (${to12Hour(slot.startTime)} - ${to12Hour(slot.endTime)})`;
}

/** "2:30 PM" style input pieces -> "14:30" 24-hour string the backend expects */
export function to24Hour(hour, minute, period) {
  let h = Number(hour) % 12;
  if (period === "PM") h += 12;
  return `${String(h).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** Local (not UTC) "YYYY-MM-DD", matching what a <input type="date"> gives back for today */
export function todayDateInputValue() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * FIX -- this used to only check TODAY's already-passed sessions. Any
 * fully past date (yesterday, last week) returned false for every slot,
 * i.e. looked fully available -- matches the same bug that was just fixed
 * on the backend in timeSlotGuard.js. Now: a date before today is past
 * for every slot; today still gets the original per-session time check;
 * any future date is untouched. Note the <input type="date"> this feeds
 * also now has a `min` of today (see AllocateExams.jsx), so this is a
 * defense-in-depth backstop more than the primary guard.
 */
export function isSlotPast(dateStr, slot) {
  if (!dateStr) return false;
  if (dateStr < todayDateInputValue()) return true; // NEW -- "YYYY-MM-DD" strings compare correctly with < / >
  if (dateStr !== todayDateInputValue()) return false; // future date -- always fine
  if (!slot?.startTime) return false;

  const today = new Date();
  const [h, m] = slot.startTime.split(":").map(Number);
  const slotStart = new Date();
  slotStart.setHours(h, m, 0, 0);

  return today > slotStart;
}
