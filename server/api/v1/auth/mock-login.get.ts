import { getQuery, sendRedirect, setCookie } from 'h3';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const config = useRuntimeConfig(event);
  const query = getQuery(event);

  const provider = typeof query.provider === 'string' ? query.provider : 'google';
  const role = typeof query.role === 'string' ? query.role.toUpperCase() : 'BUYER';
  const returnTo = typeof query.returnTo === 'string' && query.returnTo.startsWith('/') ? query.returnTo : '/';
  const fresh = typeof query.fresh === 'string' ? query.fresh !== '0' : true;
  const email = fresh ? `${provider}-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.local` : `${provider}-buyer@example.local`;
  const name = role === 'SELLER' ? 'Seller' : 'Buyer';

  let user = fresh ? null : await repository.findUserByEmail(email);
  if (!user) {
    user = await repository.createUser({
      email,
      name,
      roles: [role as 'BUYER' | 'SELLER' | 'MODERATOR' | 'ADMIN'],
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

  return sendRedirect(event, returnTo, 302);
});
