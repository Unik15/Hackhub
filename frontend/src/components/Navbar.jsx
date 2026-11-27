import React, { Suspense, lazy, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Ticket, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { toast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/utils/errors";

const SubmitModal = lazy(() => import("@/modals/SubmitModal"));

const navLinkClass = ({ isActive }) =>
  `text-xs font-ui font-semibold uppercase tracking-wider transition-colors ${
    isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"
  }`;

export default function Navbar() {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const [submitMounted, setSubmitMounted] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const firstName = user?.name?.trim().split(/\s+/)[0] || user?.email || "User";

  const openSubmit = () => {
    setSubmitMounted(true);
    setSubmitOpen(true);
  };

  const handleHostHackathon = async () => {
    if (!user) {
      navigate("/host");
      return;
    }
    if (hasRole("organizer")) {
      navigate("/dashboard");
      return;
    }
    // Student: fetch request status from backend
    try {
      const { fetchHostAccessStatus } = await import("@/services/hostAccessService");
      const data = await fetchHostAccessStatus();
      const status = data?.status;
      if (status === "approved") {
        navigate("/host/onboard");
      } else if (status === "pending" || status === "rejected") {
        navigate("/host/request-status");
      } else {
        navigate("/host/request-access");
      }
    } catch {
      navigate("/host/request-access");
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      toast({ title: "Logged out" });
      navigate("/");
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Couldn't log out",
        description: getErrorMessage(err, "Please try again."),
      });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="container grid h-20 items-center grid-cols-[1fr_auto_1fr] gap-6 px-4">
        {/* Logo — left section */}
        <Link to="/" className="flex shrink-0 items-center gap-2 justify-self-start">
          <div className="flex h-8 w-8 items-center justify-center rounded bg-primary">
            <Ticket size={16} className="text-primary-foreground" />
          </div>
          <span className="font-heading text-xl tracking-tight text-foreground">HackHub</span>
        </Link>

        {/* Center nav links — exact horizontal center of the navbar */}
        <nav className="hidden items-center gap-8 md:flex justify-self-center">
          <NavLink to="/explore" className={navLinkClass}>
            Explore
          </NavLink>
          {user && (hasRole("organizer") || hasRole("admin")) && (
            <NavLink to="/dashboard" className={navLinkClass}>
              Dashboard
            </NavLink>
          )}
          {hasRole("admin") && (
            <>
              <NavLink to="/admin/reviews" className={navLinkClass}>
                Reviews
              </NavLink>
              <NavLink to="/admin/host-access-requests" className={navLinkClass}>
                Host Requests
              </NavLink>
            </>
          )}
        </nav>

        {/* Right side — authentication actions, aligned to the right edge */}
        <div className="flex shrink-0 items-center gap-4 justify-self-end">
          {user ? (
            <div className="hidden items-center gap-4 sm:flex">
              <span className="text-sm font-ui font-medium text-muted-foreground">{firstName}</span>
              <button onClick={handleLogout} disabled={loggingOut} className="text-xs font-ui font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground disabled:opacity-50">
                {loggingOut ? "Logging out…" : "Log out"}
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="hidden text-xs font-ui font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground sm:block"
            >
              Log in
            </Link>
          )}

          <Button size="sm" className="px-5" onClick={handleHostHackathon}>
            {user ? <UploadCloud size={16} /> : null} Host Hackathon
          </Button>
        </div>
      </div>

      {submitMounted && (
        <Suspense fallback={null}>
          <SubmitModal open={submitOpen} onClose={() => setSubmitOpen(false)} />
        </Suspense>
      )}
    </header>
  );
}
