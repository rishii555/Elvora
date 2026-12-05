"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  RefreshCw, 
  LogOut, 
  ArrowRight,
  ShieldCheck,
  Building2,
  Mail
} from "lucide-react";
import { ElvoraLogo } from "@/components/logo";

function PendingApprovalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email] = useState<string>(searchParams.get("email") || "");
  const [businessName, setBusinessName] = useState<string>(searchParams.get("name") || "");
  const [status, setStatus] = useState<"PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED">("PENDING");
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [lastChecked, setLastChecked] = useState<Date>(new Date());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const checkStatus = React.useCallback(async () => {
    if (!email) return;
    setIsChecking(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/auth/status?email=${encodeURIComponent(email)}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setStatus(data.status);
        if (data.businessName) setBusinessName(data.businessName);
        if (data.rejectionReason) setRejectionReason(data.rejectionReason);
        setLastChecked(new Date());
      } else {
        setErrorMsg(data.error || "Unable to check status at this time.");
      }
    } catch {
      setErrorMsg("Network error checking approval status.");
    } finally {
      setIsChecking(false);
    }
  }, [email]);

  useEffect(() => {
    if (email) {
      checkStatus();
    }
  }, [email, checkStatus]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#EBE9E5] px-4 py-12">
      <div className="w-full max-w-lg space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex justify-center">
            <ElvoraLogo size="lg" showTagline />
          </div>
        </div>

        {/* Status Card */}
        <div className="rounded-3xl border border-[#E3E1DC] bg-[#FAFAF7] p-6 sm:p-8 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-6">
          {/* Status Badge & Icon */}
          {status === "PENDING" && (
            <div className="text-center space-y-3">
              <div className="h-14 w-14 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto">
                <Clock className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                  Under Review
                </span>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#1A1B19]">
                  Account Registration Received
                </h1>
                <p className="text-xs sm:text-sm text-[#5B5D57] max-w-md mx-auto leading-relaxed">
                  Your business account has been created successfully and is currently under review by the Elvora administration team.
                </p>
              </div>
            </div>
          )}

          {status === "APPROVED" && (
            <div className="text-center space-y-3">
              <div className="h-14 w-14 rounded-2xl bg-[#EBF2ED] text-[#3A6B4C] border border-[#D4E2D8] flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF2ED] border border-[#D4E2D8] px-2.5 py-1 text-xs font-semibold text-[#3A6B4C]">
                  Approved
                </span>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#1A1B19]">
                  Your Account Is Approved
                </h1>
                <p className="text-xs sm:text-sm text-[#5B5D57] max-w-md mx-auto leading-relaxed">
                  The Elvora administration team has verified and approved your business workspace. You can now access your dashboard.
                </p>
              </div>
            </div>
          )}

          {status === "REJECTED" && (
            <div className="text-center space-y-3">
              <div className="h-14 w-14 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center mx-auto">
                <XCircle className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700">
                  Registration Not Approved
                </span>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#1A1B19]">
                  Account Verification Update
                </h1>
                <p className="text-xs sm:text-sm text-[#5B5D57] max-w-md mx-auto leading-relaxed">
                  Your registration request could not be approved at this time.
                </p>
                {rejectionReason && (
                  <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-xs text-rose-800 text-left">
                    <span className="font-semibold">Reason provided:</span> {rejectionReason}
                  </div>
                )}
              </div>
            </div>
          )}

          {status === "SUSPENDED" && (
            <div className="text-center space-y-3">
              <div className="h-14 w-14 rounded-2xl bg-[#EAE8E3] text-[#1A1B19] border border-[#E3E1DC] flex items-center justify-center mx-auto">
                <AlertTriangle className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAE8E3] border border-[#E3E1DC] px-2.5 py-1 text-xs font-semibold text-[#1A1B19]">
                  Account Suspended
                </span>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#1A1B19]">
                  Workspace Temporarily Locked
                </h1>
                <p className="text-xs sm:text-sm text-[#5B5D57] max-w-md mx-auto leading-relaxed">
                  Access to this business workspace has been suspended by the platform administrator.
                </p>
              </div>
            </div>
          )}

          {/* Submitted Information Box */}
          <div className="rounded-xl border border-[#E3E1DC] bg-[#F3F1EC] p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between text-[#5B5D57]">
              <span className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" /> Registered Email
              </span>
              <span className="font-semibold text-[#1A1B19]">{email || "—"}</span>
            </div>
            {businessName && (
              <div className="flex items-center justify-between text-[#5B5D57] pt-1 border-t border-[#E3E1DC]">
                <span className="flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5" /> Business Name
                </span>
                <span className="font-semibold text-[#1A1B19]">{businessName}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-[#757771] pt-1 border-t border-[#E3E1DC] text-[11px] font-mono tabular-nums">
              <span>Last checked</span>
              <span>{lastChecked.toLocaleTimeString("en-IN")}</span>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
              {errorMsg}
            </div>
          )}

          {/* Action Triggers */}
          <div className="space-y-3 pt-2">
            {status === "APPROVED" ? (
              <Link
                href="/login"
                className="w-full flex items-center justify-center gap-2 rounded-full bg-[#1D1D1D] px-4 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-[#3A6B4C] transition-colors"
              >
                Continue to Store Sign In
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={checkStatus}
                disabled={isChecking}
                className="w-full flex items-center justify-center gap-2 rounded-full bg-[#1D1D1D] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#3A6B4C] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${isChecking ? "animate-spin" : ""}`} />
                {isChecking ? "Checking Status..." : "Check Approval Status"}
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-1.5 rounded-full border border-[#E3E1DC] bg-white px-4 py-2.5 text-xs font-semibold text-[#1A1B19] hover:bg-[#F3F1EC] transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out & Back to Login
            </button>
          </div>

          {/* Security & Privacy Notice */}
          <div className="pt-2 border-t border-[#E3E1DC] flex items-center justify-center gap-2 text-[11px] text-[#5B5D57]">
            <ShieldCheck className="h-4 w-4 text-[#3A6B4C] shrink-0" />
            <span>Multi-tenant data vault security. Only authorized users receive workspace access.</span>
          </div>
        </div>

        {/* Support Help Link */}
        <p className="text-center text-xs text-[#5B5D57]">
          Need urgent assistance with your registration?{" "}
          <Link href="/contact" className="text-[#3A6B4C] font-semibold hover:underline">
            Contact Elvora Support
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function PendingApprovalPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-[#EBE9E5]">
        <div className="text-center space-y-2">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#3A6B4C] border-t-transparent mx-auto" />
          <p className="text-xs text-[#5B5D57]">Loading registration status...</p>
        </div>
      </div>
    }>
      <PendingApprovalContent />
    </Suspense>
  );
}
