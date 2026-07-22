import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../services/api";
import Spinner from "../components/Spinner";

// FIX (correction 2): "MCA" added to this list.
const DEPARTMENTS = ["CSE", "ECE", "Mech", "Civil", "IT", "EEE", "MCA"];

/**
 * This page only ever creates STUDENT accounts. There is no role selector
 * anywhere on this page, and the backend's sendRegisterOtp/verifyRegisterOtp
 * controllers hardcode role: "student" regardless of what's sent -- so
 * reps and staff genuinely cannot register themselves here, by design.
 * Reps are promoted from existing student accounts by staff, and staff
 * accounts are created by other staff and emailed credentials directly.
 */
export default function Register() {
  const [step, setStep] = useState("form"); // "form" | "otp"
  const [form, setForm] = useState({
    name: "",
    rollNo: "",
    department: DEPARTMENTS[0],
    section: "", // NEW -- required now: without this, an exam's "section" filter never matched any student (see FIX note below)
    category: "Regular", // NEW -- same reason, required to match Allocate Exams' category filter
    email: "",
    password: "",
  });
  const [errors, setErrors] = useState({});
  const [emailStatus, setEmailStatus] = useState(null); // "checking" | "available" | "taken" | null
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [pendingToken, setPendingToken] = useState("");

  const navigate = useNavigate();
  const debounceRef = useRef(null);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  useEffect(() => {
    if (!form.email.includes("@")) {
      setEmailStatus(null);
      return;
    }
    setEmailStatus("checking");
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await api.get("/auth/email-available", { params: { email: form.email } });
        setEmailStatus(res.data.available ? "available" : "taken");
      } catch {
        setEmailStatus(null);
      }
    }, 500);
    return () => clearTimeout(debounceRef.current);
  }, [form.email]);

  function validateForm() {
    const e = {};
    if (!form.name.trim()) e.name = "Full name is required.";
    if (!form.rollNo.trim()) e.rollNo = "Roll number is required.";
    if (!form.section.trim()) e.section = "Section is required."; // NEW
    if (!form.email.trim()) e.email = "College email is required.";
    else if (emailStatus === "taken") e.email = "This email is already registered.";
    if (form.password.length < 8) e.password = "Password must be at least 8 characters.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSendOtp(e) {
    e.preventDefault();
    setServerError("");
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const res = await api.post("/auth/register/send-otp", form);
      setPendingToken(res.data.pendingToken);
      setStep("otp");
    } catch (err) {
      setServerError(err.response?.data?.message || "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setOtpError("");
    if (!otp.trim()) {
      setOtpError("Enter the 6-digit code sent to your email.");
      return;
    }
    setVerifying(true);
    try {
      await api.post("/auth/register/verify-otp", { email: form.email, otp, pendingToken });
      navigate("/login", { replace: true, state: { justRegistered: true } });
    } catch (err) {
      setOtpError(err.response?.data?.message || "That code is incorrect or expired.");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-bg px-4 py-10">
      <div className="absolute left-8 top-10 hidden max-w-xs md:block lg:left-16">
        <p className="text-2xl font-bold text-muted">EXAMEASE</p>
        <p className="mt-4 text-sm text-muted">
          ExamEase is a centralized exam hall management and navigation system built for CEG. It replaces the
          usual last-minute scramble of checking free rooms, texting reps, and asking around for hall numbers
          with one live, structured platform.
        </p>
      </div>

      <div className="w-full max-w-md rounded-card bg-panel p-8">
        {step === "form" ? (
          <>
            <h1 className="text-center text-xl font-bold">Create your account</h1>
            <p className="mt-1 text-center text-sm font-semibold text-muted">For students only</p>

            <form className="mt-6 flex flex-col gap-4" onSubmit={handleSendOtp} noValidate>
              <Field label="Full name" error={errors.name}>
                <input
                  value={form.name}
                  onChange={(e) => update("name", e.target.value)}
                  placeholder="ex. Mukil Karunanidhi"
                  className="input"
                />
              </Field>

              <Field label="Roll no" error={errors.rollNo}>
                <input
                  value={form.rollNo}
                  onChange={(e) => update("rollNo", e.target.value)}
                  placeholder="ex. 2025189028"
                  className="input"
                />
              </Field>

              {/* This dropdown now includes MCA, from the updated DEPARTMENTS array above */}
              <Field label="Department">
                <select value={form.department} onChange={(e) => update("department", e.target.value)} className="input">
                  {DEPARTMENTS.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </Field>

              {/* FIX -- this page used to never collect section/category at all, so
                  every self-registered account had them unset. Staff's Allocate Exams
                  filters published exams by exact department+section+category match,
                  so an unset section meant a student's/rep's dashboard could NEVER show
                  a published exam, no matter how correctly staff scheduled it. */}
              <Field label="Section" error={errors.section}>
                <input
                  value={form.section}
                  onChange={(e) => update("section", e.target.value.toUpperCase())}
                  placeholder="ex. B"
                  maxLength={2}
                  className="input"
                />
              </Field>

              <Field label="Category">
                <select value={form.category} onChange={(e) => update("category", e.target.value)} className="input">
                  <option>Regular</option>
                  <option>Self-supporting</option>
                </select>
              </Field>

              <Field label="College email" error={errors.email}>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => update("email", e.target.value)}
                  placeholder="ex.2025189028@student.annauniv.edu"
                  className="input"
                />
                {emailStatus === "checking" && <p className="mt-1 text-xs text-muted">Checking availability...</p>}
                {emailStatus === "available" && <p className="mt-1 text-xs text-green-700">Email is available.</p>}
                {emailStatus === "taken" && <p className="mt-1 text-xs text-red-600">This email is already registered.</p>}
              </Field>

              <Field label="Password" error={errors.password}>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => update("password", e.target.value)}
                  placeholder="Create your password"
                  className="input"
                />
              </Field>

              {serverError && (
                <p role="alert" className="rounded-field bg-red-100 px-3 py-2 text-xs text-red-600">
                  {serverError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || emailStatus === "checking"}
                className="mt-2 flex items-center justify-center rounded-field bg-dark py-3 text-sm font-semibold text-white disabled:opacity-70"
              >
                {submitting ? <Spinner label="Sending code..." /> : "Register"}
              </button>

              <p className="text-center text-sm font-semibold">
                Already have an account?{" "}
                <Link to="/login" className="rounded-field bg-link px-4 py-2 text-white">
                  Login
                </Link>
              </p>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-center text-xl font-bold">Verify your email</h1>
            <p className="mt-1 text-center text-sm text-muted">We sent a 6-digit code to {form.email}</p>

            <form className="mt-6 flex flex-col gap-4" onSubmit={handleVerifyOtp} noValidate>
              <Field label="Enter OTP" error={otpError}>
                <input
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="6-digit code"
                  maxLength={6}
                  className="input tracking-[0.5em]"
                />
              </Field>

              <button
                type="submit"
                disabled={verifying}
                className="flex items-center justify-center rounded-field bg-dark py-3 text-sm font-semibold text-white disabled:opacity-70"
              >
                {verifying ? <Spinner label="Verifying..." /> : "Verify and create account"}
              </button>

              <button
                type="button"
                onClick={() => setStep("form")}
                className="text-center text-sm font-semibold text-link"
              >
                Use a different email
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function Field({ label, error, children }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      <div className="mt-2">{children}</div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </label>
  );
}
