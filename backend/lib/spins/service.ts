import { createError, type H3Event } from "h3";
import { trackAbEvent } from "~~/backend/lib/ab/tracking";
import { consumeDiscounts, evaluateDiscount } from "~~/backend/lib/m1-discounts";
import {
  executeSpin,
  getUserSpinById,
  getUserSpinHistory,
  quoteSpin,
} from "~~/backend/lib/m1-spin";
import { notifySpinResult } from "~~/backend/lib/notifications";
import type { PersistenceRepository } from "~~/backend/lib/persistence/contract";

type SpinCodeInput = {
  code?: string;
  promoCode?: string;
  giftCode?: string;
};

type SpinSelectionInput = SpinCodeInput & {
  productIds: string[];
  excludedProductIds?: string[];
};

type ExecuteSpinInput = SpinSelectionInput & {
  quoteToken?: string;
};

function getSpinPricing(event: H3Event) {
  const config = useRuntimeConfig(event);

  return {
    rublesPerBerry: Number(config.mvp.walletBerriesRate),
    commissionBerries: Number(config.mvp.spinCaseCommissionBerries),
  };
}

async function resolveSpinCodes(
  repository: PersistenceRepository,
  input: SpinCodeInput,
) {
  let resolvedPromoCode = input.promoCode;
  let resolvedGiftCode = input.giftCode;

  if (input.code && !resolvedPromoCode && !resolvedGiftCode) {
    const [promo, gift] = await Promise.all([
      repository.findPromoByCode(input.code),
      repository.findGiftByCode(input.code),
    ]);

    if (promo) {
      resolvedPromoCode = promo.code;
    } else if (gift) {
      resolvedGiftCode = gift.code;
    } else {
      throw createError({ statusCode: 422, statusMessage: "Code not found" });
    }
  }

  return {
    promoCode: resolvedPromoCode,
    giftCode: resolvedGiftCode,
  };
}

async function resolveSpinDiscount(args: {
  repository: PersistenceRepository;
  userId: string;
  baseBerries: number;
  promoCode?: string;
  giftCode?: string;
}) {
  return evaluateDiscount({
    repository: args.repository,
    userId: args.userId,
    baseBerries: args.baseBerries,
    promoCode: args.promoCode,
    giftCode: args.giftCode,
  });
}

export async function buildSpinQuote(args: {
  event: H3Event;
  repository: PersistenceRepository;
  userId: string;
  input: SpinSelectionInput;
}) {
  const pricing = getSpinPricing(args.event);
  const resolvedCodes = await resolveSpinCodes(args.repository, args.input);
  const baseQuote = quoteSpin({
    productIds: args.input.productIds,
    excludedProductIds: args.input.excludedProductIds ?? [],
    ...pricing,
  });
  const discount = await resolveSpinDiscount({
    repository: args.repository,
    userId: args.userId,
    baseBerries: baseQuote.finalPriceBerries,
    promoCode: resolvedCodes.promoCode,
    giftCode: resolvedCodes.giftCode,
  });

  return quoteSpin({
    productIds: args.input.productIds,
    excludedProductIds: args.input.excludedProductIds ?? [],
    ...pricing,
    discountBerries: discount.discountBerries,
    appliedPromoCode: discount.appliedPromoCode,
    appliedGiftCode: discount.appliedGiftCode,
  });
}

export async function executeSpinFlow(args: {
  event: H3Event;
  repository: PersistenceRepository;
  userId: string;
  input: ExecuteSpinInput;
  idempotencyKey: string;
}) {
  const pricing = getSpinPricing(args.event);
  const resolvedCodes = await resolveSpinCodes(args.repository, args.input);
  const baseQuote = quoteSpin({
    productIds: args.input.productIds,
    excludedProductIds: args.input.excludedProductIds ?? [],
    ...pricing,
  });
  const discount = await resolveSpinDiscount({
    repository: args.repository,
    userId: args.userId,
    baseBerries: baseQuote.finalPriceBerries,
    promoCode: resolvedCodes.promoCode,
    giftCode: resolvedCodes.giftCode,
  });

  const spin = await executeSpin({
    repository: args.repository,
    userId: args.userId,
    productIds: args.input.productIds,
    excludedProductIds: args.input.excludedProductIds ?? [],
    ...pricing,
    discountBerries: discount.discountBerries,
    appliedPromoCode: discount.appliedPromoCode,
    appliedGiftCode: discount.appliedGiftCode,
    idempotencyKey: args.idempotencyKey,
    quoteToken: args.input.quoteToken,
  });

  await consumeDiscounts({
    repository: args.repository,
    userId: args.userId,
    promoCode: resolvedCodes.promoCode,
    giftCode: resolvedCodes.giftCode,
  });

  await notifySpinResult(args.event, {
    userId: args.userId,
    spinId: spin.id,
    winningTitle: spin.winningItem.title,
    finalPriceBerries: spin.finalPriceBerries,
  });

  await trackAbEvent(args.event, {
    eventTypeKey: "spin_completed",
    userId: args.userId,
    props: {
      spinId: spin.id,
      finalPriceBerries: spin.finalPriceBerries,
      oddsN: spin.oddsN,
    },
  });

  if (discount.appliedPromoCode) {
    await trackAbEvent(args.event, {
      eventTypeKey: "promo_applied",
      userId: args.userId,
      props: {
        code: discount.appliedPromoCode,
        discountBerries: discount.discountBerries,
      },
    });
  }

  return {
    spin,
    discount,
    animation: {
      status: "done" as const,
      durationMs: 800,
    },
  };
}

export async function listUserSpinHistoryPage(args: {
  repository: PersistenceRepository;
  userId: string;
  page?: number;
  pageSize?: number;
}) {
  const rawPage = Number(args.page ?? 1);
  const rawPageSize = Number(args.pageSize ?? 20);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const pageSize = Number.isFinite(rawPageSize) && rawPageSize > 0
    ? Math.min(Math.floor(rawPageSize), 100)
    : 20;
  const offset = (page - 1) * pageSize;
  const allItems = await getUserSpinHistory(args.repository, args.userId);
  const items = allItems.slice(offset, offset + pageSize);

  return {
    items,
    meta: {
      page,
      pageSize,
      total: allItems.length,
      hasMore: offset + items.length < allItems.length,
    },
  };
}

export function getUserSpinHistoryDetail(args: {
  repository: PersistenceRepository;
  userId: string;
  spinId: string;
}) {
  return getUserSpinById(args.repository, args.userId, args.spinId);
}
