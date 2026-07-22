import Sidebar from "./Sidebar";
import ThemeToggle from "./ThemeToggle";
import NotificationBell from "./NotificationBell"; // NEW

export default function DashboardLayout({ links, children }) {
  return (
    // h-screen + overflow-hidden locks this outer box to exactly the
    // browser window's height, so nothing inside can ever push the
    // page wider/taller than the screen itself.
    <div className="flex h-screen overflow-hidden bg-bg">
      <Sidebar links={links} />

      <div className="flex flex-1 flex-col overflow-hidden">
        {/* shrink-0 means this bar can never be squeezed or pushed away --
            it always stays exactly this size, pinned at the top. */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-b border-border p-4">
          <NotificationBell />
          <ThemeToggle />
        </div>

        {/* Only THIS area scrolls. overflow-x-hidden stops wide tables
            from stretching the whole page sideways -- if a table is too
            wide, wrap that specific table in its own <div className="overflow-x-auto">
            instead of letting the whole layout stretch. */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden px-6 pb-10 pt-4 md:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}