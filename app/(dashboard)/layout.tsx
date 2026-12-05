"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Receipt,
  Boxes,
  Truck,
  Users,
  FileText,
  Settings,
  LogOut,
  Menu,
  X,
  CreditCard,
  BookOpen,
  History,
  Landmark,
  BarChart3,
  Zap,
  Bot,
  Bell,
  RotateCcw,
  PanelLeftOpen,
  PanelLeftClose,
} from "lucide-react";

import { BrandEmblem } from "@/components/brand-emblem";
import { ElvoraLogo } from "@/components/logo";
import { LanguageSelector } from "@/components/language-selector";
import { useTranslation } from "@/lib/i18n/context";
import { GlobalSearch } from "@/components/global-search";
import { SWRConfig } from "swr";
import { defaultSWRConfig } from "@/lib/swr-config";
import { UiPreferencesProvider, useUiPreferences } from "@/components/dashboard/ui-preferences";
import { AfterLoginIntro } from "@/components/dashboard/after-login-intro";

interface UserProfile {
  user: { id: string; name: string; email: string };
  tenant: { id: string; name: string; role: string };
}

function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [railExpanded, setRailExpanded] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const avatarMenuRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();
  const { tiltedCards, setTiltedCards, replayIntro, revealWaveKey } = useUiPreferences();

  useEffect(() => {
    let isMounted = true;
    fetch("/api/auth/me")
      .then((res) => {
        if (res.status === 401) {
          router.push("/login");
          return null;
        }
        if (!res.ok) throw new Error("Unauthorized");
        return res.json();
      })
      .then((data) => {
        if (data && isMounted) {
          setProfile(data);
        }
      })
      .catch((err) => {
        console.warn("Session profile fetch notice:", err);
      });

    return () => {
      isMounted = false;
    };
  }, [router]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (avatarMenuRef.current && !avatarMenuRef.current.contains(e.target as Node)) {
        setAvatarMenuOpen(false);
      }
    }
    if (avatarMenuOpen) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [avatarMenuOpen]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  interface NavItem {
    label: string;
    href: string;
    icon: React.ElementType;
  }

  interface NavGroup {
    group: string;
    items: NavItem[];
  }

  const navGroups: NavGroup[] = [
    {
      group: "Core Billing",
      items: [
        { label: t("navigation.dashboard"), href: "/dashboard", icon: LayoutDashboard },
        { label: t("navigation.pos"), href: "/pos", icon: Receipt },
        { label: t("navigation.invoices"), href: "/invoices", icon: History },
      ],
    },
    {
      group: "Catalog & Stock",
      items: [
        { label: t("inventory.products"), href: "/inventory", icon: Boxes },
        { label: t("navigation.purchases"), href: "/purchases", icon: Truck },
      ],
    },
    {
      group: "Parties & Khata",
      items: [
        { label: t("navigation.customers"), href: "/customers", icon: Users },
        { label: t("navigation.payments"), href: "/payments", icon: CreditCard },
        { label: t("navigation.expenses"), href: "/expenses", icon: BookOpen },
      ],
    },
    {
      group: "Finance & Books",
      items: [{ label: t("navigation.accounting"), href: "/accounting", icon: Landmark }],
    },
    {
      group: "Assistant",
      items: [{ label: t("navigation.assistant"), href: "/assistant", icon: Bot }],
    },
    {
      group: "Intelligence",
      items: [
        { label: t("navigation.analytics"), href: "/analytics", icon: BarChart3 },
        { label: t("navigation.automations"), href: "/automations", icon: Zap },
        { label: t("navigation.reports"), href: "/reports", icon: FileText },
        { label: t("navigation.settings"), href: "/settings", icon: Settings },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);
  const currentRouteItem = allNavItems.find(
    (item) => pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href))
  );

  const isHomeDashboard = pathname === "/dashboard";

  return (
    <div className="min-h-screen bg-[#EBE9E5] p-0 md:p-3 lg:p-4">
      <AfterLoginIntro shopName={profile?.tenant?.name} />

      <div className="mx-auto flex min-h-screen md:min-h-[calc(100vh-1.5rem)] lg:min-h-[calc(100vh-2rem)] max-w-[1600px] md:rounded-3xl bg-[#F2F0EB] md:border md:border-black/[0.06] md:shadow-[0_8px_24px_rgba(24,24,22,0.05)]">
        {/* Desktop Navigation Rail */}
        <aside
          className={`hidden md:flex flex-col items-center justify-between py-5 transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] flex-shrink-0 ${
            railExpanded ? "w-60 px-4 items-stretch" : "w-20 px-3"
          }`}
        >
          {/* Top Brand Emblem (Image 2) + Expand Toggle */}
          <div className={`flex items-center ${railExpanded ? "justify-between px-1" : "flex-col gap-3"}`}>
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 rounded-lg p-1 transition-opacity duration-150 hover:opacity-85"
              title={profile?.tenant?.name || "Elvora"}
            >
              <BrandEmblem size={32} variant="color" />
              {railExpanded && (
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#1A1B19]">
                    {profile?.tenant?.name || "Elvora"}
                  </p>
                  <p className="text-[11px] font-medium text-[#3A6B4C] flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#3A6B4C] inline-block" />
                    {t("navigation.liveStore")}
                  </p>
                </div>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setRailExpanded((v) => !v)}
              className="rounded-lg p-1.5 text-[#757771] hover:bg-[#E4E1DA] hover:text-[#1A1B19] transition-colors duration-150"
              title={railExpanded ? "Collapse sidebar" : "Expand sidebar labels"}
              aria-label={railExpanded ? "Collapse sidebar" : "Expand sidebar labels"}
            >
              {railExpanded ? (
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.6} />
              ) : (
                <PanelLeftOpen className="h-4 w-4" strokeWidth={1.6} />
              )}
            </button>
          </div>

          {/* Center Nav Container */}
          <nav
            aria-label="Primary Sidebar Navigation"
            className={`my-4 flex flex-col gap-1 overflow-y-auto max-h-[calc(100vh-208px)] border border-black/[0.06] bg-[#FAFAF7] py-2 shadow-[0_1px_3px_rgba(24,24,22,0.04)] ${
              railExpanded ? "rounded-2xl px-2" : "rounded-2xl px-1.5 items-center"
            }`}
          >
            {allNavItems.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={`flex items-center transition-[background-color,color] duration-150 ${
                    railExpanded
                      ? `gap-2.5 rounded-lg px-2.5 h-9 text-sm font-medium ${
                          active
                            ? "bg-[#1D1D1D] text-white"
                            : "text-[#4D4F4A] hover:bg-[#EFECE6] hover:text-[#1A1B19]"
                        }`
                      : `h-9 w-9 justify-center rounded-lg shrink-0 ${
                          active
                            ? "bg-[#1D1D1D] text-white"
                            : "text-[#6E706B] hover:bg-[#EFECE6] hover:text-[#1A1B19]"
                        }`
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.65} />
                  {railExpanded && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>

          {/* Bottom Utility & User Avatar */}
          <div className={`relative flex flex-col gap-2 ${railExpanded ? "px-1" : "items-center"}`} ref={avatarMenuRef}>
            <button
              type="button"
              onClick={handleLogout}
              title={t("navigation.signOut")}
              className={`flex items-center justify-center text-[#757771] hover:bg-[#E7E4DC] hover:text-rose-700 transition-colors duration-150 ${
                railExpanded ? "w-full justify-start gap-2.5 rounded-lg px-2.5 h-9 text-xs font-medium" : "h-9 w-9 rounded-lg"
              }`}
            >
              <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.65} />
              {railExpanded && <span>{t("navigation.signOut")}</span>}
            </button>

            <button
              type="button"
              onClick={() => setAvatarMenuOpen((v) => !v)}
              className={`flex items-center gap-2.5 rounded-xl border border-[#DCDAD3] bg-[#FAFAF7] p-1 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-[#3A6B4C] transition-colors duration-150 ${
                railExpanded ? "pr-3 w-full" : ""
              }`}
              aria-label="Account Menu"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#3A6B4C] text-xs font-semibold text-white">
                {profile?.user?.name?.charAt(0)?.toUpperCase() || "E"}
              </div>
              {railExpanded && (
                <div className="min-w-0 text-left">
                  <p className="truncate text-xs font-medium text-[#1A1B19]">
                    {profile?.user?.name || "Merchant"}
                  </p>
                  <p className="truncate text-[11px] text-[#757771]">
                    {profile?.tenant?.role || "OWNER"}
                  </p>
                </div>
              )}
            </button>

            {/* User Profile Popover */}
            {avatarMenuOpen && (
              <div className="absolute bottom-12 left-0 z-50 w-64 rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-4 shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-150">
                <div className="flex items-center gap-3 pb-3 border-b border-[#ECEAE4]">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#3A6B4C] text-sm font-semibold text-white">
                    {profile?.user?.name?.charAt(0)?.toUpperCase() || "E"}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#1A1B19]">
                      {profile?.user?.name || "My Shop"}
                    </p>
                    <p className="truncate text-[11px] text-[#757771]">
                      {profile?.user?.email || ""}
                    </p>
                    <span className="mt-1 inline-flex items-center rounded-md bg-[#E5F0E5] px-2 py-0.5 text-[10px] font-medium text-[#2F6644]">
                      {profile?.tenant?.name || "My Shop"} · {profile?.tenant?.role || "OWNER"}
                    </span>
                  </div>
                </div>

                <div className="py-2 space-y-1">
                  <Link
                    href="/settings"
                    onClick={() => setAvatarMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 h-8 text-xs font-medium text-[#1A1B19] hover:bg-[#EFECE6] transition-colors duration-150"
                  >
                    <Settings className="h-4 w-4 text-[#757771]" strokeWidth={1.6} />
                    <span>{t("navigation.settings")}</span>
                  </Link>
                  <Link
                    href="/assistant"
                    onClick={() => setAvatarMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 h-8 text-xs font-medium text-[#1A1B19] hover:bg-[#EFECE6] transition-colors duration-150"
                  >
                    <Bot className="h-4 w-4 text-[#3A6B4C]" strokeWidth={1.6} />
                    <span>{t("navigation.assistant")}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarMenuOpen(false);
                      replayIntro();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 h-8 text-xs font-medium text-[#1A1B19] hover:bg-[#EFECE6] transition-colors duration-150"
                  >
                    <RotateCcw className="h-4 w-4 text-[#3A6B4C]" strokeWidth={1.6} />
                    <span>Replay Login Intro</span>
                  </button>
                  <div className="flex items-center justify-between rounded-lg px-2.5 h-8 text-xs font-medium text-[#1A1B19]">
                    <span>Tilted cards</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={tiltedCards}
                      onClick={() => setTiltedCards(!tiltedCards)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 ${
                        tiltedCards ? "bg-[#3A6B4C]" : "bg-[#D4D1C9]"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm transform transition-transform duration-150 ${
                          tiltedCards ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#ECEAE4]">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 h-8 text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors duration-150"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={1.6} />
                    <span>{t("navigation.signOut")}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Main Content Workspace */}
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Top Header Bar */}
          <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="rounded-lg bg-[#FAFAF7] p-2 text-[#1A1B19] border border-[#E3E1DC] shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:bg-[#EAE8E3] md:hidden"
                aria-label="Toggle Menu"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>

              <div className="md:hidden">
                <ElvoraLogo size="sm" />
              </div>

              <div className="hidden sm:block min-w-0">
                <h2 className="truncate text-lg sm:text-xl font-medium tracking-tight text-[#1A1B19]">
                  {isHomeDashboard
                    ? profile?.tenant?.name || t("dashboard.title")
                    : currentRouteItem?.label || t("navigation.dashboard")}
                </h2>
                <p className="text-xs text-[#757771] truncate">
                  {isHomeDashboard
                    ? `${profile?.user?.name ? `${profile.user.name} · ` : ""}${t("dashboard.subtitle")}`
                    : `${profile?.tenant?.name || "Elvora"} · ${profile?.tenant?.role || "OWNER"}`}
                </p>
              </div>
            </div>

            {/* Right Global Actions */}
            <div className="flex items-center gap-2">
              <div className="hidden md:block">
                <GlobalSearch />
              </div>

              <LanguageSelector variant="header" />

              <Link
                href="/assistant"
                title={t("navigation.assistant")}
                className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCDAD3] bg-[#FAFAF7] text-[#4D4F4A] shadow-[0_1px_2px_rgba(24,24,22,0.04)] hover:bg-[#EFECE6] hover:text-[#1A1B19] transition-colors duration-150"
              >
                <Bot className="h-4 w-4" strokeWidth={1.65} />
              </Link>

              <Link
                href="/invoices"
                title="Alerts & Bills"
                className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCDAD3] bg-[#FAFAF7] text-[#4D4F4A] shadow-[0_1px_2px_rgba(24,24,22,0.04)] hover:bg-[#EFECE6] hover:text-[#1A1B19] transition-colors duration-150"
              >
                <Bell className="h-4 w-4" strokeWidth={1.65} />
              </Link>

              <Link
                href="/pos"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1D1D1D] px-3.5 text-xs font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-[#3A6B4C] active:scale-[0.98] transition-[background-color,transform] duration-150"
              >
                <Receipt className="h-4 w-4" strokeWidth={1.65} />
                <span>{t("navigation.newBillShortcut")}</span>
              </Link>
            </div>
          </header>

          {/* Mobile Dropdown Menu */}
          {mobileMenuOpen && (
            <div className="mx-4 mb-3 rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-4 shadow-lg md:hidden max-h-[82vh] overflow-y-auto">
              <div className="mb-3">
                <GlobalSearch />
              </div>
              <nav className="space-y-4">
                {navGroups.map((group) => (
                  <div key={group.group}>
                    <p className="px-2 text-xs font-medium text-[#757771]">
                      {group.group}
                    </p>
                    <div className="mt-1 space-y-1">
                      {group.items.map((item) => {
                        const active =
                          pathname === item.href ||
                          (item.href !== "/dashboard" && pathname.startsWith(item.href));
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMobileMenuOpen(false)}
                            className={`flex items-center gap-2.5 rounded-lg px-2.5 h-9 text-xs font-medium transition-colors duration-150 ${
                              active
                                ? "bg-[#1D1D1D] text-white"
                                : "text-[#4D4F4A] hover:bg-[#EFECE6]"
                            }`}
                          >
                            <item.icon
                              className={`h-4 w-4 ${active ? "text-white" : "text-[#757771]"}`}
                              strokeWidth={1.65}
                            />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <div className="border-t border-[#ECEAE4] pt-2">
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 h-9 text-xs font-medium text-rose-700 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={1.65} />
                    {t("navigation.signOut")}
                  </button>
                </div>
              </nav>
            </div>
          )}

          {/* Child Pages wrapped with global SWR client caching + Unblur Page Reveal */}
          <main className="flex-1 overflow-y-auto px-4 pb-8 pt-1 sm:px-6 lg:px-8">
            <SWRConfig value={defaultSWRConfig}>
              <div key={`${pathname}-${revealWaveKey}`} className="elvora-reveal">
                {children}
              </div>
            </SWRConfig>
          </main>
        </div>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <UiPreferencesProvider>
      <DashboardShell>{children}</DashboardShell>
    </UiPreferencesProvider>
  );
}
