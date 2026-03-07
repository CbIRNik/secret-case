import { createError } from 'h3';
import { requireModeratorRole } from '~~/server/lib/m1-auth';
import { setCatalogProductBlocked } from '~~/server/lib/m1-catalog';
import { writeAuditLog } from '~~/server/lib/audit';
import { requireRouterParam } from '~~/server/lib/validation';

export default defineEventHandler(async (event) => {
  const actor = await requireModeratorRole(event);
  const productId = requireRouterParam(event, 'id');

  const updated = setCatalogProductBlocked(productId, true);
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Product not found' });
  }

  await writeAuditLog(event, {
    userId: actor.id,
    action: 'PRODUCT_BLOCK',
    entityType: 'PRODUCT',
    entityId: updated.id,
    diff: { status: 'BLOCKED' },
  });

  return {
    item: updated,
  };
});
