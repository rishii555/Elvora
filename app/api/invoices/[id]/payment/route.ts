import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantContext, TenantAuthorizationError } from "@/lib/tenant/context";
import { requirePermission, PermissionDeniedError } from "@/lib/auth/permissions";
import { recordCustomerPayment } from "@/lib/invoices/service";
import { CrossTenantAccessDeniedError, CrossTenantReferenceError } from "@/lib/tenant/isolation";
import { DatabaseTransactionUnavailableError } from "@/lib/db/prisma";
import { getIdempotencyHttpError } from "@/lib/db/idempotency";

const CustomerPaymentSchema = z.object({
  amount: z.coerce.number().positive("Payment amount must be greater than zero"),
  paymentMode: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]).default("CASH"),
  paymentDate: z.string().optional(),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireTenantContext(req);
    requirePermission(context.role, "RECORD_PAYMENT");

    const { id } = await params;
    const body = await req.json();
    const validated = CustomerPaymentSchema.parse(body);

    const result = await recordCustomerPayment({
      tenantId: context.tenantId,
      invoiceId: id,
      amount: validated.amount,
      paymentMode: validated.paymentMode,
      paymentDate: validated.paymentDate ? new Date(validated.paymentDate) : undefined,
      referenceNumber: validated.referenceNumber,
      notes: validated.notes,
      idempotencyKey: validated.idempotencyKey || req.headers.get("idempotency-key") || undefined,
    });

    return NextResponse.json({
      success: true,
      message: result.isDuplicate
        ? `Payment #${result.payment.paymentNumber} already recorded (idempotent)`
        : `Payment #${result.payment.paymentNumber} of ₹${result.appliedAmount} recorded successfully`,
      ...result,
    });
  } catch (error: unknown) {
    const idempErr = getIdempotencyHttpError(error);
    if (idempErr) {
      return NextResponse.json(idempErr.body, { status: idempErr.status });
    }
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 401 });
    }
    if (error instanceof PermissionDeniedError || error instanceof CrossTenantReferenceError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 403 });
    }
    if (error instanceof CrossTenantAccessDeniedError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 404 });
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
