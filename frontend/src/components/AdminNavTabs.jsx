import React from "react";
import { Link, useLocation } from "react-router-dom";

const TABS = [
  { path: "/admin/reviews", label: "Hackathon Submissions" },
  { path: "/admin/host-access-requests", label: "Host Access Requests" },
];

export default function AdminNavTabs() {
  const location = useLocation();
  return (
    <div className="mb-6 flex gap-2 border-b border-border">
      {TABS.map((tab) => {
        const active = location.pathname === tab.path;
        return (
          <Link
            key={tab.path}
            to={tab.path}
            className={`px-4 py-2 text-sm font-ui font-semibold transition-colors ${
              active
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}