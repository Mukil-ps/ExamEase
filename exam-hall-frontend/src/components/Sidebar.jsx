import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/**
 * ONE sidebar component, shared by student, rep, AND staff dashboards.
 * Fixing logout here fixes it everywhere at once, since all three roles
 * render this exact same component with a different `links` array.
 */
export default function Sidebar({ links }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  /**
   * FIX: previously this was `onClick={logout}` directly -- calling logout()
   * cleared the session, but nothing ever navigated anywhere afterward, so
   * the person stayed stuck on the same dashboard page (which would then
   * immediately fail every subsequent API call since the session was gone).
   * Now we explicitly wait for logout() to finish, THEN navigate to "/".
   */
  async function handleLogout() {
    await logout();
    navigate("/");
  }

  return (
    <aside className="flex w-72 shrink-0 flex-col border-r border-border bg-sidebar px-4 py-6 text-white">
      <p className="mb-8 px-2 text-lg font-semibold tracking-wide">EXAMEASE</p>

      <nav className="flex flex-1 flex-col gap-1">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end
            className={({ isActive }) =>
              `rounded-field px-3 py-2 text-sm font-medium transition-colors ${
                isActive ? "bg-sidebarSoft" : "text-white/85 hover:bg-sidebarSoft/60"
              }`
            }
          >
            {link.label}
          </NavLink>
        ))}
      </nav>

      <button
        onClick={handleLogout}
        className="rounded-field px-3 py-2 text-left text-sm font-medium text-white/85 hover:bg-white/10"
      >
        Logout
      </button>
    </aside>
  );
}
