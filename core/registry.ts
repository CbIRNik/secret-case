import type { ICoreRegistry } from './contract';
import {
  useAbFlagsStore,
  useGiftCodesStore,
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
    sellerCatalog: useSellerCatalogStore,
  },
  services: {
    authClient: getAuthClient,
  },
  log: () => console.log('log'),
};
