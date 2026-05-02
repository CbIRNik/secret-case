export type Role = 'BUYER' | 'SELLER' | 'MODERATOR' | 'ADMIN';

export interface User {
  id: string;
  email: string;
  name: string;
  image?: string;
  roles: Role[];
  status: 'ACTIVE' | 'BLOCKED';
  blockedAt?: string | null;
  createdAt: string;
}

export interface Session {
  token: string;
  userId: string;
  createdAt: string;
}

export interface Wallet {
  userId: string;
  balanceBerries: number;
  holdBerries: number;
  updatedAt: string;
}

export type WalletEntryType = 'CREDIT' | 'DEBIT' | 'HOLD' | 'RELEASE' | 'REFUND';

export interface WalletEntry {
  id: string;
  userId: string;
  type: WalletEntryType;
  reason: string;
  amountBerries: number;
  balanceAfter: number;
  holdAfter: number;
  externalRef?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export type TopupStatus = 'CREATED' | 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED';

export interface WalletTopup {
  id: string;
  userId: string;
  amountMoneyMinor: number;
  currency: string;
  berriesCredited: number;
  rate: number;
  provider: string;
  providerPaymentId?: string;
  idempotencyKey: string;
  status: TopupStatus;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  metadata?: Record<string, unknown>;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface SpinItemRecord {
  id: string;
  productId: string;
  title: string;
  priceMinor: number;
  currency: 'RUB';
  included: boolean;
  isWinner: boolean;
  orderIndex: number;
  createdAt: string;
}

export interface SpinRecord {
  id: string;
  userId: string;
  type?: 'MANUAL' | 'GROUP';
  groupDrawId?: string;
  status: 'COMMITTED';
  oddsN: number;
  finalPriceBerries: number;
  discountBerries?: number;
  commissionBerries?: number;
  appliedPromoCode?: string | null;
  appliedGiftCode?: string | null;
  winningItem: {
    id: string;
    title: string;
    priceMinor: number;
    currency: 'RUB';
  };
  items?: SpinItemRecord[];
  createdAt: string;
  committedAt?: string | null;
  failedAt?: string | null;
}

export interface SpinDetailRecord extends SpinRecord {
  discountBerries: number;
  commissionBerries: number;
  appliedPromoCode: string | null;
  appliedGiftCode: string | null;
  items: SpinItemRecord[];
}

export interface IdempotencyRecord {
  key: string;
  route: string;
  userId: string;
  statusCode: number;
  response: unknown;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string
  userId: string | null
  action: string
  entityType: string | null
  entityId: string | null
  diff: Record<string, unknown> | null
  ip: string | null
  requestId: string | null
  createdAt: string
}
