import type {
  useAbFlagsStore,
  useGiftCodesStore,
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
    sellerCatalog: typeof useSellerCatalogStore;
  };
  readonly services: {
    authClient: typeof getAuthClient;
  };
  log: () => void;
}
