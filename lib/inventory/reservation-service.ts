import prisma, { runTransactionWithRetry } from "@/lib/db/prisma";
import { Decimal } from "@/lib/finance/decimal";
import { CrossTenantReferenceError } from "@/lib/tenant/isolation";
import {
  parseAndValidateQuantity,
  toPrismaQuantity,
} from "@/lib/inventory/precision";

export class InsufficientAvailableStockError extends Error {
  public readonly variantId: string;
  public readonly physicalStock: number;
  public readonly reservedStock: number;
  public readonly availableStock: number;
  public readonly requestedQuantity: number;

  constructor(
    variantId: string,
    physicalStock: number,
    reservedStock: number,
    availableStock: number,
    requestedQuantity: number
  ) {
    super(
      `Insufficient available stock for variant '${variantId}': Physical=${physicalStock}, Reserved=${reservedStock}, Available=${availableStock}, Requested=${requestedQuantity}.`
    );
    this.name = "InsufficientAvailableStockError";
    this.variantId = variantId;
    this.physicalStock = physicalStock;
    this.reservedStock = reservedStock;
    this.availableStock = availableStock;
    this.requestedQuantity = requestedQuantity;
  }
}

export class ReservationNotFoundError extends Error {
  constructor(id: string) {
    super(`Stock reservation '${id}' not found`);
    this.name = "ReservationNotFoundError";
  }
}

export class InvalidReservationStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidReservationStateError";
  }
}

export interface ReserveStockInput {
  tenantId: string;
  variantId: string;
  locationId?: string | null;
  quantity: number | string | Decimal;
  referenceType: string;
  referenceId: string;
  notes?: string;
  expiresAt?: Date | string | null;
}

export interface StockAvailabilityResult {
  variantId: string;
  variantName: string;
  sku: string;
  uom: string;
  locationId?: string | null;
  physicalStock: number;
  reservedStock: number;
  availableStock: number;
  minStockAlert: number;
}

function isReservationActive(r: { status: string; expiresAt?: Date | string | null }, now: Date): boolean {
  if (r.status !== "PENDING" && r.status !== "CONFIRMED") return false;
  if (!r.expiresAt) return true;
  return new Date(r.expiresAt) > now;
}

async function releaseExpiredReservationsInTx(
  tx: any,
  tenantId: string,
  variantId: string,
  now: Date
) {
  const candidates = await tx.stockReservation.findMany({
    where: {
      tenantId,
      variantId,
      status: { in: ["PENDING", "CONFIRMED"] },
    },
    select: { id: true, status: true, expiresAt: true, notes: true, locationId: true },
  });

  const overdue = candidates.filter((r: any) => r.expiresAt && new Date(r.expiresAt) <= now);
  const affectedLocations = new Set<string>();
  for (const r of overdue) {
    const expiredNote = r.notes ? `${r.notes} [AUTO-EXPIRED]` : "[AUTO-EXPIRED]";
    if (typeof tx.stockReservation?.updateMany === "function") {
      await tx.stockReservation.updateMany({
        where: { id: r.id, tenantId, status: { in: ["PENDING", "CONFIRMED"] } },
        data: { status: "RELEASED", notes: expiredNote },
      });
    } else if (typeof tx.stockReservation?.update === "function") {
      await tx.stockReservation.update({
        where: { id: r.id },
        data: { status: "RELEASED", notes: expiredNote },
      });
    }
    if (r.locationId) {
      affectedLocations.add(r.locationId);
    }
  }
  if (overdue.length > 0) {
    await syncReservedCountersInTx(tx, tenantId, variantId, null, now);
    for (const locId of affectedLocations) {
      await syncReservedCountersInTx(tx, tenantId, variantId, locId, now);
    }
  }
}

async function syncReservedCountersInTx(
  tx: any,
  tenantId: string,
  variantId: string,
  locationId: string | null | undefined,
  now: Date
) {
  if (typeof tx.productVariant?.updateMany !== "function") return;

  const variant = await tx.productVariant.findFirst({
    where: { id: variantId, tenantId },
    select: { id: true, reservedStock: true },
  });
  if (!variant) return;

  const allVariantRes = await tx.stockReservation.findMany({
    where: {
      tenantId,
      variantId,
      status: { in: ["PENDING", "CONFIRMED"] },
    },
    select: { quantity: true, locationId: true, expiresAt: true, status: true },
  });

  const activeVariantRes = allVariantRes.filter((r: any) => isReservationActive(r, now));
  const variantTotal = activeVariantRes
    .reduce((acc: Decimal, r: any) => acc.plus(new Decimal(r.quantity)), new Decimal(0))
    .toNumber();

  await tx.productVariant.updateMany({
    where: { id: variantId, tenantId },
    data: { reservedStock: variantTotal },
  });

  if (locationId && typeof tx.locationStock?.updateMany === "function") {
    const locTotal = activeVariantRes
      .filter((r: any) => r.locationId === locationId)
      .reduce((acc: Decimal, r: any) => acc.plus(new Decimal(r.quantity)), new Decimal(0))
      .toNumber();

    await tx.locationStock.updateMany({
      where: { tenantId, locationId, variantId },
      data: { reservedStock: locTotal },
    });
  }
}

/**
 * Calculates real-time stock availability for a variant, distinguishing:
 * - physicalStock: Current physical stock on hand (from ProductVariant or LocationStock)
 * - reservedStock: Sum of active non-expired (PENDING, CONFIRMED) reservations
 * - availableStock: max(0, physicalStock - reservedStock)
 */
export async function getVariantStockAvailability(
  tenantId: string,
  variantId: string,
  locationId?: string | null,
  client: any = prisma
): Promise<StockAvailabilityResult> {
  const now = new Date();
  const variant = await client.productVariant.findFirst({
    where: { id: variantId, tenantId },
    include: { product: true },
  });

  if (!variant) {
    throw new CrossTenantReferenceError(`Variant '${variantId}' does not belong to tenant '${tenantId}'`);
  }

  let physicalStock = variant.currentStock;

  if (locationId) {
    const locStock = await client.locationStock.findUnique({
      where: { locationId_variantId: { locationId, variantId } },
      select: { stock: true },
    });
    physicalStock = locStock?.stock ?? 0;
  }

  // Query active non-expired reservations
  const resWhere: any = {
    tenantId,
    variantId,
    status: { in: ["PENDING", "CONFIRMED"] },
  };
  if (locationId) {
    resWhere.locationId = locationId;
  }

  const candidateReservations = await client.stockReservation.findMany({
    where: resWhere,
    select: { quantity: true, expiresAt: true, status: true },
  });

  const activeReservations = candidateReservations.filter((r: any) => isReservationActive(r, now));

  const reservedDecimal = activeReservations.reduce(
    (acc: Decimal, r: any) => acc.plus(new Decimal(r.quantity)),
    new Decimal(0)
  );
  const reservedStock = reservedDecimal.toNumber();

  const physicalDecimal = new Decimal(physicalStock);
  const availableDecimal = physicalDecimal.minus(reservedDecimal);
  const availableStock = Math.max(0, availableDecimal.toNumber());

  return {
    variantId: variant.id,
    variantName: variant.name,
    sku: variant.sku,
    uom: variant.product.uom,
    locationId: locationId || null,
    physicalStock,
    reservedStock,
    availableStock,
    minStockAlert: variant.product.minStockAlert ?? 5,
  };
}

/**
 * Creates a stock reservation against available inventory.
 * Atomically expires stale holds, acquires a WiredTiger CAS lock on stock counters,
 * and enforces availableStock >= requestedQuantity inside a retryable transaction.
 */
export async function reserveStock(input: ReserveStockInput, client: any = prisma) {
  const { tenantId, variantId, locationId, quantity, referenceType, referenceId, notes, expiresAt } = input;
  const idempotencyKey = `RESERVE:${tenantId}:${variantId}:${referenceType}:${referenceId}`;

  return await runTransactionWithRetry(
    client,
    async (tx: any) => {
      const now = new Date();

      // 1. Fetch variant with tenant boundary
      const variant = await tx.productVariant.findFirst({
        where: { id: variantId, tenantId },
        include: { product: true },
      });
      if (!variant) {
        throw new CrossTenantReferenceError(`Variant '${variantId}' does not belong to tenant '${tenantId}'`);
      }

      // 2. Validate location if supplied
      if (locationId) {
        const location = await tx.inventoryLocation.findFirst({
          where: { id: locationId, tenantId },
        });
        if (!location) {
          throw new CrossTenantReferenceError(`Location '${locationId}' does not belong to tenant '${tenantId}'`);
        }
        if (!location.isActive) {
          throw new InvalidReservationStateError(`Cannot reserve stock in inactive location '${location.name}'`);
        }
      }

      // 3. Precision validation against UOM
      const validatedQtyDecimal = parseAndValidateQuantity(quantity, variant.product.uom);
      const requestedQty = toPrismaQuantity(validatedQtyDecimal);

      // 4. Expire overdue reservations before checking idempotency & availability
      await releaseExpiredReservationsInTx(tx, tenantId, variantId, now);

      // 5. Re-fetch refreshed variant and location stock AFTER expiry cleanup inside the active tx
      const refreshedVariant = await tx.productVariant.findFirst({
        where: { id: variantId, tenantId },
        include: { product: true },
      });
      if (!refreshedVariant) {
        throw new CrossTenantReferenceError(`Variant '${variantId}' does not belong to tenant '${tenantId}'`);
      }

      let refreshedLocStock: any = null;
      if (locationId) {
        refreshedLocStock = await tx.locationStock.findUnique({
          where: { locationId_variantId: { locationId, variantId } },
          select: { id: true, stock: true, reservedStock: true },
        });
      }

      // 6. Idempotency check: active non-expired reservation for this reference (reject mismatched location)
      const existing = await tx.stockReservation.findFirst({
        where: {
          tenantId,
          referenceType,
          referenceId,
          variantId,
          status: { in: ["PENDING", "CONFIRMED"] },
        },
      });

      const availability = await getVariantStockAvailability(tenantId, variantId, locationId, tx);

      if (existing && isReservationActive(existing, now)) {
        const existingLoc = existing.locationId || null;
        const requestedLoc = locationId || null;
        if (existingLoc !== requestedLoc) {
          throw new InvalidReservationStateError(
            `Active reservation already exists for '${referenceType}#${referenceId}' at a different location.`
          );
        }
        return {
          idempotent: true,
          reservation: existing,
          availability,
        };
      }

      // Check global variant availability as well when locationId is provided
      if (requestedQty > availability.availableStock) {
        throw new InsufficientAvailableStockError(
          variantId,
          availability.physicalStock,
          availability.reservedStock,
          availability.availableStock,
          requestedQty
        );
      }

      const globalAvail = locationId
        ? await getVariantStockAvailability(tenantId, variantId, null, tx)
        : availability;

      if (requestedQty > globalAvail.availableStock) {
        throw new InsufficientAvailableStockError(
          variantId,
          globalAvail.physicalStock,
          globalAvail.reservedStock,
          globalAvail.availableStock,
          requestedQty
        );
      }

      // 7. Atomic Compare-And-Swap lock using post-cleanup refreshed ProductVariant / LocationStock counters
      if (typeof tx.productVariant?.updateMany === "function") {
        const nextVariantReserved = new Decimal(globalAvail.reservedStock)
          .plus(requestedQty)
          .toNumber();
        const variantExpectedReserved = refreshedVariant.reservedStock ?? null;
        let lockRes = await tx.productVariant.updateMany({
          where: {
            id: variantId,
            tenantId,
            currentStock: refreshedVariant.currentStock,
            reservedStock: variantExpectedReserved,
          },
          data: {
            reservedStock: nextVariantReserved,
          },
        });
        // Support legacy MongoDB docs where @default(0) hydrated 0 on read while stored BSON field is null/missing
        if ((!lockRes || lockRes.count !== 1) && variantExpectedReserved === 0) {
          lockRes = await tx.productVariant.updateMany({
            where: {
              id: variantId,
              tenantId,
              currentStock: refreshedVariant.currentStock,
              reservedStock: null,
            },
            data: {
              reservedStock: nextVariantReserved,
            },
          });
        }
        if (!lockRes || lockRes.count !== 1) {
          throw new InsufficientAvailableStockError(
            variantId,
            availability.physicalStock,
            availability.reservedStock,
            availability.availableStock,
            requestedQty
          );
        }

        if (locationId && refreshedLocStock && typeof tx.locationStock?.updateMany === "function") {
          const nextLocReserved = new Decimal(availability.reservedStock)
            .plus(requestedQty)
            .toNumber();
          const locExpectedReserved = refreshedLocStock.reservedStock ?? null;
          let locLockRes = await tx.locationStock.updateMany({
            where: {
              tenantId,
              locationId,
              variantId,
              stock: refreshedLocStock.stock,
              reservedStock: locExpectedReserved,
            },
            data: {
              reservedStock: nextLocReserved,
            },
          });
          if ((!locLockRes || locLockRes.count !== 1) && locExpectedReserved === 0) {
            locLockRes = await tx.locationStock.updateMany({
              where: {
                tenantId,
                locationId,
                variantId,
                stock: refreshedLocStock.stock,
                reservedStock: null,
              },
              data: {
                reservedStock: nextLocReserved,
              },
            });
          }
          if (!locLockRes || locLockRes.count !== 1) {
            throw new InsufficientAvailableStockError(
              variantId,
              availability.physicalStock,
              availability.reservedStock,
              availability.availableStock,
              requestedQty
            );
          }
        }
      }

      // 8. Create reservation
      const reservation = await tx.stockReservation.create({
        data: {
          tenantId,
          locationId: locationId || null,
          variantId,
          quantity: requestedQty,
          status: "CONFIRMED",
          referenceType,
          referenceId,
          notes: notes || null,
          expiresAt: expiresAt ? new Date(expiresAt) : null,
        },
        include: {
          variant: {
            include: { product: true },
          },
          location: true,
        },
      });

      const newAvailable = Math.max(0, availability.availableStock - requestedQty);

      return {
        idempotent: false,
        reservation,
        availability: {
          ...availability,
          reservedStock: availability.reservedStock + requestedQty,
          availableStock: newAvailable,
        },
      };
    },
    { maxRetries: 6, baseDelayMs: 50, maxDelayMs: 500, idempotencyKey }
  );
}

/**
 * Releases an active stock reservation back to available inventory atomically.
 */
export async function releaseStockReservation(
  tenantId: string,
  reservationId: string,
  client: any = prisma
) {
  return await runTransactionWithRetry(client, async (tx: any) => {
    if (typeof tx.stockReservation?.updateMany === "function") {
      const transition = await tx.stockReservation.updateMany({
        where: {
          id: reservationId,
          tenantId,
          status: { in: ["PENDING", "CONFIRMED"] },
        },
        data: { status: "RELEASED" },
      });

      const reservation = await tx.stockReservation.findFirst({
        where: { id: reservationId, tenantId },
      });

      if (!reservation) {
        throw new ReservationNotFoundError(reservationId);
      }

      if (transition.count === 0) {
        if (reservation.status === "RELEASED") {
          return { idempotent: true, reservation };
        }
        if (reservation.status === "CONSUMED") {
          throw new InvalidReservationStateError("Cannot release an already consumed reservation");
        }
        throw new InvalidReservationStateError(`Cannot release reservation in status '${reservation.status}'`);
      }

      await syncReservedCountersInTx(
        tx,
        tenantId,
        reservation.variantId,
        reservation.locationId,
        new Date()
      );
      return { idempotent: false, reservation };
    }

    const reservation = await tx.stockReservation.findFirst({
      where: { id: reservationId, tenantId },
    });

    if (!reservation) {
      throw new ReservationNotFoundError(reservationId);
    }

    if (reservation.status === "RELEASED") {
      return { idempotent: true, reservation };
    }

    if (reservation.status === "CONSUMED") {
      throw new InvalidReservationStateError("Cannot release an already consumed reservation");
    }

    const updated = await tx.stockReservation.update({
      where: { id: reservationId },
      data: { status: "RELEASED" },
    });

    return { idempotent: false, reservation: updated };
  });
}

/**
 * Marks a stock reservation as consumed atomically when the related order/invoice completes.
 */
export async function consumeStockReservation(
  tenantId: string,
  reservationId: string,
  client: any = prisma
) {
  return await runTransactionWithRetry(client, async (tx: any) => {
    if (typeof tx.stockReservation?.updateMany === "function") {
      const transition = await tx.stockReservation.updateMany({
        where: {
          id: reservationId,
          tenantId,
          status: { in: ["PENDING", "CONFIRMED"] },
        },
        data: { status: "CONSUMED" },
      });

      const reservation = await tx.stockReservation.findFirst({
        where: { id: reservationId, tenantId },
      });

      if (!reservation) {
        throw new ReservationNotFoundError(reservationId);
      }

      if (transition.count === 0) {
        if (reservation.status === "CONSUMED") {
          return { idempotent: true, reservation };
        }
        if (reservation.status === "RELEASED") {
          throw new InvalidReservationStateError("Cannot consume an already released reservation");
        }
        throw new InvalidReservationStateError(`Cannot consume reservation in status '${reservation.status}'`);
      }

      await syncReservedCountersInTx(
        tx,
        tenantId,
        reservation.variantId,
        reservation.locationId,
        new Date()
      );
      return { idempotent: false, reservation };
    }

    const reservation = await tx.stockReservation.findFirst({
      where: { id: reservationId, tenantId },
    });

    if (!reservation) {
      throw new ReservationNotFoundError(reservationId);
    }

    if (reservation.status === "CONSUMED") {
      return { idempotent: true, reservation };
    }

    if (reservation.status === "RELEASED") {
      throw new InvalidReservationStateError("Cannot consume an already released reservation");
    }

    const updated = await tx.stockReservation.update({
      where: { id: reservationId },
      data: { status: "CONSUMED" },
    });

    return { idempotent: false, reservation: updated };
  });
}

/**
 * Lists stock reservations with filtering and status counts.
 */
export async function listStockReservations(
  tenantId: string,
  options?: {
    variantId?: string;
    locationId?: string;
    status?: "PENDING" | "CONFIRMED" | "RELEASED" | "CONSUMED" | "ALL_ACTIVE";
    limit?: number;
  },
  client: any = prisma
) {
  const where: any = { tenantId };

  if (options?.variantId) where.variantId = options.variantId;
  if (options?.locationId) where.locationId = options.locationId;

  if (options?.status === "ALL_ACTIVE") {
    where.status = { in: ["PENDING", "CONFIRMED"] };
  } else if (options?.status) {
    where.status = options.status;
  }

  const reservations = await client.stockReservation.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: options?.limit || 50,
    include: {
      location: { select: { id: true, name: true, code: true } },
      variant: {
        select: {
          id: true,
          name: true,
          sku: true,
          currentStock: true,
          product: { select: { name: true, uom: true } },
        },
      },
    },
  });

  return reservations;
}

/**
 * Retrieves low-stock inventory items, comparing physical, reserved, and available stock
 * against alert thresholds. Computes intelligent reorder recommendations.
 */
export async function getLowStockInventory(
  tenantId: string,
  options?: { locationId?: string; limit?: number },
  client: any = prisma
) {
  const where: any = { tenantId, isActive: true };

  const now = new Date();
  const [variants, locations, candidateReservations] = await Promise.all([
    client.productVariant.findMany({
      where,
      include: {
        product: { select: { id: true, name: true, uom: true, minStockAlert: true } },
      },
    }),
    client.inventoryLocation.findMany({
      where: { tenantId, isActive: true },
      select: { id: true, name: true, isDefault: true },
    }),
    client.stockReservation.findMany({
      where: { tenantId, status: { in: ["PENDING", "CONFIRMED"] } },
      select: { variantId: true, locationId: true, quantity: true, expiresAt: true, status: true },
    }),
  ]);

  const activeReservations = candidateReservations.filter((r: any) => isReservationActive(r, now));

  // Map active reservations by variantId and optional locationId
  const reservationMap = new Map<string, Decimal>();
  for (const r of activeReservations) {
    if (r.locationId) {
      const key = `${r.variantId}:${r.locationId}`;
      const cur = reservationMap.get(key) || new Decimal(0);
      reservationMap.set(key, cur.plus(new Decimal(r.quantity)));
    }

    // Track aggregate per variantId
    const aggCur = reservationMap.get(r.variantId) || new Decimal(0);
    reservationMap.set(r.variantId, aggCur.plus(new Decimal(r.quantity)));
  }

  let locationStocksMap = new Map<string, number>();
  if (options?.locationId) {
    const locStocks = await client.locationStock.findMany({
      where: { tenantId, locationId: options.locationId },
    });
    for (const ls of locStocks) {
      locationStocksMap.set(ls.variantId, ls.stock);
    }
  }

  const lowStockItems = [];

  for (const v of variants) {
    const threshold = v.product?.minStockAlert ?? 5;
    let physicalStock = v.currentStock;

    if (options?.locationId) {
      physicalStock = locationStocksMap.get(v.id) ?? 0;
    }

    const resKey = options?.locationId ? `${v.id}:${options.locationId}` : v.id;
    const reservedStock = (reservationMap.get(resKey) || new Decimal(0)).toNumber();
    const availableStock = Math.max(0, physicalStock - reservedStock);

    const isLowStock = availableStock <= threshold;
    const isOutOfStock = availableStock <= 0;

    if (isLowStock) {
      // Intelligent reorder suggestion: replenish to double threshold + active reservations
      const suggestedReorder = Math.max(0, threshold * 2 - availableStock);

      lowStockItems.push({
        variantId: v.id,
        variantName: v.name,
        sku: v.sku,
        productName: v.product.name,
        uom: v.product.uom,
        purchasePrice: v.purchasePrice,
        sellingPrice: v.sellingPrice,
        threshold,
        physicalStock,
        reservedStock,
        availableStock,
        isOutOfStock,
        suggestedReorder,
      });
    }
  }

  return {
    lowStockItems,
    totalLowStock: lowStockItems.length,
    locations,
  };
}
