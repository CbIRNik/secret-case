import { Elysia } from "elysia";
import { createError, setResponseStatus, type H3Event } from "h3";
import { z } from "zod";
import { writeAuditLog } from "~~/backend/lib/audit";
import { requireAntiFraudPass } from "~~/backend/lib/anti-fraud";
import { withIdempotency } from "~~/backend/lib/critical/idempotency";
import { requireBuyerRole, requireUser } from "~~/backend/lib/m1-auth";
import {
  SpinConflictError,
} from "~~/backend/lib/m1-spin";
import { incrementSpinsTotal } from "~~/backend/lib/observability/metrics";
import { getPersistenceRepository } from "~~/backend/lib/persistence";
import {
  buildSpinQuote,
  executeSpinFlow,
  getUserSpinHistoryDetail,
  listUserSpinHistoryPage,
} from "~~/backend/lib/spins/service";
import { promoCodeSchema } from "~~/backend/lib/validation";
import { requestMutationOptions, runRequestHandler } from "../lib/request-event";
import type {
  SpinExecuteResponse,
  SpinHistoryDetailResponse,
  SpinHistoryResponse,
  SpinQuoteResponse,
} from "~~/core/contracts/api";

const spinBodySchema = z.object({
  productIds: z.array(z.string().trim().min(1).max(128)).min(1).max(100),
  excludedProductIds: z.array(z.string().trim().min(1).max(128)).max(100).optional(),
  code: promoCodeSchema.optional(),
  promoCode: promoCodeSchema.optional(),
  giftCode: promoCodeSchema.optional(),
  quoteToken: z.string().trim().min(1).max(10_000).optional(),
});

const spinHistoryQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().optional(),
});

const spinIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(128),
});

async function runSpinConflictAware<T>(
  event: H3Event,
  action: () => Promise<T>,
) {
  try {
    return await action();
  } catch (error) {
    if (error instanceof SpinConflictError) {
      setResponseStatus(event, 409);
      return {
        conflict: {
          code: error.code,
          message: error.message,
          details: error.details ?? null,
        },
      } as T;
    }

    throw error;
  }
}

export function spinRoutes() {
  return new Elysia({ name: "spin-routes" })
    .post("/v1/spins/quote", (context): Promise<SpinQuoteResponse> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireBuyerRole(event);
        const body = spinBodySchema.pick({
          productIds: true,
          excludedProductIds: true,
          code: true,
          promoCode: true,
          giftCode: true,
        }).parse(context.body ?? {});
        return runSpinConflictAware(event, () =>
          buildSpinQuote({
            event,
            repository,
            userId: user.id,
            input: body,
          })
        );
      }, requestMutationOptions(context)),
      {
        body: spinBodySchema.pick({
          productIds: true,
          excludedProductIds: true,
          code: true,
          promoCode: true,
          giftCode: true,
        }),
      },
    )
    .post("/v1/spins", (context): Promise<SpinExecuteResponse> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireBuyerRole(event);
        const body = spinBodySchema.parse(context.body ?? {});

        await requireAntiFraudPass(event, {
          action: "SPIN_EXECUTE",
          userId: user.id,
          spinItemsCount: body.productIds.length,
        });

        const result = await withIdempotency(event, repository, {
          route: "/api/v1/spins",
          userId: user.id,
          run: async ({ idempotencyKey }) => {
            return runSpinConflictAware(event, () =>
              executeSpinFlow({
                event,
                repository,
                userId: user.id,
                input: body,
                idempotencyKey,
              })
            );
          },
        });

        if (!result.cached && "spin" in (result.response as Record<string, unknown>)) {
          const response = result.response as {
            spin: { id: string; finalPriceBerries: number };
          };

          incrementSpinsTotal();
          await writeAuditLog(event, {
            userId: user.id,
            action: "SPIN_EXECUTE",
            entityType: "SPIN",
            entityId: response.spin.id,
            diff: {
              productIds: body.productIds,
              finalPriceBerries: response.spin.finalPriceBerries,
            },
          });
        }

        return result.response;
      }, requestMutationOptions(context)),
      { body: spinBodySchema },
    )
    .get("/v1/me/history/spins", (context): Promise<SpinHistoryResponse> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireUser(event);
        const query = spinHistoryQuerySchema.parse(context.query ?? {});
        return listUserSpinHistoryPage({
          repository,
          userId: user.id,
          page: query.page,
          pageSize: query.pageSize,
        });
      }),
      { query: spinHistoryQuerySchema },
    )
    .get("/v1/me/history/spins/:id", (context): Promise<SpinHistoryDetailResponse> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireUser(event);
        const params = spinIdParamsSchema.parse(context.params ?? {});
        const spin = await getUserSpinHistoryDetail({
          repository,
          userId: user.id,
          spinId: params.id,
        });

        if (!spin) {
          throw createError({ statusCode: 404, statusMessage: "Spin not found" });
        }

        return { spin };
      }, { params: context.params }),
      { params: spinIdParamsSchema },
    );
}
