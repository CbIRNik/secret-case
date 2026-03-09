import type {
  AuditLogRecord,
  IdempotencyRecord,
  Session,
  SpinDetailRecord,
  SpinRecord,
  User,
  Wallet,
  WalletEntry,
  WalletTopup,
} from "./m1-types"
import type { CatalogProduct } from "./m1-catalog"
import {
  addBerries,
  compareBerries,
  convertMoneyMinorToBerries,
  isValidBerriesAmount,
  MAX_BERRIES,
  normalizeBerries,
  subtractBerries,
} from "./berries"

const now = () => new Date().toISOString()

type InMemoryStoreState = {
  users: Map<string, User>
  sessions: Map<string, Session>
  wallets: Map<string, Wallet>
  entriesByUser: Map<string, WalletEntry[]>
  topups: Map<string, WalletTopup>
  idempotency: Map<string, IdempotencyRecord>
  spinsByUser: Map<string, SpinRecord[]>
  auditLogs: AuditLogRecord[]
  seq: number
}

declare global {
  // Keep memory storage stable across hot-reload cycles.
  var __sbMemoryStoreState: InMemoryStoreState | undefined
}

const state: InMemoryStoreState = globalThis.__sbMemoryStoreState ?? {
  users: new Map<string, User>(),
  sessions: new Map<string, Session>(),
  wallets: new Map<string, Wallet>(),
  entriesByUser: new Map<string, WalletEntry[]>(),
  topups: new Map<string, WalletTopup>(),
  idempotency: new Map<string, IdempotencyRecord>(),
  spinsByUser: new Map<string, SpinRecord[]>(),
  auditLogs: [],
  seq: 0,
}

globalThis.__sbMemoryStoreState = state

const nextId = (prefix: string) => `${prefix}_${Date.now()}_${++state.seq}`
function assertWalletBounds(balanceBerries: number, holdBerries: number) {
  if (!isValidBerriesAmount(balanceBerries) || !isValidBerriesAmount(holdBerries)) {
    throw new Error('Wallet values must use at most 2 decimal places')
  }
  if (balanceBerries < 0 || holdBerries < 0) {
    throw new Error('Wallet balance cannot be negative')
  }
  if (balanceBerries > MAX_BERRIES || holdBerries > MAX_BERRIES) {
    throw new Error('Wallet value exceeds allowed limits')
  }
}

export function createUser(params: {
  email: string
  name: string
  roles: User["roles"]
  startBonus: number
}): User {
  const startBonus = normalizeBerries(params.startBonus)
  const id = nextId("usr")
  const user: User = {
    id,
    email: params.email,
    name: params.name,
    roles: params.roles,
    status: "ACTIVE",
    blockedAt: null,
    createdAt: now(),
  }

  state.users.set(id, user)
  state.wallets.set(id, {
    userId: id,
    balanceBerries: startBonus,
    holdBerries: 0,
    updatedAt: now(),
  })

  if (startBonus > 0) {
    pushWalletEntry(id, {
      type: "CREDIT",
      reason: "REGISTRATION_BONUS",
      amountBerries: startBonus,
      externalRef: "registration",
    })
  }

  return user
}

export function findUserById(userId: string): User | null {
  return state.users.get(userId) ?? null
}

export function findUserByEmail(email: string): User | null {
  for (const user of state.users.values()) {
    if (user.email === email) {
      return user
    }
  }
  return null
}

export function listUsers(): User[] {
  return [...state.users.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function blockUser(userId: string): User | null {
  const user = state.users.get(userId)
  if (!user) {
    return null
  }

  user.status = "BLOCKED"
  user.blockedAt = user.blockedAt ?? now()
  return user
}

export function createSession(userId: string): Session {
  const session: Session = {
    token: nextId("sess"),
    userId,
    createdAt: now(),
  }

  state.sessions.set(session.token, session)
  return session
}

export function findSession(token: string): Session | null {
  return state.sessions.get(token) ?? null
}

export function getWallet(userId: string): Wallet {
  const wallet = state.wallets.get(userId)
  if (!wallet) {
    throw new Error(`Wallet not found for ${userId}`)
  }
  return wallet
}

export function listWalletEntries(userId: string): WalletEntry[] {
  return state.entriesByUser.get(userId) ?? []
}

export function pushWalletEntry(
  userId: string,
  params: Pick<
    WalletEntry,
    "type" | "reason" | "amountBerries" | "externalRef" | "metadata"
  >,
): WalletEntry {
  const wallet = getWallet(userId)
  assertWalletBounds(wallet.balanceBerries, wallet.holdBerries)
  const amountBerries = normalizeBerries(params.amountBerries)

  if (!isValidBerriesAmount(amountBerries) || amountBerries < 0) {
    throw new Error('amountBerries must be a non-negative value with at most 2 decimal places')
  }
  const isCredit =
    params.type === "CREDIT" ||
    params.type === "REFUND" ||
    params.type === "RELEASE"

  if (params.type === "HOLD") {
    if (compareBerries(wallet.balanceBerries, amountBerries) < 0) {
      throw new Error('Insufficient balance')
    }
    wallet.balanceBerries = subtractBerries(wallet.balanceBerries, amountBerries)
    wallet.holdBerries = addBerries(wallet.holdBerries, amountBerries)
  } else if (params.type === "DEBIT") {
    if (compareBerries(wallet.balanceBerries, amountBerries) < 0) {
      throw new Error('Insufficient balance')
    }
    wallet.balanceBerries = subtractBerries(wallet.balanceBerries, amountBerries)
  } else if (params.type === "RELEASE") {
    if (compareBerries(wallet.holdBerries, amountBerries) < 0) {
      throw new Error('Insufficient hold balance')
    }
    wallet.holdBerries = subtractBerries(wallet.holdBerries, amountBerries)
    wallet.balanceBerries = addBerries(wallet.balanceBerries, amountBerries)
  } else {
    wallet.balanceBerries = isCredit
      ? addBerries(wallet.balanceBerries, amountBerries)
      : subtractBerries(wallet.balanceBerries, amountBerries)
  }

  assertWalletBounds(wallet.balanceBerries, wallet.holdBerries)

  wallet.updatedAt = now()

  const entry: WalletEntry = {
    id: nextId("wle"),
    userId,
    type: params.type,
    reason: params.reason,
    amountBerries,
    balanceAfter: wallet.balanceBerries,
    holdAfter: wallet.holdBerries,
    externalRef: params.externalRef,
    metadata: params.metadata,
    createdAt: now(),
  }

  const items = state.entriesByUser.get(userId) ?? []
  items.unshift(entry)
  state.entriesByUser.set(userId, items)

  return entry
}

export function createTopup(params: {
  userId: string
  amountMoneyMinor: number
  currency: string
  provider: string
  idempotencyKey: string
  rate: number
}): WalletTopup {
  const existingTopup = [...state.topups.values()].find(
    (topup) => topup.userId === params.userId && topup.idempotencyKey === params.idempotencyKey,
  )
  if (existingTopup) {
    return existingTopup
  }

  const berriesCredited = convertMoneyMinorToBerries(
    params.amountMoneyMinor,
    params.rate,
  )
  const topup: WalletTopup = {
    id: nextId("topup"),
    userId: params.userId,
    amountMoneyMinor: params.amountMoneyMinor,
    currency: params.currency,
    berriesCredited,
    rate: params.rate,
    provider: params.provider,
    providerPaymentId: undefined,
    idempotencyKey: params.idempotencyKey,
    status: "CREATED",
    createdAt: now(),
    updatedAt: now(),
  }

  state.topups.set(topup.id, topup)
  return topup
}

const allowedTopupTransitions: Record<WalletTopup["status"], WalletTopup["status"][]> = {
  CREATED: ["PENDING", "SUCCEEDED", "FAILED", "CANCELED"],
  PENDING: ["SUCCEEDED", "FAILED", "CANCELED"],
  SUCCEEDED: [],
  FAILED: [],
  CANCELED: [],
}

function transitionTopupStatus(topup: WalletTopup, nextStatus: WalletTopup["status"]) {
  if (topup.status === nextStatus) return
  const allowed = allowedTopupTransitions[topup.status]
  if (!allowed.includes(nextStatus)) {
    throw new Error(`Invalid topup status transition: ${topup.status} -> ${nextStatus}`)
  }
  topup.status = nextStatus
  topup.updatedAt = now()
}

export function findTopup(topupId: string): WalletTopup | null {
  return state.topups.get(topupId) ?? null
}

export function commitTopup(topupId: string): WalletTopup {
  const topup = findTopup(topupId)
  if (!topup) {
    throw new Error("Topup not found")
  }

  if (topup.status === "SUCCEEDED") {
    return topup
  }
  if (topup.status === "FAILED" || topup.status === "CANCELED") {
    throw new Error(`Cannot commit ${topup.status.toLowerCase()} topup`)
  }

  transitionTopupStatus(topup, "SUCCEEDED")

  pushWalletEntry(topup.userId, {
    type: "CREDIT",
    reason: "TOPUP",
    amountBerries: topup.berriesCredited,
    externalRef: topup.id,
    metadata: {
      amountMoneyMinor: topup.amountMoneyMinor,
      currency: topup.currency,
      rate: topup.rate,
    },
  })

  return topup
}

export function setTopupPaymentContext(params: {
  topupId: string
  provider: string
  providerPaymentId: string
  status?: WalletTopup["status"]
}): WalletTopup {
  const topup = findTopup(params.topupId)
  if (!topup) {
    throw new Error("Topup not found")
  }

  topup.provider = params.provider
  topup.providerPaymentId = params.providerPaymentId
  transitionTopupStatus(topup, params.status ?? "PENDING")
  return topup
}

export function updateTopupStatus(
  topupId: string,
  status: WalletTopup["status"],
): WalletTopup {
  const topup = findTopup(topupId)
  if (!topup) {
    throw new Error("Topup not found")
  }
  transitionTopupStatus(topup, status)
  return topup
}

export function listUserTopups(
  userId: string,
  params: { createdAfter?: string; statuses?: WalletTopup["status"][] } = {},
): WalletTopup[] {
  return [...state.topups.values()]
    .filter((topup) => topup.userId === userId)
    .filter((topup) =>
      params.createdAfter
        ? new Date(topup.createdAt).getTime() >=
          new Date(params.createdAfter).getTime()
        : true,
    )
    .filter((topup) =>
      params.statuses?.length ? params.statuses.includes(topup.status) : true,
    )
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
}

export function sumUserTopupsAmountMoneyMinor(
  userId: string,
  params: {
    createdAfter: string
    createdBefore?: string
    statuses?: WalletTopup["status"][]
  },
): number {
  const startTs = new Date(params.createdAfter).getTime()
  const endTs = params.createdBefore
    ? new Date(params.createdBefore).getTime()
    : Number.POSITIVE_INFINITY

  return [...state.topups.values()]
    .filter((topup) => topup.userId === userId)
    .filter((topup) => {
      const createdAtTs = new Date(topup.createdAt).getTime()
      return createdAtTs >= startTs && createdAtTs <= endTs
    })
    .filter((topup) =>
      params.statuses?.length ? params.statuses.includes(topup.status) : true,
    )
    .reduce((sum, topup) => sum + topup.amountMoneyMinor, 0)
}

export function listStaleTopups(params: {
  createdBefore: string
  statuses: WalletTopup["status"][]
}): WalletTopup[] {
  const cutoffTs = new Date(params.createdBefore).getTime()
  return [...state.topups.values()]
    .filter((topup) => params.statuses.includes(topup.status))
    .filter((topup) => new Date(topup.createdAt).getTime() < cutoffTs)
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    )
}

const idemKey = (route: string, userId: string, key: string) =>
  `${route}:${userId}:${key}`

export function getIdempotency(
  route: string,
  userId: string,
  key: string,
): IdempotencyRecord | null {
  return state.idempotency.get(idemKey(route, userId, key)) ?? null
}

export function saveIdempotency(record: IdempotencyRecord): void {
  state.idempotency.set(
    idemKey(record.route, record.userId, record.key),
    record,
  )
}

export function pushSpin(params: {
  userId: string
  type?: "MANUAL" | "GROUP"
  groupDrawId?: string
  status: "COMMITTED"
  oddsN: number
  finalPriceBerries: number
  discountBerries?: number
  commissionBerries?: number
  appliedPromoCode?: string | null
  appliedGiftCode?: string | null
  winningItem: CatalogProduct
  items?: Array<{
    productId: string
    title: string
    priceMinor: number
    currency: "RUB"
    included: boolean
    isWinner: boolean
    orderIndex: number
  }>
}): SpinRecord {
  const createdAt = now()
  const finalPriceBerries = normalizeBerries(params.finalPriceBerries)
  const discountBerries = normalizeBerries(params.discountBerries ?? 0)
  const commissionBerries = normalizeBerries(params.commissionBerries ?? 0)
  const normalizedItems = (params.items ?? [
    {
      productId: params.winningItem.id,
      title: params.winningItem.title,
      priceMinor: params.winningItem.priceMinor,
      currency: params.winningItem.currency,
      included: true,
      isWinner: true,
      orderIndex: 0,
    },
  ]).map((item, index) => ({
    id: `${nextId("spitem")}_${index}`,
    productId: item.productId,
    title: item.title,
    priceMinor: item.priceMinor,
    currency: item.currency,
    included: item.included,
    isWinner: item.isWinner,
    orderIndex: item.orderIndex,
    createdAt,
  }))

  const spin: SpinRecord = {
    id: nextId("spin"),
    userId: params.userId,
    type: params.type ?? "MANUAL",
    groupDrawId: params.groupDrawId,
    status: params.status,
    oddsN: params.oddsN,
    finalPriceBerries,
    discountBerries,
    commissionBerries,
    appliedPromoCode: params.appliedPromoCode ?? null,
    appliedGiftCode: params.appliedGiftCode ?? null,
    winningItem: {
      id: params.winningItem.id,
      title: params.winningItem.title,
      priceMinor: params.winningItem.priceMinor,
      currency: params.winningItem.currency,
    },
    items: normalizedItems,
    createdAt,
    committedAt: createdAt,
    failedAt: null,
  }

  const items = state.spinsByUser.get(params.userId) ?? []
  items.unshift(spin)
  state.spinsByUser.set(params.userId, items)

  return spin
}

export function listSpins(userId: string): SpinRecord[] {
  return state.spinsByUser.get(userId) ?? []
}

export function getSpinById(userId: string, spinId: string): SpinDetailRecord | null {
  const spin = (state.spinsByUser.get(userId) ?? []).find((item) => item.id === spinId)
  if (!spin) {
    return null
  }

  return {
    ...spin,
    discountBerries: spin.discountBerries ?? 0,
    commissionBerries: spin.commissionBerries ?? 0,
    appliedPromoCode: spin.appliedPromoCode ?? null,
    appliedGiftCode: spin.appliedGiftCode ?? null,
    items: spin.items ?? [],
  }
}

export function createAuditLog(params: {
  userId?: string | null
  action: string
  entityType?: string | null
  entityId?: string | null
  diff?: Record<string, unknown> | null
  ip?: string | null
  requestId?: string | null
}): AuditLogRecord {
  const record: AuditLogRecord = {
    id: nextId("audit"),
    userId: params.userId ?? null,
    action: params.action,
    entityType: params.entityType ?? null,
    entityId: params.entityId ?? null,
    diff: params.diff ?? null,
    ip: params.ip ?? null,
    requestId: params.requestId ?? null,
    createdAt: now(),
  }

  state.auditLogs.unshift(record)
  return record
}
