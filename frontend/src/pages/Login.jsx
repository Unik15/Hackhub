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
import { rememberPendingEmail } from "@/utils/verification";
import Seo from "@/components/Seo";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required.").email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [redirecting, setRedirecting] = useState(false);
  const [formError, setFormError] = useState("");
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: location.state?.email || "", password: "" },
  });

  const onSubmit = async (values) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setFormError("");
    try {
      const result = await login(values);
      const loggedInUser = result?.user ?? result;

      if (loggedInUser?.emailVerified === false) {
        const email = loggedInUser.email || values.email;
        rememberPendingEmail(email);
        toast({
          title: "Verify your email",
          description: "Enter the code we sent to finish activating your account.",
        });
        setRedirecting(true);
        setTimeout(() => {
          navigate("/verify-email", { replace: true, state: { email } });
        }, 900);
        return;
      }

      toast({ title: "Welcome back 👋", description: "Redirecting you now…" });
      setRedirecting(true);
      const dest = location.state?.from?.pathname || "/";
      setTimeout(() => navigate(dest, { replace: true }), 1000);
    } catch (err) {
      if (err?.response?.data?.code === "ACCOUNT_NOT_FOUND") {
        toast({
          title: "Account not found",
          description: "Create an account first, then log in.",
        });
        navigate("/signup", {
          replace: true,
          state: { email: values.email, reason: "no-account" },
        });
        return;
      }

      const message = getErrorMessage(err, "Couldn't log you in.");
      setFormError(message);
      toast({ variant: "destructive", title: "Couldn't log in", description: message });
    } finally {
      submittingRef.current = false;
    }
  };

  const busy = isSubmitting || redirecting;

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to keep building."
      footer={
        <>
          Don't have an account?{" "}
          <Link to="/signup" className="font-medium hover:underline" style={{ color: "#F2A93B" }}>
            Sign up
          </Link>
        </>
      }
    >
      <Seo title="Log in" noindex />

      {location.state?.verified && (
        <p
          role="status"
          className="mb-5 rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300"
        >
          Email verified successfully. Log in to continue.
        </p>
      )}

      {location.state?.reset && (
        <p
          role="status"
          className="mb-5 rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300"
        >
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

        <Field
          label="Password"
          error={errors.password?.message}
          action={
            <Link
              to="/forgot-password"
              className="text-xs font-medium transition-colors hover:underline"
              style={{ color: "#F2A93B" }}
            >
              Forgot password?
            </Link>
          }
        >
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

        <AuthSubmitButton busy={busy} label="Log in" busyLabel="Logging in…" />
      </form>

      <div className="mt-6 border-t border-white/10 pt-5 text-center">
        <p className="text-xs text-white/50">Organizing a hackathon?</p>
        <Link
          to="/host/login"
          className="mt-1 inline-block text-sm font-medium hover:underline"
          style={{ color: "#F2A93B" }}
        >
          Sign in as a Host
        </Link>
      </div>
    </AuthLayout>
  );
}
