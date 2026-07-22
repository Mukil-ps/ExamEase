import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Spinner from "./Spinner";

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, checkingSession } = useAuth();

  // While there's no backend yet, this lets you open any dashboard
  // directly by URL during development, without needing to log in.
  // It automatically stops working the moment you build for production.
  if (import.meta.env.DEV) return children;

  if (checkingSession) {
    return (
      <div className="flex h-screen items-center justify-center bg-bg">
        <Spinner label="Checking your session..." />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" />;

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={`/${user.role}`} />;
  }

  return children;
}