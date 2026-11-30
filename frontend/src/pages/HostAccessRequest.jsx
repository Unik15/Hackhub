import React, { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import AuthLayout from "@/components/auth/AuthLayout";
import { Field, authInputClass, AuthSubmitButton } from "@/components/auth/AuthFormControls";
import { useAuth } from "@/context/AuthContext";
import { submitHostAccessRequest } from "@/services/hostAccessService";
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

const requestSchema = z.object({
  organizationName: z.string().trim().min(1, "Organization name is required.").max(200),
  organizerType: z.string().min(1, "Select an organizer type."),
  reason: z.string().trim().min(10, "Please provide at least 10 characters.").max(1000),
  website: z.string().trim().url("Enter a valid URL.").optional().or(z.literal("")),
});

export default function HostAccessRequest() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const submittingRef = useRef(false);
  const [formError, setFormError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(requestSchema),
    defaultValues: {
      organizationName: "",
      organizerType: "",
      reason: "",
      website: "",
    },
  });

  const onSubmit = async (values) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setFormError("");
    try {
      await submitHostAccessRequest({
        ...values,
        website: values.website?.trim() || undefined,
      });
      toast({
        title: "Request submitted",
        description: "Our team will review your request and notify you.",
      });
      navigate("/host/request-status", { replace: true });
    } catch (err) {
      const apiError = err?.response?.data;
      if (apiError?.code === "REQUEST_ALREADY_PENDING" || apiError?.code === "REQUEST_ALREADY_APPROVED") {
        navigate("/host/request-status", { replace: true });
        return;
      }
      const message = getErrorMessage(err, "Couldn't submit your request.");
      setFormError(message);
      toast({ variant: "destructive", title: "Couldn't submit", description: message });
    } finally {
      submittingRef.current = false;
    }
  };

  const busy = isSubmitting;

  return (
    <AuthLayout
      title="Request Organizer Access"
      subtitle="Interested in hosting hackathons on HackHub? Submit a request to our administration team."
      footer={
        <>
          <Link to="/dashboard" className="font-medium hover:underline" style={{ color: "#F2A93B" }}>
            Back to dashboard
          </Link>
        </>
      }
    >
      <Seo title="Request Organizer Access" noindex />

      {user && (
        <div className="mb-5 rounded border border-white/10 bg-white/[0.03] px-3.5 py-3">
          <p className="text-xs text-white/60">Requesting as</p>
          <p className="text-sm font-medium text-white">{user.name}</p>
          <p className="text-xs text-white/50">{user.email}</p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Organization name" error={errors.organizationName?.message}>
          <input
            autoComplete="organization"
            {...register("organizationName")}
            placeholder="Tech Club Hackathons"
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
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23F4F5FA' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
              backgroundRepeat: "no-repeat",
              backgroundPosition: "right 0.75rem center",
              paddingRight: "2.25rem",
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

        <Field label="Reason for requesting access" error={errors.reason?.message}>
          <textarea
            {...register("reason")}
            rows={4}
            placeholder="Tell us why you want to host hackathons on HackHub…"
            disabled={busy}
            className={authInputClass(errors.reason)}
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

        <AuthSubmitButton busy={busy} label="Submit Request" busyLabel="Submitting…" />
      </form>
    </AuthLayout>
  );
}