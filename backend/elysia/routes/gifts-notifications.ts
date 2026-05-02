import { Elysia } from "elysia";
import { z } from "zod";
import { requireAnyRole, requireBuyerRole, requireSellerRole } from "~~/backend/lib/m1-auth";
import {
  issueGiftCodeFlow,
  listNotificationsPage,
  markAllNotificationsReadFlow,
  markNotificationReadFlow,
  redeemGiftCodeFlow,
} from "~~/backend/lib/gifts-notifications/service";
import { getPersistenceRepository } from "~~/backend/lib/persistence";
import { promoCodeSchema } from "~~/backend/lib/validation";
import { requestMutationOptions, runRequestHandler } from "../lib/request-event";
import type {
  GiftCodeResponse,
  NotificationDto,
  NotificationsMarkAllReadResponse,
  NotificationsResponse,
} from "~~/core/contracts/api";

const redeemGiftBodySchema = z.object({ code: promoCodeSchema });
const issueGiftBodySchema = z.object({
  maxUses: z.number().int().positive().max(100_000),
  discountBerries: z.number().positive().max(1_000_000_000),
  ttlHours: z.number().int().positive().max(24 * 365).optional(),
});
const notificationsQuerySchema = z.object({
  unreadOnly: z.union([z.boolean(), z.literal("true"), z.literal("false")]).optional(),
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().optional(),
});
const notificationIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(128),
});

export function giftNotificationRoutes() {
  return new Elysia({ name: "gift-notification-routes" })
    .post("/v1/gifts/redeem", (context): Promise<GiftCodeResponse> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireBuyerRole(event);
        const body = redeemGiftBodySchema.parse(context.body ?? {});

        return redeemGiftCodeFlow({
          event,
          repository,
          userId: user.id,
          code: body.code,
        });
      }, requestMutationOptions(context)),
      { body: redeemGiftBodySchema },
    )
    .post("/v1/issuer/gifts", (context): Promise<GiftCodeResponse> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireSellerRole(event);
        const body = issueGiftBodySchema.parse(context.body ?? {});

        return issueGiftCodeFlow({
          repository,
          issuerId: user.id,
          maxUses: body.maxUses,
          discountBerries: body.discountBerries,
          ttlHours: body.ttlHours,
        });
      }, requestMutationOptions(context)),
      { body: issueGiftBodySchema },
    )
    .get("/v1/notifications", (context): Promise<NotificationsResponse> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireAnyRole(event, ["BUYER", "SELLER", "MODERATOR", "ADMIN"]);
        const query = notificationsQuerySchema.parse(context.query ?? {});
        return listNotificationsPage({
          repository,
          userId: user.id,
          query,
        });
      }),
      { query: notificationsQuerySchema },
    )
    .post("/v1/notifications/:id/read", (context): Promise<{ item: NotificationDto }> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireAnyRole(event, ["BUYER", "SELLER", "MODERATOR", "ADMIN"]);
        const params = notificationIdParamsSchema.parse(context.params ?? {});

        return markNotificationReadFlow({
          repository,
          userId: user.id,
          notificationId: params.id,
        });
      }, requestMutationOptions(context, context.params)),
      { params: notificationIdParamsSchema },
    )
    .post("/v1/notifications/read-all", (context): Promise<NotificationsMarkAllReadResponse> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireAnyRole(event, ["BUYER", "SELLER", "MODERATOR", "ADMIN"]);
        return markAllNotificationsReadFlow({
          repository,
          userId: user.id,
        });
      }, requestMutationOptions(context)),
    );
}
