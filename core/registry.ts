import type { ICoreRegistry } from './contract';
import { createMvpApi } from './api';
import {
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
} from './stores';
import { ABPlatformApi } from './api/ab-platform';
import { ABTestService, getAuthClient, type IABTestService } from './services';


let abTestServiceInstance: IABTestService | null = null;

function getAbTestService(): IABTestService {
  if (!abTestServiceInstance) {
    abTestServiceInstance = new ABTestService(new ABPlatformApi('/api/ab'));
  }
  return abTestServiceInstance;
}

export const CoreRegistry: ICoreRegistry = {
  api: createMvpApi($fetch),
  stores: {
    session: useSessionStore,
    spinComposer: useSpinComposerStore,
    spinHistory: useSpinHistoryStore,
    giftCodes: useGiftCodesStore,
    groupDraws: useGroupDrawStore,
    notifications: useNotificationsStore,
    abFlags: useAbFlagsStore,
    catalog: useCatalogStore,
    sellerCatalog: useSellerCatalogStore,
    moderationCatalog: useModerationCatalogStore,
  },
  services: {
    authClient: getAuthClient,
    abTestService: getAbTestService,
  },
};
