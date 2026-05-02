import { createError, getHeader, setResponseStatus } from 'h3';
import type { H3Event } from 'h3';
import type { PersistenceRepository } from '../persistence/contract';

export interface IdempotentContext<T = unknown> {
  idempotencyKey: string;
  cached: boolean;
  response: T;
}

export function requireIdempotencyKey(event: H3Event) {
  const idempotencyKey = getHeader(event, 'idempotency-key');
  if (!idempotencyKey) {
    throw createError({ statusCode: 400, statusMessage: 'Idempotency-Key header is required' });
  }

  return idempotencyKey;
}

export async function withIdempotency<T>(
  event: H3Event,
  repository: PersistenceRepository,
  params: {
    route: string;
    userId: string;
    run: (ctx: { idempotencyKey: string }) => Promise<T>;
  },
): Promise<IdempotentContext<T>> {
  const idempotencyKey = requireIdempotencyKey(event);
  const cached = await repository.getIdempotency(params.route, params.userId, idempotencyKey);
  if (cached) {
    setResponseStatus(event, cached.statusCode || 200);
    return {
      idempotencyKey,
      cached: true,
      response: cached.response as T,
    };
  }

  const response = await params.run({ idempotencyKey });
  const statusCode = event.node.res.statusCode || 200;
  await repository.saveIdempotency({
    key: idempotencyKey,
    route: params.route,
    userId: params.userId,
    statusCode,
    response,
    createdAt: new Date().toISOString(),
  });

  return {
    idempotencyKey,
    cached: false,
    response,
  };
}
