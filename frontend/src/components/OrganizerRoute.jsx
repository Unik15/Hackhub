import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import PageLoader from "@/components/PageLoader";

/**
 * Guards organizer-only pages. Logged-out visitors are sent to login;
 * signed-in users without the organizer role are sent home.
 */
export default function OrganizerRoute({ children }) {
  const { user, loading, hasRole } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader />;

  if (!user) {
    return <Navigate to="/host/login" state={{ from: location }} replace />;
  }

  if (!hasRole("organizer")) {
    return <Navigate to="/" replace />;
  }

  return children;
}
