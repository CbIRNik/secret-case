import { getQuery, sendRedirect, setCookie } from 'h3';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const config = useRuntimeConfig(event);
  const query = getQuery(event);

  const provider = typeof query.provider === 'string' ? query.provider : 'google';
  const fresh = typeof query.fresh === 'string' ? query.fresh !== '0' : true;
  const email = fresh ? `${provider}-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.local` : `${provider}-buyer@example.local`;
  const name = 'Buyer';

  let user = fresh ? null : await repository.findUserByEmail(email);
  if (!user) {
    user = await repository.createUser({
      email,
      name,
      roles: ['BUYER'],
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

  return sendRedirect(event, '/', 302);
});
