import { finalizeDueGroupDraws } from '~~/backend/lib/m1-group-draws';
import { resolvePersistenceDriver } from '~~/backend/lib/persistence';

declare global {
  // eslint-disable-next-line no-var
  var __sbGroupDrawSchedulerTimer: ReturnType<typeof setInterval> | undefined;
  // eslint-disable-next-line no-var
  var __sbGroupDrawSchedulerRunning: boolean | undefined;
}

export default defineNitroPlugin((nitroApp) => {
  if (globalThis.__sbGroupDrawSchedulerTimer) {
    return;
  }

  const config = useRuntimeConfig();
  const enabled = (process.env.GROUP_DRAW_SCHEDULER_ENABLED ?? config.mvp.groupDrawSchedulerEnabled) !== 'false';
  if (!enabled) {
    return;
  }

  if (resolvePersistenceDriver() === 'prisma' && !process.env.DATABASE_URL) {
    console.warn('[group-draw-scheduler] skipped: DATABASE_URL is not configured for prisma persistence');
    return;
  }

  const intervalMs = Math.max(
    200,
    Number(process.env.GROUP_DRAW_SCHEDULER_INTERVAL_MS ?? config.mvp.groupDrawSchedulerIntervalMs) || 1_000,
  );
  const runTick = async () => {
    if (globalThis.__sbGroupDrawSchedulerRunning) {
      return;
    }
    globalThis.__sbGroupDrawSchedulerRunning = true;
    try {
      await finalizeDueGroupDraws();
    } catch (error) {
      console.error('[group-draw-scheduler] failed', error);
    } finally {
      globalThis.__sbGroupDrawSchedulerRunning = false;
    }
  };

  void runTick();
  globalThis.__sbGroupDrawSchedulerTimer = setInterval(() => {
    void runTick();
  }, intervalMs);

  nitroApp.hooks.hookOnce('close', () => {
    if (globalThis.__sbGroupDrawSchedulerTimer) {
      clearInterval(globalThis.__sbGroupDrawSchedulerTimer);
      globalThis.__sbGroupDrawSchedulerTimer = undefined;
    }
    globalThis.__sbGroupDrawSchedulerRunning = false;
  });
});
