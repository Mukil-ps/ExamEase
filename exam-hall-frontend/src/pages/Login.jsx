import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Spinner from "../components/Spinner";

const ROLE_TABS = ["Student", "Staff", "Rep"];

const PLACEHOLDERS = {
  Student: "2025189028@student.annauniv.edu",
  Staff: "uvanthika@annauniv.edu",
  Rep: "2025189050@student.annauniv.edu",
};

export default function Login() {
  const [role, setRole] = useState("Student");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  function validate() {
    const errors = {};
    if (!identifier.trim()) errors.identifier = "Roll number or email is required.";
    if (!password) errors.password = "Password is required.";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    if (!validate()) return;

    setSubmitting(true);
    try {
      const user = await login(identifier.trim(), password);
      navigate(`/${user.role}`);
    } catch (err) {
      // FIX -- this used to ALWAYS show "Invalid credentials", no matter
      // what actually went wrong. That's exactly what made this look like
      // "login stops working after several tries, and only a backend
      // restart fixes it": after 5 login attempts in 15 minutes from the
      // same machine (see loginLimiter in rateLimiters.js -- 5 attempts /
      // 15 min per IP, which you hit fast when testing several role
      // logins back to back), the backend correctly starts responding
      // with 429 "Too many login attempts. Please try again in 15
      // minutes." -- but this screen was swallowing that real message and
      // showing "Invalid credentials" instead, which looks identical to a
      // wrong password. Restarting the backend "fixed" it because
      // express-rate-limit's counter lives in memory and resets on
      // restart -- not because anything was actually broken.
      // Now the ACTUAL backend message is shown, so a rate limit reads as
      // a rate limit, a network error reads as a network error, and a
      // truly wrong password still reads as "Invalid credentials."
      setServerError(err.response?.data?.message || "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-bg px-4">
      {/* Left branding text -- hidden on small screens, shown on wider ones */}
      <div className="absolute left-8 top-10 hidden max-w-xs md:block lg:left-16">
        <p className="text-2xl font-bold text-muted">EXAMEASE</p>
        <p className="mt-4 text-sm text-muted">
          ExamEase is a centralized exam hall management and navigation system built for CEG.
          It replaces the usual last-minute scramble of checking free rooms, texting reps, and
          asking around for hall numbers with one live, structured platform.
        </p>
      </div>

      <div className="w-full max-w-md rounded-card bg-panel p-8">
        <h1 className="text-center text-xl font-bold">Log in</h1>
        <p className="mt-1 text-center text-lg font-semibold">Access your exam hall dashboard.</p>

        {/* Role tabs -- purely a UI hint, the real role always comes back from the backend */}
        <div className="mt-6 flex overflow-hidden rounded-t-lg">
          {ROLE_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setRole(tab)}
              className={`flex-1 py-3 text-sm font-semibold ${
                role === tab ? "bg-[#f3ece7] text-ink" : "text-ink/80"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <form className="mt-6 flex flex-col gap-5" onSubmit={handleSubmit}>
          <div>
            <label className="text-sm font-semibold">Roll number or email</label>
            <input
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={PLACEHOLDERS[role]}
              className="input mt-2"
            />
            {fieldErrors.identifier && <p className="mt-1 text-xs text-red-600">{fieldErrors.identifier}</p>}
          </div>

          <div>
            <label className="text-sm font-semibold">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="input mt-2"
            />
            {fieldErrors.password && <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>}
            <Link to="/forgot-password" className="mt-2 block text-right text-sm font-semibold text-[#1d4ed8]">
              Forgot password?
            </Link>
          </div>

          {serverError && <p className="text-xs text-red-600">{serverError}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-field bg-[#241c17] py-3 text-sm font-semibold text-white disabled:opacity-70"
          >
            {submitting ? <Spinner label="Signing in..." /> : "Login"}
          </button>
        </form>
      </div>

      {/* Bottom-right register prompt, matching the design */}
      <div className="absolute bottom-10 right-8 hidden text-right md:block lg:right-16">
        <p className="font-semibold text-muted">Don't have an account?</p>
        <Link to="/register" className="mt-2 inline-block rounded-field bg-[#241c17] px-6 py-2 text-sm font-semibold text-white">
          Register
        </Link>
      </div>
    </div>
  );
}