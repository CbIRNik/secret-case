import { randomUUID } from "node:crypto";
import { createError } from "h3";
import { catalogProviderDispatcher } from "~~/backend/lib/catalog-provider";
import { getOrSetCacheValue } from "~~/backend/lib/cache";
import {
  approveChangeRequest,
  createChangeRequest,
  findChangeRequestById,
  listPendingChangeRequests,
  rejectChangeRequest,
} from "~~/backend/lib/m1-change-requests";
import {
  createCatalogProduct,
  findCatalogProductById,
  findCatalogProductBySourceRef,
  listCatalogProducts,
  listCatalogProductsRaw,
  listSellerCatalogProducts,
  setCatalogProductBlocked,
  updateCatalogProduct,
} from "~~/backend/lib/m1-catalog";
import { requireModeratorRole, requireSellerRole } from "~~/backend/lib/m1-auth";
import { notifyModerationDecision } from "~~/backend/lib/notifications";
import { isPrismaPersistence } from "~~/backend/lib/persistence";
import { getPrismaClient } from "~~/backend/lib/persistence/prisma-client";
import {
  sanitizeProductImageUrls,
  syncProductImagesIfPrisma,
} from "~~/backend/lib/product-images";
import { writeAuditLog } from "~~/backend/lib/audit";
import { getWbProductById } from "~~/backend/lib/wb-client";
import { mapWbToCatalog } from "~~/backend/lib/wb-mapper";
import {
  listWbSyncLog,
  syncWbCatalog,
  type ProductSyncLog,
} from "~~/backend/lib/wb-sync-worker";
import type {
  ProductChangeRequestDto,
  ProductChangeRequestModerationDto,
} from "~~/core/contracts/api";

export type { ProductSyncLog } from "~~/backend/lib/wb-sync-worker";

type CatalogMutationActor = {
  id: string;
  roles: string[];
};

type CreateCatalogProductInput = {
  title: string;
  priceMinor: number;
  currency?: "RUB";
  imageUrls?: string[];
};

type UpdateCatalogProductInput = {
  id: string;
  title?: string;
  priceMinor?: number;
  imageUrls?: string[];
};

type CreateChangeRequestInput = {
  productId: string;
  title?: string;
  priceMinor?: number;
};

type RejectChangeRequestInput = {
  reason?: string;
};

type SellerProductImageInput = {
  objectKey: string;
  url: string;
  width?: number | null;
  height?: number | null;
  sortOrder?: number;
};

type WbSyncResponse = {
  summary: { updated: number; skipped: number };
  logs: ProductSyncLog[];
};

function assertProductFound<T>(product: T | null): T {
  if (!product) {
    throw createError({ statusCode: 404, statusMessage: "Product not found" });
  }

  return product;
}

function assertSellerOwnsProduct(actor: CatalogMutationActor, sellerId: string) {
  if (sellerId !== actor.id && !actor.roles.includes("ADMIN")) {
    throw createError({ statusCode: 403, statusMessage: "Forbidden" });
  }
}

function assertPendingChangeRequest(
  request: ProductChangeRequestDto | null,
): ProductChangeRequestDto {
  if (!request) {
    throw createError({
      statusCode: 404,
      statusMessage: "ChangeRequest not found",
    });
  }

  if (request.status !== "PENDING") {
    throw createError({
      statusCode: 422,
      statusMessage: "ChangeRequest is not pending",
    });
  }

  return request;
}

function mapChangeRequestError(error: unknown) {
  const message =
    error instanceof Error ? error.message : "Failed to create change request";
  const statusCode =
    message === "At least one field must be provided" ||
    message === "title must contain at least 2 characters" ||
    message === "priceMinor must be greater than 0"
      ? 422
      : 500;

  throw createError({ statusCode, statusMessage: message });
}

function buildModerationChangeRequests(): ProductChangeRequestModerationDto[] {
  return listPendingChangeRequests().map((request) => {
    const product = findCatalogProductById(request.productId);
    return {
      ...request,
      product,
      diff: {
        title:
          typeof request.patch.title === "string" && product
            ? { from: product.title, to: request.patch.title }
            : null,
        priceMinor:
          typeof request.patch.priceMinor === "number" && product
            ? { from: product.priceMinor, to: request.patch.priceMinor }
            : null,
      },
    };
  });
}

export async function listPublicCatalogProducts(event: unknown) {
  return getOrSetCacheValue(event as never, "catalog:products:active", 60, async () => ({
    items: listCatalogProducts(),
  }));
}

export async function createSellerCatalogProduct(
  event: unknown,
  input: CreateCatalogProductInput,
) {
  const seller = await requireSellerRole(event as never);
  const imageUrls = sanitizeProductImageUrls(input.imageUrls);
  const product = createCatalogProduct({
    id: `prd_${randomUUID()}`,
    sellerId: seller.id,
    title: input.title,
    priceMinor: input.priceMinor,
    imageUrls,
    currency: input.currency ?? "RUB",
  });

  await syncProductImagesIfPrisma(event as never, product.id, imageUrls);

  return { item: product };
}

export async function updateSellerCatalogProduct(
  event: unknown,
  input: UpdateCatalogProductInput,
) {
  const seller = await requireSellerRole(event as never);
  const existing = assertProductFound(findCatalogProductById(input.id));
  assertSellerOwnsProduct(seller, existing.sellerId);

  const imageUrls =
    input.imageUrls !== undefined
      ? sanitizeProductImageUrls(input.imageUrls)
      : undefined;

  const updated = updateCatalogProduct({
    id: input.id,
    title: input.title,
    priceMinor: input.priceMinor,
    imageUrls,
  });

  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: "Product not found" });
  }

  if (imageUrls !== undefined) {
    await syncProductImagesIfPrisma(event as never, input.id, imageUrls);
  }

  return { item: updated };
}

export async function toggleCatalogProductBlocked(
  event: unknown,
  productId: string,
  blocked: boolean,
) {
  const actor = await requireModeratorRole(event as never);
  const updated = setCatalogProductBlocked(productId, blocked);
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: "Product not found" });
  }

  await writeAuditLog(event as never, {
    userId: actor.id,
    action: blocked ? "PRODUCT_BLOCK" : "PRODUCT_UNBLOCK",
    entityType: "PRODUCT",
    entityId: updated.id,
    diff: { status: blocked ? "BLOCKED" : "ACTIVE" },
  });

  return { item: updated };
}

export async function listModerationCatalogProducts(event: unknown) {
  await requireModeratorRole(event as never);
  return { items: listCatalogProductsRaw() };
}

export async function createSellerChangeRequestRecord(
  event: unknown,
  input: CreateChangeRequestInput,
) {
  const seller = await requireSellerRole(event as never);
  const product = assertProductFound(findCatalogProductById(input.productId));
  assertSellerOwnsProduct(seller, product.sellerId);

  try {
    const item = createChangeRequest(seller.id, input.productId, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.priceMinor !== undefined
        ? { priceMinor: input.priceMinor }
        : {}),
    });
    return { item };
  } catch (error) {
    mapChangeRequestError(error);
  }
}

export async function listModerationChangeRequests(event: unknown) {
  await requireModeratorRole(event as never);
  return { items: buildModerationChangeRequests() };
}

export async function approveModerationChangeRequest(
  event: unknown,
  requestId: string,
) {
  const moderator = await requireModeratorRole(event as never);
  const existing = assertPendingChangeRequest(findChangeRequestById(requestId));

  try {
    const result = approveChangeRequest(requestId, moderator.id);
    await notifyModerationDecision(event as never, {
      sellerId: result.request.sellerId,
      changeRequestId: result.request.id,
      productId: result.request.productId,
      decision: "APPROVED",
    });

    return { request: result.request, product: result.product };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to approve change request";
    throw createError({
      statusCode: message === "Version conflict" ? 409 : 500,
      statusMessage: message,
    });
  }
}

export async function rejectModerationChangeRequest(
  event: unknown,
  requestId: string,
  input: RejectChangeRequestInput,
) {
  const moderator = await requireModeratorRole(event as never);
  assertPendingChangeRequest(findChangeRequestById(requestId));

  const request = rejectChangeRequest(requestId, moderator.id, input.reason);
  await notifyModerationDecision(event as never, {
    sellerId: request.sellerId,
    changeRequestId: request.id,
    productId: request.productId,
    decision: "REJECTED",
    reason: input.reason,
  });

  return { request };
}

export async function searchCatalogProducts(event: unknown, query: string) {
  const normalizedQuery = query.toLowerCase();
  return getOrSetCacheValue(
    event as never,
    `catalog:search:${normalizedQuery}`,
    60,
    async () => ({
      items: listCatalogProducts().filter((product) =>
        product.title.toLowerCase().includes(normalizedQuery),
      ),
    }),
  );
}

export async function listSellerProducts(event: unknown) {
  const seller = await requireSellerRole(event as never);
  return { items: listSellerCatalogProducts(seller.id) };
}

export async function addSellerProductImage(
  event: unknown,
  productId: string,
  input: SellerProductImageInput,
) {
  const seller = await requireSellerRole(event as never);
  if (!isPrismaPersistence(event as never)) {
    throw createError({
      statusCode: 501,
      statusMessage:
        "Product images are only supported when persistenceDriver=prisma",
    });
  }

  const prisma = getPrismaClient();
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, sellerId: true },
  });

  if (!product) {
    throw createError({ statusCode: 404, statusMessage: "Product not found" });
  }

  if (product.sellerId !== seller.id) {
    throw createError({ statusCode: 403, statusMessage: "Not allowed" });
  }

  const max = await prisma.productImage.findFirst({
    where: { productId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  const nextOrder = (max?.sortOrder ?? 0) + 1;

  const image = await prisma.productImage.create({
    data: {
      productId,
      objectKey: input.objectKey,
      url: input.url,
      width: input.width ?? null,
      height: input.height ?? null,
      sortOrder: typeof input.sortOrder === "number" ? input.sortOrder : nextOrder,
    },
  });

  return {
    image: {
      id: image.id,
      productId: image.productId,
      objectKey: image.objectKey,
      url: image.url,
      width: image.width,
      height: image.height,
      sortOrder: image.sortOrder,
      createdAt: image.createdAt.toISOString(),
    },
  };
}

export async function searchWbCatalogProducts(event: unknown, query: string) {
  const seller = await requireSellerRole(event as never);
  const provider = catalogProviderDispatcher.getProvider("WB");
  const items = await provider.search(query, seller.id);
  return { items };
}

export async function addWbCatalogProduct(event: unknown, wbProductId: string) {
  const seller = await requireSellerRole(event as never);
  const existing = findCatalogProductBySourceRef(seller.id, "WB", wbProductId);

  if (existing) {
    return { item: existing };
  }

  const wbItem = await getWbProductById(wbProductId);
  if (!wbItem) {
    throw createError({ statusCode: 404, statusMessage: "WB product not found" });
  }

  const mapped = mapWbToCatalog({
    wb: wbItem,
    sellerId: seller.id,
  });
  const item = createCatalogProduct({
    id: mapped.id,
    sellerId: mapped.sellerId,
    title: mapped.title,
    priceMinor: mapped.priceMinor,
    imageUrls: mapped.imageUrls,
    currency: mapped.currency,
    status: mapped.status,
    source: mapped.source,
    sourceRef: mapped.sourceRef,
    category: mapped.category,
  });

  return { item };
}

export async function syncWbCatalogProducts(event: unknown): Promise<WbSyncResponse> {
  await requireSellerRole(event as never);
  const summary = await syncWbCatalog();
  return {
    summary,
    logs: listWbSyncLog(20),
  };
}
