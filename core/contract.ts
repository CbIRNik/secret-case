import type {
  ICoreApi,
} from "./api/contract";
import type {
  useAbFlagsStore,
  useCatalogStore,
  useGiftCodesStore,
  useGroupDrawStore,
  useModerationCatalogStore,
  useNotificationsStore,
  useSellerCatalogStore,
  useSessionStore,
  useSpinComposerStore,
  useSpinHistoryStore,
} from "./stores";
import type { getAuthClient, IABTestService } from "./services";

export interface ICoreRegistry {
  readonly api: ICoreApi;
  readonly stores: {
    session: typeof useSessionStore;
    spinComposer: typeof useSpinComposerStore;
    spinHistory: typeof useSpinHistoryStore;
    giftCodes: typeof useGiftCodesStore;
    groupDraws: typeof useGroupDrawStore;
    notifications: typeof useNotificationsStore;
    abFlags: typeof useAbFlagsStore;
    catalog: typeof useCatalogStore;
    sellerCatalog: typeof useSellerCatalogStore;
    moderationCatalog: typeof useModerationCatalogStore;
  };
  readonly services: {
    authClient: typeof getAuthClient;
    abTestService: () => IABTestService;
  };
}
