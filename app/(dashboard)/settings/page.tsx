"use client";

import React, { useState, useEffect } from "react";
import useSWR from "swr";
import { TableSkeleton } from "@/components/ui/skeleton";
import { 
  Store, 
  Printer, 
  Users, 
  Check, 
  Plus,
  ShieldCheck,
  RotateCcw,
  SlidersHorizontal
} from "lucide-react";
import { useUiPreferences } from "@/components/dashboard/ui-preferences";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { TableContainer, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

interface StaffMember {
  id: string;
  role: "OWNER" | "MANAGER" | "BILLER" | "ACCOUNTANT";
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    phone?: string;
  };
}

export default function ShopSettingsPage() {
  const [activeTab, setActiveTab] = useState<"PROFILE" | "PRINT" | "STAFF" | "APPEARANCE" | "SUBSCRIPTION">("PROFILE");
  const [savedSuccess, setSavedSuccess] = useState(false);
  const { tiltedCards, setTiltedCards, reducedMotion, setReducedMotion, replayIntro } = useUiPreferences();

  // Shop Profile state
  const [tradeName, setTradeName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [gstin, setGstin] = useState("");
  const [stateCode, setStateCode] = useState("09");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");

  // Invoice & Print settings
  const [invoicePrefix, setInvoicePrefix] = useState("INV-");
  const [defaultFormat, setDefaultFormat] = useState<"A4" | "THERMAL">("A4");
  const [upiId, setUpiId] = useState("");
  const [terms, setTerms] = useState("1. Goods once sold will not be taken back without original bill.\n2. Warranty as per manufacturer policy.");

  // Modals and form state
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffRole, setNewStaffRole] = useState<"BILLER" | "MANAGER" | "ACCOUNTANT">("BILLER");
  const [staffError, setStaffError] = useState("");

  // SWR queries
  const { data: profileData, mutate: mutateProfile } = useSWR<{ success: boolean; tenant: any }>("/api/tenant/profile");
  const { data: membersData, isLoading: isLoadingMembers, mutate: mutateMembers } = useSWR<{ success: boolean; members: StaffMember[] }>("/api/tenant/members");
  const { data: subData } = useSWR<any>("/api/billing/subscription");

  const staffList = membersData?.members || [];

  useEffect(() => {
    if (profileData?.tenant) {
      setTradeName(profileData.tenant.tradeName || "");
      setLegalName(profileData.tenant.legalName || "");
      setGstin(profileData.tenant.gstin || "");
      setStateCode(profileData.tenant.stateCode || "09");
      setPhone(profileData.tenant.phone || "");
      setEmail(profileData.tenant.email || "");
      setAddress(profileData.tenant.address || "");
      if (profileData.tenant.invoicePrefix) {
        setInvoicePrefix(profileData.tenant.invoicePrefix);
      }
    }
  }, [profileData]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch("/api/tenant/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tradeName,
          legalName,
          gstin: gstin || undefined,
          stateCode,
          phone,
          email,
          address,
        }),
      });
      await mutateProfile();
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);
    } catch (err) {
      console.error("Error saving profile:", err);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError("");
    try {
      const res = await fetch("/api/tenant/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newStaffName,
          email: newStaffEmail,
          role: newStaffRole,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to add member");
      }

      setIsAddStaffOpen(false);
      setNewStaffName("");
      setNewStaffEmail("");
      await mutateMembers();
    } catch (err: any) {
      setStaffError(err.message);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Shop Settings & Workspace</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Configure shop GST profile, invoice printing defaults, staff roles, and commercial subscriptions
          </p>
        </div>
      </div>

      {savedSuccess && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs sm:text-sm font-semibold text-emerald-800">
          <Check className="h-4 w-4 text-emerald-600" />
          Settings saved successfully!
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap border-b border-[#E3E1DC] text-xs sm:text-sm">
        <button
          onClick={() => setActiveTab("PROFILE")}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 font-semibold transition-colors ${
            activeTab === "PROFILE"
              ? "border-[#3A6B4C] text-[#3A6B4C]"
              : "border-transparent text-[#5B5D57] hover:text-[#1A1B19]"
          }`}
        >
          <Store className="h-4 w-4" /> Shop Profile & GSTIN
        </button>
        <button
          onClick={() => setActiveTab("PRINT")}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 font-semibold transition-colors ${
            activeTab === "PRINT"
              ? "border-[#3A6B4C] text-[#3A6B4C]"
              : "border-transparent text-[#5B5D57] hover:text-[#1A1B19]"
          }`}
        >
          <Printer className="h-4 w-4" /> Invoice & Printer Layout
        </button>
        <button
          onClick={() => setActiveTab("STAFF")}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 font-semibold transition-colors ${
            activeTab === "STAFF"
              ? "border-[#3A6B4C] text-[#3A6B4C]"
              : "border-transparent text-[#5B5D57] hover:text-[#1A1B19]"
          }`}
        >
          <Users className="h-4 w-4" /> Staff & Members
        </button>
        <button
          onClick={() => setActiveTab("SUBSCRIPTION")}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 font-semibold transition-colors ${
            activeTab === "SUBSCRIPTION"
              ? "border-[#3A6B4C] text-[#3A6B4C]"
              : "border-transparent text-[#5B5D57] hover:text-[#1A1B19]"
          }`}
        >
          <ShieldCheck className="h-4 w-4" /> Account & Verification
        </button>
        <button
          onClick={() => setActiveTab("APPEARANCE")}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 font-semibold transition-colors ${
            activeTab === "APPEARANCE"
              ? "border-[#3A6B4C] text-[#3A6B4C]"
              : "border-transparent text-[#5B5D57] hover:text-[#1A1B19]"
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" /> Appearance &amp; Motion
        </button>
      </div>

      {/* Tab 1: Shop Profile */}
      {activeTab === "PROFILE" && (
        <form onSubmit={handleSaveProfile} className="rounded-3xl border border-[#E3E1DC] bg-[#FAFAF7] p-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Input
                label="Trade Name (Board Name)"
                value={tradeName}
                onChange={(e) => setTradeName(e.target.value)}
              />
            </div>
            <div>
              <Input
                label="Legal Registered Name"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
              />
            </div>
            <div>
              <Input
                label="GSTIN"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
              />
            </div>
            <div>
              <Input
                label="State Code (2 Digits)"
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
              />
            </div>
            <div>
              <Input
                label="Business Phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div>
              <Input
                label="Business Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Complete Shop Address (Printed on Invoices)"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-[#E3E1DC]">
            <Button type="submit">
              Save Changes
            </Button>
          </div>
        </form>
      )}

      {/* Tab 2: Print Settings */}
      {activeTab === "PRINT" && (
        <div className="rounded-3xl border border-[#E3E1DC] bg-[#FAFAF7] p-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Input
                label="Invoice Prefix"
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5B5D57] mb-1">
                Default Printer Output
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDefaultFormat("A4")}
                  className={`rounded-xl border p-2 text-xs font-semibold transition-colors ${
                    defaultFormat === "A4"
                      ? "border-[#3A6B4C] bg-[#EBF2ED] text-[#182C1E]"
                      : "border-[#E3E1DC] text-[#5B5D57] hover:bg-[#F3F1EC]"
                  }`}
                >
                  A4 Tax Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setDefaultFormat("THERMAL")}
                  className={`rounded-xl border p-2 text-xs font-semibold transition-colors ${
                    defaultFormat === "THERMAL"
                      ? "border-[#3A6B4C] bg-[#EBF2ED] text-[#182C1E]"
                      : "border-[#E3E1DC] text-[#5B5D57] hover:bg-[#F3F1EC]"
                  }`}
                >
                  3-Inch Thermal (80mm)
                </button>
              </div>
            </div>
            <div className="sm:col-span-2">
              <Input
                label="UPI ID (Generates Dynamic QR Code on Bill)"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#5B5D57] mb-1">
                Terms & Conditions Printed on Invoice Footer
              </label>
              <textarea
                rows={3}
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                className="w-full rounded-xl border border-[#DCD9D0] bg-white p-2.5 text-xs sm:text-sm text-[#1A1B19] focus:border-[#3A6B4C] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-[#E3E1DC]">
            <Button onClick={() => setSavedSuccess(true)}>
              Save Print Settings
            </Button>
          </div>
        </div>
      )}

      {/* Tab 3: Staff & Members */}
      {activeTab === "STAFF" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-xs sm:text-sm text-[#5B5D57]">
                Staff member accounts are bounded by your subscription seat quota ({staffList.length} / {subData?.limits?.maxStaffMembers || 2} seats used)
              </p>
            </div>
            <Button size="sm" onClick={() => setIsAddStaffOpen(true)}>
              <Plus className="h-4 w-4 mr-1" /> Add Staff Member
            </Button>
          </div>

          {isLoadingMembers && !membersData ? (
            <TableSkeleton rows={4} cols={5} />
          ) : (
            <TableContainer>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff Name</TableHead>
                    <TableHead>Email Address</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Access Privileges</TableHead>
                    <TableHead className="text-right">Joined Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staffList.map((st) => (
                    <TableRow key={st.id}>
                      <TableCell className="font-semibold text-slate-800">{st.user?.name}</TableCell>
                      <TableCell className="text-xs text-slate-500">{st.user?.email}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            st.role === "OWNER"
                              ? "info"
                              : st.role === "BILLER"
                              ? "default"
                              : "warning"
                          }
                          size="sm"
                        >
                          {st.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {st.role === "OWNER" && "Full administrative & financial control"}
                        {st.role === "BILLER" && "Counter POS billing & customer creation only"}
                        {st.role === "ACCOUNTANT" && "Ledgers, expenses & tax filings"}
                        {st.role === "MANAGER" && "Inventory stock adjustments & purchases"}
                      </TableCell>
                      <TableCell className="text-right text-xs text-slate-400">
                        {new Date(st.createdAt).toLocaleDateString("en-IN")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {/* Add Staff Modal */}
          <Dialog
            isOpen={isAddStaffOpen}
            onClose={() => setIsAddStaffOpen(false)}
            title="Add Shop Staff Member"
            description="Assign cashier or accountant role with limited counter access"
            maxWidth="md"
          >
            {staffError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 mb-4">
                {staffError}
              </div>
            )}
            <form onSubmit={handleAddStaff} className="space-y-4 text-xs sm:text-sm">
              <Input
                label="Full Name"
                required
                placeholder="Sunil Kumar"
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
              />
              <Input
                label="Email Address (Login ID)"
                required
                type="email"
                placeholder="sunil@elvora.in"
                value={newStaffEmail}
                onChange={(e) => setNewStaffEmail(e.target.value)}
              />
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Role</label>
                <select
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value as any)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="BILLER">BILLER — Fast counter billing only (Cannot delete bills)</option>
                  <option value="MANAGER">MANAGER — Stock adjustments & supplier purchases</option>
                  <option value="ACCOUNTANT">ACCOUNTANT — Financial ledgers & tax reports</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E3E1DC]">
                <Button type="button" variant="outline" onClick={() => setIsAddStaffOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">
                  Create Staff Account
                </Button>
              </div>
            </form>
          </Dialog>
        </div>
      )}

      {/* Tab 4: Appearance & Motion */}
      {activeTab === "APPEARANCE" && (
        <div className="rounded-3xl border border-[#E3E1DC] bg-[#FAFAF7] p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-[#1A1B19]">Appearance &amp; Motion</h3>
            <p className="text-xs text-[#757771]">Saved locally in your browser for this workspace</p>
          </div>

          <div className="divide-y divide-[#ECEAE4]">
            <div className="flex items-center justify-between py-4">
              <div>
                <p className="text-sm font-semibold text-[#1A1B19]">Tilted Cards</p>
                <p className="text-xs text-[#757771]">
                  Subtle organic card tilt across dashboard cards; straightens smoothly on hover
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={tiltedCards}
                onClick={() => setTiltedCards(!tiltedCards)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  tiltedCards ? "bg-[#3A6B4C]" : "bg-[#D4D1C9]"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white transform transition-transform ${
                    tiltedCards ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between py-4">
              <div>
                <p className="text-sm font-semibold text-[#1A1B19]">Reduce Motion</p>
                <p className="text-xs text-[#757771]">
                  Turns off the after-login splash transition and staggered entrance animations
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reducedMotion}
                onClick={() => setReducedMotion(!reducedMotion)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  reducedMotion ? "bg-[#3A6B4C]" : "bg-[#D4D1C9]"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white transform transition-transform ${
                    reducedMotion ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between py-4">
              <div>
                <p className="text-sm font-semibold text-[#1A1B19]">Login Welcome Intro</p>
                <p className="text-xs text-[#757771]">
                  Replay the deep-forest radiating emblem opening animation
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={replayIntro}>
                <RotateCcw className="h-4 w-4 text-[#3A6B4C]" strokeWidth={1.65} />
                Replay Intro
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Account & Verification Status */}
      {activeTab === "SUBSCRIPTION" && (
        <div className="space-y-6">
          {/* Current Account Status Overview Card */}
          <div className="rounded-2xl border border-[#E3E1DC] bg-[#182C1E] p-6 text-white shadow-[0_1px_3px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.08)]">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="success" size="sm">
                    Verified Business Account
                  </Badge>
                  <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-950/80 px-2.5 py-0.5 rounded-md border border-emerald-800/80">
                    Admin Approved
                  </span>
                </div>
                <h2 className="text-2xl font-semibold tracking-tight text-white">
                  Full SaaS Application Access Granted
                </h2>
                <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
                  Your business workspace is approved and operating under the Elvora Enterprise-Ready Free Commercial License. All core business modules are fully unlocked without subscription billing.
                </p>
              </div>

              <div className="text-right">
                <div className="text-2xl font-semibold text-white">
                  Active License
                </div>
                <span className="text-[11px] text-emerald-400 font-semibold">
                  Zero Subscription Fees
                </span>
              </div>
            </div>

            {/* Unlocked Features Grid */}
            <div className="mt-6 pt-6 border-t border-slate-800 grid gap-4 sm:grid-cols-3 text-xs">
              <div>
                <span className="text-slate-400">Counter POS Invoicing:</span>
                <p className="text-base font-bold text-white mt-1">Unlimited Invoices</p>
              </div>
              <div>
                <span className="text-slate-400">Inventory & SKU Ledger:</span>
                <p className="text-base font-bold text-white mt-1">Unlimited Products</p>
              </div>
              <div>
                <span className="text-slate-400">Staff Collaboration:</span>
                <p className="text-base font-bold text-white mt-1">Multi-User RBAC</p>
              </div>
            </div>
          </div>

          {/* Account Verification Details Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Workspace Authorization & Security Details</h3>
            <div className="grid gap-4 sm:grid-cols-2 text-xs text-slate-600">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 space-y-2">
                <p className="font-bold text-slate-800">Administrative Governance</p>
                <p className="leading-relaxed">
                  Registration approval is governed directly by authorized Elvora platform administrators. No payment gateway or credit card registration is required.
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 space-y-2">
                <p className="font-bold text-slate-800">Multi-Tenant Vault Isolation</p>
                <p className="leading-relaxed">
                  Your shop records (customers, invoices, suppliers, ledgers) are cryptographically isolated within your private workspace.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
