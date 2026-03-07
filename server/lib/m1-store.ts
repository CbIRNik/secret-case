import type {
  IdempotencyRecord,
  Session,
  SpinRecord,
  User,
  Wallet,
  WalletEntry,
  WalletTopup,
} from "./m1-types"
import type { CatalogProduct } from "./m1-catalog"

const now = () => new Date().toISOString()

type InMemoryStoreState = {
  users: Map<string, User>
  sessions: Map<string, Session>
  wallets: Map<string, Wallet>
  entriesByUser: Map<string, WalletEntry[]>
  topups: Map<string, WalletTopup>
  idempotency: Map<string, IdempotencyRecord>
  spinsByUser: Map<string, SpinRecord[]>
  seq: number
}

declare global {
  // Keep memory storage stable across hot-reload cycles.
  // eslint-disable-next-line no-var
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
  seq: 0,
}

globalThis.__sbMemoryStoreState = state

const nextId = (prefix: string) => `${prefix}_${Date.now()}_${++state.seq}`

export function createUser(params: {
  email: string
  name: string
  roles: User["roles"]
  startBonus: number
}): User {
  const id = nextId("usr")
  const user: User = {
    id,
    email: params.email,
    name: params.name,
    roles: params.roles,
    createdAt: now(),
  }

  state.users.set(id, user)
  state.wallets.set(id, {
    userId: id,
    balanceBerries: params.startBonus,
    holdBerries: 0,
    updatedAt: now(),
  })

  if (params.startBonus > 0) {
    pushWalletEntry(id, {
      type: "CREDIT",
      reason: "REGISTRATION_BONUS",
      amountBerries: params.startBonus,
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
  const isCredit =
    params.type === "CREDIT" ||
    params.type === "REFUND" ||
    params.type === "RELEASE"

  if (params.type === "HOLD") {
    wallet.balanceBerries -= params.amountBerries
    wallet.holdBerries += params.amountBerries
  } else if (params.type === "DEBIT") {
    wallet.balanceBerries -= params.amountBerries
  } else if (params.type === "RELEASE") {
    wallet.holdBerries -= params.amountBerries
    wallet.balanceBerries += params.amountBerries
  } else {
    wallet.balanceBerries += isCredit
      ? params.amountBerries
      : -params.amountBerries
  }

  wallet.updatedAt = now()

  const entry: WalletEntry = {
    id: nextId("wle"),
    userId,
    type: params.type,
    reason: params.reason,
    amountBerries: params.amountBerries,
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
  idempotencyKey: string
  rate: number
}): WalletTopup {
  const berriesCredited = Math.floor(
    (params.amountMoneyMinor / 100) * params.rate,
  )
  const topup: WalletTopup = {
    id: nextId("topup"),
    userId: params.userId,
    amountMoneyMinor: params.amountMoneyMinor,
    currency: params.currency,
    berriesCredited,
    rate: params.rate,
    idempotencyKey: params.idempotencyKey,
    status: "CREATED",
    createdAt: now(),
    updatedAt: now(),
  }

  state.topups.set(topup.id, topup)
  return topup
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

  topup.status = "SUCCEEDED"
  topup.updatedAt = now()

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
  status: "COMMITTED"
  oddsN: number
  finalPriceBerries: number
  winningItem: CatalogProduct
}): SpinRecord {
  const spin: SpinRecord = {
    id: nextId("spin"),
    userId: params.userId,
    status: params.status,
    oddsN: params.oddsN,
    finalPriceBerries: params.finalPriceBerries,
    winningItem: {
      id: params.winningItem.id,
      title: params.winningItem.title,
      priceMinor: params.winningItem.priceMinor,
      currency: params.winningItem.currency,
    },
    createdAt: now(),
  }

  const items = state.spinsByUser.get(params.userId) ?? []
  items.unshift(spin)
  state.spinsByUser.set(params.userId, items)

  return spin
}

export function listSpins(userId: string): SpinRecord[] {
  return state.spinsByUser.get(userId) ?? []
}
