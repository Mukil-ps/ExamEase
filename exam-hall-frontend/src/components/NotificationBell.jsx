import { useEffect, useRef, useState } from "react";
import { api } from "../services/api";

/**
 * NEW -- shows up in DashboardLayout's top bar for every role. Polls
 * every 30s so a rep sees "Hall changed" show up without needing to
 * refresh the page. Clicking a notification marks it read; "Mark all
 * read" clears the unread badge in one call.
 */
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const boxRef = useRef(null);

  function load() {
    api.get("/notifications").then((res) => {
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    });
  }

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000); // NEW -- poll every 30s so changes show up without a manual refresh
    return () => clearInterval(interval);
  }, []);

  // Close the dropdown on an outside click
  useEffect(() => {
    function handleClick(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  async function handleOpen() {
    setOpen((o) => !o);
  }

  async function markRead(id) {
    await api.put(`/notifications/${id}/read`);
    load();
  }

  async function markAllRead() {
    await api.put("/notifications/read-all");
    load();
  }

  return (
    <div className="relative" ref={boxRef}>
      <button
        onClick={handleOpen}
        aria-label="Notifications"
        className="relative rounded-field p-2 text-muted hover:bg-panelSoft"
      >
        <BellIcon />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-medium text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-20 mt-2 w-80 rounded-card border border-border bg-panel p-2 shadow-lg">
          <div className="flex items-center justify-between px-2 py-1">
            <p className="text-sm font-semibold">Notifications</p>
            {unreadCount > 0 && (
              <button onClick={markAllRead} className="text-xs text-accent hover:underline">
                Mark all read
              </button>
            )}
          </div>

          <div className="mt-1 max-h-80 overflow-y-auto">
            {notifications.length === 0 && (
              <p className="px-2 py-4 text-center text-xs text-muted">No notifications yet.</p>
            )}
            {notifications.map((n) => (
              <button
                key={n.id}
                onClick={() => !n.read && markRead(n.id)}
                className={`block w-full rounded-field px-2 py-2 text-left text-xs ${
                  n.read ? "text-muted" : "bg-panelSoft font-medium"
                }`}
              >
                <p>{n.title}</p>
                <p className="mt-0.5 font-normal text-muted">{n.message}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function BellIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
