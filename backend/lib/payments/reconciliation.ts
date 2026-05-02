import type { H3Event } from 'h3';
import { getPersistenceRepository } from '~~/backend/lib/persistence';

export interface ReconciliationResult {
  processed: number;
  failedTopupIds: string[];
}

function asPositiveNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

export async function reconcileStaleTopups(event?: H3Event): Promise<ReconciliationResult> {
  const repository = getPersistenceRepository(event);
  const config = event ? useRuntimeConfig(event) : useRuntimeConfig();
  const staleMinutes = asPositiveNumber(config.mvp.topupReconciliationStaleMinutes, 30);
  const batchSize = asPositiveNumber(config.mvp.topupReconciliationBatchSize, 100);
  const staleTopups = await repository.listStaleTopups({
    createdBefore: new Date(Date.now() - staleMinutes * 60 * 1000).toISOString(),
    statuses: ['CREATED', 'PENDING'],
  });

  if (!staleTopups.length) {
    return { processed: 0, failedTopupIds: [] };
  }

  const failedTopupIds: string[] = [];
  for (const topup of staleTopups.slice(0, batchSize)) {
    await repository.updateTopupStatus(topup.id, 'FAILED');
    failedTopupIds.push(topup.id);
  }

  if (failedTopupIds.length > 0) {
    await repository.createAuditLog({
      action: 'TOPUP_RECONCILIATION_COMPLETED',
      entityType: 'WALLET_TOPUP',
      diff: {
        failedTopupIds,
        staleMinutes,
        batchSize,
      },
    });
  }

  return { processed: failedTopupIds.length, failedTopupIds };
}
