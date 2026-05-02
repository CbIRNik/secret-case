import type { CatalogProduct } from '../m1-catalog';
import type {
  IdempotencyRecord,
  NotificationRecord,
  Session,
  SpinDetailRecord,
  SpinRecord,
  User,
  Wallet,
  WalletEntry,
  WalletTopup,
} from '../m1-types';

export interface CreateUserInput {
  email: string;
  name: string;
  roles: User['roles'];
  startBonus: number;
}

export interface CreateTopupInput {
  userId: string;
  amountMoneyMinor: number;
  currency: string;
  provider: string;
  idempotencyKey: string;
  rate: number;
}

export interface PushWalletEntryInput {
  type: WalletEntry['type'];
  reason: string;
  amountBerries: number;
  externalRef?: string;
  metadata?: Record<string, unknown>;
}

export interface PushSpinInput {
  userId: string;
  status: 'COMMITTED';
  oddsN: number;
  finalPriceBerries: number;
  discountBerries?: number;
  commissionBerries?: number;
  appliedPromoCode?: string | null;
  appliedGiftCode?: string | null;
  winningItem: CatalogProduct;
  items?: Array<{
    productId: string;
    sellerId?: string;
    source?: 'LOCAL' | 'WB';
    status?: 'ACTIVE' | 'BLOCKED';
    version?: number;
    title: string;
    priceMinor: number;
    currency: 'RUB';
    included: boolean;
    isWinner: boolean;
    orderIndex: number;
  }>;
  type?: 'MANUAL' | 'GROUP';
  groupDrawId?: string;
}

export interface PromoRecord {
  code: string;
  type: 'PERCENT' | 'FIXED_BERRIES';
  value: number;
  active: boolean;
  usesCount: number;
}

export interface GiftRecord {
  code: string;
  issuerId: string;
  discountBerries: number;
  maxUses: number;
  usesCount: number;
  active: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export interface CreateNotificationInput {
  userId: string;
  type: string;
  title: string;
  body: string;
  metadata?: Record<string, unknown>;
}

export interface CreateAuditLogInput {
  userId?: string | null
  action: string
  entityType?: string | null
  entityId?: string | null
  diff?: Record<string, unknown> | null
  ip?: string | null
  requestId?: string | null
}

export interface PersistenceRepository {
  createUser(input: CreateUserInput): Promise<User>;
  findUserById(userId: string): Promise<User | null>;
  findUserByEmail(email: string): Promise<User | null>;
  listUsers(): Promise<User[]>;
  blockUser(userId: string): Promise<User | null>;

  createSession(userId: string): Promise<Session>;
  findSession(token: string): Promise<Session | null>;

  getWallet(userId: string): Promise<Wallet>;
  listWalletEntries(userId: string): Promise<WalletEntry[]>;
  pushWalletEntry(userId: string, input: PushWalletEntryInput): Promise<WalletEntry>;

  createTopup(input: CreateTopupInput): Promise<WalletTopup>;
  findTopup(topupId: string): Promise<WalletTopup | null>;
  commitTopup(topupId: string): Promise<WalletTopup>;
  setTopupPaymentContext(topupId: string, input: { provider: string; providerPaymentId: string; status?: WalletTopup['status'] }): Promise<WalletTopup>;
  updateTopupStatus(topupId: string, status: WalletTopup['status']): Promise<WalletTopup>;
  listUserTopups(userId: string, input: { createdAfter?: string; statuses?: WalletTopup['status'][] }): Promise<WalletTopup[]>;
  sumUserTopupsAmountMoneyMinor(
    userId: string,
    input: {
      createdAfter: string;
      createdBefore?: string;
      statuses?: WalletTopup['status'][];
    },
  ): Promise<number>;
  listStaleTopups(input: { createdBefore: string; statuses: WalletTopup['status'][] }): Promise<WalletTopup[]>;

  getIdempotency(route: string, userId: string, key: string): Promise<IdempotencyRecord | null>;
  saveIdempotency(record: IdempotencyRecord): Promise<void>;

  pushSpin(input: PushSpinInput): Promise<SpinRecord>;
  listSpins(userId: string): Promise<SpinRecord[]>;
  getSpinById(userId: string, spinId: string): Promise<SpinDetailRecord | null>;

  findPromoByCode(code: string): Promise<PromoRecord | null>;
  incrementPromoUses(code: string): Promise<void>;

  findGiftByCode(code: string): Promise<GiftRecord | null>;
  createGiftCode(input: {
    issuerId: string;
    code: string;
    discountBerries: number;
    maxUses: number;
    expiresAt: string | null;
  }): Promise<GiftRecord>;
  hasGiftRedemption(code: string, userId: string): Promise<boolean>;
  markGiftRedeemed(code: string, userId: string): Promise<void>;

  createNotification(input: CreateNotificationInput): Promise<NotificationRecord>;
  listNotifications(
    userId: string,
    options?: { unreadOnly?: boolean; limit?: number; offset?: number },
  ): Promise<NotificationRecord[]>;
  markNotificationAsRead(userId: string, notificationId: string): Promise<NotificationRecord | null>;
  markAllNotificationsAsRead(userId: string): Promise<number>;
  getUnreadNotificationsCount(userId: string): Promise<number>;
  getNotificationsCount(userId: string, options?: { unreadOnly?: boolean }): Promise<number>;

  createAuditLog(input: CreateAuditLogInput): Promise<void>;
}
