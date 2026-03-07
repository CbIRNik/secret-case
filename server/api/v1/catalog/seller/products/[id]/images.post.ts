import { createError } from 'h3';
import { z } from 'zod';
import { requireSellerRole } from '~~/server/lib/m1-auth';
import { getPrismaClient } from '~~/server/lib/persistence/prisma-client';
import { readValidatedBody, requireRouterParam } from '~~/server/lib/validation';

export default defineEventHandler(async (event) => {
  const seller = await requireSellerRole(event);
  const config = useRuntimeConfig(event);
  if ((config.mvp.persistenceDriver as string) !== 'prisma') {
    throw createError({ statusCode: 501, statusMessage: 'Product images are only supported when persistenceDriver=prisma' });
  }

  const id = requireRouterParam(event, 'id');

  const body = await readValidatedBody(
    event,
    z.object({
      objectKey: z.string().trim().min(1).max(512),
      url: z.string().trim().url().max(2_000),
      width: z.number().int().positive().max(10_000).nullable().optional(),
      height: z.number().int().positive().max(10_000).nullable().optional(),
      sortOrder: z.number().int().min(0).max(100_000).optional(),
    }),
  );

  const prisma = getPrismaClient();
  const product = await prisma.product.findUnique({ where: { id }, select: { id: true, sellerId: true } });
  if (!product) throw createError({ statusCode: 404, statusMessage: 'Product not found' });
  if (product.sellerId !== seller.id) throw createError({ statusCode: 403, statusMessage: 'Not allowed' });

  // compute next sortOrder
  const max = await prisma.productImage.findFirst({ where: { productId: id }, orderBy: { sortOrder: 'desc' }, select: { sortOrder: true } });
  const nextOrder = (max?.sortOrder ?? 0) + 1;

  const image = await prisma.productImage.create({
    data: {
      productId: id,
      objectKey: body.objectKey,
      url: body.url,
      width: body.width ?? null,
      height: body.height ?? null,
      sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : nextOrder,
    },
  });

  return { image };
});
