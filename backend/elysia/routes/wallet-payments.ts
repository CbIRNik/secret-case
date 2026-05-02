import { Elysia } from "elysia";
import { z } from "zod";
import { requireAntiFraudPass } from "~~/backend/lib/anti-fraud";
import { withIdempotency } from "~~/backend/lib/critical/idempotency";
import { requireBuyerRole, requireUser } from "~~/backend/lib/m1-auth";
import { handlePaymentWebhook } from "~~/backend/lib/payments/handle-webhook";
import { incrementTopupsTotal } from "~~/backend/lib/observability/metrics";
import { getPersistenceRepository } from "~~/backend/lib/persistence";
import {
  confirmTopupFlow,
  createTopupFlow,
  getMeSnapshot,
  getUserTopup,
  getWalletForUser,
  listWalletLedgerPage,
  validatePromoForUser,
} from "~~/backend/lib/wallet-payments/service";
import { promoCodeSchema } from "~~/backend/lib/validation";
import { requestMutationOptions, runRequestHandler } from "../lib/request-event";
import type {
  MeResponse,
  TopupConfirmResponse,
  TopupCreateResponse,
  TopupStatusResponse,
  WalletLedgerResponse,
  WalletDto,
} from "~~/core/contracts/api";

const walletLedgerQuerySchema = z.object({
  limit: z.coerce.number().int().positive().optional(),
  cursor: z.string().trim().min(1).max(128).nullable().optional(),
});
const createTopupBodySchema = z.object({
  amountMoneyMinor: z.number().int().positive().max(1_000_000_000),
  currency: z.string().trim().toUpperCase().default("RUB"),
});
const topupIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(128),
});
const promoValidateBodySchema = z.object({
  code: promoCodeSchema,
  baseBerries: z.number().min(0).max(1_000_000_000),
});

export function walletPaymentRoutes() {
  return new Elysia({ name: "wallet-payment-routes" })
    .get("/v1/me", (context): Promise<MeResponse> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireUser(event);
        return getMeSnapshot({ repository, user });
      }),
    )
    .get("/v1/wallet", (context): Promise<WalletDto> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireUser(event);
        return getWalletForUser({ repository, userId: user.id });
      }),
    )
    .get("/v1/wallet/ledger", (context): Promise<WalletLedgerResponse> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireUser(event);
        const query = walletLedgerQuerySchema.parse(context.query ?? {});
        return listWalletLedgerPage({
          repository,
          userId: user.id,
          limit: query.limit,
          cursor: query.cursor,
        });
      }),
      { query: walletLedgerQuerySchema },
    )
    .post("/v1/wallet/topups", (context): Promise<TopupCreateResponse> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireBuyerRole(event);
        const body = createTopupBodySchema.parse(context.body ?? {});

        await requireAntiFraudPass(event, {
          action: "WALLET_TOPUP",
          userId: user.id,
          topupAmountMinor: body.amountMoneyMinor,
        });

        const result = await withIdempotency(event, repository, {
          route: "/api/v1/wallet/topups",
          userId: user.id,
          run: ({ idempotencyKey }) =>
            createTopupFlow({
              event,
              repository,
              userId: user.id,
              input: body,
              idempotencyKey,
            }),
        });

        if (!result.cached) {
          incrementTopupsTotal();
        }

        return result.response;
      }, requestMutationOptions(context)),
      { body: createTopupBodySchema },
    )
    .get("/v1/wallet/topups/:id", (context): Promise<TopupStatusResponse> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireBuyerRole(event);
        const params = topupIdParamsSchema.parse(context.params ?? {});
        const topup = await getUserTopup({
          repository,
          userId: user.id,
          topupId: params.id,
        });

        return { topup };
      }, { params: context.params }),
      { params: topupIdParamsSchema },
    )
    .post("/v1/wallet/topups/:id/confirm", (context): Promise<TopupConfirmResponse> =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireBuyerRole(event);
        const params = topupIdParamsSchema.parse(context.params ?? {});
        const route = `/api/v1/wallet/topups/${params.id}/confirm`;

        const result = await withIdempotency(event, repository, {
          route,
          userId: user.id,
          run: () =>
            confirmTopupFlow({
              event,
              repository,
              userId: user.id,
              topupId: params.id,
            }),
        });

        return result.response;
      }, requestMutationOptions(context, context.params)),
      { params: topupIdParamsSchema },
    )
    .post("/v1/payments", (context) =>
      runRequestHandler(context, (event) => handlePaymentWebhook(event), requestMutationOptions(context)),
    )
    .post("/v1/payments/webhook", (context) =>
      runRequestHandler(context, (event) => handlePaymentWebhook(event), requestMutationOptions(context)),
    )
    .post("/v1/promo/validate", (context) =>
      runRequestHandler(context, async (event) => {
        const repository = getPersistenceRepository(event);
        const user = await requireBuyerRole(event);
        const body = promoValidateBodySchema.parse(context.body ?? {});
        return validatePromoForUser({
          event,
          repository,
          userId: user.id,
          code: body.code,
          baseBerries: body.baseBerries,
        });
      }, requestMutationOptions(context)),
      { body: promoValidateBodySchema },
    );
}
