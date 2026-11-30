import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import AuthLayout from "@/components/auth/AuthLayout";
import { Field, authInputClass, AuthSubmitButton } from "@/components/auth/AuthFormControls";
import { hostOnboard } from "@/services/hostService";
import { fetchHostAccessStatus } from "@/services/hostAccessService";
import { useAuth } from "@/context/AuthContext";
import { toast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/utils/errors";
import Seo from "@/components/Seo";

const ORGANIZER_TYPES = [
  { value: "college_university", label: "College / University" },
  { value: "student_developer_club", label: "Student Developer Club" },
  { value: "company", label: "Company" },
  { value: "event_organization", label: "Event Organization" },
  { value: "independent_organizer", label: "Independent Organizer" },
  { value: "other", label: "Other" },
];

function organizationNameLabel(type) {
  switch (type) {
    case "college_university": return "College / University Name";
    case "student_developer_club": return "College / Club Name";
    case "company": return "Company Name";
    case "event_organization": return "Organization Name";
    case "independent_organizer": return "Organization Name (Optional)";
    case "other": return "Organization Name";
    default: return "Organization Name";
  }
}

const onboardSchema = z.object({
  organizationName: z.string().trim().min(1, "Organization name is required.").max(200),
  organizerType: z.string().min(1, "Select an organizer type."),
  designation: z.string().trim().max(100).optional().or(z.literal("")),
  website: z.string().trim().url("Enter a valid URL.").optional().or(z.literal("")),
});

export default function HostOnboard() {
  const navigate = useNavigate();
  const { user, refresh } = useAuth();
  const submittingRef = useRef(false);
  const [formError, setFormError] = useState("");
  const [prefill, setPrefill] = useState(null);
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
    watch,
  } = useForm({
    resolver: zodResolver(onboardSchema),
    defaultValues: {
      organizationName: "",
      organizerType: "",
      designation: "",
      website: "",
    },
  });

  const organizerType = watch("organizerType");

  useEffect(() => {
    async function load() {
      try {
        const status = await fetchHostAccessStatus();
        if (status?.request?.status === "approved") {
          setPrefill(status.request);
          setValue("organizationName", status.request.organization_name || "");
          setValue("organizerType", status.request.organizer_type || "");
          setValue("website", status.request.website || "");
        } else {
          // No approved request — redirect
          navigate("/host/request-access", { replace: true });
        }
      } catch {
        navigate("/host/request-access", { replace: true });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [setValue, navigate]);

  const onSubmit = async (values) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setFormError("");
    try {
      const result = await hostOnboard({
        organizationName: values.organizationName,
        organizerType: values.organizerType,
        designation: values.designation || undefined,
        website: values.website || undefined,
      });
      await refresh?.();
      toast({
        title: "Welcome, Organizer! 👋",
        description: "Your organizer profile is set up. Redirecting to your dashboard…",
      });
      setTimeout(() => navigate("/dashboard", { replace: true }), 1000);
    } catch (err) {
      const apiError = err?.response?.data;
      if (apiError?.code === "NO_APPROVED_REQUEST") {
        navigate("/host/request-access", { replace: true });
        return;
      }
      const message = getErrorMessage(err, "Couldn't complete onboarding.");
      setFormError(message);
      toast({ variant: "destructive", title: "Couldn't onboard", description: message });
    } finally {
      submittingRef.current = false;
    }
  };

  const busy = isSubmitting;

  if (loading) {
    return (
      <AuthLayout title="Organizer Onboarding" subtitle="Loading…">
        <Seo title="Onboard" noindex />
        <div className="flex items-center justify-center py-12">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#F2A93B] border-t-transparent" />
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Complete Your Organizer Profile"
      subtitle="You've been approved! Finish setting up your organizer profile."
      footer={
        <>
          <Link to="/dashboard" className="font-medium hover:underline" style={{ color: "#F2A93B" }}>
            Skip for now
          </Link>
        </>
      }
    >
      <Seo title="Onboard" noindex />

      {prefill && (
        <div className="mb-5 rounded border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-3">
          <p className="text-xs text-emerald-300">
            Your request for <strong>{prefill.organization_name}</strong> was approved.
            Complete the details below to finish onboarding.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label={organizationNameLabel(organizerType || prefill?.organizer_type)} error={errors.organizationName?.message}>
          <input
            autoComplete="organization"
            {...register("organizationName")}
            placeholder={organizationNameLabel(organizerType || prefill?.organizer_type)}
            disabled={busy}
            className={authInputClass(errors.organizationName)}
          />
        </Field>

        <Field label="Organizer type" error={errors.organizerType?.message}>
          <select
            {...register("organizerType")}
            disabled={busy}
            className="host-organizer-select"
            style={{
              width: "100%",
              borderRadius: "0.375rem",
              border: errors.organizerType ? "1px solid rgba(239,68,68,0.6)" : "1px solid rgba(255,255,255,0.1)",
              background: "#23252E",
              color: "#F4F5FA",
              padding: "0.625rem 0.875rem",
              fontSize: "0.875rem",
              outline: "none",
              cursor: "pointer",
              colorScheme: "dark",
              appearance: "none",
              WebkitAppearance: "none",
              MozAppearance: "none",
            }}
          >
            <option value="" style={{ background: "#23252E", color: "#F4F5FA" }}>Select organizer type</option>
            {ORGANIZER_TYPES.map((t) => (
              <option key={t.value} value={t.value} style={{ background: "#23252E", color: "#F4F5FA" }}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Designation / role" error={errors.designation?.message}>
          <input
            autoComplete="organization-title"
            {...register("designation")}
            placeholder="Club Lead, Organizer, Tech Lead…"
            disabled={busy}
            className={authInputClass(errors.designation)}
          />
        </Field>

        <Field label="Organization website (optional)" error={errors.website?.message}>
          <input
            type="url"
            autoComplete="url"
            {...register("website")}
            placeholder="https://yourorg.com"
            disabled={busy}
            className={authInputClass(errors.website)}
          />
        </Field>

        {formError && (
          <p role="alert" className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
            {formError}
          </p>
        )}

        <AuthSubmitButton busy={busy} label="Complete Onboarding" busyLabel="Setting up…" />
      </form>
    </AuthLayout>
  );
}