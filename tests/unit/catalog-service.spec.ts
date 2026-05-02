import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getOrSetCacheValue: vi.fn(),
  createChangeRequest: vi.fn(),
  approveChangeRequest: vi.fn(),
  findChangeRequestById: vi.fn(),
  listPendingChangeRequests: vi.fn(),
  rejectChangeRequest: vi.fn(),
  createCatalogProduct: vi.fn(),
  findCatalogProductById: vi.fn(),
  findCatalogProductBySourceRef: vi.fn(),
  listCatalogProducts: vi.fn(),
  listCatalogProductsRaw: vi.fn(),
  listSellerCatalogProducts: vi.fn(),
  setCatalogProductBlocked: vi.fn(),
  updateCatalogProduct: vi.fn(),
  requireModeratorRole: vi.fn(),
  requireSellerRole: vi.fn(),
  notifyModerationDecision: vi.fn(),
  getPrismaClient: vi.fn(),
  sanitizeProductImageUrls: vi.fn(),
  syncProductImagesIfPrisma: vi.fn(),
  writeAuditLog: vi.fn(),
  getWbProductById: vi.fn(),
  mapWbToCatalog: vi.fn(),
  listWbSyncLog: vi.fn(),
  syncWbCatalog: vi.fn(),
  getProvider: vi.fn(),
}));

vi.mock("~~/backend/lib/cache", () => ({
  getOrSetCacheValue: mocks.getOrSetCacheValue,
}));

vi.mock("~~/backend/lib/m1-change-requests", () => ({
  createChangeRequest: mocks.createChangeRequest,
  approveChangeRequest: mocks.approveChangeRequest,
  findChangeRequestById: mocks.findChangeRequestById,
  listPendingChangeRequests: mocks.listPendingChangeRequests,
  rejectChangeRequest: mocks.rejectChangeRequest,
}));

vi.mock("~~/backend/lib/m1-catalog", () => ({
  createCatalogProduct: mocks.createCatalogProduct,
  findCatalogProductById: mocks.findCatalogProductById,
  findCatalogProductBySourceRef: mocks.findCatalogProductBySourceRef,
  listCatalogProducts: mocks.listCatalogProducts,
  listCatalogProductsRaw: mocks.listCatalogProductsRaw,
  listSellerCatalogProducts: mocks.listSellerCatalogProducts,
  setCatalogProductBlocked: mocks.setCatalogProductBlocked,
  updateCatalogProduct: mocks.updateCatalogProduct,
}));

vi.mock("~~/backend/lib/m1-auth", () => ({
  requireModeratorRole: mocks.requireModeratorRole,
  requireSellerRole: mocks.requireSellerRole,
}));

vi.mock("~~/backend/lib/notifications", () => ({
  notifyModerationDecision: mocks.notifyModerationDecision,
}));

vi.mock("~~/backend/lib/persistence/prisma-client", () => ({
  getPrismaClient: mocks.getPrismaClient,
}));

vi.mock("~~/backend/lib/product-images", () => ({
  sanitizeProductImageUrls: mocks.sanitizeProductImageUrls,
  syncProductImagesIfPrisma: mocks.syncProductImagesIfPrisma,
}));

vi.mock("~~/backend/lib/audit", () => ({
  writeAuditLog: mocks.writeAuditLog,
}));

vi.mock("~~/backend/lib/wb-client", () => ({
  getWbProductById: mocks.getWbProductById,
}));

vi.mock("~~/backend/lib/wb-mapper", () => ({
  mapWbToCatalog: mocks.mapWbToCatalog,
}));

vi.mock("~~/backend/lib/wb-sync-worker", () => ({
  listWbSyncLog: mocks.listWbSyncLog,
  syncWbCatalog: mocks.syncWbCatalog,
}));

vi.mock("~~/backend/lib/catalog-provider", () => ({
  catalogProviderDispatcher: {
    getProvider: mocks.getProvider,
  },
}));

describe("catalog service", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) {
      mock.mockReset();
    }

    Reflect.set(globalThis, "useRuntimeConfig", () => ({
      mvp: {
        persistenceDriver: "memory",
      },
    }));
  });

  it("creates seller product with sanitized images and syncs prisma images", async () => {
    const { createSellerCatalogProduct } = await import(
      "../../backend/lib/catalog/service"
    );
    const seller = { id: "seller-1", roles: ["SELLER"] };
    const created = {
      id: "prd_created",
      sellerId: seller.id,
      title: "Seller Product",
      priceMinor: 1200,
      imageUrls: ["https://cdn.example/img.png"],
      currency: "RUB",
    };

    mocks.requireSellerRole.mockResolvedValue(seller);
    mocks.sanitizeProductImageUrls.mockReturnValue(created.imageUrls);
    mocks.createCatalogProduct.mockReturnValue(created);
    mocks.syncProductImagesIfPrisma.mockResolvedValue(undefined);

    const result = await createSellerCatalogProduct(
      { req: "event" },
      {
        title: "Seller Product",
        priceMinor: 1200,
        imageUrls: ["https://cdn.example/img.png", " "],
      },
    );

    expect(result).toEqual({ item: created });
    expect(mocks.createCatalogProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        id: expect.stringMatching(/^prd_/),
        sellerId: seller.id,
        title: "Seller Product",
        priceMinor: 1200,
        imageUrls: created.imageUrls,
        currency: "RUB",
      }),
    );
    expect(mocks.syncProductImagesIfPrisma).toHaveBeenCalledWith(
      { req: "event" },
      created.id,
      created.imageUrls,
    );
  });

  it("rejects seller update for foreign product", async () => {
    const { updateSellerCatalogProduct } = await import(
      "../../backend/lib/catalog/service"
    );

    mocks.requireSellerRole.mockResolvedValue({
      id: "seller-1",
      roles: ["SELLER"],
    });
    mocks.findCatalogProductById.mockReturnValue({
      id: "prd-1",
      sellerId: "seller-2",
      title: "Other product",
      priceMinor: 1000,
      imageUrls: [],
      currency: "RUB",
      status: "ACTIVE",
      source: "LOCAL",
      version: 1,
      createdAt: "2026-03-27T00:00:00.000Z",
      updatedAt: "2026-03-27T00:00:00.000Z",
    });

    await expect(
      updateSellerCatalogProduct({}, { id: "prd-1", title: "Updated" }),
    ).rejects.toMatchObject({
      statusCode: 403,
      statusMessage: "Forbidden",
    });

    expect(mocks.updateCatalogProduct).not.toHaveBeenCalled();
  });

  it("returns existing WB product without duplicate fetch", async () => {
    const { addWbCatalogProduct } = await import(
      "../../backend/lib/catalog/service"
    );
    const existing = {
      id: "prd-wb-1",
      sellerId: "seller-1",
      title: "Existing WB",
      priceMinor: 2200,
      imageUrls: [],
      currency: "RUB",
      status: "ACTIVE",
      source: "WB",
      sourceRef: "1001",
      version: 1,
      createdAt: "2026-03-27T00:00:00.000Z",
      updatedAt: "2026-03-27T00:00:00.000Z",
    };

    mocks.requireSellerRole.mockResolvedValue({
      id: "seller-1",
      roles: ["SELLER"],
    });
    mocks.findCatalogProductBySourceRef.mockReturnValue(existing);

    const result = await addWbCatalogProduct({}, "1001");

    expect(result).toEqual({ item: existing });
    expect(mocks.getWbProductById).not.toHaveBeenCalled();
    expect(mocks.createCatalogProduct).not.toHaveBeenCalled();
  });

  it("maps and creates WB product when sourceRef is absent", async () => {
    const { addWbCatalogProduct } = await import(
      "../../backend/lib/catalog/service"
    );
    const mapped = {
      id: "prd-wb-2",
      sellerId: "seller-1",
      title: "WB Headphones",
      priceMinor: 3100,
      imageUrls: ["https://cdn.example/wb.png"],
      currency: "RUB",
      status: "ACTIVE",
      source: "WB",
      sourceRef: "1002",
      category: "Audio",
    };

    mocks.requireSellerRole.mockResolvedValue({
      id: "seller-1",
      roles: ["SELLER"],
    });
    mocks.findCatalogProductBySourceRef.mockReturnValue(null);
    mocks.getWbProductById.mockResolvedValue({ id: "1002", name: "WB raw" });
    mocks.mapWbToCatalog.mockReturnValue(mapped);
    mocks.createCatalogProduct.mockReturnValue({
      ...mapped,
      version: 1,
      createdAt: "2026-03-27T00:00:00.000Z",
      updatedAt: "2026-03-27T00:00:00.000Z",
    });

    const result = await addWbCatalogProduct({}, "1002");

    expect(mocks.getWbProductById).toHaveBeenCalledWith("1002");
    expect(mocks.mapWbToCatalog).toHaveBeenCalledWith({
      wb: { id: "1002", name: "WB raw" },
      sellerId: "seller-1",
    });
    expect(mocks.createCatalogProduct).toHaveBeenCalledWith(mapped);
    expect(result.item.source).toBe("WB");
  });

  it("approves moderation change request and sends notification", async () => {
    const { approveModerationChangeRequest } = await import(
      "../../backend/lib/catalog/service"
    );
    const request = {
      id: "cr-1",
      sellerId: "seller-1",
      productId: "prd-1",
      status: "PENDING",
    };
    const product = { id: "prd-1", title: "Updated Product" };

    mocks.requireModeratorRole.mockResolvedValue({
      id: "mod-1",
      roles: ["MODERATOR"],
    });
    mocks.findChangeRequestById.mockReturnValue(request);
    mocks.approveChangeRequest.mockReturnValue({ request, product });
    mocks.notifyModerationDecision.mockResolvedValue(undefined);

    const result = await approveModerationChangeRequest({}, "cr-1");

    expect(result).toEqual({ request, product });
    expect(mocks.notifyModerationDecision).toHaveBeenCalledWith(
      {},
      {
        sellerId: "seller-1",
        changeRequestId: "cr-1",
        productId: "prd-1",
        decision: "APPROVED",
      },
    );
  });

  it("adds seller product image in prisma mode with next sort order", async () => {
    const { addSellerProductImage } = await import(
      "../../backend/lib/catalog/service"
    );
    const prisma = {
      product: {
        findUnique: vi.fn().mockResolvedValue({
          id: "prd-1",
          sellerId: "seller-1",
        }),
      },
      productImage: {
        findFirst: vi.fn().mockResolvedValue({ sortOrder: 4 }),
        create: vi.fn().mockResolvedValue({
          id: "img-1",
          productId: "prd-1",
          objectKey: "uploads/original.webp",
          url: "https://cdn.example/original.webp",
          width: 1200,
          height: 800,
          sortOrder: 5,
          createdAt: new Date("2026-03-28T00:00:00.000Z"),
        }),
      },
    };

    Reflect.set(globalThis, "useRuntimeConfig", () => ({
      mvp: {
        persistenceDriver: "prisma",
      },
    }));
    mocks.requireSellerRole.mockResolvedValue({
      id: "seller-1",
      roles: ["SELLER"],
    });
    mocks.getPrismaClient.mockReturnValue(prisma);

    const result = await addSellerProductImage({}, "prd-1", {
      objectKey: "uploads/original.webp",
      url: "https://cdn.example/original.webp",
      width: 1200,
      height: 800,
    });

    expect(prisma.product.findUnique).toHaveBeenCalledWith({
      where: { id: "prd-1" },
      select: { id: true, sellerId: true },
    });
    expect(prisma.productImage.create).toHaveBeenCalledWith({
      data: {
        productId: "prd-1",
        objectKey: "uploads/original.webp",
        url: "https://cdn.example/original.webp",
        width: 1200,
        height: 800,
        sortOrder: 5,
      },
    });
    expect(result).toEqual({
      image: {
        id: "img-1",
        productId: "prd-1",
        objectKey: "uploads/original.webp",
        url: "https://cdn.example/original.webp",
        width: 1200,
        height: 800,
        sortOrder: 5,
        createdAt: "2026-03-28T00:00:00.000Z",
      },
    });
  });

  it("rejects seller product image upload outside prisma mode", async () => {
    const { addSellerProductImage } = await import(
      "../../backend/lib/catalog/service"
    );

    mocks.requireSellerRole.mockResolvedValue({
      id: "seller-1",
      roles: ["SELLER"],
    });

    await expect(
      addSellerProductImage({}, "prd-1", {
        objectKey: "uploads/original.webp",
        url: "https://cdn.example/original.webp",
      }),
    ).rejects.toMatchObject({
      statusCode: 501,
      statusMessage:
        "Product images are only supported when persistenceDriver=prisma",
    });

    expect(mocks.getPrismaClient).not.toHaveBeenCalled();
  });

  it("syncs wb catalog and returns recent logs", async () => {
    const { syncWbCatalogProducts } = await import(
      "../../backend/lib/catalog/service"
    );
    const logs = [
      {
        productId: "prd-wb-1",
        sellerId: "seller-1",
        status: "updated",
        message: "WB sync applied",
        createdAt: "2026-03-28T00:00:00.000Z",
      },
    ];

    mocks.requireSellerRole.mockResolvedValue({
      id: "seller-1",
      roles: ["SELLER"],
    });
    mocks.syncWbCatalog.mockResolvedValue({
      updated: 2,
      skipped: 1,
    });
    mocks.listWbSyncLog.mockReturnValue(logs);

    const result = await syncWbCatalogProducts({});

    expect(mocks.syncWbCatalog).toHaveBeenCalledTimes(1);
    expect(mocks.listWbSyncLog).toHaveBeenCalledWith(20);
    expect(result).toEqual({
      summary: { updated: 2, skipped: 1 },
      logs,
    });
  });
});
