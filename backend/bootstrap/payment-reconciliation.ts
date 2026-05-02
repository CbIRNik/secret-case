import { enqueueJob, queueNames } from '~~/backend/lib/queue';
import { reconcileStaleTopups } from '~~/backend/lib/payments/reconciliation';

declare global {
  // eslint-disable-next-line no-var
  var __sbTopupReconcileTimer: ReturnType<typeof setInterval> | undefined;
  // eslint-disable-next-line no-var
  var __sbTopupReconcileRunning: boolean | undefined;
}

export default defineNitroPlugin((nitroApp) => {
  if (globalThis.__sbTopupReconcileTimer) {
    return;
  }

  const config = useRuntimeConfig();
  const enabled = (config.mvp.topupReconciliationEnabled ?? 'false') === 'true';
  if (!enabled) {
    return;
  }

  const intervalMs = Number(config.mvp.paymentReconcileIntervalMs ?? 60_000);
  if (intervalMs <= 0) {
    return;
  }

  const run = async () => {
    if (globalThis.__sbTopupReconcileRunning) {
      return;
    }

    globalThis.__sbTopupReconcileRunning = true;
    try {
      const enqueued = await enqueueJob(queueNames.paymentReconciliation, 'reconcile-stale-topups', {});
      if (!enqueued) {
        await reconcileStaleTopups();
      }
    } finally {
      globalThis.__sbTopupReconcileRunning = false;
    }
  };

  globalThis.__sbTopupReconcileTimer = setInterval(() => {
    run().catch(() => undefined);
  }, intervalMs);
  run().catch(() => undefined);

  nitroApp.hooks.hookOnce('close', () => {
    if (globalThis.__sbTopupReconcileTimer) {
      clearInterval(globalThis.__sbTopupReconcileTimer);
      globalThis.__sbTopupReconcileTimer = undefined;
    }
    globalThis.__sbTopupReconcileRunning = undefined;
  });
});
