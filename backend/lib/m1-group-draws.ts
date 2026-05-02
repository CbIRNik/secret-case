import { randomUUID } from 'node:crypto';
import { createError } from 'h3';
import type { H3Event } from 'h3';
import type { GroupDrawStatus, GroupUnderfillAction } from '@prisma/client';
import { getAbFlagsAdapter } from '~~/backend/lib/ab';
import { findCatalogProductsByIdsRaw } from '~~/backend/lib/m1-catalog';
import { maxBerries, normalizeBerries } from '~~/backend/lib/berries';
import { notifyGroupDrawFinalized } from '~~/backend/lib/notifications';
import { findUserById } from '~~/backend/lib/m1-store';
import { getPersistenceRepository, resolvePersistenceDriver } from '~~/backend/lib/persistence';
import { getPrismaClient } from '~~/backend/lib/persistence/prisma-client';
import type { GroupDrawDetailDto } from '~~/core/contracts/api';

type DrawStatus = 'OPEN' | 'CLOSED' | 'CANCELED' | 'EXTENDED';
type UnderfillAction = 'EXTEND' | 'CANCEL';

type GroupDrawItem = {
  id: string;
  groupDrawId: string;
  productId: string;
  snapshotPriceMinor: number;
  currency: string;
  productTitle: string;
  createdAt: string;
};

type GroupDrawEntry = {
  id: string;
  groupDrawId: string;
  userId: string;
  spinId: string | null;
  createdAt: string;
};

type GroupDrawRecord = {
  id: string;
  title: string;
  minParticipants: number;
  maxParticipants: number | null;
  scheduledAt: string | null;
  status: DrawStatus;
  underfillAction: UnderfillAction;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  items: GroupDrawItem[];
  entries: GroupDrawEntry[];
};

type MemoryGroupDrawState = {
  draws: Map<string, GroupDrawRecord>;
};

declare global {
  var __sbMemoryGroupDrawState: MemoryGroupDrawState | undefined;
}

const memoryState: MemoryGroupDrawState = globalThis.__sbMemoryGroupDrawState ?? {
  draws: new Map<string, GroupDrawRecord>(),
};
globalThis.__sbMemoryGroupDrawState = memoryState;

const ALLOWED_STATUSES = new Set<DrawStatus>(['OPEN', 'CLOSED', 'CANCELED', 'EXTENDED']);
const ALLOWED_UNDERFILL_ACTIONS = new Set<UnderfillAction>(['EXTEND', 'CANCEL']);
const GROUP_DRAW_CURRENCY = 'RUB' as const;

function toIso(date: Date | null) {
  return date ? date.toISOString() : null;
}

function parseFutureDate(value: string | null | undefined, fieldName: string): Date | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw createError({ statusCode: 422, statusMessage: `${fieldName} must be a valid ISO datetime` });
  }
  return parsed;
}

function ensureOpenLike(draw: GroupDrawRecord) {
  if (draw.status !== 'OPEN' && draw.status !== 'EXTENDED') {
    throw createError({ statusCode: 422, statusMessage: 'Group draw is not open for entries' });
  }
}

function buildDrawResponse(draw: GroupDrawRecord): GroupDrawDetailDto {
  const createdBy = findUserById(draw.createdById);
  return {
    id: draw.id,
    title: draw.title,
    minParticipants: draw.minParticipants,
    maxParticipants: draw.maxParticipants,
    scheduledAt: draw.scheduledAt,
    status: draw.status,
    underfillAction: draw.underfillAction,
    createdBy: createdBy ? { id: createdBy.id, name: createdBy.name } : null,
    createdAt: draw.createdAt,
    updatedAt: draw.updatedAt,
    items: draw.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      snapshotPriceMinor: item.snapshotPriceMinor,
      currency: GROUP_DRAW_CURRENCY,
      product: {
        id: item.productId,
        title: item.productTitle,
        priceMinor: item.snapshotPriceMinor,
        currency: GROUP_DRAW_CURRENCY,
      },
      createdAt: item.createdAt,
    })),
    entries: draw.entries.map((entry) => ({
      id: entry.id,
      userId: entry.userId,
      spinId: entry.spinId,
      createdAt: entry.createdAt,
    })),
  };
}

function calculateHoldBerries(items: { snapshotPriceMinor: number }[]) {
  const totalMinor = items.reduce((sum, item) => sum + item.snapshotPriceMinor, 0);
  return maxBerries(0.01, normalizeBerries(totalMinor / 100));
}

function selectWinnerIndex(length: number, seed: string) {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) % 2147483647;
  }
  return Math.abs(hash) % length;
}

function resolveExtensionMs(event?: H3Event) {
  const config = event && 'context' in event ? useRuntimeConfig(event) : useRuntimeConfig();
  const parsed = Number(config.mvp.groupDrawExtendMs);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 3_600_000;
  }
  return Math.floor(parsed);
}

function resolveDriver(event?: H3Event) {
  return resolvePersistenceDriver(event);
}

export async function createGroupDraw(event: H3Event, input: {
  title: string;
  minParticipants: number;
  maxParticipants?: number | null;
  scheduledAt?: string | null;
  underfillAction?: string | null;
  items: Array<{ productId: string }>;
  createdById: string;
}) {
  const title = input.title.trim();
  if (title.length < 2) {
    throw createError({ statusCode: 422, statusMessage: 'title must contain at least 2 characters' });
  }
  if (!Number.isInteger(input.minParticipants) || input.minParticipants < 1) {
    throw createError({ statusCode: 422, statusMessage: 'minParticipants must be an integer >= 1' });
  }
  if (input.maxParticipants !== null && input.maxParticipants !== undefined) {
    if (!Number.isInteger(input.maxParticipants) || input.maxParticipants < input.minParticipants) {
      throw createError({ statusCode: 422, statusMessage: 'maxParticipants must be null or >= minParticipants' });
    }
  }
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw createError({ statusCode: 422, statusMessage: 'items must be a non-empty array' });
  }
  const scheduledAt = parseFutureDate(input.scheduledAt, 'scheduledAt');
  const underfillAction = (input.underfillAction ?? 'EXTEND').toUpperCase() as UnderfillAction;
  if (!ALLOWED_UNDERFILL_ACTIONS.has(underfillAction)) {
    throw createError({ statusCode: 422, statusMessage: 'underfillAction must be EXTEND or CANCEL' });
  }

  if (resolveDriver(event) === 'prisma') {
    const prisma = getPrismaClient();
    const uniqueIds = Array.from(new Set(input.items.map((item) => item.productId)));
    const products = await prisma.product.findMany({
      where: { id: { in: uniqueIds }, deletedAt: null, status: 'ACTIVE' },
      select: { id: true, title: true, priceMinor: true, currency: true },
    });
    if (products.length !== uniqueIds.length) {
      throw createError({ statusCode: 422, statusMessage: 'one or more products are not available for draw' });
    }
    const productById = new Map(products.map((product) => [product.id, product]));
    const created = await prisma.$transaction(async (tx) => {
      const draw = await tx.groupDraw.create({
        data: {
          title,
          minParticipants: input.minParticipants,
          maxParticipants: input.maxParticipants ?? null,
          scheduledAt,
          underfillAction: underfillAction as GroupUnderfillAction,
          createdById: input.createdById,
        },
      });
      for (const productRef of input.items) {
        const product = productById.get(productRef.productId);
        if (!product) {
          throw createError({ statusCode: 422, statusMessage: 'one or more products are not available for draw' });
        }
        await tx.groupDrawItem.create({
          data: {
            groupDrawId: draw.id,
            productId: product.id,
            snapshotPriceMinor: product.priceMinor,
            currency: product.currency,
          },
        });
      }
      return draw.id;
    });
    return getGroupDrawById(event, created);
  }

  const uniqueIds = Array.from(new Set(input.items.map((item) => item.productId)));
  const products = findCatalogProductsByIdsRaw(uniqueIds).filter((item) => item.status === 'ACTIVE');
  if (products.length !== uniqueIds.length) {
    throw createError({ statusCode: 422, statusMessage: 'one or more products are not available for draw' });
  }
  const productById = new Map(products.map((product) => [product.id, product]));
  const nowIso = new Date().toISOString();
  const drawId = `gd_${randomUUID()}`;
  const draw: GroupDrawRecord = {
    id: drawId,
    title,
    minParticipants: input.minParticipants,
    maxParticipants: input.maxParticipants ?? null,
    scheduledAt: toIso(scheduledAt),
    status: 'OPEN',
    underfillAction,
    createdById: input.createdById,
    createdAt: nowIso,
    updatedAt: nowIso,
    items: input.items.map((item) => {
      const product = productById.get(item.productId);
      if (!product) {
        throw createError({ statusCode: 422, statusMessage: 'one or more products are not available for draw' });
      }
      return {
        id: `gdi_${randomUUID()}`,
        groupDrawId: drawId,
        productId: product.id,
        snapshotPriceMinor: product.priceMinor,
        currency: product.currency,
        productTitle: product.title,
        createdAt: nowIso,
      };
    }),
    entries: [],
  };
  memoryState.draws.set(draw.id, draw);
  return buildDrawResponse(draw);
}

export async function listGroupDraws(event: H3Event | undefined, params: { status?: string | null; limit?: number } = {}) {
  const requestedStatus = params.status ? params.status.toUpperCase() : null;
  const limit = Math.min(100, Math.max(1, params.limit ?? 20));

  if (resolveDriver(event) === 'prisma') {
    const prisma = getPrismaClient();
    const rows = await prisma.groupDraw.findMany({
      where: {
        deletedAt: null,
        ...(requestedStatus && ALLOWED_STATUSES.has(requestedStatus as DrawStatus)
          ? { status: requestedStatus as GroupDrawStatus }
          : {}),
      },
      orderBy: [{ scheduledAt: 'asc' }, { createdAt: 'desc' }],
      take: limit,
      include: { _count: { select: { entries: true, items: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      minParticipants: row.minParticipants,
      maxParticipants: row.maxParticipants,
      scheduledAt: row.scheduledAt ? row.scheduledAt.toISOString() : null,
      status: row.status,
      underfillAction: row.underfillAction,
      counts: {
        items: row._count.items,
        entries: row._count.entries,
      },
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }));
  }

  return Array.from(memoryState.draws.values())
    .filter((draw) => (requestedStatus && ALLOWED_STATUSES.has(requestedStatus as DrawStatus) ? draw.status === requestedStatus : true))
    .sort((left, right) => {
      const leftTs = left.scheduledAt ? new Date(left.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER;
      const rightTs = right.scheduledAt ? new Date(right.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER;
      if (leftTs === rightTs) {
        return right.createdAt.localeCompare(left.createdAt);
      }
      return leftTs - rightTs;
    })
    .slice(0, limit)
    .map((draw) => ({
      id: draw.id,
      title: draw.title,
      minParticipants: draw.minParticipants,
      maxParticipants: draw.maxParticipants,
      scheduledAt: draw.scheduledAt,
      status: draw.status,
      underfillAction: draw.underfillAction,
      counts: {
        items: draw.items.length,
        entries: draw.entries.length,
      },
      createdAt: draw.createdAt,
      updatedAt: draw.updatedAt,
    }));
}

export async function getGroupDrawById(
  event: H3Event | undefined,
  drawId: string,
): Promise<GroupDrawDetailDto> {
  if (!drawId) {
    throw createError({ statusCode: 400, statusMessage: 'id is required' });
  }

  if (resolveDriver(event) === 'prisma') {
    const prisma = getPrismaClient();
    const draw = await prisma.groupDraw.findFirst({
      where: { id: drawId, deletedAt: null },
      include: {
        createdBy: { select: { id: true, name: true } },
        items: {
          include: {
            product: {
              select: { id: true, title: true, priceMinor: true, currency: true },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        entries: {
          select: { id: true, userId: true, spinId: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!draw) {
      throw createError({ statusCode: 404, statusMessage: 'GroupDraw not found' });
    }
    return {
      id: draw.id,
      title: draw.title,
      minParticipants: draw.minParticipants,
      maxParticipants: draw.maxParticipants,
      scheduledAt: toIso(draw.scheduledAt),
      status: draw.status,
      underfillAction: draw.underfillAction,
      createdBy: draw.createdBy ? { id: draw.createdBy.id, name: draw.createdBy.name ?? 'User' } : null,
      createdAt: draw.createdAt.toISOString(),
      updatedAt: draw.updatedAt.toISOString(),
      items: draw.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        snapshotPriceMinor: item.snapshotPriceMinor,
        currency: GROUP_DRAW_CURRENCY,
        product: item.product
          ? {
              id: item.product.id,
              title: item.product.title,
              priceMinor: item.product.priceMinor,
              currency: GROUP_DRAW_CURRENCY,
            }
          : null,
        createdAt: item.createdAt.toISOString(),
      })),
      entries: draw.entries.map((entry) => ({
        id: entry.id,
        userId: entry.userId,
        spinId: entry.spinId,
        createdAt: entry.createdAt.toISOString(),
      })),
    };
  }

  const draw = memoryState.draws.get(drawId);
  if (!draw) {
    throw createError({ statusCode: 404, statusMessage: 'GroupDraw not found' });
  }
  return buildDrawResponse(draw);
}

export async function updateGroupDraw(event: H3Event | undefined, drawId: string, input: {
  title?: string;
  minParticipants?: number;
  maxParticipants?: number | null;
  scheduledAt?: string | null;
  status?: string;
  underfillAction?: string;
}) {
  if (!drawId) {
    throw createError({ statusCode: 400, statusMessage: 'id is required' });
  }
  if (Object.keys(input).length === 0) {
    throw createError({ statusCode: 400, statusMessage: 'Empty body' });
  }

  const data: {
    title?: string;
    minParticipants?: number;
    maxParticipants?: number | null;
    scheduledAt?: Date | null;
    status?: GroupDrawStatus;
    underfillAction?: GroupUnderfillAction;
  } = {};

  if (input.title !== undefined) {
    const title = input.title.trim();
    if (title.length < 2) {
      throw createError({ statusCode: 422, statusMessage: 'title must contain at least 2 characters' });
    }
    data.title = title;
  }
  if (input.minParticipants !== undefined) {
    if (!Number.isInteger(input.minParticipants) || input.minParticipants < 1) {
      throw createError({ statusCode: 422, statusMessage: 'minParticipants must be an integer >= 1' });
    }
    data.minParticipants = input.minParticipants;
  }
  if (Object.prototype.hasOwnProperty.call(input, 'maxParticipants')) {
    if (input.maxParticipants !== null && input.maxParticipants !== undefined && !Number.isInteger(input.maxParticipants)) {
      throw createError({ statusCode: 422, statusMessage: 'maxParticipants must be integer or null' });
    }
    data.maxParticipants = input.maxParticipants ?? null;
  }
  if (Object.prototype.hasOwnProperty.call(input, 'scheduledAt')) {
    data.scheduledAt = parseFutureDate(input.scheduledAt, 'scheduledAt');
  }
  if (input.status !== undefined) {
    const status = input.status.toUpperCase() as DrawStatus;
    if (!ALLOWED_STATUSES.has(status)) {
      throw createError({ statusCode: 422, statusMessage: 'status must be OPEN, CLOSED, CANCELED or EXTENDED' });
    }
    data.status = status as GroupDrawStatus;
  }
  if (input.underfillAction !== undefined) {
    const action = input.underfillAction.toUpperCase() as UnderfillAction;
    if (!ALLOWED_UNDERFILL_ACTIONS.has(action)) {
      throw createError({ statusCode: 422, statusMessage: 'underfillAction must be EXTEND or CANCEL' });
    }
    data.underfillAction = action as GroupUnderfillAction;
  }

  if (resolveDriver(event) === 'prisma') {
    const prisma = getPrismaClient();
    const current = await prisma.groupDraw.findFirst({
      where: { id: drawId, deletedAt: null },
      select: { id: true, minParticipants: true, maxParticipants: true },
    });
    if (!current) {
      throw createError({ statusCode: 404, statusMessage: 'GroupDraw not found' });
    }
    const nextMin = data.minParticipants ?? current.minParticipants;
    const nextMax = Object.prototype.hasOwnProperty.call(data, 'maxParticipants')
      ? (data.maxParticipants ?? null)
      : current.maxParticipants;
    if (nextMax !== null && nextMax < nextMin) {
      throw createError({ statusCode: 422, statusMessage: 'maxParticipants must be null or >= minParticipants' });
    }
    await prisma.groupDraw.update({
      where: { id: drawId },
      data,
    });
    return getGroupDrawById(event, drawId);
  }

  const draw = memoryState.draws.get(drawId);
  if (!draw) {
    throw createError({ statusCode: 404, statusMessage: 'GroupDraw not found' });
  }
  const nextMin = data.minParticipants ?? draw.minParticipants;
  const nextMax = Object.prototype.hasOwnProperty.call(data, 'maxParticipants')
    ? (data.maxParticipants ?? null)
    : draw.maxParticipants;
  if (nextMax !== null && nextMax < nextMin) {
    throw createError({ statusCode: 422, statusMessage: 'maxParticipants must be null or >= minParticipants' });
  }
  if (data.title !== undefined) {
    draw.title = data.title;
  }
  if (data.minParticipants !== undefined) {
    draw.minParticipants = data.minParticipants;
  }
  if (Object.prototype.hasOwnProperty.call(data, 'maxParticipants')) {
    draw.maxParticipants = data.maxParticipants ?? null;
  }
  if (Object.prototype.hasOwnProperty.call(data, 'scheduledAt')) {
    draw.scheduledAt = toIso(data.scheduledAt ?? null);
  }
  if (data.status !== undefined) {
    draw.status = data.status;
  }
  if (data.underfillAction !== undefined) {
    draw.underfillAction = data.underfillAction;
  }
  draw.updatedAt = new Date().toISOString();
  return buildDrawResponse(draw);
}

export async function joinGroupDraw(event: H3Event, params: { drawId: string; userId: string; idempotencyKey: string }) {
  const repository = getPersistenceRepository(event);

  if (resolveDriver(event) === 'prisma') {
    const prisma = getPrismaClient();
    const draw = await prisma.groupDraw.findFirst({
      where: { id: params.drawId, deletedAt: null },
      include: {
        items: { select: { snapshotPriceMinor: true } },
        entries: { select: { id: true, userId: true } },
      },
    });
    if (!draw) {
      throw createError({ statusCode: 404, statusMessage: 'GroupDraw not found' });
    }
    if (draw.status !== 'OPEN' && draw.status !== 'EXTENDED') {
      throw createError({ statusCode: 422, statusMessage: 'Group draw is not open for entries' });
    }
    if (draw.maxParticipants !== null && draw.entries.length >= draw.maxParticipants) {
      throw createError({ statusCode: 422, statusMessage: 'Group draw reached max participants' });
    }
    if (draw.entries.some((entry) => entry.userId === params.userId)) {
      throw createError({ statusCode: 409, statusMessage: 'User already joined this draw' });
    }
    const holdBerries = calculateHoldBerries(draw.items);
    await repository.pushWalletEntry(params.userId, {
      type: 'HOLD',
      reason: 'GROUP_DRAW_ENTRY_HOLD',
      amountBerries: holdBerries,
      externalRef: `group-draw:${params.drawId}:${params.idempotencyKey}`,
      metadata: { drawId: params.drawId },
    });
    const entry = await prisma.groupDrawEntry.create({
      data: {
        groupDrawId: params.drawId,
        userId: params.userId,
      },
    });
    return {
      id: entry.id,
      groupDrawId: entry.groupDrawId,
      userId: entry.userId,
      spinId: entry.spinId,
      holdBerries,
      createdAt: entry.createdAt.toISOString(),
    };
  }

  const draw = memoryState.draws.get(params.drawId);
  if (!draw) {
    throw createError({ statusCode: 404, statusMessage: 'GroupDraw not found' });
  }
  ensureOpenLike(draw);
  if (draw.maxParticipants !== null && draw.entries.length >= draw.maxParticipants) {
    throw createError({ statusCode: 422, statusMessage: 'Group draw reached max participants' });
  }
  if (draw.entries.some((entry) => entry.userId === params.userId)) {
    throw createError({ statusCode: 409, statusMessage: 'User already joined this draw' });
  }
  const holdBerries = calculateHoldBerries(draw.items);
  await repository.pushWalletEntry(params.userId, {
    type: 'HOLD',
    reason: 'GROUP_DRAW_ENTRY_HOLD',
    amountBerries: holdBerries,
    externalRef: `group-draw:${params.drawId}:${params.idempotencyKey}`,
    metadata: { drawId: params.drawId },
  });
  const entry: GroupDrawEntry = {
    id: `gde_${randomUUID()}`,
    groupDrawId: params.drawId,
    userId: params.userId,
    spinId: null,
    createdAt: new Date().toISOString(),
  };
  draw.entries.push(entry);
  draw.updatedAt = new Date().toISOString();
  return {
    id: entry.id,
    groupDrawId: entry.groupDrawId,
    userId: entry.userId,
    spinId: entry.spinId,
    holdBerries,
    createdAt: entry.createdAt,
  };
}

async function finalizeToClosed(event: H3Event | undefined, draw: GroupDrawRecord) {
  const repository = getPersistenceRepository(event);
  const holdBerries = calculateHoldBerries(draw.items);
  for (const entry of draw.entries) {
    await repository.pushWalletEntry(entry.userId, {
      type: 'RELEASE',
      reason: 'GROUP_DRAW_ENTRY_RELEASE',
      amountBerries: holdBerries,
      externalRef: `group-draw:${draw.id}:release:${entry.id}`,
    });
    await repository.pushWalletEntry(entry.userId, {
      type: 'DEBIT',
      reason: 'GROUP_DRAW_SPIN_PAYMENT',
      amountBerries: holdBerries,
      externalRef: `group-draw:${draw.id}:debit:${entry.id}`,
    });
    const winner = draw.items[selectWinnerIndex(draw.items.length, `${draw.id}:${entry.userId}:${entry.id}`)]!;
    const spin = await repository.pushSpin({
      userId: entry.userId,
      status: 'COMMITTED',
      oddsN: draw.items.length,
      finalPriceBerries: holdBerries,
      type: 'GROUP',
      groupDrawId: draw.id,
      winningItem: {
        id: winner.productId,
        title: winner.productTitle,
        priceMinor: winner.snapshotPriceMinor,
        currency: 'RUB',
        sellerId: 'group-draw',
        imageUrls: [],
        status: 'ACTIVE',
        source: 'LOCAL',
        version: 1,
        createdAt: winner.createdAt,
        updatedAt: winner.createdAt,
      },
    });
    entry.spinId = spin.id;
  }
}

async function releaseAllHolds(event: H3Event | undefined, draw: GroupDrawRecord) {
  const repository = getPersistenceRepository(event);
  const holdBerries = calculateHoldBerries(draw.items);
  for (const entry of draw.entries) {
    await repository.pushWalletEntry(entry.userId, {
      type: 'RELEASE',
      reason: 'GROUP_DRAW_CANCELED_RELEASE',
      amountBerries: holdBerries,
      externalRef: `group-draw:${draw.id}:cancel:${entry.id}`,
    });
  }
}

async function sendGroupDrawFinalizedNotifications(event: H3Event | undefined, draw: GroupDrawRecord) {
  if (!event) {
    return;
  }
  if (resolveDriver(event) !== 'prisma') {
    return;
  }
  const userIds = [...new Set(draw.entries.map((entry) => entry.userId))];
  await Promise.all(
    userIds.map((userId) =>
      notifyGroupDrawFinalized(event, {
        userId,
        groupDrawId: draw.id,
        title: draw.title,
      }),
    ),
  );
}

export async function finalizeGroupDraw(event: H3Event | undefined, drawId: string) {
  const detail = await getGroupDrawById(event, drawId);
  const draw: GroupDrawRecord = {
    id: detail.id,
    title: detail.title,
    minParticipants: detail.minParticipants,
    maxParticipants: detail.maxParticipants,
    scheduledAt: detail.scheduledAt,
    status: detail.status as DrawStatus,
    underfillAction: detail.underfillAction as UnderfillAction,
    createdById: detail.createdBy?.id ?? '',
    createdAt: detail.createdAt,
    updatedAt: detail.updatedAt,
    items: detail.items.map((item) => ({
      id: item.id,
      groupDrawId: detail.id,
      productId: item.productId,
      snapshotPriceMinor: item.snapshotPriceMinor,
      currency: item.currency,
      productTitle: item.product?.title ?? 'Unknown product',
      createdAt: item.createdAt,
    })),
    entries: detail.entries.map((entry) => ({
      id: entry.id,
      groupDrawId: detail.id,
      userId: entry.userId,
      spinId: entry.spinId ?? null,
      createdAt: entry.createdAt,
    })),
  };
  if (draw.status === 'CLOSED' || draw.status === 'CANCELED') {
    return detail;
  }

  if (draw.entries.length >= draw.minParticipants) {
    if (resolveDriver(event) === 'prisma') {
      const repository = getPersistenceRepository(event);
      const holdBerries = calculateHoldBerries(draw.items);
      const prisma = getPrismaClient();
      for (const entry of draw.entries) {
        await repository.pushWalletEntry(entry.userId, {
          type: 'RELEASE',
          reason: 'GROUP_DRAW_ENTRY_RELEASE',
          amountBerries: holdBerries,
          externalRef: `group-draw:${draw.id}:release:${entry.id}`,
        });
        await repository.pushWalletEntry(entry.userId, {
          type: 'DEBIT',
          reason: 'GROUP_DRAW_SPIN_PAYMENT',
          amountBerries: holdBerries,
          externalRef: `group-draw:${draw.id}:debit:${entry.id}`,
        });
        const winner = draw.items[selectWinnerIndex(draw.items.length, `${draw.id}:${entry.userId}:${entry.id}`)]!;
        const spin = await repository.pushSpin({
          userId: entry.userId,
          status: 'COMMITTED',
          oddsN: draw.items.length,
          finalPriceBerries: holdBerries,
          type: 'GROUP',
          groupDrawId: draw.id,
          winningItem: {
            id: winner.productId,
            title: winner.productTitle,
            priceMinor: winner.snapshotPriceMinor,
            currency: 'RUB',
            sellerId: 'group-draw',
            imageUrls: [],
            status: 'ACTIVE',
            source: 'LOCAL',
            version: 1,
            createdAt: winner.createdAt,
            updatedAt: winner.createdAt,
          },
        });
        await prisma.groupDrawEntry.update({
          where: { id: entry.id },
          data: { spinId: spin.id },
        });
      }
      await prisma.groupDraw.update({
        where: { id: draw.id },
        data: { status: 'CLOSED' },
      });
    } else {
      await finalizeToClosed(event, draw);
      const stored = memoryState.draws.get(draw.id);
      if (stored) {
        stored.entries = draw.entries.map((entry) => ({ ...entry }));
        stored.updatedAt = new Date().toISOString();
      }
      await updateGroupDraw(event, draw.id, { status: 'CLOSED' });
    }
    await sendGroupDrawFinalizedNotifications(event, draw);
    return getGroupDrawById(event, draw.id);
  }

  const adapter = getAbFlagsAdapter(event);
  const flags = await adapter.getFlags({ userId: null, keys: ['group_draw_underfill_action'] });
  const fromFlag = typeof flags.group_draw_underfill_action === 'string'
    ? flags.group_draw_underfill_action.toUpperCase()
    : null;
  const action = draw.underfillAction === 'CANCEL'
    ? 'CANCEL'
    : ((ALLOWED_UNDERFILL_ACTIONS.has(fromFlag as UnderfillAction)
      ? fromFlag
      : draw.underfillAction) as UnderfillAction);

  if (action === 'CANCEL') {
    if (resolveDriver(event) === 'prisma') {
      const repository = getPersistenceRepository(event);
      const holdBerries = calculateHoldBerries(draw.items);
      for (const entry of draw.entries) {
        await repository.pushWalletEntry(entry.userId, {
          type: 'RELEASE',
          reason: 'GROUP_DRAW_CANCELED_RELEASE',
          amountBerries: holdBerries,
          externalRef: `group-draw:${draw.id}:cancel:${entry.id}`,
        });
      }
      const prisma = getPrismaClient();
      await prisma.groupDraw.update({
        where: { id: draw.id },
        data: { status: 'CANCELED' },
      });
    } else {
      await releaseAllHolds(event, draw);
      await updateGroupDraw(event, draw.id, { status: 'CANCELED' });
    }
    await sendGroupDrawFinalizedNotifications(event, draw);
    return getGroupDrawById(event, draw.id);
  }

  const nextSchedule = new Date((draw.scheduledAt ? new Date(draw.scheduledAt).getTime() : Date.now()) + resolveExtensionMs(event));
  await updateGroupDraw(event, draw.id, {
    status: 'EXTENDED',
    scheduledAt: nextSchedule.toISOString(),
  });
  return getGroupDrawById(event, draw.id);
}

export async function finalizeDueGroupDraws(event?: H3Event) {
  const nowIso = new Date().toISOString();
  const due = (await listGroupDraws(event, { limit: 100 }))
    .filter((draw) => (draw.status === 'OPEN' || draw.status === 'EXTENDED') && draw.scheduledAt !== null && draw.scheduledAt <= nowIso);
  for (const draw of due) {
    await finalizeGroupDraw(event, draw.id);
  }
  return due.length;
}
