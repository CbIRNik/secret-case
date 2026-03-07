import type { H3Event } from 'h3';
import type { PersistenceRepository } from './contract';
import { memoryRepository } from './memory-repository';
import { prismaRepository } from './prisma-repository';

let cachedDriver: string | null = null;
let cachedRepository: PersistenceRepository | null = null;

export function getPersistenceRepository(event?: H3Event): PersistenceRepository {
  const config = event ? useRuntimeConfig(event) : useRuntimeConfig();
  const driver = String(config.mvp.persistenceDriver ?? 'memory');

  if (cachedRepository && cachedDriver === driver) {
    return cachedRepository;
  }

  if (driver === 'prisma') {
    cachedDriver = driver;
    cachedRepository = prismaRepository;
    return prismaRepository;
  }

  cachedDriver = 'memory';
  cachedRepository = memoryRepository;
  return memoryRepository;
}
