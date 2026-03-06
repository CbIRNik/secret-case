import type { ICoreRegistry } from './contract';
import {
  useAbFlagsStore,
  useCatalogStore,
  useGiftCodesStore,
  useModerationCatalogStore,
  useSellerCatalogStore,
  useSessionStore,
  useSpinComposerStore,
  useSpinHistoryStore,
} from './stores';
import { getAuthClient } from './services';

export const CoreRegistry: ICoreRegistry = {
  stores: {
    session: useSessionStore,
    spinComposer: useSpinComposerStore,
    spinHistory: useSpinHistoryStore,
    giftCodes: useGiftCodesStore,
    abFlags: useAbFlagsStore,
    catalog: useCatalogStore,
    sellerCatalog: useSellerCatalogStore,
    moderationCatalog: useModerationCatalogStore,
  },
  services: {
    authClient: getAuthClient,
  },
  log: () => console.log('log'),
};
