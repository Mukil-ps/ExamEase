import { Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { api } from "../services/api"; // NEW import -- needed to actually submit the contact form

const FAQS = [
  { q: "Who can use ExamEase?", a: "Any student, rep, or staff member at CEG with a valid college email." },
  { q: "How do I know my exam hall?", a: "Log in and check your dashboard -- it shows your next exam's hall, date, and seat number." },
  { q: "What if I forget my password?", a: "Use the 'Forgot password' link on the login page to reset it via email." },
  { q: "Can staff self-register?", a: "No. Staff accounts are created by an existing staff member and credentials are emailed directly." },
];

const features = [
  { icon: "📍", title: "Live hall status", body: "See free halls instantly, no need to ask around." },
  { icon: "🧭", title: "Campus navigation", body: "Directions from where you are to any hall, specially for freshers." },
  { icon: "📋", title: "Transparent process", body: "Stay informed with our clear and honest approach." },
  { icon: "🪑", title: "Seat finder", body: "Look up your seat number in seconds." },
];

function useRevealOnScroll() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return [ref, visible];
}

export default function Home() {
  const [openFaq, setOpenFaq] = useState(null);
  const [heroImgRef, heroImgVisible] = useRevealOnScroll();
  const [heroTextRef, heroTextVisible] = useRevealOnScroll();

  // ---------------------------------------------------------------------
  // NEW: contact form state + submit handler. This is the actual fix for
  // "FAQ email is static." contactStatus tracks the form's progress so we
  // can show a spinner label, then a success message, then hide the form
  // entirely once it's been submitted.
  // ---------------------------------------------------------------------
  const [contactEmail, setContactEmail] = useState("");
  const [contactStatus, setContactStatus] = useState(""); // "" | "sending" | "sent" | "error"

  async function handleContactSubmit(e) {
    e.preventDefault(); // still needed to stop the browser's default full-page-reload form behavior
    if (!contactEmail.trim()) return;
    setContactStatus("sending");
    try {
      await api.post("/contact", { email: contactEmail }); // NEW -- actually hits the backend now
      setContactStatus("sent");
      setContactEmail("");
    } catch {
      setContactStatus("error");
    }
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="flex items-center justify-between px-8 py-6 md:px-16">
        <p className="text-lg font-semibold">EXAMEASE</p>
        <nav className="hidden gap-8 text-sm font-medium text-ink/80 md:flex">
          <a href="#home">Home</a>
          <a href="#about">About us</a>
          <a href="#faq">FAQ</a>
          <a href="#contact">Contact</a>
        </nav>
        <Link to="/login" className="rounded-field bg-dark px-5 py-2 text-sm font-medium text-white">
          Login
        </Link>
      </header>

      <section id="home" className="grid gap-10 px-8 py-10 md:grid-cols-2 md:px-16 md:py-16">
        <div
          ref={heroTextRef}
          className={`flex flex-col justify-center gap-5 transition-all duration-700 ${
            heroTextVisible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
          }`}
        >
          <h1 className="text-4xl font-bold leading-tight md:text-5xl">Never miss an exam hall again</h1>
          <p className="max-w-md text-muted">
            Live hall availability, timetables, and navigation for students, reps, and staff in one place.
          </p>
          <Link to="/login" className="w-fit rounded-field bg-dark px-6 py-3 text-sm font-medium text-white">
            Login
          </Link>
        </div>

        <img
          ref={heroImgRef}
          src="/campus-building.jpg"
          alt="College building"
          className={`h-64 w-full rounded-2xl object-cover transition-all duration-700 md:h-96 ${
            heroImgVisible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
          }`}
        />
      </section>

      <section id="about" className="bg-white px-8 py-16 text-center md:px-16">
        <h2 className="text-2xl font-bold">About us</h2>
        <p className="mx-auto mt-4 max-w-2xl text-muted">
          ExamEase is a centralized exam hall management and navigation system built for CEG. It replaces the
          usual last-minute scramble of checking free rooms, texting reps, and asking around for hall numbers
          with one live, structured platform.
        </p>

        <div className="mx-auto mt-10 grid max-w-4xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <FeatureCard key={f.title} {...f} />
          ))}
        </div>
      </section>

      <section id="faq" className="bg-bg px-8 py-16 md:px-16">
        <h2 className="text-center text-2xl font-bold">Frequently asked questions</h2>
        <div className="mx-auto mt-8 max-w-2xl">
          {FAQS.map((item, i) => (
            <div key={item.q} className="border-b border-panel">
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="flex w-full items-center justify-between py-4 text-left font-medium"
              >
                {item.q}
                <span className="text-muted">{openFaq === i ? "\u2212" : "+"}</span>
              </button>
              {openFaq === i && <p className="pb-4 text-sm text-muted">{item.a}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------------
          FIX: this section used to be a form with onSubmit={(e) =>
          e.preventDefault()} and nothing else -- clicking Submit did
          genuinely nothing. Now it calls the real backend, shows a
          "Sending..." state on the button, and replaces the form with a
          confirmation message on success.
      --------------------------------------------------------------- */}
      <section className="bg-bg px-8 pb-16 text-center md:px-16">
        {contactStatus === "sent" ? (
          <p className="mx-auto mt-2 max-w-md text-sm text-green-700">Thanks! We'll be in touch.</p>
        ) : (
          <form className="mx-auto mt-2 flex max-w-md flex-col gap-3 sm:flex-row" onSubmit={handleContactSubmit}>
            <input
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="Enter your email address..."
              className="flex-1 rounded-field bg-input px-4 py-3 text-sm outline-none"
            />
            <button
              disabled={contactStatus === "sending"}
              className="rounded-field bg-dark px-6 py-3 text-sm font-medium text-white disabled:opacity-70"
            >
              {contactStatus === "sending" ? "Sending..." : "Submit"}
            </button>
          </form>
        )}
        {contactStatus === "error" && (
          <p className="mt-2 text-xs text-red-600">Something went wrong. Please try again.</p>
        )}
      </section>

      <footer
        id="contact"
        className="grid gap-8 bg-panel px-8 py-10 text-center text-sm md:grid-cols-3 md:px-16 md:text-left"
      >
        <div>
          <p className="font-semibold">EXAMEASE</p>
          <p className="mt-2 text-muted">All in one place, updated in real time, and accurate for everyone at once.</p>
        </div>
        <div>
          <p className="font-semibold">Contact us</p>
          <p className="mt-2 text-muted">support@examease.app</p>
        </div>
        <div>
          <p className="font-semibold">Built by</p>
          <p className="mt-2 text-muted">Designed and developed by a CEG student.</p>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, body }) {
  const [ref, visible] = useRevealOnScroll();
  return (
    <div
      ref={ref}
      className={`rounded-card bg-panelSoft p-5 text-left transition-all duration-700 ${
        visible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
      }`}
    >
      <span className="text-2xl" aria-hidden="true">{icon}</span>
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted">{body}</p>
    </div>
  );
}
