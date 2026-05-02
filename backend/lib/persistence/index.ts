import type { H3Event } from 'h3';
import type { PersistenceRepository } from './contract';
import { memoryRepository } from './memory-repository';
import { prismaRepository } from './prisma-repository';

let cachedDriver: string | null = null;
let cachedRepository: PersistenceRepository | null = null;

export function resolvePersistenceDriver(event?: H3Event): 'memory' | 'prisma' {
  const envDriver = process.env.MVP_PERSISTENCE_DRIVER;
  if (!event && envDriver) {
    return envDriver === 'prisma' ? 'prisma' : 'memory';
  }

  const config = event ? useRuntimeConfig(event) : useRuntimeConfig();
  const driver = String(envDriver ?? config.mvp.persistenceDriver ?? 'memory');
  return driver === 'prisma' ? 'prisma' : 'memory';
}

export function isPrismaPersistence(event?: H3Event) {
  return resolvePersistenceDriver(event) === 'prisma';
}

export function getPersistenceRepository(event?: H3Event): PersistenceRepository {
  const driver = resolvePersistenceDriver(event);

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
