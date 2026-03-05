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
  createUser(input: CreateUserInput): User;
  findUserById(userId: string): User | null;
  findUserByEmail(email: string): User | null;

  createSession(userId: string): Session;
  findSession(token: string): Session | null;

  getWallet(userId: string): Wallet;
  listWalletEntries(userId: string): WalletEntry[];
  pushWalletEntry(userId: string, input: PushWalletEntryInput): WalletEntry;

  createTopup(input: CreateTopupInput): WalletTopup;
  findTopup(topupId: string): WalletTopup | null;
  commitTopup(topupId: string): WalletTopup;

  getIdempotency(route: string, userId: string, key: string): IdempotencyRecord | null;
  saveIdempotency(record: IdempotencyRecord): void;

  pushSpin(input: PushSpinInput): SpinRecord;
  listSpins(userId: string): SpinRecord[];
}
