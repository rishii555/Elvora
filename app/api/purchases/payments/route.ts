import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantContext, TenantAuthorizationError } from "@/lib/tenant/context";
import { requirePermission } from "@/lib/auth/permissions";
import { recordSupplierPayment } from "@/lib/purchases/service";
import { DatabaseTransactionUnavailableError } from "@/lib/db/prisma";
import { getIdempotencyHttpError } from "@/lib/db/idempotency";

const SupplierPaymentSchema = z.object({
  supplierId: z.string().min(1, "Supplier ID is required"),
  purchaseInvoiceId: z.string().optional(),
  amount: z.coerce.number().positive("Payment amount must be greater than zero"),
  paymentDate: z.string().optional(),
  paymentMode: z.enum(["CASH", "BANK_TRANSFER", "UPI", "CHEQUE"]).default("BANK_TRANSFER"),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const context = await requireTenantContext(req);
    requirePermission(context.role, "RECORD_PAYMENT");

    const body = await req.json();
    const validated = SupplierPaymentSchema.parse(body);

    const payment = await recordSupplierPayment({
      tenantId: context.tenantId,
      userId: context.userId,
      supplierId: validated.supplierId,
      purchaseInvoiceId: validated.purchaseInvoiceId,
      amount: validated.amount,
      paymentDate: validated.paymentDate ? new Date(validated.paymentDate) : undefined,
      paymentMode: validated.paymentMode,
      referenceNumber: validated.referenceNumber,
      notes: validated.notes,
      idempotencyKey: validated.idempotencyKey || req.headers.get("idempotency-key") || undefined,
    });

    return NextResponse.json({
      success: true,
      message: `Supplier payment #${payment.paymentNumber} recorded successfully`,
      payment,
    });
  } catch (error: unknown) {
    const idempErr = getIdempotencyHttpError(error);
    if (idempErr) {
      return NextResponse.json(idempErr.body, { status: idempErr.status });
    }
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 401 });
    }
    if (error instanceof DatabaseTransactionUnavailableError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 503 });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors[0].message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Failed to record payment";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
