import { createError, getCookie } from 'h3';
import type { H3Event } from 'h3';
import { getPersistenceRepository } from './persistence';
import type { User } from './m1-types';

export async function getCurrentUser(event: H3Event): Promise<User | null> {
  const repository = getPersistenceRepository(event);
  const token = getCookie(event, 'sb_session');
  if (!token) {
    return null;
  }

  const session = await repository.findSession(token);
  if (!session) {
    return null;
  }

  return repository.findUserById(session.userId);
}

export async function requireUser(event: H3Event): Promise<User> {
  const user = await getCurrentUser(event);
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' });
  }

  return user;
}
