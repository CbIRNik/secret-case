import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPersistenceRepositoryMock } from "./helpers/persistence-repository";

const mocks = vi.hoisted(() => ({
  trackAbEvent: vi.fn(),
  consumeDiscounts: vi.fn(),
  evaluateDiscount: vi.fn(),
  executeSpin: vi.fn(),
  getUserSpinById: vi.fn(),
  getUserSpinHistory: vi.fn(),
  quoteSpin: vi.fn(),
  notifySpinResult: vi.fn(),
}));

vi.mock("~~/backend/lib/ab/tracking", () => ({
  trackAbEvent: mocks.trackAbEvent,
}));

vi.mock("~~/backend/lib/m1-discounts", () => ({
  consumeDiscounts: mocks.consumeDiscounts,
  evaluateDiscount: mocks.evaluateDiscount,
}));

vi.mock("~~/backend/lib/m1-spin", () => ({
  executeSpin: mocks.executeSpin,
  getUserSpinById: mocks.getUserSpinById,
  getUserSpinHistory: mocks.getUserSpinHistory,
  quoteSpin: mocks.quoteSpin,
}));

vi.mock("~~/backend/lib/notifications", () => ({
  notifySpinResult: mocks.notifySpinResult,
}));

describe("spins service", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) {
      mock.mockReset();
    }

    Reflect.set(globalThis, "useRuntimeConfig", () => ({
      mvp: {
        walletBerriesRate: "10",
        spinCaseCommissionBerries: "2",
      },
    }));
  });

  it("builds spin quote with resolved promo code and discount", async () => {
    const { buildSpinQuote } = await import("../../backend/lib/spins/service");
    const repository = createPersistenceRepositoryMock({
      findPromoByCode: vi.fn().mockResolvedValue({ code: "PROMO10" }),
      findGiftByCode: vi.fn().mockResolvedValue(null),
    });

    mocks.quoteSpin
      .mockReturnValueOnce({
        finalPriceBerries: 2.8,
      })
      .mockReturnValueOnce({
        finalPriceBerries: 2.1,
        appliedPromoCode: "PROMO10",
        appliedGiftCode: null,
      });
    mocks.evaluateDiscount.mockResolvedValue({
      discountBerries: 0.7,
      appliedPromoCode: "PROMO10",
      appliedGiftCode: null,
    });

    const result = await buildSpinQuote({
      event: {} as never,
      repository,
      userId: "buyer-1",
      input: {
        productIds: ["prd-1", "prd-2"],
        code: "PROMO10",
      },
    });

    expect(mocks.evaluateDiscount).toHaveBeenCalledWith({
      repository,
      userId: "buyer-1",
      baseBerries: 2.8,
      promoCode: "PROMO10",
      giftCode: undefined,
    });
    expect(mocks.quoteSpin).toHaveBeenLastCalledWith({
      productIds: ["prd-1", "prd-2"],
      excludedProductIds: [],
      rublesPerBerry: 10,
      commissionBerries: 2,
      discountBerries: 0.7,
      appliedPromoCode: "PROMO10",
      appliedGiftCode: null,
    });
    expect(result).toEqual({
      finalPriceBerries: 2.1,
      appliedPromoCode: "PROMO10",
      appliedGiftCode: null,
    });
  });

  it("executes spin flow and tracks spin and promo events", async () => {
    const { executeSpinFlow } = await import("../../backend/lib/spins/service");
    const repository = createPersistenceRepositoryMock({
      findPromoByCode: vi.fn().mockResolvedValue({ code: "PROMO10" }),
      findGiftByCode: vi.fn().mockResolvedValue(null),
    });

    mocks.quoteSpin.mockReturnValue({
      finalPriceBerries: 3.4,
    });
    mocks.evaluateDiscount.mockResolvedValue({
      discountBerries: 0.4,
      appliedPromoCode: "PROMO10",
      appliedGiftCode: null,
    });
    mocks.executeSpin.mockResolvedValue({
      id: "spin-1",
      oddsN: 2,
      finalPriceBerries: 3,
      winningItem: { title: "Prize 1" },
    });
    mocks.consumeDiscounts.mockResolvedValue(undefined);
    mocks.notifySpinResult.mockResolvedValue(undefined);
    mocks.trackAbEvent.mockResolvedValue(undefined);

    const result = await executeSpinFlow({
      event: {} as never,
      repository,
      userId: "buyer-1",
      input: {
        productIds: ["prd-1", "prd-2"],
        code: "PROMO10",
        quoteToken: "quote-token-1",
      },
      idempotencyKey: "idem-spin-1",
    });

    expect(mocks.executeSpin).toHaveBeenCalledWith({
      repository,
      userId: "buyer-1",
      productIds: ["prd-1", "prd-2"],
      excludedProductIds: [],
      rublesPerBerry: 10,
      commissionBerries: 2,
      discountBerries: 0.4,
      appliedPromoCode: "PROMO10",
      appliedGiftCode: null,
      idempotencyKey: "idem-spin-1",
      quoteToken: "quote-token-1",
    });
    expect(mocks.consumeDiscounts).toHaveBeenCalledWith({
      repository,
      userId: "buyer-1",
      promoCode: "PROMO10",
      giftCode: undefined,
    });
    expect(mocks.notifySpinResult).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        userId: "buyer-1",
        spinId: "spin-1",
      }),
    );
    expect(mocks.trackAbEvent).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      spin: {
        id: "spin-1",
        oddsN: 2,
        finalPriceBerries: 3,
        winningItem: { title: "Prize 1" },
      },
      discount: {
        discountBerries: 0.4,
        appliedPromoCode: "PROMO10",
        appliedGiftCode: null,
      },
      animation: {
        status: "done",
        durationMs: 800,
      },
    });
  });

  it("paginates user spin history", async () => {
    const { listUserSpinHistoryPage } = await import(
      "../../backend/lib/spins/service"
    );
    const repository = createPersistenceRepositoryMock();

    mocks.getUserSpinHistory.mockResolvedValue([
      { id: "spin-1" },
      { id: "spin-2" },
      { id: "spin-3" },
      { id: "spin-4" },
    ]);

    const result = await listUserSpinHistoryPage({
      repository,
      userId: "buyer-1",
      page: 2,
      pageSize: 2,
    });

    expect(result).toEqual({
      items: [{ id: "spin-3" }, { id: "spin-4" }],
      meta: {
        page: 2,
        pageSize: 2,
        total: 4,
        hasMore: false,
      },
    });
  });
});
