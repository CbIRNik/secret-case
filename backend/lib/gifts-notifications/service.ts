import { createError, type H3Event } from "h3";
import { trackAbEvent } from "~~/backend/lib/ab/tracking";
import { requireAntiFraudPass } from "~~/backend/lib/anti-fraud";
import { normalizeBerries } from "~~/backend/lib/berries";
import { withIdempotency } from "~~/backend/lib/critical/idempotency";
import { createGiftCode, redeemGiftCode } from "~~/backend/lib/m1-discounts";
import { notifyGiftRedeemed } from "~~/backend/lib/notifications";
import type { PersistenceRepository } from "~~/backend/lib/persistence/contract";
import type {
  GiftCodeResponse,
  NotificationDto,
  NotificationsMarkAllReadResponse,
  NotificationsResponse,
} from "~~/core/contracts/api";
import {
  NOTIFICATIONS_DEFAULT_PAGE_SIZE,
  NOTIFICATIONS_MAX_PAGE_SIZE,
} from "~~/shared/config/notifications";

type NotificationsQuery = {
  unreadOnly?: boolean | "true" | "false";
  page?: number;
  pageSize?: number;
  limit?: number;
};

function normalizeNotificationsPage(query: NotificationsQuery) {
  const unreadOnly = query.unreadOnly === true || query.unreadOnly === "true";
  const requestedPage = Number(query.page ?? 1);
  const page = Number.isFinite(requestedPage) ? Math.max(1, Math.floor(requestedPage)) : 1;
  const requestedPageSize = Number(
    query.pageSize ?? query.limit ?? NOTIFICATIONS_DEFAULT_PAGE_SIZE,
  );
  const pageSize = Number.isFinite(requestedPageSize)
    ? Math.max(1, Math.min(NOTIFICATIONS_MAX_PAGE_SIZE, Math.floor(requestedPageSize)))
    : NOTIFICATIONS_DEFAULT_PAGE_SIZE;

  return {
    unreadOnly,
    page,
    pageSize,
    offset: (page - 1) * pageSize,
  };
}

export async function redeemGiftCodeFlow(args: {
  event: H3Event;
  repository: PersistenceRepository;
  userId: string;
  code: string;
}): Promise<GiftCodeResponse> {
  const result = await withIdempotency(args.event, args.repository, {
    route: "/api/v1/gifts/redeem",
    userId: args.userId,
    run: async () => {
      await requireAntiFraudPass(args.event, {
        action: "GIFT_REDEEM",
        userId: args.userId,
      });

      const redeemed = await redeemGiftCode({
        repository: args.repository,
        userId: args.userId,
        code: args.code,
      });

      await trackAbEvent(args.event, {
        eventTypeKey: "gift_redeemed",
        userId: args.userId,
        props: {
          code: redeemed.code,
          discountBerries: redeemed.discountBerries,
        },
      });

      await notifyGiftRedeemed(args.event, {
        userId: args.userId,
        code: redeemed.code,
        discountBerries: redeemed.discountBerries,
        expiresAt: redeemed.expiresAt,
      });

      return redeemed;
    },
  });

  return result.response;
}

export async function issueGiftCodeFlow(args: {
  repository: PersistenceRepository;
  issuerId: string;
  maxUses: number;
  discountBerries: number;
  ttlHours?: number;
}): Promise<GiftCodeResponse> {
  return createGiftCode({
    repository: args.repository,
    issuerId: args.issuerId,
    maxUses: args.maxUses,
    discountBerries: normalizeBerries(args.discountBerries),
    ttlHours: args.ttlHours,
  });
}

export async function listNotificationsPage(args: {
  repository: PersistenceRepository;
  userId: string;
  query: NotificationsQuery;
}): Promise<NotificationsResponse> {
  const pagination = normalizeNotificationsPage(args.query);
  const [items, unreadCount, total] = await Promise.all([
    args.repository.listNotifications(args.userId, {
      unreadOnly: pagination.unreadOnly,
      limit: pagination.pageSize,
      offset: pagination.offset,
    }),
    args.repository.getUnreadNotificationsCount(args.userId),
    args.repository.getNotificationsCount(args.userId, {
      unreadOnly: pagination.unreadOnly,
    }),
  ]);

  return {
    items,
    unreadCount,
    total,
    page: pagination.page,
    pageSize: pagination.pageSize,
  };
}

export async function markNotificationReadFlow(args: {
  repository: PersistenceRepository;
  userId: string;
  notificationId: string;
}): Promise<{ item: NotificationDto }> {
  const item = await args.repository.markNotificationAsRead(args.userId, args.notificationId);
  if (!item) {
    throw createError({ statusCode: 404, statusMessage: "Notification not found" });
  }

  return { item };
}

export async function markAllNotificationsReadFlow(args: {
  repository: PersistenceRepository;
  userId: string;
}): Promise<NotificationsMarkAllReadResponse> {
  const updatedCount = await args.repository.markAllNotificationsAsRead(args.userId);
  return { updatedCount };
}
