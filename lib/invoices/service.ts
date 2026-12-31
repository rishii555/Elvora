import prisma, { runTransactionWithRetry } from "@/lib/db/prisma";
import { executeIdempotentTransaction } from "@/lib/db/idempotency";
import { checkPlanLimit } from "@/lib/billing/service";
import {
  Decimal,
  allocateAdditionalDiscountToItems,
  calculateInvoiceItem,
  calculateInvoiceSummary,
  getIndianFinancialYear,
  getStateNameByCode,
  convertNumberToWordsINR,
  InvoiceItemCalculationResult,
} from "@/lib/finance/decimal";
import { processStockDeductionFromSale, processStockReturn } from "@/lib/inventory/service";
import {
  CrossTenantReferenceError,
  CrossTenantAccessDeniedError,
  validateEntityOwnership,
} from "@/lib/tenant/isolation";
import {
  postSalesInvoiceAccounting,
  postCustomerReceiptAccounting,
  postSalesReturnAccounting,
  reverseJournalEntry,
} from "@/lib/accounting/service";
import { clearTenantDashboardMetricsCache } from "@/lib/dashboard/metrics";
import { publishAutomationEvent } from "@/lib/automation/events";

export interface CreateInvoiceItemInput {
  variantId: string;
  quantity: number;
  unitPrice: number;
  discountPercent?: number;
  discountAmount?: number;
  isTaxInclusive?: boolean;
}

export interface CreateSalesInvoiceParams {
  tenantId: string;
  userId: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  customerGstin?: string;
  customerStateCode?: string; // e.g. "09"
  billingAddress?: string;
  shippingAddress?: string;
  placeOfSupply?: string;
  invoiceDate?: Date;
  dueDate?: Date;
  items: CreateInvoiceItemInput[];
  additionalDiscount?: number;
  paidAmount?: number;
  paymentMode?: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "CREDIT" | "SPLIT";
  notes?: string;
  status?: "DRAFT" | "FINALIZED";
  idempotencyKey?: string;
}

export interface CancelInvoiceParams {
  tenantId: string;
  invoiceId: string;
  cancelReason: string;
  userId: string;
}

export interface CreditNoteItemInput {
  variantId: string;
  quantity: number;
  unitPrice: number;
}

export interface CreateCreditNoteParams {
  tenantId: string;
  invoiceId: string;
  reason: string;
  items: CreditNoteItemInput[];
  userId: string;
  idempotencyKey?: string;
}

/**
 * Atomically generates the next sequential invoice number per tenant, financial year, and series type.
 */
export async function getNextSequentialNumber(
  tenantId: string,
  seriesType: string = "TAX_INVOICE",
  fiscalYear: string = getIndianFinancialYear(),
  defaultPrefix: string = "INV-",
  client: any = prisma
): Promise<string> {
  const shortFy = fiscalYear.replace("-", ""); // e.g. "2026-27" -> "202627" or "2627"
  const fyPrefix = `${shortFy.slice(2, 4)}${shortFy.slice(4)}`; // e.g. "2627"

  let seq: any = null;
  let curNum = 1;

  if (typeof client.invoiceSequence?.upsert === "function") {
    seq = await client.invoiceSequence.upsert({
      where: {
        tenantId_fiscalYear_seriesType: {
          tenantId,
          fiscalYear,
          seriesType,
        },
      },
      create: {
        tenantId,
        fiscalYear,
        seriesType,
        prefix: defaultPrefix,
        nextNumber: 2,
      },
      update: {
        nextNumber: { increment: 1 },
      },
    });
    curNum = seq.nextNumber - 1;
  } else {
    // Fallback for test mocks that only mock findUnique/create/update
    seq = await client.invoiceSequence.findUnique({
      where: {
        tenantId_fiscalYear_seriesType: {
          tenantId,
          fiscalYear,
          seriesType,
        },
      },
    });

    if (seq) {
      curNum = seq.nextNumber;
      await client.invoiceSequence.update({
        where: { id: seq.id },
        data: { nextNumber: curNum + 1 },
      });
    } else {
      await client.invoiceSequence.create({
        data: {
          tenantId,
          fiscalYear,
          seriesType,
          prefix: defaultPrefix,
          nextNumber: 2,
        },
      });
      curNum = 1;
    }
  }

  const prefix = seq?.prefix || defaultPrefix;
  return `${prefix}${fyPrefix}-${String(curNum).padStart(4, "0")}`;
}

/**
 * Creates, prices, validates, and stores a sales invoice.
 * Supports tax-inclusive & exclusive line items, automatic POS detection,
 * atomic stock deduction on finalization, and idempotency protection against duplicate requests.
 */
export async function createSalesInvoice(
  params: CreateSalesInvoiceParams,
  client: any = prisma
) {
  const {
    tenantId,
    userId,
    customerId,
    customerName,
    customerPhone,
    customerGstin,
    customerStateCode,
    billingAddress,
    shippingAddress,
    placeOfSupply,
    invoiceDate,
    dueDate,
    items,
    additionalDiscount = 0,
    paidAmount = 0,
    paymentMode = "CASH",
    notes,
    status = "FINALIZED",
    idempotencyKey,
  } = params;

  if (!items || items.length === 0) {
    throw new Error("Cannot create invoice without line items");
  }

  // 1. Server-side Commercial Plan Quota & Subscription Status Enforcement
  if (client.subscriptionPlan && client.subscription) {
    await checkPlanLimit(tenantId, "INVOICE_CREATION", client);
  }

  // 2. Fetch tenant profile to inspect GST status and state code
  const tenant = await client.tenant.findUnique({
    where: { id: tenantId },
  });
  if (!tenant) {
    throw new CrossTenantAccessDeniedError(`Tenant '${tenantId}' does not exist`);
  }

  const isTenantGstRegistered = Boolean(tenant.gstin && tenant.gstin.trim().length === 15);
  const tenantState = (tenant.stateCode || "09").padStart(2, "0");

  // Determine Customer State Code & Place of Supply
  let effectiveCustomerState = customerStateCode
    ? customerStateCode.padStart(2, "0")
    : tenantState;

  if (customerGstin && customerGstin.trim().length >= 2) {
    effectiveCustomerState = customerGstin.trim().slice(0, 2);
  }

  const isInterState = isTenantGstRegistered && effectiveCustomerState !== tenantState;

  // Determine Document Type & Series
  // If unregistered: Bill of Supply / Retail Bill (Prefix: BOS- or RET-)
  // If registered: B2B Tax Invoice (if customer has GSTIN) or B2C Retail Bill (if B2C)
  const isB2B = Boolean(customerGstin && customerGstin.trim().length === 15);
  const seriesType = isTenantGstRegistered
    ? isB2B
      ? "TAX_INVOICE"
      : "RETAIL_BILL"
    : "BILL_OF_SUPPLY";

  const defaultPrefix = isTenantGstRegistered ? (isB2B ? "INV-" : "RET-") : "BOS-";

  // Execute idempotency claim, invoice creation & stock deduction atomically in the same transaction
  const idempotentOutcome = await executeIdempotentTransaction<any>({
    client,
    tenantId,
    idempotencyKey,
    action: "CREATE_SALES_INVOICE",
    payload: {
      customerId: customerId || null,
      customerName: customerName.trim(),
      customerGstin: customerGstin ? customerGstin.trim().toUpperCase() : null,
      customerStateCode: effectiveCustomerState,
      invoiceDate: params.invoiceDate ? new Date(params.invoiceDate) : null,
      dueDate: dueDate || null,
      items,
      additionalDiscount,
      paidAmount,
      paymentMode,
      status,
    },
    retryOptions: { maxRetries: 8, baseDelayMs: 250, maxDelayMs: 3000 },
    legacyMockReplayCheck: idempotencyKey
      ? async (tx: any) =>
          await tx.salesInvoice.findFirst({
            where: { tenantId, idempotencyKey: idempotencyKey.trim() },
            include: { items: true, customer: true },
          })
      : undefined,
    execute: async (tx: any) => {
    // Verify customer ownership inside transaction before sequence generation or invoice creation
    if (customerId) {
      await validateEntityOwnership(tx, tenantId, "customer", customerId);
    }

    // Fetch and snapshot line items
    const processedItems: any[] = [];
    const calculatedItemsForSummary: InvoiceItemCalculationResult[] = [];
    const stockDeductionItems: Array<{ variantId: string; quantity: number; uom?: string }> = [];

    for (const itemInput of items) {
      const variant = await tx.productVariant.findFirst({
        where: { id: itemInput.variantId, tenantId },
        include: { product: true },
      });

      if (!variant) {
        throw new CrossTenantReferenceError(
          `Product variant '${itemInput.variantId}' not found for tenant`
        );
      }

      // If tenant is unregistered, statutory GST rate applied is 0%
      const effectiveGstRate = isTenantGstRegistered ? variant.gstRate : 0;

      const calcResult = calculateInvoiceItem({
        quantity: itemInput.quantity,
        unitPrice: itemInput.unitPrice,
        discountPercent: itemInput.discountPercent,
        discountAmount: itemInput.discountAmount,
        gstRate: effectiveGstRate,
        isInterState,
        isTaxInclusive: itemInput.isTaxInclusive,
      });

      calculatedItemsForSummary.push(calcResult);

      processedItems.push({
        tenantId,
        variantId: variant.id,
        sku: variant.sku,
        productName: variant.product.name,
        variantName: variant.name,
        hsnCode: variant.product.hsnCode || (effectiveGstRate > 0 ? "6910" : undefined),
        uom: variant.product.uom,
        quantity: itemInput.quantity,
        unitPrice: Number(calcResult.unitPrice),
        isTaxInclusive: Boolean(itemInput.isTaxInclusive),
        discountPercent: Number(calcResult.discountPercent),
        discountAmount: Number(calcResult.discountAmount),
        taxableAmount: Number(calcResult.taxableAmount),
        gstRate: Number(calcResult.gstRate),
        cgstAmount: Number(calcResult.cgstAmount),
        sgstAmount: Number(calcResult.sgstAmount),
        igstAmount: Number(calcResult.igstAmount),
        totalAmount: Number(calcResult.totalAmount),
      });

      stockDeductionItems.push({
        variantId: variant.id,
        quantity: itemInput.quantity,
        uom: variant.product.uom,
      });
    }

    // Reconcile line items if pre-tax additionalDiscount is applied
    if (additionalDiscount > 0) {
      const { items: reconciledItems } = allocateAdditionalDiscountToItems(
        calculatedItemsForSummary,
        additionalDiscount
      );
      reconciledItems.forEach((adj, idx) => {
        processedItems[idx].taxableAmount = Number(adj.taxableAmount);
        processedItems[idx].cgstAmount = Number(adj.cgstAmount);
        processedItems[idx].sgstAmount = Number(adj.sgstAmount);
        processedItems[idx].igstAmount = Number(adj.igstAmount);
        processedItems[idx].totalAmount = Number(adj.totalAmount);
      });
    }

    // Summarize totals with rounding
    const summary = calculateInvoiceSummary({
      items: calculatedItemsForSummary,
      additionalDiscount,
    });

    const grandTotal = Number(summary.grandTotal);
    const safePaidAmount = Math.min(grandTotal, Math.max(0, paidAmount));
    const balanceAmount = Math.max(0, grandTotal - safePaidAmount);

    const posLabel = placeOfSupply || `${effectiveCustomerState}-${getStateNameByCode(effectiveCustomerState)}`;

    // Generate sequential number atomically inside the active transaction after pre-validations
    const effectiveInvoiceDate = invoiceDate ? new Date(invoiceDate) : new Date();
    const invoiceNumber = await getNextSequentialNumber(
      tenantId,
      seriesType,
      getIndianFinancialYear(effectiveInvoiceDate),
      defaultPrefix,
      tx
    );

    // Create SalesInvoice
    const invoice = await tx.salesInvoice.create({
      data: {
        tenantId,
        customerId: customerId || null,
        customerName: customerName.trim(),
        customerPhone: customerPhone ? customerPhone.trim() : null,
        customerGstin: customerGstin ? customerGstin.trim().toUpperCase() : null,
        customerState: effectiveCustomerState,
        billingAddress: billingAddress || null,
        shippingAddress: shippingAddress || billingAddress || null,
        placeOfSupply: posLabel,
        invoiceNumber,
        invoiceDate: effectiveInvoiceDate,
        dueDate: dueDate || null,
        invoiceType: isB2B ? "B2B_TAX_INVOICE" : "B2C_RETAIL_BILL",
        isInterState,
        subtotal: Number(summary.subtotal),
        discountAmount: Number(summary.totalDiscount),
        taxableAmount: Number(summary.taxableAmount),
        cgstAmount: Number(summary.cgstTotal),
        sgstAmount: Number(summary.sgstTotal),
        igstAmount: Number(summary.igstTotal),
        roundOff: Number(summary.roundOff),
        grandTotal,
        paidAmount: safePaidAmount,
        balanceAmount,
        paymentMode,
        status,
        idempotencyKey: idempotencyKey || null,
        notes: notes || null,
        createdByUserId: userId,
        items: {
          create: processedItems,
        },
      },
      include: {
        items: true,
        customer: true,
      },
    });

    // If customer has an account and balance remains, update outstandingBalance with strict tenant scoping
    if (customerId && balanceAmount > 0) {
      if (typeof tx.customer?.updateMany === "function") {
        const updatedCustomer = await tx.customer.updateMany({
          where: { id: customerId, tenantId },
          data: { outstandingBalance: { increment: balanceAmount } },
        });
        if (!updatedCustomer || updatedCustomer.count !== 1) {
          throw new CrossTenantReferenceError(
            `Cross-tenant violation: customer ID '${customerId}' does not belong to authorized tenant '${tenantId}'`
          );
        }
      } else {
        await validateEntityOwnership(tx, tenantId, "customer", customerId);
        await tx.customer.update({
          where: { id: customerId },
          data: { outstandingBalance: { increment: balanceAmount } },
        });
      }
    }

    // If invoice is finalized, atomically deduct stock
    if (status === "FINALIZED") {
      await processStockDeductionFromSale(
        {
          tenantId,
          salesInvoiceId: invoice.id,
          items: stockDeductionItems,
          idempotencyKey: idempotencyKey || invoice.id,
        },
        tx
      );

      // Post balanced double-entry accounting records
      if (tx.ledgerAccount) {
        await postSalesInvoiceAccounting(tenantId, invoice, tx);
      }
    }

    // Increment tenant monthly invoice usage
    if (tx.tenantUsage) {
      try {
        await tx.tenantUsage.upsert({
          where: { tenantId },
          create: { tenantId, monthlyInvoiceCount: 1, lastResetDate: new Date() },
          update: { monthlyInvoiceCount: { increment: 1 } },
        });
      } catch {
        // Non-blocking fallback
      }
    }

    clearTenantDashboardMetricsCache(tenantId);
    return invoice;
    },
  });

  const result = {
    isDuplicate: idempotentOutcome.isDuplicate,
    invoice: idempotentOutcome.result,
  };

  if (!result.isDuplicate && result.invoice) {
    publishAutomationEvent(
      {
        tenantId,
        eventType: "INVOICE_CREATED",
        entityType: "INVOICE",
        entityId: result.invoice.id,
        payload: {
          invoiceNumber: result.invoice.invoiceNumber,
          customerName: result.invoice.customerName,
          customerId: result.invoice.customerId,
          totalAmount: result.invoice.grandTotal ?? result.invoice.totalAmount,
          balanceAmount: result.invoice.balanceAmount,
          status: result.invoice.status,
          dueDate: result.invoice.dueDate,
        },
      },
      client
    ).catch(() => {});
  }

  return result;
}

/**
 * Cancels a sales invoice with mandatory audit reason.
 * If the invoice was finalized, restores deducted stock.
 */
export async function cancelSalesInvoice(
  params: CancelInvoiceParams,
  client: any = prisma
) {
  const { tenantId, invoiceId, cancelReason, userId } = params;

  if (!cancelReason || cancelReason.trim().length === 0) {
    throw new Error("A cancellation reason is strictly required.");
  }

  return await runTransactionWithRetry(client, async (tx: any) => {
    const invoice = await tx.salesInvoice.findFirst({
      where: { id: invoiceId, tenantId },
      include: { items: true },
    });

    if (!invoice) {
      throw new CrossTenantAccessDeniedError(`Invoice '${invoiceId}' not found for tenant`);
    }

    if (invoice.status === "CANCELLED") {
      throw new Error(`Invoice #${invoice.invoiceNumber} has already been cancelled.`);
    }

    // If finalized, return remaining unreturned items, check allocated receipts, and reverse GL
    if (invoice.status === "FINALIZED") {
      if (typeof tx.paymentAllocation?.findMany === "function") {
        const allocations = await tx.paymentAllocation.findMany({
          where: { tenantId, salesInvoiceId: invoice.id },
        });
        if (allocations.length > 0) {
          throw new Error(
            `Cannot cancel invoice #${invoice.invoiceNumber} because customer payments have already been allocated against it. Issue a Credit Note or refund the payment first.`
          );
        }
      }

      // Reconcile prior SalesReturns to avoid double-restocking
      const returnedByVariant = new Map<string, Decimal>();
      let priorReturnsCount = 0;
      if (typeof tx.salesReturn?.findMany === "function") {
        const priorReturns = await tx.salesReturn.findMany({
          where: { tenantId, originalInvoiceId: invoice.id },
          include: { items: true },
        });
        priorReturnsCount = priorReturns.length;
        for (const ret of priorReturns) {
          for (const retItem of ret.items || []) {
            const prev = returnedByVariant.get(retItem.variantId) || new Decimal(0);
            returnedByVariant.set(retItem.variantId, prev.plus(retItem.quantity || 0));
          }
        }
      }

      const soldByVariant = new Map<string, { qty: Decimal; unitCost: number }>();
      for (const it of invoice.items || []) {
        const prev = soldByVariant.get(it.variantId);
        const qty = (prev?.qty || new Decimal(0)).plus(it.quantity || 0);
        soldByVariant.set(it.variantId, { qty, unitCost: it.unitPrice });
      }

      const returnItems: Array<{ variantId: string; quantity: number; unitCost: number }> = [];
      for (const [variantId, info] of soldByVariant.entries()) {
        const returned = returnedByVariant.get(variantId) || new Decimal(0);
        const remaining = info.qty.minus(returned);
        if (remaining.gt(0)) {
          returnItems.push({
            variantId,
            quantity: remaining.toNumber(),
            unitCost: info.unitCost,
          });
        }
      }

      if (tx.ledgerAccount && typeof tx.journalEntry?.findFirst === "function") {
        const origJournal = await tx.journalEntry.findFirst({
          where: {
            tenantId,
            referenceType: "SALES_INVOICE",
            referenceId: invoice.id,
          },
        });

        if (origJournal) {
          if (priorReturnsCount > 0 && returnItems.length > 0) {
            throw new Error(
              `Cannot cancel invoice #${invoice.invoiceNumber} with existing partial Credit Notes when GL entries exist; issue a Credit Note for remaining items instead.`
            );
          }
          if (priorReturnsCount === 0) {
            await reverseJournalEntry(
              tenantId,
              origJournal.id,
              new Date(),
              `Cancelled invoice #${invoice.invoiceNumber}: ${cancelReason.trim()}`,
              tx
            );
          }
        }
      }

      if (returnItems.length > 0) {
        await processStockReturn(
          {
            tenantId,
            returnId: invoice.id,
            returnType: "SALES_RETURN",
            items: returnItems,
          },
          tx
        );
      }

      // Revert customer outstanding balance if unpaid balance existed with strict tenant scoping
      if (invoice.customerId && invoice.balanceAmount > 0) {
        if (typeof tx.customer?.updateMany === "function") {
          const updatedCustomer = await tx.customer.updateMany({
            where: { id: invoice.customerId, tenantId },
            data: { outstandingBalance: { decrement: invoice.balanceAmount } },
          });
          if (!updatedCustomer || updatedCustomer.count !== 1) {
            throw new CrossTenantReferenceError(
              `Cross-tenant violation: customer ID '${invoice.customerId}' does not belong to authorized tenant '${tenantId}'`
            );
          }
        } else {
          await validateEntityOwnership(tx, tenantId, "customer", invoice.customerId);
          await tx.customer.update({
            where: { id: invoice.customerId },
            data: { outstandingBalance: { decrement: invoice.balanceAmount } },
          });
        }
      }
    }

    // Update status to CANCELLED and zero remaining receivable balance
    const updated = await tx.salesInvoice.update({
      where: { id: invoice.id },
      data: {
        status: "CANCELLED",
        balanceAmount: 0,
        cancelReason: cancelReason.trim(),
        cancelledAt: new Date(),
        notes: invoice.notes
          ? `${invoice.notes}\n[Cancelled by user ${userId}: ${cancelReason.trim()}]`
          : `[Cancelled by user ${userId}: ${cancelReason.trim()}]`,
      },
      include: { items: true, customer: true },
    });

    clearTenantDashboardMetricsCache(tenantId);
    return updated;
  });
}

/**
 * Creates a Credit Note for an invoice return and updates inventory.
 */
export async function createCreditNoteForInvoice(
  params: CreateCreditNoteParams,
  client: any = prisma
) {
  const { tenantId, invoiceId, reason, items, userId, idempotencyKey } = params;

  const outcome = await executeIdempotentTransaction({
    client,
    tenantId,
    idempotencyKey,
    action: "CREATE_CREDIT_NOTE",
    payload: { invoiceId, reason, items },
    execute: async (tx: any) => {
    const invoice = await tx.salesInvoice.findFirst({
      where: { id: invoiceId, tenantId },
      include: { items: true },
    });

    if (!invoice) {
      throw new CrossTenantAccessDeniedError(`Invoice '${invoiceId}' not found`);
    }

    if (invoice.status !== "FINALIZED") {
      throw new Error(
        `Cannot issue credit note for ${invoice.status} invoice #${invoice.invoiceNumber}.`
      );
    }

    // Validate items & enforce cumulative return qty <= original invoiced qty inside tx
    const soldByVariant = new Map<string, Decimal>();
    for (const line of invoice.items || []) {
      const prev = soldByVariant.get(line.variantId) || new Decimal(0);
      soldByVariant.set(line.variantId, prev.plus(line.quantity || 0));
    }

    const alreadyReturnedByVariant = new Map<string, Decimal>();
    if (typeof tx.salesReturn?.findMany === "function") {
      const priorReturns = await tx.salesReturn.findMany({
        where: { tenantId, originalInvoiceId: invoice.id },
        include: { items: true },
      });
      for (const ret of priorReturns) {
        for (const retItem of ret.items || []) {
          const prev = alreadyReturnedByVariant.get(retItem.variantId) || new Decimal(0);
          alreadyReturnedByVariant.set(retItem.variantId, prev.plus(retItem.quantity || 0));
        }
      }
    }

    const requestedByVariant = new Map<string, Decimal>();
    for (const item of items) {
      if (item.quantity <= 0) {
        throw new Error("Return quantity must be greater than zero");
      }
      if (!soldByVariant.has(item.variantId)) {
        throw new Error(
          `Item '${item.variantId}' does not exist on original invoice #${invoice.invoiceNumber}`
        );
      }
      const nextReq = (requestedByVariant.get(item.variantId) || new Decimal(0)).plus(item.quantity);
      requestedByVariant.set(item.variantId, nextReq);
    }

    for (const [variantId, reqQty] of requestedByVariant.entries()) {
      const soldQty = soldByVariant.get(variantId) || new Decimal(0);
      const returnedQty = alreadyReturnedByVariant.get(variantId) || new Decimal(0);
      const remainingReturnable = soldQty.minus(returnedQty);
      if (reqQty.gt(remainingReturnable)) {
        throw new Error(
          `Return quantity (${reqQty.toNumber()}) exceeds remaining returnable quantity (${Math.max(
            0,
            remainingReturnable.toNumber()
          )}) for variant '${variantId}'.`
        );
      }
    }

    const fiscalYear = getIndianFinancialYear();
    const creditNoteNumber = await getNextSequentialNumber(
      tenantId,
      "CREDIT_NOTE",
      fiscalYear,
      "CRN-",
      tx
    );

    let subtotalDec = new Decimal(0);
    let taxTotalDec = new Decimal(0);
    let cgstDec = new Decimal(0);
    let sgstDec = new Decimal(0);
    let igstDec = new Decimal(0);
    const returnItems: any[] = [];
    const stockItems: any[] = [];

    for (const item of items) {
      const originalLine = invoice.items.find((l: any) => l.variantId === item.variantId);
      const unitPrice = item.unitPrice || originalLine?.unitPrice || 0;
      const gstRate = originalLine?.gstRate || 0;

      const calc = calculateInvoiceItem({
        quantity: item.quantity,
        unitPrice,
        gstRate,
        isInterState: invoice.isInterState,
      });

      subtotalDec = subtotalDec.plus(calc.taxableAmount);
      taxTotalDec = taxTotalDec.plus(calc.totalTaxAmount);
      cgstDec = cgstDec.plus(calc.cgstAmount);
      sgstDec = sgstDec.plus(calc.sgstAmount);
      igstDec = igstDec.plus(calc.igstAmount);

      returnItems.push({
        tenantId,
        variantId: item.variantId,
        quantity: item.quantity,
        unitPrice,
        taxAmount: Number(calc.totalTaxAmount),
        totalAmount: Number(calc.totalAmount),
      });

      stockItems.push({
        variantId: item.variantId,
        quantity: item.quantity,
        unitCost: unitPrice,
      });
    }

    const subtotal = subtotalDec.toDecimalPlaces(2).toNumber();
    const taxTotal = taxTotalDec.toDecimalPlaces(2).toNumber();
    const cgstAmt = invoice.isInterState ? 0 : cgstDec.toDecimalPlaces(2).toNumber();
    const sgstAmt = invoice.isInterState ? 0 : sgstDec.toDecimalPlaces(2).toNumber();
    const igstAmt = invoice.isInterState ? igstDec.toDecimalPlaces(2).toNumber() : 0;
    const grandTotal = subtotalDec.plus(taxTotalDec).round().toNumber();
    const returnRoundOff = new Decimal(grandTotal)
      .minus(new Decimal(subtotal).plus(cgstAmt).plus(sgstAmt).plus(igstAmt))
      .toDecimalPlaces(2)
      .toNumber();

    // Create SalesReturn record
    const salesReturn = await tx.salesReturn.create({
      data: {
        tenantId,
        returnNumber: creditNoteNumber,
        originalInvoiceId: invoice.id,
        customerId: invoice.customerId,
        reason,
        subtotal,
        taxTotal,
        grandTotal,
        items: {
          create: returnItems,
        },
      },
    });

    // Create CreditDebitNote record
    const creditNote = await tx.creditDebitNote.create({
      data: {
        tenantId,
        originalInvoiceId: invoice.id,
        noteType: "CREDIT_NOTE",
        noteNumber: creditNoteNumber,
        subtotal,
        taxAmount: taxTotal,
        grandTotal,
        reason,
        createdByUserId: userId,
      },
    });

    // Put items back into stock
    await processStockReturn(
      {
        tenantId,
        returnId: creditNote.id,
        returnType: "SALES_RETURN",
        items: stockItems,
      },
      tx
    );

    // Reconcile invoice balance and customer receivable balance
    if (invoice.balanceAmount > 0 && grandTotal > 0) {
      const nextBalance = Math.max(0, invoice.balanceAmount - grandTotal);
      if (typeof tx.salesInvoice?.updateMany === "function") {
        await tx.salesInvoice.updateMany({
          where: { id: invoice.id, tenantId },
          data: { balanceAmount: nextBalance },
        });
      } else {
        await tx.salesInvoice.update({
          where: { id: invoice.id },
          data: { balanceAmount: nextBalance },
        });
      }
    }

    if (invoice.customerId && grandTotal > 0) {
      if (typeof tx.customer?.updateMany === "function") {
        const updatedCustomer = await tx.customer.updateMany({
          where: { id: invoice.customerId, tenantId },
          data: { outstandingBalance: { decrement: grandTotal } },
        });
        if (!updatedCustomer || updatedCustomer.count !== 1) {
          throw new CrossTenantReferenceError(
            `Cross-tenant violation: customer ID '${invoice.customerId}' does not belong to authorized tenant '${tenantId}'`
          );
        }
      } else {
        await validateEntityOwnership(tx, tenantId, "customer", invoice.customerId);
        await tx.customer.update({
          where: { id: invoice.customerId },
          data: { outstandingBalance: { decrement: grandTotal } },
        });
      }
    }

    // Double-entry accounting for sales return (credit note)
    if (tx.ledgerAccount) {
      await postSalesReturnAccounting(
        tenantId,
        {
          id: creditNote.id,
          creditNoteNumber,
          taxableAmount: subtotal,
          cgstAmount: cgstAmt,
          sgstAmount: sgstAmt,
          igstAmount: igstAmt,
          roundOff: returnRoundOff,
          totalAmount: grandTotal,
          createdAt: creditNote.createdAt,
        },
        tx
      );
    }

    return { creditNote, salesReturn };
    },
  });

  return {
    ...outcome.result,
    isDuplicate: outcome.isDuplicate,
  };
}

/**
 * Searches and lists sales invoices with multi-criteria filters.
 */
export async function listSalesInvoices(
  tenantId: string,
  params: {
    search?: string;
    status?: "ALL" | "DRAFT" | "FINALIZED" | "CANCELLED";
    invoiceType?: "ALL" | "B2B_TAX_INVOICE" | "B2C_RETAIL_BILL";
    paymentStatus?: "ALL" | "PAID" | "PARTIAL" | "UNPAID";
    startDate?: Date;
    endDate?: Date;
    customerId?: string;
    page?: number;
    limit?: number;
  },
  client: any = prisma
) {
  const {
    search,
    status = "ALL",
    invoiceType = "ALL",
    paymentStatus = "ALL",
    startDate,
    endDate,
    customerId,
    page = 1,
    limit = 20,
  } = params;

  const where: any = { tenantId };

  if (status !== "ALL") where.status = status;
  if (invoiceType !== "ALL") where.invoiceType = invoiceType;
  if (customerId) where.customerId = customerId;

  if (startDate || endDate) {
    where.invoiceDate = {};
    if (startDate) where.invoiceDate.gte = startDate;
    if (endDate) where.invoiceDate.lte = endDate;
  }

  if (paymentStatus === "PAID") {
    where.balanceAmount = { lte: 0.01 };
  } else if (paymentStatus === "UNPAID") {
    where.paidAmount = { lte: 0.01 };
  } else if (paymentStatus === "PARTIAL") {
    where.paidAmount = { gt: 0.01 };
    where.balanceAmount = { gt: 0.01 };
  }

  if (search && search.trim()) {
    const s = search.trim();
    where.OR = [
      { invoiceNumber: { contains: s, mode: "insensitive" } },
      { customerName: { contains: s, mode: "insensitive" } },
      { customerPhone: { contains: s, mode: "insensitive" } },
      { customerGstin: { contains: s, mode: "insensitive" } },
    ];
  }

  const skip = (page - 1) * limit;

  const [totalCount, invoices] = await Promise.all([
    client.salesInvoice.count({ where }),
    client.salesInvoice.findMany({
      where,
      skip,
      take: limit,
      orderBy: { invoiceDate: "desc" },
      include: {
        items: true,
        customer: true,
      },
    }),
  ]);

  return {
    invoices,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.ceil(totalCount / limit) || 1,
    },
  };
}

/**
 * Retrieves a single complete invoice with tenant profile for print/PDF generation.
 */
export async function getInvoicePrintDetails(
  tenantId: string,
  invoiceId: string,
  client: any = prisma
) {
  const [invoice, tenant] = await Promise.all([
    client.salesInvoice.findFirst({
      where: { id: invoiceId, tenantId },
      include: {
        items: true,
        customer: true,
        creditDebitNotes: true,
      },
    }),
    client.tenant.findUnique({
      where: { id: tenantId },
    }),
  ]);

  if (!invoice) {
    throw new CrossTenantAccessDeniedError(`Invoice '${invoiceId}' not found for tenant`);
  }

  // Increment print count
  await client.salesInvoice.update({
    where: { id: invoice.id },
    data: { printCount: { increment: 1 } },
  });

  const printCopyType =
    invoice.printCount === 0
      ? "ORIGINAL FOR RECIPIENT"
      : invoice.printCount === 1
      ? "DUPLICATE FOR TRANSPORTER"
      : "TRIPLICATE / SUPPLIER COPY";

  const amountInWords = convertNumberToWordsINR(invoice.grandTotal);

  return {
    invoice,
    tenant,
    printCopyType,
    amountInWords,
  };
}

export interface RecordCustomerPaymentParams {
  tenantId: string;
  invoiceId: string;
  amount: number;
  paymentMode: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
  paymentDate?: Date;
  referenceNumber?: string;
  notes?: string;
  idempotencyKey?: string;
}

/**
 * Records a customer payment against an unpaid or partially paid sales invoice.
 * Updates invoice paid and balance amounts, decrements customer outstanding balance,
 * and posts Cash Dr / Accounts Receivable Cr journal entries to general ledger.
 */
export async function recordCustomerPayment(
  params: RecordCustomerPaymentParams,
  client: any = prisma
) {
  const {
    tenantId,
    invoiceId,
    amount,
    paymentMode,
    paymentDate,
    referenceNumber,
    notes,
    idempotencyKey,
  } = params;

  if (amount <= 0) {
    throw new Error("Payment amount must be greater than zero");
  }

  const runPayment = async (tx: any) => {
    const effectivePaymentDate = paymentDate ? new Date(paymentDate) : new Date();
    const invoice = await tx.salesInvoice.findFirst({
      where: { id: invoiceId, tenantId },
      include: { customer: true },
    });

    if (!invoice) {
      throw new CrossTenantAccessDeniedError(`Invoice '${invoiceId}' not found for tenant`);
    }

    if (invoice.status !== "FINALIZED") {
      throw new Error(
        `Cannot record payment against ${invoice.status} invoice #${invoice.invoiceNumber}.`
      );
    }

    if (invoice.balanceAmount <= 0.001) {
      throw new Error(`Invoice #${invoice.invoiceNumber} is already fully paid.`);
    }

    const appliedAmount = Math.min(amount, invoice.balanceAmount);
    const newPaidAmount = invoice.paidAmount + appliedAmount;
    const newBalanceAmount = invoice.grandTotal - newPaidAmount;

    const fiscalYear = getIndianFinancialYear(effectivePaymentDate);
    const paymentNumber = await getNextSequentialNumber(
      tenantId,
      "CUSTOMER_PAYMENT",
      fiscalYear,
      "RCT-",
      tx
    );

    const payment = await tx.payment.create({
      data: {
        tenantId,
        paymentNumber,
        paymentType: "CUSTOMER_RECEIPT",
        paymentDate: effectivePaymentDate,
        customerId: invoice.customerId || null,
        amount: appliedAmount,
        paymentMode,
        referenceNumber: referenceNumber || null,
        notes: notes || `Receipt against invoice #${invoice.invoiceNumber}`,
      },
    });

    await tx.paymentAllocation.create({
      data: {
        tenantId,
        paymentId: payment.id,
        salesInvoiceId: invoice.id,
        amount: appliedAmount,
      },
    });

    if (typeof tx.salesInvoice?.updateMany === "function") {
      const updatedInvoice = await tx.salesInvoice.updateMany({
        where: { id: invoice.id, tenantId },
        data: {
          paidAmount: newPaidAmount,
          balanceAmount: Math.max(0, newBalanceAmount),
        },
      });
      if (!updatedInvoice || updatedInvoice.count !== 1) {
        throw new CrossTenantAccessDeniedError(`Invoice '${invoice.id}' not found for tenant`);
      }
    } else {
      await tx.salesInvoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaidAmount,
          balanceAmount: Math.max(0, newBalanceAmount),
        },
      });
    }

    if (invoice.customerId) {
      if (typeof tx.customer?.updateMany === "function") {
        const updatedCustomer = await tx.customer.updateMany({
          where: { id: invoice.customerId, tenantId },
          data: { outstandingBalance: { decrement: appliedAmount } },
        });
        if (!updatedCustomer || updatedCustomer.count !== 1) {
          throw new CrossTenantReferenceError(
            `Cross-tenant violation: customer ID '${invoice.customerId}' does not belong to authorized tenant '${tenantId}'`
          );
        }
      } else {
        await validateEntityOwnership(tx, tenantId, "customer", invoice.customerId);
        await tx.customer.update({
          where: { id: invoice.customerId },
          data: { outstandingBalance: { decrement: appliedAmount } },
        });
      }
    }

    if (tx.ledgerAccount) {
      await postCustomerReceiptAccounting(
        tenantId,
        payment,
        invoice.customerName,
        tx
      );
    }

    return {
      payment,
      appliedAmount,
      remainingInvoiceBalance: Math.max(0, newBalanceAmount),
    };
  };

  const outcome = await executeIdempotentTransaction({
    client,
    tenantId,
    idempotencyKey,
    action: "RECORD_CUSTOMER_PAYMENT",
    payload: {
      invoiceId,
      amount,
      paymentMode,
      paymentDate: params.paymentDate ? new Date(params.paymentDate) : null,
      referenceNumber: referenceNumber || null,
      notes: notes || null,
    },
    execute: runPayment,
  });

  const result = {
    ...outcome.result,
    isDuplicate: outcome.isDuplicate,
  };

  if (!outcome.isDuplicate && result.payment) {
    publishAutomationEvent(
      {
        tenantId,
        eventType: "PAYMENT_RECEIVED",
        entityType: "PAYMENT",
        entityId: result.payment.id,
        payload: {
          paymentNumber: result.payment.paymentNumber,
          invoiceId,
          amount: result.appliedAmount,
          remainingBalance: result.remainingInvoiceBalance,
        },
      },
      client
    ).catch(() => {});
  }

  return result;
}
