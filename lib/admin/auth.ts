import { NextRequest } from "next/server";
import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";

const MIN_ADMIN_SECRET_LENGTH = 32;

function getAdminSessionSecret(): Uint8Array {
  const secret = (process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_JWT_SECRET || "").trim();
  const tenantSecret = (process.env.SESSION_SECRET || "").trim();

  if (!secret || secret.length < MIN_ADMIN_SECRET_LENGTH) {
    throw new Error(
      "FATAL CONFIGURATION ERROR: ADMIN_SESSION_SECRET (minimum 32 characters) must be configured."
    );
  }

  if (secret.toLowerCase().includes("default-secret")) {
    throw new Error(
      "FATAL CONFIGURATION ERROR: ADMIN_SESSION_SECRET cannot use a default placeholder secret."
    );
  }

  if (tenantSecret && secret === tenantSecret) {
    throw new Error(
      "FATAL CONFIGURATION ERROR: ADMIN_SESSION_SECRET must be separate from SESSION_SECRET."
    );
  }

  return new TextEncoder().encode(secret);
}

export const ADMIN_COOKIE_NAME = "elvora_platform_admin_session";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 24 * 60 * 60;

export type PlatformAdminRoleType = "SUPER_ADMIN" | "SUPPORT_AGENT";

export interface PlatformAdminPayload {
  adminId: string;
  email: string;
  name: string;
  role: PlatformAdminRoleType;
  isPlatformAdmin: true;
  exp?: number;
}

export class PlatformAdminAuthError extends Error {
  constructor(message = "Unauthorized: Platform administrator access required") {
    super(message);
    this.name = "PlatformAdminAuthError";
  }
}

export class PlatformAdminForbiddenError extends Error {
  constructor(message = "Forbidden: Insufficient platform administrator privileges") {
    super(message);
    this.name = "PlatformAdminForbiddenError";
  }
}

type AdminDbPrismaProvider = () => any;
let adminDbPrismaProvider: AdminDbPrismaProvider | null = null;

/**
 * Decoupled Prisma client registration so Edge middleware can import verifyPlatformAdminToken
 * without bundling @prisma/client.
 */
export function registerAdminPrismaClient(provider: AdminDbPrismaProvider): void {
  adminDbPrismaProvider = provider;
}

function getAdminDbPrisma(explicitDb?: any): any {
  if (explicitDb) return explicitDb;
  if (adminDbPrismaProvider) {
    try {
      return adminDbPrismaProvider();
    } catch {
      return null;
    }
  }
  if (typeof (globalThis as any).__elvora_prisma !== "undefined") {
    return (globalThis as any).__elvora_prisma;
  }
  return null;
}

/**
 * Computes a SHA-256 hex digest using Web Crypto API (compatible with both Node.js and Edge).
 */
export async function hashAdminToken(token: string): Promise<string> {
  const bytes = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Persists a revoked admin JWT hash in the RevokedToken collection.
 * Throws if persistence fails so revocation errors are never silently ignored.
 */
export async function revokeAdminToken(
  token: string,
  expiresAtMs?: number,
  explicitDb?: any
): Promise<void> {
  if (!token) return;
  const db = getAdminDbPrisma(explicitDb);
  if (!db?.revokedToken) {
    throw new Error("Database service unavailable: unable to persist admin token revocation");
  }

  let effectiveExpiresMs = expiresAtMs;
  if (!effectiveExpiresMs) {
    const decoded = await verifyPlatformAdminToken(token);
    effectiveExpiresMs = decoded?.exp
      ? decoded.exp * 1000
      : Date.now() + ADMIN_SESSION_MAX_AGE_SECONDS * 1000;
  }

  const tokenHash = await hashAdminToken(token);
  await db.revokedToken.upsert({
    where: { tokenHash },
    update: { expiresAt: new Date(effectiveExpiresMs) },
    create: { tokenHash, expiresAt: new Date(effectiveExpiresMs) },
  });
}

export async function signPlatformAdminToken(
  payload: Omit<PlatformAdminPayload, "isPlatformAdmin" | "exp">
): Promise<string> {
  return new SignJWT({ ...payload, isPlatformAdmin: true })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(getAdminSessionSecret());
}

export async function verifyPlatformAdminToken(token: string): Promise<PlatformAdminPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAdminSessionSecret());
    if (!payload.isPlatformAdmin || typeof payload.adminId !== "string") return null;
    return payload as unknown as PlatformAdminPayload;
  } catch {
    return null;
  }
}

export function requirePlatformAdminRole(
  admin: PlatformAdminPayload,
  allowedRoles: readonly PlatformAdminRoleType[]
): void {
  if (!allowedRoles.includes(admin.role)) {
    throw new PlatformAdminForbiddenError(
      `Forbidden: Role '${admin.role}' is not authorized to perform this platform operation`
    );
  }
}

export async function requirePlatformAdminContext(
  req: NextRequest,
  explicitDb?: any
): Promise<PlatformAdminPayload> {
  const cookie = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!cookie) {
    throw new PlatformAdminAuthError("Authentication required: No platform administrator session found");
  }

  const payload = await verifyPlatformAdminToken(cookie);
  if (!payload || !payload.adminId) {
    throw new PlatformAdminAuthError("Invalid or expired platform administrator session");
  }

  const db = getAdminDbPrisma(explicitDb);
  if (!db?.platformAdminUser) {
    throw new PlatformAdminAuthError("Database service unavailable: unable to verify administrator session");
  }

  // 1. Check persistent token revocation
  if (db.revokedToken) {
    const tokenHash = await hashAdminToken(cookie);
    const revoked = await db.revokedToken.findUnique({
      where: { tokenHash },
    });
    if (revoked && revoked.expiresAt.getTime() > Date.now()) {
      throw new PlatformAdminAuthError("Session revoked: Please sign in again");
    }
  }

  // 2. Verify live database record, active status, and authoritative current role
  const adminRecord = await db.platformAdminUser.findUnique({
    where: { id: payload.adminId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
    },
  });

  if (!adminRecord) {
    throw new PlatformAdminAuthError("Administrator account not found");
  }

  if (!adminRecord.isActive) {
    throw new PlatformAdminForbiddenError("Administrator account has been deactivated");
  }

  return {
    adminId: adminRecord.id,
    email: adminRecord.email,
    name: adminRecord.name,
    role: adminRecord.role,
    isPlatformAdmin: true,
    exp: payload.exp,
  };
}
