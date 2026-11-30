import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bookmark, ChevronDown, LogOut, Plus, Settings, Ticket, User } from "lucide-react";
import { getInitials } from "@/utils/initials";

/**
 * The "Me" menu: an initials avatar that opens the account menu.
 *
 * Desktop gets an anchored dropdown; mobile gets a full-width sheet, because the
 * navbar hides its text links on small screens. Closes on outside click, Escape,
 * and route changes.
 */
export default function UserMenu({
  user,
  displayName,
  onLogout,
  onSubmitHackathon,
  loggingOut = false,
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointerDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  const initials = getInitials(user?.name, user?.email);
  const avatarUrl = user?.avatarUrl;
  const items = [
    { to: "/me", icon: User, label: "My profile" },
    { to: "/me?tab=joined", icon: Ticket, label: "My hackathons" },
    { to: "/me?tab=saved", icon: Bookmark, label: "Saved hackathons" },
    { to: "/me?tab=settings", icon: Settings, label: "Settings" },
  ];

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex items-center gap-1.5 rounded-full p-0.5 transition-opacity hover:opacity-85"
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={user?.name || "Profile"}
            className="h-9 w-9 shrink-0 rounded-full border-4 border-card object-cover ring-1 ring-foreground/10"
          />
        ) : (
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#F7C06A] to-[#E9962A] font-heading text-sm font-bold text-[#231B08] ring-1 ring-foreground/10">
            {initials}
          </span>
        )}
        <ChevronDown
          size={14}
          className={`text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <>
          {/* Tap-away layer: also gives mobile a dimmed backdrop. */}
          <button
            type="button"
            aria-hidden="true"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-30 cursor-default bg-foreground/20 sm:bg-transparent"
          />

          <div
            role="menu"
            aria-label="Account"
            className="fixed left-3 right-3 top-20 z-40 overflow-hidden rounded-md border border-border bg-card shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[320px]"
          >
            <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={user?.name || "Profile"}
                  className="h-9 w-9 shrink-0 rounded-full border-4 border-card object-cover"
                />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F7C06A] to-[#E9962A] font-heading text-sm font-bold text-[#231B08]">
                  {initials}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate font-ui text-sm font-semibold text-foreground">
                  {displayName || user?.name || "Your account"}
                </p>
                <p className="truncate font-body text-xs text-muted-foreground">{user?.email}</p>
                <Link
                  to="/me"
                  className="mt-0.5 inline-block font-ui text-xs font-semibold text-secondary hover:underline"
                >
                  View profile →
                </Link>
              </div>
            </div>

            <div className="py-1.5">
              {onSubmitHackathon && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onSubmitHackathon();
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left font-ui text-sm text-foreground hover:bg-muted sm:hidden"
                >
                  <Plus size={16} className="text-muted-foreground" />
                  Submit hackathon
                </button>
              )}
              {items.map(({ to, icon: Icon, label }) => (
                <Link
                  key={to}
                  to={to}
                  role="menuitem"
                  className="flex items-center gap-3 px-4 py-2.5 font-ui text-sm text-foreground hover:bg-muted"
                >
                  <Icon size={16} className="text-muted-foreground" />
                  {label}
                </Link>
              ))}
            </div>

            <div className="border-t border-border py-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={onLogout}
                disabled={loggingOut}
                className="flex w-full items-center gap-3 px-4 py-2.5 font-ui text-sm text-signal hover:bg-muted disabled:opacity-50"
              >
                <LogOut size={16} />
                {loggingOut ? "Logging out…" : "Log out"}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
