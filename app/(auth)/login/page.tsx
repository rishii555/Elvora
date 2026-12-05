"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, ArrowRight, AlertCircle, Loader2 } from "lucide-react";
import { AuthLayout } from "@/components/auth/auth-layout";
import { AuthTabs } from "@/components/auth/auth-tabs";
import { AuthInput } from "@/components/auth/auth-input";
import { AuthPasswordInput } from "@/components/auth/auth-password-input";
import { AdminTestCard } from "@/components/auth/admin-test-card";
import { useTranslation } from "@/lib/i18n/context";

export default function LoginPage() {
  const router = useRouter();
  const { t } = useTranslation();

  const [form, setForm] = useState({
    email: "",
    password: "",
    rememberMe: false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email,
          password: form.password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.status === "PENDING") {
          router.push(`/pending-approval?email=${encodeURIComponent(form.email)}`);
          return;
        }
        throw new Error(data.error || "Invalid email or password");
      }

      try {
        sessionStorage.setItem("elvora_play_login_intro", "1");
        sessionStorage.setItem("elvora_login_intro_ts", String(Date.now()));
      } catch {}
      router.push("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid credentials");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout activePage="login" maxWidthClass="max-w-md">
      <div className="w-full rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-6 sm:p-8 shadow-[0_6px_24px_rgba(24,24,22,0.06)]">
        {/* Header Branding & Auth Navigation Tabs */}
        <div className="flex flex-col items-center text-center mb-6">
          <AuthTabs activeTab="login" />
          <h1 className="text-2xl font-medium tracking-tight text-[#1A1B19]">{t("auth.welcomeBack") || "Welcome Back"}</h1>
          <p className="mt-1 text-xs sm:text-sm text-[#757771]">
            {t("auth.loginSubtitle")}
          </p>
        </div>

        {/* Error Notification */}
        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs sm:text-sm text-rose-800 animate-in fade-in duration-200">
            <AlertCircle className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-rose-600 mt-0.5" />
            <p className="leading-snug">{error}</p>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <AuthInput
            label={t("auth.email")}
            type="email"
            required
            autoComplete="email"
            placeholder={t("auth.emailPlaceholder")}
            icon={<Mail className="h-4 w-4" />}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />

          <AuthPasswordInput
            label={t("auth.password")}
            required
            autoComplete="current-password"
            placeholder="••••••••"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            rightElement={
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-[#3A6B4C] hover:text-[#2E553D] hover:underline transition-colors"
              >
                {t("auth.forgotPassword") || "Forgot password?"}
              </Link>
            }
          />

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 text-xs font-medium text-[#4D4F4A] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.rememberMe}
                onChange={(e) => setForm({ ...form, rememberMe: e.target.checked })}
                className="h-4 w-4 rounded border-[#DCDAD3] text-[#3A6B4C] accent-[#3A6B4C] focus:ring-[#3A6B4C]/20"
              />
              {t("auth.rememberMe") || "Remember me"}
            </label>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="flex w-full h-11 items-center justify-center gap-2 rounded-xl bg-[#1D1D1D] px-5 font-medium text-sm text-white shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-[#3A6B4C] active:scale-[0.98] disabled:opacity-50 transition-[background-color,transform] duration-150 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t("common.loading")}</span>
                </>
              ) : (
                <>
                  <span>{t("auth.signIn")}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Admin Test Account Card (Local Development Only) */}
        <AdminTestCard
          onAutoFill={({ email, password }) => {
            setForm((prev) => ({ ...prev, email, password }));
          }}
        />

        {/* Footer Redirect */}
        <p className="mt-6 text-center text-xs text-[#757771]">
          {t("auth.dontHaveAccount")}{" "}
          <Link href="/register" className="font-semibold text-[#3A6B4C] hover:text-[#2E553D] hover:underline">
            {t("auth.createAccount")}
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
