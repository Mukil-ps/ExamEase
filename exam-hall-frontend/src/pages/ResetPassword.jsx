import { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { api } from "../services/api";
import Spinner from "../components/Spinner";

function getPasswordError(password) {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Z]/.test(password)) return "Include at least one uppercase letter.";
  if (!/[0-9]/.test(password)) return "Include at least one number.";
  return "";
}

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token"); // comes from the emailed reset link
  // FIX: the backend's reset link is built as
  //   ${CLIENT_URL}/reset-password?token=...&email=...
  // so email is genuinely present in the URL -- this line was simply
  // missing before, which is why reset-password always failed: the
  // backend's resetPassword controller requires BOTH token and email.
  const email = searchParams.get("email");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  const navigate = useNavigate();

  function validate() {
    const e = {};
    const strengthError = getPasswordError(password);
    if (strengthError) e.password = strengthError;
    if (confirm !== password) e.confirm = "Passwords do not match.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    if (!token || !email) {
      setServerError("This reset link is invalid. Please request a new one.");
      return;
    }
    if (!validate()) return;

    setSubmitting(true);
    try {
      // email is now included -- this was the actual fix.
      await api.post("/auth/reset-password", { email, token, password });
      navigate("/login", { replace: true, state: { passwordReset: true } });
    } catch (err) {
      setServerError(err.response?.data?.message || "This reset link is invalid or expired.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4">
      <div className="w-full max-w-md rounded-card bg-panel p-8">
        <h1 className="text-center text-xl font-bold">Reset password</h1>
        <p className="mt-1 text-center text-sm text-muted">Choose a new password below.</p>

        <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
          <label className="block">
            <span className="text-sm font-medium">New password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters, 1 uppercase, 1 number"
              className="input mt-2"
            />
            {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
          </label>

          <label className="block">
            <span className="text-sm font-medium">Confirm password</span>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Re-enter your new password"
              className="input mt-2"
            />
            {errors.confirm && <p className="mt-1 text-xs text-red-600">{errors.confirm}</p>}
          </label>

          {serverError && (
            <p role="alert" className="rounded-field bg-red-100 px-3 py-2 text-xs text-red-600">
              {serverError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex items-center justify-center rounded-field bg-dark py-3 text-sm font-medium text-white disabled:opacity-70"
          >
            {submitting ? <Spinner label="Updating..." /> : "Reset password"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          <Link to="/login" className="font-medium text-link">
            Back to login
          </Link>
        </p>
      </div>
    </div>
  );
}
