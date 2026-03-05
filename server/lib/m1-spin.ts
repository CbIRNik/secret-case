import { createError } from 'h3';
import { findCatalogProductsByIds } from './m1-catalog';
import type { PersistenceRepository } from './persistence/contract';
import type { CatalogProduct } from './m1-catalog';

export interface SpinQuote {
  items: CatalogProduct[];
  oddsN: number;
  avgPriceMinor: number;
  commissionBerries: number;
  discountBerries: number;
  finalPriceBerries: number;
  appliedPromoCode: string | null;
  appliedGiftCode: string | null;
}

function computeQuoteInternal(
  productIds: string[],
  excludedProductIds: string[],
  commissionBerries: number,
  discountBerries = 0,
  appliedPromoCode: string | null = null,
  appliedGiftCode: string | null = null,
): SpinQuote {
  const excluded = new Set(excludedProductIds);
  const selected = findCatalogProductsByIds(productIds).filter((x) => !excluded.has(x.id));

  if (selected.length === 0) {
    throw createError({ statusCode: 422, statusMessage: 'No eligible products after filtering' });
  }

  const avgPriceMinor = Math.round(selected.reduce((sum, p) => sum + p.priceMinor, 0) / selected.length);
  const avgBerries = Math.round(avgPriceMinor / 100);

  return {
    items: selected,
    oddsN: selected.length,
    avgPriceMinor,
    commissionBerries,
    discountBerries,
    finalPriceBerries: Math.max(0, avgBerries + commissionBerries - discountBerries),
    appliedPromoCode,
    appliedGiftCode,
  };
}

export function quoteSpin(params: {
  productIds: string[];
  excludedProductIds?: string[];
  commissionBerries: number;
  discountBerries?: number;
  appliedPromoCode?: string | null;
  appliedGiftCode?: string | null;
}): SpinQuote {
  return computeQuoteInternal(
    params.productIds,
    params.excludedProductIds ?? [],
    params.commissionBerries,
    params.discountBerries ?? 0,
    params.appliedPromoCode ?? null,
    params.appliedGiftCode ?? null,
  );
}

function selectWinner(items: CatalogProduct[], seed: string): CatalogProduct {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 2147483647;
  }
  const index = Math.abs(hash) % items.length;
  return items[index] as CatalogProduct;
}

export async function executeSpin(params: {
  repository: PersistenceRepository;
  userId: string;
  productIds: string[];
  excludedProductIds?: string[];
  commissionBerries: number;
  discountBerries?: number;
  idempotencyKey: string;
}): Promise<{
  id: string;
  status: 'COMMITTED';
  oddsN: number;
  finalPriceBerries: number;
  winningItem: {
    id: string;
    title: string;
    priceMinor: number;
    currency: 'RUB';
  };
  createdAt: string;
}> {
  const quote = computeQuoteInternal(
    params.productIds,
    params.excludedProductIds ?? [],
    params.commissionBerries,
    params.discountBerries ?? 0,
  );
  const wallet = await params.repository.getWallet(params.userId);

  if (wallet.balanceBerries < quote.finalPriceBerries) {
    throw createError({ statusCode: 422, statusMessage: 'Insufficient berries balance' });
  }

  await params.repository.pushWalletEntry(params.userId, {
    type: 'DEBIT',
    reason: 'SPIN_PAYMENT',
    amountBerries: quote.finalPriceBerries,
    metadata: {
      oddsN: quote.oddsN,
      avgPriceMinor: quote.avgPriceMinor,
      commissionBerries: quote.commissionBerries,
    },
  });

  const winningItem = selectWinner(quote.items, `${params.userId}:${params.idempotencyKey}`);

  const spin = await params.repository.pushSpin({
    userId: params.userId,
    status: 'COMMITTED',
    oddsN: quote.oddsN,
    finalPriceBerries: quote.finalPriceBerries,
    winningItem,
  });

  return spin;
}

export function getUserSpinHistory(repository: PersistenceRepository, userId: string) {
  return repository.listSpins(userId);
}
