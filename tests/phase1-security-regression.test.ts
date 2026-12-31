import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

// Mock Prisma, Tenant Context, Templates, and Billing helpers for isolated route & service tests
const mockState = vi.hoisted(() => ({
  tenants: new Map<string, any>(),
  tenantConfigs: new Map<string, any>(),
  customers: new Map<string, any>(),
  variants: new Map<string, any>(),
  salesInvoices: new Map<string, any>(),
  idempotencyRecords: new Map<string, any>(),
  revokedTokens: new Map<string, any>(),
  platformAdmins: new Map<string, any>(),
  auditLogs: [] as any[],
  subscriptions: new Map<string, any>(),
  plans: new Map<string, any>(),
  invoiceSeqCalls: 0,
  forceRevokeError: false,
  mockTenantContext: {
    tenantId: "6611111111111111111111aa",
    tenantName: "Tenant A Shop",
    userId: "661111111111111111111101",
    userEmail: "user@tenanta.com",
    userName: "Tenant User",
    role: "OWNER" as "OWNER" | "MANAGER" | "BILLER" | "ACCOUNTANT",
  },
}));

vi.mock("@/lib/db/prisma", async (importOriginal) => {
  const actual: any = await importOriginal();

  const dbMock: any = {
    tenant: {
      findUnique: vi.fn(async ({ where }: any) => mockState.tenants.get(where.id) || null),
      update: vi.fn(async ({ where, data }: any) => {
        const cur = mockState.tenants.get(where.id) || { id: where.id };
        const updated = { ...cur, ...data };
        mockState.tenants.set(where.id, updated);
        return updated;
      }),
    },
    tenantConfig: {
      findUnique: vi.fn(async ({ where }: any) => mockState.tenantConfigs.get(where.tenantId) || null),
      update: vi.fn(async ({ where, data }: any) => {
        const cur = mockState.tenantConfigs.get(where.tenantId) || { tenantId: where.tenantId };
        const updated = { ...cur, ...data };
        mockState.tenantConfigs.set(where.tenantId, updated);
        return updated;
      }),
      create: vi.fn(async ({ data }: any) => {
        const created = { id: `cfg-${Date.now()}`, ...data };
        mockState.tenantConfigs.set(data.tenantId, created);
        return created;
      }),
    },
    customer: {
      findFirst: vi.fn(async ({ where }: any) => {
        const c = mockState.customers.get(where.id);
        if (!c || (where.tenantId && c.tenantId !== where.tenantId)) return null;
        return c;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const c = mockState.customers.get(where.id);
        if (!c || c.tenantId !== where.tenantId) {
          return { count: 0 };
        }
        if (data?.outstandingBalance?.increment) {
          c.outstandingBalance += data.outstandingBalance.increment;
        }
        if (data?.outstandingBalance?.decrement) {
          c.outstandingBalance -= data.outstandingBalance.decrement;
        }
        mockState.customers.set(where.id, c);
        return { count: 1 };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const c = mockState.customers.get(where.id);
        if (c && data?.outstandingBalance?.increment) {
          c.outstandingBalance += data.outstandingBalance.increment;
        }
        if (c && data?.outstandingBalance?.decrement) {
          c.outstandingBalance -= data.outstandingBalance.decrement;
        }
        return c;
      }),
    },
    productVariant: {
      findFirst: vi.fn(async ({ where }: any) => {
        const v = mockState.variants.get(where.id);
        if (!v || (where.tenantId && v.tenantId !== where.tenantId)) return null;
        return v;
      }),
      findMany: vi.fn(async ({ where }: any) => {
        const ids: string[] = where?.id?.in || [];
        return ids
          .map((id) => mockState.variants.get(id))
          .filter((v) => v && v.tenantId === where.tenantId);
      }),
      update: vi.fn(async ({ where }: any) => mockState.variants.get(where.id) || { id: where.id }),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    invoiceSequence: {
      upsert: vi.fn(async () => {
        mockState.invoiceSeqCalls++;
        return { prefix: "INV-", nextNumber: mockState.invoiceSeqCalls + 1 };
      }),
    },
    salesInvoice: {
      findFirst: vi.fn(async ({ where }: any) => {
        if (where.idempotencyKey) {
          for (const inv of mockState.salesInvoices.values()) {
            if (inv.tenantId === where.tenantId && inv.idempotencyKey === where.idempotencyKey) {
              return inv;
            }
          }
          return null;
        }
        const inv = mockState.salesInvoices.get(where.id);
        if (!inv || (where.tenantId && inv.tenantId !== where.tenantId)) return null;
        return inv;
      }),
      create: vi.fn(async ({ data }: any) => {
        const id = `6699999999999999999999${String(mockState.salesInvoices.size + 1).padStart(2, "0")}`;
        const customer = data.customerId ? mockState.customers.get(data.customerId) || null : null;
        const created = { id, ...data, customer, items: data.items?.create || [] };
        mockState.salesInvoices.set(id, created);
        return created;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const inv = mockState.salesInvoices.get(where.id);
        if (!inv || inv.tenantId !== where.tenantId) return { count: 0 };
        Object.assign(inv, data);
        return { count: 1 };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const inv = mockState.salesInvoices.get(where.id);
        if (inv) Object.assign(inv, data);
        return inv;
      }),
    },
    stockMovement: {
      findMany: vi.fn(async () => []),
      create: vi.fn(async ({ data }: any) => ({ id: `mov-${Date.now()}`, ...data })),
    },
    payment: {
      create: vi.fn(async ({ data }: any) => ({ id: `pay-${Date.now()}`, ...data })),
    },
    paymentAllocation: {
      create: vi.fn(async ({ data }: any) => ({ id: `alloc-${Date.now()}`, ...data })),
    },
    idempotencyRecord: {
      findUnique: vi.fn(async ({ where }: any) => {
        const key = `${where.tenantId_key.tenantId}:${where.tenantId_key.key}`;
        return mockState.idempotencyRecords.get(key) || null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const key = `${data.tenantId}:${data.key}`;
        if (mockState.idempotencyRecords.has(key)) {
          const err: any = new Error("Unique constraint failed");
          err.code = "P2002";
          throw err;
        }
        const rec = { id: `idem-${Date.now()}`, ...data };
        mockState.idempotencyRecords.set(key, rec);
        return rec;
      }),
    },
    subscriptionPlan: {
      findUnique: vi.fn(async ({ where }: any) => mockState.plans.get(where.code) || null),
    },
    subscription: {
      findUnique: vi.fn(async ({ where }: any) => {
        const sub = mockState.subscriptions.get(where.tenantId);
        if (sub) return sub;
        return {
          id: "sub-active-default",
          tenantId: where.tenantId,
          status: "ACTIVE",
          plan: {
            code: "ENTERPRISE",
            name: "Enterprise",
            maxProducts: -1,
            maxInvoicesPerMonth: -1,
            maxStaffMembers: -1,
            hasAdvancedReports: true,
            hasAuditLogs: true,
            hasMultiLocation: true,
          },
        };
      }),
      upsert: vi.fn(async ({ where, update, create }: any) => {
        const cur = mockState.subscriptions.get(where.tenantId);
        const next = cur ? { ...cur, ...update } : { id: `sub-${Date.now()}`, ...create };
        mockState.subscriptions.set(where.tenantId, next);
        return next;
      }),
    },
    revokedToken: {
      findUnique: vi.fn(async ({ where }: any) => mockState.revokedTokens.get(where.tokenHash) || null),
      upsert: vi.fn(async ({ where, update, create }: any) => {
        if (mockState.forceRevokeError) {
          throw new Error("Simulated DB revocation failure");
        }
        const rec = { tokenHash: where.tokenHash, ...(update || create) };
        mockState.revokedTokens.set(where.tokenHash, rec);
        return rec;
      }),
    },
    platformAdminUser: {
      findUnique: vi.fn(async ({ where }: any) => mockState.platformAdmins.get(where.id) || null),
    },
    auditLog: {
      create: vi.fn(async ({ data }: any) => {
        mockState.auditLogs.push(data);
        return { id: `audit-${mockState.auditLogs.length}`, ...data };
      }),
    },
    category: {
      findMany: vi.fn(async () => []),
      create: vi.fn(async ({ data }: any) => ({ id: `cat-${Date.now()}`, ...data })),
    },
    inventoryLocation: {
      findFirst: vi.fn(async () => ({ id: "loc-main", name: "Main Store Counter", code: "MAIN", isDefault: true, isActive: true })),
      findMany: vi.fn(async () => []),
      create: vi.fn(async ({ data }: any) => ({ id: `loc-${Date.now()}`, ...data })),
    },
    tenantUsage: {
      findUnique: vi.fn(async ({ where }: any) => ({
        tenantId: where.tenantId,
        monthlyInvoiceCount: 0,
        lastResetDate: new Date(),
      })),
      upsert: vi.fn(async () => ({})),
    },
    $transaction: vi.fn(async (cb: any) => cb(dbMock)),
  };

  actual.registerAdminPrismaClient?.(() => dbMock);

  return {
    ...actual,
    prisma: dbMock,
    default: dbMock,
    runInTransaction: vi.fn(async (client: any, fn: any) => fn(client || dbMock)),
    runTransactionWithRetry: vi.fn(async (client: any, fn: any) => fn(client || dbMock)),
  };
});

vi.mock("@/lib/tenant/context", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    requireTenantContext: vi.fn(async () => mockState.mockTenantContext),
  };
});

vi.mock("@/lib/admin/registrations-service", () => ({
  reviewRegistration: vi.fn(async (id: string, input: any) => ({
    success: true,
    action: input.action,
    tenantId: id,
    newStatus: input.action === "APPROVE" ? "APPROVED" : input.action,
  })),
  listRegistrations: vi.fn(async () => ({ registrations: [], stats: {} })),
}));

vi.mock("@/lib/admin/service", () => ({
  updateTenantSubscriptionByAdmin: vi.fn(async () => ({ status: "ACTIVE" })),
  toggleTenantAccountActive: vi.fn(async () => ({ isActive: true })),
  listPlatformTenants: vi.fn(async () => ({ tenants: [], totalCount: 0 })),
  getPlatformStats: vi.fn(async () => ({})),
}));

import { prisma } from "@/lib/db/prisma";
import { POST as webhookPost } from "@/app/api/billing/webhook/route";
import { MockBillingProvider, signMockWebhookPayload } from "@/lib/billing/mock-provider";
import {
  createSalesInvoice,
  cancelSalesInvoice,
  recordCustomerPayment,
} from "@/lib/invoices/service";
import { POST as createInvoicePost } from "@/app/api/invoices/route";
import { CrossTenantReferenceError } from "@/lib/tenant/isolation";
import {
  ADMIN_COOKIE_NAME,
  signPlatformAdminToken,
  verifyPlatformAdminToken,
  requirePlatformAdminContext,
  PlatformAdminAuthError,
  PlatformAdminForbiddenError,
  registerAdminPrismaClient,
} from "@/lib/admin/auth";
import { POST as adminLogoutPost } from "@/app/api/admin/auth/logout/route";
import { POST as reviewRegistrationPost } from "@/app/api/admin/registrations/[id]/route";
import { PATCH as updateTenantPatch } from "@/app/api/admin/tenants/[id]/route";
import { GET as registrationsGet } from "@/app/api/admin/registrations/route";
import { GET as tenantsGet } from "@/app/api/admin/tenants/route";
import { GET as onboardingGet, POST as onboardingPost } from "@/app/api/tenant/onboarding/route";
import { SignJWT } from "jose/jwt/sign";

const TENANT_A = "6611111111111111111111aa";
const TENANT_B = "6622222222222222222222bb";
const CUSTOMER_A = "6611111111111111111111c1";
const CUSTOMER_B = "6622222222222222222222c2";
const VARIANT_A = "6611111111111111111111d1";
const ADMIN_SUPER = "6633333333333333333333a1";
const ADMIN_SUPPORT = "6633333333333333333333a2";
const ADMIN_INACTIVE = "6633333333333333333333a3";

describe("Phase 1 Security Remediation Regression Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.tenants.clear();
    mockState.tenantConfigs.clear();
    mockState.customers.clear();
    mockState.variants.clear();
    mockState.salesInvoices.clear();
    mockState.idempotencyRecords.clear();
    mockState.revokedTokens.clear();
    mockState.platformAdmins.clear();
    mockState.subscriptions.clear();
    mockState.plans.clear();
    mockState.auditLogs = [];
    mockState.invoiceSeqCalls = 0;
    mockState.forceRevokeError = false;

    registerAdminPrismaClient(() => prisma);

    mockState.mockTenantContext = {
      tenantId: TENANT_A,
      tenantName: "Tenant A Shop",
      userId: "661111111111111111111101",
      userEmail: "owner@tenanta.com",
      userName: "Owner A",
      role: "OWNER",
    };

    mockState.tenants.set(TENANT_A, {
      id: TENANT_A,
      tradeName: "Tenant A Shop",
      legalName: "Tenant A Legal Pvt Ltd",
      gstin: "09AAACA1234F1Z5",
      stateCode: "09",
      phone: "9876543210",
      email: "owner@tenanta.com",
      invoicePrefix: "INV-",
      allowNegativeStock: false,
    });
    mockState.tenants.set(TENANT_B, {
      id: TENANT_B,
      tradeName: "Tenant B Shop",
      legalName: "Tenant B Legal",
      gstin: null,
      stateCode: "27",
      phone: "9876543211",
    });

    mockState.customers.set(CUSTOMER_A, {
      id: CUSTOMER_A,
      tenantId: TENANT_A,
      name: "Customer Alpha",
      phone: "9000000001",
      outstandingBalance: 1000,
    });
    mockState.customers.set(CUSTOMER_B, {
      id: CUSTOMER_B,
      tenantId: TENANT_B,
      name: "Victim Beta Secret Co",
      phone: "9000000002",
      gstin: "27AAACB9999F1Z1",
      outstandingBalance: 50000,
    });

    mockState.variants.set(VARIANT_A, {
      id: VARIANT_A,
      tenantId: TENANT_A,
      name: "Standard Unit",
      sku: "SKU-A-1",
      currentStock: 50,
      purchasePrice: 400,
      sellingPrice: 1000,
      gstRate: 18,
      product: { name: "Product A", uom: "PCS", hsnCode: "8481" },
    });

    mockState.plans.set("GROWTH", { id: "plan-growth", code: "GROWTH", name: "Growth" });
    mockState.plans.set("ENTERPRISE", { id: "plan-ent", code: "ENTERPRISE", name: "Enterprise" });

    mockState.platformAdmins.set(ADMIN_SUPER, {
      id: ADMIN_SUPER,
      email: "super@elvora.com",
      name: "Super Admin",
      role: "SUPER_ADMIN",
      isActive: true,
    });
    mockState.platformAdmins.set(ADMIN_SUPPORT, {
      id: ADMIN_SUPPORT,
      email: "support@elvora.com",
      name: "Support Agent",
      role: "SUPPORT_AGENT",
      isActive: true,
    });
    mockState.platformAdmins.set(ADMIN_INACTIVE, {
      id: ADMIN_INACTIVE,
      email: "disabled@elvora.com",
      name: "Disabled Admin",
      role: "SUPER_ADMIN",
      isActive: false,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // =========================================================================
  // P0-1: Billing Webhook Signature, Replay & Production Fail-Closed Tests
  // =========================================================================
  describe("P0-1: Billing Webhook Security", () => {
    const WEBHOOK_SECRET = "test_only_webhook_secret_32chars_min_123";

    it("rejects missing signature or timestamp with 401 and does not upgrade subscription", async () => {
      vi.stubEnv("MOCK_WEBHOOK_SECRET", WEBHOOK_SECRET);
      const req = new NextRequest("http://localhost:3000/api/billing/webhook", {
        method: "POST",
        body: JSON.stringify({ event: "subscription.activated", tenantId: TENANT_A, planCode: "ENTERPRISE" }),
      });

      const res = await webhookPost(req);
      expect(res.status).toBe(401);
      expect(mockState.subscriptions.size).toBe(0);
    });

    it("rejects the legacy mock_signature_test bypass and invalid signatures with 401", async () => {
      vi.stubEnv("MOCK_WEBHOOK_SECRET", WEBHOOK_SECRET);
      const rawBody = JSON.stringify({
        event: "subscription.activated",
        tenantId: TENANT_A,
        planCode: "ENTERPRISE",
      });

      const provider = new MockBillingProvider();
      const directRes = await provider.verifyWebhookSignature(rawBody, "mock_signature_test", WEBHOOK_SECRET);
      expect(directRes.isValid).toBe(false);

      const req = new NextRequest("http://localhost:3000/api/billing/webhook", {
        method: "POST",
        headers: {
          "x-billing-signature": "mock_signature_test",
          "x-billing-timestamp": String(Math.floor(Date.now() / 1000)),
        },
        body: rawBody,
      });

      const res = await webhookPost(req);
      expect(res.status).toBe(401);
      expect(mockState.subscriptions.size).toBe(0);
    });

    it("rejects tampered body with 401", async () => {
      vi.stubEnv("MOCK_WEBHOOK_SECRET", WEBHOOK_SECRET);
      const originalBody = JSON.stringify({
        event: "subscription.activated",
        tenantId: TENANT_A,
        planCode: "GROWTH",
      });
      const tamperedBody = JSON.stringify({
        event: "subscription.activated",
        tenantId: TENANT_A,
        planCode: "ENTERPRISE",
      });
      const { signature, timestamp } = signMockWebhookPayload(originalBody, WEBHOOK_SECRET);

      const req = new NextRequest("http://localhost:3000/api/billing/webhook", {
        method: "POST",
        headers: {
          "x-billing-signature": signature,
          "x-billing-timestamp": timestamp,
        },
        body: tamperedBody,
      });

      const res = await webhookPost(req);
      expect(res.status).toBe(401);
      expect(mockState.subscriptions.size).toBe(0);
    });

    it("rejects stale timestamps outside replay tolerance window", async () => {
      vi.stubEnv("MOCK_WEBHOOK_SECRET", WEBHOOK_SECRET);
      const rawBody = JSON.stringify({
        event: "subscription.activated",
        tenantId: TENANT_A,
        planCode: "GROWTH",
      });
      const oldTs = Math.floor(Date.now() / 1000) - 900; // 15 mins old
      const { signature, timestamp } = signMockWebhookPayload(rawBody, WEBHOOK_SECRET, oldTs);

      const req = new NextRequest("http://localhost:3000/api/billing/webhook", {
        method: "POST",
        headers: {
          "x-billing-signature": signature,
          "x-billing-timestamp": timestamp,
        },
        body: rawBody,
      });

      const res = await webhookPost(req);
      expect(res.status).toBe(401);
      expect(mockState.subscriptions.size).toBe(0);
    });

    it("accepts valid non-prod HMAC signature once and deduplicates replayed events via DB persistence", async () => {
      vi.stubEnv("MOCK_WEBHOOK_SECRET", WEBHOOK_SECRET);
      const rawBody = JSON.stringify({
        eventId: "evt_unique_001",
        event: "subscription.activated",
        tenantId: TENANT_A,
        planCode: "GROWTH",
        subscriptionId: "sub_001",
      });
      const { signature, timestamp } = signMockWebhookPayload(rawBody, WEBHOOK_SECRET);

      const makeReq = () =>
        new NextRequest("http://localhost:3000/api/billing/webhook", {
          method: "POST",
          headers: {
            "x-billing-signature": signature,
            "x-billing-timestamp": timestamp,
          },
          body: rawBody,
        });

      const firstRes = await webhookPost(makeReq());
      expect(firstRes.status).toBe(200);
      const firstBody = await firstRes.json();
      expect(firstBody.duplicate).toBe(false);
      expect((prisma.subscription.upsert as any)).toHaveBeenCalledTimes(1);

      const replayRes = await webhookPost(makeReq());
      expect(replayRes.status).toBe(200);
      const replayBody = await replayRes.json();
      expect(replayBody.duplicate).toBe(true);
      expect((prisma.subscription.upsert as any)).toHaveBeenCalledTimes(1);
    });

    it("rejects invalid payloads with 400 and never mutates subscriptions", async () => {
      vi.stubEnv("MOCK_WEBHOOK_SECRET", WEBHOOK_SECRET);
      const badBody = JSON.stringify({
        event: "subscription.activated",
        tenantId: "not-an-object-id",
        planCode: "ENTERPRISE",
      });
      const { signature, timestamp } = signMockWebhookPayload(badBody, WEBHOOK_SECRET);

      const req = new NextRequest("http://localhost:3000/api/billing/webhook", {
        method: "POST",
        headers: {
          "x-billing-signature": signature,
          "x-billing-timestamp": timestamp,
        },
        body: badBody,
      });

      const res = await webhookPost(req);
      expect(res.status).toBe(400);
      expect(mockState.subscriptions.size).toBe(0);
    });

    it("fails closed in production mode for both webhook route and MockBillingProvider", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("MOCK_WEBHOOK_SECRET", WEBHOOK_SECRET);

      const rawBody = JSON.stringify({
        event: "subscription.activated",
        tenantId: TENANT_A,
        planCode: "ENTERPRISE",
      });
      const { signature, timestamp } = signMockWebhookPayload(rawBody, WEBHOOK_SECRET);

      const provider = new MockBillingProvider();
      const verified = await provider.verifyWebhookSignature(rawBody, signature, WEBHOOK_SECRET, timestamp);
      expect(verified.isValid).toBe(false);

      const req = new NextRequest("http://localhost:3000/api/billing/webhook", {
        method: "POST",
        headers: {
          "x-billing-signature": signature,
          "x-billing-timestamp": timestamp,
        },
        body: rawBody,
      });

      const res = await webhookPost(req);
      expect(res.status).toBe(503);
      expect(mockState.subscriptions.size).toBe(0);
    });
  });

  // =========================================================================
  // P0-2: Cross-Tenant Customer IDOR in Invoices Service & Route
  // =========================================================================
  describe("P0-2: Cross-Tenant Customer IDOR Protection", () => {
    it("blocks Tenant A from creating an invoice with Tenant B's customerId and leaves balances untouched", async () => {
      await expect(
        createSalesInvoice(
          {
            tenantId: TENANT_A,
            userId: "user-a",
            customerId: CUSTOMER_B,
            customerName: "Spoofed Victim",
            items: [{ variantId: VARIANT_A, quantity: 2, unitPrice: 1000 }],
            paidAmount: 0,
            paymentMode: "CREDIT",
            status: "FINALIZED",
          },
          prisma
        )
      ).rejects.toThrow(CrossTenantReferenceError);

      expect(mockState.salesInvoices.size).toBe(0);
      expect(mockState.invoiceSeqCalls).toBe(0);
      expect(mockState.customers.get(CUSTOMER_B).outstandingBalance).toBe(50000);
    });

    it("returns HTTP 403 and no customer PII on POST /api/invoices with cross-tenant customerId", async () => {
      const req = new NextRequest("http://localhost:3000/api/invoices", {
        method: "POST",
        body: JSON.stringify({
          customerId: CUSTOMER_B,
          customerName: "Attempted Leak",
          items: [{ variantId: VARIANT_A, quantity: 1, unitPrice: 1000 }],
          paidAmount: 0,
          paymentMode: "CREDIT",
          status: "FINALIZED",
        }),
      });

      const res = await createInvoicePost(req);
      expect(res.status).toBe(403);
      const body = await res.json();
      expect(body.success).toBe(false);
      expect(body.invoice).toBeUndefined();
      expect(JSON.stringify(body)).not.toContain("Victim Beta Secret Co");
      expect(mockState.customers.get(CUSTOMER_B).outstandingBalance).toBe(50000);
    });

    it("preserves normal same-tenant invoice creation with owned customerId", async () => {
      const res = await createSalesInvoice(
        {
          tenantId: TENANT_A,
          userId: "user-a",
          customerId: CUSTOMER_A,
          customerName: "Customer Alpha",
          items: [{ variantId: VARIANT_A, quantity: 1, unitPrice: 1000 }],
          paidAmount: 0,
          paymentMode: "CREDIT",
          status: "FINALIZED",
        },
        prisma
      );

      expect(res.isDuplicate).toBe(false);
      expect(res.invoice.customerId).toBe(CUSTOMER_A);
      // 1000 + 18% GST = 1180 added to initial 1000
      expect(mockState.customers.get(CUSTOMER_A).outstandingBalance).toBe(2180);
    });

    it("blocks cancelSalesInvoice and recordCustomerPayment from mutating another tenant's customer", async () => {
      const poisonedInvId = "669999999999999999999988";
      mockState.salesInvoices.set(poisonedInvId, {
        id: poisonedInvId,
        tenantId: TENANT_A,
        invoiceNumber: "INV-2627-0088",
        customerId: CUSTOMER_B, // Hypothetical legacy cross-tenant reference
        customerName: "Victim Beta",
        status: "FINALIZED",
        grandTotal: 1000,
        paidAmount: 0,
        balanceAmount: 1000,
        items: [],
      });

      await expect(
        cancelSalesInvoice(
          { tenantId: TENANT_A, invoiceId: poisonedInvId, cancelReason: "Test cancel", userId: "u1" },
          prisma
        )
      ).rejects.toThrow(CrossTenantReferenceError);
      expect(mockState.customers.get(CUSTOMER_B).outstandingBalance).toBe(50000);

      await expect(
        recordCustomerPayment(
          { tenantId: TENANT_A, invoiceId: poisonedInvId, amount: 500, paymentMode: "CASH" },
          prisma
        )
      ).rejects.toThrow(CrossTenantReferenceError);
      expect(mockState.customers.get(CUSTOMER_B).outstandingBalance).toBe(50000);
    });
  });

  // =========================================================================
  // P0-3: Platform Admin Authentication & Authorization
  // =========================================================================
  describe("P0-3: Platform Admin Auth & RBAC", () => {
    it("rejects missing, short, default, or SESSION_SECRET-reused admin signing secrets in production", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("SESSION_SECRET", "tenant_session_secret_at_least_32_characters_long_abc");

      vi.stubEnv("ADMIN_SESSION_SECRET", "");
      vi.stubEnv("ADMIN_JWT_SECRET", "");
      await expect(
        signPlatformAdminToken({ adminId: ADMIN_SUPER, email: "a@b.com", name: "A", role: "SUPER_ADMIN" })
      ).rejects.toThrow("ADMIN_SESSION_SECRET");

      // Reusing SESSION_SECRET is rejected
      vi.stubEnv("ADMIN_SESSION_SECRET", "tenant_session_secret_at_least_32_characters_long_abc");
      await expect(
        signPlatformAdminToken({ adminId: ADMIN_SUPER, email: "a@b.com", name: "A", role: "SUPER_ADMIN" })
      ).rejects.toThrow("separate from SESSION_SECRET");

      // Admin token signed directly with SESSION_SECRET is rejected even with valid admin secret set
      vi.stubEnv("ADMIN_SESSION_SECRET", "distinct_admin_secret_at_least_32_characters_long_xyz");
      const forgedWithTenantSecret = await new SignJWT({
        adminId: ADMIN_SUPER,
        email: "super@elvora.com",
        name: "Forged",
        role: "SUPER_ADMIN",
        isPlatformAdmin: true,
      })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("1h")
        .sign(new TextEncoder().encode("tenant_session_secret_at_least_32_characters_long_abc"));

      expect(await verifyPlatformAdminToken(forgedWithTenantSecret)).toBeNull();
    });

    it("rejects deactivated and deleted PlatformAdminUser records against the database", async () => {
      const disabledToken = await signPlatformAdminToken({
        adminId: ADMIN_INACTIVE,
        email: "disabled@elvora.com",
        name: "Disabled Admin",
        role: "SUPER_ADMIN",
      });
      const disabledReq = new NextRequest("http://localhost:3000/api/admin/registrations", {
        headers: { cookie: `${ADMIN_COOKIE_NAME}=${disabledToken}` },
      });
      await expect(requirePlatformAdminContext(disabledReq)).rejects.toThrow(PlatformAdminForbiddenError);

      const deletedToken = await signPlatformAdminToken({
        adminId: "6633333333333333333333ff",
        email: "deleted@elvora.com",
        name: "Deleted Admin",
        role: "SUPER_ADMIN",
      });
      const deletedReq = new NextRequest("http://localhost:3000/api/admin/registrations", {
        headers: { cookie: `${ADMIN_COOKIE_NAME}=${deletedToken}` },
      });
      await expect(requirePlatformAdminContext(deletedReq)).rejects.toThrow(PlatformAdminAuthError);
    });

    it("persists revocation on admin logout, rejects revoked tokens, and does not ignore revocation failures", async () => {
      const superToken = await signPlatformAdminToken({
        adminId: ADMIN_SUPER,
        email: "super@elvora.com",
        name: "Super Admin",
        role: "SUPER_ADMIN",
      });

      const logoutReq = new NextRequest("http://localhost:3000/api/admin/auth/logout", {
        method: "POST",
        headers: { cookie: `${ADMIN_COOKIE_NAME}=${superToken}` },
      });
      const logoutRes = await adminLogoutPost(logoutReq);
      expect(logoutRes.status).toBe(200);
      expect(mockState.revokedTokens.size).toBe(1);

      const replayReq = new NextRequest("http://localhost:3000/api/admin/registrations", {
        headers: { cookie: `${ADMIN_COOKIE_NAME}=${superToken}` },
      });
      await expect(requirePlatformAdminContext(replayReq)).rejects.toThrow("revoked");

      // Revocation failure returns 500 rather than silently succeeding
      mockState.forceRevokeError = true;
      const failingLogoutReq = new NextRequest("http://localhost:3000/api/admin/auth/logout", {
        method: "POST",
        headers: { cookie: `${ADMIN_COOKIE_NAME}=${superToken}` },
      });
      const failedLogoutRes = await adminLogoutPost(failingLogoutReq);
      expect(failedLogoutRes.status).toBe(500);
    });

    it("denies SUPPORT_AGENT on mutations (403) while allowing read-only admin routes, and enforces DB role over stale JWT role", async () => {
      // Even if JWT claims SUPER_ADMIN, DB record is SUPPORT_AGENT -> must fail with 403 on mutations
      const staleJwt = await signPlatformAdminToken({
        adminId: ADMIN_SUPPORT,
        email: "support@elvora.com",
        name: "Support Agent",
        role: "SUPER_ADMIN",
      });

      const readReq = new NextRequest("http://localhost:3000/api/admin/registrations", {
        headers: { cookie: `${ADMIN_COOKIE_NAME}=${staleJwt}` },
      });
      expect((await registrationsGet(readReq)).status).toBe(200);
      expect(
        (
          await tenantsGet(
            new NextRequest("http://localhost:3000/api/admin/tenants", {
              headers: { cookie: `${ADMIN_COOKIE_NAME}=${staleJwt}` },
            })
          )
        ).status
      ).toBe(200);

      const reviewRes = await reviewRegistrationPost(
        new NextRequest(`http://localhost:3000/api/admin/registrations/${TENANT_A}`, {
          method: "POST",
          headers: { cookie: `${ADMIN_COOKIE_NAME}=${staleJwt}` },
          body: JSON.stringify({ action: "APPROVE" }),
        }),
        { params: Promise.resolve({ id: TENANT_A }) }
      );
      expect(reviewRes.status).toBe(403);

      const patchTenantRes = await updateTenantPatch(
        new NextRequest(`http://localhost:3000/api/admin/tenants/${TENANT_A}`, {
          method: "PATCH",
          headers: { cookie: `${ADMIN_COOKIE_NAME}=${staleJwt}` },
          body: JSON.stringify({ planCode: "ENTERPRISE" }),
        }),
        { params: Promise.resolve({ id: TENANT_A }) }
      );
      expect(patchTenantRes.status).toBe(403);

      // SUPER_ADMIN succeeds
      const superJwt = await signPlatformAdminToken({
        adminId: ADMIN_SUPER,
        email: "super@elvora.com",
        name: "Super Admin",
        role: "SUPER_ADMIN",
      });
      const okReview = await reviewRegistrationPost(
        new NextRequest(`http://localhost:3000/api/admin/registrations/${TENANT_A}`, {
          method: "POST",
          headers: { cookie: `${ADMIN_COOKIE_NAME}=${superJwt}` },
          body: JSON.stringify({ action: "APPROVE" }),
        }),
        { params: Promise.resolve({ id: TENANT_A }) }
      );
      expect(okReview.status).toBe(200);
    });
  });

  // =========================================================================
  // P1-4: Tenant Onboarding Permissions & Sensitive Configuration Protection
  // =========================================================================
  describe("P1-4: Tenant Onboarding RBAC & Validation", () => {
    const validCompletePayload = {
      action: "complete",
      businessType: "sanitaryware",
      tradeName: "Sharma Sanitary Hub",
      legalName: "Sharma Sanitary Hub Pvt Ltd",
      gstin: "09AAACS1234F1Z5",
      stateCode: "09",
      phone: "9876543210",
      email: "shop@example.com",
      bankDetails: "HDFC Acct 1234567890 IFSC HDFC0001",
      upiId: "sharma@hdfcbank",
    };

    const draftPayload = {
      action: "save_draft",
      step: 5,
      businessType: "sanitaryware",
      draftData: { bankDetails: "Secret Bank", upiId: "secret@upi" },
    };

    it.each(["BILLER", "ACCOUNTANT", "MANAGER"] as const)(
      "rejects %s with 403 on GET, save_draft, and complete onboarding",
      async (role) => {
        mockState.mockTenantContext.role = role;
        mockState.tenantConfigs.set(TENANT_A, {
          tenantId: TENANT_A,
          businessType: "sanitaryware",
          onboardingCompleted: false,
          invoiceSettingsJson: JSON.stringify({ bankDetails: "SECRET-ACCT", upiId: "secret@upi" }),
        });

        const getRes = await onboardingGet(new NextRequest("http://localhost:3000/api/tenant/onboarding"));
        expect(getRes.status).toBe(403);
        const getBody = await getRes.text();
        expect(getBody).not.toContain("SECRET-ACCT");
        expect(getBody).not.toContain("secret@upi");

        const draftRes = await onboardingPost(
          new NextRequest("http://localhost:3000/api/tenant/onboarding", {
            method: "POST",
            body: JSON.stringify(draftPayload),
          })
        );
        expect(draftRes.status).toBe(403);

        const completeRes = await onboardingPost(
          new NextRequest("http://localhost:3000/api/tenant/onboarding", {
            method: "POST",
            body: JSON.stringify(validCompletePayload),
          })
        );
        expect(completeRes.status).toBe(403);
        expect(mockState.tenants.get(TENANT_A).tradeName).toBe("Tenant A Shop");
      }
    );

    it("rejects invalid GSTIN format even for OWNER", async () => {
      mockState.mockTenantContext.role = "OWNER";

      const res = await onboardingPost(
        new NextRequest("http://localhost:3000/api/tenant/onboarding", {
          method: "POST",
          body: JSON.stringify({
            ...validCompletePayload,
            gstin: "INVALID-GSTIN",
          }),
        })
      );
      expect(res.status).toBe(400);
    });

    it("allows OWNER to complete onboarding, writes safe AuditLog without raw bank/UPI values, and blocks accidental re-completion", async () => {
      mockState.mockTenantContext.role = "OWNER";

      const getRes = await onboardingGet(new NextRequest("http://localhost:3000/api/tenant/onboarding"));
      expect(getRes.status).toBe(200);

      const completeRes = await onboardingPost(
        new NextRequest("http://localhost:3000/api/tenant/onboarding", {
          method: "POST",
          body: JSON.stringify(validCompletePayload),
        })
      );
      expect(completeRes.status).toBe(200);

      expect(mockState.auditLogs.length).toBe(1);
      expect(mockState.auditLogs[0].action).toBe("SHOP_ONBOARDING_COMPLETED");
      expect(mockState.auditLogs[0].changesJson).not.toContain("HDFC Acct 1234567890");
      expect(mockState.auditLogs[0].changesJson).not.toContain("sharma@hdfcbank");
      expect(JSON.parse(mockState.auditLogs[0].changesJson)).toMatchObject({
        hasBankDetails: true,
        hasUpiId: true,
      });

      // Subsequent save_draft or complete without confirmReconfigure is blocked (409)
      const dupDraftRes = await onboardingPost(
        new NextRequest("http://localhost:3000/api/tenant/onboarding", {
          method: "POST",
          body: JSON.stringify(draftPayload),
        })
      );
      expect(dupDraftRes.status).toBe(409);

      const dupCompleteRes = await onboardingPost(
        new NextRequest("http://localhost:3000/api/tenant/onboarding", {
          method: "POST",
          body: JSON.stringify(validCompletePayload),
        })
      );
      expect(dupCompleteRes.status).toBe(409);
    });
  });
});
