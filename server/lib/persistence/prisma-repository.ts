import { createError } from 'h3';
import type { PersistenceRepository } from './contract';

function notReady(feature: string): never {
  throw createError({
    statusCode: 501,
    statusMessage: `Prisma persistence is not wired yet for ${feature}. Set MVP_PERSISTENCE_DRIVER=memory for now.`,
  });
}

export const prismaRepository: PersistenceRepository = {
  createUser: () => notReady('createUser'),
  findUserById: () => notReady('findUserById'),
  findUserByEmail: () => notReady('findUserByEmail'),
  createSession: () => notReady('createSession'),
  findSession: () => notReady('findSession'),
  getWallet: () => notReady('getWallet'),
  listWalletEntries: () => notReady('listWalletEntries'),
  pushWalletEntry: () => notReady('pushWalletEntry'),
  createTopup: () => notReady('createTopup'),
  findTopup: () => notReady('findTopup'),
  commitTopup: () => notReady('commitTopup'),
  getIdempotency: () => notReady('getIdempotency'),
  saveIdempotency: () => notReady('saveIdempotency'),
  pushSpin: () => notReady('pushSpin'),
  listSpins: () => notReady('listSpins'),
};
