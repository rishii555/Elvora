// Vitest global test setup
// Ensures Prisma client is registered with session manager for test suites
if (!process.env.ADMIN_SESSION_SECRET && !process.env.ADMIN_JWT_SECRET) {
  process.env.ADMIN_SESSION_SECRET = "vitest-only-admin-jwt-signing-secret-distinct-64chars-abcdef1234";
}
import "@/lib/db/prisma";
