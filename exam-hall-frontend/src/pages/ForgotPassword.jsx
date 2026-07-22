import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import Spinner from "../components/Spinner";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!email.trim()) {
      setError("Please enter your registered email.");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/auth/forgot-password", { email: email.trim() });
      setSent(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4">
      <div className="w-full max-w-md rounded-card bg-panel p-8">
        <h1 className="text-center text-xl font-bold">Forgot password</h1>
        <p className="mt-1 text-center text-sm text-muted">
          Enter your registered email and we'll send you a reset link.
        </p>

        {sent ? (
          <div className="mt-6 rounded-field bg-green-100 px-4 py-3 text-center text-sm text-green-800">
            If that email is registered, a reset link is on its way. Check your inbox.
          </div>
        ) : (
          <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit}>
            <label className="block">
              <span className="text-sm font-medium">Registered email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="2025189028@student.annauniv.edu" className="input mt-2" />
              {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
            </label>

            <button type="submit" disabled={submitting}
              className="flex items-center justify-center rounded-field bg-dark py-3 text-sm font-medium text-white disabled:opacity-70">
              {submitting ? <Spinner label="Sending link..." /> : "Send reset link"}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-muted">
          Remembered it? <Link to="/login" className="font-medium text-blue-700">Back to login</Link>
        </p>
      </div>
    </div>
  );
}