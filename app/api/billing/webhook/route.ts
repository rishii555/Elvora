import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma, runInTransaction, DatabaseTransactionUnavailableError } from "@/lib/db/prisma";
import { mockBillingProvider } from "@/lib/billing/mock-provider";
import { upgradeTenantSubscription } from "@/lib/billing/service";
import { PlanCode } from "@/lib/billing/types";

const WebhookPayloadSchema = z.object({
  eventId: z.string().min(1).max(128).optional(),
  id: z.string().min(1).max(128).optional(),
  event: z.enum(["subscription.activated", "invoice.paid"]).optional(),
  type: z.enum(["subscription.activated", "invoice.paid"]).optional(),
  tenantId: z.string().regex(/^[a-f\d]{24}$/i, "Valid tenantId required"),
  planCode: z.enum(["FREE_TRIAL", "STARTER", "GROWTH", "ENTERPRISE"]),
  subscriptionId: z.string().min(1).max(128).optional(),
}).refine((data) => Boolean(data.event || data.type), {
  message: "Valid webhook event type is required",
});

export async function POST(req: NextRequest) {
  try {
    // Fail closed in production until a real payment provider adapter is configured
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        {
          success: false,
          error: "Billing webhook endpoint is disabled: no live payment provider is configured.",
        },
        { status: 503 }
      );
    }

    const webhookSecret = process.env.MOCK_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      return NextResponse.json(
        { success: false, error: "Billing webhook secret is not configured." },
        { status: 503 }
      );
    }

    const signature = req.headers.get("x-billing-signature") || "";
    const timestamp = req.headers.get("x-billing-timestamp") || "";
    if (!signature || !timestamp) {
      return NextResponse.json(
        { success: false, error: "Missing webhook signature or timestamp" },
        { status: 401 }
      );
    }

    const rawBody = await req.text();

    // Verify exact raw-body HMAC signature & timestamp window through provider interface
    const verified = await mockBillingProvider.verifyWebhookSignature(
      rawBody,
      signature,
      webhookSecret,
      timestamp
    );

    if (!verified.isValid || !verified.rawPayload) {
      return NextResponse.json(
        { success: false, error: "Invalid webhook signature" },
        { status: 401 }
      );
    }

    const parsed = WebhookPayloadSchema.safeParse(verified.rawPayload);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.errors[0]?.message || "Invalid webhook payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const eventType = data.event || data.type || "";
    const replayId =
      data.eventId ||
      data.id ||
      crypto.createHash("sha256").update(`${eventType}:${data.tenantId}:${rawBody}`).digest("hex");
    const idempotencyKey = `webhook:${eventType}:${replayId}`;
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const outcome = await runInTransaction(prisma, async (tx: any) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: data.tenantId },
        select: { id: true },
      });

      if (!tenant) {
        return { notFound: true as const };
      }

      const existing = await tx.idempotencyRecord.findUnique({
        where: {
          tenantId_key: {
            tenantId: data.tenantId,
            key: idempotencyKey,
          },
        },
      });

      if (existing) {
        return { duplicate: true as const };
      }

      try {
        await tx.idempotencyRecord.create({
          data: {
            tenantId: data.tenantId,
            key: idempotencyKey,
            action: "BILLING_WEBHOOK",
            status: "COMPLETED",
            expiresAt,
          },
        });
      } catch (err: any) {
        if (err?.code === "P2002") {
          return { duplicate: true as const };
        }
        throw err;
      }

      await upgradeTenantSubscription(
        data.tenantId,
        data.planCode as PlanCode,
        "MOCK_DEVELOPMENT_PROVIDER",
        data.subscriptionId,
        tx
      );

      return { duplicate: false as const, notFound: false as const };
    });

    if (outcome.notFound) {
      return NextResponse.json({ success: false, error: "Target tenant not found" }, { status: 404 });
    }

    if (outcome.duplicate) {
      return NextResponse.json(
        {
          received: true,
          duplicate: true,
          eventType,
          tenantId: data.tenantId,
          notice: "Duplicate webhook event ignored",
        },
        { status: 200 }
      );
    }

    return NextResponse.json({
      received: true,
      duplicate: false,
      eventType,
      tenantId: data.tenantId,
      notice: "Webhook processed (Mock development mode: No real payment occurred)",
    });
  } catch (error: unknown) {
    if (error instanceof DatabaseTransactionUnavailableError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 503 });
    }
    return NextResponse.json({ success: false, error: "Webhook processing failed" }, { status: 500 });
  }
}
