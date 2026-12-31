import crypto from "crypto";
import {
  prisma,
  runTransactionWithRetry,
  TransactionRetryOptions,
} from "./prisma";

export interface IdempotencyResult<T> {
  cached: boolean;
  data: T;
}

export interface TransactionalIdempotencyOutcome<T> {
  isDuplicate: boolean;
  result: T;
}

export class ConcurrentMutationConflictError extends Error {
  readonly code = "CONCURRENT_MUTATION_IN_PROGRESS";
  constructor(
    message = "A mutation with this idempotency key is currently being processed. Please wait."
  ) {
    super(message);
    this.name = "ConcurrentMutationConflictError";
  }
}

export class IdempotencyPayloadMismatchError extends Error {
  readonly code = "IDEMPOTENCY_PAYLOAD_MISMATCH";
  constructor(
    message = "Idempotency key was already used with a different request payload or action."
  ) {
    super(message);
    this.name = "IdempotencyPayloadMismatchError";
  }
}

export class IdempotencyUnavailableError extends Error {
  readonly code = "IDEMPOTENCY_STORAGE_UNAVAILABLE";
  constructor(
    message = "Database-backed idempotency storage is unavailable; refusing unsafe mutation."
  ) {
    super(message);
    this.name = "IdempotencyUnavailableError";
  }
}

export function getIdempotencyHttpError(error: unknown): {
  status: number;
  body: { success: false; error: string; code: string };
} | null {
  if (
    error instanceof ConcurrentMutationConflictError ||
    error instanceof IdempotencyPayloadMismatchError
  ) {
    return {
      status: 409,
      body: { success: false, error: error.message, code: error.code },
    };
  }
  if (error instanceof IdempotencyUnavailableError) {
    return {
      status: 503,
      body: { success: false, error: error.message, code: error.code },
    };
  }
  return null;
}

function canonicalizeValue(value: unknown): unknown {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeValue(item));
  }
  if (value !== null && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const k of Object.keys(obj).sort()) {
      if (obj[k] !== undefined) {
        sorted[k] = canonicalizeValue(obj[k]);
      }
    }
    return sorted;
  }
  return value;
}

/**
 * Computes a deterministic SHA-256 hash of a normalized request payload.
 */
export function hashIdempotencyPayload(payload: unknown): string {
  const normalized = JSON.stringify(canonicalizeValue(payload));
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

function isIdempotencyUniqueViolation(error: any): boolean {
  if (!error) return false;
  if (error?.code === "P2002" || error?.code === 11000) return true;
  if (typeof error?.message === "string") {
    return (
      error.message.includes("E11000") ||
      error.message.includes("Unique constraint failed")
    );
  }
  return false;
}

function assertPayloadMatches(
  existing: { action: string; requestHash?: string | null },
  expectedAction: string,
  expectedHash: string
) {
  if (existing.action !== expectedAction) {
    throw new IdempotencyPayloadMismatchError(
      `Idempotency key belongs to action '${existing.action}', cannot reuse for '${expectedAction}'.`
    );
  }
  if (existing.requestHash && existing.requestHash !== expectedHash) {
    throw new IdempotencyPayloadMismatchError(
      "Idempotency key was already used with a different request payload."
    );
  }
}

export interface ExecuteIdempotentTransactionParams<T> {
  client: any;
  tenantId: string;
  idempotencyKey?: string | null;
  action: string;
  payload: unknown;
  ttlSeconds?: number;
  retryOptions?: Omit<TransactionRetryOptions, "idempotencyKey">;
  /**
   * Optional fallback lookup ONLY when a unit-test mock client intentionally omits `idempotencyRecord`.
   * Production/real Prisma clients ALWAYS possess `idempotencyRecord` and use atomic DB claims.
   */
  legacyMockReplayCheck?: (tx: any) => Promise<T | null>;
  execute: (tx: any) => Promise<T>;
}

/**
 * Atomically claims an IdempotencyRecord and executes a business mutation inside the SAME transaction.
 * - Eliminates check-then-write TOCTOU races under concurrent duplicate requests.
 * - Rejects same-key requests with mismatched payloads (IdempotencyPayloadMismatchError).
 * - Never leaves a COMPLETED or active PENDING lock if the business transaction rolls back.
 * - Reclaims expired PENDING / FAILED records safely inside the transaction.
 */
export async function executeIdempotentTransaction<T>(
  params: ExecuteIdempotentTransactionParams<T>
): Promise<TransactionalIdempotencyOutcome<T>> {
  const {
    client,
    tenantId,
    idempotencyKey,
    action,
    payload,
    ttlSeconds = 24 * 60 * 60,
    retryOptions = {},
    legacyMockReplayCheck,
    execute,
  } = params;

  const trimmedKey = idempotencyKey?.trim();
  if (!trimmedKey) {
    const result = await runTransactionWithRetry(client, execute, retryOptions);
    return { isDuplicate: false, result };
  }

  const hasDbIdempotency =
    typeof client?.idempotencyRecord?.create === "function" &&
    typeof client?.idempotencyRecord?.findUnique === "function";

  if (!hasDbIdempotency) {
    // Only allow stripped unit-test mocks that explicitly omit the Prisma `idempotencyRecord` delegate
    // and provide a mock replay check. Never fall back to in-memory locking.
    if (client !== prisma && client?.idempotencyRecord === undefined && legacyMockReplayCheck) {
      return await runTransactionWithRetry(
        client,
        async (tx: any) => {
          const existing = await legacyMockReplayCheck(tx);
          if (existing) {
            return { isDuplicate: true, result: existing };
          }
          const result = await execute(tx);
          return { isDuplicate: false, result };
        },
        { ...retryOptions, idempotencyKey: trimmedKey }
      );
    }
    throw new IdempotencyUnavailableError();
  }

  // If already executing inside an outer interactive transaction, enforce idempotency directly on `client` (`tx`).
  const isNestedTx = typeof client?.$transaction !== "function";
  const requestHash = hashIdempotencyPayload(payload);
  const maxRaceAttempts = isNestedTx ? 1 : 6;

  for (let attempt = 0; attempt < maxRaceAttempts; attempt++) {
    try {
      return await runTransactionWithRetry(
        client,
        async (tx: any) => {
          const now = new Date();
          const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);

          const existing = await tx.idempotencyRecord.findUnique({
            where: {
              tenantId_key: {
                tenantId,
                key: trimmedKey,
              },
            },
          });

          if (existing) {
            if (existing.status === "COMPLETED") {
              assertPayloadMatches(existing, action, requestHash);
              if (!existing.responseJson) {
                throw new IdempotencyUnavailableError(
                  `Idempotency record '${trimmedKey}' is COMPLETED but lacks a stored response; refusing to re-execute mutation.`
                );
              }
              try {
                return {
                  isDuplicate: true,
                  result: JSON.parse(existing.responseJson) as T,
                };
              } catch {
                throw new IdempotencyUnavailableError(
                  `Idempotency record '${trimmedKey}' contains malformed stored response; refusing to re-execute mutation.`
                );
              }
            }

            if (existing.status === "PENDING" && new Date(existing.expiresAt) > now) {
              assertPayloadMatches(existing, action, requestHash);
              throw new ConcurrentMutationConflictError();
            }

            // Explicit guard: NEVER reclaim anything other than FAILED or expired PENDING
            const isReclaimable =
              existing.status === "FAILED" ||
              (existing.status === "PENDING" && new Date(existing.expiresAt) <= now);
            if (!isReclaimable) {
              throw new IdempotencyUnavailableError(
                `Idempotency record '${trimmedKey}' has unexpected non-reclaimable state '${existing.status}'.`
              );
            }

            // Reclaim FAILED or expired/abandoned PENDING record atomically inside tx
            if (typeof tx.idempotencyRecord.updateMany === "function") {
              const reclaimed = await tx.idempotencyRecord.updateMany({
                where: {
                  id: existing.id,
                  status: existing.status,
                  ...(existing.status === "PENDING" ? { expiresAt: { lte: now } } : {}),
                },
                data: {
                  action,
                  requestHash,
                  status: "PENDING",
                  responseJson: null,
                  expiresAt,
                },
              });
              if (!reclaimed || reclaimed.count !== 1) {
                throw new ConcurrentMutationConflictError();
              }
            } else {
              await tx.idempotencyRecord.update({
                where: { id: existing.id },
                data: {
                  action,
                  requestHash,
                  status: "PENDING",
                  responseJson: null,
                  expiresAt,
                },
              });
            }
          } else {
            await tx.idempotencyRecord.create({
              data: {
                tenantId,
                key: trimmedKey,
                action,
                requestHash,
                status: "PENDING",
                expiresAt,
              },
            });
          }

          const result = await execute(tx);
          const serialized = JSON.stringify(result);

          await tx.idempotencyRecord.update({
            where: {
              tenantId_key: {
                tenantId,
                key: trimmedKey,
              },
            },
            data: {
              action,
              requestHash,
              status: "COMPLETED",
              responseJson: serialized,
              expiresAt: new Date(Date.now() + ttlSeconds * 1000),
            },
          });

          return { isDuplicate: false, result };
        },
        { ...retryOptions, idempotencyKey: trimmedKey }
      );
    } catch (err: any) {
      if (
        err instanceof ConcurrentMutationConflictError ||
        err instanceof IdempotencyPayloadMismatchError ||
        err instanceof IdempotencyUnavailableError
      ) {
        throw err;
      }

      if (isIdempotencyUniqueViolation(err)) {
        // Another concurrent transaction won the unique insert race on [tenantId, key].
        // Inspect committed state outside the aborted tx after a short bounded backoff.
        const committed = await client.idempotencyRecord
          .findUnique({
            where: {
              tenantId_key: {
                tenantId,
                key: trimmedKey,
              },
            },
          })
          .catch(() => null);

        if (committed) {
          if (committed.status === "COMPLETED") {
            assertPayloadMatches(committed, action, requestHash);
            if (!committed.responseJson) {
              throw new IdempotencyUnavailableError(
                `Idempotency record '${trimmedKey}' is COMPLETED but lacks a stored response; refusing to re-execute mutation.`
              );
            }
            try {
              return {
                isDuplicate: true,
                result: JSON.parse(committed.responseJson) as T,
              };
            } catch {
              throw new IdempotencyUnavailableError(
                `Idempotency record '${trimmedKey}' contains malformed stored response; refusing to re-execute mutation.`
              );
            }
          }
          if (committed.status === "PENDING" && new Date(committed.expiresAt) > new Date()) {
            assertPayloadMatches(committed, action, requestHash);
            if (attempt >= maxRaceAttempts - 1) {
              throw new ConcurrentMutationConflictError();
            }
          }
        }

        if (attempt < maxRaceAttempts - 1) {
          const delayMs = 30 * (attempt + 1) + Math.floor(Math.random() * 25);
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }
        throw new ConcurrentMutationConflictError();
      }

      throw err;
    }
  }

  throw new ConcurrentMutationConflictError();
}

// Legacy in-memory tracking ONLY for non-DB test stubs calling withIdempotency without DB
const inMemoryIdempotency = new Map<
  string,
  { status: string; action: string; responseJson?: string; expiresAt: number }
>();

/**
 * Executes a non-transactional operation guarded by IdempotencyRecord.
 * Prefer `executeIdempotentTransaction` for all financial, billing, and inventory mutations.
 */
export async function withIdempotency<T>(
  tenantId: string,
  key: string,
  action: string,
  fn: () => Promise<T>,
  ttlSeconds = 24 * 60 * 60,
  client: any = prisma
): Promise<IdempotencyResult<T>> {
  if (!key) {
    const result = await fn();
    return { cached: false, data: result };
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);
  const cacheKey = `${tenantId}:${key}`;
  const hasDb =
    typeof client?.idempotencyRecord?.findUnique === "function" &&
    typeof client?.idempotencyRecord?.create === "function";

  // Synchronous in-process guard to catch immediate double-dispatch in single-process JS tests
  const inMem = inMemoryIdempotency.get(cacheKey);
  if (inMem && Date.now() < inMem.expiresAt) {
    if (inMem.status === "COMPLETED" && inMem.responseJson) {
      if (inMem.action !== action) {
        throw new IdempotencyPayloadMismatchError();
      }
      return {
        cached: true,
        data: JSON.parse(inMem.responseJson) as T,
      };
    }
    if (inMem.status === "PENDING") {
      throw new ConcurrentMutationConflictError();
    }
  }

  inMemoryIdempotency.set(cacheKey, {
    status: "PENDING",
    action,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });

  if (hasDb) {
    const existing = await client.idempotencyRecord.findUnique({
      where: {
        tenantId_key: {
          tenantId,
          key,
        },
      },
    });

    if (existing) {
      if (existing.status === "COMPLETED" && existing.responseJson) {
        if (existing.action !== action) {
          inMemoryIdempotency.delete(cacheKey);
          throw new IdempotencyPayloadMismatchError();
        }
        inMemoryIdempotency.set(cacheKey, {
          status: "COMPLETED",
          action: existing.action,
          responseJson: existing.responseJson,
          expiresAt: new Date(existing.expiresAt).getTime(),
        });
        return {
          cached: true,
          data: JSON.parse(existing.responseJson) as T,
        };
      }
      if (existing.status === "PENDING" && new Date(existing.expiresAt) > now) {
        throw new ConcurrentMutationConflictError();
      }
    }

    try {
      await client.idempotencyRecord.upsert({
        where: {
          tenantId_key: {
            tenantId,
            key,
          },
        },
        update: {
          action,
          status: "PENDING",
          expiresAt,
        },
        create: {
          tenantId,
          key,
          action,
          status: "PENDING",
          expiresAt,
        },
      });
    } catch (err: any) {
      inMemoryIdempotency.delete(cacheKey);
      if (isIdempotencyUniqueViolation(err)) {
        throw new ConcurrentMutationConflictError();
      }
      throw err;
    }
  }

  try {
    const result = await fn();
    const serialized = JSON.stringify(result);

    if (hasDb) {
      await client.idempotencyRecord.update({
        where: {
          tenantId_key: {
            tenantId,
            key,
          },
        },
        data: {
          status: "COMPLETED",
          responseJson: serialized,
        },
      });
    }

    inMemoryIdempotency.set(cacheKey, {
      status: "COMPLETED",
      action,
      responseJson: serialized,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });

    return { cached: false, data: result };
  } catch (mutationErr: any) {
    if (hasDb) {
      await client.idempotencyRecord
        .update({
          where: {
            tenantId_key: {
              tenantId,
              key,
            },
          },
          data: {
            status: "FAILED",
          },
        })
        .catch(() => {});
    }

    inMemoryIdempotency.delete(cacheKey);
    throw mutationErr;
  }
}

export async function clearIdempotencyForTests(): Promise<void> {
  inMemoryIdempotency.clear();
  try {
    await prisma.idempotencyRecord.deleteMany({});
  } catch (err: any) {
    if (process.env.NODE_ENV === "test") {
      console.warn("[clearIdempotencyForTests] Database cleanup notice:", err?.message || err);
    }
  }
}
