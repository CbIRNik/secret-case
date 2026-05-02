import { Elysia } from "elysia";
import { z } from "zod";
import { requireAnyRole, requireBuyerRole } from "~~/backend/lib/m1-auth";
import {
  createGroupDrawFlow,
  finalizeGroupDrawFlow,
  getGroupDrawDetail,
  joinGroupDrawFlow,
  listGroupDrawsPage,
  updateGroupDrawFlow,
} from "~~/backend/lib/group-draws/service";
import { getPersistenceRepository } from "~~/backend/lib/persistence";
import { idSchema, plainTextSchema } from "~~/backend/lib/validation";
import type {
  GroupDrawDetailDto,
  GroupDrawEntryDto,
  GroupDrawListItemDto,
} from "~~/core/contracts/api";
import { requestMutationOptions, runRequestHandler } from "../lib/request-event";

const groupDrawStatusSchema = z.enum(["OPEN", "CLOSED", "CANCELED", "EXTENDED"]);
const groupDrawUnderfillActionSchema = z.enum(["EXTEND", "CANCEL"]);

const groupDrawListQuerySchema = z.object({
  status: groupDrawStatusSchema.optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

const groupDrawCreateBodySchema = z.object({
  title: plainTextSchema,
  minParticipants: z.coerce.number().int().positive().max(100_000),
  maxParticipants: z.coerce.number().int().positive().max(100_000).nullable().optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
  underfillAction: groupDrawUnderfillActionSchema.nullable().optional(),
  items: z.array(z.object({ productId: idSchema })).min(1).max(1_000),
});

const groupDrawParamsSchema = z.object({
  id: idSchema,
});

const groupDrawUpdateBodySchema = z
  .object({
    title: plainTextSchema.optional(),
    minParticipants: z.coerce.number().int().positive().max(100_000).optional(),
    maxParticipants: z.coerce.number().int().positive().max(100_000).nullable().optional(),
    scheduledAt: z.string().datetime().nullable().optional(),
    status: groupDrawStatusSchema.optional(),
    underfillAction: groupDrawUnderfillActionSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "At least one field must be provided");

export function groupDrawRoutes() {
  return new Elysia({ name: "group-draw-routes" })
    .get(
      "/v1/group-draws",
      (context) =>
        runRequestHandler<{ items: GroupDrawListItemDto[] }>(context, async (event) => {
          const query = groupDrawListQuerySchema.parse(context.query ?? {});
          return listGroupDrawsPage({
            event,
            status: query.status,
            limit: query.limit,
          });
        }),
      { query: groupDrawListQuerySchema },
    )
    .post(
      "/v1/group-draws",
      (context) =>
        runRequestHandler<{ groupDraw: GroupDrawDetailDto }>(context, async (event) => {
          const user = await requireAnyRole(event, ["ADMIN"]);
          const body = groupDrawCreateBodySchema.parse(context.body ?? {});
          return createGroupDrawFlow({
            event,
            createdById: user.id,
            input: {
            title: body.title,
            minParticipants: body.minParticipants,
            maxParticipants: body.maxParticipants ?? null,
            scheduledAt: body.scheduledAt ?? null,
            underfillAction: body.underfillAction ?? null,
            items: body.items,
            },
          });
        }, requestMutationOptions(context)),
      { body: groupDrawCreateBodySchema },
    )
    .get(
      "/v1/group-draws/:id",
      (context) =>
        runRequestHandler<{ groupDraw: GroupDrawDetailDto }>(context, async (event) => {
          const params = groupDrawParamsSchema.parse(context.params ?? {});
          return getGroupDrawDetail({ event, drawId: params.id });
        }),
      { params: groupDrawParamsSchema },
    )
    .patch(
      "/v1/group-draws/:id",
      (context) =>
        runRequestHandler<{ groupDraw: GroupDrawDetailDto }>(context, async (event) => {
          await requireAnyRole(event, ["ADMIN"]);
          const params = groupDrawParamsSchema.parse(context.params ?? {});
          const body = groupDrawUpdateBodySchema.parse(context.body ?? {});
          return updateGroupDrawFlow({
            event,
            drawId: params.id,
            input: body,
          });
        }, requestMutationOptions(context, context.params)),
      {
        params: groupDrawParamsSchema,
        body: groupDrawUpdateBodySchema,
      },
    )
    .post(
      "/v1/group-draws/:id/entries",
      (context) =>
        runRequestHandler<{ entry: GroupDrawEntryDto }>(context, async (event) => {
          const params = groupDrawParamsSchema.parse(context.params ?? {});
          const repository = getPersistenceRepository(event);
          const user = await requireBuyerRole(event);
          return joinGroupDrawFlow({
            event,
            repository,
            drawId: params.id,
            userId: user.id,
          });
        }, requestMutationOptions(context, context.params)),
      { params: groupDrawParamsSchema },
    )
    .post(
      "/v1/group-draws/:id/finalize",
      (context) =>
        runRequestHandler<{ groupDraw: GroupDrawDetailDto }>(context, async (event) => {
          await requireAnyRole(event, ["ADMIN"]);
          const params = groupDrawParamsSchema.parse(context.params ?? {});
          return finalizeGroupDrawFlow({ event, drawId: params.id });
        }, requestMutationOptions(context, context.params)),
      { params: groupDrawParamsSchema },
    );
}
