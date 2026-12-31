import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  allocateAdditionalDiscountToItems,
  calculateInvoiceItem,
  calculateInvoiceSummary,
  Decimal,
} from "@/lib/finance/decimal";
import {
  reserveStock,
  InvalidReservationStateError,
  InsufficientAvailableStockError,
} from "@/lib/inventory/reservation-service";
import {
  processStockReceiptFromPurchase,
  listInventoryItems,
} from "@/lib/inventory/service";
import {
  executeIdempotentTransaction,
  IdempotencyUnavailableError,
} from "@/lib/db/idempotency";

const TENANT_A = "66aa00000000000000000001";
const USER_1 = "66aa00000000000000000011";
const VARIANT_1 = "66aa00000000000000000101";
const LOC_DEFAULT = "66aa00000000000000000201";
const LOC_WH2 = "66aa00000000000000000202";
const CUST_1 = "66aa00000000000000000301";
const SUP_1 = "66aa00000000000000000401";

function cloneValue<T>(val: T): T {
  if (val === null || typeof val !== "object") return val;
  if (val instanceof Date) return new Date(val.getTime()) as unknown as T;
  if (Array.isArray(val)) return val.map((x) => cloneValue(x)) as unknown as T;
  const out: any = {};
  for (const k of Object.keys(val as any)) {
    out[k] = cloneValue((val as any)[k]);
  }
  return out;
}

/**
 * Cloned-read transactional mock DB (mimics real Prisma/MongoDB value serialization,
 * never sharing mutable object references between queries).
 */
function createClonedDb(seed?: {
  variantStock?: number;
  variantReservedStock?: number | null;
  locationStocks?: any[];
  reservations?: any[];
  salesInvoices?: any[];
  purchaseInvoices?: any[];
}) {
  let idSeq = 1;
  const nextId = (p: string) => `66ee00000000000000${String(idSeq++).padStart(6, "0")}_${p}`.slice(0, 24).padEnd(24, "0");

  const state: any = {
    tenants: [
      {
        id: TENANT_A,
        legalName: "Elvora Sanitary Pvt Ltd",
        gstin: "09AAACE1234F1Z5",
        stateCode: "09",
        allowNegativeStock: false,
      },
    ],
    customers: [
      { id: CUST_1, tenantId: TENANT_A, name: "Regal Traders", outstandingBalance: 0, stateCode: "09" },
    ],
    suppliers: [
      { id: SUP_1, tenantId: TENANT_A, name: "Jaquar India", stateCode: "06", balance: 5000 },
    ],
    locations: [
      { id: LOC_DEFAULT, tenantId: TENANT_A, name: "Main Store", isDefault: true, isActive: true },
      { id: LOC_WH2, tenantId: TENANT_A, name: "Warehouse 2", isDefault: false, isActive: true },
    ],
    locationStocks: cloneValue(seed?.locationStocks ?? []),
    variants: [
      {
        id: VARIANT_1,
        tenantId: TENANT_A,
        productId: "prod-1",
        name: "Basin Mixer",
        sku: "MIX-01",
        purchasePrice: 500,
        sellingPrice: 1000,
        gstRate: 18,
        currentStock: seed?.variantStock ?? 5,
        reservedStock: seed?.variantReservedStock !== undefined ? seed.variantReservedStock : null,
        isActive: true,
        product: { id: "prod-1", name: "Basin Mixer", uom: "PCS", hsnCode: "8481", minStockAlert: 2 },
      },
    ],
    invoiceSequences: [] as any[],
    idempotencyRecords: [] as any[],
    salesInvoices: cloneValue(seed?.salesInvoices ?? []),
    purchaseInvoices: cloneValue(seed?.purchaseInvoices ?? []),
    payments: [] as any[],
    paymentAllocations: [] as any[],
    stockMovements: [] as any[],
    stockReservations: cloneValue(seed?.reservations ?? []),
    ledgerAccounts: [] as any[],
    ledgerEntries: [] as any[],
    journalEntries: [] as any[],
    supplierProductPrices: [] as any[],
  };

  function makeDelegates(s: any) {
    const db: any = {
      tenant: {
        findUnique: vi.fn(async ({ where }: any) => cloneValue(s.tenants.find((t: any) => t.id === where.id) || null)),
      },
      customer: {
        findFirst: vi.fn(async ({ where }: any) =>
          cloneValue(s.customers.find((c: any) => c.id === where.id && (!where.tenantId || c.tenantId === where.tenantId)) || null)
        ),
        updateMany: vi.fn(async ({ where, data }: any) => {
          const matches = s.customers.filter((c: any) => c.id === where.id && (!where.tenantId || c.tenantId === where.tenantId));
          for (const c of matches) {
            if (data.outstandingBalance?.increment) c.outstandingBalance += data.outstandingBalance.increment;
            if (data.outstandingBalance?.decrement) c.outstandingBalance -= data.outstandingBalance.decrement;
          }
          return { count: matches.length };
        }),
      },
      supplier: {
        findFirst: vi.fn(async ({ where }: any) =>
          cloneValue(s.suppliers.find((x: any) => x.id === where.id && (!where.tenantId || x.tenantId === where.tenantId)) || null)
        ),
        update: vi.fn(async ({ where, data }: any) => {
          const x = s.suppliers.find((sup: any) => sup.id === where.id);
          if (data.balance?.increment) x.balance += data.balance.increment;
          if (data.balance?.decrement) x.balance -= data.balance.decrement;
          return cloneValue(x);
        }),
      },
      inventoryLocation: {
        findFirst: vi.fn(async ({ where }: any) =>
          cloneValue(
            s.locations.find(
              (l: any) =>
                (!where.id || l.id === where.id) &&
                (!where.tenantId || l.tenantId === where.tenantId) &&
                (where.isDefault === undefined || l.isDefault === where.isDefault) &&
                (where.isActive === undefined || l.isActive === where.isActive)
            ) || null
          )
        ),
      },
      locationStock: {
        findUnique: vi.fn(async ({ where }: any) => {
          const k = where.locationId_variantId;
          return cloneValue(s.locationStocks.find((ls: any) => ls.locationId === k.locationId && ls.variantId === k.variantId) || null);
        }),
        findMany: vi.fn(async ({ where }: any) =>
          cloneValue(
            s.locationStocks.filter(
              (ls: any) =>
                (!where.tenantId || ls.tenantId === where.tenantId) &&
                (!where.variantId || ls.variantId === where.variantId) &&
                (!where.locationId || ls.locationId === where.locationId)
            )
          )
        ),
        count: vi.fn(async ({ where }: any) =>
          s.locationStocks.filter(
            (ls: any) =>
              (!where.tenantId || ls.tenantId === where.tenantId) &&
              (!where.variantId || ls.variantId === where.variantId)
          ).length
        ),
        create: vi.fn(async ({ data }: any) => {
          const row = { id: nextId("ls"), reservedStock: null, ...data };
          s.locationStocks.push(row);
          return cloneValue(row);
        }),
        updateMany: vi.fn(async ({ where, data }: any) => {
          const matches = s.locationStocks.filter((ls: any) => {
            if (where.tenantId && ls.tenantId !== where.tenantId) return false;
            if (where.locationId && ls.locationId !== where.locationId) return false;
            if (where.variantId && ls.variantId !== where.variantId) return false;
            if (typeof where.stock === "number" && ls.stock !== where.stock) return false;
            if (where.reservedStock !== undefined) {
              if (where.reservedStock === null && ls.reservedStock !== null && ls.reservedStock !== undefined) return false;
              if (typeof where.reservedStock === "number" && ls.reservedStock !== where.reservedStock) return false;
            }
            return true;
          });
          for (const ls of matches) {
            if (data.stock?.increment) ls.stock += data.stock.increment;
            if (data.stock?.decrement) ls.stock -= data.stock.decrement;
            if (typeof data.reservedStock === "number") ls.reservedStock = data.reservedStock;
          }
          return { count: matches.length };
        }),
      },
      productVariant: {
        findFirst: vi.fn(async ({ where }: any) =>
          cloneValue(
            s.variants.find((v: any) => v.id === where.id && (!where.tenantId || v.tenantId === where.tenantId)) || null
          )
        ),
        findUnique: vi.fn(async ({ where }: any) =>
          cloneValue(s.variants.find((v: any) => v.id === where.id) || null)
        ),
        findMany: vi.fn(async ({ where }: any) =>
          cloneValue(
            s.variants.filter(
              (v: any) =>
                (!where.tenantId || v.tenantId === where.tenantId) &&
                (!where.id?.in || where.id.in.includes(v.id))
            )
          )
        ),
        count: vi.fn(async ({ where }: any) =>
          s.variants.filter((v: any) => (!where.tenantId || v.tenantId === where.tenantId)).length
        ),
        updateMany: vi.fn(async ({ where, data }: any) => {
          const matches = s.variants.filter((v: any) => {
            if (where.id && v.id !== where.id) return false;
            if (where.tenantId && v.tenantId !== where.tenantId) return false;
            if (where.currentStock?.gte !== undefined && !(v.currentStock >= where.currentStock.gte)) return false;
            if (typeof where.currentStock === "number" && v.currentStock !== where.currentStock) return false;
            if (where.reservedStock !== undefined) {
              if (where.reservedStock === null && v.reservedStock !== null && v.reservedStock !== undefined) return false;
              if (typeof where.reservedStock === "number" && v.reservedStock !== where.reservedStock) return false;
            }
            return true;
          });
          for (const v of matches) {
            if (data.currentStock?.increment) v.currentStock += data.currentStock.increment;
            if (data.currentStock?.decrement) v.currentStock -= data.currentStock.decrement;
            if (data.purchasePrice !== undefined) v.purchasePrice = data.purchasePrice;
            if (typeof data.reservedStock === "number") v.reservedStock = data.reservedStock;
          }
          return { count: matches.length };
        }),
      },
      stockReservation: {
        findFirst: vi.fn(async ({ where }: any) =>
          cloneValue(
            s.stockReservations.find(
              (r: any) =>
                (!where.id || r.id === where.id) &&
                (!where.tenantId || r.tenantId === where.tenantId) &&
                (!where.referenceType || r.referenceType === where.referenceType) &&
                (!where.referenceId || r.referenceId === where.referenceId) &&
                (!where.variantId || r.variantId === where.variantId) &&
                (!where.status?.in || where.status.in.includes(r.status))
            ) || null
          )
        ),
        findMany: vi.fn(async ({ where }: any) =>
          cloneValue(
            s.stockReservations.filter(
              (r: any) =>
                (!where.tenantId || r.tenantId === where.tenantId) &&
                (!where.variantId ||
                  (typeof where.variantId === "string"
                    ? r.variantId === where.variantId
                    : Array.isArray(where.variantId?.in)
                      ? where.variantId.in.includes(r.variantId)
                      : true)) &&
                (!where.locationId || r.locationId === where.locationId) &&
                (!where.status?.in || where.status.in.includes(r.status))
            )
          )
        ),
        create: vi.fn(async ({ data }: any) => {
          const r = { id: nextId("res"), createdAt: new Date(), ...data };
          s.stockReservations.push(r);
          return cloneValue(r);
        }),
        updateMany: vi.fn(async ({ where, data }: any) => {
          const matches = s.stockReservations.filter(
            (r: any) =>
              (!where.id || r.id === where.id) &&
              (!where.tenantId || r.tenantId === where.tenantId) &&
              (!where.status?.in || where.status.in.includes(r.status))
          );
          for (const m of matches) Object.assign(m, data);
          return { count: matches.length };
        }),
      },
      stockMovement: {
        findMany: vi.fn(async ({ where }: any) =>
          cloneValue(
            s.stockMovements.filter(
              (m: any) =>
                (!where.tenantId || m.tenantId === where.tenantId) &&
                (!where.referenceId || m.referenceId === where.referenceId) &&
                (!where.type || m.type === where.type)
            )
          )
        ),
        create: vi.fn(async ({ data }: any) => {
          const m = { id: nextId("mov"), createdAt: new Date(), ...data };
          s.stockMovements.push(m);
          return cloneValue(m);
        }),
      },
      invoiceSequence: {
        upsert: vi.fn(async ({ where, create, update }: any) => {
          const k = where.tenantId_fiscalYear_seriesType;
          let seq = s.invoiceSequences.find(
            (x: any) => x.tenantId === k.tenantId && x.fiscalYear === k.fiscalYear && x.seriesType === k.seriesType
          );
          if (!seq) {
            seq = { id: nextId("seq"), ...create };
            s.invoiceSequences.push(seq);
          } else if (update.nextNumber?.increment) {
            seq.nextNumber += update.nextNumber.increment;
          }
          return cloneValue(seq);
        }),
      },
      idempotencyRecord: {
        findUnique: vi.fn(async ({ where }: any) => {
          const k = where.tenantId_key;
          return cloneValue(s.idempotencyRecords.find((r: any) => r.tenantId === k.tenantId && r.key === k.key) || null);
        }),
        create: vi.fn(async ({ data }: any) => {
          const dup = s.idempotencyRecords.find((r: any) => r.tenantId === data.tenantId && r.key === data.key);
          if (dup) {
            const err: any = new Error("Unique constraint failed");
            err.code = "P2002";
            throw err;
          }
          const rec = { id: nextId("idem"), createdAt: new Date(), ...data };
          s.idempotencyRecords.push(rec);
          return cloneValue(rec);
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const k = where.tenantId_key;
          const rec = s.idempotencyRecords.find((r: any) =>
            k ? r.tenantId === k.tenantId && r.key === k.key : r.id === where.id
          );
          Object.assign(rec, data);
          return cloneValue(rec);
        }),
        updateMany: vi.fn(async ({ where, data }: any) => {
          const matches = s.idempotencyRecords.filter((r: any) => {
            if (where.id && r.id !== where.id) return false;
            if (where.status && r.status !== where.status) return false;
            if (where.expiresAt?.lte && !(new Date(r.expiresAt) <= new Date(where.expiresAt.lte))) return false;
            return true;
          });
          for (const m of matches) Object.assign(m, data);
          return { count: matches.length };
        }),
      },
      salesInvoice: {
        findFirst: vi.fn(async ({ where }: any) =>
          cloneValue(s.salesInvoices.find((i: any) => i.id === where.id && (!where.tenantId || i.tenantId === where.tenantId)) || null)
        ),
        create: vi.fn(async ({ data }: any) => {
          const inv = { id: nextId("inv"), ...data, items: data.items?.create || [], createdAt: new Date() };
          s.salesInvoices.push(inv);
          return cloneValue(inv);
        }),
        updateMany: vi.fn(async ({ where, data }: any) => {
          const matches = s.salesInvoices.filter((i: any) => i.id === where.id && (!where.tenantId || i.tenantId === where.tenantId));
          for (const i of matches) Object.assign(i, data);
          return { count: matches.length };
        }),
      },
      purchaseInvoice: {
        findMany: vi.fn(async ({ where }: any) =>
          cloneValue(s.purchaseInvoices.filter((p: any) => (!where.id || p.id === where.id) && p.tenantId === where.tenantId))
        ),
        update: vi.fn(async ({ where, data }: any) => {
          const p = s.purchaseInvoices.find((x: any) => x.id === where.id);
          Object.assign(p, data);
          return cloneValue(p);
        }),
      },
      payment: {
        create: vi.fn(async ({ data }: any) => {
          const pay = { id: nextId("pay"), createdAt: new Date(), ...data };
          s.payments.push(pay);
          return cloneValue(pay);
        }),
      },
      paymentAllocation: {
        create: vi.fn(async ({ data }: any) => {
          const a = { id: nextId("alloc"), ...data };
          s.paymentAllocations.push(a);
          return cloneValue(a);
        }),
      },
      ledgerAccount: {
        findMany: vi.fn(async ({ where }: any) =>
          cloneValue(s.ledgerAccounts.filter((a: any) => a.tenantId === where.tenantId))
        ),
        create: vi.fn(async ({ data }: any) => {
          const acc = { id: nextId("acc"), ...data };
          s.ledgerAccounts.push(acc);
          return cloneValue(acc);
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const acc = s.ledgerAccounts.find((a: any) => a.id === where.id);
          if (data.balance?.increment) acc.balance += data.balance.increment;
          return cloneValue(acc);
        }),
      },
      ledgerEntry: {
        create: vi.fn(async ({ data }: any) => {
          const e = { id: nextId("le"), ...data };
          s.ledgerEntries.push(e);
          return cloneValue(e);
        }),
      },
      journalEntry: {
        findFirst: vi.fn(async ({ where }: any) =>
          cloneValue(
            s.journalEntries.find(
              (je: any) =>
                (!where.tenantId || je.tenantId === where.tenantId) &&
                (!where.referenceType || je.referenceType === where.referenceType) &&
                (!where.referenceId || je.referenceId === where.referenceId)
            ) || null
          )
        ),
        create: vi.fn(async ({ data }: any) => {
          const je = { id: nextId("jrn"), ...data, lines: data.lines?.create || [], createdAt: new Date() };
          s.journalEntries.push(je);
          return cloneValue(je);
        }),
      },
    };

    db.$transaction = vi.fn(async (cb: any) => {
      const snapshot = cloneValue(s);
      const txClient = makeDelegates(s);
      delete txClient.$transaction;
      try {
        return await cb(txClient);
      } catch (err) {
        for (const k of Object.keys(snapshot)) s[k] = snapshot[k];
        throw err;
      }
    });

    return db;
  }

  return { state, db: makeDelegates(state) };
}

// Active mock target swapped cleanly per test for isolated API route handler checks
let activeRoutePrismaMock: any = null;

vi.mock("@/lib/db/prisma", async () => {
  const actual = await vi.importActual<typeof import("@/lib/db/prisma")>("@/lib/db/prisma");
  return {
    ...actual,
    get prisma() {
      return activeRoutePrismaMock ?? actual.prisma;
    },
    default: new Proxy(
      {},
      {
        get(_target, prop) {
          const target = activeRoutePrismaMock ?? actual.prisma;
          const val = (target as any)[prop];
          return typeof val === "function" ? val.bind(target) : val;
        },
      }
    ),
  };
});

vi.mock("@/lib/tenant/context", async () => {
  const actual = await vi.importActual<typeof import("@/lib/tenant/context")>("@/lib/tenant/context");
  return {
    ...actual,
    requireTenantContext: vi.fn(async () => ({
      tenantId: TENANT_A,
      userId: USER_1,
      role: "OWNER",
      tenantName: "Elvora Sanitary",
    })),
  };
});

describe("Phase 2A.1: Verified Defect Corrections Regression Suite", () => {
  beforeEach(() => {
    activeRoutePrismaMock = null;
  });

  // =========================================================================
  // FIX 1: reserveStock Auto-Expiry CAS With Cloned Reads + Location Idempotency
  // =========================================================================
  describe("Fix 1: reserveStock auto-expiry CAS & location mismatch checks", () => {
    it("succeeds on real cloned Prisma reads after expiring overdue reservations (global and location-scoped)", async () => {
      // Simulate real DB state: 5 physical units, variant.reservedStock=4, locStock.reservedStock=4 from an EXPIRED reservation
      const { state, db } = createClonedDb({
        variantStock: 5,
        variantReservedStock: 4,
        locationStocks: [
          {
            id: "ls-def",
            tenantId: TENANT_A,
            locationId: LOC_DEFAULT,
            variantId: VARIANT_1,
            stock: 5,
            reservedStock: 4,
          },
        ],
        reservations: [
          {
            id: "res-expired-cloned",
            tenantId: TENANT_A,
            locationId: LOC_DEFAULT,
            variantId: VARIANT_1,
            quantity: 4,
            status: "CONFIRMED",
            referenceType: "ORDER",
            referenceId: "ORD-EXP-CLONED",
            expiresAt: new Date(Date.now() - 30_000),
          },
        ],
      });

      const res = await reserveStock(
        {
          tenantId: TENANT_A,
          variantId: VARIANT_1,
          locationId: LOC_DEFAULT,
          quantity: 4,
          referenceType: "ORDER",
          referenceId: "ORD-FRESH-1",
        },
        db
      );

      expect(res.idempotent).toBe(false);
      expect(res.availability.reservedStock).toBe(4);
      expect(res.availability.availableStock).toBe(1);
      expect(state.stockReservations.find((r: any) => r.id === "res-expired-cloned").status).toBe("RELEASED");
      expect(state.variants[0].reservedStock).toBe(4);
      expect(state.locationStocks[0].reservedStock).toBe(4);

      // Concurrent 2nd reservation for 4 units fails with InsufficientAvailableStockError
      await expect(
        reserveStock(
          {
            tenantId: TENANT_A,
            variantId: VARIANT_1,
            locationId: LOC_DEFAULT,
            quantity: 4,
            referenceType: "ORDER",
            referenceId: "ORD-FRESH-2",
          },
          db
        )
      ).rejects.toThrow(InsufficientAvailableStockError);
    });

    it("rejects mismatched locationId on idempotent reservation replay for the same reference", async () => {
      const { db } = createClonedDb({
        variantStock: 10,
        variantReservedStock: 0,
        locationStocks: [
          { id: "ls-1", tenantId: TENANT_A, locationId: LOC_DEFAULT, variantId: VARIANT_1, stock: 5, reservedStock: 0 },
          { id: "ls-2", tenantId: TENANT_A, locationId: LOC_WH2, variantId: VARIANT_1, stock: 5, reservedStock: 0 },
        ],
      });

      await reserveStock(
        {
          tenantId: TENANT_A,
          variantId: VARIANT_1,
          locationId: LOC_DEFAULT,
          quantity: 2,
          referenceType: "SALES_ORDER",
          referenceId: "SO-LOC-1",
        },
        db
      );

      await expect(
        reserveStock(
          {
            tenantId: TENANT_A,
            variantId: VARIANT_1,
            locationId: LOC_WH2,
            quantity: 2,
            referenceType: "SALES_ORDER",
            referenceId: "SO-LOC-1",
          },
          db
        )
      ).rejects.toThrow(InvalidReservationStateError);
    });

    it("excludes expired reservations from inventory item listing reservedStock calculations", async () => {
      const { db } = createClonedDb({
        variantStock: 10,
        reservations: [
          {
            id: "r-exp",
            tenantId: TENANT_A,
            variantId: VARIANT_1,
            quantity: 6,
            status: "CONFIRMED",
            expiresAt: new Date(Date.now() - 5_000),
          },
          {
            id: "r-act",
            tenantId: TENANT_A,
            variantId: VARIANT_1,
            quantity: 2,
            status: "CONFIRMED",
            expiresAt: new Date(Date.now() + 60_000),
          },
        ],
      });

      const list = await listInventoryItems({ tenantId: TENANT_A, userRole: "OWNER" as any }, db);
      expect(list.items[0].physicalStock).toBe(10);
      expect(list.items[0].reservedStock).toBe(2);
      expect(list.items[0].availableStock).toBe(8);
    });
  });

  // =========================================================================
  // FIX 2: Deterministic Omitted-Date API Route Idempotency
  // =========================================================================
  describe("Fix 2: API routes preserve omitted dates cleanly across retries", () => {
    it("POST /api/invoices replays idempotently without invoiceDate & rejects tampered payload", async () => {
      const { state, db } = createClonedDb({ variantStock: 10 });
      activeRoutePrismaMock = db;
      const { POST } = await import("@/app/api/invoices/route");

      const makeReq = (qty: number, key: string) =>
        new NextRequest("http://localhost/api/invoices", {
          method: "POST",
          headers: { "content-type": "application/json", "idempotency-key": key },
          body: JSON.stringify({
            customerId: CUST_1,
            customerName: "Regal Traders",
            items: [{ variantId: VARIANT_1, quantity: qty, unitPrice: 1000 }],
            paymentMode: "CREDIT",
          }),
        });

      const res1 = await POST(makeReq(2, "http-inv-omit-date-1"));
      const json1 = await res1.json();
      expect(res1.status).toBe(200);
      expect(json1.isDuplicate).toBe(false);

      await new Promise((r) => setTimeout(r, 15));

      const res2 = await POST(makeReq(2, "http-inv-omit-date-1"));
      const json2 = await res2.json();
      expect(res2.status).toBe(200);
      expect(json2.isDuplicate).toBe(true);
      expect(json2.invoice.id).toBe(json1.invoice.id);
      expect(state.salesInvoices.length).toBe(1);
      expect(state.variants[0].currentStock).toBe(8);

      const resTampered = await POST(makeReq(3, "http-inv-omit-date-1"));
      expect(resTampered.status).toBe(409);
    });

    it("POST /api/invoices/[id]/payment replays idempotently without paymentDate & rejects mismatch", async () => {
      const invId = "66aa00000000000000000901";
      const { state, db } = createClonedDb({
        salesInvoices: [
          {
            id: invId,
            tenantId: TENANT_A,
            invoiceNumber: "INV-2627-0001",
            customerId: CUST_1,
            customerName: "Regal Traders",
            status: "FINALIZED",
            grandTotal: 2000,
            paidAmount: 0,
            balanceAmount: 2000,
          },
        ],
      });
      activeRoutePrismaMock = db;
      const { POST } = await import("@/app/api/invoices/[id]/payment/route");

      const makeReq = (amount: number, key: string) =>
        new NextRequest(`http://localhost/api/invoices/${invId}/payment`, {
          method: "POST",
          headers: { "content-type": "application/json", "idempotency-key": key },
          body: JSON.stringify({ amount, paymentMode: "UPI" }),
        });

      const r1 = await POST(makeReq(500, "http-cpay-1"), { params: Promise.resolve({ id: invId }) });
      const j1 = await r1.json();
      expect(r1.status).toBe(200);
      expect(j1.isDuplicate).toBe(false);

      await new Promise((r) => setTimeout(r, 15));

      const r2 = await POST(makeReq(500, "http-cpay-1"), { params: Promise.resolve({ id: invId }) });
      const j2 = await r2.json();
      expect(r2.status).toBe(200);
      expect(j2.isDuplicate).toBe(true);
      expect(state.payments.length).toBe(1);

      const rMismatch = await POST(makeReq(600, "http-cpay-1"), { params: Promise.resolve({ id: invId }) });
      expect(rMismatch.status).toBe(409);
    });

    it("POST /api/purchases/payments replays idempotently without paymentDate & rejects mismatch", async () => {
      const billId = "66aa00000000000000000902";
      const { state, db } = createClonedDb({
        purchaseInvoices: [
          {
            id: billId,
            tenantId: TENANT_A,
            supplierId: SUP_1,
            invoiceNumber: "PB-1",
            status: "RECEIVED",
            grandTotal: 5000,
            paidAmount: 0,
            balanceAmount: 5000,
          },
        ],
      });
      activeRoutePrismaMock = db;
      const { POST } = await import("@/app/api/purchases/payments/route");

      const makeReq = (amount: number, key: string) =>
        new NextRequest("http://localhost/api/purchases/payments", {
          method: "POST",
          headers: { "content-type": "application/json", "idempotency-key": key },
          body: JSON.stringify({
            supplierId: SUP_1,
            purchaseInvoiceId: billId,
            amount,
            paymentMode: "BANK_TRANSFER",
          }),
        });

      const r1 = await POST(makeReq(1000, "http-spay-1"));
      expect(r1.status).toBe(200);

      await new Promise((r) => setTimeout(r, 15));

      const r2 = await POST(makeReq(1000, "http-spay-1"));
      expect(r2.status).toBe(200);
      expect(state.payments.length).toBe(1);

      const rMismatch = await POST(makeReq(1200, "http-spay-1"));
      expect(rMismatch.status).toBe(409);
    });

    it("POST /api/accounting/journal-entries replays idempotently without entryDate & rejects mismatch", async () => {
      const { state, db } = createClonedDb();
      activeRoutePrismaMock = db;
      const { POST } = await import("@/app/api/accounting/journal-entries/route");

      const makeReq = (amount: number, key: string) =>
        new NextRequest("http://localhost/api/accounting/journal-entries", {
          method: "POST",
          headers: { "content-type": "application/json", "idempotency-key": key },
          body: JSON.stringify({
            narration: "Manual adjustment",
            lines: [
              { accountCode: "1010_CASH", debit: amount, credit: 0 },
              { accountCode: "3010_CAPITAL", debit: 0, credit: amount },
            ],
          }),
        });

      const r1 = await POST(makeReq(1000, "http-jrn-1"));
      const j1 = await r1.json();
      expect(r1.status).toBe(201);
      expect(j1.isDuplicate).toBe(false);

      await new Promise((r) => setTimeout(r, 15));

      const r2 = await POST(makeReq(1000, "http-jrn-1"));
      const j2 = await r2.json();
      expect(r2.status).toBe(200);
      expect(j2.isDuplicate).toBe(true);
      expect(state.journalEntries.length).toBe(1);

      const rMismatch = await POST(makeReq(2000, "http-jrn-1"));
      expect(rMismatch.status).toBe(409);
    });
  });

  // =========================================================================
  // FIX 3: COMPLETED Idempotency Record With Null / Malformed responseJson
  // =========================================================================
  describe("Fix 3: COMPLETED record safety when responseJson is null or malformed", () => {
    it("refuses to re-execute or reclaim a COMPLETED record with null or malformed responseJson", async () => {
      const { state, db } = createClonedDb();
      const spyExecute = vi.fn(async () => ({ created: true }));

      state.idempotencyRecords.push({
        id: "idem-null-resp",
        tenantId: TENANT_A,
        key: "completed-null-json",
        action: "CREATE_TEST",
        requestHash: null,
        status: "COMPLETED",
        responseJson: null,
        expiresAt: new Date(Date.now() + 60_000),
      });

      await expect(
        executeIdempotentTransaction({
          client: db,
          tenantId: TENANT_A,
          idempotencyKey: "completed-null-json",
          action: "CREATE_TEST",
          payload: { v: 1 },
          execute: spyExecute,
        })
      ).rejects.toThrow(IdempotencyUnavailableError);
      expect(spyExecute).not.toHaveBeenCalled();

      state.idempotencyRecords.push({
        id: "idem-bad-json",
        tenantId: TENANT_A,
        key: "completed-bad-json",
        action: "CREATE_TEST",
        requestHash: null,
        status: "COMPLETED",
        responseJson: "{corrupted",
        expiresAt: new Date(Date.now() + 60_000),
      });

      await expect(
        executeIdempotentTransaction({
          client: db,
          tenantId: TENANT_A,
          idempotencyKey: "completed-bad-json",
          action: "CREATE_TEST",
          payload: { v: 1 },
          execute: spyExecute,
        })
      ).rejects.toThrow(IdempotencyUnavailableError);
      expect(spyExecute).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // FIX 4: Additional Discount Negative Remainder Clamping
  // =========================================================================
  describe("Fix 4: Additional discount monotonicity & exact reconciliation edge cases", () => {
    it("handles four ₹0.01 lines with ₹0.02 discount without negative share or taxable increase", () => {
      const lines = Array.from({ length: 4 }, () =>
        calculateInvoiceItem({ quantity: 1, unitPrice: 0.01, gstRate: 18, isInterState: false })
      );
      const { items } = allocateAdditionalDiscountToItems(lines, 0.02);

      let totalAdjustedTaxable = new Decimal(0);
      for (const it of items) {
        expect(Number(it.taxableAmount)).toBeGreaterThanOrEqual(0);
        expect(Number(it.taxableAmount)).toBeLessThanOrEqual(0.01);
        totalAdjustedTaxable = totalAdjustedTaxable.plus(it.taxableAmount);
      }
      expect(totalAdjustedTaxable.toFixed(2)).toBe("0.02");

      const summary = calculateInvoiceSummary({ items: lines, additionalDiscount: 0.02 });
      expect(summary.totalDiscount).toBe("0.02");
      expect(summary.taxableAmount).toBe("0.02");
    });

    it("handles ₹10.00 + ₹0.01 lines with ₹9.99 discount cleanly", () => {
      const i1 = calculateInvoiceItem({ quantity: 1, unitPrice: 10.0, gstRate: 18, isInterState: false });
      const i2 = calculateInvoiceItem({ quantity: 1, unitPrice: 0.01, gstRate: 5, isInterState: false });
      const { items } = allocateAdditionalDiscountToItems([i1, i2], 9.99);

      expect(Number(items[0].taxableAmount)).toBeLessThanOrEqual(10.0);
      expect(Number(items[1].taxableAmount)).toBeLessThanOrEqual(0.01);
      expect(Number(items[0].taxableAmount)).toBeGreaterThanOrEqual(0);
      expect(Number(items[1].taxableAmount)).toBeGreaterThanOrEqual(0);

      const summary = calculateInvoiceSummary({ items: [i1, i2], additionalDiscount: 9.99 });
      expect(summary.taxableAmount).toBe("0.02");
      expect(summary.totalDiscount).toBe("9.99");
    });

    it("handles zero-value lines, multi-rate GST slabs, full taxable discount, and invalid inputs", () => {
      const zeroLine = calculateInvoiceItem({ quantity: 1, unitPrice: 0, gstRate: 18, isInterState: false });
      const line5 = calculateInvoiceItem({ quantity: 1, unitPrice: 200, gstRate: 5, isInterState: true });
      const line12 = calculateInvoiceItem({ quantity: 1, unitPrice: 300, gstRate: 12, isInterState: true });

      const multiSummary = calculateInvoiceSummary({
        items: [zeroLine, line5, line12],
        additionalDiscount: 100,
      });
      expect(multiSummary.subtotal).toBe("500.00");
      expect(multiSummary.totalDiscount).toBe("100.00");
      expect(multiSummary.taxableAmount).toBe("400.00");
      const inv = new Decimal(multiSummary.subtotal)
        .minus(multiSummary.totalDiscount)
        .plus(multiSummary.totalTax)
        .plus(multiSummary.roundOff);
      expect(inv.toFixed(2)).toBe(multiSummary.grandTotal);

      // Full discount equals total taxable base -> zero taxable & zero tax
      const fullDiscount = calculateInvoiceSummary({
        items: [zeroLine, line5, line12],
        additionalDiscount: 500,
      });
      expect(fullDiscount.taxableAmount).toBe("0.00");
      expect(fullDiscount.totalTax).toBe("0.00");
      expect(fullDiscount.grandTotal).toBe("0.00");

      // Negative or excessive discounts throw
      expect(() => calculateInvoiceSummary({ items: [line5], additionalDiscount: -1 })).toThrow(/negative/i);
      expect(() => calculateInvoiceSummary({ items: [line5], additionalDiscount: 201 })).toThrow(/cannot exceed/i);
    });
  });

  // =========================================================================
  // FIX 5#1: syncLocationIncrement Legacy Default Stock Preservation
  // =========================================================================
  describe("Fix 5: syncLocationIncrement preserves pre-location legacy stock on default location init", () => {
    it("initializes default LocationStock with total legacy balance + receipt instead of dropping legacy units", async () => {
      // Variant has 10 legacy units and 0 LocationStock rows
      const { state, db } = createClonedDb({
        variantStock: 10,
        locationStocks: [],
      });

      await processStockReceiptFromPurchase(
        {
          tenantId: TENANT_A,
          purchaseInvoiceId: "pinv-inc-1",
          items: [{ variantId: VARIANT_1, quantity: 5, purchasePrice: 500 }],
        },
        db
      );

      expect(state.variants[0].currentStock).toBe(15);
      expect(state.locationStocks.length).toBe(1);
      expect(state.locationStocks[0].locationId).toBe(LOC_DEFAULT);
      expect(state.locationStocks[0].stock).toBe(15); // NOT 5!
    });
  });
});
