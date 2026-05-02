import type { PersistenceRepository } from "../../../backend/lib/persistence/contract";

const notImplemented = async (): Promise<never> => {
  throw new Error("Persistence repository mock method is not implemented for this test");
};

export function createPersistenceRepositoryMock(
  overrides: Partial<PersistenceRepository> = {},
): PersistenceRepository {
  return {
    createUser: notImplemented,
    findUserById: notImplemented,
    findUserByEmail: notImplemented,
    listUsers: notImplemented,
    blockUser: notImplemented,
    createSession: notImplemented,
    findSession: notImplemented,
    getWallet: notImplemented,
    listWalletEntries: notImplemented,
    pushWalletEntry: notImplemented,
    createTopup: notImplemented,
    findTopup: notImplemented,
    commitTopup: notImplemented,
    setTopupPaymentContext: notImplemented,
    updateTopupStatus: notImplemented,
    listUserTopups: notImplemented,
    sumUserTopupsAmountMoneyMinor: notImplemented,
    listStaleTopups: notImplemented,
    getIdempotency: notImplemented,
    saveIdempotency: notImplemented,
    pushSpin: notImplemented,
    listSpins: notImplemented,
    getSpinById: notImplemented,
    findPromoByCode: notImplemented,
    incrementPromoUses: notImplemented,
    findGiftByCode: notImplemented,
    createGiftCode: notImplemented,
    hasGiftRedemption: notImplemented,
    markGiftRedeemed: notImplemented,
    createNotification: notImplemented,
    listNotifications: notImplemented,
    markNotificationAsRead: notImplemented,
    markAllNotificationsAsRead: notImplemented,
    getUnreadNotificationsCount: notImplemented,
    getNotificationsCount: notImplemented,
    createAuditLog: notImplemented,
    ...overrides,
  };
}
