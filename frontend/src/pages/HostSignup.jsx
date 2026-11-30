import React, { useRef, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import AuthLayout from "@/components/auth/AuthLayout";
import { Field, authInputClass, AuthSubmitButton } from "@/components/auth/AuthFormControls";
import { hostRegister } from "@/services/hostService";
import { toast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/utils/errors";
import { rememberPendingEmail } from "@/utils/verification";
import { PASSWORD_REQUIREMENTS, getPasswordStrengthError } from "@/utils/passwordPolicy";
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
    case "college_university":
      return "College / University Name";
    case "student_developer_club":
      return "College / Club Name";
    case "company":
      return "Company Name";
    case "event_organization":
      return "Organization Name";
    case "independent_organizer":
      return "Organization Name (Optional)";
    case "other":
      return "Organization Name";
    default:
      return "Organization Name";
  }
}

const hostSignupSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required.").max(120, "That name is too long."),
    email: z.string().trim().min(1, "Email is required.").email("Enter a valid email address."),
    password: z.string().superRefine((value, ctx) => {
      const message = getPasswordStrengthError(value);
      if (message) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message });
      }
    }),
    confirmPassword: z.string().min(1, "Please confirm your password."),
    organizerType: z.string().min(1, "Select an organizer type."),
    organizationName: z.string().trim().optional().or(z.literal("")),
    designation: z.string().trim().max(100, "That's too long.").optional().or(z.literal("")),
    website: z.string().trim().url("Enter a valid URL.").optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    const requiresOrgName = data.organizerType !== "independent_organizer";
    if (requiresOrgName && (!data.organizationName || data.organizationName.trim() === "")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Organization name is required.",
        path: ["organizationName"],
      });
    }
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Passwords don't match.",
        path: ["confirmPassword"],
      });
    }
  });

export default function HostSignup() {
  const navigate = useNavigate();
  const location = useLocation();
  const submittingRef = useRef(false);
  const [formError, setFormError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    watch,
  } = useForm({
    resolver: zodResolver(hostSignupSchema),
    defaultValues: {
      name: "",
      email: location.state?.email || "",
      password: "",
      confirmPassword: "",
      organizerType: "",
      organizationName: "",
      designation: "",
      website: "",
    },
  });

  const organizerType = watch("organizerType");

  const onSubmit = async ({ contactEmail, ...payload }) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setFormError("");
    try {
      const result = await hostRegister({
        ...payload,
        contactEmail: payload.email,
      });
      const email = result?.user?.email || payload.email;
      const resendAfterSeconds = result?.verification?.resendAfterSeconds ?? 60;

      rememberPendingEmail(email);
      toast({
        title: "Host account created",
        description: "Enter the 6-digit code from your email to activate your organizer account.",
      });
      navigate("/host/verify-email", {
        replace: true,
        state: { email, resendAfterSeconds, flow: "host" },
      });
    } catch (err) {
      const apiError = err?.response?.data;

      if (apiError?.code === "OTP_RATE_LIMITED") {
        const retryAfter = apiError.retryAfterSeconds ?? 900;
        const message = `Too many verification code requests. Please wait ${retryAfter}s and try again.`;
        setFormError(message);
        toast({ variant: "destructive", title: "Too many requests", description: message });
        return;
      }

      if (
        apiError?.code === "ACCOUNT_PENDING_VERIFICATION" ||
        apiError?.code === "OTP_RESEND_COOLDOWN"
      ) {
        const email = apiError.email || payload.email;
        const resendAfterSeconds =
          apiError.retryAfterSeconds ?? apiError.verification?.resendAfterSeconds ?? 60;

        rememberPendingEmail(email);
        toast({
          title: "Email already pending verification",
          description:
            apiError.code === "OTP_RESEND_COOLDOWN"
              ? `Please wait ${resendAfterSeconds}s before requesting another code.`
              : "Enter the code we sent, or request a new one below.",
        });
        navigate("/host/verify-email", {
          replace: true,
          state: { email, resendAfterSeconds, flow: "host" },
        });
        return;
      }

      const message = getErrorMessage(err, "Couldn't create your host account.");
      setFormError(message);
      toast({ variant: "destructive", title: "Couldn't sign up", description: message });
    } finally {
      submittingRef.current = false;
    }
  };

  const busy = isSubmitting;

  return (
    <AuthLayout
      title="Start Hosting with HackHub"
      subtitle="Create your organizer account and bring your next hackathon to life."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/host/login" className="font-medium hover:underline" style={{ color: "#F2A93B" }}>
            Sign in
          </Link>
          <br />
          Prefer the student experience?{" "}
          <Link to="/signup" className="font-medium hover:underline" style={{ color: "#F2A93B" }}>
            Sign up as a student
          </Link>
        </>
      }
    >
      <Seo title="Host Sign Up" noindex />

      {location.state?.reason === "no-account" && (
        <p role="status" className="mb-5 rounded border border-[#F2A93B]/40 bg-[#F2A93B]/10 px-3 py-2 text-xs text-white/80">
          No account exists for <strong>{location.state.email}</strong>. Create one below, then log in.
        </p>
      )}

      <form onSubmit={(e) => { console.log("[HostSignup] onSubmit wrapper called"); handleSubmit(onSubmit, (errs) => console.log("VALIDATION FAILED:", JSON.stringify(Object.keys(errs))))(e); }} className="space-y-4">
        <div className="mb-2">
          <h3 className="text-sm font-semibold text-white/80">Account Information</h3>
        </div>

        <Field label="Full name" error={errors.name?.message}>
          <input
            autoComplete="name"
            {...register("name")}
            placeholder="Ada Lovelace"
            disabled={busy}
            className={authInputClass(errors.name)}
          />
        </Field>

        <Field label="Email" error={errors.email?.message}>
          <input
            type="email"
            autoComplete="email"
            {...register("email")}
            placeholder="ada@college.edu"
            disabled={busy}
            className={authInputClass(errors.email)}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Password" error={errors.password?.message}>
            <input
              type="password"
              autoComplete="new-password"
              {...register("password")}
              placeholder="••••••••"
              disabled={busy}
              className={authInputClass(errors.password)}
            />
          </Field>

          <Field label="Confirm password" error={errors.confirmPassword?.message}>
            <input
              type="password"
              autoComplete="new-password"
              {...register("confirmPassword")}
              placeholder="••••••••"
              disabled={busy}
              className={authInputClass(errors.confirmPassword)}
            />
          </Field>

          <p className="col-span-2 text-[11px] leading-relaxed text-white/40">
            {PASSWORD_REQUIREMENTS}
          </p>
        </div>

        <div className="mb-2 mt-4">
          <h3 className="text-sm font-semibold text-white/80">Organizer Information</h3>
        </div>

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
              transition: "border-color 0.15s",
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

        {organizerType && (
          <Field label={organizationNameLabel(organizerType)} error={errors.organizationName?.message}>
            <input
              autoComplete="organization"
              {...register("organizationName")}
              placeholder={organizationNameLabel(organizerType)}
              disabled={busy}
              className={authInputClass(errors.organizationName)}
            />
          </Field>
        )}

        <Field label="Designation / role (optional)" error={errors.designation?.message}>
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

        <button type="submit" disabled={busy} className="w-full rounded bg-[#F2A93B] px-4 py-3 text-sm font-semibold text-[#191B29] hover:brightness-95 disabled:opacity-50">{busy ? "Creating host account…" : "Create host account"}</button>
      </form>
    </AuthLayout>
  );
}