import type { AbFlagsAdapter } from './contract';
import { mockAbFlagsAdapter } from './mock-adapter';
import type { H3Event } from 'h3';
import { storeAbAssignment } from './assignments';
import { createServerAbTestService } from './service';
import { isAbPlatformEnabled } from './runtime';

const CACHE_KEY = '__ab_flags_assignments';

interface CachedDecision {
  token: string;
  decisionId: string;
  experimentKey: string;
  variantKey: string;
  value: unknown;
}

function getRequestCache(event: H3Event): Map<string, CachedDecision> {
  const context = event.context as Record<string, unknown>;
  if (!(context[CACHE_KEY] instanceof Map)) {
    context[CACHE_KEY] = new Map<string, CachedDecision>();
  }
  return context[CACHE_KEY] as Map<string, CachedDecision>;
}

function toDecisionValue(value: unknown): unknown {
  if (!value || typeof value !== 'object') {
    return value;
  }

  const candidate = value as { b?: boolean; n?: number; s?: string };
  if (typeof candidate.b === 'boolean') {
    return candidate.b;
  }
  if (typeof candidate.n === 'number') {
    return candidate.n;
  }
  if (typeof candidate.s === 'string') {
    return candidate.s;
  }
  return value;
}

export function createPlatformAdapter(event: H3Event): AbFlagsAdapter {
  return {
    async getFlags(input) {
      if (!isAbPlatformEnabled(event)) {
        return mockAbFlagsAdapter.getFlags(input);
      }

      const result: Record<string, unknown> = {};
      const cache = getRequestCache(event);
      const service = createServerAbTestService(event);

      for (const key of input.keys) {
        const cacheKey = `${input.userId ?? 'anonymous'}:${key}`;
        const cached = cache.get(cacheKey);
        if (cached) {
          result[key] = cached.value;
          continue;
        }

        try {
          const decision = await service.decide({
            flag_key: key,
            user_id: input.userId ?? 'anonymous',
          });

          const resolved = toDecisionValue(decision.value);
          cache.set(cacheKey, {
            token: decision.token,
            decisionId: decision.decisionId,
            experimentKey: decision.experimentKey,
            variantKey: decision.variantKey,
            value: resolved,
          });
          storeAbAssignment(event, {
            flagKey: key,
            userId: input.userId,
            token: decision.token,
            decisionId: decision.decisionId,
            experimentKey: decision.experimentKey,
            variantKey: decision.variantKey,
          });
          result[key] = resolved;
        } catch {
          result[key] = (await mockAbFlagsAdapter.getFlags({
            userId: input.userId,
            keys: [key],
          }))[key];
        }
      }

      return result;
    },
  };
}
