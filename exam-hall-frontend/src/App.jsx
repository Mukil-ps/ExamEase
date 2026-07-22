import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Spinner from "./components/Spinner";
import Home from "./pages/Home";
import Login from "./pages/Login";

const Register = lazy(() => import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));

const StudentDashboard = lazy(() => import("./pages/student/Dashboard"));
const StudentTimetable = lazy(() => import("./pages/student/Timetable"));
const SeatFinder = lazy(() => import("./pages/student/SeatFinder"));
const Navigate_ = lazy(() => import("./pages/student/Navigate"));
const StudentProfile = lazy(() => import("./pages/student/Profile"));

const MyExam = lazy(() => import("./pages/rep/MyExam"));
const RepHallRequests = lazy(() => import("./pages/rep/HallRequests")); // final-exam requests from staff
const MyBookings = lazy(() => import("./pages/rep/MyBookings"));
const RepTimetable = lazy(() => import("./pages/rep/Timetable"));

const StaffDashboard = lazy(() => import("./pages/staff/Dashboard"));
const ManageHalls = lazy(() => import("./pages/staff/ManageHalls"));
const AllocateExams = lazy(() => import("./pages/staff/AllocateExams"));
const MySchedule = lazy(() => import("./pages/staff/MySchedule")); // NEW -- confirmed-incharge's own schedule
const ManageUsers = lazy(() => import("./pages/staff/ManageUsers"));
const StaffProfile = lazy(() => import("./pages/staff/Profile"));

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg">
      <Spinner label="Loading..." />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />

              <Route path="/student" element={<ProtectedRoute allowedRoles={["student"]}><StudentDashboard /></ProtectedRoute>} />
              <Route path="/student/timetable" element={<ProtectedRoute allowedRoles={["student"]}><StudentTimetable /></ProtectedRoute>} />
              <Route path="/student/seat-finder" element={<ProtectedRoute allowedRoles={["student"]}><SeatFinder /></ProtectedRoute>} />
              <Route path="/student/navigate" element={<ProtectedRoute allowedRoles={["student"]}><Navigate_ /></ProtectedRoute>} />
              <Route path="/student/profile" element={<ProtectedRoute allowedRoles={["student"]}><StudentProfile /></ProtectedRoute>} />

              <Route path="/rep" element={<ProtectedRoute allowedRoles={["rep"]}><MyExam /></ProtectedRoute>} />
              {/* Final-exam hall requests staff assigns to this rep -- this is now the ONLY way a
                  rep books a hall; the old "/rep/book" ad-hoc tool was removed per request. */}
              <Route path="/rep/hall-requests" element={<ProtectedRoute allowedRoles={["rep"]}><RepHallRequests /></ProtectedRoute>} />
              <Route path="/rep/bookings" element={<ProtectedRoute allowedRoles={["rep"]}><MyBookings /></ProtectedRoute>} />
              <Route path="/rep/timetable" element={<ProtectedRoute allowedRoles={["rep"]}><RepTimetable /></ProtectedRoute>} />
              {/* FIX: this route didn't exist before -- it's the reason
                  the rep dashboard's "Navigate to hall" button appeared
                  broken. Reuses the exact same Navigate_ component a
                  student uses -- geolocation, geofence check, Dijkstra
                  route, Sigma.js rendering, all identical. */}
              <Route path="/rep/navigate" element={<ProtectedRoute allowedRoles={["rep"]}><Navigate_ /></ProtectedRoute>} />
              {/* FIX: same idea -- reuses the exact same StudentProfile
                  component, since the backend's /api/rep/profile route
                  (see repRoutes.js) points at the identical restricted
                  update logic as a student's profile. */}
              <Route path="/rep/profile" element={<ProtectedRoute allowedRoles={["rep"]}><StudentProfile /></ProtectedRoute>} />

              <Route path="/staff" element={<ProtectedRoute allowedRoles={["staff"]}><StaffDashboard /></ProtectedRoute>} />
              <Route path="/staff/halls" element={<ProtectedRoute allowedRoles={["staff"]}><ManageHalls /></ProtectedRoute>} />
              <Route path="/staff/allocate" element={<ProtectedRoute allowedRoles={["staff"]}><AllocateExams /></ProtectedRoute>} />
              <Route path="/staff/manage-users" element={<ProtectedRoute allowedRoles={["staff"]}><ManageUsers /></ProtectedRoute>} />
              <Route path="/staff/profile" element={<ProtectedRoute allowedRoles={["staff"]}><StaffProfile /></ProtectedRoute>} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
