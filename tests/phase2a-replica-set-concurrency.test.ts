import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import { createSalesInvoice, createCreditNoteForInvoice, recordCustomerPayment } from "@/lib/invoices/service";
import { createPurchaseReturn, createPurchaseInvoice } from "@/lib/purchases/service";
import { reserveStock, InsufficientAvailableStockError } from "@/lib/inventory/reservation-service";
import { reverseJournalEntry } from "@/lib/accounting/service";
import { InsufficientStockError } from "@/lib/inventory/service";
import { IdempotencyPayloadMismatchError } from "@/lib/db/idempotency";

/**
 * Opt-in Real MongoDB Replica-Set Concurrency Integration Suite.
 *
 * Strictly skipped unless BOTH:
 *   RUN_REPLICA_SET_TESTS=1
 *   TEST_REPLICA_SET_DATABASE_URL="mongodb://localhost:27017/elvora_test?replicaSet=rs0"
 *
 * This never touches the development/production DATABASE_URL unless explicitly directed
 * to a dedicated test replica-set URL via TEST_REPLICA_SET_DATABASE_URL.
 */
const SHOULD_RUN =
  process.env.RUN_REPLICA_SET_TESTS === "1" &&
  Boolean(process.env.TEST_REPLICA_SET_DATABASE_URL);

const describeReplica = SHOULD_RUN ? describe : describe.skip;

describeReplica("Phase 2A: Real MongoDB Replica-Set Concurrency Integration Suite", () => {
  let client: PrismaClient;
  let tenantId: string;
  let customerId: string;
  let supplierId: string;
  let variantId: string;

  beforeAll(async () => {
    client = new PrismaClient({
      datasources: {
        db: { url: process.env.TEST_REPLICA_SET_DATABASE_URL },
      },
    });
    await client.$connect();

    const tenant = await client.tenant.create({
      data: {
        legalName: "Replica Test Store Pvt Ltd",
        tradeName: "Replica Test Store",
        phone: "9999999999",
        stateCode: "09",
        allowNegativeStock: false,
      },
    });
    tenantId = tenant.id;

    const customer = await client.customer.create({
      data: { tenantId, name: "Concurrency Customer", phone: "9999999999", stateCode: "09" },
    });
    customerId = customer.id;

    const supplier = await client.supplier.create({
      data: { tenantId, name: "Concurrency Supplier", phone: "8888888888", stateCode: "06" },
    });
    supplierId = supplier.id;

    const product = await client.product.create({
      data: {
        tenantId,
        name: "Test Valve",
        code: `TV-${Date.now()}`,
        uom: "PCS",
      },
    });

    const variant = await client.productVariant.create({
      data: {
        tenantId,
        productId: product.id,
        name: "Standard",
        sku: `SKU-RS-${Date.now()}`,
        purchasePrice: 500,
        sellingPrice: 1000,
        gstRate: 18,
        currentStock: 5,
      },
    });
    variantId = variant.id;
  });

  afterAll(async () => {
    if (client && tenantId) {
      await client.tenant.delete({ where: { id: tenantId } }).catch(() => {});
      await client.$disconnect();
    }
  });

  it("prevents negative stock when two 4-unit sales race against 5 physical units and preserves sequence", async () => {
    const outcomes = await Promise.allSettled([
      createSalesInvoice(
        {
          tenantId,
          userId: "user-rs-1",
          customerId,
          customerName: "Concurrency Customer",
          items: [{ variantId, quantity: 4, unitPrice: 1000 }],
          paymentMode: "CREDIT",
        },
        client
      ),
      createSalesInvoice(
        {
          tenantId,
          userId: "user-rs-2",
          customerId,
          customerName: "Concurrency Customer",
          items: [{ variantId, quantity: 4, unitPrice: 1000 }],
          paymentMode: "CREDIT",
        },
        client
      ),
    ]);

    const fulfilled = outcomes.filter((o) => o.status === "fulfilled");
    const rejected = outcomes.filter((o) => o.status === "rejected");

    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(InsufficientStockError);

    const updated = await client.productVariant.findUnique({ where: { id: variantId } });
    expect(updated?.currentStock).toBe(1);
  });

  it("enforces atomic DB idempotency across 5 parallel duplicate invoice submissions", async () => {
    await client.productVariant.update({ where: { id: variantId }, data: { currentStock: 20 } });
    const sharedKey = `rs-idemp-sale-${Date.now()}`;

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        createSalesInvoice(
          {
            tenantId,
            userId: "user-rs",
            customerId,
            customerName: "Concurrency Customer",
            items: [{ variantId, quantity: 2, unitPrice: 1000 }],
            paymentMode: "CREDIT",
            idempotencyKey: sharedKey,
          },
          client
        )
      )
    );

    const uniqueIds = new Set(results.map((r) => r.invoice.id));
    expect(uniqueIds.size).toBe(1);
    expect(results.filter((r) => !r.isDuplicate).length).toBe(1);

    const updated = await client.productVariant.findUnique({ where: { id: variantId } });
    expect(updated?.currentStock).toBe(18);

    await expect(
      createSalesInvoice(
        {
          tenantId,
          userId: "user-rs",
          customerId,
          customerName: "Concurrency Customer",
          items: [{ variantId, quantity: 3, unitPrice: 1000 }],
          paymentMode: "CREDIT",
          idempotencyKey: sharedKey,
        },
        client
      )
    ).rejects.toThrow(IdempotencyPayloadMismatchError);
  });

  it("prevents concurrent 4-unit stock reservations on 5 physical units via WiredTiger CAS", async () => {
    await client.productVariant.update({
      where: { id: variantId },
      data: { currentStock: 5, reservedStock: 0 },
    });

    const outcomes = await Promise.allSettled([
      reserveStock(
        {
          tenantId,
          variantId,
          quantity: 4,
          referenceType: "SO_RS",
          referenceId: `SO-RS-1-${Date.now()}`,
        },
        client
      ),
      reserveStock(
        {
          tenantId,
          variantId,
          quantity: 4,
          referenceType: "SO_RS",
          referenceId: `SO-RS-2-${Date.now()}`,
        },
        client
      ),
    ]);

    expect(outcomes.filter((o) => o.status === "fulfilled").length).toBe(1);
    const rejected = outcomes.filter((o) => o.status === "rejected");
    expect(rejected.length).toBe(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(InsufficientAvailableStockError);
  });

  it("creates real CreditDebitNote & prevents concurrent double journal reversal and double payment", async () => {
    await client.productVariant.update({ where: { id: variantId }, data: { currentStock: 20 } });
    const sale = await createSalesInvoice(
      {
        tenantId,
        userId: "user-rs",
        customerId,
        customerName: "Concurrency Customer",
        items: [{ variantId, quantity: 3, unitPrice: 1000 }],
        paymentMode: "CREDIT",
      },
      client
    );

    const cn = await createCreditNoteForInvoice(
      {
        tenantId,
        invoiceId: sale.invoice.id,
        reason: "Real MongoDB CN check",
        items: [{ variantId, quantity: 1, unitPrice: 1000 }],
        userId: "user-rs",
      },
      client
    );
    expect(cn.creditNote.grandTotal).toBe(1180);

    const payKey = `rs-pay-${Date.now()}`;
    const [p1, p2] = await Promise.all([
      recordCustomerPayment(
        { tenantId, invoiceId: sale.invoice.id, amount: 500, paymentMode: "UPI", idempotencyKey: payKey },
        client
      ),
      recordCustomerPayment(
        { tenantId, invoiceId: sale.invoice.id, amount: 500, paymentMode: "UPI", idempotencyKey: payKey },
        client
      ),
    ]);
    expect(p1.payment.id).toBe(p2.payment.id);

    const origJe = await client.journalEntry.findFirst({
      where: { tenantId, referenceType: "SALES_INVOICE", referenceId: sale.invoice.id },
    });
    expect(origJe).not.toBeNull();

    const revOutcomes = await Promise.allSettled([
      reverseJournalEntry(tenantId, origJe!.id, new Date(), "Dup 1", client),
      reverseJournalEntry(tenantId, origJe!.id, new Date(), "Dup 2", client),
    ]);
    expect(revOutcomes.filter((o) => o.status === "fulfilled").length).toBe(1);

    const pinv = await createPurchaseInvoice(
      {
        tenantId,
        userId: "user-rs",
        supplierId,
        invoiceNumber: `PB-RS-${Date.now()}`,
        invoiceDate: new Date(),
        items: [{ variantId, quantity: 2, unitCost: 500 }],
      },
      client
    );
    const dn = await createPurchaseReturn(
      {
        tenantId,
        userId: "user-rs",
        purchaseInvoiceId: pinv.id,
        reason: "Real MongoDB DN check",
        items: [{ variantId, quantity: 1, unitCost: 500 }],
      },
      client
    );
    expect(dn.debitNote.grandTotal).toBe(590);
  });
});
