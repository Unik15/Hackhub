import React from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/button";
import { Users, MailCheck, ArrowRight } from "lucide-react";
import Seo from "@/components/Seo";

export default function HostEntry() {
  const navigate = useNavigate();

  const goToHostSignup = () => navigate("/host/signup");
  const goToHostLogin = () => navigate("/host/login");

  return (
    <AuthLayout
      title="Host a Hackathon"
      subtitle="Bring your next hackathon to life with HackHub."
      footer={
        <>
          Already have a student account?{" "}
          <Link to="/login" className="font-medium hover:underline" style={{ color: "#F2A93B" }}>
            Sign in as a student
          </Link>
        </>
      }
    >
      <Seo title="Host a Hackathon" noindex />

      <div className="space-y-6">
        <div className="rounded border border-white/10 bg-white/[0.03] p-6">
          <div className="flex items-start gap-3">
            <Users size={20} className="mt-0.5 shrink-0 text-[#F2A93B]" />
            <div>
              <h3 className="font-heading text-lg text-white">New to HackHub hosting?</h3>
              <p className="mt-1 text-sm text-white/50">
                Create an organizer account to publish and manage hackathons.
              </p>
            </div>
          </div>
          <Button type="button" onClick={goToHostSignup} className="mt-4 w-full">
            Create Host Account <ArrowRight size={16} />
          </Button>
        </div>

        <div className="rounded border border-white/10 bg-white/[0.03] p-6">
          <div className="flex items-start gap-3">
            <MailCheck size={20} className="mt-0.5 shrink-0 text-[#F2A93B]" />
            <div>
              <h3 className="font-heading text-lg text-white">Already an organizer?</h3>
              <p className="mt-1 text-sm text-white/50">
                Sign in to access your Organizer Dashboard and manage submissions.
              </p>
            </div>
          </div>
          <Button variant="outline" type="button" onClick={goToHostLogin} className="mt-4 w-full">
            Sign In <ArrowRight size={16} />
          </Button>
        </div>
      </div>
    </AuthLayout>
  );
}
