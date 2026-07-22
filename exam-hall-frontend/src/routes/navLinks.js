// Centralised so the sidebar and the router config can never drift apart.
export const STUDENT_LINKS = [
  { to: "/student", label: "Dashboard" },
  { to: "/student/timetable", label: "Timetable" },
  { to: "/student/seat-finder", label: "Seat finder" },
  { to: "/student/navigate", label: "Navigate" },
  { to: "/student/profile", label: "Profile" },
];

// UPDATED -- "Book a hall" (the ad-hoc CA/internal booking tool) removed
// per request: reps now only book halls through the "Hall requests" flow
// staff explicitly assigns to them, not by browsing and booking any free
// hall directly. The page/route still exist in the backend (so "My
// bookings" and cancelling old bookings keep working) -- just no longer
// reachable from the sidebar.
export const REP_LINKS = [
  { to: "/rep", label: "My exam" },
  { to: "/rep/hall-requests", label: "Hall requests" }, // final-exam requests from staff
  { to: "/rep/bookings", label: "My bookings" },
  { to: "/rep/timetable", label: "Timetable" },
  { to: "/rep/navigate", label: "Navigate" },
  { to: "/rep/profile", label: "Profile" },
];

// UPDATED -- Analytics removed: it duplicated the dashboard's utilization
// metric and its "avg attendance" figure was a hardcoded placeholder with
// no real data behind it, so it had no purpose distinct from the dashboard.
// NEW -- "My schedule" added: exams a staff member is the confirmed
// incharge for (only shows exams they personally accepted).
export const STAFF_LINKS = [
  { to: "/staff", label: "Dashboard" },
  { to: "/staff/halls", label: "Manage halls" },
  { to: "/staff/allocate", label: "Allocate exams" },
  { to: "/staff/my-schedule", label: "My schedule" },
  { to: "/staff/manage-users", label: "Manage users" },
  { to: "/staff/profile", label: "Profile" },
];
