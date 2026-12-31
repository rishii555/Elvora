import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantContext, TenantAuthorizationError } from "@/lib/tenant/context";
import { requirePermission } from "@/lib/auth/permissions";
import { createPurchaseReturn } from "@/lib/purchases/service";
import { DatabaseTransactionUnavailableError } from "@/lib/db/prisma";
import { getIdempotencyHttpError } from "@/lib/db/idempotency";

const DebitNoteSchema = z.object({
  reason: z.string().min(3, "Debit note reason is required"),
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        quantity: z.coerce.number().int().positive(),
        unitCost: z.coerce.number().optional(),
      })
    )
    .min(1, "At least one item must be returned"),
  idempotencyKey: z.string().optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireTenantContext(req);
    requirePermission(context.role, "RECORD_PURCHASE");

    const { id } = await params;
    const body = await req.json();
    const validated = DebitNoteSchema.parse(body);

    const result = await createPurchaseReturn({
      tenantId: context.tenantId,
      userId: context.userId,
      purchaseInvoiceId: id,
      reason: validated.reason,
      items: validated.items,
      idempotencyKey: validated.idempotencyKey || req.headers.get("idempotency-key") || undefined,
    });

    return NextResponse.json({
      success: true,
      isDuplicate: result.isDuplicate,
      message: result.isDuplicate
        ? `Debit Note #${result.debitNote.noteNumber} already issued (idempotent)`
        : `Debit Note #${result.debitNote.noteNumber} issued and stock returned to vendor`,
      purchaseReturn: result.purchaseReturn,
      debitNote: result.debitNote,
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
    const message = error instanceof Error ? error.message : "Failed to create debit note";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
