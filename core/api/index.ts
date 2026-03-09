export interface UserDto {
  id: string;
  email: string;
  name: string;
  image?: string;
  roles: string[];
  status?: 'ACTIVE' | 'BLOCKED';
  blockedAt?: string | null;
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

export interface NotificationDto {
  id: string;
  userId?: string;
  type: string;
  title: string;
  body: string;
  metadata?: Record<string, unknown> | null;
  read: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface AuthSessionResponse {
  authenticated: boolean;
  user?: UserDto;
}

export interface LogoutResponse {
  ok: boolean;
}

export interface TopupCreateResponse {
  topup: {
    id: string;
    status?: string;
    provider?: string;
    providerPaymentId?: string;
    berriesCredited?: number;
    amountMoneyMinor?: number;
    currency?: string;
  };
  paymentIntent?: {
    id: string;
    status: string;
    provider: string;
    redirectUrl?: string;
  };
}

export interface TopupConfirmResponse {
  topup: {
    id: string;
    status: string;
    provider?: string;
    providerPaymentId?: string;
    berriesCredited?: number;
    amountMoneyMinor?: number;
    currency?: string;
  };
  wallet: WalletDto;
}

export interface TopupStatusResponse {
  topup: {
    id: string;
    status: string;
    provider?: string;
    providerPaymentId?: string;
    berriesCredited?: number;
    amountMoneyMinor?: number;
    currency?: string;
  };
}

export interface ProductDto {
  id: string;
  sellerId?: string;
  title: string;
  priceMinor: number;
  imageUrls?: string[];
  currency?: 'RUB';
  status?: 'ACTIVE' | 'BLOCKED';
  source?: 'LOCAL' | 'WB';
  sourceRef?: string;
  category?: string;
  version?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductChangeRequestDto {
  id: string;
  productId: string;
  sellerId: string;
  requestedVersion: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  patch: {
    title?: string;
    priceMinor?: number;
  };
  reviewedAt?: string | null;
  reviewerId?: string | null;
  rejectReason?: string | null;
  createdAt: string;
}

export interface ProductChangeRequestModerationDto extends ProductChangeRequestDto {
  product?: ProductDto | null;
  diff: {
    title: { from: string; to: string } | null;
    priceMinor: { from: number; to: number } | null;
  };
}

export interface UploadedImageVariantDto {
  key: string;
  url: string;
  contentType: string;
  size: number;
  width: number;
  height: number;
}

export interface UploadedImageDto extends UploadedImageVariantDto {
  variants: {
    thumb: UploadedImageVariantDto;
    medium: UploadedImageVariantDto;
  };
}

export interface SpinQuoteResponse {
  items: ProductDto[];
  oddsN: number;
  avgPriceMinor: number;
  commissionBerries: number;
  discountBerries: number;
  appliedPromoCode: string | null;
  appliedGiftCode: string | null;
  finalPriceBerries: number;
  quoteToken: string;
}

export interface SpinExecuteResponse {
  spin: {
    id: string;
    status: string;
    oddsN: number;
    finalPriceBerries: number;
    winningItem: { title: string };
    createdAt?: string;
  };
}

export interface SpinHistoryRowDto {
  id: string;
  status: string;
  winningItem: { title: string };
  finalPriceBerries: number;
  oddsN?: number;
  createdAt?: string;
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

export interface SpinHistoryDetailItemDto {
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

export interface SpinHistoryDetailDto {
  id: string;
  status: string;
  oddsN: number;
  finalPriceBerries: number;
  discountBerries: number;
  commissionBerries: number;
  appliedPromoCode: string | null;
  appliedGiftCode: string | null;
  winningItem: {
    id: string;
    title: string;
    priceMinor: number;
    currency: 'RUB';
  };
  items: SpinHistoryDetailItemDto[];
  createdAt: string;
  committedAt?: string | null;
  failedAt?: string | null;
}

export interface SpinHistoryDetailResponse {
  spin: SpinHistoryDetailDto;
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

export interface GroupDrawListItemDto {
  id: string;
  title: string;
  minParticipants: number;
  maxParticipants: number | null;
  scheduledAt: string | null;
  status: 'OPEN' | 'CLOSED' | 'CANCELED' | 'EXTENDED';
  underfillAction: 'EXTEND' | 'CANCEL';
  counts: {
    items: number;
    entries: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface GroupDrawDetailDto {
  id: string;
  title: string;
  minParticipants: number;
  maxParticipants: number | null;
  scheduledAt: string | null;
  status: 'OPEN' | 'CLOSED' | 'CANCELED' | 'EXTENDED';
  underfillAction: 'EXTEND' | 'CANCEL';
  createdBy: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
  items: Array<{
    id: string;
    productId: string;
    snapshotPriceMinor: number;
    currency: 'RUB';
    product: {
      id: string;
      title: string;
      priceMinor: number;
      currency: 'RUB';
    } | null;
    createdAt: string;
  }>;
  entries: Array<{
    id: string;
    userId: string;
    spinId: string | null;
    createdAt: string;
  }>;
}

export interface GroupDrawEntryDto {
  id: string;
  groupDrawId: string;
  userId: string;
  spinId: string | null;
  holdBerries: number;
  createdAt: string;
}

export interface NotificationsResponse {
  items: NotificationDto[];
  unreadCount: number;
  total: number;
  page: number;
  pageSize: number;
}

export interface NotificationsMarkAllReadResponse {
  updatedCount: number;
}

interface SpinQuotePayload {
  productIds: string[];
  excludedProductIds?: string[];
  code?: string;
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
      logout: () =>
        fetcher<LogoutResponse>('/api/v1/auth/logout', {
          method: 'POST',
        }),
    },
    wallet: {
      createTopup: (payload: { amountMoneyMinor: number; currency: string }, idempotencyKey: string) =>
        fetcher<TopupCreateResponse>('/api/v1/wallet/topups', {
          method: 'POST',
          headers: { 'Idempotency-Key': idempotencyKey },
          body: payload,
        }),
      confirmTopup: (topupId: string, idempotencyKey: string) =>
        fetcher<TopupConfirmResponse>(`/api/v1/wallet/topups/${topupId}/confirm`, {
          method: 'POST',
          headers: { 'Idempotency-Key': idempotencyKey },
        }),
      getTopup: (topupId: string) =>
        fetcher<TopupStatusResponse>(`/api/v1/wallet/topups/${topupId}`),
    },
    catalog: {
      products: () => fetcher<{ items: ProductDto[] }>('/api/v1/catalog/products'),
      moderationProducts: () => fetcher<{ items: ProductDto[] }>('/api/v1/catalog/moderation/products'),
      sellerProducts: () => fetcher<{ items: ProductDto[] }>('/api/v1/catalog/seller/products'),
      createProduct: (payload: { title: string; priceMinor: number; currency?: 'RUB'; imageUrls?: string[] }) =>
        fetcher<{ item: ProductDto }>('/api/v1/catalog/products', {
          method: 'POST',
          body: payload,
        }),
      updateProduct: (id: string, payload: { title?: string; priceMinor?: number; imageUrls?: string[] }) =>
        fetcher<{ item: ProductDto }>(`/api/v1/catalog/products/${id}`, {
          method: 'PATCH',
          body: payload,
        }),
      createChangeRequest: (payload: { productId: string; title?: string; priceMinor?: number }) =>
        fetcher<{ item: ProductChangeRequestDto }>('/api/v1/catalog/change-requests', {
          method: 'POST',
          body: payload,
        }),
      moderationChangeRequests: () =>
        fetcher<{ items: ProductChangeRequestModerationDto[] }>('/api/v1/catalog/moderation/change-requests'),
      approveChangeRequest: (id: string) =>
        fetcher<{ request: ProductChangeRequestDto; product: ProductDto }>(
          `/api/v1/catalog/moderation/change-requests/${id}/approve`,
          {
            method: 'POST',
          },
        ),
      rejectChangeRequest: (id: string, payload: { reason?: string }) =>
        fetcher<{ request: ProductChangeRequestDto }>(
          `/api/v1/catalog/moderation/change-requests/${id}/reject`,
          {
            method: 'POST',
            body: payload,
          },
        ),
      blockProduct: (id: string) =>
        fetcher<{ item: ProductDto }>(`/api/v1/catalog/products/${id}/block`, {
          method: 'POST',
        }),
      unblockProduct: (id: string) =>
        fetcher<{ item: ProductDto }>(`/api/v1/catalog/products/${id}/unblock`, {
          method: 'POST',
        }),
      wbSearch: (query: string) =>
        fetcher<{ items: ProductDto[] }>('/api/v1/catalog/wb/search', {
          query: { q: query },
        }),
      wbAdd: (wbProductId: string) =>
        fetcher<{ item: ProductDto }>('/api/v1/catalog/wb/add', {
          method: 'POST',
          body: { wbProductId },
        }),
      wbSync: () =>
        fetcher<{ summary: { updated: number; skipped: number } }>('/api/v1/catalog/wb/sync', {
          method: 'POST',
        }),
    },
    files: {
      uploadImage: (file: File) => {
        const formData = new FormData();
        formData.append('file', file);
        return fetcher<{ file: UploadedImageDto }>('/api/v1/files/upload', {
          method: 'POST',
          body: formData,
        });
      },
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
      historyById: (id: string) =>
        fetcher<SpinHistoryDetailResponse>(`/api/v1/me/history/spins/${id}`),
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
    notifications: {
      list: (query?: { unreadOnly?: boolean; page?: number; pageSize?: number; limit?: number }) =>
        fetcher<NotificationsResponse>('/api/v1/notifications', {
          query,
        }),
      markRead: (id: string) => fetcher<{ item: NotificationDto }>(`/api/v1/notifications/${id}/read`, { method: 'POST' }),
      markAllRead: () => fetcher<NotificationsMarkAllReadResponse>('/api/v1/notifications/read-all', { method: 'POST' }),
    },
    ab: {
      flags: (keys: string[]) =>
        fetcher<AbFlagsResponse>('/api/v1/ab/flags', {
          query: {
            keys: keys.join(','),
          },
        }),
    },
    groupDraws: {
      create: (payload: {
        title: string;
        minParticipants: number;
        maxParticipants?: number | null;
        scheduledAt?: string | null;
        underfillAction?: 'EXTEND' | 'CANCEL';
        items: Array<{ productId: string }>;
      }) =>
        fetcher<{ groupDraw: GroupDrawDetailDto }>('/api/v1/group-draws', {
          method: 'POST',
          body: payload,
        }),
      list: (query?: { status?: string; limit?: number }) =>
        fetcher<{ items: GroupDrawListItemDto[] }>('/api/v1/group-draws', {
          query,
        }),
      get: (id: string) =>
        fetcher<{ groupDraw: GroupDrawDetailDto }>(`/api/v1/group-draws/${id}`),
      update: (
        id: string,
        payload: {
          title?: string;
          minParticipants?: number;
          maxParticipants?: number | null;
          scheduledAt?: string | null;
          status?: 'OPEN' | 'CLOSED' | 'CANCELED' | 'EXTENDED';
          underfillAction?: 'EXTEND' | 'CANCEL';
        },
      ) =>
        fetcher<{ groupDraw: GroupDrawDetailDto }>(`/api/v1/group-draws/${id}`, {
          method: 'PATCH',
          body: payload,
        }),
      join: (id: string, idempotencyKey: string) =>
        fetcher<{ entry: GroupDrawEntryDto }>(`/api/v1/group-draws/${id}/entries`, {
          method: 'POST',
          headers: { 'Idempotency-Key': idempotencyKey },
        }),
      finalize: (id: string) =>
        fetcher<{ groupDraw: GroupDrawDetailDto }>(`/api/v1/group-draws/${id}/finalize`, {
          method: 'POST',
        }),
    },
  };
}


export * from './ab-platform';
