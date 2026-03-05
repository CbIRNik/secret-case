import { getCurrentUser } from '~~/server/lib/m1-auth';

export default defineEventHandler((event) => {
  const user = getCurrentUser(event);

  if (!user) {
    return { authenticated: false };
  }

  return {
    authenticated: true,
    user,
  };
});
