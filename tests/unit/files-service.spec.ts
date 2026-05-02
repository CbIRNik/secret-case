import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readFile: vi.fn(),
  requireSellerRole: vi.fn(),
  getCurrentUser: vi.fn(),
  processImageVariants: vi.fn(),
  getStorageAdapter: vi.fn(),
  getStorageBaseDir: vi.fn(),
  getAbFlagsAdapter: vi.fn(),
  trackAbExposure: vi.fn(),
}));

vi.mock("node:fs/promises", () => ({
  readFile: mocks.readFile,
}));

vi.mock("~~/backend/lib/m1-auth", () => ({
  requireSellerRole: mocks.requireSellerRole,
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("~~/backend/lib/storage/image-processor", () => ({
  processImageVariants: mocks.processImageVariants,
}));

vi.mock("~~/backend/lib/storage", () => ({
  getStorageAdapter: mocks.getStorageAdapter,
  getStorageBaseDir: mocks.getStorageBaseDir,
}));

vi.mock("~~/backend/lib/ab", () => ({
  getAbFlagsAdapter: mocks.getAbFlagsAdapter,
}));

vi.mock("~~/backend/lib/ab/tracking", () => ({
  trackAbExposure: mocks.trackAbExposure,
}));

describe("files service", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) {
      mock.mockReset();
    }

    Reflect.set(globalThis, "useRuntimeConfig", () => ({
      mvp: {
        storageProvider: "local",
      },
    }));
  });

  it("uploads seller image and returns generated variants", async () => {
    const { uploadSellerImageFile } = await import("../../backend/lib/files/service");
    const upload = vi
      .fn()
      .mockResolvedValueOnce({
        key: "uploads/original.png",
        url: "https://cdn.example/original.png",
        contentType: "image/png",
        size: 1200,
      })
      .mockResolvedValueOnce({
        key: "uploads/thumb.webp",
        url: "https://cdn.example/thumb.webp",
        contentType: "image/webp",
        size: 300,
      })
      .mockResolvedValueOnce({
        key: "uploads/medium.webp",
        url: "https://cdn.example/medium.webp",
        contentType: "image/webp",
        size: 600,
      });

    mocks.requireSellerRole.mockResolvedValue({
      id: "seller-1",
      roles: ["SELLER"],
    });
    mocks.processImageVariants.mockResolvedValue({
      original: {
        body: Buffer.from("original"),
        contentType: "image/png",
        width: 1200,
        height: 800,
      },
      thumb: {
        body: Buffer.from("thumb"),
        contentType: "image/webp",
        width: 200,
        height: 133,
      },
      medium: {
        body: Buffer.from("medium"),
        contentType: "image/webp",
        width: 600,
        height: 400,
      },
    });
    mocks.getStorageAdapter.mockReturnValue({ upload });

    const file = new File(["image"], "Promo Banner.PNG", {
      type: "image/png",
    });
    const result = await uploadSellerImageFile({} as never, file);

    expect(upload).toHaveBeenCalledTimes(3);
    expect(upload).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        key: expect.stringMatching(/^uploads\/\d+-.*-promo_banner\.png$/),
        contentType: "image/png",
      }),
    );
    expect(upload).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        key: expect.stringMatching(/^uploads\/\d+-.*-promo_banner-thumb\.webp$/),
        contentType: "image/webp",
      }),
    );
    expect(upload).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        key: expect.stringMatching(/^uploads\/\d+-.*-promo_banner-medium\.webp$/),
        contentType: "image/webp",
      }),
    );
    expect(result).toEqual({
      file: {
        key: "uploads/original.png",
        url: "https://cdn.example/original.png",
        contentType: "image/png",
        size: 1200,
        width: 1200,
        height: 800,
        variants: {
          thumb: {
            key: "uploads/thumb.webp",
            url: "https://cdn.example/thumb.webp",
            contentType: "image/webp",
            size: 300,
            width: 200,
            height: 133,
          },
          medium: {
            key: "uploads/medium.webp",
            url: "https://cdn.example/medium.webp",
            contentType: "image/webp",
            size: 600,
            width: 600,
            height: 400,
          },
        },
      },
    });
  });

  it("rejects invalid local storage keys before touching disk", async () => {
    const { readLocalStorageFile } = await import("../../backend/lib/files/service");

    await expect(
      readLocalStorageFile({} as never, "../secrets.json"),
    ).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: "Invalid file key",
    });

    expect(mocks.readFile).not.toHaveBeenCalled();
  });

  it("loads ab flags and tracks exposures for authenticated users", async () => {
    const { getAbFlagsResponse, parseAbFlagKeys } = await import(
      "../../backend/lib/files/service"
    );
    const adapter = {
      getFlags: vi.fn().mockResolvedValue({
        spin_cta_variant: "flash",
        promo_badge_variant: "hot",
      }),
    };

    mocks.getAbFlagsAdapter.mockReturnValue(adapter);
    mocks.getCurrentUser.mockResolvedValue({ id: "user-1" });
    mocks.trackAbExposure.mockResolvedValue(undefined);

    const result = await getAbFlagsResponse(
      {} as never,
      parseAbFlagKeys(["spin_cta_variant,promo_badge_variant"]),
    );

    expect(adapter.getFlags).toHaveBeenCalledWith({
      userId: "user-1",
      keys: ["spin_cta_variant", "promo_badge_variant"],
    });
    expect(mocks.trackAbExposure).toHaveBeenNthCalledWith(1, {} as never, {
      flagKey: "spin_cta_variant",
      userId: "user-1",
    });
    expect(mocks.trackAbExposure).toHaveBeenNthCalledWith(2, {} as never, {
      flagKey: "promo_badge_variant",
      userId: "user-1",
    });
    expect(result).toEqual({
      flags: {
        spin_cta_variant: "flash",
        promo_badge_variant: "hot",
      },
    });
  });
});
