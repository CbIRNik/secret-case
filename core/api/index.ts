export interface UserDto {
  id: string;
  email: string;
  name: string;
  roles: string[];
}

export interface WalletDto {
  userId?: string;
  balanceBerries: number;
  holdBerries: number;
  updatedAt?: string;
}

export interface MeResponse {
  user: UserDto;
  wallet: WalletDto;
}

export interface AuthSessionResponse {
  authenticated: boolean;
  user?: UserDto;
}

export interface TopupCreateResponse {
  topup: { id: string };
}

export interface ProductDto {
  id: string;
  sellerId?: string;
  title: string;
  priceMinor: number;
  currency?: 'RUB';
  status?: 'ACTIVE' | 'BLOCKED';
  version?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SpinQuoteResponse {
  items: ProductDto[];
  oddsN: number;
  discountBerries: number;
  appliedPromoCode: string | null;
  appliedGiftCode: string | null;
  finalPriceBerries: number;
  quoteToken: string;
}

export interface SpinExecuteResponse {
  spin: {
    id: string;
    oddsN: number;
    winningItem: { title: string };
  };
}

export interface SpinHistoryRowDto {
  id: string;
  status: string;
  winningItem: { title: string };
  finalPriceBerries: number;
}

export interface SpinHistoryResponse {
  items: SpinHistoryRowDto[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    hasMore: boolean;
  };
}

export interface GiftCodeResponse {
  code: string;
  issuerId?: string;
  discountBerries: number;
  maxUses?: number;
  usesCount?: number;
  remainingUses?: number;
  expiresAt: string | null;
  createdAt?: string;
}

export interface AbFlagsResponse {
  flags: Record<string, unknown>;
}

interface SpinQuotePayload {
  productIds: string[];
  excludedProductIds?: string[];
  promoCode?: string;
  giftCode?: string;
  quoteToken?: string;
}

type FetchFn = typeof $fetch;

export function createMvpApi(fetcher: FetchFn) {
  return {
    auth: {
      session: () => fetcher<AuthSessionResponse>('/api/v1/auth/session'),
      me: () => fetcher<MeResponse>('/api/v1/me'),
    },
    wallet: {
      createTopup: (payload: { amountMoneyMinor: number; currency: string }, idempotencyKey: string) =>
        fetcher<TopupCreateResponse>('/api/v1/wallet/topups', {
          method: 'POST',
          headers: { 'Idempotency-Key': idempotencyKey },
          body: payload,
        }),
      confirmTopup: (topupId: string, idempotencyKey: string) =>
        fetcher(`/api/v1/wallet/topups/${topupId}/confirm`, {
          method: 'POST',
          headers: { 'Idempotency-Key': idempotencyKey },
        }),
    },
    catalog: {
      products: () => fetcher<{ items: ProductDto[] }>('/api/v1/catalog/products'),
      moderationProducts: () => fetcher<{ items: ProductDto[] }>('/api/v1/catalog/moderation/products'),
      sellerProducts: () => fetcher<{ items: ProductDto[] }>('/api/v1/catalog/seller/products'),
      createProduct: (payload: { title: string; priceMinor: number; currency?: 'RUB' }) =>
        fetcher<{ item: ProductDto }>('/api/v1/catalog/products', {
          method: 'POST',
          body: payload,
        }),
      updateProduct: (id: string, payload: { title?: string; priceMinor?: number }) =>
        fetcher<{ item: ProductDto }>(`/api/v1/catalog/products/${id}`, {
          method: 'PATCH',
          body: payload,
        }),
      blockProduct: (id: string) =>
        fetcher<{ item: ProductDto }>(`/api/v1/catalog/products/${id}/block`, {
          method: 'POST',
        }),
      unblockProduct: (id: string) =>
        fetcher<{ item: ProductDto }>(`/api/v1/catalog/products/${id}/unblock`, {
          method: 'POST',
        }),
    },
    spins: {
      quote: (payload: SpinQuotePayload) =>
        fetcher<SpinQuoteResponse>('/api/v1/spins/quote', {
          method: 'POST',
          body: payload,
        }),
      execute: (payload: SpinQuotePayload, idempotencyKey: string) =>
        fetcher<SpinExecuteResponse>('/api/v1/spins', {
          method: 'POST',
          headers: { 'Idempotency-Key': idempotencyKey },
          body: payload,
        }),
      history: (query?: { page?: number; pageSize?: number }) =>
        fetcher<SpinHistoryResponse>('/api/v1/me/history/spins', {
          query,
        }),
    },
    gifts: {
      redeem: (code: string, idempotencyKey: string) =>
        fetcher<GiftCodeResponse>('/api/v1/gifts/redeem', {
          method: 'POST',
          headers: { 'Idempotency-Key': idempotencyKey },
          body: { code },
        }),
      create: (payload: { maxUses: number; discountBerries: number; ttlHours?: number }) =>
        fetcher<GiftCodeResponse>('/api/v1/issuer/gifts', {
          method: 'POST',
          body: payload,
        }),
    },
    ab: {
      flags: (keys: string[]) =>
        fetcher<AbFlagsResponse>('/api/v1/ab/flags', {
          query: {
            keys: keys.join(','),
          },
        }),
    },
  };
}
