/**
 * FIX -- this used to only catch TODAY's already-passed sessions (e.g.
 * it's 6 PM and someone tries to book the 1:30-4:30 PM slot). It said
 * "any other date (including a past date entirely) isn't this guard's
 * job" -- which meant picking a fully past date, like yesterday or last
 * week, was never blocked at all: every session on a past date looked
 * "available" since the check only ever compared against TODAY.
 *
 * Now: any date strictly before today is rejected outright (no session on
 * a day that's already gone can ever be valid), and today's date still
 * gets the original per-session time check. Any future date is untouched.
 *
 * The frontend always sends a formatted label like
 * "Forenoon (9:30 AM - 12:30 PM)" (see utils/time.js's formatTimeSlot on
 * the frontend) -- the time part of this just reads the start time back
 * out of that string.
 */
export function isSlotInPast(dateInput, timeSlotLabel) {
  const date = new Date(dateInput);
  const now = new Date();

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfInputDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  // NEW -- any date before today is unconditionally in the past, regardless of time slot.
  if (startOfInputDate < startOfToday) return true;

  const isToday = startOfInputDate.getTime() === startOfToday.getTime();
  if (!isToday) return false; // a future date is always fine

  const match = /\((\d{1,2}):(\d{2})\s*(AM|PM)/i.exec(timeSlotLabel || "");
  if (!match) return false; // unrecognized format -- don't block, just skip the time check

  let [, hourStr, minuteStr, period] = match;
  let hour = Number(hourStr) % 12;
  if (period.toUpperCase() === "PM") hour += 12;

  const slotStart = new Date(now);
  slotStart.setHours(hour, Number(minuteStr), 0, 0);

  return now > slotStart;
}
