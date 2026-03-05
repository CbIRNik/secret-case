import { readBody, setCookie } from 'h3';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import type { Role } from '~~/server/lib/m1-types';

interface LoginBody {
  provider?: string;
  email?: string;
  name?: string;
  roles?: Role[];
  fresh?: boolean;
}

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const config = useRuntimeConfig(event);
  const body = await readBody<LoginBody>(event);

  const provider = body.provider ?? 'google';
  const fresh = body.fresh ?? true;
  const email = body.email ?? (fresh
    ? `${provider}-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.local`
    : `${provider}-buyer@example.local`);
  const name = body.name ?? 'Buyer';
  const roles: Role[] = body.roles && body.roles.length ? body.roles : ['BUYER'];

  let user = fresh ? null : await repository.findUserByEmail(email);
  if (!user) {
    user = await repository.createUser({
      email,
      name,
      roles,
      startBonus: Number(config.mvp.walletStartBonusBerries),
    });
  }

  const session = await repository.createSession(user.id);
  setCookie(event, 'sb_session', session.token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });

  return {
    user,
    session: {
      token: session.token,
      createdAt: session.createdAt,
    },
  };
});
