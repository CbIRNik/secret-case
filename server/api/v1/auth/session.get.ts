import { getCurrentUser } from '~~/server/lib/m1-auth';

export default defineEventHandler(async (event) => {
  const user = await getCurrentUser(event);

  if (!user) {
    return { authenticated: false };
  }

  return {
    authenticated: true,
    user,
  };
});
