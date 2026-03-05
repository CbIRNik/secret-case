import { createError } from 'h3';

export type PromoType = 'PERCENT' | 'FIXED_BERRIES';

export interface PromoDefinition {
  code: string;
  type: PromoType;
  value: number;
  active: boolean;
  usesCount: number;
}

export interface GiftDefinition {
  code: string;
  issuerId: string;
  discountBerries: number;
  maxUses: number;
  usesCount: number;
  active: boolean;
  expiresAt: string | null;
  createdAt: string;
}

const promos = new Map<string, PromoDefinition>([
  ['WELCOME10', { code: 'WELCOME10', type: 'PERCENT', value: 10, active: true, usesCount: 0 }],
  ['BERRY30', { code: 'BERRY30', type: 'FIXED_BERRIES', value: 30, active: true, usesCount: 0 }],
]);

const gifts = new Map<string, GiftDefinition>([
  [
    'GIFT50',
    {
      code: 'GIFT50',
      issuerId: 'seed',
      discountBerries: 50,
      maxUses: 1,
      usesCount: 0,
      active: true,
      expiresAt: null,
      createdAt: new Date().toISOString(),
    },
  ],
]);

const giftRedemptions = new Map<string, Set<string>>();

function normalizeCode(code: string) {
  return code.trim().toUpperCase();
}

function computePromoDiscount(baseBerries: number, promo?: PromoDefinition) {
  if (!promo || !promo.active) {
    return 0;
  }

  if (promo.type === 'PERCENT') {
    return Math.floor((baseBerries * promo.value) / 100);
  }

  return promo.value;
}

function computeGiftDiscount(gift: GiftDefinition | undefined) {
  if (!gift || !gift.active) {
    return 0;
  }
  return gift.discountBerries;
}

export function getPromo(code: string | undefined) {
  if (!code) {
    return null;
  }
  return promos.get(normalizeCode(code)) ?? null;
}

export function getGift(code: string | undefined) {
  if (!code) {
    return null;
  }
  return gifts.get(normalizeCode(code)) ?? null;
}

function assertGiftUsable(gift: GiftDefinition, userId: string) {
  if (!gift.active) {
    throw createError({ statusCode: 422, statusMessage: 'Gift code is not active' });
  }

  if (gift.expiresAt && new Date(gift.expiresAt).getTime() < Date.now()) {
    throw createError({ statusCode: 422, statusMessage: 'Gift code expired' });
  }

  if (gift.maxUses > 0 && gift.usesCount >= gift.maxUses) {
    throw createError({ statusCode: 422, statusMessage: 'Gift code exhausted' });
  }

  const users = giftRedemptions.get(gift.code) ?? new Set<string>();
  if (users.has(userId)) {
    throw createError({ statusCode: 422, statusMessage: 'Gift code already used by this user' });
  }
}

export function evaluateDiscount(params: {
  userId: string;
  baseBerries: number;
  promoCode?: string;
  giftCode?: string;
}) {
  const promo = getPromo(params.promoCode ?? undefined);
  const gift = getGift(params.giftCode ?? undefined);

  if (params.promoCode && !promo) {
    throw createError({ statusCode: 422, statusMessage: 'Promo code not found' });
  }

  if (params.giftCode && !gift) {
    throw createError({ statusCode: 422, statusMessage: 'Gift code not found' });
  }

  if (gift) {
    assertGiftUsable(gift, params.userId);
  }

  const promoDiscount = computePromoDiscount(params.baseBerries, promo ?? undefined);
  const giftDiscount = computeGiftDiscount(gift ?? undefined);
  const discountBerries = Math.min(params.baseBerries, promoDiscount + giftDiscount);

  return {
    discountBerries,
    finalBerries: params.baseBerries - discountBerries,
    appliedPromoCode: promo?.code ?? null,
    appliedGiftCode: gift?.code ?? null,
  };
}

export function consumeDiscounts(params: {
  userId: string;
  promoCode?: string;
  giftCode?: string;
}) {
  if (params.promoCode) {
    const promo = getPromo(params.promoCode);
    if (promo && promo.active) {
      promo.usesCount += 1;
    }
  }

  if (params.giftCode) {
    const gift = getGift(params.giftCode);
    if (!gift) {
      throw createError({ statusCode: 422, statusMessage: 'Gift code not found' });
    }

    assertGiftUsable(gift, params.userId);
    gift.usesCount += 1;
    const users = giftRedemptions.get(gift.code) ?? new Set<string>();
    users.add(params.userId);
    giftRedemptions.set(gift.code, users);
  }
}

export function validatePromoCode(code: string, baseBerries: number) {
  const promo = getPromo(code);
  if (!promo || !promo.active) {
    throw createError({ statusCode: 422, statusMessage: 'Promo code is invalid' });
  }

  const discountBerries = computePromoDiscount(baseBerries, promo);
  return {
    code: promo.code,
    type: promo.type,
    discountBerries,
    finalBerries: Math.max(0, baseBerries - discountBerries),
  };
}

export function createGiftCode(params: {
  issuerId: string;
  maxUses: number;
  discountBerries: number;
  ttlHours?: number;
}) {
  const code = `GIFT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const createdAt = new Date();
  const expiresAt = params.ttlHours && params.ttlHours > 0
    ? new Date(createdAt.getTime() + params.ttlHours * 60 * 60 * 1000).toISOString()
    : null;

  const gift: GiftDefinition = {
    code,
    issuerId: params.issuerId,
    discountBerries: params.discountBerries,
    maxUses: params.maxUses,
    usesCount: 0,
    active: true,
    expiresAt,
    createdAt: createdAt.toISOString(),
  };

  gifts.set(code, gift);
  return gift;
}

export function redeemGiftCode(userId: string, code: string) {
  const gift = getGift(code);
  if (!gift) {
    throw createError({ statusCode: 404, statusMessage: 'Gift code not found' });
  }

  assertGiftUsable(gift, userId);

  return {
    code: gift.code,
    discountBerries: gift.discountBerries,
    remainingUses: Math.max(0, gift.maxUses - gift.usesCount),
    expiresAt: gift.expiresAt,
  };
}
