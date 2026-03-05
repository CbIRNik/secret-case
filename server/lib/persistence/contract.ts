import type { CatalogProduct } from '../m1-catalog';
import type { IdempotencyRecord, Session, SpinRecord, User, Wallet, WalletEntry, WalletTopup } from '../m1-types';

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
  winningItem: CatalogProduct;
}

export interface PersistenceRepository {
  createUser(input: CreateUserInput): Promise<User>;
  findUserById(userId: string): Promise<User | null>;
  findUserByEmail(email: string): Promise<User | null>;

  createSession(userId: string): Promise<Session>;
  findSession(token: string): Promise<Session | null>;

  getWallet(userId: string): Promise<Wallet>;
  listWalletEntries(userId: string): Promise<WalletEntry[]>;
  pushWalletEntry(userId: string, input: PushWalletEntryInput): Promise<WalletEntry>;

  createTopup(input: CreateTopupInput): Promise<WalletTopup>;
  findTopup(topupId: string): Promise<WalletTopup | null>;
  commitTopup(topupId: string): Promise<WalletTopup>;

  getIdempotency(route: string, userId: string, key: string): Promise<IdempotencyRecord | null>;
  saveIdempotency(record: IdempotencyRecord): Promise<void>;

  pushSpin(input: PushSpinInput): Promise<SpinRecord>;
  listSpins(userId: string): Promise<SpinRecord[]>;
}
