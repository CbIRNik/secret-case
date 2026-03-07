import { createError } from 'h3';
import { withIdempotency } from '~~/server/lib/critical/idempotency';
import { requireBuyerRole } from '~~/server/lib/m1-auth';
import { joinGroupDraw } from '~~/server/lib/m1-group-draws';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import { trackAbEvent } from '~~/server/lib/ab/tracking';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireBuyerRole(event);
  const drawId = event.context.params?.id;
  if (!drawId) {
    throw createError({ statusCode: 400, statusMessage: 'id is required' });
  }

  const result = await withIdempotency(event, repository, {
    route: `/api/v1/group-draws/${drawId}/entries`,
    userId: user.id,
    run: async ({ idempotencyKey }) => {
      const entry = await joinGroupDraw(event, { drawId, userId: user.id, idempotencyKey });
      await trackAbEvent(event, {
        eventTypeKey: 'group_draw_joined',
        userId: user.id,
        props: {
          groupId: drawId,
          entryId: entry.id,
        },
      });
      return { entry };
    },
  });

  return result.response;
});
