import { createError } from 'h3';
import { listCatalogProductsRaw } from './m1-catalog';
import { compareBerries, convertMoneyMinorToBerries, maxBerries, normalizeBerries, subtractBerries, addBerries } from './berries';
import type { PersistenceRepository } from './persistence/contract';
import type { CatalogProduct } from './m1-catalog';

export type SpinConflictCode = 'PRODUCT_REMOVED' | 'PRODUCT_BLOCKED' | 'PRICE_CHANGED' | 'STOCK_UNAVAILABLE' | 'CONCURRENCY_CONFLICT';

export class SpinConflictError extends Error {
  code: SpinConflictCode;
  details?: Record<string, unknown>;

  constructor(code: SpinConflictCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'SpinConflictError';
    this.code = code;
    this.details = details;
  }
}

export interface SpinQuote {
  items: CatalogProduct[];
  oddsN: number;
  avgPriceMinor: number;
  commissionBerries: number;
  discountBerries: number;
  finalPriceBerries: number;
  appliedPromoCode: string | null;
  appliedGiftCode: string | null;
  quoteToken: string;
}

function buildQuoteToken(items: CatalogProduct[]) {
  return items
    .map((item) => `${item.id}:${item.priceMinor}:${item.status}`)
    .sort()
    .join('|');
}

function resolveSelectedProducts(productIds: string[], excludedProductIds: string[]) {
  const excluded = new Set(excludedProductIds);
  const catalogById = new Map(listCatalogProductsRaw().map((item) => [item.id, item]));
  const missingIds = Array.from(new Set(productIds.filter((id) => !catalogById.has(id))));
  if (missingIds.length > 0) {
    throw new SpinConflictError('PRODUCT_REMOVED', 'Some products were removed from catalog', {
      productIds: missingIds,
    });
  }

  const selected = productIds
    .map((id) => catalogById.get(id))
    .filter((item): item is CatalogProduct => Boolean(item))
    .filter((item) => !excluded.has(item.id));

  const blockedItems = selected.filter((item) => item.status === 'BLOCKED');
  if (blockedItems.length > 0) {
    throw new SpinConflictError('PRODUCT_BLOCKED', 'Some products are blocked', {
      productIds: Array.from(new Set(blockedItems.map((item) => item.id))),
    });
  }
  if (selected.length === 0) {
    throw createError({ statusCode: 422, statusMessage: 'No eligible products after filtering' });
  }

  return selected;
}

function computeQuoteInternal(
  productIds: string[],
  excludedProductIds: string[],
  rublesPerBerry: number,
  commissionBerries: number,
  discountBerries = 0,
  appliedPromoCode: string | null = null,
  appliedGiftCode: string | null = null,
): SpinQuote {
  const selected = resolveSelectedProducts(productIds, excludedProductIds);

  const avgPriceMinor = Math.round(selected.reduce((sum, p) => sum + p.priceMinor, 0) / selected.length);
  const avgBerries = convertMoneyMinorToBerries(avgPriceMinor, rublesPerBerry);
  const normalizedCommission = normalizeBerries(commissionBerries);
  const normalizedDiscount = normalizeBerries(discountBerries);

  return {
    items: selected,
    oddsN: selected.length,
    avgPriceMinor,
    commissionBerries: normalizedCommission,
    discountBerries: normalizedDiscount,
    finalPriceBerries: maxBerries(0, subtractBerries(addBerries(avgBerries, normalizedCommission), normalizedDiscount)),
    appliedPromoCode,
    appliedGiftCode,
    quoteToken: buildQuoteToken(selected),
  };
}

export function quoteSpin(params: {
  productIds: string[];
  excludedProductIds?: string[];
  rublesPerBerry: number;
  commissionBerries: number;
  discountBerries?: number;
  appliedPromoCode?: string | null;
  appliedGiftCode?: string | null;
}): SpinQuote {
  return computeQuoteInternal(
    params.productIds,
    params.excludedProductIds ?? [],
    params.rublesPerBerry,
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
  rublesPerBerry: number;
  commissionBerries: number;
  discountBerries?: number;
  appliedPromoCode?: string | null;
  appliedGiftCode?: string | null;
  idempotencyKey: string;
  quoteToken?: string;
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
    params.rublesPerBerry,
    params.commissionBerries,
    params.discountBerries ?? 0,
  );

  if (params.quoteToken && params.quoteToken !== quote.quoteToken) {
    throw new SpinConflictError('PRICE_CHANGED', 'Product price or composition changed since quote', {
      expectedQuoteToken: params.quoteToken,
      actualQuoteToken: quote.quoteToken,
    });
  }
  const wallet = await params.repository.getWallet(params.userId);

  if (compareBerries(wallet.balanceBerries, quote.finalPriceBerries) < 0) {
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
  const winnerIndex = quote.items.findIndex((item) => item.id === winningItem.id);

  const spin = await params.repository.pushSpin({
    userId: params.userId,
    status: 'COMMITTED',
    oddsN: quote.oddsN,
    finalPriceBerries: quote.finalPriceBerries,
    discountBerries: quote.discountBerries,
    commissionBerries: quote.commissionBerries,
    appliedPromoCode: params.appliedPromoCode ?? null,
    appliedGiftCode: params.appliedGiftCode ?? null,
    items: quote.items.map((item, index) => ({
      productId: item.id,
      sellerId: item.sellerId,
      source: item.source,
      status: item.status,
      version: item.version,
      title: item.title,
      priceMinor: item.priceMinor,
      currency: item.currency,
      included: true,
      isWinner: index === (winnerIndex === -1 ? 0 : winnerIndex),
      orderIndex: index,
    })),
    winningItem,
  });

  return spin;
}

export function getUserSpinHistory(repository: PersistenceRepository, userId: string) {
  return repository.listSpins(userId);
}

export function getUserSpinById(repository: PersistenceRepository, userId: string, spinId: string) {
  return repository.getSpinById(userId, spinId);
}
