import {
  commitTopup,
  createSession,
  createTopup,
  createUser,
  findSession,
  findTopup,
  findUserByEmail,
  findUserById,
  getIdempotency,
  getWallet,
  listSpins,
  listWalletEntries,
  pushSpin,
  pushWalletEntry,
  saveIdempotency,
} from '../m1-store';
import type { PersistenceRepository } from './contract';

export const memoryRepository: PersistenceRepository = {
  createUser: async (input) => createUser(input),
  findUserById: async (userId) => findUserById(userId),
  findUserByEmail: async (email) => findUserByEmail(email),
  createSession: async (userId) => createSession(userId),
  findSession: async (token) => findSession(token),
  getWallet: async (userId) => getWallet(userId),
  listWalletEntries: async (userId) => listWalletEntries(userId),
  pushWalletEntry: async (userId, input) => pushWalletEntry(userId, input),
  createTopup: async (input) => createTopup(input),
  findTopup: async (topupId) => findTopup(topupId),
  commitTopup: async (topupId) => commitTopup(topupId),
  getIdempotency: async (route, userId, key) => getIdempotency(route, userId, key),
  saveIdempotency: async (record) => {
    saveIdempotency(record);
  },
  pushSpin: async (input) => pushSpin(input),
  listSpins: async (userId) => listSpins(userId),
};
