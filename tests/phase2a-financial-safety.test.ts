import { describe, it, expect, vi } from "vitest";
import { Prisma } from "@prisma/client";
import {
  calculateInvoiceItem,
  calculateInvoiceSummary,
  Decimal,
} from "@/lib/finance/decimal";
import {
  createSalesInvoice,
  cancelSalesInvoice,
  createCreditNoteForInvoice,
  recordCustomerPayment,
} from "@/lib/invoices/service";
import {
  createPurchaseInvoice,
  createPurchaseReturn,
  cancelPurchaseInvoice,
} from "@/lib/purchases/service";
import {
  processStockDeductionFromSale,
  InsufficientStockError,
} from "@/lib/inventory/service";
import { executeWarehouseTransfer } from "@/lib/inventory/warehouse-service";
import {
  reserveStock,
  releaseStockReservation,
  consumeStockReservation,
  getVariantStockAvailability,
  InsufficientAvailableStockError,
  InvalidReservationStateError,
} from "@/lib/inventory/reservation-service";
import {
  executeIdempotentTransaction,
  ConcurrentMutationConflictError,
  IdempotencyPayloadMismatchError,
  IdempotencyUnavailableError,
} from "@/lib/db/idempotency";
import {
  reverseJournalEntry,
} from "@/lib/accounting/service";
import { CrossTenantReferenceError } from "@/lib/tenant/isolation";

const TENANT_A = "66aa00000000000000000001";
const TENANT_B = "66bb00000000000000000002";
const VARIANT_1 = "66aa00000000000000000101";
const LOC_DEFAULT = "66aa00000000000000000201";
const LOC_WH2 = "66aa00000000000000000202";
const LOC_TENANT_B = "66bb00000000000000000299";
const CUST_1 = "66aa00000000000000000301";
const SUP_1 = "66aa00000000000000000401";

function cloneDeep<T>(val: T): T {
  if (val === null || typeof val !== "object") return val;
  if (val instanceof Date) return new Date(val.getTime()) as unknown as T;
  if (Array.isArray(val)) return val.map((v) => cloneDeep(v)) as unknown as T;
  const out: any = {};
  for (const k of Object.keys(val as any)) {
    out[k] = cloneDeep((val as any)[k]);
  }
  return out;
}

/**
 * Stateful transactional mock DB simulating MongoDB snapshot rollback,
 * unique constraint enforcement on idempotencyRecords & invoiceSequences,
 * and atomic updateMany CAS semantics.
 */
function createStatefulTransactionalDb(seed?: {
  variantStock?: number;
  allowNegativeStock?: boolean;
  locationStocks?: Array<{ id: string; tenantId: string; locationId: string; variantId: string; stock: number; reservedStock?: number | null }>;
  reservations?: any[];
}) {
  let idCounter = 1;
  const nextId = (prefix: string) => `66ff00000000000000${String(idCounter++).padStart(6, "0")}_${prefix}`.slice(0, 24).padEnd(24, "0");

  const state: any = {
    tenants: [
      {
        id: TENANT_A,
        legalName: "Elvora Sanitary Pvt Ltd",
        gstin: "09AAACE1234F1Z5",
        stateCode: "09",
        allowNegativeStock: seed?.allowNegativeStock ?? false,
      },
      {
        id: TENANT_B,
        legalName: "Other Tenant Pvt Ltd",
        gstin: "27AAACO1234F1Z5",
        stateCode: "27",
        allowNegativeStock: false,
      },
    ],
    customers: [
      { id: CUST_1, tenantId: TENANT_A, name: "Regal Traders", outstandingBalance: 0, stateCode: "09" },
    ],
    suppliers: [
      { id: SUP_1, tenantId: TENANT_A, name: "Jaquar India", stateCode: "06", balance: 0 },
    ],
    locations: [
      { id: LOC_DEFAULT, tenantId: TENANT_A, name: "Main Store", isDefault: true, isActive: true },
      { id: LOC_WH2, tenantId: TENANT_A, name: "Warehouse B", isDefault: false, isActive: true },
      { id: LOC_TENANT_B, tenantId: TENANT_B, name: "Tenant B WH", isDefault: true, isActive: true },
    ],
    locationStocks: seed?.locationStocks ? cloneDeep(seed.locationStocks) : [],
    variants: [
      {
        id: VARIANT_1,
        tenantId: TENANT_A,
        productId: "prod-1",
        name: "Basin Mixer",
        sku: "MIX-01",
        purchasePrice: 1000,
        sellingPrice: 1500,
        gstRate: 18,
        currentStock: seed?.variantStock ?? 10,
        reservedStock: null as number | null,
        product: { id: "prod-1", name: "Basin Mixer", uom: "PCS", hsnCode: "8481", minStockAlert: 2 },
      },
    ],
    invoiceSequences: [] as any[],
    idempotencyRecords: [] as any[],
    salesInvoices: [] as any[],
    purchaseInvoices: [] as any[],
    salesReturns: [] as any[],
    purchaseReturns: [] as any[],
    creditDebitNotes: [] as any[],
    payments: [] as any[],
    paymentAllocations: [] as any[],
    stockMovements: [] as any[],
    stockReservations: seed?.reservations ? cloneDeep(seed.reservations) : [],
    ledgerAccounts: [] as any[],
    ledgerEntries: [] as any[],
    journalEntries: [] as any[],
    supplierProductPrices: [] as any[],
  };

  function makeDelegates(s: any) {
    const db: any = {
      tenant: {
        findUnique: vi.fn(async ({ where }: any) => s.tenants.find((t: any) => t.id === where.id) || null),
      },
      customer: {
        findFirst: vi.fn(async ({ where }: any) =>
          s.customers.find((c: any) => c.id === where.id && (!where.tenantId || c.tenantId === where.tenantId)) || null
        ),
        updateMany: vi.fn(async ({ where, data }: any) => {
          const matches = s.customers.filter(
            (c: any) => c.id === where.id && (!where.tenantId || c.tenantId === where.tenantId)
          );
          for (const c of matches) {
            if (data.outstandingBalance?.increment) c.outstandingBalance += data.outstandingBalance.increment;
            if (data.outstandingBalance?.decrement) c.outstandingBalance -= data.outstandingBalance.decrement;
          }
          return { count: matches.length };
        }),
      },
      supplier: {
        findFirst: vi.fn(async ({ where }: any) =>
          s.suppliers.find((x: any) => x.id === where.id && (!where.tenantId || x.tenantId === where.tenantId)) || null
        ),
        update: vi.fn(async ({ where, data }: any) => {
          const x = s.suppliers.find((sup: any) => sup.id === where.id);
          if (data.balance?.increment) x.balance += data.balance.increment;
          if (data.balance?.decrement) x.balance -= data.balance.decrement;
          return x;
        }),
      },
      inventoryLocation: {
        findFirst: vi.fn(async ({ where }: any) =>
          s.locations.find(
            (l: any) =>
              (!where.id || l.id === where.id) &&
              (!where.tenantId || l.tenantId === where.tenantId) &&
              (where.isDefault === undefined || l.isDefault === where.isDefault) &&
              (where.isActive === undefined || l.isActive === where.isActive)
          ) || null
        ),
        findMany: vi.fn(async ({ where }: any) =>
          s.locations.filter(
            (l: any) =>
              (!where.tenantId || l.tenantId === where.tenantId) &&
              (where.isActive === undefined || l.isActive === where.isActive)
          )
        ),
      },
      locationStock: {
        findUnique: vi.fn(async ({ where }: any) => {
          const k = where.locationId_variantId;
          return s.locationStocks.find((ls: any) => ls.locationId === k.locationId && ls.variantId === k.variantId) || null;
        }),
        findMany: vi.fn(async ({ where }: any) =>
          s.locationStocks.filter(
            (ls: any) =>
              (!where.tenantId || ls.tenantId === where.tenantId) &&
              (!where.variantId || ls.variantId === where.variantId) &&
              (!where.locationId || ls.locationId === where.locationId)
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
          return row;
        }),
        updateMany: vi.fn(async ({ where, data }: any) => {
          const matches = s.locationStocks.filter((ls: any) => {
            if (where.tenantId && ls.tenantId !== where.tenantId) return false;
            if (where.locationId && ls.locationId !== where.locationId) return false;
            if (where.variantId && ls.variantId !== where.variantId) return false;
            if (where.stock?.gte !== undefined && !(ls.stock >= where.stock.gte)) return false;
            if (typeof where.stock === "number" && ls.stock !== where.stock) return false;
            if (where.reservedStock !== undefined) {
              if (where.reservedStock === null && ls.reservedStock !== null && ls.reservedStock !== undefined) return false;
              if (typeof where.reservedStock === "number" && ls.reservedStock !== where.reservedStock) return false;
            }
            return true;
          });
          for (const ls of matches) {
            if (data.stock?.decrement) ls.stock -= data.stock.decrement;
            if (data.stock?.increment) ls.stock += data.stock.increment;
            if (data.reservedStock !== undefined) ls.reservedStock = data.reservedStock;
          }
          return { count: matches.length };
        }),
      },
      productVariant: {
        findFirst: vi.fn(async ({ where }: any) =>
          s.variants.find(
            (v: any) => v.id === where.id && (!where.tenantId || v.tenantId === where.tenantId)
          ) || null
        ),
        findUnique: vi.fn(async ({ where }: any) =>
          s.variants.find((v: any) => v.id === where.id) || null
        ),
        findMany: vi.fn(async ({ where }: any) =>
          s.variants.filter((v: any) => {
            if (where.tenantId && v.tenantId !== where.tenantId) return false;
            if (where.id?.in && !where.id.in.includes(v.id)) return false;
            return true;
          })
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
            if (data.currentStock?.decrement) v.currentStock -= data.currentStock.decrement;
            if (data.currentStock?.increment) v.currentStock += data.currentStock.increment;
            if (data.purchasePrice !== undefined) v.purchasePrice = data.purchasePrice;
            if (typeof data.reservedStock === "number") v.reservedStock = data.reservedStock;
          }
          return { count: matches.length };
        }),
      },
      invoiceSequence: {
        upsert: vi.fn(async ({ where, create, update }: any) => {
          const k = where.tenantId_fiscalYear_seriesType;
          let seq = s.invoiceSequences.find(
            (x: any) =>
              x.tenantId === k.tenantId && x.fiscalYear === k.fiscalYear && x.seriesType === k.seriesType
          );
          if (!seq) {
            seq = { id: nextId("seq"), ...create };
            s.invoiceSequences.push(seq);
          } else {
            if (update.nextNumber?.increment) seq.nextNumber += update.nextNumber.increment;
          }
          return cloneDeep(seq);
        }),
      },
      idempotencyRecord: {
        findUnique: vi.fn(async ({ where }: any) => {
          const k = where.tenantId_key;
          return s.idempotencyRecords.find((r: any) => r.tenantId === k.tenantId && r.key === k.key) || null;
        }),
        create: vi.fn(async ({ data }: any) => {
          const dup = s.idempotencyRecords.find(
            (r: any) => r.tenantId === data.tenantId && r.key === data.key
          );
          if (dup) {
            const err: any = new Error("Unique constraint failed on the constraint: `tenantId_key`");
            err.code = "P2002";
            throw err;
          }
          const rec = { id: nextId("idem"), createdAt: new Date(), ...data };
          s.idempotencyRecords.push(rec);
          return cloneDeep(rec);
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const k = where.tenantId_key;
          const rec = s.idempotencyRecords.find((r: any) =>
            k ? r.tenantId === k.tenantId && r.key === k.key : r.id === where.id
          );
          Object.assign(rec, data);
          return cloneDeep(rec);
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
          s.salesInvoices.find(
            (inv: any) =>
              (!where.id || inv.id === where.id) &&
              (!where.tenantId || inv.tenantId === where.tenantId) &&
              (!where.idempotencyKey || inv.idempotencyKey === where.idempotencyKey)
          ) || null
        ),
        create: vi.fn(async ({ data }: any) => {
          const dup = s.salesInvoices.find(
            (i: any) => i.tenantId === data.tenantId && i.invoiceNumber === data.invoiceNumber
          );
          if (dup) {
            const err: any = new Error("Unique constraint failed");
            err.code = "P2002";
            throw err;
          }
          const inv = {
            id: nextId("inv"),
            ...data,
            items: (data.items?.create || []).map((it: any) => ({ id: nextId("sii"), ...it })),
            createdAt: new Date(),
          };
          s.salesInvoices.push(inv);
          return cloneDeep(inv);
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const inv = s.salesInvoices.find((i: any) => i.id === where.id);
          Object.assign(inv, data);
          return cloneDeep(inv);
        }),
        updateMany: vi.fn(async ({ where, data }: any) => {
          const matches = s.salesInvoices.filter(
            (i: any) => i.id === where.id && (!where.tenantId || i.tenantId === where.tenantId)
          );
          for (const i of matches) Object.assign(i, data);
          return { count: matches.length };
        }),
      },
      purchaseInvoice: {
        findUnique: vi.fn(async ({ where }: any) => {
          const k = where.tenantId_supplierId_invoiceNumber;
          return (
            s.purchaseInvoices.find(
              (p: any) =>
                p.tenantId === k.tenantId && p.supplierId === k.supplierId && p.invoiceNumber === k.invoiceNumber
            ) || null
          );
        }),
        findFirst: vi.fn(async ({ where }: any) =>
          s.purchaseInvoices.find(
            (p: any) => p.id === where.id && (!where.tenantId || p.tenantId === where.tenantId)
          ) || null
        ),
        findMany: vi.fn(async ({ where }: any) =>
          s.purchaseInvoices.filter(
            (p: any) =>
              (!where.id || p.id === where.id) &&
              (!where.tenantId || p.tenantId === where.tenantId) &&
              (!where.supplierId || p.supplierId === where.supplierId) &&
              (!where.status || p.status === where.status)
          )
        ),
        create: vi.fn(async ({ data }: any) => {
          const inv = {
            id: nextId("pinv"),
            ...data,
            items: (data.items?.create || []).map((it: any) => ({ id: nextId("pii"), ...it })),
            createdAt: new Date(),
          };
          s.purchaseInvoices.push(inv);
          return cloneDeep(inv);
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const p = s.purchaseInvoices.find((x: any) => x.id === where.id);
          Object.assign(p, data);
          return cloneDeep(p);
        }),
      },
      supplierProductPrice: {
        findFirst: vi.fn(async () => null),
        create: vi.fn(async ({ data }: any) => {
          const row = { id: nextId("spp"), ...data };
          s.supplierProductPrices.push(row);
          return row;
        }),
        update: vi.fn(async ({ data }: any) => data),
      },
      salesReturn: {
        findMany: vi.fn(async ({ where }: any) =>
          s.salesReturns.filter(
            (r: any) =>
              (!where.tenantId || r.tenantId === where.tenantId) &&
              (!where.originalInvoiceId || r.originalInvoiceId === where.originalInvoiceId)
          )
        ),
        create: vi.fn(async ({ data }: any) => {
          const ret = {
            id: nextId("sret"),
            ...data,
            items: (data.items?.create || []).map((it: any) => ({ id: nextId("sri"), ...it })),
          };
          s.salesReturns.push(ret);
          return cloneDeep(ret);
        }),
      },
      purchaseReturn: {
        findMany: vi.fn(async ({ where }: any) =>
          s.purchaseReturns.filter(
            (r: any) =>
              (!where.tenantId || r.tenantId === where.tenantId) &&
              (!where.purchaseInvoiceId || r.purchaseInvoiceId === where.purchaseInvoiceId)
          )
        ),
        create: vi.fn(async ({ data }: any) => {
          const ret = {
            id: nextId("pret"),
            ...data,
            items: (data.items?.create || []).map((it: any) => ({ id: nextId("pri"), ...it })),
          };
          s.purchaseReturns.push(ret);
          return cloneDeep(ret);
        }),
      },
      creditDebitNote: {
        create: vi.fn(async ({ data }: any) => {
          // Validate strictly against actual Prisma CreditDebitNote model DMMF!
          const model = Prisma.dmmf.datamodel.models.find((m) => m.name === "CreditDebitNote")!;
          const validFields = new Set(model.fields.map((f) => f.name));
          for (const key of Object.keys(data)) {
            if (!validFields.has(key)) {
              throw new Error(`Unknown CreditDebitNote field '${key}'`);
            }
          }
          for (const f of model.fields) {
            if (f.isRequired && f.kind === "scalar" && !f.hasDefaultValue && data[f.name] === undefined) {
              throw new Error(`Missing required CreditDebitNote field '${f.name}'`);
            }
          }
          const note = { id: nextId("cdn"), createdAt: new Date(), ...data };
          s.creditDebitNotes.push(note);
          return cloneDeep(note);
        }),
      },
      payment: {
        create: vi.fn(async ({ data }: any) => {
          const pay = { id: nextId("pay"), createdAt: new Date(), ...data };
          s.payments.push(pay);
          return cloneDeep(pay);
        }),
      },
      paymentAllocation: {
        findMany: vi.fn(async ({ where }: any) =>
          s.paymentAllocations.filter(
            (a: any) =>
              (!where.tenantId || a.tenantId === where.tenantId) &&
              (!where.salesInvoiceId || a.salesInvoiceId === where.salesInvoiceId) &&
              (!where.purchaseInvoiceId || a.purchaseInvoiceId === where.purchaseInvoiceId)
          )
        ),
        create: vi.fn(async ({ data }: any) => {
          const a = { id: nextId("alloc"), ...data };
          s.paymentAllocations.push(a);
          return a;
        }),
      },
      stockMovement: {
        findMany: vi.fn(async ({ where }: any) =>
          s.stockMovements.filter(
            (m: any) =>
              (!where.tenantId || m.tenantId === where.tenantId) &&
              (!where.referenceId || m.referenceId === where.referenceId) &&
              (!where.referenceType || m.referenceType === where.referenceType) &&
              (!where.type || m.type === where.type)
          )
        ),
        create: vi.fn(async ({ data }: any) => {
          const mov = { id: nextId("mov"), createdAt: new Date(), ...data };
          s.stockMovements.push(mov);
          return cloneDeep(mov);
        }),
      },
      stockReservation: {
        findFirst: vi.fn(async ({ where }: any) =>
          s.stockReservations.find(
            (r: any) =>
              (!where.id || r.id === where.id) &&
              (!where.tenantId || r.tenantId === where.tenantId) &&
              (!where.referenceType || r.referenceType === where.referenceType) &&
              (!where.referenceId || r.referenceId === where.referenceId) &&
              (!where.variantId || r.variantId === where.variantId) &&
              (!where.status?.in || where.status.in.includes(r.status))
          ) || null
        ),
        findMany: vi.fn(async ({ where }: any) =>
          s.stockReservations.filter(
            (r: any) =>
              (!where.tenantId || r.tenantId === where.tenantId) &&
              (!where.variantId || r.variantId === where.variantId) &&
              (!where.locationId || r.locationId === where.locationId) &&
              (!where.status?.in || where.status.in.includes(r.status))
          )
        ),
        create: vi.fn(async ({ data }: any) => {
          const r = { id: nextId("res"), createdAt: new Date(), ...data };
          s.stockReservations.push(r);
          return cloneDeep(r);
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
      ledgerAccount: {
        findMany: vi.fn(async ({ where }: any) =>
          s.ledgerAccounts.filter((a: any) => a.tenantId === where.tenantId)
        ),
        create: vi.fn(async ({ data }: any) => {
          const acc = { id: nextId("acc"), ...data };
          s.ledgerAccounts.push(acc);
          return acc;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const acc = s.ledgerAccounts.find((a: any) => a.id === where.id);
          if (data.balance?.increment) acc.balance += data.balance.increment;
          return acc;
        }),
      },
      ledgerEntry: {
        create: vi.fn(async ({ data }: any) => {
          const e = { id: nextId("le"), ...data };
          s.ledgerEntries.push(e);
          return e;
        }),
      },
      journalEntry: {
        findFirst: vi.fn(async ({ where }: any) => {
          const j = s.journalEntries.find(
            (je: any) =>
              (!where.id || je.id === where.id) &&
              (!where.tenantId || je.tenantId === where.tenantId) &&
              (!where.referenceType || je.referenceType === where.referenceType) &&
              (!where.referenceId || je.referenceId === where.referenceId)
          );
          if (!j) return null;
          return {
            ...j,
            lines: (j.lines || []).map((l: any) => ({
              ...l,
              account: s.ledgerAccounts.find((a: any) => a.id === l.accountId),
            })),
          };
        }),
        create: vi.fn(async ({ data }: any) => {
          const je = {
            id: nextId("jrn"),
            ...data,
            lines: (data.lines?.create || []).map((l: any) => ({ id: nextId("jl"), ...l })),
            createdAt: new Date(),
          };
          s.journalEntries.push(je);
          return cloneDeep(je);
        }),
      },
    };

    db.$transaction = vi.fn(async (cb: any) => {
      // Simulate real MongoDB snapshot rollback: clone state before running callback
      const snapshot = cloneDeep(s);
      const txClient = makeDelegates(s);
      delete txClient.$transaction;
      try {
        return await cb(txClient);
      } catch (err) {
        // Rollback every mutation cleanly on error
        for (const key of Object.keys(snapshot)) {
          s[key] = snapshot[key];
        }
        throw err;
      }
    });

    return db;
  }

  return { state, db: makeDelegates(state) };
}

describe("Phase 2A: Critical Financial Safety Regression Suite", () => {
  // =========================================================================
  // TASK 1: Credit/Debit Note Prisma Schema Compatibility
  // =========================================================================
  describe("Task 1: CreditDebitNote schema fields & transactional consistency", () => {
    it("creates Sales Credit Note with subtotal, taxAmount, grandTotal (no amount field) matching Prisma DMMF", async () => {
      const { state, db } = createStatefulTransactionalDb({ variantStock: 10 });
      const invRes = await createSalesInvoice(
        {
          tenantId: TENANT_A,
          userId: "u1",
          customerId: CUST_1,
          customerName: "Regal Traders",
          items: [{ variantId: VARIANT_1, quantity: 3, unitPrice: 1000 }],
          paymentMode: "CREDIT",
          paidAmount: 0,
        },
        db
      );

      const cnRes = await createCreditNoteForInvoice(
        {
          tenantId: TENANT_A,
          invoiceId: invRes.invoice.id,
          reason: "Damaged item returned",
          items: [{ variantId: VARIANT_1, quantity: 1, unitPrice: 1000 }],
          userId: "u1",
        },
        db
      );

      expect(cnRes.creditNote.subtotal).toBe(1000);
      expect(cnRes.creditNote.taxAmount).toBe(180);
      expect(cnRes.creditNote.grandTotal).toBe(1180);
      expect((cnRes.creditNote as any).amount).toBeUndefined();
      expect(state.variants[0].currentStock).toBe(8); // 10 - 3 + 1
      expect(state.salesInvoices[0].balanceAmount).toBe(2360); // 3540 - 1180
      expect(state.customers[0].outstandingBalance).toBe(2360);
    });

    it("creates Purchase Debit Note with subtotal, taxAmount, grandTotal matching Prisma DMMF & rolls back on error", async () => {
      const { state, db } = createStatefulTransactionalDb({ variantStock: 0 });
      const pinv = await createPurchaseInvoice(
        {
          tenantId: TENANT_A,
          userId: "u1",
          supplierId: SUP_1,
          invoiceNumber: "BILL-101",
          invoiceDate: new Date(),
          items: [{ variantId: VARIANT_1, quantity: 5, unitCost: 1000, gstRate: 18 }],
          paidAmount: 0,
        },
        db
      );

      const dnRes = await createPurchaseReturn(
        {
          tenantId: TENANT_A,
          userId: "u1",
          purchaseInvoiceId: pinv.id,
          reason: "Defective units",
          items: [{ variantId: VARIANT_1, quantity: 2, unitCost: 1000 }],
        },
        db
      );

      expect(dnRes.debitNote.subtotal).toBe(2000);
      expect(dnRes.debitNote.taxAmount).toBe(360);
      expect(dnRes.debitNote.grandTotal).toBe(2360);
      expect((dnRes.debitNote as any).amount).toBeUndefined();
      expect(state.variants[0].currentStock).toBe(3); // 5 - 2
      expect(state.suppliers[0].balance).toBe(3540); // 5900 - 2360

      // Invalid over-return does not partially alter stock or ledger
      await expect(
        createPurchaseReturn(
          {
            tenantId: TENANT_A,
            userId: "u1",
            purchaseInvoiceId: pinv.id,
            reason: "Excess return",
            items: [{ variantId: VARIANT_1, quantity: 10, unitCost: 1000 }],
          },
          db
        )
      ).rejects.toThrow(/exceeds remaining returnable/i);

      expect(state.variants[0].currentStock).toBe(3);
      expect(state.creditDebitNotes.length).toBe(1);
    });
  });

  // =========================================================================
  // TASK 2: Sales Invoice Sequence Transaction Integrity
  // =========================================================================
  describe("Task 2: Sales invoice sequence inside transaction", () => {
    it("rolls back sequence increment when invoice creation aborts mid-transaction and only touches tx", async () => {
      const { state, db } = createStatefulTransactionalDb({ variantStock: 2 });
      const outerUpsertSpy = db.invoiceSequence.upsert;

      // Requesting 5 units when only 2 are in stock must fail and leave sequence untouched
      await expect(
        createSalesInvoice(
          {
            tenantId: TENANT_A,
            userId: "u1",
            customerName: "Walk-in",
            items: [{ variantId: VARIANT_1, quantity: 5, unitPrice: 1000 }],
          },
          db
        )
      ).rejects.toThrow(InsufficientStockError);

      expect(outerUpsertSpy).not.toHaveBeenCalled();
      expect(state.invoiceSequences.length).toBe(0);

      // Now valid invoice gets number #0001
      const ok = await createSalesInvoice(
        {
          tenantId: TENANT_A,
          userId: "u1",
          customerName: "Walk-in",
          items: [{ variantId: VARIANT_1, quantity: 2, unitPrice: 1000 }],
        },
        db
      );
      expect(ok.invoice.invoiceNumber).toMatch(/-0001$/);
      expect(state.invoiceSequences[0].nextNumber).toBe(2);
    });

    it("does not leak sequence increments across WriteConflict retries and yields unique numbers under concurrency", async () => {
      const { state, db } = createStatefulTransactionalDb({ variantStock: 20 });
      let simulatedConflicts = 0;
      const origCreate = db.$transaction;

      // Simulate 1 transient P2034 WriteConflict on the very first attempt
      db.$transaction = vi.fn(async (cb: any) => {
        if (simulatedConflicts === 0) {
          simulatedConflicts++;
          return await origCreate(async (tx: any) => {
            // Advance callback far enough to hit invoice creation, then throw P2034
            await cb(tx);
            const conflict: any = new Error("WriteConflict");
            conflict.code = "P2034";
            throw conflict;
          });
        }
        return await origCreate(cb);
      });

      const res1 = await createSalesInvoice(
        {
          tenantId: TENANT_A,
          userId: "u1",
          customerName: "Customer 1",
          items: [{ variantId: VARIANT_1, quantity: 1, unitPrice: 1000 }],
          idempotencyKey: "seq-retry-key-1",
        },
        db
      );

      expect(res1.invoice.invoiceNumber).toMatch(/-0001$/);
      expect(state.invoiceSequences[0].nextNumber).toBe(2); // NOT 3!

      const [r2, r3, r4] = await Promise.all([
        createSalesInvoice(
          { tenantId: TENANT_A, userId: "u1", customerName: "C2", items: [{ variantId: VARIANT_1, quantity: 1, unitPrice: 1000 }] },
          db
        ),
        createSalesInvoice(
          { tenantId: TENANT_A, userId: "u1", customerName: "C3", items: [{ variantId: VARIANT_1, quantity: 1, unitPrice: 1000 }] },
          db
        ),
        createSalesInvoice(
          { tenantId: TENANT_A, userId: "u1", customerName: "C4", items: [{ variantId: VARIANT_1, quantity: 1, unitPrice: 1000 }] },
          db
        ),
      ]);

      const numbers = [res1.invoice.invoiceNumber, r2.invoice.invoiceNumber, r3.invoice.invoiceNumber, r4.invoice.invoiceNumber];
      expect(new Set(numbers).size).toBe(4);
    });
  });

  // =========================================================================
  // TASK 3: Atomic Database Idempotency
  // =========================================================================
  describe("Task 3: Atomic transactional idempotency", () => {
    it("executes once for same key + same payload and rejects same key + different payload", async () => {
      const { state, db } = createStatefulTransactionalDb({ variantStock: 10 });

      const basePayload = {
        tenantId: TENANT_A,
        userId: "u1",
        customerName: "Regal Traders",
        customerId: CUST_1,
        items: [{ variantId: VARIANT_1, quantity: 2, unitPrice: 1000 }],
        paymentMode: "CREDIT" as const,
        paidAmount: 0,
        idempotencyKey: "key-sale-001",
      };

      const first = await createSalesInvoice(basePayload, db);
      expect(first.isDuplicate).toBe(false);
      expect(state.variants[0].currentStock).toBe(8);

      // Replay with exact same key & payload
      const replay = await createSalesInvoice(basePayload, db);
      expect(replay.isDuplicate).toBe(true);
      expect(replay.invoice.id).toBe(first.invoice.id);
      expect(state.variants[0].currentStock).toBe(8);
      expect(state.salesInvoices.length).toBe(1);

      // Same key with tampered quantity must throw IdempotencyPayloadMismatchError
      await expect(
        createSalesInvoice(
          {
            ...basePayload,
            items: [{ variantId: VARIANT_1, quantity: 3, unitPrice: 1000 }],
          },
          db
        )
      ).rejects.toThrow(IdempotencyPayloadMismatchError);
    });

    it("prevents duplicate customer payments and duplicate journal reversals via idempotency", async () => {
      const { state, db } = createStatefulTransactionalDb({ variantStock: 10 });
      const sale = await createSalesInvoice(
        {
          tenantId: TENANT_A,
          userId: "u1",
          customerId: CUST_1,
          customerName: "Regal Traders",
          items: [{ variantId: VARIANT_1, quantity: 2, unitPrice: 1000 }],
          paymentMode: "CREDIT",
          paidAmount: 0,
        },
        db
      );

      const p1 = await recordCustomerPayment(
        {
          tenantId: TENANT_A,
          invoiceId: sale.invoice.id,
          amount: 1000,
          paymentMode: "UPI",
          idempotencyKey: "pay-cust-1",
        },
        db
      );
      const p2 = await recordCustomerPayment(
        {
          tenantId: TENANT_A,
          invoiceId: sale.invoice.id,
          amount: 1000,
          paymentMode: "UPI",
          idempotencyKey: "pay-cust-1",
        },
        db
      );
      expect(p1.isDuplicate).toBe(false);
      expect(p2.isDuplicate).toBe(true);
      expect(p2.payment.id).toBe(p1.payment.id);
      expect(state.payments.length).toBe(1);
      expect(state.salesInvoices[0].balanceAmount).toBe(1360); // 2360 - 1000

      // Reverse original invoice journal atomically
      const origJe = state.journalEntries.find((j: any) => j.referenceType === "SALES_INVOICE");
      const rev1 = await reverseJournalEntry(TENANT_A, origJe.id, new Date(), "Mistake", db, "rev-k1");
      const rev2 = await reverseJournalEntry(TENANT_A, origJe.id, new Date(), "Mistake", db, "rev-k1");
      expect(rev1.isDuplicate).toBe(false);
      expect(rev2.isDuplicate).toBe(true);
      expect(state.journalEntries.filter((j: any) => j.referenceType === "REVERSAL").length).toBe(1);
    });

    it("reclaims expired PENDING idempotency records, rejects active PENDING, and rolls back on failure", async () => {
      const { state, db } = createStatefulTransactionalDb({ variantStock: 2 });

      // Seed expired/abandoned PENDING lock
      state.idempotencyRecords.push({
        id: "idem-expired",
        tenantId: TENANT_A,
        key: "abandoned-key",
        action: "CREATE_SALES_INVOICE",
        requestHash: "old-hash",
        status: "PENDING",
        expiresAt: new Date(Date.now() - 60_000),
      });

      // Expired PENDING must be reclaimed safely
      const ok = await createSalesInvoice(
        {
          tenantId: TENANT_A,
          userId: "u1",
          customerName: "Recovered",
          items: [{ variantId: VARIANT_1, quantity: 1, unitPrice: 1000 }],
          idempotencyKey: "abandoned-key",
        },
        db
      );
      expect(ok.isDuplicate).toBe(false);
      expect(state.idempotencyRecords[0].status).toBe("COMPLETED");

      // Seed active PENDING lock
      state.idempotencyRecords.push({
        id: "idem-active",
        tenantId: TENANT_A,
        key: "inflight-key",
        action: "TEST_ACTION",
        requestHash: null,
        status: "PENDING",
        expiresAt: new Date(Date.now() + 60_000),
      });

      await expect(
        executeIdempotentTransaction({
          client: db,
          tenantId: TENANT_A,
          idempotencyKey: "inflight-key",
          action: "TEST_ACTION",
          payload: { a: 1 },
          execute: async () => ({ ok: true }),
        })
      ).rejects.toThrow(ConcurrentMutationConflictError);

      // Failed mutation must NOT leave COMPLETED idempotency record
      await expect(
        createSalesInvoice(
          {
            tenantId: TENANT_A,
            userId: "u1",
            customerName: "Failing",
            items: [{ variantId: VARIANT_1, quantity: 50, unitPrice: 1000 }],
            idempotencyKey: "failed-tx-key",
          },
          db
        )
      ).rejects.toThrow(InsufficientStockError);

      expect(state.idempotencyRecords.find((r: any) => r.key === "failed-tx-key")).toBeUndefined();

      // Failing closed without DB idempotency storage (no silent in-memory fallback)
      await expect(
        executeIdempotentTransaction({
          client: {} as any,
          tenantId: TENANT_A,
          idempotencyKey: "no-db-key",
          action: "ANY",
          payload: {},
          execute: async () => ({ ok: true }),
        })
      ).rejects.toThrow(IdempotencyUnavailableError);
    });
  });

  // =========================================================================
  // TASK 4: Inventory Location Stock Fabrication
  // =========================================================================
  describe("Task 4: LocationStock cross-warehouse fabrication prevention", () => {
    it("refuses to fabricate LocationStock at Store/WH2 when another warehouse already holds stock", async () => {
      // Variant has 10 total stock, ALL held in LOC_DEFAULT
      const { state, db } = createStatefulTransactionalDb({
        variantStock: 10,
        locationStocks: [
          { id: "ls-def", tenantId: TENANT_A, locationId: LOC_DEFAULT, variantId: VARIANT_1, stock: 10 },
        ],
      });

      // Attempt to sell 2 units from LOC_WH2 (which has 0 stock and no LocationStock row)
      await expect(
        processStockDeductionFromSale(
          {
            tenantId: TENANT_A,
            salesInvoiceId: "inv-wh2-1",
            locationId: LOC_WH2,
            items: [{ variantId: VARIANT_1, quantity: 2 }],
          },
          db
        )
      ).rejects.toThrow(InsufficientStockError);

      // Rolled back cleanly: variant still at 10, no fabricated LOC_WH2 LocationStock row
      expect(state.variants[0].currentStock).toBe(10);
      expect(state.locationStocks.length).toBe(1);
    });

    it("refuses warehouse transfer fallback fabrication from default location when another warehouse holds stock", async () => {
      // Variant has 10 units total, stored in LOC_WH2 (not LOC_DEFAULT!)
      const { state, db } = createStatefulTransactionalDb({
        variantStock: 10,
        locationStocks: [
          { id: "ls-wh2", tenantId: TENANT_A, locationId: LOC_WH2, variantId: VARIANT_1, stock: 10 },
        ],
      });

      await expect(
        executeWarehouseTransfer(
          {
            tenantId: TENANT_A,
            sourceLocationId: LOC_DEFAULT,
            destinationLocationId: LOC_WH2,
            items: [{ variantId: VARIANT_1, quantity: 4 }],
          },
          db
        )
      ).rejects.toThrow(InsufficientStockError);

      expect(state.locationStocks.length).toBe(1);
      expect(state.locationStocks[0].stock).toBe(10);
    });

    it("initializes legacy default location only when zero LocationStock rows exist and blocks cross-tenant locations", async () => {
      const { state, db } = createStatefulTransactionalDb({
        variantStock: 10,
        locationStocks: [],
      });

      await processStockDeductionFromSale(
        {
          tenantId: TENANT_A,
          salesInvoiceId: "inv-legacy-1",
          locationId: LOC_DEFAULT,
          items: [{ variantId: VARIANT_1, quantity: 3 }],
        },
        db
      );

      expect(state.variants[0].currentStock).toBe(7);
      expect(state.locationStocks.length).toBe(1);
      expect(state.locationStocks[0].stock).toBe(7);

      // Cross-tenant location rejected
      await expect(
        processStockDeductionFromSale(
          {
            tenantId: TENANT_A,
            salesInvoiceId: "inv-xtenant",
            locationId: LOC_TENANT_B,
            items: [{ variantId: VARIANT_1, quantity: 1 }],
          },
          db
        )
      ).rejects.toThrow(CrossTenantReferenceError);
    });
  });

  // =========================================================================
  // TASK 5: Atomic Stock Reservations
  // =========================================================================
  describe("Task 5: Atomic stock reservations & expiration/lifecycle", () => {
    it("prevents two competing 4-unit reservations on 5 physical units and updates reservedStock", async () => {
      const { state, db } = createStatefulTransactionalDb({ variantStock: 5 });

      const r1 = await reserveStock(
        {
          tenantId: TENANT_A,
          variantId: VARIANT_1,
          quantity: 4,
          referenceType: "ORDER",
          referenceId: "ORD-1",
        },
        db
      );

      expect(r1.availability.reservedStock).toBe(4);
      expect(r1.availability.availableStock).toBe(1);
      expect(state.variants[0].reservedStock).toBe(4);

      await expect(
        reserveStock(
          {
            tenantId: TENANT_A,
            variantId: VARIANT_1,
            quantity: 4,
            referenceType: "ORDER",
            referenceId: "ORD-2",
          },
          db
        )
      ).rejects.toThrow(InsufficientAvailableStockError);

      // Releasing restores capacity cleanly and cannot double-release
      const rel1 = await releaseStockReservation(TENANT_A, r1.reservation.id, db);
      expect(rel1.idempotent).toBe(false);
      expect(state.variants[0].reservedStock).toBe(0);

      const rel2 = await releaseStockReservation(TENANT_A, r1.reservation.id, db);
      expect(rel2.idempotent).toBe(true);
      expect(state.variants[0].reservedStock).toBe(0);
    });

    it("handles expiration, consume lifecycle, and cross-state blocks atomically", async () => {
      const { state, db } = createStatefulTransactionalDb({
        variantStock: 5,
        reservations: [
          {
            id: "res-exp-1",
            tenantId: TENANT_A,
            variantId: VARIANT_1,
            quantity: 4,
            status: "CONFIRMED",
            referenceType: "ORDER",
            referenceId: "ORD-OLD",
            expiresAt: new Date(Date.now() - 10_000),
          },
        ],
      });

      // Expired reservation must not block availability
      const avail = await getVariantStockAvailability(TENANT_A, VARIANT_1, null, db);
      expect(avail.reservedStock).toBe(0);
      expect(avail.availableStock).toBe(5);

      // New 4-unit reservation auto-expires old one and succeeds
      const fresh = await reserveStock(
        {
          tenantId: TENANT_A,
          variantId: VARIANT_1,
          quantity: 4,
          referenceType: "ORDER",
          referenceId: "ORD-NEW",
        },
        db
      );
      expect(state.stockReservations.find((r: any) => r.id === "res-exp-1").status).toBe("RELEASED");
      expect(state.variants[0].reservedStock).toBe(4);

      // Consume transitions once and prevents subsequent release
      const consumed = await consumeStockReservation(TENANT_A, fresh.reservation.id, db);
      expect(consumed.reservation.status).toBe("CONSUMED");
      expect(state.variants[0].reservedStock).toBe(0);

      await expect(releaseStockReservation(TENANT_A, fresh.reservation.id, db)).rejects.toThrow(
        InvalidReservationStateError
      );
    });
  });

  // =========================================================================
  // TASK 6: Pre-Tax Additional Discount & Accounting Reconciliation
  // =========================================================================
  describe("Task 6: Pre-tax additionalDiscount math and GL balance", () => {
    it("allocates additionalDiscount proportionally across multi-rate intra/inter-state items preserving grandTotal invariant", () => {
      // Multi-rate Intra-state (5% + 18%)
      const i1 = calculateInvoiceItem({ quantity: 1, unitPrice: 1000, gstRate: 5, isInterState: false });
      const i2 = calculateInvoiceItem({ quantity: 1, unitPrice: 1000, gstRate: 18, isInterState: false });
      const summary = calculateInvoiceSummary({ items: [i1, i2], additionalDiscount: 200 });

      expect(summary.subtotal).toBe("2000.00");
      expect(summary.totalDiscount).toBe("200.00");
      expect(summary.taxableAmount).toBe("1800.00");
      // 900 * 5% = 45, 900 * 18% = 162 -> totalTax = 207
      expect(summary.totalTax).toBe("207.00");
      expect(summary.grandTotal).toBe("2007.00");

      const checkInvariant = new Decimal(summary.subtotal)
        .minus(summary.totalDiscount)
        .plus(summary.totalTax)
        .plus(summary.roundOff);
      expect(checkInvariant.toFixed(2)).toBe(summary.grandTotal);

      // Inter-state rounding edge case
      const igst1 = calculateInvoiceItem({ quantity: 3, unitPrice: 333.33, gstRate: 12, isInterState: true });
      const igst2 = calculateInvoiceItem({ quantity: 1, unitPrice: 500, gstRate: 18, isInterState: true });
      const s2 = calculateInvoiceSummary({ items: [igst1, igst2], additionalDiscount: 150 });
      const inv2 = new Decimal(s2.subtotal).minus(s2.totalDiscount).plus(s2.totalTax).plus(s2.roundOff);
      expect(inv2.toFixed(2)).toBe(s2.grandTotal);

      // Exceeding base amount rejected
      expect(() => calculateInvoiceSummary({ items: [i1], additionalDiscount: 1500 })).toThrow(
        /cannot exceed/i
      );
      expect(() => calculateInvoiceSummary({ items: [i1], additionalDiscount: -10 })).toThrow(
        /cannot be negative/i
      );
    });

    it("posts balanced GL entries on discounted sales & purchase invoices", async () => {
      const { state, db } = createStatefulTransactionalDb({ variantStock: 20 });

      const sale = await createSalesInvoice(
        {
          tenantId: TENANT_A,
          userId: "u1",
          customerId: CUST_1,
          customerName: "Regal Traders",
          items: [{ variantId: VARIANT_1, quantity: 2, unitPrice: 1000 }], // 2000 taxable
          additionalDiscount: 200, // 1800 taxable + 324 GST = 2124
          paymentMode: "CREDIT",
          paidAmount: 0,
        },
        db
      );

      expect(sale.invoice.taxableAmount).toBe(1800);
      expect(sale.invoice.grandTotal).toBe(2124);
      expect(state.customers[0].outstandingBalance).toBe(2124);

      const saleJe = state.journalEntries.find((j: any) => j.referenceId === sale.invoice.id);
      const dr = saleJe.lines.reduce((s: number, l: any) => s + l.debit, 0);
      const cr = saleJe.lines.reduce((s: number, l: any) => s + l.credit, 0);
      expect(dr).toBe(2124);
      expect(cr).toBe(2124);

      const purchase = await createPurchaseInvoice(
        {
          tenantId: TENANT_A,
          userId: "u1",
          supplierId: SUP_1,
          invoiceNumber: "DISC-BILL-1",
          invoiceDate: new Date(),
          items: [{ variantId: VARIANT_1, quantity: 2, unitCost: 1000, gstRate: 18 }],
          additionalDiscount: 200,
          paidAmount: 0,
        },
        db
      );
      expect(purchase.taxableAmount).toBe(1800);
      expect(purchase.grandTotal).toBe(2124);
      const purJe = state.journalEntries.find((j: any) => j.referenceId === purchase.id);
      const pDr = purJe.lines.reduce((s: number, l: any) => s + l.debit, 0);
      const pCr = purJe.lines.reduce((s: number, l: any) => s + l.credit, 0);
      expect(pDr).toBe(2124);
      expect(pCr).toBe(2124);
    });
  });

  // =========================================================================
  // TASK 7: Return and Cancellation Integrity
  // =========================================================================
  describe("Task 7: Return & cancellation integrity safeguards", () => {
    it("blocks returns/payments against DRAFT or CANCELLED invoices and cumulative over-returns", async () => {
      const { state, db } = createStatefulTransactionalDb({ variantStock: 20 });

      const draft = await createSalesInvoice(
        {
          tenantId: TENANT_A,
          userId: "u1",
          customerId: CUST_1,
          customerName: "Regal Traders",
          items: [{ variantId: VARIANT_1, quantity: 5, unitPrice: 1000 }],
          status: "DRAFT",
        },
        db
      );

      await expect(
        createCreditNoteForInvoice(
          {
            tenantId: TENANT_A,
            invoiceId: draft.invoice.id,
            reason: "Bad",
            items: [{ variantId: VARIANT_1, quantity: 1, unitPrice: 1000 }],
            userId: "u1",
          },
          db
        )
      ).rejects.toThrow(/DRAFT invoice/i);

      await expect(
        recordCustomerPayment(
          { tenantId: TENANT_A, invoiceId: draft.invoice.id, amount: 500, paymentMode: "CASH" },
          db
        )
      ).rejects.toThrow(/DRAFT invoice/i);

      const finalized = await createSalesInvoice(
        {
          tenantId: TENANT_A,
          userId: "u1",
          customerId: CUST_1,
          customerName: "Regal Traders",
          items: [{ variantId: VARIANT_1, quantity: 5, unitPrice: 1000 }],
          paymentMode: "CREDIT",
        },
        db
      );

      // Partial return of 3 units succeeds
      await createCreditNoteForInvoice(
        {
          tenantId: TENANT_A,
          invoiceId: finalized.invoice.id,
          reason: "Return 3",
          items: [{ variantId: VARIANT_1, quantity: 3, unitPrice: 1000 }],
          userId: "u1",
        },
        db
      );

      // Cumulative return of 3 + 3 = 6 > 5 must fail
      await expect(
        createCreditNoteForInvoice(
          {
            tenantId: TENANT_A,
            invoiceId: finalized.invoice.id,
            reason: "Excess 3",
            items: [{ variantId: VARIANT_1, quantity: 3, unitPrice: 1000 }],
            userId: "u1",
          },
          db
        )
      ).rejects.toThrow(/exceeds remaining returnable quantity/i);

      // Remaining 2 returned -> full invoice now returned; cancel must NOT double-restock
      await createCreditNoteForInvoice(
        {
          tenantId: TENANT_A,
          invoiceId: finalized.invoice.id,
          reason: "Remaining 2",
          items: [{ variantId: VARIANT_1, quantity: 2, unitPrice: 1000 }],
          userId: "u1",
        },
        db
      );
      expect(state.variants[0].currentStock).toBe(20); // 20 - 5 + 3 + 2

      await cancelSalesInvoice(
        {
          tenantId: TENANT_A,
          invoiceId: finalized.invoice.id,
          cancelReason: "Close out cancelled bill",
          userId: "u1",
        },
        db
      );
      // Stock remains 20 (zero double-restock!)
      expect(state.variants[0].currentStock).toBe(20);

      // Payment against cancelled invoice blocked
      await expect(
        recordCustomerPayment(
          { tenantId: TENANT_A, invoiceId: finalized.invoice.id, amount: 100, paymentMode: "CASH" },
          db
        )
      ).rejects.toThrow(/CANCELLED invoice/i);
    });

    it("reverses GL journal entries cleanly on full cancellation and blocks unsafe cancellation with allocations", async () => {
      const { state, db } = createStatefulTransactionalDb({ variantStock: 20 });

      // 1. Unpaid sales invoice -> cancel reverses GL, restores stock, zeroes balance
      const sale = await createSalesInvoice(
        {
          tenantId: TENANT_A,
          userId: "u1",
          customerId: CUST_1,
          customerName: "Regal Traders",
          items: [{ variantId: VARIANT_1, quantity: 4, unitPrice: 1000 }],
          paymentMode: "CREDIT",
        },
        db
      );
      expect(state.customers[0].outstandingBalance).toBe(4720);

      const cancelledSale = await cancelSalesInvoice(
        { tenantId: TENANT_A, invoiceId: sale.invoice.id, cancelReason: "Order aborted", userId: "u1" },
        db
      );
      expect(cancelledSale.status).toBe("CANCELLED");
      expect(cancelledSale.balanceAmount).toBe(0);
      expect(state.customers[0].outstandingBalance).toBe(0);
      expect(state.variants[0].currentStock).toBe(20);

      const revJe = state.journalEntries.find((j: any) => j.referenceType === "REVERSAL");
      expect(revJe).toBeDefined();
      const totalDr = revJe.lines.reduce((s: number, l: any) => s + l.debit, 0);
      const totalCr = revJe.lines.reduce((s: number, l: any) => s + l.credit, 0);
      expect(totalDr).toBe(4720);
      expect(totalCr).toBe(4720);

      // 2. Invoice with allocated payment receipt -> cancellation blocked safely
      const sale2 = await createSalesInvoice(
        {
          tenantId: TENANT_A,
          userId: "u1",
          customerId: CUST_1,
          customerName: "Regal Traders",
          items: [{ variantId: VARIANT_1, quantity: 2, unitPrice: 1000 }],
          paymentMode: "CREDIT",
        },
        db
      );
      await recordCustomerPayment(
        { tenantId: TENANT_A, invoiceId: sale2.invoice.id, amount: 1000, paymentMode: "CASH" },
        db
      );

      await expect(
        cancelSalesInvoice(
          { tenantId: TENANT_A, invoiceId: sale2.invoice.id, cancelReason: "Should fail", userId: "u1" },
          db
        )
      ).rejects.toThrow(/payments have already been allocated/i);

      // 3. Purchase invoice cancel reverses GL + stock + supplier balance
      const pinv = await createPurchaseInvoice(
        {
          tenantId: TENANT_A,
          userId: "u1",
          supplierId: SUP_1,
          invoiceNumber: "PB-REV-1",
          invoiceDate: new Date(),
          items: [{ variantId: VARIANT_1, quantity: 5, unitCost: 1000, gstRate: 18 }],
        },
        db
      );
      const cancelledPin = await cancelPurchaseInvoice(
        { tenantId: TENANT_A, userId: "u1", purchaseInvoiceId: pinv.id, cancelReason: "Wrong bill" },
        db
      );
      expect(cancelledPin.status).toBe("CANCELLED");
      expect(cancelledPin.balanceAmount).toBe(0);
      expect(state.suppliers[0].balance).toBe(0);
      expect(state.variants[0].currentStock).toBe(18); // 20 - 2 (from sale2)
      expect(state.journalEntries.filter((j: any) => j.referenceType === "REVERSAL").length).toBe(2);
    });
  });
});
