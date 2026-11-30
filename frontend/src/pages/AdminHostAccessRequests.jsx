import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, X, Clock, User, Mail, Building, Globe, FileText } from "lucide-react";
import Seo from "@/components/Seo";
import AdminNavTabs from "@/components/AdminNavTabs";
import {
  fetchHostAccessRequests,
  fetchHostAccessRequestDetail,
  approveHostAccessRequest,
  rejectHostAccessRequest,
} from "@/services/adminHostAccess";
import { getErrorMessage } from "@/utils/errors";
import { toast } from "@/hooks/use-toast";

const FILTERS = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "completed", label: "Completed" },
  { value: "all", label: "All" },
];

const STATUS_STYLES = {
  pending: "bg-secondary/10 text-secondary",
  approved: "bg-primary/15 text-primary",
  rejected: "bg-destructive/10 text-destructive",
  completed: "bg-emerald-500/10 text-emerald-400",
  cancelled: "bg-muted text-muted-foreground",
};

export default function AdminHostAccessRequests() {
  const [status, setStatus] = useState("pending");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [note, setNote] = useState("");
  const [acting, setActing] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchHostAccessRequests(status);
      setItems(data);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't load requests."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [status]);

  const openDetail = async (id) => {
    try {
      const data = await fetchHostAccessRequestDetail(id);
      setSelected(id);
      setDetail(data);
      setNote("");
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: getErrorMessage(err) });
    }
  };

  const closeDetail = () => {
    setSelected(null);
    setDetail(null);
    setNote("");
  };

  const handleApprove = async () => {
    if (!selected) return;
    setActing(true);
    try {
      await approveHostAccessRequest(selected, note);
      toast({ title: "Approved", description: "Request approved. Student notified." });
      closeDetail();
      load();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: getErrorMessage(err) });
    } finally {
      setActing(false);
    }
  };

  const handleReject = async () => {
    if (!selected || !note.trim()) {
      toast({ variant: "destructive", title: "Note required", description: "Please provide a rejection reason." });
      return;
    }
    setActing(true);
    try {
      await rejectHostAccessRequest(selected, note);
      toast({ title: "Rejected", description: "Request rejected. Student notified." });
      closeDetail();
      load();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: getErrorMessage(err) });
    } finally {
      setActing(false);
    }
  };

  const pendingCount = items.filter((i) => i.status === "pending").length;

  return (
    <div className="container py-12">
      <Seo title="Host Access Requests" noindex />

      <AdminNavTabs />

      <div className="mb-8">
        <h1 className="font-heading text-3xl sm:text-4xl">Host Access Requests</h1>
        <p className="mt-2 font-body text-sm text-muted-foreground">
          Review and approve student requests for organizer access.
        </p>
      </div>

      {/* Stats */}
      <div className="mb-6 grid grid-cols-3 gap-4">
        <div className="rounded border border-border bg-card p-4 text-center">
          <p className="font-stub text-2xl font-semibold text-foreground">{pendingCount}</p>
          <p className="text-xs text-muted-foreground">Pending</p>
        </div>
        <div className="rounded border border-border bg-card p-4 text-center">
          <p className="font-stub text-2xl font-semibold text-foreground">
            {items.filter((i) => i.status === "approved").length}
          </p>
          <p className="text-xs text-muted-foreground">Approved</p>
        </div>
        <div className="rounded border border-border bg-card p-4 text-center">
          <p className="font-stub text-2xl font-semibold text-foreground">
            {items.filter((i) => i.status === "rejected").length}
          </p>
          <p className="text-xs text-muted-foreground">Rejected</p>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setStatus(f.value)}
            className={`rounded px-3 py-1.5 text-xs font-ui font-semibold uppercase tracking-wider transition-colors ${
              status === f.value
                ? "bg-primary text-primary-foreground"
                : "border border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No requests found.</p>
      ) : (
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="px-4 py-3 text-left font-ui text-xs font-semibold uppercase tracking-wider text-muted-foreground">Student</th>
                <th className="px-4 py-3 text-left font-ui text-xs font-semibold uppercase tracking-wider text-muted-foreground">Organization</th>
                <th className="px-4 py-3 text-left font-ui text-xs font-semibold uppercase tracking-wider text-muted-foreground">Type</th>
                <th className="px-4 py-3 text-left font-ui text-xs font-semibold uppercase tracking-wider text-muted-foreground">Requested</th>
                <th className="px-4 py-3 text-left font-ui text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</th>
                <th className="px-4 py-3 text-left font-ui text-xs font-semibold uppercase tracking-wider text-muted-foreground">Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{item.user_id?.substring(0, 8)}…</p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{item.organization_name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{item.organizer_type?.replace(/_/g, " ")}</td>
                  <td className="px-4 py-3 text-muted-foreground">{new Date(item.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-ui font-medium capitalize ${STATUS_STYLES[item.status] || ""}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => openDetail(item.id)}
                      className="rounded border border-border px-3 py-1 text-xs font-ui text-foreground hover:bg-muted"
                    >
                      Review
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail modal */}
      {selected && detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-lg border border-border bg-card p-6">
            <h2 className="font-heading text-xl text-foreground mb-4">Request Details</h2>
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Student</p>
                <p className="text-foreground">{detail.user?.name || "N/A"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Email</p>
                <p className="text-foreground">{detail.user?.email || "N/A"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Organization</p>
                <p className="text-foreground">{detail.request?.organization_name}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Type</p>
                <p className="text-foreground">{detail.request?.organizer_type?.replace(/_/g, " ")}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Reason</p>
                <p className="text-foreground">{detail.request?.reason}</p>
              </div>
              {detail.request?.website && (
                <div>
                  <p className="text-xs text-muted-foreground">Website</p>
                  <a href={detail.request.website} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                    {detail.request.website}
                  </a>
                </div>
              )}
              <div>
                <p className="text-xs text-muted-foreground">Status</p>
                <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-ui font-medium capitalize ${STATUS_STYLES[detail.request?.status] || ""}`}>
                  {detail.request?.status}
                </span>
              </div>
              {detail.request?.admin_note && (
                <div>
                  <p className="text-xs text-muted-foreground">Admin Note</p>
                  <p className="text-foreground">{detail.request.admin_note}</p>
                </div>
              )}
            </div>

            {detail.request?.status === "pending" && (
              <div className="mt-5 space-y-3">
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Review note (required for rejection)"
                  rows={3}
                  className="w-full rounded-md border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleApprove}
                    disabled={acting}
                    className="flex-1 rounded bg-primary px-4 py-2 text-sm font-ui font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {acting ? "Processing…" : "Approve"}
                  </button>
                  <button
                    onClick={handleReject}
                    disabled={acting}
                    className="flex-1 rounded border border-destructive bg-destructive/10 px-4 py-2 text-sm font-ui font-semibold text-destructive hover:bg-destructive/20 disabled:opacity-50"
                  >
                    {acting ? "Processing…" : "Reject"}
                  </button>
                </div>
              </div>
            )}

            <button
              onClick={closeDetail}
              className="mt-4 w-full rounded border border-border px-4 py-2 text-sm font-ui text-muted-foreground hover:text-foreground"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}