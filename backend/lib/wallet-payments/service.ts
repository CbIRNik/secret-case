import { createError, type H3Event } from "h3";
import { trackAbEvent } from "~~/backend/lib/ab/tracking";
import { normalizeBerries } from "~~/backend/lib/berries";
import { validatePromoCode } from "~~/backend/lib/m1-discounts";
import type { User } from "~~/backend/lib/m1-types";
import { getPaymentProvider, mapPaymentStatusToTopupStatus } from "~~/backend/lib/payments";
import { commitTopupWithPushNotification } from "~~/backend/lib/payments/topup-success";
import type { PaymentIntent } from "~~/backend/lib/payments";
import type { PersistenceRepository } from "~~/backend/lib/persistence/contract";

const countedTopupStatuses = ["CREATED", "PENDING", "SUCCEEDED"] as const;

type CreateTopupInput = {
  amountMoneyMinor: number;
  currency?: string;
};

export async function getMeSnapshot(args: {
  repository: PersistenceRepository;
  user: User;
}) {
  const wallet = await args.repository.getWallet(args.user.id);

  return {
    user: args.user,
    wallet: {
      balanceBerries: wallet.balanceBerries,
      holdBerries: wallet.holdBerries,
      updatedAt: wallet.updatedAt,
    },
  };
}

export function getWalletForUser(args: {
  repository: PersistenceRepository;
  userId: string;
}) {
  return args.repository.getWallet(args.userId);
}

export async function listWalletLedgerPage(args: {
  repository: PersistenceRepository;
  userId: string;
  limit?: number;
  cursor?: string | null;
}) {
  const limit = Math.max(1, Math.min(100, Number(args.limit ?? 20)));
  const cursor = typeof args.cursor === "string" ? args.cursor : null;
  const entries = await args.repository.listWalletEntries(args.userId);
  const start = cursor ? entries.findIndex((entry) => entry.id === cursor) + 1 : 0;
  const items = entries.slice(start, start + limit);
  const nextCursor = items.length === limit ? items[items.length - 1]?.id ?? null : null;

  return { items, nextCursor };
}

async function assertTopupWithinLimits(args: {
  event: H3Event;
  repository: PersistenceRepository;
  userId: string;
  amountMoneyMinor: number;
}) {
  const config = useRuntimeConfig(args.event);
  const limitsEnabled = config.mvp.topupLimitsEnabled === "true";
  const minMinor = Number(config.mvp.topupMinMoneyMinor);
  const maxMinor = Number(config.mvp.topupMaxMoneyMinor);

  if (limitsEnabled && args.amountMoneyMinor < minMinor) {
    throw createError({ statusCode: 422, statusMessage: `Topup amount must be >= ${minMinor}` });
  }

  if (limitsEnabled && maxMinor > 0 && args.amountMoneyMinor > maxMinor) {
    throw createError({ statusCode: 422, statusMessage: `Topup amount must be <= ${maxMinor}` });
  }

  if (!limitsEnabled) {
    return;
  }

  const dayLimitMinor = Number(config.mvp.topupDailyLimitMoneyMinor);
  const monthLimitMinor = Number(config.mvp.topupMonthlyLimitMoneyMinor);
  const now = new Date();
  const nowIso = now.toISOString();
  const dayStartIso = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  ).toISOString();
  const monthStartIso = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  ).toISOString();

  if (dayLimitMinor > 0) {
    const dayTotal = await args.repository.sumUserTopupsAmountMoneyMinor(args.userId, {
      createdAfter: dayStartIso,
      createdBefore: nowIso,
      statuses: [...countedTopupStatuses],
    });

    if (dayTotal + args.amountMoneyMinor > dayLimitMinor) {
      throw createError({
        statusCode: 422,
        statusMessage: `Daily topup limit exceeded (${dayLimitMinor})`,
      });
    }
  }

  if (monthLimitMinor > 0) {
    const monthTotal = await args.repository.sumUserTopupsAmountMoneyMinor(args.userId, {
      createdAfter: monthStartIso,
      createdBefore: nowIso,
      statuses: [...countedTopupStatuses],
    });

    if (monthTotal + args.amountMoneyMinor > monthLimitMinor) {
      throw createError({
        statusCode: 422,
        statusMessage: `Monthly topup limit exceeded (${monthLimitMinor})`,
      });
    }
  }
}

export async function createTopupFlow(args: {
  event: H3Event;
  repository: PersistenceRepository;
  userId: string;
  input: CreateTopupInput;
  idempotencyKey: string;
}) {
  const config = useRuntimeConfig(args.event);
  const paymentProvider = getPaymentProvider(args.event);

  await assertTopupWithinLimits({
    event: args.event,
    repository: args.repository,
    userId: args.userId,
    amountMoneyMinor: args.input.amountMoneyMinor,
  });

  const topup = await args.repository.createTopup({
    userId: args.userId,
    amountMoneyMinor: args.input.amountMoneyMinor,
    currency: args.input.currency ?? "RUB",
    provider: paymentProvider.name,
    idempotencyKey: args.idempotencyKey,
    rate: Number(config.mvp.walletBerriesRate),
  });

  let paymentIntent: PaymentIntent;
  try {
    paymentIntent = await paymentProvider.createPayment({
      topupId: topup.id,
      amountMoneyMinor: topup.amountMoneyMinor,
      currency: topup.currency,
      metadata: { userId: args.userId },
    });
  } catch (error) {
    await args.repository.updateTopupStatus(topup.id, "FAILED");
    throw error;
  }

  const topupWithPayment = await args.repository.setTopupPaymentContext(topup.id, {
    provider: paymentIntent.provider,
    providerPaymentId: paymentIntent.id,
    status: paymentIntent.status === "succeeded"
      ? "PENDING"
      : mapPaymentStatusToTopupStatus(paymentIntent.status),
  });
  const finalTopup = paymentIntent.status === "succeeded"
    ? await commitTopupWithPushNotification(args.event, args.repository, topup.id)
    : topupWithPayment;

  await trackAbEvent(args.event, {
    eventTypeKey: "wallet_topup",
    userId: args.userId,
    props: {
      topupId: finalTopup.id,
      amountMoneyMinor: finalTopup.amountMoneyMinor,
      currency: finalTopup.currency,
    },
  });

  return {
    topup: finalTopup,
    paymentIntent,
  };
}

export async function getUserTopup(args: {
  repository: PersistenceRepository;
  userId: string;
  topupId: string;
}) {
  const topup = await args.repository.findTopup(args.topupId);

  if (!topup || topup.userId !== args.userId) {
    throw createError({ statusCode: 404, statusMessage: "Topup not found" });
  }

  return topup;
}

export async function confirmTopupFlow(args: {
  event: H3Event;
  repository: PersistenceRepository;
  userId: string;
  topupId: string;
}) {
  const topup = await getUserTopup(args);

  if (topup.status === "FAILED" || topup.status === "CANCELED") {
    throw createError({
      statusCode: 409,
      statusMessage: `Topup is already ${topup.status.toLowerCase()}`,
    });
  }

  const provider = getPaymentProvider(args.event, topup.provider);
  if (provider.confirmPayment) {
    const providerPaymentStatus = await provider.confirmPayment(
      topup.providerPaymentId ?? topup.id,
    );
    const nextTopupStatus = mapPaymentStatusToTopupStatus(providerPaymentStatus);

    if (nextTopupStatus === "FAILED" || nextTopupStatus === "CANCELED") {
      const updatedTopup = await args.repository.updateTopupStatus(topup.id, nextTopupStatus);
      const wallet = await args.repository.getWallet(args.userId);
      return {
        topup: updatedTopup,
        wallet,
      };
    }

    if (nextTopupStatus === "PENDING") {
      const updatedTopup = await args.repository.updateTopupStatus(topup.id, "PENDING");
      const wallet = await args.repository.getWallet(args.userId);
      return {
        topup: updatedTopup,
        wallet,
      };
    }
  }

  const committed = await commitTopupWithPushNotification(args.event, args.repository, args.topupId);
  const wallet = await args.repository.getWallet(args.userId);

  return {
    topup: committed,
    wallet,
  };
}

export async function validatePromoForUser(args: {
  event: H3Event;
  repository: PersistenceRepository;
  userId: string;
  code: string;
  baseBerries: number;
}) {
  const normalizedBaseBerries = normalizeBerries(args.baseBerries);
  const validated = await validatePromoCode({
    repository: args.repository,
    code: args.code,
    baseBerries: normalizedBaseBerries,
  });

  await trackAbEvent(args.event, {
    eventTypeKey: "promo_applied",
    userId: args.userId,
    props: {
      code: validated.code,
      discountBerries: validated.discountBerries,
      baseBerries: normalizedBaseBerries,
    },
  });

  return validated;
}
