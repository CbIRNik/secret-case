import { createError } from 'h3';
import { findCatalogProductsByIds } from './m1-catalog';
import type { PersistenceRepository } from './persistence/contract';
import type { CatalogProduct } from './m1-catalog';

export interface SpinQuote {
  items: CatalogProduct[];
  oddsN: number;
  avgPriceMinor: number;
  commissionBerries: number;
  finalPriceBerries: number;
}

function computeQuoteInternal(productIds: string[], excludedProductIds: string[], commissionBerries: number): SpinQuote {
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
    finalPriceBerries: avgBerries + commissionBerries,
  };
}

export function quoteSpin(params: {
  productIds: string[];
  excludedProductIds?: string[];
  commissionBerries: number;
}): SpinQuote {
  return computeQuoteInternal(params.productIds, params.excludedProductIds ?? [], params.commissionBerries);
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
  idempotencyKey: string;
}): Promise<{
  id: string;
  status: 'COMMITTED';
  oddsN: number;
  finalPriceBerries: number;
  winningItem: CatalogProduct;
  createdAt: string;
}> {
  const quote = computeQuoteInternal(params.productIds, params.excludedProductIds ?? [], params.commissionBerries);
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
