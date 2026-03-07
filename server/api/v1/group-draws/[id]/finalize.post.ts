import { createError } from 'h3';
import { requireAnyRole } from '~~/server/lib/m1-auth';
import { finalizeGroupDraw } from '~~/server/lib/m1-group-draws';

export default defineEventHandler(async (event) => {
  await requireAnyRole(event, ['ADMIN']);
  const drawId = event.context.params?.id;
  if (!drawId) {
    throw createError({ statusCode: 400, statusMessage: 'id is required' });
  }
  return {
    groupDraw: await finalizeGroupDraw(event, drawId),
  };
});
