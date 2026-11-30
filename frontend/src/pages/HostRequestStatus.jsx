import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, CheckCircle, Clock, XCircle, ArrowRight } from "lucide-react";
import AuthLayout from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { fetchHostAccessStatus } from "@/services/hostAccessService";
import { getErrorMessage } from "@/utils/errors";
import { toast } from "@/hooks/use-toast";
import Seo from "@/components/Seo";

export default function HostRequestStatus() {
  const navigate = useNavigate();
  const { user, hasRole, refresh } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const result = await fetchHostAccessStatus();
        if (!cancelled) setData(result);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, "Couldn't load request status."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  const handleCompleteOnboarding = () => {
    navigate("/host/onboard");
  };

  const handleResubmit = () => {
    navigate("/host/request-access");
  };

  if (loading) {
    return (
      <AuthLayout title="Request Status" subtitle="Loading your request details…">
        <Seo title="Request Status" noindex />
        <div className="flex items-center justify-center py-12">
          <Loader2 size={24} className="animate-spin text-[#F2A93B]" />
        </div>
      </AuthLayout>
    );
  }

  if (error) {
    return (
      <AuthLayout title="Request Status" subtitle="Something went wrong.">
        <Seo title="Request Status" noindex />
        <p className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</p>
      </AuthLayout>
    );
  }

  const request = data?.request;
  const status = data?.status || "none";

  if (status === "none") {
    return (
      <AuthLayout
        title="No Request Found"
        subtitle="You haven't submitted a host access request yet."
        footer={
          <>
            <Link to="/host/request-access" className="font-medium hover:underline" style={{ color: "#F2A93B" }}>
              Submit a request
            </Link>
          </>
        }
      >
        <Seo title="Request Status" noindex />
        <p className="text-sm text-white/60">Submit a request to become an organizer.</p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Request Status"
      subtitle="Track your organizer access request."
      footer={
        <>
          <Link to="/dashboard" className="font-medium hover:underline" style={{ color: "#F2A93B" }}>
            Back to dashboard
          </Link>
        </>
      }
    >
      <Seo title="Request Status" noindex />

      <div className="mb-5 rounded border border-white/10 bg-white/[0.03] px-3.5 py-3">
        <p className="text-xs text-white/60">Organization</p>
        <p className="text-sm font-medium text-white">{request.organization_name}</p>
        <p className="mt-2 text-xs text-white/60">Type</p>
        <p className="text-sm text-white/80">{request.organizer_type?.replace(/_/g, " ")}</p>
        <p className="mt-2 text-xs text-white/60">Submitted</p>
        <p className="text-sm text-white/80">{new Date(request.created_at).toLocaleDateString()}</p>
      </div>

      {status === "pending" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded border border-[#F2A93B]/40 bg-[#F2A93B]/10 px-3.5 py-3">
            <Clock size={18} className="shrink-0" style={{ color: "#F2A93B" }} />
            <div>
              <p className="text-sm font-medium text-white">Request Pending</p>
              <p className="text-xs text-white/60">
                Your request has been submitted. Our administration team will review it shortly.
              </p>
            </div>
          </div>
        </div>
      )}

      {status === "approved" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-3">
            <CheckCircle size={18} className="shrink-0 text-emerald-400" />
            <div>
              <p className="text-sm font-medium text-white">Request Approved!</p>
              <p className="text-xs text-white/60">
                You can now complete your Organizer Profile to start hosting hackathons.
              </p>
            </div>
          </div>
          <Button
            type="button"
            onClick={handleCompleteOnboarding}
            className="w-full"
          >
            Complete Organizer Onboarding <ArrowRight size={14} className="ml-1" />
          </Button>
        </div>
      )}

      {status === "rejected" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded border border-red-500/40 bg-red-500/10 px-3.5 py-3">
            <XCircle size={18} className="shrink-0 text-red-400" />
            <div>
              <p className="text-sm font-medium text-white">Request Not Approved</p>
              <p className="text-xs text-white/60">
                Unfortunately, your request was not approved at this time.
              </p>
              {request.admin_note && (
                <p className="mt-2 text-xs text-white/80">
                  <strong>Reason:</strong> {request.admin_note}
                </p>
              )}
            </div>
          </div>
          <Button
            type="button"
            onClick={handleResubmit}
            variant="outline"
            className="w-full"
          >
            Resubmit Request
          </Button>
        </div>
      )}

      {status === "completed" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-3">
            <CheckCircle size={18} className="shrink-0 text-emerald-400" />
            <div>
              <p className="text-sm font-medium text-white">Onboarding Complete</p>
              <p className="text-xs text-white/60">
                You are now an organizer. Head to your dashboard.
              </p>
            </div>
          </div>
          <Button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="w-full"
          >
            Go to Dashboard <ArrowRight size={14} className="ml-1" />
          </Button>
        </div>
      )}
    </AuthLayout>
  );
}

