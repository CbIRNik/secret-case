import { setCookie } from 'h3';
import { z } from 'zod';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import type { Role } from '~~/server/lib/m1-types';
import { normalizeBerries } from '~~/server/lib/berries';
import { readValidatedBody } from '~~/server/lib/validation';

const allowedRoles: Role[] = ['BUYER', 'SELLER', 'MODERATOR', 'ADMIN'];

const loginBodySchema = z.object({
  provider: z.string().trim().min(1).max(64).optional(),
  email: z.string().trim().email().max(320).optional(),
  name: z.string().trim().min(1).max(128).optional(),
  roles: z.array(z.enum(['BUYER', 'SELLER', 'MODERATOR', 'ADMIN'])).max(4).optional(),
  fresh: z.boolean().optional(),
});

function normalizeProvider(input: unknown): string {
  if (typeof input !== 'string' || input.length === 0) {
    return 'google';
  }
  const normalized = input.toLowerCase().replace(/[^a-z0-9-]/g, '');
  return normalized || 'google';
}

function normalizeRoles(input: unknown): Role[] {
  if (!Array.isArray(input) || input.length === 0) {
    return ['BUYER'];
  }

  const roles = input
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.toUpperCase())
    .filter((item): item is Role => allowedRoles.includes(item as Role));

  return roles.length ? roles : ['BUYER'];
}

function normalizeStartBonus(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return 0;
  }
  return Math.max(0, normalizeBerries(parsed));
}

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const config = useRuntimeConfig(event);
  const body = await readValidatedBody(event, loginBodySchema);

  const provider = normalizeProvider(body.provider);
  const fresh = body.fresh ?? true;
  const email = body.email ?? (fresh
    ? `${provider}-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.local`
    : `${provider}-buyer@example.local`);
  const name = body.name ?? 'Buyer';
  const roles = normalizeRoles(body.roles);
  const startBonus = normalizeStartBonus(config.mvp.walletStartBonusBerries);

  let user = fresh ? null : await repository.findUserByEmail(email);
  if (!user) {
    user = await repository.createUser({
      email,
      name,
      roles,
      startBonus,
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
