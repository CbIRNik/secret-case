import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPersistenceRepositoryMock } from "./helpers/persistence-repository";

const mocks = vi.hoisted(() => ({
  trackAbEvent: vi.fn(),
  validatePromoCode: vi.fn(),
  getPaymentProvider: vi.fn(),
  mapPaymentStatusToTopupStatus: vi.fn(),
  commitTopupWithPushNotification: vi.fn(),
}));

vi.mock("~~/backend/lib/ab/tracking", () => ({
  trackAbEvent: mocks.trackAbEvent,
}));

vi.mock("~~/backend/lib/m1-discounts", () => ({
  validatePromoCode: mocks.validatePromoCode,
}));

vi.mock("~~/backend/lib/payments", () => ({
  getPaymentProvider: mocks.getPaymentProvider,
  mapPaymentStatusToTopupStatus: mocks.mapPaymentStatusToTopupStatus,
}));

vi.mock("~~/backend/lib/payments/topup-success", () => ({
  commitTopupWithPushNotification: mocks.commitTopupWithPushNotification,
}));

describe("wallet payments service", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) {
      mock.mockReset();
    }

    Reflect.set(globalThis, "useRuntimeConfig", () => ({
      mvp: {
        walletBerriesRate: "10",
        topupLimitsEnabled: "false",
        topupMinMoneyMinor: "1000",
        topupMaxMoneyMinor: "100000",
        topupDailyLimitMoneyMinor: "5000",
        topupMonthlyLimitMoneyMinor: "20000",
      },
    }));
  });

  it("paginates wallet ledger by cursor", async () => {
    const { listWalletLedgerPage } = await import(
      "../../backend/lib/wallet-payments/service"
    );
    const repository = createPersistenceRepositoryMock({
      listWalletEntries: vi.fn().mockResolvedValue([
        { id: "entry-1", amountBerries: 1 },
        { id: "entry-2", amountBerries: 2 },
        { id: "entry-3", amountBerries: 3 },
      ]),
    });

    const result = await listWalletLedgerPage({
      repository,
      userId: "buyer-1",
      limit: 2,
      cursor: "entry-1",
    });

    expect(result).toEqual({
      items: [
        { id: "entry-2", amountBerries: 2 },
        { id: "entry-3", amountBerries: 3 },
      ],
      nextCursor: "entry-3",
    });
  });

  it("creates topup through provider and tracks ab event", async () => {
    const { createTopupFlow } = await import(
      "../../backend/lib/wallet-payments/service"
    );
    const provider = {
      name: "mock",
      createPayment: vi.fn().mockResolvedValue({
        id: "pi-1",
        provider: "mock",
        status: "requires_confirmation",
      }),
    };
    const repository = createPersistenceRepositoryMock({
      sumUserTopupsAmountMoneyMinor: vi.fn().mockResolvedValue(0),
      createTopup: vi.fn().mockResolvedValue({
        id: "topup-1",
        userId: "buyer-1",
        amountMoneyMinor: 1500,
        currency: "RUB",
        provider: "mock",
        status: "CREATED",
      }),
      setTopupPaymentContext: vi.fn().mockResolvedValue({
        id: "topup-1",
        userId: "buyer-1",
        amountMoneyMinor: 1500,
        currency: "RUB",
        provider: "mock",
        providerPaymentId: "pi-1",
        status: "PENDING",
      }),
    });

    mocks.getPaymentProvider.mockReturnValue(provider);
    mocks.mapPaymentStatusToTopupStatus.mockReturnValue("PENDING");
    mocks.trackAbEvent.mockResolvedValue(undefined);

    const result = await createTopupFlow({
      event: {} as never,
      repository,
      userId: "buyer-1",
      input: { amountMoneyMinor: 1500, currency: "RUB" },
      idempotencyKey: "idem-topup-1",
    });

    expect(provider.createPayment).toHaveBeenCalledWith({
      topupId: "topup-1",
      amountMoneyMinor: 1500,
      currency: "RUB",
      metadata: { userId: "buyer-1" },
    });
    expect(result).toEqual({
      topup: expect.objectContaining({
        id: "topup-1",
        providerPaymentId: "pi-1",
        status: "PENDING",
      }),
      paymentIntent: {
        id: "pi-1",
        provider: "mock",
        status: "requires_confirmation",
      },
    });
    expect(mocks.trackAbEvent).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        eventTypeKey: "wallet_topup",
        userId: "buyer-1",
      }),
    );
  });

  it("rejects topup when daily limit is exceeded", async () => {
    const { createTopupFlow } = await import(
      "../../backend/lib/wallet-payments/service"
    );
    const provider = {
      name: "mock",
      createPayment: vi.fn(),
    };
    const repository = createPersistenceRepositoryMock({
      sumUserTopupsAmountMoneyMinor: vi.fn().mockResolvedValue(4900),
    });

    Reflect.set(globalThis, "useRuntimeConfig", () => ({
      mvp: {
        walletBerriesRate: "10",
        topupLimitsEnabled: "true",
        topupMinMoneyMinor: "1000",
        topupMaxMoneyMinor: "100000",
        topupDailyLimitMoneyMinor: "5000",
        topupMonthlyLimitMoneyMinor: "20000",
      },
    }));
    mocks.getPaymentProvider.mockReturnValue(provider);

    await expect(
      createTopupFlow({
        event: {} as never,
        repository,
        userId: "buyer-1",
        input: { amountMoneyMinor: 1200, currency: "RUB" },
        idempotencyKey: "idem-limit-1",
      }),
    ).rejects.toMatchObject({
      statusCode: 422,
      statusMessage: "Daily topup limit exceeded (5000)",
    });

    expect(provider.createPayment).not.toHaveBeenCalled();
  });

  it("returns failed topup confirmation without committing wallet credit", async () => {
    const { confirmTopupFlow } = await import(
      "../../backend/lib/wallet-payments/service"
    );
    const repository = createPersistenceRepositoryMock({
      findTopup: vi.fn().mockResolvedValue({
        id: "topup-2",
        userId: "buyer-1",
        provider: "mock",
        providerPaymentId: "pi-2",
        status: "PENDING",
      }),
      updateTopupStatus: vi.fn().mockResolvedValue({
        id: "topup-2",
        userId: "buyer-1",
        provider: "mock",
        providerPaymentId: "pi-2",
        status: "FAILED",
      }),
      getWallet: vi.fn().mockResolvedValue({
        balanceBerries: 10,
        holdBerries: 0,
      }),
    });

    mocks.getPaymentProvider.mockReturnValue({
      name: "mock",
      confirmPayment: vi.fn().mockResolvedValue("failed"),
    });
    mocks.mapPaymentStatusToTopupStatus.mockReturnValue("FAILED");

    const result = await confirmTopupFlow({
      event: {} as never,
      repository,
      userId: "buyer-1",
      topupId: "topup-2",
    });

    expect(result).toEqual({
      topup: expect.objectContaining({
        id: "topup-2",
        status: "FAILED",
      }),
      wallet: {
        balanceBerries: 10,
        holdBerries: 0,
      },
    });
    expect(mocks.commitTopupWithPushNotification).not.toHaveBeenCalled();
  });

  it("validates promo code with normalized berries and tracks event", async () => {
    const { validatePromoForUser } = await import(
      "../../backend/lib/wallet-payments/service"
    );
    const repository = createPersistenceRepositoryMock();

    mocks.validatePromoCode.mockResolvedValue({
      code: "PROMO10",
      discountBerries: 0.35,
    });
    mocks.trackAbEvent.mockResolvedValue(undefined);

    const result = await validatePromoForUser({
      event: {} as never,
      repository,
      userId: "buyer-1",
      code: "PROMO10",
      baseBerries: 1.234,
    });

    expect(result).toEqual({
      code: "PROMO10",
      discountBerries: 0.35,
    });
    expect(mocks.validatePromoCode).toHaveBeenCalledWith({
      repository,
      code: "PROMO10",
      baseBerries: 1.23,
    });
    expect(mocks.trackAbEvent).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        eventTypeKey: "promo_applied",
        userId: "buyer-1",
        props: expect.objectContaining({
          code: "PROMO10",
          baseBerries: 1.23,
        }),
      }),
    );
  });
});
