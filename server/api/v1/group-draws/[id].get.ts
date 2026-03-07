import { createError } from 'h3';
import { getGroupDrawById } from '~~/server/lib/m1-group-draws';

export default defineEventHandler(async (event) => {
  const drawId = event.context.params?.id;
  if (!drawId) {
    throw createError({ statusCode: 400, statusMessage: 'id is required' });
  }
  return { groupDraw: await getGroupDrawById(event, drawId) };
});
