import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPersistenceRepositoryMock } from "./helpers/persistence-repository";

const mocks = vi.hoisted(() => ({
  trackAbEvent: vi.fn(),
  requireAntiFraudPass: vi.fn(),
  withIdempotency: vi.fn(),
  createGiftCode: vi.fn(),
  redeemGiftCode: vi.fn(),
  notifyGiftRedeemed: vi.fn(),
}));

vi.mock("~~/backend/lib/ab/tracking", () => ({
  trackAbEvent: mocks.trackAbEvent,
}));

vi.mock("~~/backend/lib/anti-fraud", () => ({
  requireAntiFraudPass: mocks.requireAntiFraudPass,
}));

vi.mock("~~/backend/lib/critical/idempotency", () => ({
  withIdempotency: mocks.withIdempotency,
}));

vi.mock("~~/backend/lib/m1-discounts", () => ({
  createGiftCode: mocks.createGiftCode,
  redeemGiftCode: mocks.redeemGiftCode,
}));

vi.mock("~~/backend/lib/notifications", () => ({
  notifyGiftRedeemed: mocks.notifyGiftRedeemed,
}));

describe("gifts notifications service", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) {
      mock.mockReset();
    }
  });

  it("redeems gift through idempotent flow with anti-fraud, ab tracking and notification", async () => {
    const { redeemGiftCodeFlow } = await import(
      "../../backend/lib/gifts-notifications/service"
    );
    const repository = createPersistenceRepositoryMock();
    const redeemed = {
      code: "GIFT-123",
      discountBerries: 15.25,
      remainingUses: 4,
      expiresAt: "2026-03-29T00:00:00.000Z",
    };

    mocks.withIdempotency.mockImplementation(async (_event, _repository, params) => ({
      idempotencyKey: "idem-1",
      cached: false,
      response: await params.run({ idempotencyKey: "idem-1" }),
    }));
    mocks.requireAntiFraudPass.mockResolvedValue(undefined);
    mocks.redeemGiftCode.mockResolvedValue(redeemed);
    mocks.trackAbEvent.mockResolvedValue(undefined);
    mocks.notifyGiftRedeemed.mockResolvedValue(undefined);

    const result = await redeemGiftCodeFlow({
      event: {} as never,
      repository,
      userId: "buyer-1",
      code: "gift-123",
    });

    expect(mocks.withIdempotency).toHaveBeenCalledTimes(1);
    expect(mocks.requireAntiFraudPass).toHaveBeenCalledWith({} as never, {
      action: "GIFT_REDEEM",
      userId: "buyer-1",
    });
    expect(mocks.redeemGiftCode).toHaveBeenCalledWith({
      repository,
      userId: "buyer-1",
      code: "gift-123",
    });
    expect(mocks.trackAbEvent).toHaveBeenCalledWith({} as never, {
      eventTypeKey: "gift_redeemed",
      userId: "buyer-1",
      props: {
        code: "GIFT-123",
        discountBerries: 15.25,
      },
    });
    expect(mocks.notifyGiftRedeemed).toHaveBeenCalledWith({} as never, {
      userId: "buyer-1",
      code: "GIFT-123",
      discountBerries: 15.25,
      expiresAt: "2026-03-29T00:00:00.000Z",
    });
    expect(result).toEqual(redeemed);
  });

  it("normalizes issued gift discount and delegates to discount service", async () => {
    const { issueGiftCodeFlow } = await import(
      "../../backend/lib/gifts-notifications/service"
    );
    const repository = createPersistenceRepositoryMock();
    const created = {
      code: "GIFT-NEW",
      issuerId: "seller-1",
      discountBerries: 10.13,
      maxUses: 5,
      expiresAt: null,
    };

    mocks.createGiftCode.mockResolvedValue(created);

    const result = await issueGiftCodeFlow({
      repository,
      issuerId: "seller-1",
      maxUses: 5,
      discountBerries: 10.126,
      ttlHours: 24,
    });

    expect(mocks.createGiftCode).toHaveBeenCalledWith({
      repository,
      issuerId: "seller-1",
      maxUses: 5,
      discountBerries: 10.13,
      ttlHours: 24,
    });
    expect(result).toEqual(created);
  });

  it("paginates notifications and clamps page size", async () => {
    const { listNotificationsPage } = await import(
      "../../backend/lib/gifts-notifications/service"
    );
    const repository = createPersistenceRepositoryMock({
      listNotifications: vi.fn().mockResolvedValue([
        { id: "ntf-1", title: "First" },
        { id: "ntf-2", title: "Second" },
      ]),
      getUnreadNotificationsCount: vi.fn().mockResolvedValue(7),
      getNotificationsCount: vi.fn().mockResolvedValue(23),
    });

    const result = await listNotificationsPage({
      repository,
      userId: "user-1",
      query: {
        unreadOnly: "true",
        page: 2,
        pageSize: 999,
      },
    });

    expect(repository.listNotifications).toHaveBeenCalledWith("user-1", {
      unreadOnly: true,
      limit: 50,
      offset: 50,
    });
    expect(result).toEqual({
      items: [
        { id: "ntf-1", title: "First" },
        { id: "ntf-2", title: "Second" },
      ],
      unreadCount: 7,
      total: 23,
      page: 2,
      pageSize: 50,
    });
  });

  it("throws not found when notification mark-read misses", async () => {
    const { markNotificationReadFlow } = await import(
      "../../backend/lib/gifts-notifications/service"
    );
    const repository = createPersistenceRepositoryMock({
      markNotificationAsRead: vi.fn().mockResolvedValue(null),
    });

    await expect(
      markNotificationReadFlow({
        repository,
        userId: "user-1",
        notificationId: "missing",
      }),
    ).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: "Notification not found",
    });
  });
});
