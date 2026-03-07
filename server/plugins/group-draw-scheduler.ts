import { finalizeDueGroupDraws } from '~~/server/lib/m1-group-draws';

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
  const enabled = config.mvp.groupDrawSchedulerEnabled !== 'false';
  if (!enabled) {
    return;
  }

  const intervalMs = Math.max(200, Number(config.mvp.groupDrawSchedulerIntervalMs) || 1_000);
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
