export type AuthProviderId = "google" | "github" | "yandex" | "telegram";

export interface UserDto {
  id: string;
  email: string;
  name: string;
  image?: string;
  roles: string[];
  status?: "ACTIVE" | "BLOCKED";
  blockedAt?: string | null;
}

export interface WalletDto {
  userId?: string;
  balanceBerries: number;
  holdBerries: number;
  updatedAt?: string;
}

export interface WalletLedgerEntryDto {
  id: string;
  userId: string;
  type: "CREDIT" | "DEBIT" | "HOLD" | "RELEASE" | "REFUND";
  reason: string;
  amountBerries: number;
  balanceAfter: number;
  holdAfter: number;
  externalRef?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface WalletLedgerResponse {
  items: WalletLedgerEntryDto[];
  nextCursor: string | null;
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

export interface AuthProvidersResponse {
  mode: string;
  providers: Array<{
    id: AuthProviderId;
    enabled: boolean;
    required: boolean;
  }>;
}

export interface LogoutResponse {
  ok: boolean;
}

export interface AdminCredentialsAuthRequest {
  username: string;
  password: string;
}

export interface AdminCredentialsAuthResponse {
  ok: boolean;
  user: UserDto;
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
  currency?: "RUB";
  status?: "ACTIVE" | "BLOCKED";
  source?: "LOCAL" | "WB";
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
  status: "PENDING" | "APPROVED" | "REJECTED";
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
  currency: "RUB";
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
    currency: "RUB";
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
  status: "OPEN" | "CLOSED" | "CANCELED" | "EXTENDED";
  underfillAction: "EXTEND" | "CANCEL";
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
  status: "OPEN" | "CLOSED" | "CANCELED" | "EXTENDED";
  underfillAction: "EXTEND" | "CANCEL";
  createdBy: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
  items: Array<{
    id: string;
    productId: string;
    snapshotPriceMinor: number;
    currency: "RUB";
    product: {
      id: string;
      title: string;
      priceMinor: number;
      currency: "RUB";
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

export type AdminRole = "BUYER" | "SELLER" | "MODERATOR" | "ADMIN";
export type AdminUserStatus = "ACTIVE" | "BLOCKED";
export type AdminExperimentStatus = "DRAFT" | "RUNNING" | "PAUSED" | "CLOSED";

export interface AdminDashboardDayDto {
  date: string;
  spins: number;
  revenueBerries: number;
}

export interface AdminDashboardResponse {
  totalUsers: number;
  activeUsers: number;
  blockedUsers: number;
  spinsToday: number;
  revenueTodayBerries: number;
  walletBalanceBerries: number;
  walletHoldBerries: number;
  last7Days: AdminDashboardDayDto[];
}

export interface AdminConfigResponse {
  config: Record<string, unknown>;
}

export interface AdminAuditLogEntryDto {
  id: string;
  actorUserId: string;
  action: string;
  entity: string;
  entityId: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export interface AdminAuditResponse {
  items: AdminAuditLogEntryDto[];
  total: number;
}

export interface AdminExperimentVariantDto {
  name: string;
  value: string | number | boolean;
  weightBp: number;
  isControl: boolean;
}

export interface AdminExperimentDto {
  id: string;
  key: string;
  name: string;
  description?: string;
  flagKey: string;
  trafficBp: number;
  status: AdminExperimentStatus;
  variants: AdminExperimentVariantDto[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminExperimentsResponse {
  items: AdminExperimentDto[];
  total: number;
}

export interface AdminExperimentResponse {
  experiment: AdminExperimentDto;
}

export interface AdminExperimentReportVariantDto {
  name: string;
  isControl: boolean;
  users: number;
  conversionRate: number;
  avgRevenueBerries: number;
}

export interface AdminExperimentReportResponse {
  experimentId: string;
  status: AdminExperimentStatus;
  generatedAt: string;
  variants: AdminExperimentReportVariantDto[];
}

export interface AdminAntiFraudSignalDto {
  id: string;
  userId: string;
  action: string;
  allowed: boolean;
  reason: string;
  riskScore: number;
  signals: Array<{
    code: string;
    severity: string;
    score: number;
    metadata?: Record<string, unknown>;
  }>;
  ipAddress?: string | null;
  country?: string | null;
  createdAt: string;
  user?: {
    id?: string;
    email: string | null;
    name: string | null;
    status: string;
    blockedAt: string | null;
  } | null;
}

export interface AdminAntiFraudSignalsResponse {
  recent: AdminAntiFraudSignalDto[];
  manualReview: AdminAntiFraudSignalDto[];
  thresholds: {
    manualReview: number;
    reject: number;
    autoBlock: number;
  };
}

export interface AdminUserDto {
  id: string;
  email: string;
  name: string;
  image?: string;
  roles: AdminRole[];
  status: AdminUserStatus;
  blockedAt?: string | null;
  createdAt: string;
  walletBalanceBerries?: number;
  walletHoldBerries?: number;
  riskScore?: number;
  riskReason?: string | null;
  riskUpdatedAt?: string | null;
}

export interface AdminUserPatchResponse {
  id?: string;
  status?: AdminUserStatus;
  roles: AdminRole[];
}

export interface AdminUserBlockResponse {
  user: AdminUserDto;
}

export interface OkResponse {
  ok: boolean;
}
