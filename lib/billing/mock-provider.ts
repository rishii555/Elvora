import crypto from "crypto";
import {
  BillingProvider,
  CheckoutSessionParams,
  CheckoutSessionResult,
  WebhookVerificationResult,
} from "./types";

const WEBHOOK_TOLERANCE_SECONDS = 300; // 5 minutes replay window

function getDevWebhookSecret(explicitSecret?: string): string {
  if (process.env.NODE_ENV === "production") {
    throw new Error("MockBillingProvider is disabled in production environments.");
  }
  const secret = explicitSecret?.trim() || process.env.MOCK_WEBHOOK_SECRET?.trim();
  if (!secret) {
    throw new Error("MOCK_WEBHOOK_SECRET is required for non-production mock webhook verification.");
  }
  return secret;
}

/**
 * Helper for non-production webhook tests to generate a valid HMAC-SHA256 signature.
 */
export function signMockWebhookPayload(
  rawBody: string,
  secret: string,
  timestampSeconds: number = Math.floor(Date.now() / 1000)
): { timestamp: string; signature: string } {
  const ts = String(timestampSeconds);
  const digest = crypto
    .createHmac("sha256", secret)
    .update(`${ts}.${rawBody}`)
    .digest("hex");
  return { timestamp: ts, signature: `sha256=${digest}` };
}

/**
 * Mock Billing Provider for Local Development & Staging.
 *
 * STRICT SAFEGUARD:
 * - Never executes or authorizes subscription mutations in production.
 * - Does not contact real payment rails.
 */
export class MockBillingProvider implements BillingProvider {
  public readonly name = "MOCK_DEVELOPMENT_PROVIDER";

  async createCheckoutSession(params: CheckoutSessionParams): Promise<CheckoutSessionResult> {
    if (process.env.NODE_ENV === "production") {
      throw new Error("MockBillingProvider cannot create checkout sessions in production.");
    }
    const mockSessionId = `mock_sess_${params.planCode.toLowerCase()}_${Date.now()}`;
    const mockRedirectUrl = `${params.successUrl}?session_id=${mockSessionId}&mock_payment=true&plan=${params.planCode}`;

    console.info(
      `[MOCK BILLING PROVIDER] Generated simulated checkout session for tenant ${params.tenantId} (Plan: ${params.planCode}, Cycle: ${params.billingCycle}). NOT A REAL TRANSACTION.`
    );

    return {
      sessionId: mockSessionId,
      checkoutUrl: mockRedirectUrl,
      isMock: true,
      provider: this.name,
    };
  }

  async cancelSubscription(providerSubscriptionId: string): Promise<{ success: boolean; canceledAt: Date }> {
    if (process.env.NODE_ENV === "production") {
      throw new Error("MockBillingProvider cannot cancel subscriptions in production.");
    }
    console.info(
      `[MOCK BILLING PROVIDER] Simulated subscription cancellation for ID ${providerSubscriptionId}`
    );
    return {
      success: true,
      canceledAt: new Date(),
    };
  }

  async verifyWebhookSignature(
    payload: string | any,
    signature: string,
    secret: string,
    timestampHeader?: string
  ): Promise<WebhookVerificationResult> {
    if (process.env.NODE_ENV === "production") {
      return {
        isValid: false,
        eventType: "mock.disabled.production",
        rawPayload: null,
      };
    }

    if (!signature || typeof signature !== "string") {
      return { isValid: false, eventType: "invalid", rawPayload: null };
    }

    let resolvedSecret: string;
    try {
      resolvedSecret = getDevWebhookSecret(secret);
    } catch {
      return { isValid: false, eventType: "invalid", rawPayload: null };
    }

    const rawBody = typeof payload === "string" ? payload : JSON.stringify(payload);
    if (!rawBody) {
      return { isValid: false, eventType: "invalid", rawPayload: null };
    }

    // Parse optional timestamp binding (either via explicit header or t=...,v1=... signature format)
    let tsValue = timestampHeader?.trim();
    let hexSig = signature.trim();

    if (hexSig.startsWith("t=") && hexSig.includes(",v1=")) {
      const parts = Object.fromEntries(
        hexSig.split(",").map((kv) => {
          const [k, v] = kv.split("=");
          return [k?.trim(), v?.trim()];
        })
      );
      tsValue = tsValue || parts.t;
      hexSig = parts.v1 || "";
    } else if (hexSig.startsWith("sha256=")) {
      hexSig = hexSig.slice("sha256=".length);
    }

    if (tsValue !== undefined) {
      const parsedTs = Number(tsValue);
      const nowSec = Math.floor(Date.now() / 1000);
      if (!Number.isFinite(parsedTs) || Math.abs(nowSec - parsedTs) > WEBHOOK_TOLERANCE_SECONDS) {
        return { isValid: false, eventType: "invalid.timestamp", rawPayload: null };
      }
    }

    if (!/^[a-f0-9]{64}$/i.test(hexSig)) {
      return { isValid: false, eventType: "invalid.signature", rawPayload: null };
    }

    const signedContent = tsValue ? `${tsValue}.${rawBody}` : rawBody;
    const expectedDigestHex = crypto
      .createHmac("sha256", resolvedSecret)
      .update(signedContent)
      .digest("hex");

    const expectedBuf = Buffer.from(expectedDigestHex, "hex");
    const providedBuf = Buffer.from(hexSig.toLowerCase(), "hex");

    if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
      return { isValid: false, eventType: "invalid.signature", rawPayload: null };
    }

    let parsed: any;
    try {
      parsed = typeof payload === "string" ? JSON.parse(payload) : payload;
    } catch {
      return { isValid: false, eventType: "invalid.json", rawPayload: null };
    }

    return {
      isValid: true,
      eventType: parsed.event || parsed.type || "mock.subscription.activated",
      tenantId: parsed.tenantId,
      providerSubscriptionId: parsed.subscriptionId || `mock_sub_${Date.now()}`,
      planCode: parsed.planCode,
      status: parsed.status || "ACTIVE",
      rawPayload: parsed,
    };
  }
}

export const mockBillingProvider = new MockBillingProvider();
