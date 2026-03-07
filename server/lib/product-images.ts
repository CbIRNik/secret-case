import { createError } from 'h3';
import type { H3Event } from 'h3';
import { getPrismaClient } from '~~/server/lib/persistence/prisma-client';

const MAX_IMAGES = 10;

function toObjectKey(url: string) {
  if (url.startsWith('/api/v1/files/')) {
    return decodeURIComponent(url.replace('/api/v1/files/', '').replace(/^\/+/, ''));
  }

  try {
    const parsed = new URL(url);
    return decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
  } catch {
    return decodeURIComponent(url.replace(/^\/+/, ''));
  }
}

export function sanitizeProductImageUrls(input: unknown): string[] {
  if (input === undefined) {
    return [];
  }

  if (!Array.isArray(input)) {
    throw createError({ statusCode: 422, statusMessage: 'imageUrls must be an array of URLs' });
  }

  const seen = new Set<string>();
  const urls: string[] = [];
  for (const raw of input) {
    if (typeof raw !== 'string') {
      throw createError({ statusCode: 422, statusMessage: 'imageUrls must contain strings' });
    }

    const value = raw.trim();
    if (!value) {
      throw createError({ statusCode: 422, statusMessage: 'imageUrls cannot contain empty values' });
    }

    if (!value.startsWith('/api/v1/files/') && !/^https?:\/\//.test(value)) {
      throw createError({ statusCode: 422, statusMessage: 'imageUrls must be local file URLs or http(s) links' });
    }

    if (!seen.has(value)) {
      seen.add(value);
      urls.push(value);
    }
  }

  if (urls.length > MAX_IMAGES) {
    throw createError({ statusCode: 422, statusMessage: `No more than ${MAX_IMAGES} images allowed` });
  }

  return urls;
}

export async function syncProductImagesIfPrisma(event: H3Event, productId: string, imageUrls: string[]) {
  const config = useRuntimeConfig(event);
  if ((config.mvp.persistenceDriver as string) !== 'prisma') {
    return;
  }

  const prisma = getPrismaClient();
  await prisma.productImage.deleteMany({ where: { productId } });
  if (!imageUrls.length) {
    return;
  }

  await prisma.productImage.createMany({
    data: imageUrls.map((url, sortOrder) => ({
      productId,
      url,
      objectKey: toObjectKey(url),
      sortOrder,
    })),
  });
}
