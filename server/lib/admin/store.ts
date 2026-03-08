import type { H3Event } from 'h3';
import { Prisma } from '@prisma/client';
import { listUsers } from '../m1-store';
import { getPrismaClient } from '../persistence/prisma-client';

export type AdminAuditLogEntry = {
  id: string;
  actorUserId: string;
  action: string;
  entity: string;
  entityId: string;
  details?: Record<string, unknown>;
  createdAt: string;
};

export type AdminExperiment = {
  id: string;
  key: string;
  name: string;
  description?: string;
  flagKey: string;
  trafficBp: number;
  status: 'DRAFT' | 'RUNNING' | 'PAUSED' | 'CLOSED';
  variants: Array<{
    name: string;
    value: string | number | boolean;
    weightBp: number;
    isControl: boolean;
  }>;
  createdAt: string;
  updatedAt: string;
};

type InMemoryAdminState = {
  appConfig: Map<string, { value: unknown; updatedAt: string }>;
  auditLogs: AdminAuditLogEntry[];
  experiments: AdminExperiment[];
};

declare global {
  // eslint-disable-next-line no-var
  var __sbAdminState: InMemoryAdminState | undefined;
}

const memoryState: InMemoryAdminState = globalThis.__sbAdminState ?? {
  appConfig: new Map(),
  auditLogs: [],
  experiments: [],
};

globalThis.__sbAdminState = memoryState;

const APP_CONFIG_AUDIT_KEY = '__admin.audit.logs';
const APP_CONFIG_EXPERIMENTS_KEY = '__admin.experiments';

const nowIso = () => new Date().toISOString();
const randomId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
const toPrismaJson = (value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull =>
  value === null || value === undefined
    ? Prisma.JsonNull
    : (JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue);

function isPrismaDriver(event: H3Event) {
  const config = useRuntimeConfig(event);
  return config.mvp.persistenceDriver === 'prisma';
}

export const ADMIN_CONFIG_KEYS = [
  'walletStartBonusBerries',
  'walletBerriesRate',
  'spinCaseCommissionBerries',
  'antiFraudEnabled',
  'antiFraudMaxTopupMinor',
  'antiFraudMaxSpinItems',
  'antiFraudMaxGiftRedeemsPerMinute',
  'topupLimitsEnabled',
  'topupMinMoneyMinor',
  'topupMaxMoneyMinor',
  'topupDailyLimitMoneyMinor',
  'topupMonthlyLimitMoneyMinor',
  'paymentProvider',
  'mockAdaptersEnabled',
  'thumbnailResizeEnabled',
] as const;

export type AdminConfigKey = (typeof ADMIN_CONFIG_KEYS)[number];

function parseRuntimeValue(key: AdminConfigKey, value: string) {
  if (['antiFraudEnabled', 'topupLimitsEnabled', 'mockAdaptersEnabled', 'thumbnailResizeEnabled'].includes(key)) {
    return value === 'true';
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : value;
}

export function getDefaultAdminConfig(event: H3Event): Record<AdminConfigKey, unknown> {
  const mvp = useRuntimeConfig(event).mvp;
  return {
    walletStartBonusBerries: parseRuntimeValue('walletStartBonusBerries', String(mvp.walletStartBonusBerries)),
    walletBerriesRate: parseRuntimeValue('walletBerriesRate', String(mvp.walletBerriesRate)),
    spinCaseCommissionBerries: parseRuntimeValue('spinCaseCommissionBerries', String(mvp.spinCaseCommissionBerries)),
    antiFraudEnabled: parseRuntimeValue('antiFraudEnabled', String(mvp.antiFraudEnabled)),
    antiFraudMaxTopupMinor: parseRuntimeValue('antiFraudMaxTopupMinor', String(mvp.antiFraudMaxTopupMinor)),
    antiFraudMaxSpinItems: parseRuntimeValue('antiFraudMaxSpinItems', String(mvp.antiFraudMaxSpinItems)),
    antiFraudMaxGiftRedeemsPerMinute: parseRuntimeValue('antiFraudMaxGiftRedeemsPerMinute', String(mvp.antiFraudMaxGiftRedeemsPerMinute)),
    topupLimitsEnabled: parseRuntimeValue('topupLimitsEnabled', String(mvp.topupLimitsEnabled)),
    topupMinMoneyMinor: parseRuntimeValue('topupMinMoneyMinor', String(mvp.topupMinMoneyMinor)),
    topupMaxMoneyMinor: parseRuntimeValue('topupMaxMoneyMinor', String(mvp.topupMaxMoneyMinor)),
    topupDailyLimitMoneyMinor: Number(mvp.topupDailyLimitMoneyMinor),
    topupMonthlyLimitMoneyMinor: Number(mvp.topupMonthlyLimitMoneyMinor),
    paymentProvider: String(mvp.paymentProvider),
    mockAdaptersEnabled: true,
    thumbnailResizeEnabled: false,
  };
}

export async function getAdminConfig(event: H3Event) {
  const defaults = getDefaultAdminConfig(event);

  if (!isPrismaDriver(event)) {
    const result = { ...defaults } as Record<AdminConfigKey, unknown>;
    for (const key of ADMIN_CONFIG_KEYS) {
      if (memoryState.appConfig.has(key)) {
        result[key] = memoryState.appConfig.get(key)?.value;
      }
    }

    return result;
  }

  const prisma = getPrismaClient();
  const rows = await prisma.appConfig.findMany({
    where: { key: { in: [...ADMIN_CONFIG_KEYS] } },
  });

  const result = { ...defaults } as Record<AdminConfigKey, unknown>;
  for (const row of rows) {
    if (ADMIN_CONFIG_KEYS.includes(row.key as AdminConfigKey)) {
      result[row.key as AdminConfigKey] = row.value;
    }
  }

  return result;
}

export async function setAdminConfig(event: H3Event, patch: Partial<Record<AdminConfigKey, unknown>>) {
  const entries = Object.entries(patch).filter(([key]) => ADMIN_CONFIG_KEYS.includes(key as AdminConfigKey));

  if (!entries.length) {
    return getAdminConfig(event);
  }

  if (!isPrismaDriver(event)) {
    const updatedAt = nowIso();
    for (const [key, value] of entries) {
      memoryState.appConfig.set(key, { value, updatedAt });
    }
    return getAdminConfig(event);
  }

  const prisma = getPrismaClient();
  await prisma.$transaction(
    entries.map(([key, value]) =>
      prisma.appConfig.upsert({
        where: { key },
        update: { value: toPrismaJson(value) },
        create: { key, value: toPrismaJson(value) },
      }),
    ),
  );

  return getAdminConfig(event);
}

export async function deleteAdminConfigKey(event: H3Event, key: string) {
  if (!ADMIN_CONFIG_KEYS.includes(key as AdminConfigKey)) {
    return false;
  }

  if (!isPrismaDriver(event)) {
    return memoryState.appConfig.delete(key);
  }

  const prisma = getPrismaClient();
  await prisma.appConfig.deleteMany({ where: { key } });
  return true;
}

async function readSystemArray<T>(event: H3Event, key: string, fallback: T[]): Promise<T[]> {
  if (!isPrismaDriver(event)) {
    if (key === APP_CONFIG_AUDIT_KEY) {
      return memoryState.auditLogs as unknown as T[];
    }

    if (key === APP_CONFIG_EXPERIMENTS_KEY) {
      return memoryState.experiments as unknown as T[];
    }

    return fallback;
  }

  const prisma = getPrismaClient();
  const row = await prisma.appConfig.findUnique({ where: { key } });
  const data = row?.value;
  return Array.isArray(data) ? (data as unknown as T[]) : fallback;
}

async function writeSystemArray<T>(event: H3Event, key: string, value: T[]) {
  if (!isPrismaDriver(event)) {
    if (key === APP_CONFIG_AUDIT_KEY) {
      memoryState.auditLogs = value as unknown as AdminAuditLogEntry[];
      return;
    }

    if (key === APP_CONFIG_EXPERIMENTS_KEY) {
      memoryState.experiments = value as unknown as AdminExperiment[];
      return;
    }

    return;
  }

  const prisma = getPrismaClient();
  await prisma.appConfig.upsert({
    where: { key },
    update: { value: toPrismaJson(value) },
    create: { key, value: toPrismaJson(value) },
  });
}

export async function listAuditLogs(event: H3Event) {
  const logs = await readSystemArray<AdminAuditLogEntry>(event, APP_CONFIG_AUDIT_KEY, []);
  return logs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function appendAuditLog(
  event: H3Event,
  input: Omit<AdminAuditLogEntry, 'id' | 'createdAt'>,
) {
  const current = await readSystemArray<AdminAuditLogEntry>(event, APP_CONFIG_AUDIT_KEY, []);
  const next: AdminAuditLogEntry = {
    id: randomId('audit'),
    createdAt: nowIso(),
    ...input,
  };

  const updated = [next, ...current].slice(0, 500);
  await writeSystemArray(event, APP_CONFIG_AUDIT_KEY, updated);
  return next;
}

export async function listExperiments(event: H3Event) {
  return readSystemArray<AdminExperiment>(event, APP_CONFIG_EXPERIMENTS_KEY, []);
}

export async function createExperiment(
  event: H3Event,
  input: Omit<AdminExperiment, 'id' | 'createdAt' | 'updatedAt' | 'status'>,
) {
  const all = await listExperiments(event);
  const now = nowIso();
  const created: AdminExperiment = {
    id: randomId('exp'),
    createdAt: now,
    updatedAt: now,
    status: 'DRAFT',
    ...input,
  };

  all.unshift(created);
  await writeSystemArray(event, APP_CONFIG_EXPERIMENTS_KEY, all);
  return created;
}

export async function updateExperimentStatus(
  event: H3Event,
  experimentId: string,
  status: AdminExperiment['status'],
) {
  const all = await listExperiments(event);
  const item = all.find((entry) => entry.id === experimentId);
  if (!item) {
    return null;
  }

  item.status = status;
  item.updatedAt = nowIso();
  await writeSystemArray(event, APP_CONFIG_EXPERIMENTS_KEY, all);
  return item;
}

export async function getAdminDashboardFallback() {
  const users = listUsers();
  return {
    totalUsers: users.length,
    activeUsers: users.length,
    blockedUsers: 0,
    spinsToday: 0,
    revenueTodayBerries: 0,
    walletBalanceBerries: users.reduce((acc, user) => {
      try {
        const wallet = (globalThis.__sbMemoryStoreState?.wallets.get(user.id) ?? null) as { balanceBerries: number } | null;
        return acc + (wallet?.balanceBerries ?? 0);
      } catch {
        return acc;
      }
    }, 0),
    walletHoldBerries: 0,
    last7Days: [],
  };
}
