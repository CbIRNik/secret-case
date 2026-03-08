import { createError, getHeader, getRequestIP } from 'h3';
import type { H3Event } from 'h3';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import type { AntiFraudEvaluateInput } from './contract';
import { antiFraudEngine } from './engine';
import { logAntiFraudEvent } from './signals-store';

function safeGetRequestIp(event: H3Event): string | undefined {
  try {
    return getRequestIP(event, { xForwardedFor: true }) || undefined;
  } catch {
    const forwarded = event.node?.req?.headers?.['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length > 0) {
      const firstIp = forwarded.split(',')[0];
      return firstIp ? firstIp.trim() : undefined;
    }
    return event.node?.req?.socket?.remoteAddress || undefined;
  }
}

export async function evaluateAntiFraud(event: H3Event, input: AntiFraudEvaluateInput) {
  const config = useRuntimeConfig(event);
  const usePrisma = (config.mvp.persistenceDriver as string) === 'prisma';
  const decision = await antiFraudEngine.evaluate(event, input);

  await logAntiFraudEvent(
    {
      userId: input.userId,
      action: input.action,
      allowed: decision.allowed,
      reason: decision.reason,
      riskScore: decision.riskScore,
      signals: decision.signals,
      ipAddress: safeGetRequestIp(event),
      country: (getHeader(event, 'x-geo-country') || undefined)?.toUpperCase(),
      deviceFingerprint: getHeader(event, 'x-device-fingerprint') || getHeader(event, 'user-agent') || undefined,
      topupAmountMinor: input.topupAmountMinor,
      createdAt: new Date().toISOString(),
    },
    usePrisma,
  );

  if (decision.shouldBlockAccount) {
    const repository = getPersistenceRepository(event);
    await repository.blockUser(input.userId);
  }

  return decision;
}

export async function requireAntiFraudPass(event: H3Event, input: AntiFraudEvaluateInput) {
  const config = useRuntimeConfig(event);
  if ((config.mvp.authProvider as string) === 'mock') {
    return;
  }

  const decision = await evaluateAntiFraud(event, input);
  if (!decision.allowed) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Risk check failed',
      data: {
        antiFraud: decision,
      },
    });
  }
}
