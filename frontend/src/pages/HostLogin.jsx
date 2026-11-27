import React, { useRef, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import AuthLayout from "@/components/auth/AuthLayout";
import { Field, authInputClass, AuthSubmitButton } from "@/components/auth/AuthFormControls";
import { useAuth } from "@/context/AuthContext";
import { toast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/utils/errors";
import { PASSWORD_REQUIREMENTS, getPasswordStrengthError } from "@/utils/passwordPolicy";
import Seo from "@/components/Seo";

const hostLoginSchema = z.object({
  email: z.string().trim().min(1, "Email is required.").email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export default function HostLogin() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const submittingRef = useRef(false);
  const [formError, setFormError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(hostLoginSchema),
    defaultValues: {
      email: location.state?.email || "",
      password: "",
    },
  });

  const onSubmit = async (values) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setFormError("");
    try {
      const result = await login(values);
      const loggedInUser = result?.user ?? result;
      const roles = loggedInUser?.roles ?? [loggedInUser?.role];

      if (roles.includes("organizer")) {
        toast({ title: "Welcome back, Organizer 👋", description: "Redirecting to your dashboard…" });
        setTimeout(() => navigate("/dashboard", { replace: true }), 800);
        return;
      }

      // Logged in but not an organizer — send to host onboarding.
      toast({
        title: "Welcome back",
        description: "You don't have organizer access yet. Let's set up your host profile.",
      });
      setTimeout(() => navigate("/host", { replace: true }), 800);
    } catch (err) {
      const apiError = err?.response?.data;

      if (apiError?.code === "ACCOUNT_NOT_FOUND") {
        toast({
          title: "Account not found",
          description: "Create a host account first, then sign in.",
        });
        navigate("/host/signup", { replace: true, state: { email: values.email } });
        return;
      }

      const message = getErrorMessage(err, "Couldn't sign you in.");
      setFormError(message);
      toast({ variant: "destructive", title: "Couldn't sign in", description: message });
    } finally {
      submittingRef.current = false;
    }
  };

  const busy = isSubmitting;

  return (
    <AuthLayout
      title="Welcome Back, Organizer!"
      subtitle="Log in to manage your hackathons, track registrations, and engage with participants."
      footer={
        <>
          New to hosting?{" "}
          <Link to="/host/signup" className="font-medium hover:underline" style={{ color: "#F2A93B" }}>
            Create a host account
          </Link>
          <br />
          Prefer the student experience?{" "}
          <Link to="/login" className="font-medium hover:underline" style={{ color: "#F2A93B" }}>
            Sign in as a student
          </Link>
        </>
      }
    >
      <Seo title="Host Sign In" noindex />

      {location.state?.reset && (
        <p role="status" className="mb-5 rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          Password reset successfully. Log in with your new password.
        </p>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Email" error={errors.email?.message}>
          <input
            type="email"
            autoComplete="email"
            {...register("email")}
            placeholder="you@college.edu"
            disabled={busy}
            className={authInputClass(errors.email)}
          />
        </Field>

        <Field label="Password" error={errors.password?.message}>
          <input
            type="password"
            autoComplete="current-password"
            {...register("password")}
            placeholder="••••••••"
            disabled={busy}
            className={authInputClass(errors.password)}
          />
        </Field>

        {formError && (
          <p role="alert" className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
            {formError}
          </p>
        )}

        <p className="text-[11px] leading-relaxed text-white/40">
          {PASSWORD_REQUIREMENTS}
        </p>

        <AuthSubmitButton busy={busy} label="Sign in to host" busyLabel="Signing in…" />
      </form>
    </AuthLayout>
  );
}
