import { randomUUID } from 'node:crypto';
import { createError, readBody } from 'h3';
import { requireSellerRole } from '~~/server/lib/m1-auth';
import { createCatalogProduct } from '~~/server/lib/m1-catalog';
import { sanitizeProductImageUrls, syncProductImagesIfPrisma } from '~~/server/lib/product-images';

interface Body {
  title?: string;
  priceMinor?: number;
  currency?: 'RUB';
  imageUrls?: string[];
}

export default defineEventHandler(async (event) => {
  const seller = await requireSellerRole(event);
  const body = await readBody<Body>(event);

  const title = body.title?.trim();
  if (!title || title.length < 2) {
    throw createError({ statusCode: 422, statusMessage: 'title must contain at least 2 characters' });
  }

  const priceMinor = Number(body.priceMinor);
  if (!Number.isFinite(priceMinor) || priceMinor <= 0) {
    throw createError({ statusCode: 422, statusMessage: 'priceMinor must be greater than 0' });
  }

  const currency = body.currency ?? 'RUB';
  if (currency !== 'RUB') {
    throw createError({ statusCode: 422, statusMessage: 'Only RUB is supported in MVP' });
  }
  const imageUrls = sanitizeProductImageUrls(body.imageUrls);

  const product = createCatalogProduct({
    id: `prd_${randomUUID()}`,
    sellerId: seller.id,
    title,
    priceMinor: Math.round(priceMinor),
    imageUrls,
    currency,
  });
  await syncProductImagesIfPrisma(event, product.id, imageUrls);

  return {
    item: product,
  };
});
