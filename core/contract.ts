import type {
  useAbFlagsStore,
  useCatalogStore,
  useGiftCodesStore,
  useModerationCatalogStore,
  useSellerCatalogStore,
  useSessionStore,
  useSpinComposerStore,
  useSpinHistoryStore,
} from './stores';
import type { getAuthClient } from './services';

export interface ICoreRegistry {
  readonly stores: {
    session: typeof useSessionStore;
    spinComposer: typeof useSpinComposerStore;
    spinHistory: typeof useSpinHistoryStore;
    giftCodes: typeof useGiftCodesStore;
    abFlags: typeof useAbFlagsStore;
    catalog: typeof useCatalogStore;
    sellerCatalog: typeof useSellerCatalogStore;
    moderationCatalog: typeof useModerationCatalogStore;
  };
  readonly services: {
    authClient: typeof getAuthClient;
  };
  log: () => void;
}
