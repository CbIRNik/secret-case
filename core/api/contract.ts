import type {
  AbFlagsResponse,
  AdminAntiFraudSignalsResponse,
  AdminAuditResponse,
  AdminConfigResponse,
  AdminDashboardResponse,
  AdminExperimentReportResponse,
  AdminExperimentsResponse,
  AdminUserBlockResponse,
  AdminUserDto,
  AdminUserPatchResponse,
  AuthProvidersResponse,
  AuthSessionResponse,
  GiftCodeResponse,
  GroupDrawDetailDto,
  GroupDrawEntryDto,
  GroupDrawListItemDto,
  MeResponse,
  NotificationDto,
  NotificationsMarkAllReadResponse,
  NotificationsResponse,
  ProductChangeRequestModerationDto,
  ProductChangeRequestDto,
  ProductDto,
  SpinExecuteResponse,
  SpinHistoryDetailResponse,
  SpinHistoryResponse,
  SpinQuoteResponse,
  TopupConfirmResponse,
  TopupCreateResponse,
  TopupStatusResponse,
  UploadedImageDto,
  WalletDto,
  WalletLedgerResponse,
} from "~~/core/contracts/api"

export interface SpinQuotePayload {
  productIds: string[]
  excludedProductIds?: string[]
  code?: string
  promoCode?: string
  giftCode?: string
  quoteToken?: string
}

export interface ICoreApi {
  auth: {
    session(): Promise<AuthSessionResponse>
    providers(): Promise<AuthProvidersResponse>
    me(): Promise<MeResponse>
    logout(): Promise<{ ok: boolean }>
  }
  wallet: {
    get(): Promise<WalletDto>
    ledger(query?: {
      limit?: number
      cursor?: string | null
    }): Promise<WalletLedgerResponse>
    createTopup(
      payload: { amountMoneyMinor: number; currency: string },
      idempotencyKey: string,
    ): Promise<TopupCreateResponse>
    confirmTopup(
      topupId: string,
      idempotencyKey: string,
    ): Promise<TopupConfirmResponse>
    getTopup(topupId: string): Promise<TopupStatusResponse>
  }
  catalog: {
    products(): Promise<{ items: ProductDto[] }>
    moderationProducts(): Promise<{ items: ProductDto[] }>
    sellerProducts(): Promise<{ items: ProductDto[] }>
    createProduct(payload: {
      title: string
      priceMinor: number
      currency?: "RUB"
      imageUrls?: string[]
    }): Promise<{ item: ProductDto }>
    updateProduct(
      id: string,
      payload: { title?: string; priceMinor?: number; imageUrls?: string[] },
    ): Promise<{ item: ProductDto }>
    createChangeRequest(payload: {
      productId: string
      title?: string
      priceMinor?: number
    }): Promise<{ item: ProductChangeRequestDto }>
    moderationChangeRequests(): Promise<{
      items: ProductChangeRequestModerationDto[]
    }>
    approveChangeRequest(
      id: string,
    ): Promise<{ request: ProductChangeRequestDto; product: ProductDto }>
    rejectChangeRequest(
      id: string,
      payload: { reason?: string },
    ): Promise<{ request: ProductChangeRequestDto }>
    blockProduct(id: string): Promise<{ item: ProductDto }>
    unblockProduct(id: string): Promise<{ item: ProductDto }>
    wbSearch(query: string): Promise<{ items: ProductDto[] }>
    wbAdd(wbProductId: string): Promise<{ item: ProductDto }>
    wbSync(): Promise<{
      summary: { updated: number; skipped: number }
      logs: Array<{
        id: string
        productId: string
        sourceRef: string
        status: "UPDATED" | "NO_CHANGES" | "MISSING_SOURCE_REF" | "NOT_FOUND"
        changes: string[]
        syncedAt: string
      }>
    }>
    search(query?: { q?: string }): Promise<{ items: ProductDto[] }>
  }
  files: {
    uploadImage(file: File): Promise<{ file: UploadedImageDto }>
  }
  spins: {
    quote(payload: SpinQuotePayload): Promise<SpinQuoteResponse>
    execute(
      payload: SpinQuotePayload,
      idempotencyKey: string,
    ): Promise<SpinExecuteResponse>
    history(query?: {
      page?: number
      pageSize?: number
    }): Promise<SpinHistoryResponse>
    historyById(id: string): Promise<SpinHistoryDetailResponse>
  }
  gifts: {
    redeem(code: string, idempotencyKey: string): Promise<GiftCodeResponse>
    create(payload: {
      maxUses: number
      discountBerries: number
      ttlHours?: number
    }): Promise<GiftCodeResponse>
  }
  notifications: {
    list(query?: {
      unreadOnly?: boolean
      page?: number
      pageSize?: number
      limit?: number
    }): Promise<NotificationsResponse>
    markRead(id: string): Promise<{ item: NotificationDto }>
    markAllRead(): Promise<NotificationsMarkAllReadResponse>
  }
  ab: {
    flags(keys: string[]): Promise<AbFlagsResponse>
  }
  groupDraws: {
    create(payload: {
      title: string
      minParticipants: number
      maxParticipants?: number | null
      scheduledAt?: string | null
      underfillAction?: "EXTEND" | "CANCEL"
      items: Array<{ productId: string }>
    }): Promise<{ groupDraw: GroupDrawDetailDto }>
    list(query?: {
      status?: GroupDrawListItemDto["status"]
      limit?: number
    }): Promise<{ items: GroupDrawListItemDto[] }>
    get(id: string): Promise<{ groupDraw: GroupDrawDetailDto }>
    update(
      id: string,
      payload: {
        title?: string
        minParticipants?: number
        maxParticipants?: number | null
        scheduledAt?: string | null
        status?: GroupDrawDetailDto["status"]
        underfillAction?: GroupDrawDetailDto["underfillAction"]
      },
    ): Promise<{ groupDraw: GroupDrawDetailDto }>
    join(
      id: string,
      idempotencyKey: string,
    ): Promise<{ entry: GroupDrawEntryDto }>
    finalize(id: string): Promise<{ groupDraw: GroupDrawDetailDto }>
  }
  admin: {
    dashboard(): Promise<AdminDashboardResponse>
    config(): Promise<AdminConfigResponse>
    patchConfig(patch: Record<string, unknown>): Promise<AdminConfigResponse>
    deleteConfigKey(key: string): Promise<{ ok: boolean }>
    audit(query?: {
      action?: string
      entity?: string
      search?: string
    }): Promise<AdminAuditResponse>
    experiments(query?: {
      search?: string
      status?: string
    }): Promise<AdminExperimentsResponse>
    createExperiment(payload: {
      key: string
      name: string
      description?: string
      flagKey: string
      trafficBp?: number
      variants: Array<{
        name: string
        value: string | number | boolean
        weightBp: number
        isControl: boolean
      }>
    }): Promise<{ experiment: AdminExperimentsResponse["items"][number] }>
    experimentAction(
      id: string,
      action: "start" | "pause" | "resume" | "close",
    ): Promise<{ experiment: AdminExperimentsResponse["items"][number] }>
    experimentReport(id: string): Promise<AdminExperimentReportResponse>
    antiFraudSignals(query?: {
      limit?: number
    }): Promise<AdminAntiFraudSignalsResponse>
    users(): Promise<AdminUserDto[]>
    patchUsers(payload: {
      userId: string
      status?: "ACTIVE" | "BLOCKED"
      roles?: Array<"BUYER" | "SELLER" | "MODERATOR" | "ADMIN">
    }): Promise<AdminUserPatchResponse>
    blockUser(id: string): Promise<AdminUserBlockResponse>
  }
}
