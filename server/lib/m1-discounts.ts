import { createError } from 'h3';
import type { PersistenceRepository } from './persistence/contract';

export type PromoType = 'PERCENT' | 'FIXED_BERRIES';

const defaultPromos = {
  WELCOME10: { code: 'WELCOME10', type: 'PERCENT' as const, value: 10, active: true, usesCount: 0 },
  BERRY30: { code: 'BERRY30', type: 'FIXED_BERRIES' as const, value: 30, active: true, usesCount: 0 },
};

function normalizeCode(code: string) {
  return code.trim().toUpperCase();
}

function getDefaultPromo(code: string) {
  return defaultPromos[code as keyof typeof defaultPromos] ?? null;
}

function computePromoDiscount(baseBerries: number, promo?: { type: PromoType; value: number; active: boolean }) {
  if (!promo || !promo.active) {
    return 0;
  }

  if (promo.type === 'PERCENT') {
    return Math.floor((baseBerries * promo.value) / 100);
  }

  return promo.value;
}

function computeGiftDiscount(gift: { discountBerries: number; active: boolean } | undefined) {
  if (!gift || !gift.active) {
    return 0;
  }
  return gift.discountBerries;
}

function assertGiftUsable(
  gift: { active: boolean; expiresAt: string | null; maxUses: number; usesCount: number },
  alreadyRedeemed: boolean,
) {
  if (!gift.active) {
    throw createError({ statusCode: 422, statusMessage: 'Gift code is not active' });
  }

  if (gift.expiresAt && new Date(gift.expiresAt).getTime() < Date.now()) {
    throw createError({ statusCode: 422, statusMessage: 'Gift code expired' });
  }

  if (gift.maxUses > 0 && gift.usesCount >= gift.maxUses) {
    throw createError({ statusCode: 422, statusMessage: 'Gift code exhausted' });
  }

  if (alreadyRedeemed) {
    throw createError({ statusCode: 422, statusMessage: 'Gift code already used by this user' });
  }
}

export async function evaluateDiscount(params: {
  repository: PersistenceRepository;
  userId: string;
  baseBerries: number;
  promoCode?: string;
  giftCode?: string;
}) {
  const promoCode = params.promoCode ? normalizeCode(params.promoCode) : undefined;
  const giftCode = params.giftCode ? normalizeCode(params.giftCode) : undefined;
  const promo = promoCode ? (await params.repository.findPromoByCode(promoCode)) ?? getDefaultPromo(promoCode) : null;
  const gift = giftCode ? await params.repository.findGiftByCode(giftCode) : null;

  if (promoCode && !promo) {
    throw createError({ statusCode: 422, statusMessage: 'Promo code not found' });
  }

  if (giftCode && !gift) {
    throw createError({ statusCode: 422, statusMessage: 'Gift code not found' });
  }

  if (gift) {
    const alreadyRedeemed = await params.repository.hasGiftRedemption(gift.code, params.userId);
    assertGiftUsable(gift, alreadyRedeemed);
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

export async function consumeDiscounts(params: {
  repository: PersistenceRepository;
  userId: string;
  promoCode?: string;
  giftCode?: string;
}) {
  if (params.promoCode) {
    const code = normalizeCode(params.promoCode);
    const promo = (await params.repository.findPromoByCode(code)) ?? getDefaultPromo(code);
    if (promo && promo.active) {
      const persistedPromo = await params.repository.findPromoByCode(code);
      if (persistedPromo) {
        await params.repository.incrementPromoUses(code);
      }
    }
  }

  if (params.giftCode) {
    const code = normalizeCode(params.giftCode);
    const gift = await params.repository.findGiftByCode(code);
    if (!gift) {
      throw createError({ statusCode: 422, statusMessage: 'Gift code not found' });
    }

    const alreadyRedeemed = await params.repository.hasGiftRedemption(gift.code, params.userId);
    assertGiftUsable(gift, alreadyRedeemed);
    await params.repository.markGiftRedeemed(code, params.userId);
  }
}

export async function validatePromoCode(params: {
  repository: PersistenceRepository;
  code: string;
  baseBerries: number;
}) {
  const normalizedCode = normalizeCode(params.code);
  const promo = (await params.repository.findPromoByCode(normalizedCode)) ?? getDefaultPromo(normalizedCode);
  if (!promo || !promo.active) {
    throw createError({ statusCode: 422, statusMessage: 'Promo code is invalid' });
  }

  const discountBerries = computePromoDiscount(params.baseBerries, promo);
  return {
    code: promo.code,
    type: promo.type,
    discountBerries,
    finalBerries: Math.max(0, params.baseBerries - discountBerries),
  };
}

function generateGiftCode() {
  return `GIFT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

export async function createGiftCode(params: {
  repository: PersistenceRepository;
  issuerId: string;
  maxUses: number;
  discountBerries: number;
  ttlHours?: number;
}) {
  const createdAt = new Date();
  const expiresAt = params.ttlHours && params.ttlHours > 0
    ? new Date(createdAt.getTime() + params.ttlHours * 60 * 60 * 1000).toISOString()
    : null;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateGiftCode();
    const exists = await params.repository.findGiftByCode(code);
    if (exists) {
      continue;
    }

    return params.repository.createGiftCode({
      issuerId: params.issuerId,
      code,
      discountBerries: params.discountBerries,
      maxUses: params.maxUses,
      expiresAt,
    });
  }

  throw createError({ statusCode: 500, statusMessage: 'Unable to generate unique gift code' });
}

export async function redeemGiftCode(params: {
  repository: PersistenceRepository;
  userId: string;
  code: string;
}) {
  const normalizedCode = normalizeCode(params.code);
  const gift = await params.repository.findGiftByCode(normalizedCode);
  if (!gift) {
    throw createError({ statusCode: 404, statusMessage: 'Gift code not found' });
  }

  const alreadyRedeemed = await params.repository.hasGiftRedemption(gift.code, params.userId);
  assertGiftUsable(gift, alreadyRedeemed);

  return {
    code: gift.code,
    discountBerries: gift.discountBerries,
    remainingUses: Math.max(0, gift.maxUses - gift.usesCount),
    expiresAt: gift.expiresAt,
  };
}
