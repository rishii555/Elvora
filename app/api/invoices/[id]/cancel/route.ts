import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantContext, TenantAuthorizationError } from "@/lib/tenant/context";
import { requirePermission, PermissionDeniedError } from "@/lib/auth/permissions";
import { CrossTenantAccessDeniedError, CrossTenantReferenceError } from "@/lib/tenant/isolation";
import { cancelSalesInvoice } from "@/lib/invoices/service";
import { DatabaseTransactionUnavailableError } from "@/lib/db/prisma";

const CancelSchema = z.object({
  reason: z.string().min(3, "Cancellation reason must be at least 3 characters"),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireTenantContext(req);
    requirePermission(context.role, "DELETE_INVOICE");

    const { id } = await params;
    const body = await req.json();
    const validated = CancelSchema.parse(body);

    const cancelledInvoice = await cancelSalesInvoice({
      tenantId: context.tenantId,
      invoiceId: id,
      cancelReason: validated.reason,
      userId: context.userId,
    });

    return NextResponse.json({
      success: true,
      message: `Invoice #${cancelledInvoice.invoiceNumber} has been successfully cancelled and stock restored.`,
      invoice: cancelledInvoice,
    });
  } catch (error: unknown) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 401 });
    }
    if (
      error instanceof PermissionDeniedError ||
      error instanceof CrossTenantReferenceError ||
      error instanceof CrossTenantAccessDeniedError
    ) {
      return NextResponse.json({ success: false, error: error.message }, { status: 403 });
    }
    if (error instanceof DatabaseTransactionUnavailableError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 503 });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors[0].message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Failed to cancel invoice";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
